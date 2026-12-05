export type Language = 'en' | 'vi';
export type Currency = 'VND' | 'USD';
export type ThemeMode = 'dark' | 'light';

export type ModelId = 'gt9' | 'crossx' | 'urbans';
export type PaintId = 'glacier' | 'obsidian' | 'cobalt' | 'lime' | 'tungsten' | 'magma';
export type RimSize = 19 | 20 | 21;
export type AeroPackageId = 'gt-standard' | 'forged-carbon';
export type WheelStyleId = 'aero-blade' | 'track-mesh';
export type CaliperId = 'gold' | 'red' | 'lime' | 'obsidian';
export type InteriorId = 'weavetek' | 'nappa' | 'chalk';
export type HvacMode = 'off' | 'eco' | 'standard' | 'max';
export type DriveMode = 'eco' | 'sport' | 'track';
export type SurfaceCondition = 'dry' | 'wet' | 'slicks';
export type GhostCircuitId = 'nurburgring' | 'laguna-seca' | 'suzuka-gp';
export type GhostCompetitorId = 'taycan-turbo-gt' | 'rimac-nevera';
export type TireCompoundId = 'cup-2r' | 'trofeo-rs';
export type OwnershipStructureId = 'cash' | 'lease-5yr' | 'corporate-cit';
export type StageViewMode = '3d' | 'side' | 'chassis';
export type CameraPreset =
  | 'hero'
  | 'front'
  | 'rear'
  | 'roof'
  | 'wheel'
  | 'track'
  | 'cockpit'
  | 'gullwing'
  | 'xray';
export type LightingEnv = 'obsidian' | 'tunnel' | 'alpine' | 'pavilion';
export type ShowroomId = 'hcmc' | 'hanoi' | 'danang';
export type CircuitId = 'saigon-wet' | 'dainam-dry' | 'nurburgring';

export type RouteId =
  | 'hcm-phanthiet'
  | 'hcm-dalat'
  | 'hcm-nhatrang'
  | 'hn-halong'
  | 'hn-sapa'
  | 'dn-quynhon';

export type TradeInVehicleId =
  | 'merc-c300'
  | 'bmw-320i'
  | 'vf8-plus'
  | 'camry-25q'
  | 'cx5-sig'
  | 'crv-hybrid';

export type TradeInCondition = 'excellent' | 'good' | 'fair';

export interface EvModelSpec {
  id: ModelId;
  code: string;
  name: string;
  segmentEn: string;
  segmentVi: string;
  taglineEn: string;
  taglineVi: string;
  drivetrainEn: string;
  drivetrainVi: string;
  batteryChemistryEn: string;
  batteryChemistryVi: string;
  basePriceVnd: number;
  comparablePetrolPriceVnd: number;
  comparablePetrolLPer100Km: number;
  powerKw: number;
  horsepower: number;
  torqueNm: number;
  zeroToHundredSec: number;
  topSpeedKmh: number;
  batteryGrossKwh: number;
  wltpRangeKm: number;
  dragCoefficientCd: number;
  frontalAreaM2: number;
  curbWeightKg: number;
  peakChargeKw: number;
  charge10to80Min: number;
  voltageArchitecture: number;
  lengthMm: number;
  wheelbaseMm: number;
  heightMm: number;
}

export interface PaintOption {
  id: PaintId;
  nameEn: string;
  nameVi: string;
  hex: string;
  accentHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  priceDeltaVnd: number;
}

export interface RimOption {
  size: RimSize;
  nameEn: string;
  nameVi: string;
  specEn: string;
  specVi: string;
  priceDeltaVnd: number;
  wltpRangeDeltaKm: number;
  zeroToHundredDeltaSec: number;
  rollingResistanceCoeff: number;
  aeroCdDelta: number;
  weightDeltaKg: number;
  caliperHex: string;
}

export interface CaliperOption {
  id: CaliperId;
  nameEn: string;
  nameVi: string;
  finishEn: string;
  finishVi: string;
  hex: string;
  emissiveHex: string;
  priceDeltaVnd: number;
}

export interface InteriorOption {
  id: InteriorId;
  nameEn: string;
  nameVi: string;
  materialEn: string;
  materialVi: string;
  swatchPrimary: string;
  swatchSecondary: string;
  priceDeltaVnd: number;
}

export interface AeroPackageOption {
  id: AeroPackageId;
  nameEn: string;
  nameVi: string;
  specEn: string;
  specVi: string;
  priceDeltaVnd: number;
  wltpRangeDeltaKm: number;
  zeroToHundredDeltaSec: number;
  aeroCdDelta: number;
  downforceClBonus: number;
  weightDeltaKg: number;
}

export interface WheelStyleOption {
  id: WheelStyleId;
  nameEn: string;
  nameVi: string;
  specEn: string;
  specVi: string;
  priceDeltaVnd: number;
  wltpRangeDeltaKm: number;
  zeroToHundredDeltaSec: number;
  aeroCdDelta: number;
  weightDeltaKg: number;
  gripMultiplier: number;
}

export interface BuildConfig {
  modelId: ModelId;
  paintId: PaintId;
  rimSize: RimSize;
  aeroPackageId?: AeroPackageId;
  wheelStyleId?: WheelStyleId;
  caliperId?: CaliperId;
  interiorId: InteriorId;
  autonomousFsd: boolean;
}

export interface ComputedBuildSpec {
  buildCode: string;
  model: EvModelSpec;
  paint: PaintOption;
  rim: RimOption;
  aeroPackage: AeroPackageOption;
  wheelStyle: WheelStyleOption;
  caliper: CaliperOption;
  interior: InteriorOption;
  autonomousFsd: boolean;
  totalPriceVnd: number;
  totalPriceUsd: number;
  optionsPriceVnd: number;
  wltpRangeKm: number;
  zeroToHundredSec: number;
  effectiveCd: number;
  effectiveWeightKg: number;
  rollingResistanceCoeff: number;
  depositVnd: number;
}

export interface PhysicsEnvInput {
  speedKmh: number;
  ambientTempC: number;
  hvacMode: HvacMode;
  headwindKmh?: number;
}

export interface RouteFeasibility {
  id: string;
  nameEn: string;
  nameVi: string;
  distanceKm: number;
  reachableSingleCharge: boolean;
  remainingPct: number;
  stopsRequired: number;
}

export interface RangePhysicsResult {
  realWorldRangeKm: number;
  wltpRangeKm: number;
  deltaKm: number;
  deltaPct: number;
  consumptionWhPerKm: number;
  consumptionKwhPer100Km: number;
  aeroPowerKw: number;
  rollingPowerKw: number;
  hvacAuxPowerKw: number;
  totalMechanicalWheelPowerKw: number;
  totalBatteryDrawKw: number;
  aeroSharePct: number;
  rollingSharePct: number;
  hvacSharePct: number;
  airDensityKgM3: number;
  batteryThermalFactor: number;
  usableBatteryKwh: number;
  routes: RouteFeasibility[];
}

export interface SuperchargerStationSpec {
  id: string;
  nameEn: string;
  nameVi: string;
  distanceFromStartKm: number;
  powerKw: number;
  stalls: number;
  mapX: number;
  mapY: number;
}

export interface VietnamRouteSpec {
  id: RouteId;
  region: 'south' | 'north' | 'central';
  originEn: string;
  originVi: string;
  destinationEn: string;
  destinationVi: string;
  highwayEn: string;
  highwayVi: string;
  distanceKm: number;
  elevationGainM: number;
  typicalAmbientC: number;
  originCoords: [number, number];
  destinationCoords: [number, number];
  waypoints: Array<[number, number]>;
  elevationProfile: number[];
  superchargers: SuperchargerStationSpec[];
}

export interface RoutePlannerInput {
  routeId: RouteId;
  speedKmh: number;
  hvacMode: HvacMode;
  passengers: number;
  departureSocPct: number;
  chargingTariffVndPerKwh?: number;
  petrolPriceVndPerLiter?: number;
}

export interface SuperchargerStopPlan {
  station: SuperchargerStationSpec;
  arrivalSocPct: number;
  departSocPct: number;
  energyAddedKwh: number;
  chargeMinutes: number;
  peakUsedKw: number;
}

export interface RoutePlanResult {
  route: VietnamRouteSpec;
  totalMassKg: number;
  usableBatteryKwh: number;
  flatEnergyKwh: number;
  climbEnergyKwh: number;
  totalTripEnergyKwh: number;
  avgWhPerKm: number;
  singleChargeArrivalSocPct: number;
  finalArrivalSocPct: number;
  reachableNonStop: boolean;
  stopsRequired: number;
  stops: SuperchargerStopPlan[];
  totalChargeMinutes: number;
  ratedCharge10to80Min: number;
  estimatedDriveMinutes: number;
  totalTripMinutes: number;
  evChargingCostVnd: number;
  petrolCostVnd: number;
  petrolSavingsVnd: number;
  co2SavedKg: number;
}

export interface TradeInVehicleSpec {
  id: TradeInVehicleId;
  name: string;
  brand: string;
  segmentEn: string;
  segmentVi: string;
  referenceMsrpVnd: number;
  year1Retention: number;
  annualDecay: number;
}

export interface TradeInInput {
  enabled: boolean;
  vehicleId: TradeInVehicleId;
  modelYear: number;
  odometerKm: number;
  condition: TradeInCondition;
}

export interface TradeInValuationResult {
  vehicle: TradeInVehicleSpec;
  enabled: boolean;
  ageYears: number;
  expectedOdometerKm: number;
  baseMarketValueVnd: number;
  mileageAdjustmentVnd: number;
  conditionAdjustmentVnd: number;
  veloxUpgradeBonusVnd: number;
  estimatedTradeInValueVnd: number;
  appliedTradeInCreditVnd: number;
  netVeloxPayableVnd: number;
  equityCoversPct: number;
  retentionPct: number;
}

export interface TcoInput {
  annualKm: number;
  electricityVndPerKwh: number;
  petrolVndPerLiter: number;
  petrolLPer100Km: number;
  comparablePetrolPriceVnd: number;
  evEnergyKwhPer100Km: number;
  applyVnEvTaxExemption: boolean;
  registrationTaxRatePct: number;
}

export interface TcoYearPoint {
  year: number;
  evCumulativeVnd: number;
  petrolCumulativeVnd: number;
}

export interface TcoResult {
  evUpfrontRegFeeVnd: number;
  petrolUpfrontRegFeeVnd: number;
  registrationFeeSavedVnd: number;
  evEnergy5YrVnd: number;
  petrolFuel5YrVnd: number;
  fuelSaved5YrVnd: number;
  evMaintenance5YrVnd: number;
  petrolMaintenance5YrVnd: number;
  maintenanceSaved5YrVnd: number;
  evTotal5YrVnd: number;
  petrolTotal5YrVnd: number;
  netSavings5YrVnd: number;
  monthlyEnergySavingsVnd: number;
  co2AvoidedTonnes: number;
  yearlySeries: TcoYearPoint[];
}

export interface AutoLoanInput {
  vehiclePriceVnd: number;
  tradeInCreditVnd?: number;
  downPaymentPct: number;
  termMonths: number;
  annualInterestRatePct: number;
}

export interface AutoLoanResult {
  grossVehiclePriceVnd: number;
  tradeInCreditVnd: number;
  netVehiclePriceVnd: number;
  downPaymentVnd: number;
  principalVnd: number;
  monthlyPaymentVnd: number;
  totalInterestVnd: number;
  totalPayableVnd: number;
  effectiveAprPct: number;
}

export interface AmortizationInstallment {
  month: number;
  openingBalanceVnd: number;
  paymentVnd: number;
  interestVnd: number;
  principalPaidVnd: number;
  endingBalanceVnd: number;
}

export interface AutoLoanAmortizationResult {
  summary: AutoLoanResult;
  schedule: AmortizationInstallment[];
  totalPrincipalPaidVnd: number;
  totalInterestActualVnd: number;
  finalMonthResidualVnd: number;
}

export interface ShowroomLocation {
  id: ShowroomId;
  cityEn: string;
  cityVi: string;
  nameEn: string;
  nameVi: string;
  addressEn: string;
  addressVi: string;
  hours: string;
  superchargerBays: number;
  coordinates: string;
}

export interface BookingRecord {
  reservationId: string;
  showroomId: ShowroomId;
  date: string;
  timeSlot: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  buildCode: string;
  modelId: ModelId;
  createdAtIso: string;
  depositRequested: boolean;
}

export interface SavedBuildRecord {
  id: string;
  buildCode: string;
  savedAtIso: string;
  config: BuildConfig;
  totalPriceVnd: number;
  wltpRangeKm: number;
  zeroToHundredSec: number;
}

export interface AeroTelemetryResult {
  speedKmh: number;
  effectiveCd: number;
  downforceKg: number;
  aeroDragPowerKw: number;
  rollingPowerKw: number;
  totalDrawKw: number;
  estimatedRangeKm: number;
  rangeImpactPct: number;
  wingAutoDeployed: boolean;
  wingAngleDeg: number;
}

export interface LaunchControlInput {
  driveMode: DriveMode;
  surface: SurfaceCondition;
  batterySocPct?: number;
}

export interface LaunchTelemetrySample {
  timeSec: number;
  speedKmh: number;
  accelerationG: number;
  torqueNm: number;
  frontTorqueNm: number;
  rearTorqueNm: number;
  powerKw: number;
  batteryDischargeKw: number;
  distanceM: number;
  wheelSlipPct: number;
  downforceKg: number;
}

export interface LaunchRunResult {
  driveMode: DriveMode;
  surface: SurfaceCondition;
  zeroTo100Sec: number;
  zeroTo200Sec: number;
  zeroTo400mSec: number;
  trap400mKmh: number;
  quarterMileSec: number;
  quarterMileTrapKmh: number;
  peakAccelerationG: number;
  peakTorqueNm: number;
  peakPowerKw: number;
  peakBatteryDischargeKw: number;
  maxDownforceKg: number;
  samples: LaunchTelemetrySample[];
}

export interface FleetLeasingInput {
  fleetSize: number;
  leaseTermMonths: 24 | 36 | 48 | 60;
  annualKmPerVehicle: number;
  electricityVndPerKwh: number;
  petrolVndPerLiter: number;
  applyVnEvTaxExemption: boolean;
  registrationTaxRatePct: number;
}

export interface FleetLeasingResult {
  fleetSize: number;
  leaseTermMonths: number;
  volumeDiscountPct: number;
  unitMsrpVnd: number;
  discountedUnitPriceVnd: number;
  fleetGrossCapexVnd: number;
  monthlyLeasePerVehicleVnd: number;
  totalFleetMonthlyLeaseVnd: number;
  effectiveNetMonthlyLeasePerVehicleVnd: number;
  fleetRegFeeSavedVnd: number;
  fleetFuelSaved5YrVnd: number;
  fleetMaintenanceSaved5YrVnd: number;
  fleetTotal5YrSavingsVnd: number;
  fleetCo2Avoided5YrTonnes: number;
  ev5YrTotalCostVnd: number;
  petrol5YrTotalCostVnd: number;
}

export interface CircuitSectorSpec {
  sector: 1 | 2 | 3;
  nameEn: string;
  nameVi: string;
  lengthKm: number;
  straightShare: number;
  cornerRadiusM: number;
  brakingZones: number;
  elevationDeltaM: number;
  speedCapKmh: number;
}

export interface CircuitSpec {
  id: CircuitId;
  code: string;
  nameEn: string;
  nameVi: string;
  locationEn: string;
  locationVi: string;
  surfaceCondition: SurfaceCondition;
  surfaceLabelEn: string;
  surfaceLabelVi: string;
  lengthKm: number;
  turns: number;
  elevationGainM: number;
  ambientTempC: number;
  gripMu: number;
  regenCaptureFactor: number;
  thermalStressIndex: number;
  referenceRecordSec: number;
  sectors: CircuitSectorSpec[];
}

export interface TrackSimInput {
  circuitId: CircuitId;
  driveMode: DriveMode;
  attackLaps: number;
  startingSocPct: number;
  ambientTempOverrideC?: number;
}

export interface TrackTelemetrySample {
  distancePct: number;
  distanceKm: number;
  speedKmh: number;
  lateralG: number;
  socPct: number;
  batteryTempC: number;
  frontTorquePct: number;
  regenKw: number;
  sector: 1 | 2 | 3;
}

export interface TrackSimResult {
  circuit: CircuitSpec;
  driveMode: DriveMode;
  attackLaps: number;
  lapTimeSec: number;
  lapTimeFormatted: string;
  sectorTimesSec: [number, number, number];
  topSpeedKmh: number;
  avgSpeedKmh: number;
  peakLateralG: number;
  avgLateralG: number;
  peakDownforceKg: number;
  batteryTempStartC: number;
  batteryPeakTempC: number;
  thermalDeratingPct: number;
  sustainedPowerKw: number;
  frontTorquePct: number;
  rearTorquePct: number;
  grossLapEnergyKwh: number;
  regenRecoveredKwh: number;
  netLapEnergyKwh: number;
  regenEfficiencyPct: number;
  socUsedPct: number;
  endSocPct: number;
  samples: TrackTelemetrySample[];
}

export interface GhostCompetitorSpec {
  id: GhostCompetitorId;
  name: string;
  drivetrainEn: string;
  drivetrainVi: string;
  powerKw: number;
  horsepower: number;
  torqueNm: number;
  curbWeightKg: number;
  dragCd: number;
  downforceCl: number;
  frontalAreaM2: number;
  batteryKwh: number;
  topSpeedKmh: number;
  accentHex: string;
}

export interface TireCompoundSpec {
  id: TireCompoundId;
  name: string;
  brand: string;
  specEn: string;
  specVi: string;
  gripMultiplier: number;
  exitTractionBonus: number;
  rollDragFactor: number;
  regenBrakingBonus: number;
}

export interface GhostSectorSpec {
  sector: number;
  nameEn: string;
  nameVi: string;
  lengthKm: number;
  straightShare: number;
  cornerRadiusM: number;
  brakingIntensityPct: number;
  elevationDeltaM: number;
  speedCapKmh: number;
}

export interface GhostCircuitSpec {
  id: GhostCircuitId;
  code: string;
  nameEn: string;
  nameVi: string;
  countryEn: string;
  countryVi: string;
  lengthKm: number;
  turns: number;
  elevationGainM: number;
  baseGripMu: number;
  regenCaptureFactor: number;
  sectors: GhostSectorSpec[];
}

export interface GhostTelemetryInput {
  circuitId: GhostCircuitId;
  competitorId: GhostCompetitorId;
  tireCompoundId: TireCompoundId;
}

export interface GhostSectorTelemetry {
  sector: number;
  nameEn: string;
  nameVi: string;
  sectorLengthKm: number;
  cumulativeDistanceKm: number;
  distancePct: number;
  veloxSpeedKmh: number;
  rivalSpeedKmh: number;
  veloxApexG: number;
  rivalApexG: number;
  brakingZoneIntensityPct: number;
  brakingZoneG: number;
  veloxRegenKwh: number;
  rivalRegenKwh: number;
  veloxSectorTimeSec: number;
  rivalSectorTimeSec: number;
  sectorDeltaSec: number;
  cumulativeDeltaSec: number;
}

export interface GhostTelemetryResult {
  circuit: GhostCircuitSpec;
  competitor: GhostCompetitorSpec;
  tireCompound: TireCompoundSpec;
  veloxLabel: string;
  veloxLapTimeSec: number;
  veloxLapTimeFormatted: string;
  rivalLapTimeSec: number;
  rivalLapTimeFormatted: string;
  finalDeltaSec: number;
  finalDeltaFormatted: string;
  winner: 'velox' | 'rival' | 'tie';
  veloxTopSpeedKmh: number;
  rivalTopSpeedKmh: number;
  veloxPeakApexG: number;
  rivalPeakApexG: number;
  veloxTotalRegenKwh: number;
  rivalTotalRegenKwh: number;
  veloxSectorsWon: number;
  rivalSectorsWon: number;
  sectors: GhostSectorTelemetry[];
}

export interface CorporateTaxShieldInput {
  fleetSize: number;
  iceReferencePriceVnd: number;
  annualKm: number;
  electricityVndPerKwh: number;
  petrolVndPerLiter: number;
  evEnergyKwhPer100Km: number;
  applyVnEvTaxExemption: boolean;
  registrationTaxRatePct: number;
  corporateCitRatePct: number;
}

export interface OwnershipOptionBreakdown {
  structureId: OwnershipStructureId;
  upfrontCashOutflowVnd: number;
  fiveYearGrossOutflowVnd: number;
  vnEvRegFeeSavedVnd: number;
  citDepreciationTaxShieldVnd: number;
  citOperatingTaxShieldVnd: number;
  totalCitTaxShieldVnd: number;
  estimatedResidualValue5YrVnd: number;
  fiveYearNetEffectiveCostVnd: number;
  monthlyNetCashflowVnd: number;
  savingsVsIceBenchmarkVnd: number;
}

export interface CorporateTaxShieldResult {
  fleetSize: number;
  volumeDiscountPct: number;
  unitMsrpVnd: number;
  discountedUnitPriceVnd: number;
  iceReferenceName: string;
  iceReferenceUnitPriceVnd: number;
  iceTotalGross5YrVnd: number;
  iceRegistrationFee5YrVnd: number;
  iceNetEffectiveCost5YrVnd: number;
  iceMonthlyNetCashflowVnd: number;
  evRegistrationFeeVnd: number;
  vnEvRegFeeAdvantageVnd: number;
  annualCorporateDepreciationVnd: number;
  cashOption: OwnershipOptionBreakdown;
  leaseOption: OwnershipOptionBreakdown;
  corporateCitOption: OwnershipOptionBreakdown;
  recommendedStructure: OwnershipStructureId;
}

export type BuildComparePresetId =
  | 'gt-cobalt'
  | 'apex-carbon'
  | 'crossx-exec'
  | 'urban-kinetic';

export type CompareWinner = 'A' | 'B' | 'tie';

export interface BuildCompareSnapshot {
  label: string;
  config: BuildConfig;
  spec: ComputedBuildSpec;
  downforceAt200Kg: number;
  monthlyLease5YrVnd: number;
  monthlyLease5YrUsd: number;
  corporateCitNet5YrVnd: number;
  corporateCitNet5YrUsd: number;
  corporateCitTaxShieldVnd: number;
}

export interface BuildCompareDeltas {
  priceDeltaVnd: number;
  priceDeltaUsd: number;
  weightDeltaKg: number;
  downforceDeltaKg: number;
  effectiveCdDelta: number;
  wltpRangeDeltaKm: number;
  zeroToHundredDeltaSec: number;
  monthlyLeaseDeltaVnd: number;
  corporateCitNetDeltaVnd: number;
}

export interface BuildCompareWinners {
  priceWinner: CompareWinner;
  weightWinner: CompareWinner;
  downforceWinner: CompareWinner;
  rangeWinner: CompareWinner;
  sprintWinner: CompareWinner;
  leaseWinner: CompareWinner;
  corporateCitWinner: CompareWinner;
  aAdvantageCount: number;
  bAdvantageCount: number;
  tieCount: number;
}

export interface BuildComparisonResult {
  specA: BuildCompareSnapshot;
  specB: BuildCompareSnapshot;
  deltas: BuildCompareDeltas;
  winners: BuildCompareWinners;
  referenceSpeedKmh: number;
  corporateCitRatePct: number;
}

export interface BuildPosterTelemetryCard {
  label: string;
  value: string;
  sub: string;
}

export interface BuildPosterMetadata {
  width: number;
  height: number;
  filename: string;
  buildCode: string;
  modelName: string;
  modelCode: string;
  drivetrain: string;
  batteryChemistry: string;
  paintName: string;
  paintHex: string;
  aeroPackageName: string;
  wheelSummary: string;
  caliperName: string;
  caliperHex: string;
  interiorName: string;
  fsdLabel: string;
  priceVndFormatted: string;
  priceUsdFormatted: string;
  studioEnvLabel: string;
  generatedDateIso: string;
  qrPayload: string;
  qrMatrixSize: number;
  telemetryCards: BuildPosterTelemetryCard[];
}

export interface BuildPosterRenderResult {
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
  metadata: BuildPosterMetadata;
}

export type DriveGhostRivalId = 'taycan-turbo-gt' | 'rimac-nevera' | 'model-s-plaid';
export type CabinAmbientId = 'cobalt' | 'emerald' | 'crimson' | 'champagne';
export type HotspotId = 'doors' | 'lights' | 'wing' | 'brakes' | 'battery';
export type DriveCameraMode = 'chase' | 'cockpit';
export type DriveRacePhase = 'free' | 'countdown' | 'racing' | 'finished';

export interface DriveGhostRivalSpec {
  id: DriveGhostRivalId;
  name: string;
  shortName: string;
  powerKw: number;
  horsepower: number;
  torqueNm: number;
  curbWeightKg: number;
  zeroTo100Sec: number;
  quarterMileSec: number;
  topSpeedKmh: number;
  dragCd: number;
  accentHex: string;
}

export interface DriveControlsInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left/+Z) .. +1 (right/-Z)
  handbrake: boolean;
  boost: boolean;
}

export interface DrivePhysicsState {
  speedMs: number;
  speedKmh: number;
  distanceM: number;
  lateralOffsetM: number;
  lateralVelocityMs: number;
  steerAngleRad: number;
  chassisPitchRad: number;
  chassisRollRad: number;
  longitudinalG: number;
  lateralG: number;
  powerKw: number;
  brakeHeat: number; // 0..1
  brakeTempC: number;
  brakeLightsOn: boolean;
  airBrakeActive: boolean;
  wingAngleDeg: number;
  boostCharge: number; // 0..1
  boostActive: boolean;
  zeroTo100Sec: number | null;
  sprintTimerSec: number;
  sprintRunning: boolean;
  racePhase: DriveRacePhase;
  countdownSec: number;
  raceRivalId: DriveGhostRivalId;
  raceDistanceTargetM: number;
  racePlayerDistanceM: number;
  raceGhostDistanceM: number;
  raceGhostSpeedKmh: number;
  raceDeltaM: number;
  raceElapsedSec: number;
  racePlayerFinishSec: number | null;
  raceGhostFinishSec: number | null;
  raceWinner: 'player' | 'ghost' | 'tie' | null;
}
