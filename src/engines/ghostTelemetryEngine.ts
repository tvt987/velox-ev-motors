import type {
  ComputedBuildSpec,
  GhostCircuitId,
  GhostCircuitSpec,
  GhostCompetitorId,
  GhostCompetitorSpec,
  GhostSectorTelemetry,
  GhostTelemetryInput,
  GhostTelemetryResult,
  TireCompoundId,
  TireCompoundSpec,
} from '../types/velox';
import { formatLapTime } from './trackPhysicsEngine';

const GRAVITY_MS2 = 9.80665;
const AIR_DENSITY_STANDARD = 1.215;
const DRIVETRAIN_EFF = 0.92;
const REGEN_ELECTRICAL_EFF = 0.81;

export const GHOST_COMPETITORS: Record<GhostCompetitorId, GhostCompetitorSpec> = {
  'taycan-turbo-gt': {
    id: 'taycan-turbo-gt',
    name: 'Porsche Taycan Turbo GT',
    drivetrainEn: 'Dual-Motor 800V SiC Weissach Track',
    drivetrainVi: 'Động cơ kép 800V SiC gói Weissach Track',
    powerKw: 760,
    horsepower: 1019,
    torqueNm: 1240,
    curbWeightKg: 2220,
    dragCd: 0.22,
    downforceCl: 0.56,
    frontalAreaM2: 2.33,
    batteryKwh: 105,
    topSpeedKmh: 305,
    accentHex: '#f59e0b',
  },
  'rimac-nevera': {
    id: 'rimac-nevera',
    name: 'Rimac Nevera',
    drivetrainEn: 'Quad-Motor R-AWTV Torque Vectoring',
    drivetrainVi: '4 Động cơ độc lập phân bổ mô-men R-AWTV',
    powerKw: 1408,
    horsepower: 1914,
    torqueNm: 2360,
    curbWeightKg: 2300,
    dragCd: 0.3,
    downforceCl: 0.72,
    frontalAreaM2: 2.28,
    batteryKwh: 120,
    topSpeedKmh: 412,
    accentHex: '#ef4444',
  },
};

export const GHOST_COMPETITOR_LIST: GhostCompetitorSpec[] = [
  GHOST_COMPETITORS['taycan-turbo-gt'],
  GHOST_COMPETITORS['rimac-nevera'],
];

export const TIRE_COMPOUNDS: Record<TireCompoundId, TireCompoundSpec> = {
  'cup-2r': {
    id: 'cup-2r',
    name: 'Michelin Pilot Sport Cup 2R',
    brand: 'Michelin',
    specEn: 'Ultra-Peak Apex Bite (+4.5% Lateral Grip • Track Time-Attack Compound)',
    specVi: 'Đỉnh độ bám đỉnh cua (+4.5% lực G ngang • Lốp Time-Attack đường đua)',
    gripMultiplier: 1.045,
    exitTractionBonus: 1.018,
    rollDragFactor: 1.02,
    regenBrakingBonus: 1.04,
  },
  'trofeo-rs': {
    id: 'trofeo-rs',
    name: 'Pirelli P Zero Trofeo RS',
    brand: 'Pirelli',
    specEn: 'High-Speed Thermal Stability (+3.2% Exit Traction • Lower Straight Drag)',
    specVi: 'Ổn định nhiệt tốc độ cao (+3.2% lực kéo thoát cua • Giảm cản lăn đoạn thẳng)',
    gripMultiplier: 1.028,
    exitTractionBonus: 1.035,
    rollDragFactor: 0.96,
    regenBrakingBonus: 1.02,
  },
};

export const TIRE_COMPOUND_LIST: TireCompoundSpec[] = [
  TIRE_COMPOUNDS['cup-2r'],
  TIRE_COMPOUNDS['trofeo-rs'],
];

export const GHOST_CIRCUITS: Record<GhostCircuitId, GhostCircuitSpec> = {
  nurburgring: {
    id: 'nurburgring',
    code: 'NBR-20.8',
    nameEn: 'Nürburgring Nordschleife',
    nameVi: 'Nürburgring Nordschleife',
    countryEn: 'Eifel, Germany',
    countryVi: 'Eifel, Đức',
    lengthKm: 20.83,
    turns: 73,
    elevationGainM: 300,
    baseGripMu: 1.32,
    regenCaptureFactor: 0.9,
    sectors: [
      { sector: 1, nameEn: 'Hatzenbach Esses', nameVi: 'Chuỗi Cua Hatzenbach', lengthKm: 1.68, straightShare: 0.42, cornerRadiusM: 68, brakingIntensityPct: 72, elevationDeltaM: -18, speedCapKmh: 248 },
      { sector: 2, nameEn: 'Flugplatz Crest', nameVi: 'Đỉnh Dốc Flugplatz', lengthKm: 1.62, straightShare: 0.62, cornerRadiusM: 112, brakingIntensityPct: 48, elevationDeltaM: 32, speedCapKmh: 282 },
      { sector: 3, nameEn: 'Schwedenkreuz', nameVi: 'Góc Nhanh Schwedenkreuz', lengthKm: 1.74, straightShare: 0.68, cornerRadiusM: 138, brakingIntensityPct: 86, elevationDeltaM: -24, speedCapKmh: 298 },
      { sector: 4, nameEn: 'Fuchsröhre Compression', nameVi: 'Lòng Chảo Fuchsröhre', lengthKm: 1.72, straightShare: 0.64, cornerRadiusM: 122, brakingIntensityPct: 78, elevationDeltaM: -36, speedCapKmh: 288 },
      { sector: 5, nameEn: 'Adenauer Forst', nameVi: 'Chicane Adenauer Forst', lengthKm: 1.65, straightShare: 0.36, cornerRadiusM: 54, brakingIntensityPct: 92, elevationDeltaM: 28, speedCapKmh: 224 },
      { sector: 6, nameEn: 'Bergwerk Hairpin', nameVi: 'Cua Gắt Bergwerk', lengthKm: 1.78, straightShare: 0.46, cornerRadiusM: 62, brakingIntensityPct: 88, elevationDeltaM: 42, speedCapKmh: 242 },
      { sector: 7, nameEn: 'Kesselchen Uphill', nameVi: 'Đoạn Leo Kesselchen', lengthKm: 1.92, straightShare: 0.66, cornerRadiusM: 118, brakingIntensityPct: 54, elevationDeltaM: 76, speedCapKmh: 284 },
      { sector: 8, nameEn: 'Caracciola-Karussell', nameVi: 'Lòng Cua Karussell', lengthKm: 1.56, straightShare: 0.34, cornerRadiusM: 48, brakingIntensityPct: 84, elevationDeltaM: 38, speedCapKmh: 218 },
      { sector: 9, nameEn: 'Hohe Acht Technical', nameVi: 'Đỉnh Kỹ Thuật Hohe Acht', lengthKm: 1.68, straightShare: 0.38, cornerRadiusM: 58, brakingIntensityPct: 82, elevationDeltaM: 44, speedCapKmh: 232 },
      { sector: 10, nameEn: 'Brünnchen Sweepers', nameVi: 'Cua Kép Brünnchen', lengthKm: 1.66, straightShare: 0.44, cornerRadiusM: 74, brakingIntensityPct: 74, elevationDeltaM: -22, speedCapKmh: 252 },
      { sector: 11, nameEn: 'Pflanzgarten Jumps', nameVi: 'Gờ Nhảy Pflanzgarten', lengthKm: 1.68, straightShare: 0.56, cornerRadiusM: 94, brakingIntensityPct: 68, elevationDeltaM: -18, speedCapKmh: 268 },
      { sector: 12, nameEn: 'Döttinger Höhe 2.1km', nameVi: 'Đoạn Thẳng Döttinger Höhe', lengthKm: 2.14, straightShare: 0.84, cornerRadiusM: 165, brakingIntensityPct: 90, elevationDeltaM: 14, speedCapKmh: 332 },
    ],
  },
  'laguna-seca': {
    id: 'laguna-seca',
    code: 'LGS-3.6',
    nameEn: 'Laguna Seca Raceway',
    nameVi: 'Trường Đua Laguna Seca',
    countryEn: 'Monterey, USA',
    countryVi: 'Monterey, Hoa Kỳ',
    lengthKm: 3.602,
    turns: 11,
    elevationGainM: 55,
    baseGripMu: 1.34,
    regenCaptureFactor: 0.88,
    sectors: [
      { sector: 1, nameEn: 'Andretti Hairpin (T2)', nameVi: 'Cua Gắt Andretti (T2)', lengthKm: 0.32, straightShare: 0.44, cornerRadiusM: 32, brakingIntensityPct: 96, elevationDeltaM: -4, speedCapKmh: 228 },
      { sector: 2, nameEn: 'Turn 3 Apex Right', nameVi: 'Đỉnh Cua Phải Turn 3', lengthKm: 0.28, straightShare: 0.4, cornerRadiusM: 44, brakingIntensityPct: 68, elevationDeltaM: 2, speedCapKmh: 196 },
      { sector: 3, nameEn: 'Turn 4 Fast Sweeper', nameVi: 'Cua Tốc Độ Turn 4', lengthKm: 0.31, straightShare: 0.54, cornerRadiusM: 64, brakingIntensityPct: 46, elevationDeltaM: 4, speedCapKmh: 224 },
      { sector: 4, nameEn: 'Turn 5 Uphill Left', nameVi: 'Cua Leo Trái Turn 5', lengthKm: 0.3, straightShare: 0.42, cornerRadiusM: 46, brakingIntensityPct: 78, elevationDeltaM: 12, speedCapKmh: 210 },
      { sector: 5, nameEn: 'Turn 6 Blind Crest', nameVi: 'Đỉnh Khuất Tầm Turn 6', lengthKm: 0.31, straightShare: 0.56, cornerRadiusM: 76, brakingIntensityPct: 52, elevationDeltaM: 18, speedCapKmh: 238 },
      { sector: 6, nameEn: 'Rahal Straight Climb', nameVi: 'Đoạn Leo Rahal Straight', lengthKm: 0.34, straightShare: 0.78, cornerRadiusM: 120, brakingIntensityPct: 92, elevationDeltaM: 19, speedCapKmh: 256 },
      { sector: 7, nameEn: 'Corkscrew Entry (T8)', nameVi: 'Vào Đỉnh Corkscrew (T8)', lengthKm: 0.24, straightShare: 0.26, cornerRadiusM: 28, brakingIntensityPct: 94, elevationDeltaM: -10, speedCapKmh: 172 },
      { sector: 8, nameEn: 'Corkscrew Plunge (T8A)', nameVi: 'Thả Dốc Corkscrew (T8A)', lengthKm: 0.24, straightShare: 0.36, cornerRadiusM: 38, brakingIntensityPct: 62, elevationDeltaM: -22, speedCapKmh: 186 },
      { sector: 9, nameEn: 'Rainey Curve (T9)', nameVi: 'Cua Nghiêng Rainey (T9)', lengthKm: 0.32, straightShare: 0.52, cornerRadiusM: 72, brakingIntensityPct: 56, elevationDeltaM: -14, speedCapKmh: 228 },
      { sector: 10, nameEn: 'Turn 10 Downhill Sweep', nameVi: 'Cua Xuống Dốc Turn 10', lengthKm: 0.31, straightShare: 0.5, cornerRadiusM: 68, brakingIntensityPct: 74, elevationDeltaM: -8, speedCapKmh: 222 },
      { sector: 11, nameEn: 'Turn 11 Pit Hairpin', nameVi: 'Cua Gắt Pit Turn 11', lengthKm: 0.28, straightShare: 0.34, cornerRadiusM: 26, brakingIntensityPct: 98, elevationDeltaM: 0, speedCapKmh: 204 },
      { sector: 12, nameEn: 'Start/Finish Sprint', nameVi: 'Nước Rút Về Đích', lengthKm: 0.352, straightShare: 0.84, cornerRadiusM: 135, brakingIntensityPct: 40, elevationDeltaM: 3, speedCapKmh: 264 },
    ],
  },
  'suzuka-gp': {
    id: 'suzuka-gp',
    code: 'SZK-5.8',
    nameEn: 'Suzuka GP Circuit',
    nameVi: 'Trường Đua Suzuka GP',
    countryEn: 'Mie, Japan',
    countryVi: 'Mie, Nhật Bản',
    lengthKm: 5.807,
    turns: 18,
    elevationGainM: 40,
    baseGripMu: 1.33,
    regenCaptureFactor: 0.89,
    sectors: [
      { sector: 1, nameEn: 'First Curve Double-Apex', nameVi: 'Cua Đỉnh Kép First Curve', lengthKm: 0.48, straightShare: 0.52, cornerRadiusM: 72, brakingIntensityPct: 86, elevationDeltaM: -6, speedCapKmh: 274 },
      { sector: 2, nameEn: 'S-Curves Rhythm', nameVi: 'Chuỗi S-Curves Nhịp Điệu', lengthKm: 0.54, straightShare: 0.32, cornerRadiusM: 56, brakingIntensityPct: 48, elevationDeltaM: 6, speedCapKmh: 214 },
      { sector: 3, nameEn: 'Dunlop Uphill Left', nameVi: 'Cua Leo Trái Dunlop', lengthKm: 0.49, straightShare: 0.58, cornerRadiusM: 94, brakingIntensityPct: 44, elevationDeltaM: 14, speedCapKmh: 248 },
      { sector: 4, nameEn: 'Degner 1 High-Speed', nameVi: 'Cua Tốc Độ Degner 1', lengthKm: 0.42, straightShare: 0.5, cornerRadiusM: 66, brakingIntensityPct: 74, elevationDeltaM: 4, speedCapKmh: 244 },
      { sector: 5, nameEn: 'Degner 2 Heavy Brake', nameVi: 'Phanh Gắt Degner 2', lengthKm: 0.44, straightShare: 0.44, cornerRadiusM: 40, brakingIntensityPct: 90, elevationDeltaM: -8, speedCapKmh: 216 },
      { sector: 6, nameEn: 'Hairpin Turn 11', nameVi: 'Cua Kẹp Tóc Turn 11', lengthKm: 0.46, straightShare: 0.4, cornerRadiusM: 28, brakingIntensityPct: 96, elevationDeltaM: -4, speedCapKmh: 218 },
      { sector: 7, nameEn: '200R Flat Sweeper', nameVi: 'Cua Rộng 200R', lengthKm: 0.52, straightShare: 0.7, cornerRadiusM: 132, brakingIntensityPct: 38, elevationDeltaM: 8, speedCapKmh: 278 },
      { sector: 8, nameEn: 'Spoon Curve Entry', nameVi: 'Vào Cua Spoon Curve', lengthKm: 0.46, straightShare: 0.38, cornerRadiusM: 54, brakingIntensityPct: 82, elevationDeltaM: 6, speedCapKmh: 232 },
      { sector: 9, nameEn: 'Back Straight Full Power', nameVi: 'Đoạn Thẳng Sau Hết Ga', lengthKm: 0.62, straightShare: 0.86, cornerRadiusM: 170, brakingIntensityPct: 34, elevationDeltaM: -12, speedCapKmh: 312 },
      { sector: 10, nameEn: '130R Flat-Out Apex', nameVi: 'Siêu Cua 130R Toàn Ga', lengthKm: 0.45, straightShare: 0.68, cornerRadiusM: 118, brakingIntensityPct: 68, elevationDeltaM: -4, speedCapKmh: 294 },
      { sector: 11, nameEn: 'Casio Triangle Chicane', nameVi: 'Chicane Casio Triangle', lengthKm: 0.38, straightShare: 0.3, cornerRadiusM: 30, brakingIntensityPct: 98, elevationDeltaM: 0, speedCapKmh: 212 },
      { sector: 12, nameEn: 'Main Straight Finish', nameVi: 'Đoạn Thẳng Chính Về Đích', lengthKm: 0.547, straightShare: 0.88, cornerRadiusM: 165, brakingIntensityPct: 52, elevationDeltaM: 4, speedCapKmh: 302 },
    ],
  },
};

export const GHOST_CIRCUIT_LIST: GhostCircuitSpec[] = [
  GHOST_CIRCUITS.nurburgring,
  GHOST_CIRCUITS['laguna-seca'],
  GHOST_CIRCUITS['suzuka-gp'],
];

export const DEFAULT_GHOST_TELEMETRY_INPUT: GhostTelemetryInput = {
  circuitId: 'nurburgring',
  competitorId: 'taycan-turbo-gt',
  tireCompoundId: 'cup-2r',
};

interface VehiclePhysicsProfile {
  powerKw: number;
  massKg: number;
  dragCd: number;
  downforceCl: number;
  frontalAreaM2: number;
  topSpeedKmh: number;
  gripFactor: number;
  exitTractionFactor: number;
  regenBonus: number;
  rollCoeff: number;
}

function solveSectorForVehicle(
  sector: GhostCircuitSpec['sectors'][number],
  circuit: GhostCircuitSpec,
  vehicle: VehiclePhysicsProfile,
): {
  sectorTimeSec: number;
  speedTraceKmh: number;
  apexG: number;
  regenKwh: number;
  brakingG: number;
} {
  const sectorLenM = sector.lengthKm * 1000;
  const straightLenM = sectorLenM * sector.straightShare;
  const cornerLenM = sectorLenM - straightLenM;

  // Iterative steady-state cornering apex velocity including v^2 downforce normal-load gain
  const baseMu = circuit.baseGripMu * vehicle.gripFactor;
  let apexMs = Math.sqrt(baseMu * GRAVITY_MS2 * sector.cornerRadiusM);
  for (let i = 0; i < 3; i += 1) {
    const dfN =
      0.5 * AIR_DENSITY_STANDARD * vehicle.downforceCl * vehicle.frontalAreaM2 * apexMs * apexMs;
    const effMu = baseMu * (1 + dfN / (vehicle.massKg * GRAVITY_MS2));
    apexMs = Math.sqrt(effMu * GRAVITY_MS2 * sector.cornerRadiusM);
  }

  const maxApexKmh = Math.min(sector.speedCapKmh * 0.86, vehicle.topSpeedKmh * 0.92);
  const apexKmh = Math.min(maxApexKmh, apexMs * 3.6);
  const finalApexMs = apexKmh / 3.6;

  const apexG = Number(
    Math.min(2.15, (finalApexMs * finalApexMs) / (sector.cornerRadiusM * GRAVITY_MS2)).toFixed(2),
  );

  // Straight burst trap speed limited by power-to-weight, traction exit, aero Vmax & sector speed cap
  const powerWPerKg = (vehicle.powerKw * 1000 * DRIVETRAIN_EFF) / vehicle.massKg;
  const meanBurstMs = Math.max(28, finalApexMs * 1.42);
  const powerAccel = powerWPerKg / meanBurstMs;
  const gripAccel = baseMu * GRAVITY_MS2 * 0.78 * vehicle.exitTractionFactor;
  const straightAccel = Math.min(gripAccel, powerAccel);

  const climbPenaltyFactor =
    sector.elevationDeltaM > 0 ? Math.max(0.88, 1 - sector.elevationDeltaM * 0.0012) : 1.02;
  const burstDistM = Math.max(60, straightLenM * 0.68);
  const kinematicTrapMs = Math.sqrt(
    finalApexMs * finalApexMs + 2 * straightAccel * climbPenaltyFactor * burstDistM,
  );
  const aeroVmaxMs = Math.cbrt(
    (vehicle.powerKw * 1000 * DRIVETRAIN_EFF) /
      Math.max(0.16, 0.5 * AIR_DENSITY_STANDARD * vehicle.dragCd * vehicle.frontalAreaM2),
  );
  const capMs = Math.min(vehicle.topSpeedKmh, sector.speedCapKmh) / 3.6;
  const trapMs = Math.min(capMs, aeroVmaxMs, kinematicTrapMs);
  const trapKmh = trapMs * 3.6;

  const avgStraightMs = Math.max(18, finalApexMs * 0.4 + trapMs * 0.6);
  const rollTimeFactor = 1 + (vehicle.rollCoeff - 0.008) * 1.6;
  const sectorTimeSec = Number(
    ((cornerLenM / Math.max(12, finalApexMs) + straightLenM / avgStraightMs) * rollTimeFactor).toFixed(2),
  );

  // Braking deceleration & battery regenerative energy recovered in braking zone
  const brakeIntensity = sector.brakingIntensityPct / 100;
  const deltaKineticJ = Math.max(
    0,
    0.5 * vehicle.massKg * (trapMs * trapMs - finalApexMs * finalApexMs) * (0.45 + brakeIntensity * 0.55),
  );
  const regenKwh = Number(
    (
      (deltaKineticJ * circuit.regenCaptureFactor * REGEN_ELECTRICAL_EFF * vehicle.regenBonus) /
      3_600_000
    ).toFixed(3),
  );
  const brakingG = Number(Math.min(1.95, (0.75 + brakeIntensity * 0.92) * vehicle.gripFactor).toFixed(2));

  // Representative sector trace velocity (weighted trap + apex for dual-curve chart)
  const speedTraceKmh = Number(
    (apexKmh * (1 - sector.straightShare * 0.65) + trapKmh * (sector.straightShare * 0.65)).toFixed(1),
  );

  return {
    sectorTimeSec,
    speedTraceKmh,
    apexG,
    regenKwh,
    brakingG,
  };
}

export function formatTimeDelta(deltaSec: number): string {
  const rounded = Number(deltaSec.toFixed(2));
  if (Math.abs(rounded) < 0.005) return '0.00s';
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}s`;
}

/**
 * Deterministic Head-to-Head Track Ghost Telemetry Overlay Engine.
 * Compares Velox Apex-R (live configured aero kit, forged wheels & tire compound)
 * against Porsche Taycan Turbo GT or Rimac Nevera across 12 named circuit sectors.
 */
export function simulateGhostTelemetry(
  spec: ComputedBuildSpec,
  input: GhostTelemetryInput,
): GhostTelemetryResult {
  const circuit = GHOST_CIRCUITS[input.circuitId] ?? GHOST_CIRCUITS.nurburgring;
  const competitor = GHOST_COMPETITORS[input.competitorId] ?? GHOST_COMPETITORS['taycan-turbo-gt'];
  const tire = TIRE_COMPOUNDS[input.tireCompoundId] ?? TIRE_COMPOUNDS['cup-2r'];

  // Velox Apex-R 800V SiC Track Calibration derived live from configured chassis + aero kit + wheels
  const apexPowerBoost = spec.model.id === 'gt9' ? 1.52 : spec.model.id === 'crossx' ? 1.32 : 1.24;
  const veloxTrackPowerKw = Math.round(spec.model.powerKw * apexPowerBoost);
  const veloxMassKg = spec.effectiveWeightKg + 75;
  const veloxBaseCl =
    (spec.model.id === 'gt9' ? 0.62 : spec.model.id === 'urbans' ? 0.44 : 0.38) +
    spec.aeroPackage.downforceClBonus;
  const rimGrip = spec.rim.size === 21 ? 1.04 : spec.rim.size === 20 ? 1.015 : 0.985;
  const awdFactor = spec.model.id === 'urbans' ? 0.94 : 1.03;

  const veloxProfile: VehiclePhysicsProfile = {
    powerKw: veloxTrackPowerKw,
    massKg: veloxMassKg,
    dragCd: spec.effectiveCd + 0.015,
    downforceCl: veloxBaseCl,
    frontalAreaM2: spec.model.frontalAreaM2,
    topSpeedKmh: Math.max(spec.model.topSpeedKmh, spec.model.id === 'gt9' ? 320 : spec.model.topSpeedKmh + 10),
    gripFactor: rimGrip * spec.wheelStyle.gripMultiplier * tire.gripMultiplier * (spec.model.id === 'gt9' ? 1.04 : 0.96),
    exitTractionFactor: awdFactor * tire.exitTractionBonus,
    regenBonus: tire.regenBrakingBonus * 1.06, // 800V solid-state 350kW regen acceptance
    rollCoeff: spec.rollingResistanceCoeff * tire.rollDragFactor,
  };

  // Competitor ghost uses reference OEM track tire baseline so compound toggle visibly shifts Velox delta
  const rivalProfile: VehiclePhysicsProfile = {
    powerKw: competitor.powerKw,
    massKg: competitor.curbWeightKg + 75,
    dragCd: competitor.dragCd,
    downforceCl: competitor.downforceCl,
    frontalAreaM2: competitor.frontalAreaM2,
    topSpeedKmh: competitor.topSpeedKmh,
    gripFactor: competitor.id === 'rimac-nevera' ? 1.065 : 1.052,
    exitTractionFactor: competitor.id === 'rimac-nevera' ? 1.08 : 1.03,
    regenBonus: competitor.id === 'rimac-nevera' ? 1.02 : 1.0,
    rollCoeff: 0.0085,
  };

  let cumulativeDistanceKm = 0;
  let veloxTotalTime = 0;
  let rivalTotalTime = 0;
  let cumulativeDelta = 0;
  let veloxTopSpeed = 0;
  let rivalTopSpeed = 0;
  let veloxPeakApexG = 0;
  let rivalPeakApexG = 0;
  let veloxTotalRegen = 0;
  let rivalTotalRegen = 0;
  let veloxSectorsWon = 0;
  let rivalSectorsWon = 0;

  const sectors: GhostSectorTelemetry[] = circuit.sectors.map((sec) => {
    const vSol = solveSectorForVehicle(sec, circuit, veloxProfile);
    const rSol = solveSectorForVehicle(sec, circuit, rivalProfile);

    cumulativeDistanceKm += sec.lengthKm;
    veloxTotalTime += vSol.sectorTimeSec;
    rivalTotalTime += rSol.sectorTimeSec;

    const sectorDeltaSec = Number((vSol.sectorTimeSec - rSol.sectorTimeSec).toFixed(2));
    cumulativeDelta = Number((cumulativeDelta + sectorDeltaSec).toFixed(2));

    if (vSol.speedTraceKmh > veloxTopSpeed) veloxTopSpeed = vSol.speedTraceKmh;
    if (rSol.speedTraceKmh > rivalTopSpeed) rivalTopSpeed = rSol.speedTraceKmh;
    if (vSol.apexG > veloxPeakApexG) veloxPeakApexG = vSol.apexG;
    if (rSol.apexG > rivalPeakApexG) rivalPeakApexG = rSol.apexG;

    veloxTotalRegen += vSol.regenKwh;
    rivalTotalRegen += rSol.regenKwh;

    if (sectorDeltaSec < -0.005) veloxSectorsWon += 1;
    else if (sectorDeltaSec > 0.005) rivalSectorsWon += 1;

    return {
      sector: sec.sector,
      nameEn: sec.nameEn,
      nameVi: sec.nameVi,
      sectorLengthKm: sec.lengthKm,
      cumulativeDistanceKm: Number(cumulativeDistanceKm.toFixed(2)),
      distancePct: Number(((cumulativeDistanceKm / circuit.lengthKm) * 100).toFixed(1)),
      veloxSpeedKmh: vSol.speedTraceKmh,
      rivalSpeedKmh: rSol.speedTraceKmh,
      veloxApexG: vSol.apexG,
      rivalApexG: rSol.apexG,
      brakingZoneIntensityPct: sec.brakingIntensityPct,
      brakingZoneG: vSol.brakingG,
      veloxRegenKwh: vSol.regenKwh,
      rivalRegenKwh: rSol.regenKwh,
      veloxSectorTimeSec: vSol.sectorTimeSec,
      rivalSectorTimeSec: rSol.sectorTimeSec,
      sectorDeltaSec,
      cumulativeDeltaSec: cumulativeDelta,
    };
  });

  const veloxLapTimeSec = Number(veloxTotalTime.toFixed(2));
  const rivalLapTimeSec = Number(rivalTotalTime.toFixed(2));
  const finalDeltaSec = Number((veloxLapTimeSec - rivalLapTimeSec).toFixed(2));
  const winner: GhostTelemetryResult['winner'] =
    finalDeltaSec < -0.01 ? 'velox' : finalDeltaSec > 0.01 ? 'rival' : 'tie';

  const veloxLabel =
    spec.model.id === 'gt9' ? 'Velox Apex-R (GT-9)' : `Velox Apex-R (${spec.model.code})`;

  return {
    circuit,
    competitor,
    tireCompound: tire,
    veloxLabel,
    veloxLapTimeSec,
    veloxLapTimeFormatted: formatLapTime(veloxLapTimeSec),
    rivalLapTimeSec,
    rivalLapTimeFormatted: formatLapTime(rivalLapTimeSec),
    finalDeltaSec,
    finalDeltaFormatted: formatTimeDelta(finalDeltaSec),
    winner,
    veloxTopSpeedKmh: Math.round(veloxTopSpeed),
    rivalTopSpeedKmh: Math.round(rivalTopSpeed),
    veloxPeakApexG: Number(veloxPeakApexG.toFixed(2)),
    rivalPeakApexG: Number(rivalPeakApexG.toFixed(2)),
    veloxTotalRegenKwh: Number(veloxTotalRegen.toFixed(2)),
    rivalTotalRegenKwh: Number(rivalTotalRegen.toFixed(2)),
    veloxSectorsWon,
    rivalSectorsWon,
    sectors,
  };
}
