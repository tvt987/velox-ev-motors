# 02. Hướng Dẫn Sử Dụng / Interactive User Guide — Velox EV Motors

> Tài liệu hướng dẫn chi tiết từng bước khai thác trọn vẹn Showroom 3D, đội kỹ thuật Living Pit-Bay, Hầm Gió Khí Động, Chế Độ Xuất Phát Launch Mode, Giả Lập Lái 3D, Đấu Trường Ghost Telemetry và Công Cụ Tài Chính Thuế TNDN / TCO.

---

## 1. Thanh Điều Hướng & Tùy Chỉnh Nhanh / Top Masthead & Global Controls

Thanh tiêu đề cố định (`48px` sticky header) cung cấp các thao tác toàn cục:
- **Mã Cấu Hình & Tổng Giá Trực Tiếp**: Hiển thị mã build FNV-1a (ví dụ `VLX-GT9-XXXX`) và tổng giá theo tiền tệ đang chọn.
- **Chia Sẻ Link (`Share`)**: Mã hóa toàn bộ cấu hình vào URL hash (`#build=...`) và sao chép vào clipboard để gửi khách hàng hoặc đồng nghiệp mở lại chính xác thông số.
- **Kho Cấu Hình (`Vault`)**: Lưu nhiều bản build vào `localStorage`, nạp lại tức thì hoặc quản lý phiếu đặt lịch lái thử.
- **Chuyển Ngôn Ngữ (`EN` / `VI`) & Tiền Tệ (`VNĐ` / `USD`)**: Cập nhật ngay toàn bộ giao diện, thông số kỹ thuật, bảng giá (`25,400 VNĐ/USD`) và báo giá tài chính.
- **Tương Phản Giao Diện (`Dark` / `Light`) & Phím Tắt (`?`)**: Chuyển đổi theme tối Obsidian / sáng Daylight và mở bảng phím tắt nhanh.
- **Tài Liệu Dự Án (`Docs`)**: Mở trình đọc tài liệu kỹ thuật 4 phần này; khi mở, WebGL nền tự động tạm dừng (`0%` GPU) và phục hồi ngay khi đóng.

---

## 2. Điều Khiển Sân Khấu 3D & 5 Chế Độ Liền Mạch / 3D Stage Controls & Single-Canvas Modes

Sân khấu WebGL2 (`VeloxStage3D`) duy trì một `<canvas>` duy nhất không bao giờ unmount khi bạn chuyển chế độ:

### 5 Chế Độ Trên Thanh Đỉnh Sân Khấu (Top Stage Bar)
1. **Showroom**: Không gian Obsidian Atelier với đèn softbox trần và mặt sàn nhựa đường ướt phản chiếu (`WetAsphaltMidnightGLSL`).
2. **Alpine Noon (Trưa Alpine)**: Chuyển sang bầu trời núi Alpine 12:30 với sương mù chân trời (`ArchitecturalCoveSkyGLSL`) và ánh sáng ban ngày PMREM.
3. **Wind Tunnel (Hầm Gió)**: Bật luồng khí động học `AeroWindStreamlineGLSL` và tự động nâng tốc độ gió lên `180 km/h` nếu đang dưới `160 km/h`, hiển thị lực ép mặt đường (`Downforce kg`) và hệ số `Cd` thực tế.
4. **800V Cutaway (Cắt Lớp 800V)**: Chuyển thân vỏ sang chế độ holographic bán trong suốt, nâng vòm kính lên `0.34m`, lộ rõ khối pin thể rắn 800V, ống làm mát và dòng điện SiC chạy qua shader `Battery800VXRayGLSL`.
5. **Drive Simulator (Lái Thử 3D)**: Kích hoạt ngay cao tốc đêm 3 làn để lái thử trực tiếp và đua Ghost 0-400m.

### Thao Tác Chuột, Camera, Hotspots & Thanh Tốc Độ Lăn Bánh
- **Xoay & Thu Phóng 3D**: Kéo chuột trái để xoay quỹ đạo quanh xe; bấm nút `+` / `-` hoặc giữ `Ctrl + Cuộn chuột` để zoom trong khoảng bán kính `2.05m - 8.40m`.
- **6 Góc Máy Cài Sẵn (Camera Presets)**: `3/4 Hero`, `Front` (Mũi xe), `Rear` (Đuôi xe), `Gullwing` (tự động mở cửa cánh chim), `Cockpit` (vào trong khoang lái, hiển thị bảng **VELOX OS 4.0**), và `Wheel` (cận cảnh phanh gốm 420mm).
- **5 Điểm Tương Tác Raycast (Hotspots)**: Di chuột và nhấp trực tiếp lên xe để đóng/mở **Cửa Cánh Chim (Gullwing Doors)**, bật/tắt **Đèn Matrix LED**, nâng/thu **Cánh Gió Carbon Chủ Động**, soi **Phanh Gốm 420mm**, hoặc bật **Cắt Lớp Pin 800V**.
- **Công Cụ Phần Cứng & Soi Shader**: Nút `Tunnel` (Hầm đêm Neon), `Orbit` (tự xoay 360°), `Hotspots` (bật/tắt nhãn hover), và `GLSL Inspector` (mở bảng điều chỉnh thông số shader/ánh sáng trực tiếp).
- **Thanh Trượt Tốc Độ Lăn Bánh (`0 - 260 km/h`)**: Kéo thanh trượt để quay bánh xe theo vận tốc góc thực (`omega = v / R`), tự động bung cánh gió sau khi vượt `120 km/h`, đồng thời cập nhật công suất cản gió (`kW`), lực ép (`kg`), tầm chạy ước tính (`km`) và màn hình OLED trong buồng lái.
- **Bảng VELOX OS 4.0 (Góc Nhìn Cockpit)**: Đổi 4 màu đèn viền nội thất LED (`Cobalt Pulse`, `Emerald Calm`, `Crimson Track`, `Champagne Lounge`), chuyển chế độ lái `Eco / Sport / Track`, và bật âm thanh động cơ điện 800V (`Synth`).

### Phím Tắt Bàn Phím (Studio Shortcuts)
| Phím / Key | Chức Năng / Action |
| :--- | :--- |
| `1`, `2`, `3`, `4` | Chuyển nhanh 4 chế độ sân khấu: `1` Showroom, `2` Wind Tunnel, `3` 800V Cutaway, `4` 3D Drive Simulator |
| `Space` | Bật/tắt tự động xoay 360° (khi không ở trong Drive Simulator) |
| `R` | Đặt lại góc camera về `3/4 Hero` (hoặc reset lần chạy khi đang ở Drive Simulator) |
| `L` | Chuyển nhanh ngôn ngữ `EN` <-> `VI` |
| `?` / `Esc` | Mở/đóng bảng phím tắt hoặc đóng cửa sổ Docs / Inspector |

---

## 3. Kịch Bản Đội Pit-Crew Sống Động / Living World Pit-Lane Choreography

Thanh **Pit Lane Scenario Bar** nằm ở cạnh dưới sân khấu 3D (khi không ở chế độ lái thử hay góc nhìn buồng lái) cho phép bạn theo dõi tự động (`Auto-Cycle`) hoặc chọn thủ công từng pha hoạt động của **Chief Race Engineer** và đội kỹ thuật:

| Pha / Phase | Thời Lượng Auto | Diễn Biến 3D Trên Sân Khấu | Thông Số Màn Hình Pit-Wall |
| :--- | :--- | :--- | :--- |
| **1. Engineer Brief** (`Kỹ Sư Kiểm Tra`) | `7.5 s` | **Chief Race Engineer** đứng cạnh trạm màn hình kép, quét thông số gói pin 800V, ra hiệu tay và quan sát kiểm tra thân xe. | `PIT BAY BRIEFING` · `PACK 800V · 34°C` · `SOC 88% · READY` |
| **2. 2.1s Pit-Stop** (`Pit-Stop 2.1 Giây`) | `7.0 s` | Kỹ thuật viên súng bắn ốc hạ gối quỳ xuống trục bánh sau trái kích hoạt **vòng khóa mô-men `620 Nm`** quay ngược chiều; kỹ thuật viên sạc cắm ống **cáp làm mát 480 kW** vào hông xe với 5 vòng xung năng lượng emerald chạy dọc dây; thân xe nhích lên `0.028m` như kích nâng pit. | `2.1s PIT-STOP LIVE` · `NUT LOCK 620 NM` · `480 KW UMBILICAL` |
| **3. Aero Tunnel** (`Thử Khí Động Học`) | `7.0 s` | Đội kỹ thuật lùi khỏi vùng an toàn (`75%`), **7 dải khói khí động học (`AeroSmokeRibbonGLSL`)** lướt qua mũi, nóc và cánh gió sau; cánh gió nâng góc `+0.22 rad`, gầm xe ép thấp `0.022m` dưới lực ép `245 kg`, bánh xe quay ở tốc độ `175 km/h`. | `CFD AERO TUNNEL` · `FLOW 175 KM/H` · `DOWNFORCE 245 KG` |
| **4. Launch Mode** (`Sẵn Sàng Xuất Phát`) | `6.5 s` | Toàn đội rút hẳn khỏi chu vi (`100%`), **Chief Race Engineer** giơ cao **gậy đèn xanh Launch Baton**; xe hạ trọng tâm mạnh (`0.068m`) và chúi mũi (`rake -0.016 rad`), cùm phanh gốm 420mm rực sáng màu hổ phách (preload torque) kèm rung động vi mô sẵn sàng phóng. | `LAUNCH CLEARANCE` · `TORQUE PRELOAD` · `GREEN GO · 2.10s` |

- **Mẹo sử dụng**: Nhấn vào bất kỳ nút pha nào để khóa pha đó và chuyển camera sang góc quay điện ảnh tối ưu (`cameraHint`). Nhấn **Auto-Cycle** để mở lại vòng lặp tự động 4 pha.

---

## 4. Giả Lập Lái Thử 3D & Đua Ghost 0-400m / 3D Drive Simulator Walkthrough

1. Nhấn nút **Drive Simulator (Lái Thử 3D)** ở góc phải thanh trên sân khấu (hoặc phím `4`).
2. **Điều khiển xe**:
   - Bàn phím: `W` / `Up` (Ga), `S` / `Down` (Phanh), `A`/`D` hoặc `Left`/`Right` (Đánh lái 3 làn), `Space` (Phanh tay), `Shift` (Kích hoạt 800V SiC Boost).
   - Màn hình cảm ứng / chuột: Nhấn giữ trực tiếp các nút bàn đạp trên HUD.
3. **Đua Drag 0-400m với Hologram Ghost**:
   - Chọn đối thủ ở góc trên bên trái: **Taycan Turbo GT** (`9.40s`), **Rimac Nevera** (`8.58s`), hoặc **Model S Plaid** (`9.25s`).
   - Nhấn **Race Ghost (0-400m)** -> Hệ thống đếm ngược `3-2-1` và tự động kéo ga (có thể cắt ngang bằng phanh hoặc đánh lái chuyển làn).
   - Quan sát trên HUD 60 FPS: Tốc độ tức thời (`km/h`), đồng hồ `0-100 km/h`, biểu đồ **G-Force** dọc/ngang, công suất `800V OUT` vs tái sinh `REGEN (kW)`, nhiệt độ đĩa phanh `DISC °C` (đĩa phanh đỏ rực khi phanh gấp), cánh gió **AIR-BRAKE +28°**, và thanh chênh lệch cự ly (`+m AHEAD` / `-m BEHIND`).
4. **Chuyển Góc Nhìn & Âm Thanh**: Nhấn nút Camera để đổi giữa **Chase POV** và **Cockpit POV** (có bảng kính lái AR), nhấn nút loa để bật tổng hợp tần số động cơ điện `EvHarmonicSynth`.

---

## 5. Cấu Hình Xe, Xuất Poster PNG & So Sánh Song Song / Configurator, Poster & Dual-Spec Compare

Bảng cấu hình bên phải (`384px` Atelier Sidebar) cho phép tùy chỉnh 7 nhóm hạng mục:
1. **Nền Tảng Xe**: Chuyển đổi giữa *Velox GT-9*, *Velox Cross-X*, và *Velox Urban-S* (mô hình 3D và tỷ lệ pit-bay được tái dựng tức thì).
2. **Màu Sơn Clearcoat Flake**: 6 màu sơn ánh kim có hiệu ứng chuyển sắc Fresnel.
3. **Kích Cỡ Mâm (`19" / 20" / 21"`), Kiểu Mâm (`Aero-Blade` / `Track-Mesh Forged Mag`), Gói Khí Động (`GT Standard` / `Forged Satin Carbon`), Cùm Phanh & Nội Thất, Autonomous FSD**: Mọi thay đổi cập nhật ngay thông số WLTP, `0-100`, `Cd`, khối lượng và tổng giá.
4. **Công Cụ Đầu Ra**:
   - **Export Poster PNG**: Chụp đồng bộ WebGL2 `<canvas>` kết hợp Canvas 2D thành ảnh `1600×900` gồm mã build, thông số, giá VNĐ/USD và mã QR xác thực offline.
   - **Compare Spec A vs B**: Mở cửa sổ so sánh song song, ghim cấu hình hiện tại vào A hoặc B, hoán đổi A/B và đối chiếu giá, khối lượng, lực ép ở `200 km/h`, thuê 5 năm và CIT 20%.
   - **Lưu Build / Xuất CSV, Markdown, JSON / In A4 Dossier**.

---

## 6. Phòng Thí Nghiệm Ghost Arena, Launch Lab, Lộ Trình Sạc & Thuế TNDN TCO / Engineering Workbench

Cuộn xuống dưới (hoặc chọn trên thanh điều hướng đỉnh) để mở 7 tab chuyên sâu trong `WorkbenchDeep`:

1. **Ghost Arena & Track Telemetry (`#ghost-arena`)**:
   - Chọn trường đua (*Nürburgring Nordschleife*, *Laguna Seca*, *Suzuka GP*), đối thủ (*Porsche Taycan Turbo GT* hoặc *Rimac Nevera*) và bộ lốp (*Michelin Pilot Sport Cup 2R* hoặc *Pirelli P Zero Trofeo RS*).
   - Xem phân tách 12 sector: thời gian từng sector, delta từng đoạn, năng lượng tái sinh phanh (regen kWh) và bản đồ tốc độ.
2. **Launch Control Lab (`#launch-control`)**:
   - Chọn chế độ lái (`Eco`, `Sport`, `Track`), mặt đường (`Track Slicks`, `Dry Asphalt`, `Wet Rain`) và mức pin `SOC %` (`15-100%`).
   - Nhấn chạy Dyno để xem đường cong gia tốc, thời gian `0-100`, `0-200`, `0-400m`, vận tốc qua vạch đích (`trap speed`), lực G cực đại và công suất xả pin 800V.
3. **Spec Arena (`#arena`)**: Đối chiếu trực quan cả 3 dòng xe GT-9, Cross-X, Urban-S và chọn nhanh để nạp lên sân khấu 3D.
4. **Range Physics Lab (`#physics`)**: Điều chỉnh vận tốc hành trình (`40-180 km/h`), nhiệt độ môi trường (`-20` đến `55 °C`), chế độ điều hòa HVAC (`Off / Eco / Standard / Max`) và gió ngược để kiểm chứng tầm chạy thực tế so với WLTP.
5. **Vietnam 350 kW Routes (`#routes`)**: Chọn tuyến cao tốc Việt Nam (ví dụ *TP.HCM - Đà Lạt 308 km, leo cao +1,520m*), số hành khách, SOC xuất phát -> Hệ thống tính biểu đồ độ cao, số trạm siêu sạc 350 kW cần dừng và SOC lúc đến đích (`>= 15%`).
6. **Finance, Fleet & Tax-Shield TCO (`#finance`)**:
   - **Trade-In Estimator**: Ước tính giá trị thu cũ xe xăng để khấu trừ vốn đối ứng.
   - **Bank Auto-Loan PMT**: Tính trả góp hàng tháng và lịch trả nợ gốc/lãi.
   - **Corporate CIT 20% Tax Shield & Fleet ROI**: Nhập quy mô đội xe (`1-20 xe`, chiết khấu `0%-8%`), thuế suất CIT (`20%`), quãng đường năm và bật/tắt miễn lệ phí trước bạ `0%` EV -> So sánh tổng chi phí ròng 5 năm giữa **Tiền Mặt (Cash)**, **Thuê Hoạt Động 5 Năm (Lease 6.8%)**, **Khấu Hao CIT 20%** và mốc **Porsche Panamera 9.8 tỷ VNĐ**, kèm khuyến nghị cấu trúc tối ưu nhất.
7. **Showroom Booking & VietQR (`#showroom`)**: Chọn showroom, ngày giờ, điền thông tin để khóa slot chống trùng lặp và quét mã **MBBank VietQR** cọc ưu tiên `20,000,000 VNĐ`.
