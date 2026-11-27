export type Language = 'en' | 'vi';
export type Currency = 'VND' | 'USD';
export type ThemeMode = 'dark' | 'light';

export type ModelId = 'gt9' | 'crossx' | 'urbans';
export type PaintId = 'glacier' | 'obsidian' | 'cobalt' | 'lime' | 'tungsten' | 'magma';
export type RimSize = 19 | 20 | 21;
export type InteriorId = 'weavetek' | 'nappa' | 'chalk';
export type HvacMode = 'off' | 'eco' | 'standard' | 'max';
export type StageViewMode = '3d' | 'side' | 'chassis';
export type CameraPreset = 'hero' | 'side' | 'top' | 'rear';
export type ShowroomId = 'hcmc' | 'hanoi' | 'danang';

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

export interface BuildConfig {
  modelId: ModelId;
  paintId: PaintId;
  rimSize: RimSize;
  interiorId: InteriorId;
  autonomousFsd: boolean;
}

export interface ComputedBuildSpec {
  buildCode: string;
  model: EvModelSpec;
  paint: PaintOption;
  rim: RimOption;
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
  downPaymentPct: number;
  termMonths: number;
  annualInterestRatePct: number;
}

export interface AutoLoanResult {
  downPaymentVnd: number;
  principalVnd: number;
  monthlyPaymentVnd: number;
  totalInterestVnd: number;
  totalPayableVnd: number;
  effectiveAprPct: number;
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
