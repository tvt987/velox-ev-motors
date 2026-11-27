using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Velox.Domain.Catalog;
using Velox.Domain.Models;

namespace Velox.Domain.Services;

/// <summary>
/// Thread-safe, Idempotent & Optimistic-Concurrency Double-Booking-Safe Test-Drive Slot Locker.
/// Guarantees exactly-once reservation semantics under concurrent showroom traffic using:
/// 1) Per-slot critical section + monotonic Optimistic Concurrency version token
/// 2) SHA-256 request payload fingerprinting bound to each Idempotency-Key
/// </summary>
public sealed class IdempotentSlotLocker
{
    private sealed class SlotState
    {
        public readonly object SyncRoot = new();
        public long VersionToken = 1;
        public TestDriveReservationResponse? ActiveReservation;
    }

    private sealed record IdempotencyEntry(
        string PayloadFingerprint,
        TestDriveReservationResponse Reservation);

    private readonly ConcurrentDictionary<string, SlotState> _slots =
        new(StringComparer.OrdinalIgnoreCase);

    private readonly ConcurrentDictionary<string, IdempotencyEntry> _idempotencyStore =
        new(StringComparer.Ordinal);

    private readonly object _idempotencyGate = new();

    public long GetSlotVersion(string showroomId, string date, string timeSlot)
    {
        var slotKey = MakeSlotKey(showroomId, date, timeSlot);
        if (_slots.TryGetValue(slotKey, out var state))
        {
            lock (state.SyncRoot)
            {
                return state.VersionToken;
            }
        }

        return 1;
    }

    public SlotLockOutcome Reserve(string idempotencyKey, ReserveTestDriveRequest request)
    {
        var normalizedKey = idempotencyKey?.Trim() ?? string.Empty;
        if (normalizedKey.Length is < 8 or > 128)
        {
            return new SlotLockOutcome(
                SlotLockStatus.ValidationFailed,
                ErrorCode: "INVALID_IDEMPOTENCY_KEY",
                ErrorMessage: "Idempotency-Key header is required and must be between 8 and 128 characters.");
        }

        if (string.IsNullOrWhiteSpace(request.ShowroomId) ||
            !VeloxCatalog.Showrooms.TryGetValue(request.ShowroomId, out var showroom))
        {
            return new SlotLockOutcome(
                SlotLockStatus.ValidationFailed,
                ErrorCode: "INVALID_SHOWROOM",
                ErrorMessage: $"Unsupported showroomId '{request.ShowroomId}'. Valid values: hcmc, hanoi, danang.");
        }

        if (!DateOnly.TryParseExact(request.Date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
        {
            return new SlotLockOutcome(
                SlotLockStatus.ValidationFailed,
                ErrorCode: "INVALID_DATE",
                ErrorMessage: "Date must follow ISO-8601 format YYYY-MM-DD.");
        }

        if (string.IsNullOrWhiteSpace(request.TimeSlot) ||
            !VeloxCatalog.TestDriveTimeSlots.Contains(request.TimeSlot))
        {
            return new SlotLockOutcome(
                SlotLockStatus.ValidationFailed,
                ErrorCode: "INVALID_TIME_SLOT",
                ErrorMessage: $"Unsupported timeSlot '{request.TimeSlot}'.");
        }

        if (string.IsNullOrWhiteSpace(request.ModelId) ||
            !VeloxCatalog.Models.ContainsKey(request.ModelId))
        {
            return new SlotLockOutcome(
                SlotLockStatus.ValidationFailed,
                ErrorCode: "INVALID_MODEL",
                ErrorMessage: $"Unsupported modelId '{request.ModelId}'.");
        }

        var name = request.CustomerName?.Trim() ?? string.Empty;
        var email = request.CustomerEmail?.Trim() ?? string.Empty;
        var phone = request.CustomerPhone?.Trim() ?? string.Empty;
        var buildCode = request.BuildCode?.Trim() ?? string.Empty;

        if (name.Length < 2 || !email.Contains('@') || phone.Length < 8 || buildCode.Length < 4)
        {
            return new SlotLockOutcome(
                SlotLockStatus.ValidationFailed,
                ErrorCode: "INVALID_CUSTOMER_FIELDS",
                ErrorMessage: "Customer name, email, phone (>=8 chars), and buildCode are required.");
        }

        var fingerprint = ComputePayloadFingerprint(showroom.Id, request.Date, request.TimeSlot, name, email, phone, request.ModelId, buildCode, request.DepositRequested);

        // Fast-path idempotent replay check before touching slot lock
        if (_idempotencyStore.TryGetValue(normalizedKey, out var existingEntry))
        {
            if (!string.Equals(existingEntry.PayloadFingerprint, fingerprint, StringComparison.Ordinal))
            {
                return new SlotLockOutcome(
                    SlotLockStatus.IdempotencyPayloadMismatch,
                    CurrentVersionToken: existingEntry.Reservation.VersionToken,
                    ErrorCode: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
                    ErrorMessage: "Idempotency-Key was already used with a different reservation payload.");
            }

            var replayed = existingEntry.Reservation with { IdempotentReplay = true };
            return new SlotLockOutcome(
                SlotLockStatus.IdempotentReplay,
                Reservation: replayed,
                CurrentVersionToken: replayed.VersionToken);
        }

        var slotKey = MakeSlotKey(showroom.Id, request.Date, request.TimeSlot);
        var slotState = _slots.GetOrAdd(slotKey, _ => new SlotState());

        lock (_idempotencyGate)
        {
            // Double-checked idempotency inside critical section for concurrent retries of same key
            if (_idempotencyStore.TryGetValue(normalizedKey, out var raceEntry))
            {
                if (!string.Equals(raceEntry.PayloadFingerprint, fingerprint, StringComparison.Ordinal))
                {
                    return new SlotLockOutcome(
                        SlotLockStatus.IdempotencyPayloadMismatch,
                        CurrentVersionToken: raceEntry.Reservation.VersionToken,
                        ErrorCode: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
                        ErrorMessage: "Idempotency-Key was already used with a different reservation payload.");
                }

                var replayed = raceEntry.Reservation with { IdempotentReplay = true };
                return new SlotLockOutcome(
                    SlotLockStatus.IdempotentReplay,
                    Reservation: replayed,
                    CurrentVersionToken: replayed.VersionToken);
            }

            lock (slotState.SyncRoot)
            {
                // Optimistic Concurrency version token guard
                if (request.ExpectedVersion.HasValue && request.ExpectedVersion.Value != slotState.VersionToken)
                {
                    return new SlotLockOutcome(
                        SlotLockStatus.ConflictVersionMismatch,
                        CurrentVersionToken: slotState.VersionToken,
                        ErrorCode: "CONCURRENCY_VERSION_MISMATCH",
                        ErrorMessage: $"Slot version mismatch. Expected {request.ExpectedVersion.Value}, current version is {slotState.VersionToken}.");
                }

                // Double-booking rejection if slot already locked
                if (slotState.ActiveReservation is not null)
                {
                    return new SlotLockOutcome(
                        SlotLockStatus.ConflictSlotLocked,
                        CurrentVersionToken: slotState.VersionToken,
                        ErrorCode: "SLOT_ALREADY_LOCKED",
                        ErrorMessage: $"Showroom slot {showroom.Id.ToUpperInvariant()} {request.Date} {request.TimeSlot} is already reserved.");
                }

                // Atomically increment optimistic version token & lock showroom slot
                slotState.VersionToken += 1;
                var reservationId = GenerateReservationId(showroom.Id, request.Date, request.TimeSlot, email, buildCode);
                var depositAmountVnd = request.DepositRequested ? VeloxCatalog.PriorityDepositVnd : 0L;
                var vietQrMemo = $"VELOX {buildCode} {reservationId}".ToUpperInvariant();

                var reservation = new TestDriveReservationResponse(
                    ReservationId: reservationId,
                    ShowroomId: showroom.Id,
                    ShowroomName: showroom.Name,
                    Date: request.Date,
                    TimeSlot: request.TimeSlot,
                    CustomerName: name,
                    CustomerEmail: email,
                    CustomerPhone: phone,
                    ModelId: request.ModelId.ToLowerInvariant(),
                    BuildCode: buildCode,
                    DepositRequested: request.DepositRequested,
                    DepositAmountVnd: depositAmountVnd,
                    VietQrMemo: vietQrMemo,
                    VersionToken: slotState.VersionToken,
                    IdempotencyKey: normalizedKey,
                    IdempotentReplay: false,
                    CreatedAtUtc: DateTimeOffset.UtcNow);

                slotState.ActiveReservation = reservation;
                _idempotencyStore[normalizedKey] = new IdempotencyEntry(fingerprint, reservation);

                return new SlotLockOutcome(
                    SlotLockStatus.Created,
                    Reservation: reservation,
                    CurrentVersionToken: slotState.VersionToken);
            }
        }
    }

    public static string MakeSlotKey(string showroomId, string date, string timeSlot) =>
        $"{showroomId.Trim().ToLowerInvariant()}|{date.Trim()}|{timeSlot.Trim()}";

    private static string ComputePayloadFingerprint(
        string showroomId,
        string date,
        string timeSlot,
        string name,
        string email,
        string phone,
        string modelId,
        string buildCode,
        bool depositRequested)
    {
        var canonical =
            $"{showroomId.ToLowerInvariant()}|{date}|{timeSlot}|{name}|{email.ToLowerInvariant()}|{phone}|{modelId.ToLowerInvariant()}|{buildCode.ToUpperInvariant()}|{depositRequested}";
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(bytes);
    }

    private static string GenerateReservationId(
        string showroomId,
        string date,
        string timeSlot,
        string email,
        string buildCode)
    {
        var raw = $"{showroomId}|{date}|{timeSlot}|{email}|{buildCode}";
        unchecked
        {
            uint hash = 2166136261u;
            foreach (var ch in raw)
            {
                hash ^= ch;
                hash *= 16777619u;
            }

            var code = (hash % 9000u) + 1000u;
            return $"VLX-{showroomId[..2].ToUpperInvariant()}-{code}";
        }
    }
}
