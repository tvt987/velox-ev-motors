import type { Language } from '../types/velox';

export interface TranslationDict {
  nav: {
    studio: string;
    circuit: string;
    launch: string;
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
    cameraGullwing: string;
    cameraRoof: string;
    cameraWheel: string;
    cameraTrack: string;
    cameraCockpit: string;
    cameraXray: string;
    xrayMode: string;
    xrayHudLabel: string;
    doorsToggle: string;
    windTunnelToggle: string;
    windTunnelHudLabel: string;
    headlights: string;
    activeSpoiler: string;
    rollingSpeedLabel: string;
    downforceLabel: string;
    aeroDragLabel: string;
    rangeImpactLabel: string;
    wingAutoLabel: string;
    driveModeEco: string;
    driveModeSport: string;
    driveModeTrack: string;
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
    brakeCalipers: string;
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
    exportJson: string;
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
  launch: {
    eyebrow: string;
    title: string;
    subtitle: string;
    driveModeLabel: string;
    surfaceLabel: string;
    surfaceDry: string;
    surfaceWet: string;
    surfaceSlicks: string;
    modeEco: string;
    modeSport: string;
    modeTrack: string;
    launchBtn: string;
    launchingBtn: string;
    resetBtn: string;
    audioOn: string;
    audioMuted: string;
    speedLabel: string;
    gForceLabel: string;
    zeroTo100: string;
    zeroTo200: string;
    quarterMile: string;
    peakG: string;
    peakTorque: string;
    batteryDischarge: string;
    torqueVectorTitle: string;
    frontMotor: string;
    rearMotor: string;
    downforce: string;
    wheelSlip: string;
    chartTitle: string;
    chartSpeedLegend: string;
    chartGForceLegend: string;
    chartTorqueLegend: string;
  };
  trackLab: {
    eyebrow: string;
    title: string;
    subtitle: string;
    selectCircuit: string;
    driveModeLabel: string;
    attackLapsLabel: string;
    lapsUnit: string;
    startingSocLabel: string;
    predictedLapTime: string;
    sectorSplits: string;
    peakLateralG: string;
    avgCornerG: string;
    thermalDerating: string;
    packPeakTemp: string;
    sustainedPower: string;
    torqueVectorSplit: string;
    frontAxle: string;
    rearAxle: string;
    regenRecovery: string;
    netLapEnergy: string;
    endSocLabel: string;
    topTrapSpeed: string;
    peakDownforce: string;
    traceTitle: string;
    traceSpeedLegend: string;
    traceGForceLegend: string;
    traceSocLegend: string;
    circuitLength: string;
    circuitTurns: string;
    circuitElevation: string;
    circuitAmbient: string;
  };
  fleet: {
    eyebrow: string;
    title: string;
    subtitle: string;
    fleetSizeLabel: string;
    vehiclesUnit: string;
    leaseTermLabel: string;
    volumeDiscountBadge: string;
    monthlyLeasePerCar: string;
    totalFleetMonthly: string;
    effectiveNetMonthly: string;
    fleetCapex: string;
    regFeeSaved: string;
    fuelMaintSaved: string;
    total5YrSavings: string;
    co2Avoided: string;
    exportJsonBtn: string;
    exportCsvBtn: string;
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
      circuit: 'Circuit Lab',
      launch: 'Launch Dyno',
      arena: 'Spec Arena',
      physics: 'Range Lab',
      routes: 'Routes',
      finance: 'Fleet & TCO',
      showroom: 'Showroom',
      vault: 'Vault',
      bookDrive: 'Book Drive',
    },
    hero: {
      eyebrow: 'VELOX v4.0 HYPERCAR • 800V SOLID-STATE & .NET 10 DEALERSHIP ENGINE',
      headline: 'Engineered Silence. Unfiltered Velocity.',
      subline:
        'Command sculpted widebody PMREM clearcoat reflections, Matrix LED DRL optics, full-width Red OLED tailbar, velocity-responsive active aero wing, articulated gullwing doors, OLED cockpit POV, and Nürburgring track telemetry.',
      orbitHint: 'Drag 360° • 7 cinematic angles',
      view3d: '3D Studio',
      viewSide: 'Aero Profile',
      viewChassis: '800V Chassis',
      autoRotate: 'Turntable',
      cameraHero: 'Hero 3/4',
      cameraFront: 'Front Matrix DRL',
      cameraRear: 'Rear Diffuser',
      cameraGullwing: 'Gullwing Open',
      cameraRoof: 'Glass Roof',
      cameraWheel: 'Forged Wheel',
      cameraTrack: 'Track Low',
      cameraCockpit: 'OLED Cockpit',
      cameraXray: 'X-Ray 800V Chassis',
      xrayMode: 'X-Ray 800V',
      xrayHudLabel: 'X-RAY ACTIVE • 118 kWh SOLID-STATE • e-AWD TORQUE VECTORING',
      doorsToggle: 'Gullwing Doors',
      windTunnelToggle: 'Wind Tunnel Cd 0.19',
      windTunnelHudLabel: 'WIND TUNNEL LAMINAR AERO • ACTIVE DOWNFORCE TELEMETRY',
      headlights: 'DRL Beams',
      activeSpoiler: 'Active Wing',
      rollingSpeedLabel: 'Rolling Road Speed',
      downforceLabel: 'Downforce',
      aeroDragLabel: 'Aero Drag',
      rangeImpactLabel: 'Range Impact',
      wingAutoLabel: 'AUTO >120',
      driveModeEco: 'Eco',
      driveModeSport: 'Sport',
      driveModeTrack: 'Ludicrous Track',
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
      exteriorPaint: '02 / Metallic Clearcoat Finish',
      forgedWheels: '03 / Forged Aero Wheels',
      brakeCalipers: '04 / Forged Brake Calipers',
      interiorTrim: '05 / Cabin Architecture',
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
      exportJson: 'JSON Quote',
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
    launch: {
      eyebrow: '800V SiC DUAL-MOTOR LAUNCH CONTROL & HARMONIC SYNTH LAB',
      title: '0–100 km/h Launch Control Dyno & Telemetry Bench',
      subtitle:
        'Simulate real Newtonian dual-motor torque vectoring (up to 1,280 Nm), tire surface grip dynamics, longitudinal G-force acceleration, and Web Audio EV harmonic whine synthesis.',
      driveModeLabel: '01 / Inverter Drive Mode',
      surfaceLabel: '02 / Tire & Surface Grip',
      surfaceDry: 'Dry Asphalt',
      surfaceWet: 'Wet Rain',
      surfaceSlicks: 'Track Slicks',
      modeEco: 'Eco',
      modeSport: 'Sport',
      modeTrack: 'Ludicrous Track',
      launchBtn: 'LAUNCH 0–100',
      launchingBtn: 'TELEMETRY RUNNING...',
      resetBtn: 'Reset Dyno',
      audioOn: 'EV Harmonic Audio ON',
      audioMuted: 'Audio Muted',
      speedLabel: 'VELOCITY',
      gForceLabel: 'LONGITUDINAL G',
      zeroTo100: '0–100 km/h',
      zeroTo200: '0–200 km/h',
      quarterMile: 'Quarter-Mile',
      peakG: 'Peak Acceleration',
      peakTorque: 'Peak Torque',
      batteryDischarge: 'Pack Discharge',
      torqueVectorTitle: 'Live Dual-Motor e-AWD Torque Vectoring',
      frontMotor: 'Front SiC-F',
      rearMotor: 'Rear SiC-R',
      downforce: 'Aero Downforce',
      wheelSlip: 'Traction Slip',
      chartTitle: 'Real-Time Speed, G-Force & Torque Telemetry Curve',
      chartSpeedLegend: 'Speed (km/h)',
      chartGForceLegend: 'G-Force (G)',
      chartTorqueLegend: 'Torque (Nm)',
    },
    trackLab: {
      eyebrow: '800V CIRCUIT TELEMETRY & DYNAMIC DRIVE LAB',
      title: 'Interactive Circuit Performance & Telemetry Simulator',
      subtitle:
        'Benchmark your configured Velox across Saigon Street Wet, Dai Nam GP Dry, and Nürburgring Nordschleife — modeling cornering lateral G, thermal battery derating, 800V e-AWD torque vectoring, and regenerative braking energy recovery.',
      selectCircuit: '01 / Select Benchmark Circuit',
      driveModeLabel: '02 / Chassis & Inverter Drive Mode',
      attackLapsLabel: '03 / Consecutive Hot Laps',
      lapsUnit: 'laps',
      startingSocLabel: '04 / Starting Battery SOC',
      predictedLapTime: 'Predicted Lap Time',
      sectorSplits: 'Sector Splits (S1 / S2 / S3)',
      peakLateralG: 'Peak Cornering G',
      avgCornerG: 'Avg Lateral Load',
      thermalDerating: 'Thermal Battery Derating',
      packPeakTemp: 'Peak Cell Temp',
      sustainedPower: 'Sustained Output',
      torqueVectorSplit: '800V e-AWD Torque Vectoring Split',
      frontAxle: 'Front SiC Axle',
      rearAxle: 'Rear SiC Axle',
      regenRecovery: 'Regen Braking Recovery',
      netLapEnergy: 'Net Lap Consumption',
      endSocLabel: 'Finish Battery SOC',
      topTrapSpeed: 'Top Trap Speed',
      peakDownforce: 'Peak Active Aero DF',
      traceTitle: 'Lap Telemetry Trace — Speed (km/h), Lateral G-Force & Battery SOC (%)',
      traceSpeedLegend: 'Speed (km/h)',
      traceGForceLegend: 'Lateral G (G)',
      traceSocLegend: 'Battery SOC (%)',
      circuitLength: 'Length',
      circuitTurns: 'Corners',
      circuitElevation: 'Elevation',
      circuitAmbient: 'Ambient',
    },
    fleet: {
      eyebrow: 'CORPORATE FLEET & EXECUTIVE EV LEASING ROI (VIETNAM)',
      title: 'Corporate Fleet Leasing & 5-Year TCO Comparator',
      subtitle:
        'Scale Velox EV deployment across 1 to 20 executive fleet vehicles — factoring corporate volume tiers, Vietnam 0% BEV registration exemption, electricity vs RON95 savings, and 1-click UTF-8 BOM quote exports.',
      fleetSizeLabel: 'Corporate Fleet Size',
      vehiclesUnit: 'vehicles',
      leaseTermLabel: 'Operating Lease Tenure',
      volumeDiscountBadge: 'Fleet Volume Discount',
      monthlyLeasePerCar: 'Monthly Lease / Vehicle',
      totalFleetMonthly: 'Total Fleet Monthly Lease',
      effectiveNetMonthly: 'Net Monthly / Car After Fuel Savings',
      fleetCapex: 'Discounted Fleet Capex',
      regFeeSaved: '0% VN Reg Fee Saved',
      fuelMaintSaved: '5-Yr Fuel + Maint Saved',
      total5YrSavings: 'Total 5-Yr Fleet EV Savings',
      co2Avoided: '5-Yr Fleet CO₂ Avoided',
      exportJsonBtn: 'Export Quote JSON (UTF-8 BOM)',
      exportCsvBtn: 'Export Fleet CSV (UTF-8 BOM)',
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
      credit: 'Flagship Hypercar Showroom v4.0 + .NET 10 Dealership API by TVT Studio (Truong Van Tinh).',
    },
  },
  vi: {
    nav: {
      studio: 'Studio 3D',
      circuit: 'Đường Đua',
      launch: 'Đề Pa 0-100',
      arena: 'So Sánh Xe',
      physics: 'Vật Lý Pin',
      routes: 'Lộ Trình',
      finance: 'Đội Xe & TCO',
      showroom: 'Showroom',
      vault: 'Kho Lưu',
      bookDrive: 'Đặt Lái Thử',
    },
    hero: {
      eyebrow: 'VELOX v4.0 HYPERCAR • PIN THỂ RẮN 800V & .NET 10 DEALERSHIP ENGINE',
      headline: 'Tĩnh Lặng Tuyệt Đối. Tốc Độ Thuần Khiết.',
      subline:
        'Khám phá thân xe widebody phủ clearcoat PMREM, đèn Matrix LED DRL pha lê, dải đèn hậu Red OLED nguyên khối, cánh gió chủ động theo tốc độ, cửa Gullwing, khoang lái OLED POV và mô phỏng đường đua Nürburgring.',
      orbitHint: 'Kéo xoay 360° • 7 góc quay điện ảnh',
      view3d: 'Studio 3D',
      viewSide: 'Khí Động Học',
      viewChassis: 'Khung Gầm 800V',
      autoRotate: 'Xoay Tự Động',
      cameraHero: 'Hero 3/4',
      cameraFront: 'Đèn Matrix DRL',
      cameraRear: 'Bộ Khuếch Tán Sau',
      cameraGullwing: 'Mở Cửa Gullwing',
      cameraRoof: 'Mui Kính',
      cameraWheel: 'Mâm Đúc',
      cameraTrack: 'Góc Đua Thấp',
      cameraCockpit: 'Khoang Lái OLED',
      cameraXray: 'Khung Gầm X-Ray 800V',
      xrayMode: 'X-Ray 800V',
      xrayHudLabel: 'X-RAY ĐANG BẬT • PIN THỂ RẮN 118 kWh • e-AWD PHÂN BỔ MÔ-MEN',
      doorsToggle: 'Cửa Gullwing',
      windTunnelToggle: 'Hầm Gió Cd 0.19',
      windTunnelHudLabel: 'HẦM GIÓ KHÍ ĐỘNG HỌC • ĐO LỰC ÉP DOWNFORCE THỜI GIAN THỰC',
      headlights: 'Đèn Pha & DRL',
      activeSpoiler: 'Cánh Gió Điện',
      rollingSpeedLabel: 'Tốc Độ Con Lăn Động',
      downforceLabel: 'Lực Ép Downforce',
      aeroDragLabel: 'Cản Gió',
      rangeImpactLabel: 'Ảnh Hưởng Tầm Chạy',
      wingAutoLabel: 'TỰ MỞ >120',
      driveModeEco: 'Eco',
      driveModeSport: 'Sport',
      driveModeTrack: 'Ludicrous Track',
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
      exteriorPaint: '02 / Sơn Kim Loại Clearcoat HDRI',
      forgedWheels: '03 / Mâm Đúc Khí Động Học',
      brakeCalipers: '04 / Cùm Phanh Đúc 6-Piston',
      interiorTrim: '05 / Kiến Trúc Nội Thất',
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
      exportMd: 'Markdown',
      exportJson: 'Báo Giá JSON',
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
    launch: {
      eyebrow: 'ĐỀ PA LAUNCH CONTROL 800V SiC & TỔNG HỢP ÂM THANH EV',
      title: 'Bệ Thử Dyno 0–100 km/h & Telemetry Tăng Tốc',
      subtitle:
        'Mô phỏng vật lý Newton phân bổ mô-men động cơ kép (đến 1.280 Nm), độ bám lốp theo mặt đường, gia tốc dọc G-Force và âm thanh hài biến tần Web Audio EV.',
      driveModeLabel: '01 / Chế Độ Biến Tần Động Cơ',
      surfaceLabel: '02 / Mặt Đường & Độ Bám Lốp',
      surfaceDry: 'Nhựa Khô',
      surfaceWet: 'Đường Ướt',
      surfaceSlicks: 'Lốp Đua Slicks',
      modeEco: 'Eco',
      modeSport: 'Sport',
      modeTrack: 'Ludicrous Track',
      launchBtn: 'KÍCH HOẠT 0–100',
      launchingBtn: 'ĐANG CHẠY TELEMETRY...',
      resetBtn: 'Đặt Lại Bệ Thử',
      audioOn: 'Âm Thanh EV BẬT',
      audioMuted: 'Tắt Tiếng',
      speedLabel: 'TỐC ĐỘ',
      gForceLabel: 'GIA TỐC DỌC G',
      zeroTo100: '0–100 km/h',
      zeroTo200: '0–200 km/h',
      quarterMile: 'Đường Đua 402m',
      peakG: 'Đỉnh Gia Tốc G',
      peakTorque: 'Mô-Men Cực Đại',
      batteryDischarge: 'Công Suất Xả Pin',
      torqueVectorTitle: 'Phân Bổ Mô-Men e-AWD Thời Gian Thực',
      frontMotor: 'Động Cơ Trước SiC-F',
      rearMotor: 'Động Cơ Sau SiC-R',
      downforce: 'Lực Ép Khí Động',
      wheelSlip: 'Độ Trượt Bánh',
      chartTitle: 'Đồ Thị Telemetry Tốc Độ, G-Force & Mô-Men Xoắn',
      chartSpeedLegend: 'Tốc Độ (km/h)',
      chartGForceLegend: 'Lực G (G)',
      chartTorqueLegend: 'Mô-Men (Nm)',
    },
    trackLab: {
      eyebrow: 'PHÒNG TELEMETRY ĐƯỜNG ĐUA 800V & ĐỘNG LỰC HỌC',
      title: 'Mô Phỏng Hiệu Năng Trường Đua & Telemetry Chặng',
      subtitle:
        'Đo kiểm cấu hình Velox của bạn trên Đường Phố Sài Gòn Ướt, Trường Đua Đại Nam GP Khô và Nürburgring Nordschleife — tính lực G vào cua, suy giảm nhiệt pin, phân bổ mô-men 800V và thu hồi phanh tái sinh.',
      selectCircuit: '01 / Chọn Trường Đua Kiểm Chứng',
      driveModeLabel: '02 / Chế Độ Khung Gầm & Biến Tần',
      attackLapsLabel: '03 / Số Vòng Tấn Công Liên Tiếp',
      lapsUnit: 'vòng',
      startingSocLabel: '04 / Mức Pin Xuất Phát (SOC)',
      predictedLapTime: 'Thời Gian Vòng Dự Kiến',
      sectorSplits: 'Thành Tích Chặng (S1 / S2 / S3)',
      peakLateralG: 'Đỉnh Lực G Vào Cua',
      avgCornerG: 'Lực G Ngang TB',
      thermalDerating: 'Suy Giảm Nhiệt Pin',
      packPeakTemp: 'Nhiệt Đỉnh Cell Pin',
      sustainedPower: 'Công Suất Duy Trì',
      torqueVectorSplit: 'Phân Bổ Mô-Men 800V e-AWD',
      frontAxle: 'Cầu Trước SiC',
      rearAxle: 'Cầu Sau SiC',
      regenRecovery: 'Thu Hồi Phanh Tái Sinh',
      netLapEnergy: 'Tiêu Thụ Ròng / Vòng',
      endSocLabel: 'Pin Sau Phiên Chạy',
      topTrapSpeed: 'Tốc Độ Đỉnh Đoạn Thẳng',
      peakDownforce: 'Lực Ép Khí Động Đỉnh',
      traceTitle: 'Đồ Thị Telemetry Vòng Đua — Tốc Độ (km/h), Lực G Ngang & Pin SOC (%)',
      traceSpeedLegend: 'Tốc Độ (km/h)',
      traceGForceLegend: 'Lực G Ngang (G)',
      traceSocLegend: 'Pin SOC (%)',
      circuitLength: 'Chiều Dài',
      circuitTurns: 'Số Cua',
      circuitElevation: 'Độ Chênh Cao',
      circuitAmbient: 'Nhiệt Độ',
    },
    fleet: {
      eyebrow: 'THUÊ XE DOANH NGHIỆP & ROI ĐỘI XE ĐIỆN VIỆT NAM',
      title: 'Thuê Đội Xe Doanh Nghiệp & So Sánh TCO 5 Năm',
      subtitle:
        'Tính toán thuê đội xe từ 1–20 xe Velox EV cho doanh nghiệp: chiết khấu số lượng, ưu đãi 0% lệ phí trước bạ EV Việt Nam, tiết kiệm điện so với xăng RON95 và xuất báo giá JSON/CSV UTF-8 BOM.',
      fleetSizeLabel: 'Quy Mô Đội Xe Doanh Nghiệp',
      vehiclesUnit: 'xe',
      leaseTermLabel: 'Kỳ Hạn Thuê Vận Hành',
      volumeDiscountBadge: 'Chiết Khấu Đội Xe',
      monthlyLeasePerCar: 'Giá Thuê / Xe / Tháng',
      totalFleetMonthly: 'Tổng Tiền Thuê Đội Xe / Tháng',
      effectiveNetMonthly: 'Chi Phí Ròng / Xe Sau Tiết Kiệm Xăng',
      fleetCapex: 'Tổng Giá Trị Đội Xe Sau Chiết Khấu',
      regFeeSaved: 'Tiết Kiệm Trước Bạ 0% EV',
      fuelMaintSaved: 'Tiết Kiệm Xăng + Bảo Dưỡng 5 Năm',
      total5YrSavings: 'Tổng Tiết Kiệm Đội Xe 5 Năm',
      co2Avoided: 'CO₂ Đội Xe Cắt Giảm (5 Năm)',
      exportJsonBtn: 'Xuất Báo Giá JSON (UTF-8 BOM)',
      exportCsvBtn: 'Xuất Bảng Tính CSV (UTF-8 BOM)',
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
      credit: 'Showroom Hypercar Thương Mại v4.0 + .NET 10 Dealership API bởi TVT Studio (Trương Văn Tình).',
    },
  },
};
