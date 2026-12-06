# 01. Tổng Quan Dự Án / Project Overview — Velox EV Motors v7.0

> **Nền tảng**: Full-Stack 800V Electric Hypercar Configurator, Living Pit-Bay Atelier, Aerodynamic Wind-Tunnel, 3D Highway Drive Simulator & `.NET 10` Dealership Monorepo  
> **Tác giả / Solution Architect**: Trương Văn Tình (TVT Studio)  
> **Phiên bản**: `7.0.0` (Frontend React 19 + Three.js WebGL2 / Backend Clean Architecture `.NET 10` Minimal API)

---

## 1. Bài Toán Thực Tế / Real-World Domain Problem

### Tiếng Việt
Thị trường xe điện hiệu năng cao (800V EV & Hypercar) tại Việt Nam và quốc tế tồn tại ba khoảng trống kỹ thuật - kinh doanh lớn trong trải nghiệm mua xe trực tuyến:

1. **Cấu hình tĩnh thiếu minh bạch vật lý**: Phần lớn showroom trực tuyến chỉ đổi ảnh 2D khi chọn mâm, gói khí động học hay lốp xe, không lượng hóa tác động tới hệ số cản gió (`Cd`), lực ép mặt đường (`Downforce`), tầm hoạt động thực tế (theo nhiệt độ môi trường, gió ngược, điều hòa HVAC, độ cao địa hình) hay khả năng tăng tốc `0-100 km/h`.
2. **Mơ hồ giữa Giá Niêm Yết và Tổng Chi Phí Sở Hữu (TCO / Thuế TNDN)**: Khách hàng doanh nghiệp (Fleet CFO) và cá nhân khó so sánh trực tiếp giữa Mua Tiền Mặt, Thuê Hoạt Động 5 năm (Green Lease) và Mua Khấu Hao Tài Sản Doanh Nghiệp (lá chắn thuế TNDN CIT `20%`) kèm ưu đãi miễn lệ phí trước bạ `0%` cho xe điện tại Việt Nam so với xe sang động cơ đốt trong (`Porsche Panamera 9.8 tỷ VNĐ`).
3. **Rủi ro tranh chấp đặt lịch lái thử (Double-Booking) & lệch logic Frontend/Backend**: Khi nhiều khách hàng cùng khóa một khung giờ lái thử hoặc bấm gửi lặp lại trên mạng yếu, hệ thống thiếu `Idempotency-Key` và `Optimistic Concurrency` sẽ phát sinh trùng lịch; đồng thời công thức định giá và vật lý dễ sai lệch giữa trình duyệt (TypeScript) và máy chủ (C# `.NET 10`).

### English
High-performance 800V EV and hypercar retail faces three recurring engineering and commercial gaps online:

1. **Static Configurators Detached from Physics**: Conventional dealership sites swap pre-rendered images without quantifying how wheel sizes, forged-carbon aero kits, tire compounds, ambient temperature, HVAC heat-pump loads, and mountain elevation impact aerodynamic drag (`Cd`), downforce (`kg`), real-world range (`km`), and `0-100 km/h` acceleration.
2. **Opaque Total Cost of Ownership & Tax Structuring**: Both individual buyers and Fleet CFOs lack an auditable calculator comparing Cash Purchase, 5-Year Green Operating Lease, and Corporate CIT `20%` Depreciation Tax-Shield ownership alongside Vietnam's `0%` BEV registration fee exemption against luxury ICE benchmarks (`9.8B VND` Porsche Panamera).
3. **Concurrency & Cross-Stack Parity Risks**: Showroom test-drive reservations fail under burst load without atomic slot locking, idempotent retries, and optimistic concurrency tokens; pricing and telemetry equations frequently drift between browser UI code and backend APIs.

---

## 2. Mục Tiêu Hệ Thống & Danh Mục Xe 800V / System Goals & 800V Lineup

Velox EV Motors hợp nhất showroom 3D thời gian thực đạt chuẩn 60 FPS với hệ động cơ tính toán tất định (deterministic physics & financial engines) được kiểm chứng chéo giữa TypeScript và C# `.NET 10` qua bộ `tests/golden_vectors.json`.

| Mẫu Xe / Model | Mã / Code | Phân Khúc / Segment | Kiến Trúc Pin 800V | Công Suất / Mô-men | 0-100 km/h | WLTP | Cd | Sạc 10-80% | Giá Cơ Bản (VNĐ) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Velox GT-9** | `GT-9` | Flagship Electric Grand Tourer | 118 kWh Solid-State 800V | 560 kW / 751 hp / 980 Nm (1,280 Nm Track Overboost) | 2.90 s (2.10 s Launch) | 720 km | 0.190 | 17 phút (350 kW) | 2,490,000,000 |
| **Velox Cross-X** | `CX-1` | All-Terrain Performance SUV | 98 kWh NCM-811 800V | 410 kW / 550 hp / 760 Nm | 3.80 s | 610 km | 0.245 | 19 phút (320 kW) | 1,890,000,000 |
| **Velox Urban-S** | `US-7` | Precision Compact Fastback | 78 kWh LFP-SiC 800V | 260 kW / 349 hp / 490 Nm | 4.90 s | 545 km | 0.220 | 21 phút (240 kW) | 1,180,000,000 |

---

## 3. Năng Lực Chủ Lực / Flagship Capabilities

- **Persistent Single-Canvas 3D Hypercar Atelier (`VeloxStage3D.tsx`)**: Không gian showroom 3D WebGL2 liền mạch với thân xe monocoque lofting C² mượt mà (`hypercarSculpt.ts`), 6 shader GLSL tùy biến (`CarPaintFlakeIridescentGLSL`, `WetAsphaltMidnightGLSL`, `Battery800VXRayGLSL`, `AeroWindStreamlineGLSL`, `ArchitecturalCoveSkyGLSL`, `AeroSmokeRibbonGLSL`), 4 môi trường ánh sáng (`Obsidian Studio`, `Alpine Noon 12:30`, `Neon Tunnel`, `Architectural Daylight Pavilion`) và 5 điểm chạm tương tác raycast (Cửa cánh chim, Đèn Matrix LED, Cánh gió Carbon chủ động, Phanh gốm 420mm, Khung gầm pin thể rắn 800V X-Ray).
- **Living World 3D Pit-Bay Choreography (`livingPitCrewActors.ts` + `pitCrewActivityDirector.ts`)**: Biến showroom từ vật thể tĩnh thành garage đường đua sống động với 4 nhân vật/cụm thiết bị 3D có khớp chuyển động theo 4 pha kịch bản tự động và thủ công.
- **3D Highway Drive Simulator & 0-400m Ghost Drag Race (`drivePhysicsEngine.ts`)**: Chuyển đổi tức thì ngay trên cùng một WebGL2 canvas sang cao tốc đêm mặt đường ướt 3 làn, điều khiển trực tiếp bằng bàn phím hoặc bàn đạp cảm ứng, đối đầu 0-400m với Ghost 3D của *Porsche Taycan Turbo GT*, *Rimac Nevera*, và *Tesla Model S Plaid* kèm tổng hợp âm thanh điện tử 800V Web Audio (`EvHarmonicSynth`).
- **7 Phòng Thí Nghiệm Kỹ Thuật & Tài Chính (`WorkbenchDeep.tsx`)**:
  1. **Ghost Telemetry Arena & Track Lab**: Phân tích 12 sector đối đầu *Taycan Turbo GT* / *Rimac Nevera* tại *Nürburgring Nordschleife (20.83 km)*, *Laguna Seca (3.602 km)*, *Suzuka GP (5.807 km)* với 2 dòng lốp *Michelin Pilot Sport Cup 2R* và *Pirelli P Zero Trofeo RS*.
  2. **Launch Control Lab**: Tích phân động lực học dọc (`dt = 0.02s`), mô phỏng độ bám mặt đường (`Slicks`, `Dry`, `Wet`), suy giảm công suất khi SOC thấp (`<30%`) và cánh gió chủ động (`>120 km/h`).
  3. **Spec Arena & Dual-Spec Comparator (`Spec A` vs `Spec B`)**: So sánh song song giá VNĐ/USD, khối lượng, lực ép ở `200 km/h`, tầm chạy WLTP, thuê 5 năm và CIT 20%.
  4. **Real-World Range Physics Lab**: Tính mật độ không khí theo định luật khí lý tưởng `rho(T)`, hiệu suất nhiệt pin (`18-28 °C`), tải máy nén HVAC và phân tách tỷ trọng tổn hao Khí động / Cản lăn / Điều hòa.
  5. **Vietnam 350 kW Supercharger Route Planner**: Hoạch định tuyến liên tỉnh Việt Nam (*TP.HCM - Phan Thiết*, *TP.HCM - Đà Lạt +1,520m*, *TP.HCM - Nha Trang*, v.v.) tính công thế năng leo đèo và bảo đảm SOC đích `>= 15%`.
  6. **Finance, Trade-In, Fleet ROI & Corporate CIT 20% Tax Shield**: Định giá thu cũ đổi mới, bảng khấu hao vay ngân hàng PMT, chiết khấu đội xe `0%-8%` (1-20 xe) và so sánh TCO 5 năm.
  7. **Showroom Booking & Offline VietQR (`vietQr.ts`)**: Đặt lịch chống trùng khung giờ + mã VietQR MBBank (EMVCo CRC16) cho khoản cọc ưu tiên `20,000,000 VNĐ` + xuất **1-Click `1600×900` Studio Spec Poster PNG** kèm mã QR xác thực cấu hình.

---

## 4. Các Nhân Vật 3D Living World / Living World 3D Actors

Hệ thống Living World trong `src/scene/livingPitCrewActors.ts` được điều phối bởi state machine thuần khiết `src/engines/pitCrewActivityDirector.ts` (không gọi `setState` mỗi khung hình, 0 `PointLight`, 0 `MeshPhysicalMaterial`):

| Nhân Vật / Cụm 3D | Tên Object3D | Vai Trò & Hoạt Cảnh Chuyển Động |
| :--- | :--- | :--- |
| **Kỹ Sư Trưởng Đường Đua (Chief Race Engineer)** | `VeloxChiefRaceEngineer` | Nhân vật 3D có khớp thân, đầu, vai, khuỷu tay, khuôn mặt mở rõ nét kèm tai nghe liên lạc LED; đọc dữ liệu 800V và giơ cao **gậy đèn tín hiệu xuất phát (Launch Baton)** phát sáng xanh khi mở cửa Launch Mode. |
| **Trạm Màn Hình Telemetry Pit-Wall** | `VeloxPitWallTelemetryRig` | Bàn điều khiển carbon/hợp kim gồm 2 màn hình rộng góc nghiêng hướng về kỹ sư & camera, vẽ `CanvasTexture 512×256` động hiển thị trạng thái pha, nhiệt độ pin, lực siết `620 Nm`, và 3 cụm đèn tín hiệu Launch-Tree trên đỉnh. |
| **Kỹ Thuật Viên Súng Siết Mâm (Wheel-Gun Tech)** | `VeloxPitTechWheelGun` | Kỹ thuật viên đội mũ bảo hiểm có khớp hông và đầu gối; hạ trọng tâm vào thế quỳ thể thao (athletic pit-stop crouch) trong pha `2.1s Pit-Stop`, kích hoạt **vòng xung khóa tâm ngược chiều Emerald/Cyan (`620 Nm`)** ngay trục bánh sau trái. |
| **Kỹ Thuật Viên Sạc Nhanh 800V & Trụ 480 kW** | `VeloxPitTechFastCharge` | Cắm ống cáp làm mát chất lỏng `480 kW` (`CatmullRomCurve3` + `TubeGeometry`) nối từ cần trụ sạc vào cổng sạc hông sau xe với 5 vòng xung năng lượng trượt dọc dây cáp và vòng khóa cổng sạc phát sáng. |
| **Hệ Thống Dải Khói Khí Động Học** | `VeloxAeroSmokeRibbons` | 7 dải khói khí động học (5 luồng qua mũi/nóc/cánh gió sau + 2 luồng rìa bên hông) dùng bespoke shader `AeroSmokeRibbonGLSL` chảy mượt ở `175 km/h` trong pha `Aero Tunnel`. |

---

## 5. Giá Trị Kinh Doanh & Kỹ Thuật / Business & Engineering ROI

| Khía Cạnh / Dimension | Tác Động Thực Tế / Quantifiable Impact |
| :--- | :--- |
| **Chuyển đổi Showroom & B2B Fleet** | Rút ngắn chu kỳ tư vấn xe điện cao cấp nhờ chứng minh minh bạch tiết kiệm `0%` lệ phí trước bạ Việt Nam, chiết khấu đội xe `0%-8%` và lá chắn thuế TNDN CIT `20%` ngay trên giao diện, kèm xuất Poster PNG `1600×900` & CSV/JSON báo giá trong 1 cú nhấp. |
| **An toàn Giao dịch Chịu Tải Cao** | Backend `.NET 10` dùng `Idempotency-Key` (hash SHA-256 payload, chặn thay đổi payload với HTTP `422`) và `Optimistic Concurrency` (`ETag` + `X-Velox-Version-Token`, HTTP `409` khi xung đột) — đạt `0` lỗi double-booking dưới benchmark 200 yêu cầu đồng thời. |
| **Kiểm chứng Đồng Nhất Đa Ngôn Ngữ** | Bộ `tests/golden_vectors.json` khóa chặt độ chính xác giữa TypeScript (Vitest) và C# `.NET 10` (xUnit) cho vật lý tầm hoạt động, động học 0-400m, TCO và lá chắn thuế doanh nghiệp. |
| **Hiệu năng Đồ Họa Đa Thiết Bị** | `47,660` tam giác trong `64` draw calls, `0 PointLight`, `0 MeshPhysicalMaterial`, cơ chế tự động hạ DPR, `fenceSync` WebGL2 và tạm dừng WebGL (`tvt:pause-bg-webgl`) giúp chạy mượt từ GPU rời tới SwiftShader headless. |
