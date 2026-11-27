import { computeAirDensity, computeBatteryThermalFactor } from './evPhysics';
import type {
  CircuitId,
  CircuitSpec,
  ComputedBuildSpec,
  DriveMode,
  TrackSimInput,
  TrackSimResult,
  TrackTelemetrySample,
} from '../types/velox';

const GRAVITY_MS2 = 9.80665;
const INVERTER_DRIVE_EFF = 0.915;
const REGEN_ELECTRICAL_EFF = 0.78;
const USABLE_PACK_FRACTION = 0.95;

export const CIRCUIT_SPECS: Record<CircuitId, CircuitSpec> = {
  'saigon-wet': {
    id: 'saigon-wet',
    code: 'SGN-WET',
    nameEn: 'Saigon Street Wet',
    nameVi: 'Đường Phố Sài Gòn (Ướt)',
    locationEn: 'Thu Thiem Marina Street Circuit, HCMC',
    locationVi: 'Đường Đua Phố Thủ Thiêm, TP.HCM',
    surfaceCondition: 'wet',
    surfaceLabelEn: 'Wet Tropical Asphalt (μ 0.84)',
    surfaceLabelVi: 'Nhựa Đô Thị Ướt Mưa (μ 0.84)',
    lengthKm: 3.42,
    turns: 14,
    elevationGainM: 18,
    ambientTempC: 31,
    gripMu: 0.84,
    regenCaptureFactor: 0.74,
    thermalStressIndex: 0.86,
    referenceRecordSec: 94.5,
    sectors: [
      {
        sector: 1,
        nameEn: 'Marina Riverfront Straight',
        nameVi: 'Đoạn Thẳng Bờ Sông Thủ Thiêm',
        lengthKm: 1.18,
        straightShare: 0.56,
        cornerRadiusM: 42,
        brakingZones: 4,
        elevationDeltaM: 6,
        speedCapKmh: 218,
      },
      {
        sector: 2,
        nameEn: 'Ba Son Technical Chicanes',
        nameVi: 'Chuỗi Cua Kỹ Thuật Ba Son',
        lengthKm: 1.12,
        straightShare: 0.34,
        cornerRadiusM: 31,
        brakingZones: 4,
        elevationDeltaM: 8,
        speedCapKmh: 168,
      },
      {
        sector: 3,
        nameEn: 'Sala Hairpin & Pit Entry',
        nameVi: 'Cua Tay Áo Sala & Về Đích',
        lengthKm: 1.12,
        straightShare: 0.46,
        cornerRadiusM: 36,
        brakingZones: 3,
        elevationDeltaM: 4,
        speedCapKmh: 196,
      },
    ],
  },
  'dainam-dry': {
    id: 'dainam-dry',
    code: 'DNM-GP',
    nameEn: 'Dai Nam GP Dry',
    nameVi: 'Trường Đua Đại Nam GP (Khô)',
    locationEn: 'Dai Nam Racecourse GP Layout, Binh Duong',
    locationVi: 'Trường Đua Đại Nam GP, Bình Dương',
    surfaceCondition: 'dry',
    surfaceLabelEn: 'High-Grip Dry GP Tarmac (μ 1.24)',
    surfaceLabelVi: 'Nhựa Trường Đua Khô Bám Cao (μ 1.24)',
    lengthKm: 4.18,
    turns: 16,
    elevationGainM: 34,
    ambientTempC: 33,
    gripMu: 1.24,
    regenCaptureFactor: 0.88,
    thermalStressIndex: 1.18,
    referenceRecordSec: 96.2,
    sectors: [
      {
        sector: 1,
        nameEn: 'Grandstand Velocity Straight',
        nameVi: 'Đoạn Thẳng Khán Đài Chính',
        lengthKm: 1.44,
        straightShare: 0.58,
        cornerRadiusM: 64,
        brakingZones: 4,
        elevationDeltaM: 12,
        speedCapKmh: 262,
      },
      {
        sector: 2,
        nameEn: 'Infield Double-Apex Sweepers',
        nameVi: 'Tổ Hợp Cua Kép Kỹ Thuật',
        lengthKm: 1.38,
        straightShare: 0.38,
        cornerRadiusM: 49,
        brakingZones: 5,
        elevationDeltaM: 14,
        speedCapKmh: 212,
      },
      {
        sector: 3,
        nameEn: 'Final Stadium Chicane',
        nameVi: 'Cua Tốc Độ Cao Về Đích',
        lengthKm: 1.36,
        straightShare: 0.52,
        cornerRadiusM: 58,
        brakingZones: 4,
        elevationDeltaM: 8,
        speedCapKmh: 246,
      },
    ],
  },
  nurburgring: {
    id: 'nurburgring',
    code: 'NBR-20.8',
    nameEn: 'Nürburgring Nordschleife',
    nameVi: 'Nürburgring Nordschleife (Đức)',
    locationEn: 'Eifel Mountains, Rhineland-Palatinate, Germany',
    locationVi: 'Dãy Núi Eifel, Đức (Địa Ngục Xanh)',
    surfaceCondition: 'slicks',
    surfaceLabelEn: 'Track-Prepped Eifel Asphalt (μ 1.32)',
    surfaceLabelVi: 'Mặt Đường Đua Chuẩn Eifel (μ 1.32)',
    lengthKm: 20.83,
    turns: 73,
    elevationGainM: 300,
    ambientTempC: 18,
    gripMu: 1.32,
    regenCaptureFactor: 0.92,
    thermalStressIndex: 1.42,
    referenceRecordSec: 428.0,
    sectors: [
      {
        sector: 1,
        nameEn: 'Flugplatz → Schwedenkreuz → Fuchsrohre',
        nameVi: 'Flugplatz → Schwedenkreuz → Fuchsrohre',
        lengthKm: 6.95,
        straightShare: 0.54,
        cornerRadiusM: 88,
        brakingZones: 14,
        elevationDeltaM: 115,
        speedCapKmh: 278,
      },
      {
        sector: 2,
        nameEn: 'Karussell → Hohe Acht → Brünnchen',
        nameVi: 'Karussell → Hohe Acht → Brünnchen',
        lengthKm: 7.12,
        straightShare: 0.42,
        cornerRadiusM: 72,
        brakingZones: 18,
        elevationDeltaM: 135,
        speedCapKmh: 248,
      },
      {
        sector: 3,
        nameEn: 'Pflanzgarten → Döttinger Höhe 2.1km',
        nameVi: 'Pflanzgarten → Đoạn Thẳng Döttinger Höhe',
        lengthKm: 6.76,
        straightShare: 0.64,
        cornerRadiusM: 98,
        brakingZones: 11,
        elevationDeltaM: 50,
        speedCapKmh: 285,
      },
    ],
  },
};

export const CIRCUIT_LIST: CircuitSpec[] = [
  CIRCUIT_SPECS['saigon-wet'],
  CIRCUIT_SPECS['dainam-dry'],
  CIRCUIT_SPECS.nurburgring,
];

export const DEFAULT_TRACK_SIM_INPUT: TrackSimInput = {
  circuitId: 'nurburgring',
  driveMode: 'track',
  attackLaps: 2,
  startingSocPct: 92,
};

const MODE_PARAMS: Record<
  DriveMode,
  {
    powerScale: number;
    cornerCommit: number;
    frontBiasBase: number;
    regenScale: number;
    thermalHeatFactor: number;
  }
> = {
  eco: {
    powerScale: 0.64,
    cornerCommit: 0.84,
    frontBiasBase: 0.34,
    regenScale: 0.92,
    thermalHeatFactor: 0.52,
  },
  sport: {
    powerScale: 0.92,
    cornerCommit: 0.94,
    frontBiasBase: 0.41,
    regenScale: 1.0,
    thermalHeatFactor: 0.84,
  },
  track: {
    powerScale: 1.08,
    cornerCommit: 1.0,
    frontBiasBase: 0.44,
    regenScale: 1.06,
    thermalHeatFactor: 1.08,
  },
};

export function formatLapTime(seconds: number): string {
  const safeSec = Math.max(0, seconds);
  const mins = Math.floor(safeSec / 60);
  const rem = safeSec - mins * 60;
  const wholeSec = Math.floor(rem);
  const hundredths = Math.round((rem - wholeSec) * 100);
  const carrySec = hundredths === 100 ? wholeSec + 1 : wholeSec;
  const finalHundredths = hundredths === 100 ? 0 : hundredths;
  const finalMins = carrySec >= 60 ? mins + 1 : mins;
  const finalSec = carrySec >= 60 ? carrySec - 60 : carrySec;
  return `${finalMins}:${String(finalSec).padStart(2, '0')}.${String(finalHundredths).padStart(2, '0')}`;
}

/**
 * Deterministic 800V EV Circuit Performance & Telemetry Simulator.
 * Computes sector-by-sector cornering G-force with active aero downforce,
 * thermal battery derating across attack laps, 800V e-AWD torque vectoring split,
 * regenerative braking energy recovery (kWh), and a 36-point SVG telemetry trace.
 */
export function simulateTrackTelemetry(
  spec: ComputedBuildSpec,
  input: TrackSimInput,
): TrackSimResult {
  const circuit = CIRCUIT_SPECS[input.circuitId] ?? CIRCUIT_SPECS.nurburgring;
  const mode = MODE_PARAMS[input.driveMode] ?? MODE_PARAMS.track;
  const attackLaps = Math.max(1, Math.min(5, Math.round(input.attackLaps)));
  const startingSocPct = Math.max(20, Math.min(100, Math.round(input.startingSocPct)));
  const ambientTempC = Math.max(-5, Math.min(45, input.ambientTempOverrideC ?? circuit.ambientTempC));

  const airDensity = computeAirDensity(ambientTempC);
  const massKg = spec.effectiveWeightKg + 78;
  const isAwd = spec.model.id !== 'urbans';

  // Rim compound & chassis balance factors
  const rimGripFactor = spec.rim.size === 21 ? 1.06 : spec.rim.size === 20 ? 1.025 : 0.985;
  const chassisCgFactor =
    spec.model.id === 'gt9' ? 1.05 : spec.model.id === 'urbans' ? 1.01 : 0.92;
  const awdCornerExitFactor = isAwd ? 1.04 : 0.95;

  // Active aero downforce coefficient Cl in circuit mode
  const activeWingCl =
    (spec.model.id === 'gt9' ? 0.24 : spec.model.id === 'urbans' ? 0.16 : 0.14) +
    (input.driveMode === 'eco' ? 0.18 : 0.48);
  const effectiveTrackCd = spec.effectiveCd + (input.driveMode === 'eco' ? 0.008 : 0.018);

  // 800V Battery Pack Thermal Accumulation & Derating Model
  const batteryTempStartC = Number(Math.max(24, ambientTempC + 6).toFixed(1));
  const coolingCapacityKw = spec.model.id === 'gt9' ? 24 : spec.model.id === 'crossx' ? 21 : 18;
  const lengthThermalFactor = Math.min(2.15, Math.pow(circuit.lengthKm / 4.0, 0.42));
  const powerHeatRatio = (spec.model.powerKw * mode.powerScale) / (coolingCapacityKw * 24);
  const ambientExcessC = Math.max(0, ambientTempC - 20);

  const tempRisePerLapC =
    (2.4 + powerHeatRatio * 2.8) *
    circuit.thermalStressIndex *
    mode.thermalHeatFactor *
    lengthThermalFactor *
    (1 + ambientExcessC * 0.015);

  const batteryPeakTempC = Number(
    Math.min(68.5, batteryTempStartC + tempRisePerLapC * Math.pow(attackLaps, 0.78)).toFixed(1),
  );

  // Thermal derating engages above 46C cell core temp (realistic 800V SiC pack protection)
  const thermalThresholdC = 46.0;
  const rawThermalDeratingPct =
    batteryPeakTempC <= thermalThresholdC
      ? 0
      : Math.min(26, (batteryPeakTempC - thermalThresholdC) * 1.15);

  // Low SOC (<35%) adds additional voltage-sag derating
  const lowSocDeratingPct =
    startingSocPct >= 35 ? 0 : ((35 - startingSocPct) / 15) * 9.5;

  const thermalDeratingPct = Number(
    Math.min(30, rawThermalDeratingPct + lowSocDeratingPct).toFixed(1),
  );

  const thermalEfficiencyFactor = 1 - thermalDeratingPct / 100;
  const sustainedPowerKw = Math.round(
    spec.model.powerKw * mode.powerScale * thermalEfficiencyFactor,
  );

  // 800V e-AWD Dynamic Torque Vectoring Front/Rear Split
  // Wet circuits bias slightly more torque to Front motor for traction stability; dry Track favors Rear rotation
  const wetStabilityShift = circuit.surfaceCondition === 'wet' ? 0.05 : 0;
  const frontTorquePct = isAwd
    ? Math.round(
        Math.max(26, Math.min(50, (mode.frontBiasBase + wetStabilityShift) * 100)),
      )
    : 0;
  const rearTorquePct = 100 - frontTorquePct;

  const usablePackKwh =
    spec.model.batteryGrossKwh * USABLE_PACK_FRACTION * computeBatteryThermalFactor(ambientTempC);

  const sectorTimesSec: [number, number, number] = [0, 0, 0];
  let totalLapTimeSec = 0;
  let topSpeedKmh = 0;
  let peakLateralG = 0;
  let weightedLatGSum = 0;
  let peakDownforceKg = 0;
  let grossLapEnergyKwh = 0;
  let regenRecoveredKwh = 0;

  const samples: TrackTelemetrySample[] = [];
  const samplesPerSector = 12;
  let cumulativeDistanceKm = 0;
  let runningSocPct = startingSocPct;

  circuit.sectors.forEach((sector, sIdx) => {
    const sectorLenM = sector.lengthKm * 1000;
    const straightLenM = sectorLenM * sector.straightShare;
    const cornerLenM = sectorLenM - straightLenM;

    // Solve steady-state cornering apex velocity including aero downforce normal load gain
    const baseCornerMu =
      circuit.gripMu * rimGripFactor * chassisCgFactor * mode.cornerCommit;
    let apexSpeedMs = Math.sqrt(baseCornerMu * GRAVITY_MS2 * sector.cornerRadiusM);
    // 2 fixed-point iterations for v^2 aerodynamic downforce enhancing tire grip
    for (let iter = 0; iter < 2; iter += 1) {
      const dfN =
        0.5 * airDensity * activeWingCl * spec.model.frontalAreaM2 * apexSpeedMs * apexSpeedMs;
      const effectiveCornerG = baseCornerMu * (1 + dfN / (massKg * GRAVITY_MS2));
      apexSpeedMs = Math.sqrt(effectiveCornerG * GRAVITY_MS2 * sector.cornerRadiusM);
    }

    const apexSpeedKmh = Math.min(sector.speedCapKmh * 0.82, apexSpeedMs * 3.6);
    const finalApexMs = apexSpeedKmh / 3.6;
    const apexDfN =
      0.5 * airDensity * activeWingCl * spec.model.frontalAreaM2 * finalApexMs * finalApexMs;
    const sectorLateralG = Number(
      Math.min(
        1.85,
        (finalApexMs * finalApexMs) / (sector.cornerRadiusM * GRAVITY_MS2),
      ).toFixed(2),
    );
    if (sectorLateralG > peakLateralG) peakLateralG = sectorLateralG;
    weightedLatGSum += sectorLateralG * sector.lengthKm;

    // Straight-line acceleration & trap velocity over realistic sub-straight bursts between braking zones
    const effectivePowerToMassWPerKg = (sustainedPowerKw * 1000) / massKg;
    const meanBurstSpeedMs = Math.max(26, finalApexMs * 1.48);
    const powerLimitedAccelMs2 = (effectivePowerToMassWPerKg * INVERTER_DRIVE_EFF) / meanBurstSpeedMs;
    const gripLimitedAccelMs2 = circuit.gripMu * GRAVITY_MS2 * 0.72 * awdCornerExitFactor;
    const avgStraightAccelMs2 = Math.min(gripLimitedAccelMs2, powerLimitedAccelMs2);

    const burstDivisor = Math.max(1.4, sector.brakingZones * 0.68);
    const mainBurstLenM = Math.min(straightLenM * 0.72, (straightLenM / burstDivisor) * 1.45);
    const kinematicTrapMs = Math.sqrt(
      finalApexMs * finalApexMs + 2 * avgStraightAccelMs2 * mainBurstLenM,
    );
    const aeroVmaxMs = Math.cbrt(
      (sustainedPowerKw * 1000 * INVERTER_DRIVE_EFF) /
        Math.max(0.18, 0.5 * airDensity * effectiveTrackCd * spec.model.frontalAreaM2),
    );
    const modeTopSpeedFactor =
      input.driveMode === 'eco' ? 0.84 : input.driveMode === 'sport' ? 0.96 : 1.0;
    const effectiveCapMs =
      Math.min(spec.model.topSpeedKmh * modeTopSpeedFactor, sector.speedCapKmh) / 3.6;
    const sectorTrapMs = Math.min(effectiveCapMs, aeroVmaxMs, kinematicTrapMs);
    const sectorTrapKmh = sectorTrapMs * 3.6;
    if (sectorTrapKmh > topSpeedKmh) topSpeedKmh = sectorTrapKmh;

    const peakDfN =
      0.5 * airDensity * activeWingCl * spec.model.frontalAreaM2 * sectorTrapMs * sectorTrapMs;
    const sectorPeakDfKg = Math.round(peakDfN / GRAVITY_MS2);
    if (sectorPeakDfKg > peakDownforceKg) peakDownforceKg = sectorPeakDfKg;

    // Sector time: cornering arc + straight acceleration + braking phase (incorporates thermal power derating)
    const thermalPacePenalty = 1 + (thermalDeratingPct / 100) * 0.16;
    const avgStraightMs = Math.max(14, finalApexMs * 0.44 + sectorTrapMs * 0.56);
    const sectorTime =
      (cornerLenM / Math.max(10, finalApexMs) + straightLenM / avgStraightMs) * thermalPacePenalty;
    sectorTimesSec[sIdx] = Number(sectorTime.toFixed(2));
    totalLapTimeSec += sectorTime;

    // Sector energy expenditure (aero + rolling + climb + kinetic acceleration)
    const meanSectorMs = sectorLenM / sectorTime;
    const aeroEnergyJ =
      0.5 * airDensity * effectiveTrackCd * spec.model.frontalAreaM2 * meanSectorMs * meanSectorMs * sectorLenM;
    const rollEnergyJ =
      spec.rollingResistanceCoeff * (massKg * GRAVITY_MS2 + apexDfN * 0.5) * sectorLenM;
    const climbEnergyJ = Math.max(0, massKg * GRAVITY_MS2 * sector.elevationDeltaM);
    const brakeDeltaKineticJ =
      0.5 * massKg * Math.max(0, sectorTrapMs * sectorTrapMs - finalApexMs * finalApexMs);
    const totalBrakingZonesJ = brakeDeltaKineticJ * sector.brakingZones * 0.56;

    const sectorGrossKwh =
      (aeroEnergyJ + rollEnergyJ + climbEnergyJ + totalBrakingZonesJ) /
      (3_600_000 * INVERTER_DRIVE_EFF);
    const sectorRegenKwh =
      (totalBrakingZonesJ * circuit.regenCaptureFactor * REGEN_ELECTRICAL_EFF * mode.regenScale) /
      3_600_000;

    grossLapEnergyKwh += sectorGrossKwh;
    regenRecoveredKwh += sectorRegenKwh;

    // Generate crisp high-resolution distance-indexed telemetry trace samples for SVG plotting
    const netSectorKwh = Math.max(0.05, sectorGrossKwh - sectorRegenKwh);
    const sectorSocDrop = (netSectorKwh / usablePackKwh) * 100;

    for (let i = 0; i < samplesPerSector; i += 1) {
      const frac = i / samplesPerSector;
      const distKm = cumulativeDistanceKm + frac * sector.lengthKm;
      const distancePct = Number(((distKm / circuit.lengthKm) * 100).toFixed(1));

      // Realistic speed waveform: corner exit -> straight climb -> braking dip -> apex
      const wavePhase = frac * Math.PI * 2;
      const speedMix =
        frac < 0.55
          ? Math.sin((frac / 0.55) * (Math.PI / 2))
          : Math.max(0.06, Math.cos(((frac - 0.55) / 0.45) * (Math.PI / 2)));
      const speedKmh = Number(
        (apexSpeedKmh + (sectorTrapKmh - apexSpeedKmh) * speedMix).toFixed(1),
      );

      // High lateral G during corner phases (frac > 0.65 or < 0.15), low on straights
      const cornerWeight = Math.max(0.08, 1 - speedMix * 0.88);
      const lateralG = Number(
        Math.min(
          peakLateralG,
          sectorLateralG * cornerWeight * (0.9 + 0.1 * Math.abs(Math.sin(wavePhase))),
        ).toFixed(2),
      );

      // Braking regen spike right before corner entry (frac between 0.52 and 0.72)
      const isBrakingZone = frac >= 0.52 && frac <= 0.74;
      const regenKw = isBrakingZone
        ? Math.round(
            Math.min(
              spec.model.peakChargeKw * 0.92,
              (sectorRegenKwh * 3600) / Math.max(3, sectorTime * 0.22),
            ),
          )
        : 0;

      // Dynamic torque vectoring shifts subtly on corner exit vs straight
      const sampleFrontPct = isAwd
        ? Math.max(24, Math.min(52, frontTorquePct + (isBrakingZone ? -6 : cornerWeight > 0.5 ? 3 : -2)))
        : 0;

      const sampleSocPct = Number(
        Math.max(5, runningSocPct - sectorSocDrop * frac).toFixed(1),
      );
      const lapProgressFrac = distKm / circuit.lengthKm;
      const sampleTempC = Number(
        (
          batteryTempStartC +
          (batteryPeakTempC - batteryTempStartC) * Math.min(1, 0.35 + lapProgressFrac * 0.65)
        ).toFixed(1),
      );

      samples.push({
        distancePct,
        distanceKm: Number(distKm.toFixed(2)),
        speedKmh,
        lateralG,
        socPct: sampleSocPct,
        batteryTempC: sampleTempC,
        frontTorquePct: sampleFrontPct,
        regenKw,
        sector: sector.sector,
      });
    }

    cumulativeDistanceKm += sector.lengthKm;
    runningSocPct = Math.max(5, runningSocPct - sectorSocDrop);
  });

  // Final finish-line sample at 100% distance
  const last = samples[samples.length - 1];
  samples.push({
    distancePct: 100,
    distanceKm: circuit.lengthKm,
    speedKmh: last ? Number(Math.min(topSpeedKmh, last.speedKmh * 1.08).toFixed(1)) : Math.round(topSpeedKmh * 0.85),
    lateralG: 0.18,
    socPct: Number(runningSocPct.toFixed(1)),
    batteryTempC: batteryPeakTempC,
    frontTorquePct,
    regenKw: 0,
    sector: 3,
  });

  const lapTimeSec = Number(totalLapTimeSec.toFixed(2));
  const avgSpeedKmh = Number(((circuit.lengthKm / lapTimeSec) * 3600).toFixed(1));
  const avgLateralG = Number((weightedLatGSum / circuit.lengthKm).toFixed(2));

  const roundedGrossKwh = Number(grossLapEnergyKwh.toFixed(2));
  const roundedRegenKwh = Number(regenRecoveredKwh.toFixed(2));
  const netLapEnergyKwh = Number(Math.max(0.2, roundedGrossKwh - roundedRegenKwh).toFixed(2));
  const regenEfficiencyPct = Number(
    Math.min(48, (roundedRegenKwh / Math.max(0.1, roundedGrossKwh)) * 100).toFixed(1),
  );

  // Total SOC used across all selected attack laps
  const singleLapSocPct = (netLapEnergyKwh / usablePackKwh) * 100;
  const totalSocUsedPct = Number(
    Math.min(startingSocPct - 5, singleLapSocPct * attackLaps).toFixed(1),
  );
  const endSocPct = Number(Math.max(5, startingSocPct - totalSocUsedPct).toFixed(1));

  return {
    circuit,
    driveMode: input.driveMode,
    attackLaps,
    lapTimeSec,
    lapTimeFormatted: formatLapTime(lapTimeSec),
    sectorTimesSec,
    topSpeedKmh: Math.round(topSpeedKmh),
    avgSpeedKmh,
    peakLateralG: Number(peakLateralG.toFixed(2)),
    avgLateralG,
    peakDownforceKg,
    batteryTempStartC,
    batteryPeakTempC,
    thermalDeratingPct,
    sustainedPowerKw,
    frontTorquePct,
    rearTorquePct,
    grossLapEnergyKwh: roundedGrossKwh,
    regenRecoveredKwh: roundedRegenKwh,
    netLapEnergyKwh,
    regenEfficiencyPct,
    socUsedPct: totalSocUsedPct,
    endSocPct,
    samples,
  };
}
