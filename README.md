# VELOX EV MOTORS v6.0 — Museum-Grade Pininfarina/Rimac 3D Hypercar Atelier, Daylight Pavilion & `.NET 10` Dealership Monorepo

[![Live Showroom](https://img.shields.io/badge/Live%20Showroom-GitHub%20Pages-2563eb?style=flat-square)](https://tvt987.github.io/velox-ev-motors/)
[![Frontend Tests](https://img.shields.io/badge/Vitest-133%20Passing-84cc16?style=flat-square)](#4-gate-verification--benchmark-matrix)
[![Backend Tests](https://img.shields.io/badge/.NET%2010%20xUnit-42%20Passing-0ea5e9?style=flat-square)](#4-gate-verification--benchmark-matrix)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1.0-11161f?style=flat-square)](./docs/openapi.yaml)

**Velox EV Motors v6.0** is a museum-grade, full-stack EV dealership & automotive telemetry monorepo pairing a **React 19 + TypeScript + Three.js WebGL2 Pininfarina/Rimac Continuous Lofted 3D Hypercar Atelier** with a **Clean Architecture `.NET 10` Minimal API** delivering deterministic vehicle configuration quotes, **Side-by-Side Dual-Spec Build Comparison** (`/api/v1/configurations/compare`), **1-Click `1600×900` Studio Spec Poster PNG Export with QR Verification**, **Head-to-Head Ghost Telemetry Overlay** (vs *Porsche Taycan Turbo GT* & *Rimac Nevera*), **Corporate CIT 20% Tax-Shield TCO**, and **idempotent, double-booking-safe showroom slot locking**.

---

## System Architecture

```mermaid
flowchart LR
    User["Showroom Buyer / Fleet CFO"] --> Web["Nginx + React 19 / Vite SPA\n(Lazy Lofted 3D Atelier + Daylight Pavilion +\n1600x900 Spec Poster PNG + Spec A vs B Comparator)"]
    Web -- "REST JSON + Idempotency-Key\n/api/v1/*" --> Api[".NET 10 Minimal API\nVelox.DealershipApi v6.0"]
    Api --> Domain["Velox.Domain (Clean Architecture)\n• VehiclePricingEngine (Quote, Aero/Wheel & Dual-Spec Compare)\n• GhostTelemetryEngine (12-Sector vs Taycan/Nevera)\n• CorporateTaxShieldEngine (Cash/Lease/CIT 20%)\n• TrackPhysicsEngine (3 Circuits)\n• IdempotentSlotLocker (Optimistic Concurrency)"]
    Api -. "Durable Slot Lock Constraints\n(docker-compose prod profile)" .-> Pg[("PostgreSQL 16\nUnique Slot Index")]
    Api -. "Idempotency Replay Cache\n(docker-compose prod profile)" .-> Redis[("Redis 7\nSHA-256 Payload TTL")]
```

---

## Core Engineering Capabilities (v6.0)

### 1. Museum-Grade Pininfarina/Rimac 3D Hypercar Resculpt (`src/scene/hypercarSculpt.ts` + `src/components/VeloxStage3D.tsx`)
- **Continuous Parametric Lofted Monocoque**: Watertight C²-smooth 3D lofted geometry featuring a low razor nose (`y ~ 0.335m`), plunging sculpted hood valley framed by sweeping widebody front fenders, coke-bottle Venturi air-curtain intake channels, muscular flaring rear haunches, deep matte wheel wells with zero gaps, and a crisp Kammback fastback tail.
- **Continuous Teardrop Wraparound Smoked-Glass Canopy & Flush Optical Header**: Realistic tumblehome smoked-glass canopy (`clearcoat: 1.0`, `roughness: 0.035`) with flush painted A-to-C pillar cantrail arches. Completely replaces the legacy roof LiDAR brick with a **razor-slim flush windshield-header optical slit (`height = 0.015m <= 0.025m`)** seamlessly embedded along the windshield slope.
- **Conformal Signature Lighting & Flush Details**: Curved twin-blade front Matrix LED DRL lightbars conforming to the nose prow, blazing full-width recessed crimson OLED rear light blade with 3D optical louver fins, sculpted aerodynamic teardrop wing mirrors on carbon stalks, flush illuminated door-handle recesses, cross-drilled carbon-ceramic rotors behind forged `Aero-Blade 21"` / `Track-Mesh 10-Spoke Forged Mag` wheels, and overhead architectural softbox ceiling lightbars above a radial studio turntable with metric scale ticks and soft radial contact shadow.
- **4 Studio Environments**: Switch live between **`Obsidian Studio`**, **`Midnight Tunnel`**, **`Alpine Daylight`**, and the new **`Architectural Daylight Pavilion`** (360° sunlit concrete-and-glass Polestar/Porsche museum colonnade with warm sunlight key light & dedicated daylight PMREM HDRI map).

### 2. 1-Click `1600×900` Studio Spec Poster PNG Exporter (`src/engines/buildPosterEngine.ts`)
- Captures a synchronous live WebGL 3D `<canvas>` render (`preserveDrawingBuffer: true`) composited onto an editorial `1600×900` Canvas 2D **Bespoke Owner Spec Sheet PNG** featuring Build ID (`VLX-...`), exterior clearcoat/aero/wheel/caliper/interior summary, `0–100 km/h`, `WLTP` range, `Cd` & curb mass, configured total in both **VNĐ** and **USD**, and a crisp offline scannable **QR Build Verification Code**.

### 3. Interactive Dual-Spec Side-by-Side Build Comparator (`src/engines/buildCompareEngine.ts` + lazy `BuildCompareModal.tsx`)
- Pin your live build into **Spec A** or **Spec B**, swap builds instantaneously, or benchmark presets (*Grand Touring Nordic Cobalt* vs *Track-Ready Forged Carbon Apex-R*, *Cross-X Alpine Executive*, *Urban-S Kinetic Sprint*) to compare **Configured Price**, **Curb Weight (`kg`)**, **Aero Downforce @ 200 km/h (`kg`)**, **WLTP Range (`km`)**, **0–100 (`s`)**, **`Cd`**, **5-Yr Monthly Green Lease**, and **Corporate CIT 20% 5-Yr Net Cost** side-by-side.

### 4. Real Compiled & Tested `.NET 10` Dealership Backend (`backend/`)
Clean Architecture solution (`backend/Velox.Dealership.sln`) verified with `TreatWarningsAsErrors=true`:

| Method | Route | Description | Key Guarantees |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service health probe & runtime metadata (`v6.0.0`) | Strict security headers (`nosniff`, `DENY`, `Referrer-Policy`) |
| `POST` | `/api/v1/configurations/quote` | Server-verified vehicle pricing (incl. Aero Kit & Wheel Style), FNV-1a build code, 5-Yr TCO & Bank Auto-Loan PMT | Exact parity with frontend configurator & Vietnam 0% BEV registration exemption |
| `POST` | `/api/v1/configurations/compare` | **v6.0** Dual-Spec Side-by-Side Comparator (`Spec A` vs `Spec B`) returning exact VND/USD, weight, downforce, range, sprint, lease & CIT 20% deltas | Exact antisymmetry invariant, quadratic speed-downforce scaling & ProblemDetails validation |
| `POST` | `/api/v1/test-drives/reserve` | Atomic showroom test-drive slot reservation | Requires `Idempotency-Key`; `201 Created` on lock, cached `200 OK` (`X-Idempotency-Replayed: true`) on retry, `422` on payload mutation, `409 Conflict` on double-booking or stale `expectedVersion` |
| `POST` | `/api/v1/telemetry/track-sim` | 800V circuit lap time, cornering G, thermal derating, torque split & regen recovery | Exact physics parity across `saigon-wet`, `dainam-dry`, `nurburgring` |
| `POST` | `/api/v1/telemetry/ghost-compare` | Server-verified 12-sector head-to-head ghost telemetry vs *Porsche Taycan Turbo GT* & *Rimac Nevera* | Exact parity across `nurburgring`, `laguna-seca`, `suzuka-gp` and `cup-2r` / `trofeo-rs` compounds |
| `POST` | `/api/v1/finance/tco-shield` | Cash vs 5-Year Lease vs Corporate CIT 20% Depreciation Tax-Shield TCO vs `9.8B VNĐ` Porsche Panamera | Deterministic multi-vehicle fleet volume discount (`0%–8%`), `0%` VN EV reg fee advantage & optimal structure recommendation |

---

## Repository Structure

```text
velox-ev-motors/
├── src/                                  # React 19 + TypeScript + Three.js Frontend
│   ├── scene/
│   │   ├── hypercarSculpt.ts             # v6.0 Continuous Lofted Monocoque, Teardrop Canopy & Radial Turntable
│   │   ├── studioEnvironment.ts          # Dual PMREM HDRI (Obsidian Cyclorama + Architectural Daylight Pavilion)
│   │   └── cockpitOledTexture.ts         # Live Widescreen Cockpit OLED CanvasTexture
│   ├── components/
│   │   ├── VeloxStage3D.tsx              # v6.0 Museum-Grade 3D Hypercar Stage + Synchronous Poster Capture
│   │   ├── BuildCompareModal.tsx         # Lazy v6.0 Dual-Spec Side-by-Side Build Comparator Modal
│   │   ├── ConfiguratorStudio.tsx        # 4 Studio Envs, Poster PNG Export, Compare Trigger, 7 Camera Angles
│   │   ├── GhostTelemetryArena.tsx       # Lazy 12-Sector Ghost Telemetry Overlay
│   │   ├── TrackTelemetryLab.tsx         # Lazy Circuit Performance & SVG Trace Lab
│   │   ├── LaunchControlLab.tsx          # Lazy 0-100 km/h Dyno & Web Audio EV harmonic synth
│   │   ├── RoutePlannerSection.tsx       # Lazy Vietnam 350 kW Supercharger elevation planner
│   │   ├── FinanceTcoSection.tsx         # Lazy Trade-in, 5-Yr TCO, Bank PMT, Fleet ROI & Corporate CIT Tax Shield
│   │   └── ShowroomBookingSection.tsx    # Lazy Anti-double-booking pass & real MBBank VietQR
│   ├── engines/                          # Isolated deterministic engines chunk
│   │   ├── buildPosterEngine.ts          # v6.0 1600x900 Canvas 2D Spec Poster PNG Composer + QR Verification
│   │   ├── buildCompareEngine.ts         # v6.0 Dual-Spec Side-by-Side Delta & Winner Engine
│   │   ├── ghostTelemetryEngine.ts       # 12-Sector Head-to-Head Ghost Telemetry Engine
│   │   ├── corporateTaxShieldEngine.ts   # Cash / 5-Yr Lease / Corporate CIT 20% Tax-Shield Engine
│   │   ├── trackPhysicsEngine.ts         # Circuit Physics Engine
│   │   ├── evPhysics.ts                  # Configurator, Range Physics, TCO & Auto-Loan PMT
│   │   ├── launchControl.ts              # Longitudinal launch dyno & active aero model
│   │   └── __tests__/                    # 133 Vitest unit tests
├── backend/                              # Clean Architecture .NET 10 Solution
│   ├── Velox.Dealership.sln
│   ├── Dockerfile                        # Multi-stage .NET 10 SDK -> ASP.NET 10 non-root runtime
│   ├── src/Velox.Domain/                 # Pure domain engines (Pricing/Compare, Ghost, TaxShield, Track, SlotLocker)
│   ├── src/Velox.DealershipApi/          # .NET 10 Minimal API + ProblemDetails + CORS
│   └── tests/Velox.DealershipApi.Tests/  # 42 xUnit + WebApplicationFactory<Program> tests + concurrency benchmark
├── docs/
│   ├── openapi.yaml                      # Complete OpenAPI 3.1.0 API specification (v6.0.0)
│   ├── ADR-001-WebGL-PMREM-Clearcoat-Pipeline.md
│   └── ADR-002-Idempotent-Showroom-Slot-Locking.md
├── Dockerfile                            # Multi-stage Node 22 -> Nginx 1.27 Alpine non-root
├── nginx.conf                            # Strict CSP, immutable asset caching, /api proxy
└── docker-compose.yml                    # Full stack: web + api + postgres:16 + redis:7
```

---

## Quickstart & Local Execution

### Option A: Full-Stack Docker Compose (`web` + `api` + `postgres:16` + `redis:7`)
```bash
docker compose up --build
```
- **Showroom SPA + Unified API Proxy**: `http://localhost:8080`
- **Direct `.NET 10` Dealership API**: `http://localhost:5080/health`

### Option B: Run Frontend & `.NET 10` API Locally
```bash
# 1. Frontend (Node 22+)
npm ci
npm test                 # 133 Vitest unit tests
npm run build            # Strict tsc -b + code-split Vite bundle
npm run preview          # Local production preview on http://127.0.0.1:4333

# 2. Backend (.NET 10 SDK)
dotnet test backend/Velox.Dealership.sln
dotnet run --project backend/src/Velox.DealershipApi
```

---

## 4-Gate Verification & Benchmark Matrix

| Verification Gate | Command / Harness | Result | Key Metrics |
| :--- | :--- | :--- | :--- |
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest 3.2) | **PASS** | **133 / 133 tests passing** (`113` baseline + `20` new v6.0 Build Comparator, 1600×900 Spec Poster & Lofted 3D Hypercar Sculpt geometry tests) |
| **Gate 2 — Type-Check & Code-Split Build** | `npm run build` (`tsc -b && vite build`) | **PASS** | `0` TS errors, `0` warnings; entry `index-*.js` **80.08 kB** (`17.86 kB` gzip, `< 120 kB`), `catalog` **49.76 kB**, lazy `BuildCompareModal` **10.83 kB**, lazy `VeloxStage3D` **52.71 kB**, async `three` **515.00 kB** (`130.73 kB` gzip), `engines` **71.52 kB**, async `qrcode` **25.39 kB** |
| **Gate 3 — `.NET 10` Backend Tests** | `dotnet test backend/Velox.Dealership.sln` | **PASS** | **42 / 42 xUnit + `WebApplicationFactory<Program>` tests passing** (`0` warnings, `0` errors), incl. `10` new `/api/v1/configurations/compare` integration & unit tests + 200-request parallel concurrency slot lock benchmark (`0` double bookings) |
| **Gate 4 — Headless Playwright E2E + Visual Proof** | `1440×900` & `390×844` vs `vite preview` (SwiftShader WebGL2) | **PASS** | `0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow; Architectural Daylight Pavilion 360° switch, Spec A vs Spec B compare/pin/swap modal, `1600×900` PNG Spec Poster download with QR verification, Strict CSP & museum-grade lofted 3D silhouette visually verified |

---

## Architecture Documentation

- [OpenAPI 3.1.0 Contract (`docs/openapi.yaml`)](./docs/openapi.yaml)
- [ADR-001: Procedural WebGL2 PMREM Clearcoat Pipeline & Asynchronous Chunk Architecture](./docs/ADR-001-WebGL-PMREM-Clearcoat-Pipeline.md)
- [ADR-002: Idempotent, Double-Booking-Safe Showroom Test-Drive Slot Locking](./docs/ADR-002-Idempotent-Showroom-Slot-Locking.md)

---

Engineered by **Truong Van Tinh (TVT Studio)** — Full-Stack `.NET 10` & Applied AI Solution Architect.
