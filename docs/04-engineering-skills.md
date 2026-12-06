# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> Bản tổng hợp các năng lực Solution Architect và Senior/Master Software Engineering được chứng minh trực tiếp bằng mã nguồn, bài kiểm thử và kết quả đo kiểm trong dự án `velox-ev-motors`.

---

## 1. Tổng Quan Năng Lực / Solution Architect Capability Summary

Dự án này không dừng ở mức giao diện minh họa mà thể hiện khả năng thiết kế và triển khai **trọn vẹn 4 tầng kỹ thuật**:
1. **System & Full-Stack Clean Architecture** (React 19 SPA + `.NET 10` Minimal API + PostgreSQL 16 + Redis 7 + Nginx).
2. **Real-Time 3D Graphics, Computational Geometry & Custom GLSL Shaders** (Three.js WebGL2, C² Parametric Lofting, PBR Texture Foundry, Living World Rigging).
3. **Deterministic Physics, Numerical Integration & Financial Modeling** (Newtonian EV dynamics, aerodynamics, thermal range, 12-sector telemetry, Corporate CIT 20% Tax-Shield TCO).
4. **Performance Engineering, Security Hardening & Cross-Language Verification** (60 FPS SwiftShader anti-lag, OWASP Strict CSP, 180+ Vitest + 42 xUnit tests, Golden Vectors TS/C# parity, Playwright visual QA).

---

## 2. Ma Trận Kỹ Năng Chuyên Sâu / Detailed Engineering Skills Matrix

### A. Kiến Trúc Hệ Thống & Backend Chịu Tải Cao (Architecture & High-Concurrency Backend)
| Kỹ Năng / Skill | Bằng Chứng Thực Tế Trong Dự Án | Mức Độ |
| :--- | :--- | :--- |
| **Clean Architecture (.NET 10 / C#)** | Tách biệt hoàn toàn `Velox.Domain` (pure deterministic engines, 0 phụ thuộc framework) và `Velox.DealershipApi` (Minimal API, `ProblemDetails` RFC 7807, `TreatWarningsAsErrors=true`). | Master |
| **Idempotency & Optimistic Concurrency** | `IdempotentSlotLocker` xử lý `Idempotency-Key` kèm SHA-256 payload fingerprint (`201 Created`, `200 OK` replay, `422` mutation guard) + `ETag` / `X-Velox-Version-Token` (`409 Conflict`), vượt qua 200-request parallel concurrency benchmark với `0` double-booking. | Master |
| **Cross-Language Golden Vector Parity** | Đồng bộ 100% kết quả tính toán giữa TypeScript (`goldenVectorsParity.test.ts`) và C# `.NET 10` (`GoldenVectorsParityTests.cs`) qua `tests/golden_vectors.json` cho Range Physics, Drag Kinematics, TCO & Tax Shield. | Master |
| **API Contract & ADR Governance** | Duy trì đặc tả `docs/openapi.yaml` (OpenAPI 3.1.0), `ADR-001` (PMREM Clearcoat Pipeline), `ADR-002` (Idempotent Slot Locking) và bộ hồ sơ 4 tài liệu song ngữ nhúng trực tiếp vào ứng dụng. | Senior+ |
| **Containerization & Edge Routing** | Multi-stage `Dockerfile` (Node 22 -> Nginx 1.27 Alpine non-root; `.NET 10` SDK -> ASP.NET 10 runtime), `docker-compose.yml` với healthchecks cho `web`, `api`, `postgres:16`, `redis:7`. | Senior+ |

### B. Đồ Họa 3D, Toán Hình Học & Shader GLSL (3D Graphics, Math & Shaders)
| Kỹ Năng / Skill | Bằng Chứng Thực Tế Trong Dự Án | Mức Độ |
| :--- | :--- | :--- |
| **Custom GLSL Shader Engineering** | Viết 6 shader GLSL từ đầu: Dual-Lobe GGX Clearcoat + Micro-Flakes + Fresnel Iridescence (`CarPaintFlakeIridescentGLSL`), Analytic Wave Derivatives (`WetAsphaltMidnightGLSL`), Instanced 800V X-Ray (`Battery800VXRayGLSL`), Laminar Streamlines (`AeroWindStreamlineGLSL`), Mountain Haze Sky (`ArchitecturalCoveSkyGLSL`), và Gaussian Smoke Sheets (`AeroSmokeRibbonGLSL`). | Master |
| **Parametric 3D Modeling & UV Math** | Xây dựng bộ lofter monocoque C² kín nước (`hypercarSculpt.ts`), uốn dải khói theo `CatmullRomCurve3` + vector pháp tuyến (`createFlatRibbonGeometry`), và chuẩn hóa UV chiếu hộp không gian thế giới (`normalizeWorldBoxUVs`). | Master |
| **Procedural PBR & PMREM IBL** | Tự sinh 12 `DataTexture` albedo/normal/roughness (`createVeloxPbrTexturePack`), `CanvasTexture` OLED buồng lái & Pit-Wall 512×256, và Dual PMREM HDRI (`studioEnvironment.ts`) không cần tải asset nặng ngoài mạng. | Senior+ |
| **Articulated 3D Character Rigging & Choreography** | Dựng hệ xương phân cấp cho `VeloxChiefRaceEngineer` và 2 kỹ thuật viên Pit-Crew (pelvis, hip, knee, torso, head, shoulder, elbow) kết hợp state machine `pitCrewActivityDirector.ts` với frame-rate-independent damping (`1 - exp(-lambda * dt)`). | Senior+ |
| **Web Audio Synthesis** | `EvHarmonicSynth` dùng Web Audio API tổng hợp hòa âm động cơ điện 800V biến thiên theo tốc độ và gia tốc G thời gian thực. | Senior |

### C. Vật Lý Tính Toán & Mô Hình Tài Chính (Computational Physics & FinTech)
| Kỹ Năng / Skill | Bằng Chứng Thực Tế Trong Dự Án | Mức Độ |
| :--- | :--- | :--- |
| **Longitudinal & Lateral Vehicle Dynamics** | `drivePhysicsEngine.ts` (sub-stepping `1/48s`, torque/power hyperbola, tire grip limits, chassis pitch/roll, thermal brake disc heating, active air-brake `+28°`) và `launchControl.ts` (`dt = 0.02s`, SOC derating). | Master |
| **Aerodynamics & Thermodynamics** | Tính mật độ không khí `rho(T) = P / (R * T_K)`, lực cản gió `0.5 * rho * Cd * A * v^2`, lực ép mặt đường (`Cl` theo góc cánh gió), hệ số nhiệt pin và công suất bơm nhiệt HVAC (`evPhysics.ts`). | Senior+ |
| **Circuit & Elevation Energy Modeling** | `ghostTelemetryEngine.ts` (12 sector trên 3 trường đua quốc tế, tính năng lượng tái sinh phanh) và `routePlannerEngine.ts` (công thế năng `m*g*dh` cho đèo Bảo Lộc / Prenn `+1,520m` và lịch trạm siêu sạc 350 kW). | Senior+ |
| **Corporate Finance, PMT & Tax-Shield Modeling** | `corporateTaxShieldEngine.ts` & `fleetLeasingEngine.ts`: Khấu hao tài sản 5 năm, lá chắn thuế TNDN CIT `20%`, thuê hoạt động lãi suất xanh `6.8%`, chiết khấu đội xe `0-8%`, công thức trả góp PMT, giá trị còn lại và so sánh ICE benchmark. | Senior+ |
| **Offline Payment Standard (EMVCo VietQR)** | `vietQr.ts` & `QrSvg.tsx`: Sinh chuỗi EMVCo VietQR (MBBank BIN `970422`) tính tổng kiểm tra CRC16-CCITT ngay trên trình duyệt. | Senior |

### D. Kỹ Thuật Hiệu Năng, Bảo Mật & Kiểm Thử (Performance, Security & Quality Rigor)
| Kỹ Năng / Skill | Bằng Chứng Thực Tế Trong Dự Án | Mức Độ |
| :--- | :--- | :--- |
| **60 FPS WebGL2 & SwiftShader Optimization** | `0 PointLight`, `0 MeshPhysicalMaterial`, `mergeStaticGeometries` (`64` draw calls / `47.6k` tris), static shadow invalidation, WebGL2 `fenceSync`, adaptive DPR, passive scroll yield, và `tvt:pause-bg-webgl` lifecycle hook. | Master |
| **React 19 Rendering & Bundle Architecture** | Direct-DOM refs cho HUD 60 FPS (`syncDriveHudDomRefs`, `ClientPerfTelemetryGuard`), `startTransition` & `useDeferredValue`, Rollup manual chunking (`react`, `three`, `stage-3d`, deferred `workbench-deep`, lazy `ProjectDocsDrawer`). | Master |
| **Security & Zero-XSS Engineering** | Strict OWASP CSP tại `index.html` và `nginx.conf`, security headers (`nosniff`, `DENY`, `Referrer-Policy`), pure React JSX Markdown renderer (`0 dangerouslySetInnerHTML`, `0 innerHTML`, `0 eval`). | Senior+ |
| **Automated Multi-Gate Verification & CI/CD** | 11 bộ Vitest (180+ tests), 42 xUnit tests (`--warnaserror`), budget gate tự động kiểm tra số tam giác/shader/PointLight/line-of-sight, và Playwright E2E + visual audit `1440×900` & `390×844` trên SwiftShader. | Master |

---

## 3. Mẫu Kiến Trúc Tiêu Biểu / Design Patterns Demonstrated

- **Pure Functional Core / Imperative Shell**: Toàn bộ 16 file trong `src/engines/` và `Velox.Domain` là hàm/dịch vụ thuần tất định, dễ test đơn vị và bảo đảm parity tuyệt đối giữa Frontend và Backend; lớp React & Three.js chỉ đóng vai trò trình diễn và điều phối IO.
- **Observer & Event-Driven Resource Lifecycle**: Sử dụng `IntersectionObserver`, `ResizeObserver`, `visibilitychange`, `prefers-reduced-motion`, và sự kiện tùy biến `tvt:pause-bg-webgl` kết hợp giải phóng triệt để GPU (`disposeObjectTree`, `pbrPack.dispose`, `renderer.dispose`) để chống rò rỉ bộ nhớ WebGL.
- **Progressive Hydration & Deferred Prefetching**: Sân khấu 3D chính hiển thị tức thì tại `T=0`, trong khi 7 phòng thí nghiệm bên dưới (`WorkbenchDeep`) được prefetch sau `1.4s` và mount mượt qua `startTransition`, còn tài liệu dự án (`ProjectDocsDrawer`) chỉ nạp lazy theo nhu cầu.
- **Deterministic Hashing & URL State Serialization**: Mã hóa cấu hình thành mã `VLX-*` bằng FNV-1a 32-bit và đồng bộ hai chiều với `window.location.hash` cho phép chia sẻ trạng thái không cần cơ sở dữ liệu trung gian.
