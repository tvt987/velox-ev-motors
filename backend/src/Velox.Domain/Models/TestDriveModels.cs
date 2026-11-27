namespace Velox.Domain.Models;

public sealed record ReserveTestDriveRequest(
    string ShowroomId,
    string Date,
    string TimeSlot,
    string CustomerName,
    string CustomerEmail,
    string CustomerPhone,
    string ModelId,
    string BuildCode,
    bool DepositRequested = true,
    long? ExpectedVersion = null);

public sealed record TestDriveReservationResponse(
    string ReservationId,
    string ShowroomId,
    string ShowroomName,
    string Date,
    string TimeSlot,
    string CustomerName,
    string CustomerEmail,
    string CustomerPhone,
    string ModelId,
    string BuildCode,
    bool DepositRequested,
    long DepositAmountVnd,
    string VietQrMemo,
    long VersionToken,
    string IdempotencyKey,
    bool IdempotentReplay,
    DateTimeOffset CreatedAtUtc);

public enum SlotLockStatus
{
    Created,
    IdempotentReplay,
    ConflictSlotLocked,
    ConflictVersionMismatch,
    IdempotencyPayloadMismatch,
    ValidationFailed
}

public sealed record SlotLockOutcome(
    SlotLockStatus Status,
    TestDriveReservationResponse? Reservation = null,
    long CurrentVersionToken = 0,
    string? ErrorCode = null,
    string? ErrorMessage = null);
