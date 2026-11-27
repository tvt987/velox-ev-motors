# VELOX EV MOTORS v4.0 — 3D Hypercar Showroom & Full-Stack `.NET 10` Dealership Monorepo

[![Live Showroom](https://img.shields.io/badge/Live%20Showroom-GitHub%20Pages-2563eb?style=flat-square)](https://tvt987.github.io/velox-ev-motors/)
[![Frontend Tests](https://img.shields.io/badge/Vitest-89%20Passing-84cc16?style=flat-square)](#4-gate-verification--benchmark-matrix)
[![Backend Tests](https://img.shields.io/badge/.NET%2010%20xUnit-18%20Passing-0ea5e9?style=flat-square)](#4-gate-verification--benchmark-matrix)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1.0-11161f?style=flat-square)](./docs/openapi.yaml)

**Velox EV Motors v4.0** is an Awwwards-class, production full-stack EV dealership & automotive telemetry monorepo pairing a **React 19 + TypeScript + Three.js WebGL2 PMREM Clearcoat 3D Configurator** with a **Clean Architecture `.NET 10` Minimal API** enforcing deterministic vehicle pricing, Vietnam 5-year TCO / Bank PMT amortization, 800V circuit physics telemetry, and **idempotent, double-booking-safe showroom slot locking**.

---

## System Architecture

```mermaid
flowchart LR
    User["Showroom Buyer / Fleet Client"] --> Web["Nginx + React 19 / Vite SPA\n(Lazy 3D PMREM Stage + Circuit Lab)"]
    Web -- "REST JSON + Idempotency-Key\n/api/v1/*" --> Api[".NET 10 Minimal API\nVelox.DealershipApi"]
    Api --> Domain["Velox.Domain (Clean Architecture)\n• VehiclePricingEngine (TCO/PMT)\n• TrackPhysicsEngine (3 Circuits)\n• IdempotentSlotLocker (Optimistic Concurrency)"]
    Api -. "Durable Slot Lock Constraints\n(docker-compose prod profile)" .-> Pg[("PostgreSQL 16\nUnique Slot Index")]
    Api -. "Idempotency Replay Cache\n(docker-compose prod profile)" .-> Redis[("Redis 7\nSHA-256 Payload TTL")]
```

---

## Core Engineering Capabilities

### 1. Precision 3D Hypercar Studio (`src/components/VeloxStage3D.tsx`)
- **Procedural Studio HDRI Clearcoat (`PMREMGenerator`)**: Zero external `.hdr`/`.glb` downloads; studio overhead LED softboxes and lateral bounce panels render high-gloss metallic clearcoat reflections (`clearcoat: 1.0`, `clearcoatRoughness: 0.045`, `ior: 1.54`) across all 6 exterior finishes.
- **Sculpted Widebody Automotive Craft**: Extruded aerodynamic fender arches, carbon air-curtain extractor vents, faceted crystalline **Matrix LED Headlight DRL blades**, a 14-fin full-width **Red OLED Rear Tail Lightbar** + F1 diffuser rain beacon, procedural **cross-drilled carbon-ceramic brake rotors** with glowing 6-piston calipers (`Carbon Gold`, `Track Red`, `Acid Lime`, `Obsidian Stealth`), and an extruded airfoil **Velocity-Responsive Active Rear Aero Wing** that dynamically lifts and pitches with Rolling Road / Wind Tunnel velocity.
- **7 Smoothly Damped Cinematic Camera Presets**: `Hero 3/4`, `Front Matrix DRL`, `Rear Diffuser`, `Gullwing Open`, `OLED Cockpit`, `X-Ray 800V Chassis`, and `Forged Wheel` driven by frame-rate independent exponential damping (`1 - exp(-lambda * dt)`).
- **Articulated Hardware & Telemetry**: Roof-hinged Gullwing doors with pneumatic struts, live CanvasTexture panoramic OLED cockpit dashboard, exploded X-Ray 800V 118 kWh solid-state chassis, and 3D Cd 0.19 laminar wind-tunnel particle streamlines.

### 2. Interactive Circuit Performance & Track Telemetry Lab (`src/engines/trackPhysicsEngine.ts`)
- **3 Benchmark Circuits**: *Saigon Street Wet* (`SGN-WET`, 3.42 km, μ 0.84), *Dai Nam GP Dry* (`DNM-GP`, 4.18 km, μ 1.24), and *Nürburgring Nordschleife* (`NBR-20.8`, 20.83 km, μ 1.32).
- **Real Automotive Physics**: Computes steady-state apex cornering G with $v^2$ active wing downforce grip gain, multi-lap 800V cell thermal accumulation & derating (`1–5` hot laps), dynamic e-AWD Front/Rear torque vectoring stabilization on wet vs dry surfaces, regenerative braking energy recovery (`kWh`), sector splits (`S1/S2/S3`), and a 37-point interactive SVG multi-channel trace (**Speed + Lateral G-Force + Battery SOC**).

### 3. Real Compiled & Tested `.NET 10` Dealership Backend (`backend/`)
Clean Architecture solution (`backend/Velox.Dealership.sln`) verified with `TreatWarningsAsErrors=true`:

| Method | Route | Description | Key Guarantees |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service health probe & runtime metadata | Strict security headers (`nosniff`, `DENY`, `Referrer-Policy`) |
| `POST` | `/api/v1/configurations/quote` | Server-verified vehicle pricing, FNV-1a build code, 5-Yr EV vs ICE TCO, Bank Auto-Loan PMT | Exact parity with frontend configurator & Vietnam 0% BEV registration exemption |
| `POST` | `/api/v1/test-drives/reserve` | Atomic showroom test-drive slot reservation | Requires `Idempotency-Key`; `201 Created` on lock, cached `200 OK` (`X-Idempotency-Replayed: true`) on identical retry, `422` on payload mutation, `409 Conflict` on double-booking or stale `expectedVersion` |
| `POST` | `/api/v1/telemetry/track-sim` | 800V circuit lap time, cornering G, thermal derating, torque split & regen recovery | Exact physics parity across `saigon-wet`, `dainam-dry`, `nurburgring` |

---

## Repository Structure

```text
velox-ev-motors/
├── src/                                  # React 19 + TypeScript + Three.js Frontend
│   ├── components/
│   │   ├── VeloxStage3D.tsx              # Upgraded v4.0 PMREM 3D Hypercar Stage (lazy-loaded)
│   │   ├── TrackTelemetryLab.tsx         # Interactive Circuit Performance & SVG Trace Lab
│   │   ├── ConfiguratorStudio.tsx        # Studio controls, 7 camera angles, hardware toggles
│   │   ├── LaunchControlLab.tsx          # 0-100 km/h Dyno & Web Audio EV harmonic synth
│   │   ├── RoutePlannerSection.tsx       # Vietnam 350 kW Supercharger elevation planner
│   │   ├── FinanceTcoSection.tsx         # Trade-in, 5-Yr TCO, Bank PMT & Fleet ROI
│   │   └── ShowroomBookingSection.tsx    # Anti-double-booking pass & MBBank VietQR
│   ├── engines/                          # Isolated deterministic engines chunk
│   │   ├── trackPhysicsEngine.ts         # v4.0 Circuit Physics Engine
│   │   ├── evPhysics.ts                  # Configurator, Range Physics, TCO & Auto-Loan PMT
│   │   ├── launchControl.ts              # Longitudinal launch dyno & active aero model
│   │   └── __tests__/                    # 89 Vitest unit tests
│   └── scene/                            # Procedural PMREM HDRI & OLED CanvasTexture
├── backend/                              # Clean Architecture .NET 10 Solution
│   ├── Velox.Dealership.sln
│   ├── Dockerfile                        # Multi-stage .NET 10 SDK -> ASP.NET 10 non-root runtime
│   ├── src/Velox.Domain/                 # Pure domain engines & idempotent slot locker
│   ├── src/Velox.DealershipApi/          # .NET 10 Minimal API + ProblemDetails + CORS
│   └── tests/Velox.DealershipApi.Tests/  # 18 xUnit + WebApplicationFactory<Program> tests
├── docs/
│   ├── openapi.yaml                      # Complete OpenAPI 3.1.0 API specification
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
npm test                 # 89 Vitest unit tests
npm run build            # Strict tsc -b + code-split Vite bundle
npm run preview          # Local production preview on http://127.0.0.1:4333

# 2. Backend (.NET 10 SDK)
dotnet test backend/Velox.Dealership.sln
dotnet run --project backend/src/Velox.DealershipApi
```

### Example API Request (Idempotent Slot Reservation)
```bash
curl -X POST http://localhost:5080/api/v1/test-drives/reserve \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: velox-idem-9b2d7c10-6f88-4c11" \
  -d '{
    "showroomId": "hcmc",
    "date": "2026-12-20",
    "timeSlot": "15:00",
    "customerName": "Nguyen Minh Tuan",
    "customerEmail": "tuan@velox-ev.vn",
    "customerPhone": "+84931467024",
    "modelId": "gt9",
    "buildCode": "VLX-GT9-1UWW",
    "depositRequested": true,
    "expectedVersion": 1
  }'
```

---

## 4-Gate Verification & Benchmark Matrix

| Verification Gate | Command / Harness | Result | Key Metrics |
| :--- | :--- | :--- | :--- |
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest 3.2) | **PASS** | **89 / 89 tests passing** (`69` baseline + `20` new `trackPhysicsEngine` tests) in `0.89s` |
| **Gate 2 — Type-Check & Code-Split Build** | `npm run build` (`tsc -b && vite build`) | **PASS** | `0` TS errors, `0` warnings; entry `index-*.js` **139.98 kB** (`35.18 kB` gzip), `engines` **50.06 kB**, lazy `VeloxStage3D` **36.05 kB**, async `three` **514.30 kB** (`130.59 kB` gzip), `react` **223.19 kB** (`69.21 kB` gzip) |
| **Gate 3 — `.NET 10` Backend Tests** | `dotnet test backend/Velox.Dealership.sln` | **PASS** | **18 / 18 xUnit + `WebApplicationFactory<Program>` tests passing** (`0` warnings, `0` errors), incl. 12-way parallel race (`1× 201`, `11× 409`) |
| **Gate 4 — Headless Playwright E2E** | `1440×900` & `390×844` vs `vite preview` | **PASS** | `0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow; WebGL2 canvas, Gullwing doors, Active Wing (`AUTO >120`), 7 camera angles & 3-circuit Telemetry Lab verified live |

---

## Architecture Documentation

- [OpenAPI 3.1.0 Contract (`docs/openapi.yaml`)](./docs/openapi.yaml)
- [ADR-001: Procedural WebGL2 PMREM Clearcoat Pipeline & Asynchronous Chunk Architecture](./docs/ADR-001-WebGL-PMREM-Clearcoat-Pipeline.md)
- [ADR-002: Idempotent, Double-Booking-Safe Showroom Test-Drive Slot Locking](./docs/ADR-002-Idempotent-Showroom-Slot-Locking.md)

---

Engineered by **Truong Van Tinh (TVT Studio)** — Full-Stack `.NET 10` & Applied AI Solution Architect.
