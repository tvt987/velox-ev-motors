# ADR-002: Idempotent, Double-Booking-Safe Showroom Test-Drive Slot Locking

- **Status**: Accepted
- **Date**: 2026-11-28
- **Author**: Truong Van Tinh (Principal Solution Architect)
- **Scope**: `backend/src/Velox.Domain/Services/IdempotentSlotLocker.cs`, `backend/src/Velox.DealershipApi/Program.cs`, `docs/openapi.yaml`

## 1. Context & Problem Statement

Luxury automotive showrooms operate a finite physical fleet of flagship test-drive vehicles per atelier (Ho Chi Minh City, Hanoi, Da Nang) across fixed 60-minute drive windows. Under real dealership traffic — particularly during product launch drops or flaky mobile 4G networks — two failure modes routinely corrupt booking systems:
1. **Concurrent Double-Booking (TOCTOU Race)**: Two buyers inspect the same open `15:00` slot and submit reservations milliseconds apart; naive check-then-insert logic creates two confirmed passes for one vehicle.
2. **Network Retry Duplication**: A buyer's mobile client times out after the server commits the lock and automatically retries `POST /api/v1/test-drives/reserve`; without idempotency, the retry falsely fails with `409 Conflict` or charges a duplicate priority deposit.

## 2. Architectural Decisions

### Decision 2.1 — Mandatory `Idempotency-Key` with SHA-256 Payload Fingerprinting
Every call to `POST /api/v1/test-drives/reserve` MUST carry an `Idempotency-Key` HTTP header (8–128 characters).
- The domain service computes a canonical SHA-256 fingerprint over `(showroomId, date, timeSlot, customerName, customerEmail, customerPhone, modelId, buildCode, depositRequested)`.
- **Exact Retry**: Same `Idempotency-Key` + matching SHA-256 fingerprint returns the original reservation with **`200 OK`**, `X-Idempotency-Replayed: true`, and identical `reservationId` & `versionToken`.
- **Key Abuse / Mutation Guard**: Same `Idempotency-Key` + different payload fingerprint is rejected with **`422 Unprocessable Entity`** (`IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`), preventing silent mutation bugs.

### Decision 2.2 — Atomic Slot Lock + Monotonic Optimistic Concurrency Version Token
Each showroom slot (`showroomId|YYYY-MM-DD|HH:mm`) maintains an explicit monotonic `VersionToken` (initialized at `1`, incremented atomically to `2` upon lock acquisition) and exposes it via both response body (`versionToken`), HTTP `ETag: W/"<version>"`, and `X-Velox-Version-Token`.
- Callers may optionally supply `expectedVersion` in the request payload to enforce optimistic concurrency. If the slot version has advanced since the client fetched availability, the API returns **`409 Conflict`** (`CONCURRENCY_VERSION_MISMATCH`) along with `currentVersionToken`.
- If a distinct customer with a fresh `Idempotency-Key` targets an already locked slot, the API atomically rejects the request with **`409 Conflict`** (`SLOT_ALREADY_LOCKED`).

### Decision 2.3 — Clean Domain Abstraction & Production Multi-Node Evolution Path
In the self-contained `.NET 10` reference runtime (verified by 12-way parallel `Task.WhenAll` integration tests in `DealershipApiIntegrationTests`), `IdempotentSlotLocker` executes lock acquisition inside a deterministic double-checked critical section with zero external infrastructure dependencies required for `dotnet test`.

When deployed horizontally across multiple Kubernetes pods (backed by the `postgres:16` and `redis:7` services defined in `docker-compose.yml`), the exact same `SlotLockOutcome` domain contract maps 1:1 to durable storage:
1. **PostgreSQL Authoritative Constraint**:
   ```sql
   CREATE TABLE showroom_slot_locks (
     showroom_id      TEXT NOT NULL,
     slot_date        DATE NOT NULL,
     time_slot        TEXT NOT NULL,
     version_token    BIGINT NOT NULL DEFAULT 1,
     reservation_id   TEXT NOT NULL,
     idempotency_key  TEXT NOT NULL UNIQUE,
     payload_sha256   CHAR(64) NOT NULL,
     created_at_utc   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     PRIMARY KEY (showroom_id, slot_date, time_slot)
   );
   ```
   A single `INSERT ... ON CONFLICT DO NOTHING` (or `UPDATE ... WHERE version_token = @expected`) guarantees cluster-wide linearizability even under network partitions.
2. **Redis Fast-Path Idempotency Cache**: Stores `(idempotency_key -> payload_sha256, serialized_response)` with 24h TTL so mobile retries resolve in sub-millisecond latency without hitting PostgreSQL write locks.

## 3. Verification Proof

Automated xUnit + `WebApplicationFactory<Program>` integration tests prove all invariants under live HTTP execution:
- Missing `Idempotency-Key` -> `400 Bad Request` (`MISSING_IDEMPOTENCY_KEY`)
- Fresh slot lock -> `201 Created` (`VersionToken = 2`, `X-Idempotency-Replayed: false`)
- Identical idempotent retry -> `200 OK` (`X-Idempotency-Replayed: true`, identical `ReservationId`)
- Key reuse with mutated payload -> `422 Unprocessable Entity` (`IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`)
- Stale `expectedVersion` -> `409 Conflict` (`CONCURRENCY_VERSION_MISMATCH`)
- 12 parallel contenders racing for identical slot -> **strictly 1× `201 Created` and 11× `409 Conflict`**.
