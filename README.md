# VELOX EV MOTORS v5.0 — Ultra-Flagship 3D Hypercar Atelier, Ghost Telemetry Arena & `.NET 10` Dealership Monorepo

[![Live Showroom](https://img.shields.io/badge/Live%20Showroom-GitHub%20Pages-2563eb?style=flat-square)](https://tvt987.github.io/velox-ev-motors/)
[![Frontend Tests](https://img.shields.io/badge/Vitest-113%20Passing-84cc16?style=flat-square)](#4-gate-verification--benchmark-matrix)
[![Backend Tests](https://img.shields.io/badge/.NET%2010%20xUnit-32%20Passing-0ea5e9?style=flat-square)](#4-gate-verification--benchmark-matrix)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1.0-11161f?style=flat-square)](./docs/openapi.yaml)

**Velox EV Motors v5.0** is an Awwwards-class, production full-stack EV dealership & automotive telemetry monorepo pairing a **React 19 + TypeScript + Three.js WebGL2 PMREM Clearcoat 3D Hypercar Atelier** with a **Clean Architecture `.NET 10` Minimal API** enforcing deterministic vehicle pricing, **Head-to-Head Track Ghost Telemetry Overlay** (vs *Porsche Taycan Turbo GT* & *Rimac Nevera*), **Corporate CIT 20% Depreciation Tax-Shield TCO** (vs *9.8B VNĐ Porsche Panamera*), and **idempotent, double-booking-safe showroom slot locking**.

---

## System Architecture

```mermaid
flowchart LR
    User["Showroom Buyer / Fleet CFO"] --> Web["Nginx + React 19 / Vite SPA\n(Lazy 3D PMREM Atelier + Ghost Arena + Tax Shield)"]
    Web -- "REST JSON + Idempotency-Key\n/api/v1/*" --> Api[".NET 10 Minimal API\nVelox.DealershipApi"]
    Api --> Domain["Velox.Domain (Clean Architecture)\n• VehiclePricingEngine (Aero/Wheel/TCO/PMT)\n• GhostTelemetryEngine (12-Sector vs Taycan/Nevera)\n• CorporateTaxShieldEngine (Cash/Lease/CIT 20%)\n• TrackPhysicsEngine (3 Circuits)\n• IdempotentSlotLocker (Optimistic Concurrency)"]
    Api -. "Durable Slot Lock Constraints\n(docker-compose prod profile)" .-> Pg[("PostgreSQL 16\nUnique Slot Index")]
    Api -. "Idempotency Replay Cache\n(docker-compose prod profile)" .-> Redis[("Redis 7\nSHA-256 Payload TTL")]
```

---

## Core Engineering Capabilities (v5.0)

### 1. Precision 3D Hypercar Atelier (`src/components/VeloxStage3D.tsx`)
- **Aero Package Selector**: Switch live between **`Grand Touring Standard`** (`Cd 0.19`) and **`Forged Satin Carbon Aero Kit`** (`+125M VNĐ`, `-14 kg`, `+0.16 Cl` downforce), dynamically reconstructing a procedural marbled Forged Satin Carbon material, enlarged front splitter with CNC tie-rod struts, twin bumper dive-plane canards, sculpted lateral side aero blades with vortex fins, wider GT3 rear wing endplates, and an 8-fin extended rear Venturi diffuser.
- **Forged Wheel Architecture Selector**: Swap live between **`Aero-Blade 21"`** (directional machined turbine blades + carbon low-turbulence shroud ring) and **`Track-Mesh 10-Spoke Forged Mag`** (`+68M VNĐ`, `-12 kg` unsprung mass, 10 paired Y-split satin champagne-magnesium lattice spokes + anodized titanium center-lock nut).
- **Enhanced Wind Tunnel Mode (`Cd 0.19`)**: Real-time glowing **Roofline Laminar Streamlines** paired with **4 dedicated 3D Underbody Venturi Airflow Streamlines** compressing beneath the floorpan (`1.38×` ground-effect acceleration) and ejecting through the rear diffuser into a twin vortex upwash plume, plus a glowing underbody suction pressure field.
- **Procedural Studio HDRI Clearcoat (`PMREMGenerator`)**: Zero external `.hdr`/`.glb` downloads; studio overhead LED softboxes render high-gloss metallic clearcoat reflections (`clearcoat: 1.0`, `ior: 1.54`), Matrix LED DRL prisms, full-width 14-fin Red OLED tailbar, articulated Gullwing doors, panoramic OLED cockpit POV, and exploded X-Ray 800V solid-state chassis.

### 2. Head-to-Head Track Ghost Telemetry Overlay (`src/engines/ghostTelemetryEngine.ts` + lazy `GhostTelemetryArena.tsx`)
- **Velox Apex-R vs Hypercar Rivals**: Deterministic 12-sector head-to-head comparison against **Porsche Taycan Turbo GT** (`1,019 hp`) and **Rimac Nevera** (`1,914 hp`) across 3 legendary circuits:
  - *Nürburgring Nordschleife* (`20.83 km`, 73 corners)
  - *Laguna Seca Raceway* (`3.602 km`, 11 corners)
  - *Suzuka GP Circuit* (`5.807 km`, 18 corners)
- **Live Telemetry Visuals**: Interactive **synchronized dual-curve SVG Speed Trace & Cumulative Time-Delta (`±0.00s`) Chart** with shaded heavy braking zones, **12-Sector Split Table** (apex G-loads, braking intensity, 800V battery regen `kWh`, cumulative delta), and **Track Tire Compound Toggle** (*Michelin Pilot Sport Cup 2R* vs *Pirelli P Zero Trofeo RS*) coupled live to your configured Aero Package & Forged Wheels.

### 3. Corporate Fleet Tax-Shield & Ownership TCO Comparator (`src/engines/corporateTaxShieldEngine.ts`)
- **Cash Purchase vs 5-Year Operating Lease vs Corporate CIT 20% Depreciation**: Deterministically compares 5-Year Net Effective Cost and Monthly Net Cashflow, factoring **Vietnam 0% EV Registration Fee Exemption** (`980M VNĐ/vehicle` saved vs `10%` ICE tax), straight-line 5-year corporate asset depreciation (`20%` CIT shield), and operating expense deductibility against a **`9.8B VNĐ` Porsche Panamera** luxury ICE benchmark.

### 4. Real Compiled & Tested `.NET 10` Dealership Backend (`backend/`)
Clean Architecture solution (`backend/Velox.Dealership.sln`) verified with `TreatWarningsAsErrors=true`:

| Method | Route | Description | Key Guarantees |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service health probe & runtime metadata (`v5.0.0`) | Strict security headers (`nosniff`, `DENY`, `Referrer-Policy`) |
| `POST` | `/api/v1/configurations/quote` | Server-verified vehicle pricing (incl. Aero Kit & Wheel Style), FNV-1a build code, 5-Yr TCO & Bank Auto-Loan PMT | Exact parity with frontend configurator & Vietnam 0% BEV registration exemption |
| `POST` | `/api/v1/test-drives/reserve` | Atomic showroom test-drive slot reservation | Requires `Idempotency-Key`; `201 Created` on lock, cached `200 OK` (`X-Idempotency-Replayed: true`) on retry, `422` on payload mutation, `409 Conflict` on double-booking or stale `expectedVersion` |
| `POST` | `/api/v1/telemetry/track-sim` | 800V circuit lap time, cornering G, thermal derating, torque split & regen recovery | Exact physics parity across `saigon-wet`, `dainam-dry`, `nurburgring` |
| `POST` | `/api/v1/telemetry/ghost-compare` | Server-verified 12-sector head-to-head ghost telemetry vs *Porsche Taycan Turbo GT* & *Rimac Nevera* | Exact parity across `nurburgring`, `laguna-seca`, `suzuka-gp` and `cup-2r` / `trofeo-rs` compounds |
| `POST` | `/api/v1/finance/tco-shield` | Cash vs 5-Year Lease vs Corporate CIT 20% Depreciation Tax-Shield TCO vs `9.8B VNĐ` Porsche Panamera | Deterministic multi-vehicle fleet volume discount (`0%–8%`), `0%` VN EV reg fee advantage & optimal structure recommendation |

---

## Repository Structure

```text
velox-ev-motors/
├── src/                                  # React 19 + TypeScript + Three.js Frontend
│   ├── components/
│   │   ├── VeloxStage3D.tsx              # v5.0 PMREM 3D Hypercar Atelier (Aero Kit, Forged Mag, Venturi Flow)
│   │   ├── GhostTelemetryArena.tsx       # Lazy v5.0 Dual-Curve Ghost Telemetry Overlay & 12-Sector Table
│   │   ├── TrackTelemetryLab.tsx         # Lazy Circuit Performance & SVG Trace Lab
│   │   ├── ConfiguratorStudio.tsx        # Studio controls, Aero Kit & Wheel Style selectors, 7 camera angles
│   │   ├── LaunchControlLab.tsx          # Lazy 0-100 km/h Dyno & Web Audio EV harmonic synth
│   │   ├── RoutePlannerSection.tsx       # Lazy Vietnam 350 kW Supercharger elevation planner
│   │   ├── FinanceTcoSection.tsx         # Lazy Trade-in, 5-Yr TCO, Bank PMT, Fleet ROI & Corporate CIT Tax Shield
│   │   └── ShowroomBookingSection.tsx    # Lazy Anti-double-booking pass & real MBBank VietQR
│   ├── engines/                          # Isolated deterministic engines chunk
│   │   ├── ghostTelemetryEngine.ts       # v5.0 12-Sector Head-to-Head Ghost Telemetry Engine
│   │   ├── corporateTaxShieldEngine.ts   # v5.0 Cash / 5-Yr Lease / Corporate CIT 20% Tax-Shield Engine
│   │   ├── trackPhysicsEngine.ts         # v4.0 Circuit Physics Engine
│   │   ├── evPhysics.ts                  # Configurator, Range Physics, TCO & Auto-Loan PMT
│   │   ├── launchControl.ts              # Longitudinal launch dyno & active aero model
│   │   └── __tests__/                    # 113 Vitest unit tests
│   └── scene/                            # Procedural PMREM HDRI & OLED CanvasTexture
├── backend/                              # Clean Architecture .NET 10 Solution
│   ├── Velox.Dealership.sln
│   ├── Dockerfile                        # Multi-stage .NET 10 SDK -> ASP.NET 10 non-root runtime
│   ├── src/Velox.Domain/                 # Pure domain engines (Pricing, Ghost, TaxShield, Track, SlotLocker)
│   ├── src/Velox.DealershipApi/          # .NET 10 Minimal API + ProblemDetails + CORS
│   └── tests/Velox.DealershipApi.Tests/  # 32 xUnit + WebApplicationFactory<Program> tests + concurrency benchmark
├── docs/
│   ├── openapi.yaml                      # Complete OpenAPI 3.1.0 API specification (v5.0.0)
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
npm test                 # 113 Vitest unit tests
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
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest 3.2) | **PASS** | **113 / 113 tests passing** (`89` baseline + `24` new v5.0 Aero/Wheel, Ghost Telemetry & Corporate Tax-Shield tests) |
| **Gate 2 — Type-Check & Code-Split Build** | `npm run build` (`tsc -b && vite build`) | **PASS** | `0` TS errors, `0` warnings; entry `index-*.js` **111.95 kB** (`31.30 kB` gzip, `< 145 kB`), lazy `GhostTelemetryArena` **18.84 kB**, lazy `VeloxStage3D` **39.81 kB**, async `three` **514.32 kB** (`130.60 kB` gzip), `engines` **68.07 kB** |
| **Gate 3 — `.NET 10` Backend Tests** | `dotnet test backend/Velox.Dealership.sln` | **PASS** | **32 / 32 xUnit + `WebApplicationFactory<Program>` tests passing** (`0` warnings, `0` errors), incl. 200-request parallel high-concurrency slot lock benchmark (`20× 201`, `180× 409`, `0` double bookings) & 16-way parallel idempotent retry storm |
| **Gate 4 — Headless Playwright E2E** | `1440×900` & `390×844` vs `vite preview` | **PASS** | `0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow; Forged Carbon Aero Kit / Track-Mesh Mag wheel swap, Wind Tunnel Venturi flow, Ghost Telemetry SVG competitor/circuit/tire switching, Corporate CIT Tax-Shield live recalculation & Strict CSP verified live |

---

## Architecture Documentation

- [OpenAPI 3.1.0 Contract (`docs/openapi.yaml`)](./docs/openapi.yaml)
- [ADR-001: Procedural WebGL2 PMREM Clearcoat Pipeline & Asynchronous Chunk Architecture](./docs/ADR-001-WebGL-PMREM-Clearcoat-Pipeline.md)
- [ADR-002: Idempotent, Double-Booking-Safe Showroom Test-Drive Slot Locking](./docs/ADR-002-Idempotent-Showroom-Slot-Locking.md)

---

Engineered by **Truong Van Tinh (TVT Studio)** — Full-Stack `.NET 10` & Applied AI Solution Architect.
