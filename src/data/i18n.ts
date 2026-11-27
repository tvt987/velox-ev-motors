import type { Language } from '../types/velox';

export interface TranslationDict {
  nav: {
    studio: string;
    physics: string;
    finance: string;
    showroom: string;
    savedBuilds: string;
    bookDrive: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subline: string;
    orbitHint: string;
    view3d: string;
    viewSide: string;
    viewChassis: string;
    autoRotate: string;
    cameraHero: string;
    cameraSide: string;
    cameraTop: string;
    cameraRear: string;
    metricZeroHundred: string;
    metricWltp: string;
    metricCharge: string;
    metricAero: string;
    metricPower: string;
    metricArch: string;
  };
  configurator: {
    sectionTitle: string;
    selectModel: string;
    exteriorPaint: string;
    forgedWheels: string;
    interiorTrim: string;
    autonomousTitle: string;
    autonomousDesc: string;
    autonomousIncluded: string;
    autonomousAdd: string;
    included: string;
    buildCodeLabel: string;
    totalConfigured: string;
    optionsDelta: string;
    saveBuild: string;
    buildSavedToast: string;
    printDossier: string;
    exportCsv: string;
    exportMd: string;
    bookThisBuild: string;
    savedDrawerTitle: string;
    savedDrawerEmpty: string;
    loadBuild: string;
    deleteBuild: string;
    close: string;
  };
  physics: {
    eyebrow: string;
    title: string;
    subtitle: string;
    highwaySpeed: string;
    ambientTemp: string;
    hvacLoad: string;
    rimSyncNote: string;
    hvacOff: string;
    hvacEco: string;
    hvacStandard: string;
    hvacMax: string;
    realWorldRange: string;
    vsWltp: string;
    efficiency: string;
    batteryDraw: string;
    airDensity: string;
    thermalEff: string;
    powerSplitTitle: string;
    aeroDrag: string;
    rollingResistance: string;
    hvacAuxiliary: string;
    speedCurveTitle: string;
    corridorsTitle: string;
    nonStop: string;
    stopsNeeded: string;
    reserveArrival: string;
  };
  finance: {
    eyebrow: string;
    title: string;
    subtitle: string;
    tcoCardTitle: string;
    loanCardTitle: string;
    annualKm: string;
    electricityRate: string;
    petrolPrice: string;
    vnEvTaxToggle: string;
    vnEvTaxBadge: string;
    netSavings5Yr: string;
    regFeeSaved: string;
    fuelSaved: string;
    maintSaved: string;
    co2Avoided: string;
    co2Unit: string;
    evLabel: string;
    petrolLabel: string;
    yearPrefix: string;
    cumulativeTitle: string;
    downPayment: string;
    loanTerm: string;
    interestRate: string;
    monthsUnit: string;
    estimatedMonthly: string;
    effectiveAfterFuel: string;
    financedPrincipal: string;
    totalInterest: string;
    totalPayable: string;
  };
  showroom: {
    eyebrow: string;
    title: string;
    subtitle: string;
    selectShowroom: string;
    selectDate: string;
    selectSlot: string;
    slotOpen: string;
    slotReserved: string;
    slotBookedByYou: string;
    driverName: string;
    driverEmail: string;
    driverPhone: string;
    licenseConfirm: string;
    includeVietQrDeposit: string;
    confirmBooking: string;
    slotLockedError: string;
    invalidFieldsError: string;
    passTitle: string;
    passVerified: string;
    reservationId: string;
    downloadIcs: string;
    bookAnother: string;
    vietQrTitle: string;
    vietQrSubtitle: string;
    copyMemo: string;
    copied: string;
    depositRefundable: string;
    superchargerBays: string;
  };
  footer: {
    tagline: string;
    specsDisclaimer: string;
    credit: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  en: {
    nav: {
      studio: 'Studio',
      physics: 'Range Physics',
      finance: 'TCO & Finance',
      showroom: 'Showroom',
      savedBuilds: 'Saved Builds',
      bookDrive: 'Book Drive',
    },
    hero: {
      eyebrow: '800V SILICON-CARBIDE ARCHITECTURE',
      headline: 'Engineered Silence. Unfiltered Velocity.',
      subline:
        'Configure your bespoke Velox electric chassis in real time, validate WLTP range against true highway aerodynamics, and reserve your private showroom drive.',
      orbitHint: 'Drag to orbit 360° • Scroll disabled for smooth page flow',
      view3d: '3D Studio',
      viewSide: 'Aero Profile',
      viewChassis: '800V Chassis',
      autoRotate: 'Turntable',
      cameraHero: 'Hero 3/4',
      cameraSide: 'Profile',
      cameraTop: 'Overhead',
      cameraRear: 'Rear Aero',
      metricZeroHundred: '0–100 km/h',
      metricWltp: 'WLTP Range',
      metricCharge: '10–80% DC',
      metricAero: 'Drag Coeff',
      metricPower: 'Peak Output',
      metricArch: 'Architecture',
    },
    configurator: {
      sectionTitle: 'Specification Studio',
      selectModel: '01 / Vehicle Platform',
      exteriorPaint: '02 / Metallic Exterior Finish',
      forgedWheels: '03 / Forged Aero Wheels',
      interiorTrim: '04 / Cabin Architecture',
      autonomousTitle: 'Velox Pilot L3+ Autonomous FSD',
      autonomousDesc:
        'Roof-integrated solid-state LiDAR, Dual Orin-X 508 TOPS compute, Expressway Navigate-on-Pilot & Auto Park.',
      autonomousIncluded: 'ACTIVE ON BUILD',
      autonomousAdd: 'ADD PACKAGE',
      included: 'Included',
      buildCodeLabel: 'BUILD ID',
      totalConfigured: 'Configured Total',
      optionsDelta: 'Selected Options',
      saveBuild: 'Save Build',
      buildSavedToast: 'Build saved to local garage',
      printDossier: 'Print A4 Dossier',
      exportCsv: 'CSV Specs',
      exportMd: 'Markdown',
      bookThisBuild: 'Reserve Test Drive',
      savedDrawerTitle: 'Saved Garage Configurations',
      savedDrawerEmpty: 'No saved builds yet. Save your current specification to compare builds side by side.',
      loadBuild: 'Load in Studio',
      deleteBuild: 'Remove',
      close: 'Close',
    },
    physics: {
      eyebrow: 'AERODYNAMIC & THERMAL TELEMETRY',
      title: 'Real-World EV Range Physics Lab',
      subtitle:
        'No brochure optimism. Simulate true energy consumption across highway velocity, Vietnam tropical heat or highland cold, HVAC load, and your selected forged wheel drag.',
      highwaySpeed: 'Highway Cruising Speed',
      ambientTemp: 'Ambient Temperature',
      hvacLoad: 'Cabin Climate Control (Heat Pump)',
      rimSyncNote: 'Synced live with your configured chassis:',
      hvacOff: 'Off',
      hvacEco: 'Eco',
      hvacStandard: 'Auto 22°C',
      hvacMax: 'Max Cool',
      realWorldRange: 'Simulated Real-World Range',
      vsWltp: 'vs WLTP Rated',
      efficiency: 'Energy Efficiency',
      batteryDraw: 'Continuous Pack Draw',
      airDensity: 'Air Density ρ(T)',
      thermalEff: 'Pack Thermal Factor',
      powerSplitTitle: 'Real-Time Energy Loss Breakdown',
      aeroDrag: 'Aerodynamic Drag (v³)',
      rollingResistance: 'Tire Rolling Resistance',
      hvacAuxiliary: 'HVAC & Electronics',
      speedCurveTitle: 'Range Decay Curve vs Speed (60–130 km/h)',
      corridorsTitle: 'Vietnam Expressway Single-Charge Verification',
      nonStop: 'Non-Stop',
      stopsNeeded: 'DC Stop',
      reserveArrival: 'battery at arrival',
    },
    finance: {
      eyebrow: '5-YEAR OWNERSHIP & AUTO FINANCING',
      title: 'TCO vs Petrol SUV & Bank Auto-Loan',
      subtitle:
        'Quantify 5-year ownership savings including Vietnam 0% BEV registration fee exemption, reduced maintenance, and live monthly installment modeling.',
      tcoCardTitle: '5-Year Total Cost of Ownership',
      loanCardTitle: 'Bank Auto-Loan PMT Calculator',
      annualKm: 'Annual Mileage',
      electricityRate: 'Blended Electricity Tariff',
      petrolPrice: 'RON 95 Petrol Price',
      vnEvTaxToggle: 'Apply Vietnam 0% EV Registration Fee Exemption',
      vnEvTaxBadge: '0% BEV vs 10% Petrol Tax',
      netSavings5Yr: 'Total 5-Year EV Savings',
      regFeeSaved: 'Registration Fee Saved',
      fuelSaved: '5-Yr Energy vs Fuel Saved',
      maintSaved: '5-Yr Maintenance Saved',
      co2Avoided: 'Tailpipe CO₂ Avoided',
      co2Unit: 'tonnes',
      evLabel: 'Velox EV',
      petrolLabel: 'Comparable Petrol SUV',
      yearPrefix: 'Year',
      cumulativeTitle: 'Cumulative Operating + Registration Outflow (5 Years)',
      downPayment: 'Down Payment',
      loanTerm: 'Loan Tenure',
      interestRate: 'Annual Interest Rate',
      monthsUnit: 'months',
      estimatedMonthly: 'Estimated Monthly Installment',
      effectiveAfterFuel: 'Net Monthly After Fuel Savings',
      financedPrincipal: 'Financed Principal',
      totalInterest: 'Total 5-Yr / Term Interest',
      totalPayable: 'Total Payable (incl. Down)',
    },
    showroom: {
      eyebrow: 'PRIVATE FLAGSHIP EXPERIENCE',
      title: 'Showroom Test-Drive & Priority Reservation',
      subtitle:
        'Reserve an exclusive 60-minute performance drive at our Ho Chi Minh City, Hanoi, or Da Nang Ateliers. Real-time anti-double-booking slot lock with instant QR Pass.',
      selectShowroom: '01 / Select Flagship Atelier',
      selectDate: '02 / Preferred Date',
      selectSlot: '03 / Available Drive Window',
      slotOpen: 'Open',
      slotReserved: 'Reserved',
      slotBookedByYou: 'Locked by You',
      driverName: 'Driver Full Name',
      driverEmail: 'Email Address',
      driverPhone: 'Mobile Number (Vietnam / Intl)',
      licenseConfirm: 'I hold a valid B1/B2 or international driver license for test-drive verification.',
      includeVietQrDeposit: 'Include optional refundable Priority Build Deposit via VietQR (20M VNĐ)',
      confirmBooking: 'Lock Slot & Issue Reservation Pass',
      slotLockedError: 'Selected time slot is already locked. Please choose an open window.',
      invalidFieldsError: 'Please enter a valid full name, email address, phone number, and confirm license eligibility.',
      passTitle: 'VELOX TEST-DRIVE ACCESS PASS',
      passVerified: 'SLOT CONFIRMED & LOCKED',
      reservationId: 'RESERVATION ID',
      downloadIcs: 'Add to Calendar (.ics)',
      bookAnother: 'Book Another Slot',
      vietQrTitle: 'Priority Build Slot Deposit — VietQR NAPAS247',
      vietQrSubtitle: 'Scan directly with any Vietnamese banking app (EMVCo CRC-verified local QR).',
      copyMemo: 'Copy Transfer Memo',
      copied: 'Copied',
      depositRefundable: '100% refundable within 30 days • Locks Q2 production allocation',
      superchargerBays: '350kW Bays',
    },
    footer: {
      tagline: 'VELOX EV MOTORS — 800V Electric Architecture & Aerodynamic Mobility.',
      specsDisclaimer:
        'Physics telemetry, WLTP deltas, and Vietnam 5-year TCO models are computed deterministically client-side for configuration planning.',
      credit: 'Flagship Commercial Showcase by TVT Studio (Truong Van Tinh).',
    },
  },
  vi: {
    nav: {
      studio: 'Cấu Hình 3D',
      physics: 'Vật Lý Tầm Chạy',
      finance: 'TCO & Trả Góp',
      showroom: 'Showroom',
      savedBuilds: 'Xe Đã Lưu',
      bookDrive: 'Đặt Lái Thử',
    },
    hero: {
      eyebrow: 'KIẾN TRÚC ĐIỆN 800V SILICON-CARBIDE',
      headline: 'Tĩnh Lặng Tuyệt Đối. Tốc Độ Thuần Khiết.',
      subline:
        'Tùy biến khung gầm điện Velox trực quan 3D, kiểm chứng tầm hoạt động thực tế theo khí động học cao tốc và đặt lịch lái thử riêng tư tại showroom.',
      orbitHint: 'Kéo để xoay 360° • Cuộn trang mượt mà không bị kẹt khung',
      view3d: 'Studio 3D',
      viewSide: 'Khí Động Học',
      viewChassis: 'Khung Gầm 800V',
      autoRotate: 'Xoay Tự Động',
      cameraHero: 'Góc 3/4',
      cameraSide: 'Thân Xe',
      cameraTop: 'Trên Cao',
      cameraRear: 'Đuôi Xe',
      metricZeroHundred: '0–100 km/h',
      metricWltp: 'Chuẩn WLTP',
      metricCharge: 'Sạc 10–80%',
      metricAero: 'Hệ Số Cản Cd',
      metricPower: 'Công Suất Cực Đại',
      metricArch: 'Kiến Trúc Điện',
    },
    configurator: {
      sectionTitle: 'Phòng Cấu Hình Kỹ Thuật',
      selectModel: '01 / Nền Tảng Dòng Xe',
      exteriorPaint: '02 / Sơn Kim Loại Ngoại Thất',
      forgedWheels: '03 / Mâm Đúc Khí Động Học',
      interiorTrim: '04 / Kiến Trúc Nội Thất',
      autonomousTitle: 'Gói Tự Lái Velox Pilot L3+ FSD',
      autonomousDesc:
        'Cảm biến LiDAR thể rắn gắn mui, chip kép Orin-X 508 TOPS, dẫn đường cao tốc tự động & tự đỗ xe.',
      autonomousIncluded: 'ĐÃ KÍCH HOẠT',
      autonomousAdd: 'THÊM GÓI FSD',
      included: 'Tiêu chuẩn',
      buildCodeLabel: 'MÃ CẤU HÌNH',
      totalConfigured: 'Tổng Giá Cấu Hình',
      optionsDelta: 'Tùy Chọn Nâng Cấp',
      saveBuild: 'Lưu Cấu Hình',
      buildSavedToast: 'Đã lưu cấu hình vào gara cá nhân',
      printDossier: 'In Hồ Sơ A4 PDF',
      exportCsv: 'Xuất CSV',
      exportMd: 'Xuất Markdown',
      bookThisBuild: 'Đặt Lịch Lái Thử',
      savedDrawerTitle: 'Gara Cấu Hình Đã Lưu',
      savedDrawerEmpty: 'Chưa có cấu hình nào. Lưu cấu hình hiện tại để so sánh và mở lại nhanh.',
      loadBuild: 'Nạp Vào Studio',
      deleteBuild: 'Xóa',
      close: 'Đóng',
    },
    physics: {
      eyebrow: 'ĐO LƯỜNG KHÍ ĐỘNG HỌC & NHIỆT PIN',
      title: 'Phòng Mô Phỏng Vật Lý Tầm Chạy Thực Tế',
      subtitle:
        'Không chạy theo thông số quảng cáo. Mô phỏng chính xác tiêu thụ điện theo tốc độ cao tốc, nhiệt độ nắng nóng hay lạnh vùng cao, điều hòa và lực cản mâm xe bạn chọn.',
      highwaySpeed: 'Tốc Độ Hành Trình Cao Tốc',
      ambientTemp: 'Nhiệt Độ Môi Trường',
      hvacLoad: 'Chế Độ Điều Hòa Cabin (Bơm Nhiệt)',
      rimSyncNote: 'Đồng bộ trực tiếp với cấu hình hiện tại:',
      hvacOff: 'Tắt',
      hvacEco: 'Tiết Kiệm',
      hvacStandard: 'Tự Động 22°C',
      hvacMax: 'Làm Lạnh Cực Đại',
      realWorldRange: 'Quãng Đường Thực Tế Dự Kiến',
      vsWltp: 'so với chuẩn WLTP',
      efficiency: 'Hiệu Suất Tiêu Thụ',
      batteryDraw: 'Công Suất Xả Pin Liên Tục',
      airDensity: 'Mật Độ Không Khí ρ(T)',
      thermalEff: 'Hiệu Suất Nhiệt Pin',
      powerSplitTitle: 'Phân Tích Tổn Hao Năng Lượng Thời Gian Thực',
      aeroDrag: 'Lực Cản Khí Động Học (v³)',
      rollingResistance: 'Lực Cản Lăn Bánh Xe',
      hvacAuxiliary: 'Điều Hòa & Hệ Thống Phụ Trợ',
      speedCurveTitle: 'Biểu Đồ Suy Hao Quãng Đường Theo Tốc Độ (60–130 km/h)',
      corridorsTitle: 'Kiểm Chứng Hành Trình 1 Lần Sạc Cao Tốc Việt Nam',
      nonStop: 'Đi Thẳng',
      stopsNeeded: 'Trạm Sạc DC',
      reserveArrival: 'pin dự phòng khi đến',
    },
    finance: {
      eyebrow: 'CHI PHÍ SỞ HỮU 5 NĂM & TÀI CHÍNH',
      title: 'So Sánh TCO Với SUV Xăng & Trả Góp Ngân Hàng',
      subtitle:
        'Định lượng rõ ràng khoản tiết kiệm sau 5 năm nhờ miễn 100% lệ phí trước bạ xe điện tại Việt Nam, chi phí bảo dưỡng tối giản và tính toán trả góp PMT.',
      tcoCardTitle: 'Tổng Chi Phí Sở Hữu 5 Năm (TCO)',
      loanCardTitle: 'Bảng Tính Vay Mua Xe Ngân Hàng (PMT)',
      annualKm: 'Quãng Đường Di Chuyển / Năm',
      electricityRate: 'Giá Điện Sạc Bình Quân',
      petrolPrice: 'Giá Xăng RON 95',
      vnEvTaxToggle: 'Áp dụng ưu đãi 0% Lệ phí trước bạ xe điện Việt Nam',
      vnEvTaxBadge: '0% Xe Điện vs 10% Xe Xăng',
      netSavings5Yr: 'Tổng Tiết Kiệm Sau 5 Năm',
      regFeeSaved: 'Tiết Kiệm Trước Bạ',
      fuelSaved: 'Tiết Kiệm Điện vs Xăng (5 Năm)',
      maintSaved: 'Tiết Kiệm Bảo Dưỡng (5 Năm)',
      co2Avoided: 'Khí Thải CO₂ Cắt Giảm',
      co2Unit: 'tấn',
      evLabel: 'Velox Xe Điện',
      petrolLabel: 'SUV Xăng Tương Đương',
      yearPrefix: 'Năm',
      cumulativeTitle: 'Lũy Kế Chi Phí Lăn Bánh & Vận Hành (5 Năm)',
      downPayment: 'Tỷ Lệ Trả Trước',
      loanTerm: 'Thời Hạn Vay',
      interestRate: 'Lãi Suất Năm',
      monthsUnit: 'tháng',
      estimatedMonthly: 'Gốc + Lãi Dự Kiến Hàng Tháng',
      effectiveAfterFuel: 'Chi Phí Ròng Sau Khi Trừ Tiết Kiệm Xăng',
      financedPrincipal: 'Dư Nợ Vay Ngân Hàng',
      totalInterest: 'Tổng Tiền Lãi Toàn Kỳ',
      totalPayable: 'Tổng Số Tiền Thanh Toán',
    },
    showroom: {
      eyebrow: 'TRẢI NGHIỆM ATELIER RIÊNG TƯ',
      title: 'Đặt Lịch Lái Thử & Giữ Suất Ưu Tiên',
      subtitle:
        'Đặt khung giờ lái thử hiệu năng cao 60 phút tại Atelier TP.HCM, Hà Nội hoặc Đà Nẵng. Khóa khung giờ chống trùng lịch tức thì kèm Thẻ QR điện tử.',
      selectShowroom: '01 / Chọn Flagship Atelier',
      selectDate: '02 / Ngày Trải Nghiệm',
      selectSlot: '03 / Khung Giờ Lái Thử Còn Trống',
      slotOpen: 'Còn trống',
      slotReserved: 'Đã có khách',
      slotBookedByYou: 'Bạn đã khóa',
      driverName: 'Họ và Tên Người Lái',
      driverEmail: 'Địa Chỉ Email',
      driverPhone: 'Số Điện Thoại',
      licenseConfirm: 'Tôi sở hữu bằng lái xe hạng B1/B2 hoặc bằng quốc tế hợp lệ.',
      includeVietQrDeposit: 'Kèm tùy chọn đặt cọc giữ suất sản xuất ưu tiên qua VietQR (20 triệu ₫)',
      confirmBooking: 'Khóa Lịch & Xuất Thẻ QR Lái Thử',
      slotLockedError: 'Khung giờ này vừa được giữ. Vui lòng chọn khung giờ trống khác.',
      invalidFieldsError: 'Vui lòng nhập đầy đủ họ tên, email hợp lệ, số điện thoại và xác nhận bằng lái.',
      passTitle: 'THẺ XÁC NHẬN LÁI THỬ VELOX',
      passVerified: 'ĐÃ KHÓA KHUNG GIỜ THÀNH CÔNG',
      reservationId: 'MÃ ĐẶT LỊCH',
      downloadIcs: 'Thêm Vào Lịch (.ics)',
      bookAnother: 'Đặt Thêm Lịch Khác',
      vietQrTitle: 'Đặt Cọc Giữ Suất Sản Xuất — VietQR NAPAS247',
      vietQrSubtitle: 'Quét trực tiếp bằng mọi ứng dụng ngân hàng Việt Nam (chuẩn EMVCo tích hợp CRC).',
      copyMemo: 'Sao Chép Nội Dung CK',
      copied: 'Đã Sao Chép',
      depositRefundable: 'Hoàn cọc 100% trong 30 ngày • Giữ suất giao xe Quý 2',
      superchargerBays: 'Trụ Sạc 350kW',
    },
    footer: {
      tagline: 'VELOX EV MOTORS — Kiến Trúc Xe Điện 800V & Khí Động Học Hiệu Năng Cao.',
      specsDisclaimer:
        'Thông số vật lý, biến thiên WLTP và mô hình TCO 5 năm tại Việt Nam được tính toán trực tiếp theo công thức kỹ thuật.',
      credit: 'Dự án trưng bày thương mại bởi TVT Studio (Trương Văn Tình).',
    },
  },
};
