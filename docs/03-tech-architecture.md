# 03. Công Nghệ Bên Trong / Tech Stack & System Architecture

> Tài liệu kiến trúc hệ thống cấp Solution Architect, mô tả chính xác phiên bản công nghệ từ `package.json`, backend `.NET 10`, 6 shader GLSL tùy biến, chiến lược 60 FPS SwiftShader anti-lag, kiến trúc 0 PointLight và bảo mật OWASP Strict CSP.

---

## 1. Bảng Công Nghệ Thực Tế / Exact Verified Tech Stack

### Frontend (`package.json` v7.0.0)
| Lớp / Layer | Công Nghệ & Phiên Bản | Vai Trò Kỹ Thuật |
| :--- | :--- | :--- |
| UI Framework | `react` `^19.2.0`, `react-dom` `^19.2.0` | Concurrent rendering (`startTransition`, `useDeferredValue`), `React.lazy` code-splitting |
| Ngôn Ngữ | `typescript` `^5.8.3` | Strict mode (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) |
| 3D Graphics | `three` `^0.174.0`, `@types/three` `^0.174.0` | WebGL2 renderer, ACES Filmic tone mapping, PMREM HDRI, custom `ShaderMaterial`, `BufferGeometry` lofting |
| Build & Styling | `vite` `^6.3.5`, `@vitejs/plugin-react` `^4.4.1`, `tailwindcss` `^4.1.4`, `@tailwindcss/vite` `^4.1.4` | Rollup manual chunk isolation, Tailwind v4 CSS variables theme engine (`dark` / `light`) |
| Offline QR | `qrcode` `^1.5.4`, `@types/qrcode` `^1.5.5` | Sinh mã QR xác thực cấu hình & VietQR 100% offline không gọi bên thứ 3 |
| Testing | `vitest` `^3.1.2` (runtime `3.2.7`) | 180+ unit tests: động cơ vật lý, hình học 3D, ngân sách shader/draw call, Pit-Crew director, golden vectors |

### Backend & Hạ Tầng (`backend/`, `Dockerfile`, `docker-compose.yml`, `nginx.conf`)
| Thành Phần | Công Nghệ | Vai Trò Kỹ Thuật |
| :--- | :--- | :--- |
| API Server | **`.NET 10` Minimal API** (`Velox.DealershipApi`) | 9 endpoint REST JSON (`/health`, `/api/v1/configurations/*`, `/api/v1/test-drives/reserve`, `/api/v1/telemetry/*`, `/api/v1/finance/tco-shield`), `ProblemDetails` RFC 7807 |
| Domain Core | **`Velox.Domain`** (Clean Architecture) | 6 pure domain services: `VehiclePricingEngine`, `TrackPhysicsEngine`, `GhostTelemetryEngine`, `CorporateTaxShieldEngine`, `RangeAndDragPhysicsEngine`, `IdempotentSlotLocker` |
| Backend Tests | **xUnit + `WebApplicationFactory<Program>`** | 42 tests với `TreatWarningsAsErrors=true`, kiểm thử đồng bộ 200 yêu cầu song song & golden vector parity |
| Data & Cache (Docker) | `postgres:16-alpine`, `redis:7-alpine` | Unique slot lock index bền vững & cache replay `Idempotency-Key` TTL (LRU 256 MB) |
| Web Edge | `nginx:1.27-alpine` (`nginx.conf`) | Strict OWASP CSP, immutable 1-year asset caching (`/assets/`), reverse proxy `/api/` & `/health` |
| CI/CD | GitHub Actions (`ci-and-deploy.yml`) | Node 22 + `.NET 10`: `dotnet test --warnaserror` -> `npm test` -> `npm run build` -> GitHub Pages deploy |

---

## 2. Kiến Trúc Mô-đun Tổng Thể / Modular Architecture Breakdown

```text
velox-ev-motors/
├── src/
│   ├── App.tsx                          # Masthead, state gốc, keyboard shortcuts, lazy WorkbenchDeep & ProjectDocsDrawer
│   ├── components/
│   │   ├── ConfiguratorStudio.tsx       # Bố cục 70/30 (>=612px persistent WebGL2 stage + 384px sidebar)
│   │   ├── VeloxStage3D.tsx             # Vòng lặp WebGL2 rAF, fenceSync, Orbit, Raycast Hotspots, Pit-Crew & Drive integration
│   │   ├── VeloxStageOverlays.tsx       # Direct-DOM 60 FPS DriveHudOverlay, CockpitOsDeck, PitLaneScenarioBar
│   │   ├── WorkbenchDeep.tsx            # Chunk trễ duy nhất gồm 7 lab phân tích, BuildCompareModal, SavedBuildsDrawer, Inspector
│   │   └── ProjectDocsDrawer.tsx        # Lazy zero-XSS JSX Markdown Docs Reader (4 standalone docs + pause WebGL)
│   ├── scene/
│   │   ├── hypercarSculpt.ts            # Lofter monocoque C2 liền mạch, vòm kính giọt nước, tấm bóng tiếp xúc
│   │   ├── hypercarBuilder.ts           # Lắp ráp xe 3D, phanh gốm, cửa cánh chim, cánh gió chủ động, nhóm X-Ray
│   │   ├── veloxBespokeShaders.ts       # 5 custom GLSL shaders + Procedural PBR Texture Foundry (12 DataTextures) + Batch Merger
│   │   ├── livingPitCrewActors.ts       # 4 cụm actor/prop 3D Pit-Bay + AeroSmokeRibbonGLSL + CanvasTexture Pit-Wall
│   │   ├── showroomStageRig.ts          # 0-PointLight lighting rig, 4 môi trường studio, detectSwiftShader/iGPU, Scene Inspector
│   │   ├── studioEnvironment.ts         # Bộ sinh dual PMREM HDRI (Obsidian Cyclorama & Architectural Daylight Pavilion)
│   │   ├── driveTrackEnvironment.ts     # Cao tốc đêm 3 làn, Hologram Ghost Rival 3D, đèn đường & vạch kẻ tốc độ cao
│   │   └── cockpitOledTexture.ts        # Màn hình OLED buồng lái động (CanvasTexture cập nhật throttle 120ms)
│   ├── engines/                         # 16 động cơ tính toán thuần (0 phụ thuộc DOM, chạy được trên Vitest & Node)
│   │   ├── evPhysics.ts                 # Build code FNV-1a, Range Physics, 5-Yr TCO, Auto-Loan PMT
│   │   ├── drivePhysicsEngine.ts        # Động lực học lái 3D sub-step 1/48s + 0-400m Ghost Rival drag solver
│   │   ├── pitCrewActivityDirector.ts   # State machine điều phối 4 pha Living World & camera hints
│   │   ├── launchControl.ts             # Tích phân 0-400m dt=0.02s + Active Aero telemetry (>120 km/h)
│   │   ├── ghostTelemetryEngine.ts      # 12-sector circuit physics vs Taycan Turbo GT / Rimac Nevera
│   │   ├── trackPhysicsEngine.ts        # Mô phỏng đường đua (Saigon Wet, Dai Nam Dry, Nurburgring)
│   │   ├── corporateTaxShieldEngine.ts  # Cash vs 5-Yr Green Lease vs Corporate CIT 20% Depreciation TCO
│   │   ├── fleetLeasingEngine.ts        # Chiết khấu đội xe 0-8%, xuất báo giá CSV/JSON
│   │   ├── routePlannerEngine.ts        # Hoạch định tuyến Việt Nam 350 kW có profile độ cao địa hình
│   │   ├── buildCompareEngine.ts        # So sánh Spec A vs Spec B bất đối xứng chính xác
│   │   ├── buildPosterEngine.ts         # Xuất Poster PNG 1600x900 đồng bộ kèm QR
│   │   └── evHarmonicSynth.ts           # Web Audio API tổng hợp âm thanh động cơ 800V theo tốc độ & lực G
│   └── utils/
│       ├── clientPerfTelemetryGuard.ts  # Bộ đo FPS/frameMs ring-buffer (skipFirstN=5, Rule 14 consistency, 0 setState)
│       ├── liveShaderMaterialInspector.ts # Công cụ soi và hiệu chỉnh Shader/PBR thời gian thực
│       └── studioMotion.ts              # Frame-rate-independent damping, delta clamping, reduced-motion & shortcuts
└── backend/
    ├── src/Velox.Domain/                # C# .NET 10 Pure Domain Engines + IdempotentSlotLocker
    └── src/Velox.DealershipApi/         # ASP.NET Core 10 Minimal API + CORS + Security Headers
```

---

## 3. Hệ Thống Đồ Họa 3D, 6 Custom GLSL Shaders & 0 PointLight

### 6 Bespoke GLSL Shaders
1. **`CarPaintFlakeIridescentGLSL`** (`veloxBespokeShaders.ts`): Mô phỏng sơn ô tô hai lớp GGX (base metallic + polyurethane clearcoat roughness `0.052`) kết hợp hạt kim tuyến object-space (`floor(vLocalPos * 72.0)`) không bị nhảy khi xoay turntable, dịch sắc thin-film Fresnel ở góc nghiêng và trộn mượt sang chế độ holographic X-Ray (`uXrayMix`). **Thay thế hoàn toàn `MeshPhysicalMaterial` clearcoat pass vốn rất nặng trên SwiftShader.**
2. **`WetAsphaltMidnightGLSL`** (`veloxBespokeShaders.ts`): Mặt sàn showroom và cao tốc đêm 3 làn tính đạo hàm sóng giải tích `dh/dx`, `dh/dz` (không dùng `fbm3` gây nghẽn fragment shader), phản chiếu dải đèn softbox trần, vệt sáng Matrix LED trước và vùng đỏ OLED sau.
3. **`Battery800VXRayGLSL`** (`veloxBespokeShaders.ts`): Hỗ trợ `USE_INSTANCING` và `USE_INSTANCING_COLOR` để vẽ các cụm cell pin thể rắn, sóng dòng điện 800V SiC và kênh làm mát chất lỏng.
4. **`AeroWindStreamlineGLSL`** (`veloxBespokeShaders.ts`): Chuyển sắc từ laminar cyan sang downforce emerald và venturi lime theo vận tốc `uSpeedNorm` và thuộc tính đỉnh `aStreamKind`.
5. **`ArchitecturalCoveSkyGLSL`** (`veloxBespokeShaders.ts`): Vòm trời cyclorama tối, hầm đêm neon và trời trưa Alpine 12:30 với 2 lớp núi kết hợp sương mù chân trời hàm mũ.
6. **`AeroSmokeRibbonGLSL`** (`livingPitCrewActors.ts`): Dải khói hầm gió Gaussian mềm mại cuộn dọc 7 đường cong `CatmullRomCurve3` qua mũi, nóc và cánh gió sau.

### Kiến Trúc Ánh Sáng 0 PointLight & Ngân Sách Đồ Họa Đo Kiểm
Kiểm thử tự động `wave13TelemetryAndShaders.test.ts` xác nhận ngân sách thực tế của toàn bộ cảnh:
- **`0 PointLight` & `0 MeshPhysicalMaterial`**: Toàn bộ sân khấu chỉ dùng 1 `HemisphereLight` + 4 `DirectionalLight` (`keyLight`, `fillLight`, `rimCobalt`, `accentLime`), trong đó **duy nhất `keyLight` bật `castShadow = true`**, kết hợp **Dual PMREM HDRI** (`envDark` và lazy `envPavilion`). Mọi hiệu ứng đèn LED, phanh nóng, gậy Launch Baton và vòng siết mâm dùng `emissive` / `ShaderMaterial` — loại bỏ hoàn toàn chi phí tính ánh sáng điểm theo từng pixel.
- **Procedural PBR Texture Foundry**: 12 `DataTexture` 64×64 sinh tự động (Forged Carbon, Carbon-Ceramic Rotor, Nappa Leather, Semi-Slick Tire, Brushed Alloy) với `normalizeWorldBoxUVs` triệt tiêu lỗi sọc zebra.
- **Geometry Batching (`mergeStaticGeometries`)**: Gom các khối tĩnh cùng vật liệu thành 1 draw call -> Tổng chi phí đo được: **`47,660` tam giác**, **`64` draw calls**, **`>= 13` PBR textures**, **`losRatio = 1.0`** (0 vật cản chắn tầm nhìn xe).

---

## 4. Chiến Lược 60 FPS & Chống Lag Trên SwiftShader / Anti-Lag Strategy

| Cơ Chế Tối Ưu | Triển Khai Cụ Thể Trong Mã Nguồn | Lợi Ích |
| :--- | :--- | :--- |
| **WebGL2 Non-Blocking `fenceSync`** | `gl2.fenceSync(SYNC_GPU_COMMANDS_COMPLETE)` + `gl2.clientWaitSync(..., 0)` trong `VeloxStage3D.tsx` | Ngăn hàng đợi lệnh GPU/SwiftShader bị dồn ứ gây đóng băng luồng sự kiện UI. |
| **Static Shadow Invalidation** | `renderer.shadowMap.autoUpdate = false`; chỉ bật `needsUpdate = true` khi đổi spec, cửa/cánh gió, camera, hoặc chuyển pha Pit-Crew (`512px` SwiftShader / `1024px` GPU) | Giảm mạnh chi phí vẽ shadow pass lặp lại mỗi frame. |
| **Adaptive DPR & Tier Detection** | `detectSwiftShader` (`maxDpr = 0.85`), `detectIntegratedGpu` (`1.25`), GPU rời (`1.5`), tự hạ xuống `0.72` nếu `rawDtMs > 24ms` trong 6 frame | Duy trì khung hình ổn định trên cả laptop văn phòng lẫn headless Chromium. |
| **SwiftShader Pacing & Scroll Yield** | Pacing `130ms` cho SwiftShader khi đứng yên (nhưng mở full tốc độ khi lái 3D) + nhường GPU `220ms` khi người dùng cuộn trang (`passive` wheel/scroll) | Cuộn trang và tương tác DOM mượt 100% không giật khung. |
| **Zero Per-Frame React `setState`** | `syncDriveHudDomRefs` & `ClientPerfTelemetryGuard` ghi trực tiếp `textContent`/`style` vào DOM ref; `pitCrewDirector` chỉ gọi `setState` khi đổi pha (`6.5s-7.5s/lần`) | 0 React reconciliation overhead trong vòng lặp 60 FPS `requestAnimationFrame`. |
| **Background WebGL Auto-Pause** | `IntersectionObserver` + `visibilitychange` + custom event `tvt:pause-bg-webgl` (được `ProjectDocsDrawer` phát khi mở/đóng) | Tiêu thụ `0%` CPU/GPU khi cuộn khỏi sân khấu, chuyển tab hoặc đọc tài liệu. |
| **Aggressive Chunk Splitting** | `vite.config.ts` tách riêng `react`, `three`, `stage-3d`, deferred `workbench-deep` (chỉ prefetch sau `1.4s` và mount sau khi cuộn ổn định `280ms` qua `startTransition`), và lazy `ProjectDocsDrawer` | Giữ bundle khởi tạo cực gọn, T=0 Paint nhanh. |

---

## 5. Bảo Mật OWASP Strict CSP & Kiến Trúc Đồng Bộ Backend

### OWASP Strict Content Security Policy (`index.html` & `nginx.conf`)
```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
font-src 'self' data:;
img-src 'self' data: blob:;
connect-src 'self' data: blob:;
object-src 'none';
base-uri 'self';
```
- Kết hợp `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` ở cả tầng Nginx lẫn ASP.NET Core 10 middleware.
- **Zero-XSS UI**: Toàn bộ trình đọc tài liệu (`ProjectDocsDrawer.tsx`) và ứng dụng render 100% bằng cây React JSX thuần — **tuyệt đối không dùng `dangerouslySetInnerHTML`, `innerHTML`, hay `eval`**.

### Concurrency & Idempotency Trên `.NET 10` (`IdempotentSlotLocker`)
- Yêu cầu đặt lịch `POST /api/v1/test-drives/reserve` bắt buộc mang header `Idempotency-Key` (`8-128` ký tự).
- Lưu dấu vân tay SHA-256 của payload: cùng key + cùng payload -> trả lại `200 OK` (`X-Idempotency-Replayed: true`); cùng key + khác payload -> chặn `422 Unprocessable Entity`.
- Khóa slot nguyên tử kèm token phiên bản (`ETag: W/"<version>"` & `X-Velox-Version-Token`): trùng khung giờ hoặc version cũ -> trả `409 Conflict` theo chuẩn RFC 7807 `ProblemDetails`.
