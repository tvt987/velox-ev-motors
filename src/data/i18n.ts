import type { Language } from '../types/velox';

export interface TranslationDict {
  nav: {
    studio: string;
    arena: string;
    physics: string;
    routes: string;
    finance: string;
    showroom: string;
    vault: string;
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
    cameraFront: string;
    cameraRear: string;
    cameraRoof: string;
    cameraWheel: string;
    cameraCockpit: string;
    xrayMode: string;
    xrayHudLabel: string;
    headlights: string;
    activeSpoiler: string;
    lightingLabel: string;
    lightingObsidian: string;
    lightingTunnel: string;
    lightingAlpine: string;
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
    savedTabBuilds: string;
    savedTabReservations: string;
    savedDrawerEmpty: string;
    reservationsEmpty: string;
    loadBuild: string;
    deleteBuild: string;
    cancelReservation: string;
    close: string;
  };
  arena: {
    eyebrow: string;
    title: string;
    subtitle: string;
    activeBadge: string;
    configureBtn: string;
    specMetric: string;
    basePrice: string;
    sprint: string;
    powerTorque: string;
    batteryPack: string;
    wltpRange: string;
    dragCoeff: string;
    supercharge: string;
    topSpeed: string;
    drivetrain: string;
    dimensions: string;
    curbWeight: string;
    leaderTag: string;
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
  routes: {
    eyebrow: string;
    title: string;
    subtitle: string;
    selectCorridor: string;
    highwaySpeed: string;
    cabinAc: string;
    passengers: string;
    departureSoc: string;
    paxUnit: string;
    distanceLabel: string;
    elevationGain: string;
    arrivalSoc: string;
    superchargerStops: string;
    nonStopBadge: string;
    stopUnit: string;
    charge10to80: string;
    tripChargeTime: string;
    totalTripTime: string;
    evTripCost: string;
    petrolTripCost: string;
    tripSavings: string;
    co2Saved: string;
    tripEnergy: string;
    climbPenalty: string;
    stationPlanTitle: string;
    nonStopMessage: string;
    corridorMapTitle: string;
    elevationProfileTitle: string;
    arriveLabel: string;
    departLabel: string;
  };
  tradeIn: {
    eyebrow: string;
    title: string;
    subtitle: string;
    applyToggle: string;
    appliedBadge: string;
    disabledBadge: string;
    selectVehicle: string;
    modelYear: string;
    odometer: string;
    condition: string;
    condExcellent: string;
    condGood: string;
    condFair: string;
    estimatedValue: string;
    baseMarket: string;
    mileageAdj: string;
    conditionAdj: string;
    loyaltyBonus: string;
    netPayableLabel: string;
    equityCovered: string;
    lessTradeIn: string;
    grossPrice: string;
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
    netVehiclePrice: string;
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
    vietQrModeLive: string;
    vietQrModeOffline: string;
    copyMemo: string;
    copied: string;
    depositRefundable: string;
    superchargerBays: string;
    vaultStripTitle: string;
    openPass: string;
    printProForma: string;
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
      studio: '3D Studio',
      arena: 'Spec Arena',
      physics: 'Range Lab',
      routes: 'Route Planner',
      finance: 'Trade-In & TCO',
      showroom: 'Showroom',
      vault: 'Vault',
      bookDrive: 'Book Drive',
    },
    hero: {
      eyebrow: '800V SOLID-STATE FLAGSHIP ARCHITECTURE',
      headline: 'Engineered Silence. Unfiltered Velocity.',
      subline:
        'Inspect the 118 kWh solid-state 800V chassis in real-time 3D X-Ray, plan Vietnam 350 kW Supercharger corridors, appraise your trade-in, and lock your flagship showroom drive.',
      orbitHint: 'Drag 360° • 6 presets',
      view3d: '3D Studio',
      viewSide: 'Aero Profile',
      viewChassis: '800V Chassis',
      autoRotate: 'Turntable',
      cameraHero: 'Hero 3/4',
      cameraFront: 'Front DRL',
      cameraRear: 'Rear Aero',
      cameraRoof: 'Glass Roof',
      cameraWheel: 'Forged Wheel',
      cameraCockpit: 'Cockpit View',
      xrayMode: 'X-Ray 800V',
      xrayHudLabel: 'X-RAY ACTIVE • 118 kWh SOLID-STATE • e-AWD TORQUE VECTORING',
      headlights: 'DRL Beams',
      activeSpoiler: 'Active Wing',
      lightingLabel: 'Lighting',
      lightingObsidian: 'Obsidian Studio',
      lightingTunnel: 'Midnight Tunnel',
      lightingAlpine: 'Alpine Daylight',
      metricZeroHundred: '0–100 km/h',
      metricWltp: 'WLTP Range',
      metricCharge: '10–80% DC',
      metricAero: 'Drag Coeff',
      metricPower: 'Peak Output',
      metricArch: 'Solid-State',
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
      saveBuild: 'Save to Vault',
      buildSavedToast: 'Configuration saved to local Vault',
      printDossier: 'Print A4 Pro-Forma',
      exportCsv: 'CSV Specs',
      exportMd: 'Markdown',
      bookThisBuild: 'Reserve Showroom Drive',
      savedDrawerTitle: 'Showroom Vault & Saved Garage',
      savedTabBuilds: 'Configurations',
      savedTabReservations: 'Reservations',
      savedDrawerEmpty:
        'No saved builds yet. Save your current specification to compare builds side by side.',
      reservationsEmpty:
        'No showroom reservations locked yet. Complete a test-drive booking to store your QR pass here.',
      loadBuild: 'Load in 3D Studio',
      deleteBuild: 'Remove',
      cancelReservation: 'Cancel Pass',
      close: 'Close',
    },
    arena: {
      eyebrow: 'SIDE-BY-SIDE ARCHITECTURE MATRIX',
      title: '3-Model Flagship Spec Arena',
      subtitle:
        'Compare Velox GT-9, Cross-X, and Urban-S telemetry across 800V propulsion, solid-state pack density, aerodynamics, and 350 kW charging velocity.',
      activeBadge: 'ACTIVE IN STUDIO',
      configureBtn: 'Configure in 3D Studio',
      specMetric: 'Engineering Metric',
      basePrice: 'Starting MSRP',
      sprint: '0–100 km/h Sprint',
      powerTorque: 'Peak Output / Torque',
      batteryPack: 'Battery Architecture',
      wltpRange: 'WLTP Rated Range',
      dragCoeff: 'Aerodynamic Drag (Cd)',
      supercharge: '800V DC Supercharge',
      topSpeed: 'Track Top Speed',
      drivetrain: 'Propulsion Layout',
      dimensions: 'L × WB × H (mm)',
      curbWeight: 'Curb Mass',
      leaderTag: 'CLASS LEADER',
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
      corridorsTitle: 'Quick Single-Charge Corridor Pulse',
      nonStop: 'Non-Stop',
      stopsNeeded: 'DC Stop',
      reserveArrival: 'battery at arrival',
    },
    routes: {
      eyebrow: 'VIETNAM 350 kW SUPERCHARGER NETWORK',
      title: 'Inter-City EV Route & Elevation Planner',
      subtitle:
        'Real elevation-gain climbing physics across 6 flagship Vietnam expressways and mountain passes — computing arrival SOC %, exact 350 kW Supercharger stops, 10→80% minutes, and instant petrol savings.',
      selectCorridor: 'Select Vietnam Inter-City Corridor',
      highwaySpeed: 'Cruising Velocity',
      cabinAc: 'Cabin AC Mode',
      passengers: 'Passengers & Touring Load',
      departureSoc: 'Departure Battery SOC',
      paxUnit: 'pax',
      distanceLabel: 'Distance',
      elevationGain: 'Elevation Climb',
      arrivalSoc: 'Arrival Battery SOC',
      superchargerStops: '350 kW Supercharger Stops',
      nonStopBadge: 'Non-Stop Direct',
      stopUnit: 'stop(s)',
      charge10to80: 'Rated 10→80% Time',
      tripChargeTime: 'Trip Charging Time',
      totalTripTime: 'Est. Total Trip Time',
      evTripCost: 'EV Supercharger Cost',
      petrolTripCost: 'Petrol SUV Cost',
      tripSavings: 'Trip Savings vs Petrol',
      co2Saved: 'CO₂ Avoided',
      tripEnergy: 'Total Energy Used',
      climbPenalty: 'Elevation Climb Energy',
      stationPlanTitle: 'Planned 350 kW Supercharger Itinerary',
      nonStopMessage:
        'Completed non-stop with safe >=15% arrival buffer. All corridor 350 kW Supercharger lounges remain on standby.',
      corridorMapTitle: 'Vietnam 800V Supercharger Corridor Map',
      elevationProfileTitle: 'Route Elevation Profile (m)',
      arriveLabel: 'Arrive',
      departLabel: 'Depart',
    },
    tradeIn: {
      eyebrow: 'INSTANT EQUITY APPRAISAL',
      title: 'Interactive Trade-In Valuation Engine',
      subtitle:
        'Appraise your current vehicle with transparent Vietnam resale benchmarks and automatically deduct trade-in equity from your Velox net payable & monthly bank PMT.',
      applyToggle: 'Auto-Deduct Trade-In Credit from Velox Financing',
      appliedBadge: 'DEDUCTED FROM LOAN',
      disabledBadge: 'ESTIMATE ONLY',
      selectVehicle: '01 / Current Vehicle Model',
      modelYear: '02 / Model Year (2019–2025)',
      odometer: '03 / Verified Odometer',
      condition: '04 / Inspection Condition',
      condExcellent: 'Excellent',
      condGood: 'Good',
      condFair: 'Fair',
      estimatedValue: 'Instant Trade-In Valuation',
      baseMarket: 'Vietnam Market Baseline',
      mileageAdj: 'Odometer Variance',
      conditionAdj: 'Condition Grade',
      loyaltyBonus: 'Velox Upgrade Loyalty Bonus',
      netPayableLabel: 'Velox Net Payable After Trade-In',
      equityCovered: 'of Velox price covered',
      lessTradeIn: 'Less Trade-In Credit',
      grossPrice: 'Velox Configured MSRP',
    },
    finance: {
      eyebrow: '5-YEAR OWNERSHIP, TRADE-IN & AUTO FINANCING',
      title: 'Trade-In Equity, TCO vs Petrol & Auto-Loan PMT',
      subtitle:
        'Combine instant trade-in equity deduction with Vietnam 0% BEV registration exemption, 5-year fuel/maintenance savings, and real-time bank loan amortization.',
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
      downPayment: 'Down Payment (on Net Payable)',
      loanTerm: 'Loan Tenure',
      interestRate: 'Annual Interest Rate',
      monthsUnit: 'months',
      estimatedMonthly: 'Estimated Monthly Installment',
      effectiveAfterFuel: 'Net Monthly After Fuel Savings',
      financedPrincipal: 'Financed Principal',
      totalInterest: 'Total Term Interest',
      totalPayable: 'Total Cash + Financed Outflow',
      netVehiclePrice: 'Net Velox Payable',
    },
    showroom: {
      eyebrow: 'PRIVATE FLAGSHIP EXPERIENCE',
      title: 'Showroom Test-Drive & MBBank VietQR Deposit',
      subtitle:
        'Reserve an exclusive 60-minute performance drive at our Ho Chi Minh City, Hanoi, or Da Nang Ateliers. Real-time anti-double-booking lock, persistent Vault, and live MBBank VietQR.',
      selectShowroom: '01 / Select Flagship Atelier',
      selectDate: '02 / Preferred Date',
      selectSlot: '03 / Available Drive Window',
      slotOpen: 'Open',
      slotReserved: 'Reserved',
      slotBookedByYou: 'Locked by You',
      driverName: 'Driver Full Name',
      driverEmail: 'Email Address',
      driverPhone: 'Mobile Number (Vietnam / Intl)',
      licenseConfirm:
        'I hold a valid B1/B2 or international driver license for test-drive verification.',
      includeVietQrDeposit:
        'Include optional refundable Priority Build Deposit via MBBank VietQR (20M VNĐ)',
      confirmBooking: 'Lock Slot & Issue Reservation Pass',
      slotLockedError: 'Selected time slot is already locked. Please choose an open window.',
      invalidFieldsError:
        'Please enter a valid full name, email address, phone number, and confirm license eligibility.',
      passTitle: 'VELOX TEST-DRIVE ACCESS PASS',
      passVerified: 'SLOT CONFIRMED & LOCKED',
      reservationId: 'RESERVATION ID',
      downloadIcs: 'Add to Calendar (.ics)',
      bookAnother: 'Book Another Slot',
      vietQrTitle: 'Priority Build Slot Deposit — MBBank VietQR NAPAS247',
      vietQrSubtitle:
        'Scan directly with any Vietnamese banking app (Live img.vietqr.io & Offline EMVCo CRC-16).',
      vietQrModeLive: 'Live MBBank QR',
      vietQrModeOffline: 'Offline EMVCo',
      copyMemo: 'Copy Transfer Memo',
      copied: 'Copied',
      depositRefundable: '100% refundable within 30 days • Locks Q2 production allocation',
      superchargerBays: '350kW Bays',
      vaultStripTitle: 'Persisted Showroom Reservations Vault',
      openPass: 'View Pass',
      printProForma: 'Print A4 Pro-Forma',
    },
    footer: {
      tagline: 'VELOX EV MOTORS — 800V Solid-State Electric Architecture & Flagship Showroom.',
      specsDisclaimer:
        'Physics telemetry, route elevation climb, trade-in indices, and Vietnam 5-year TCO models are computed deterministically client-side.',
      credit: 'Flagship Enterprise Showroom v2.0 by TVT Studio (Truong Van Tinh).',
    },
  },
  vi: {
    nav: {
      studio: 'Studio 3D',
      arena: 'So Sánh Xe',
      physics: 'Vật Lý Pin',
      routes: 'Lộ Trình Sạc',
      finance: 'Thu Cũ & TCO',
      showroom: 'Showroom',
      vault: 'Kho Lưu',
      bookDrive: 'Đặt Lái Thử',
    },
    hero: {
      eyebrow: 'KIẾN TRÚC PIN THỂ RẮN 800V ĐẦU BẢNG',
      headline: 'Tĩnh Lặng Tuyệt Đối. Tốc Độ Thuần Khiết.',
      subline:
        'Khám phá khung gầm 800V Pin thể rắn 118 kWh chế độ X-Ray 3D thời gian thực, lập kế hoạch siêu sạc 350 kW xuyên Việt, định giá thu cũ đổi mới và đặt lịch lái thử riêng tư.',
      orbitHint: 'Kéo xoay 360° • 6 góc máy',
      view3d: 'Studio 3D',
      viewSide: 'Khí Động Học',
      viewChassis: 'Khung Gầm 800V',
      autoRotate: 'Xoay Tự Động',
      cameraHero: 'Hero 3/4',
      cameraFront: 'Đèn DRL Trước',
      cameraRear: 'Đuôi Khí Động',
      cameraRoof: 'Mui Kính',
      cameraWheel: 'Mâm Đúc',
      cameraCockpit: 'Khoang Lái',
      xrayMode: 'X-Ray 800V',
      xrayHudLabel: 'X-RAY ĐANG BẬT • PIN THỂ RẮN 118 kWh • e-AWD PHÂN BỔ MÔ-MEN',
      headlights: 'Đèn Pha & DRL',
      activeSpoiler: 'Cánh Gió Điện',
      lightingLabel: 'Ánh Sáng',
      lightingObsidian: 'Obsidian Studio',
      lightingTunnel: 'Midnight Tunnel',
      lightingAlpine: 'Alpine Daylight',
      metricZeroHundred: '0–100 km/h',
      metricWltp: 'Chuẩn WLTP',
      metricCharge: 'Sạc 10–80%',
      metricAero: 'Hệ Số Cản Cd',
      metricPower: 'Công Suất Cực Đại',
      metricArch: 'Pin Thể Rắn',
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
      saveBuild: 'Lưu Vào Kho',
      buildSavedToast: 'Đã lưu cấu hình vào Kho lưu cá nhân',
      printDossier: 'In Hồ Sơ Pro-Forma A4',
      exportCsv: 'Xuất CSV',
      exportMd: 'Xuất Markdown',
      bookThisBuild: 'Đặt Lịch Lái Thử',
      savedDrawerTitle: 'Kho Lưu Cấu Hình & Lịch Hẹn',
      savedTabBuilds: 'Cấu Hình Xe',
      savedTabReservations: 'Lịch Lái Thử',
      savedDrawerEmpty:
        'Chưa có cấu hình nào. Lưu cấu hình hiện tại để so sánh và nạp lại tức thì.',
      reservationsEmpty:
        'Chưa có lịch hẹn showroom nào được lưu. Đặt lịch lái thử để lưu thẻ QR tại đây.',
      loadBuild: 'Nạp Vào Studio 3D',
      deleteBuild: 'Xóa',
      cancelReservation: 'Hủy Thẻ',
      close: 'Đóng',
    },
    arena: {
      eyebrow: 'BẢNG ĐỐI CHIẾU KIẾN TRÚC 3 DÒNG XE',
      title: 'Đấu Trường Thông Số 3 Mẫu Xe Velox',
      subtitle:
        'So sánh trực diện Velox GT-9, Cross-X và Urban-S về sức mạnh 800V, dung lượng pin thể rắn, khí động học và tốc độ siêu sạc 350 kW.',
      activeBadge: 'ĐANG CHỌN TRONG STUDIO',
      configureBtn: 'Cấu Hình Trong Studio 3D',
      specMetric: 'Thông Số Kỹ Thuật',
      basePrice: 'Giá Khởi Điểm Niêm Yết',
      sprint: 'Tăng Tốc 0–100 km/h',
      powerTorque: 'Công Suất / Mô-Men Xoắn',
      batteryPack: 'Kiến Trúc Pin',
      wltpRange: 'Quãng Đường Chuẩn WLTP',
      dragCoeff: 'Hệ Số Cản Gió (Cd)',
      supercharge: 'Siêu Sạc Nhanh 800V DC',
      topSpeed: 'Tốc Độ Tối Đa',
      drivetrain: 'Hệ Dẫn Động',
      dimensions: 'Dài × Trục CS × Cao (mm)',
      curbWeight: 'Trọng Lượng Không Tải',
      leaderTag: 'DẪN ĐẦU PHÂN KHÚC',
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
      corridorsTitle: 'Kiểm Chứng Nhanh Cao Tốc 1 Lần Sạc',
      nonStop: 'Đi Thẳng',
      stopsNeeded: 'Trạm Sạc DC',
      reserveArrival: 'pin dự phòng khi đến',
    },
    routes: {
      eyebrow: 'MẠNG LƯỚI SIÊU SẠC 350 kW VIỆT NAM',
      title: 'Hoạch Định Lộ Trình Liên Tỉnh & Trạm Sạc EV',
      subtitle:
        'Mô phỏng vật lý leo đèo thực tế trên 6 tuyến đường huyết mạch Việt Nam — tính chính xác % pin khi đến nơi, số lần dừng siêu sạc 350 kW, thời gian sạc 10→80% và tiền tiết kiệm so với xe xăng.',
      selectCorridor: 'Chọn Tuyến Cao Tốc / Đèo Liên Tỉnh',
      highwaySpeed: 'Tốc Độ Di Chuyển Cao Tốc',
      cabinAc: 'Chế Độ Điều Hòa Cabin',
      passengers: 'Số Hành Khách & Hành Lý',
      departureSoc: 'Mức Pin Khi Xuất Phát',
      paxUnit: 'người',
      distanceLabel: 'Cự Ly',
      elevationGain: 'Tổng Độ Dốc Leo',
      arrivalSoc: 'Pin Khi Đến Nơi',
      superchargerStops: 'Trạm Siêu Sạc 350 kW Cần Dừng',
      nonStopBadge: 'Đi Thẳng Không Cần Sạc',
      stopUnit: 'trạm dừng',
      charge10to80: 'Chuẩn Sạc 10→80%',
      tripChargeTime: 'Tổng Thời Gian Sạc',
      totalTripTime: 'Tổng Thời Gian Hành Trình',
      evTripCost: 'Chi Phí Sạc Điện Chuyến Đi',
      petrolTripCost: 'Chi Phí Xăng SUV Tương Đương',
      tripSavings: 'Tiết Kiệm So Với Xe Xăng',
      co2Saved: 'CO₂ Cắt Giảm',
      tripEnergy: 'Tổng Điện Năng Tiêu Thụ',
      climbPenalty: 'Năng Lượng Leo Đèo',
      stationPlanTitle: 'Lịch Trình Dừng Trạm Siêu Sạc 350 kW Đề Xuất',
      nonStopMessage:
        'Hoàn thành hành trình đi thẳng với mức pin dự phòng an toàn >=15%. Các trạm siêu sạc 350 kW dọc tuyến luôn sẵn sàng hỗ trợ.',
      corridorMapTitle: 'Bản Đồ Hành Lang Siêu Sạc 800V Việt Nam',
      elevationProfileTitle: 'Biểu Đồ Địa Hình Độ Cao Tuyến Đường (m)',
      arriveLabel: 'Đến trạm',
      departLabel: 'Rời trạm',
    },
    tradeIn: {
      eyebrow: 'ĐỊNH GIÁ THU CŨ ĐỔI MỚI TỨC THÌ',
      title: 'Công Cụ Định Giá Xe Cũ & Tự Động Khấu Trừ',
      subtitle:
        'Định giá minh bạch theo mặt bằng thị trường xe sang Việt Nam và tự động trừ trực tiếp vào số tiền thanh toán ròng & khoản trả góp Velox hàng tháng.',
      applyToggle: 'Tự Động Trừ Giá Trị Thu Cũ Vào Tài Chính Velox',
      appliedBadge: 'ĐÃ KHẤU TRỪ TRẢ GÓP',
      disabledBadge: 'CHỈ XEM ĐỊNH GIÁ',
      selectVehicle: '01 / Dòng Xe Hiện Tại Của Bạn',
      modelYear: '02 / Năm Sản Xuất (2019–2025)',
      odometer: '03 / Số Km Đã Chạy (Odometer)',
      condition: '04 / Tình Trạng Thẩm Định Xe',
      condExcellent: 'Xuất sắc',
      condGood: 'Tốt',
      condFair: 'Trung bình',
      estimatedValue: 'Giá Trị Thu Cũ Dự Kiến',
      baseMarket: 'Giá Trị Thị Trường Chuẩn',
      mileageAdj: 'Điều Chỉnh Theo Odometer',
      conditionAdj: 'Hạng Tình Trạng Xe',
      loyaltyBonus: 'Ưu Đãi Đổi Xe Lên Velox 800V',
      netPayableLabel: 'Số Tiền Cần Bù Sau Thu Cũ',
      equityCovered: 'giá xe Velox đã được bù',
      lessTradeIn: 'Trừ Giá Trị Thu Cũ',
      grossPrice: 'Giá Cấu Hình Velox Gốc',
    },
    finance: {
      eyebrow: 'CHI PHÍ SỞ HỮU 5 NĂM, THU CŨ & TRẢ GÓP',
      title: 'Thu Cũ Đổi Mới, TCO 5 Năm & Trả Góp Ngân Hàng',
      subtitle:
        'Kết hợp khấu trừ giá trị xe cũ với ưu đãi 0% lệ phí trước bạ xe điện Việt Nam, tiết kiệm nhiên liệu 5 năm và bảng tính vay trả góp PMT tự động.',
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
      downPayment: 'Tỷ Lệ Trả Trước (trên giá sau thu cũ)',
      loanTerm: 'Thời Hạn Vay',
      interestRate: 'Lãi Suất Năm',
      monthsUnit: 'tháng',
      estimatedMonthly: 'Gốc + Lãi Dự Kiến Hàng Tháng',
      effectiveAfterFuel: 'Chi Phí Ròng Sau Khi Trừ Tiết Kiệm Xăng',
      financedPrincipal: 'Dư Nợ Vay Ngân Hàng',
      totalInterest: 'Tổng Tiền Lãi Toàn Kỳ',
      totalPayable: 'Tổng Thanh Toán (Trả Trước + Vay)',
      netVehiclePrice: 'Giá Velox Ròng Cần Thanh Toán',
    },
    showroom: {
      eyebrow: 'TRẢI NGHIỆM ATELIER RIÊNG TƯ',
      title: 'Đặt Lịch Lái Thử & Đặt Cọc MBBank VietQR',
      subtitle:
        'Đặt khung giờ lái thử hiệu năng cao 60 phút tại Atelier TP.HCM, Hà Nội hoặc Đà Nẵng. Khóa lịch chống trùng tức thì, lưu Kho lịch hẹn và quét VietQR MBBank trực tiếp.',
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
      includeVietQrDeposit:
        'Kèm tùy chọn đặt cọc giữ suất sản xuất ưu tiên qua MBBank VietQR (20 triệu ₫)',
      confirmBooking: 'Khóa Lịch & Xuất Thẻ QR Lái Thử',
      slotLockedError: 'Khung giờ này vừa được giữ. Vui lòng chọn khung giờ trống khác.',
      invalidFieldsError:
        'Vui lòng nhập đầy đủ họ tên, email hợp lệ, số điện thoại và xác nhận bằng lái.',
      passTitle: 'THẺ XÁC NHẬN LÁI THỬ VELOX',
      passVerified: 'ĐÃ KHÓA KHUNG GIỜ THÀNH CÔNG',
      reservationId: 'MÃ ĐẶT LỊCH',
      downloadIcs: 'Thêm Vào Lịch (.ics)',
      bookAnother: 'Đặt Thêm Lịch Khác',
      vietQrTitle: 'Đặt Cọc Giữ Suất Sản Xuất — MBBank VietQR NAPAS247',
      vietQrSubtitle:
        'Quét trực tiếp bằng mọi ứng dụng ngân hàng Việt Nam (Hỗ trợ Live img.vietqr.io & EMVCo CRC-16).',
      vietQrModeLive: 'QR MBBank Trực Tiếp',
      vietQrModeOffline: 'EMVCo Ngoại Tuyến',
      copyMemo: 'Sao Chép Nội Dung CK',
      copied: 'Đã Sao Chép',
      depositRefundable: 'Hoàn cọc 100% trong 30 ngày • Giữ suất giao xe Quý 2',
      superchargerBays: 'Trụ Sạc 350kW',
      vaultStripTitle: 'Kho Lưu Lịch Hẹn Showroom Của Bạn',
      openPass: 'Xem Thẻ QR',
      printProForma: 'In Hồ Sơ Pro-Forma A4',
    },
    footer: {
      tagline: 'VELOX EV MOTORS — Kiến Trúc Pin Thể Rắn 800V & Showroom Trải Nghiệm Đầu Bảng.',
      specsDisclaimer:
        'Thông số vật lý, mô phỏng leo đèo, định giá thu cũ và mô hình TCO 5 năm tại Việt Nam được tính toán trực tiếp trên trình duyệt.',
      credit: 'Showroom Thương Mại Cao Cấp v2.0 bởi TVT Studio (Trương Văn Tình).',
    },
  },
};
