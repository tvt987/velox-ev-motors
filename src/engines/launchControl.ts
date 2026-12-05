import { computeAirDensity, computeBatteryThermalFactor } from './evPhysics';
import type {
  AeroTelemetryResult,
  ComputedBuildSpec,
  DriveMode,
  LaunchControlInput,
  LaunchRunResult,
  LaunchTelemetrySample,
  SurfaceCondition,
} from '../types/velox';

const GRAVITY_MS2 = 9.80665;
const FOUR_HUNDRED_M = 400.0;
const QUARTER_MILE_M = 402.336;
const DRIVETRAIN_EFF = 0.925;
const INVERTER_DISCHARGE_EFF = 0.905;
const AUTO_WING_THRESHOLD_KMH = 120;

const SURFACE_GRIP_MU: Record<SurfaceCondition, number> = {
  slicks: 1.43,
  dry: 1.16,
  wet: 0.78,
};

const DRIVE_MODE_SCALING: Record<
  DriveMode,
  {
    powerMultiplier: number;
    torqueMultiplier: number;
    frontBias: number;
    overboostRatio: number;
  }
> = {
  eco: {
    powerMultiplier: 0.56,
    torqueMultiplier: 0.64,
    frontBias: 0.32,
    overboostRatio: 1.0,
  },
  sport: {
    powerMultiplier: 0.92,
    torqueMultiplier: 0.96,
    frontBias: 0.42,
    overboostRatio: 1.04,
  },
  track: {
    powerMultiplier: 1.0,
    torqueMultiplier: 1.0,
    frontBias: 0.44,
    overboostRatio: 1.306, // GT-9 980 Nm -> 1,280 Nm transient 800V SiC Launch Overboost
  },
};

/**
 * Computes real-time wind-tunnel aerodynamics, active rear wing auto-deployment (>120 km/h),
 * downforce (kg), aerodynamic drag power (kW), and estimated rolling range impact.
 */
export function computeAeroTelemetry(
  spec: ComputedBuildSpec,
  speedKmh: number,
  manualWingDeployed: boolean,
  ambientTempC = 26,
): AeroTelemetryResult {
  const clampedSpeed = Math.max(0, Math.min(spec.model.topSpeedKmh, speedKmh));
  const speedMs = clampedSpeed / 3.6;
  const airDensity = computeAirDensity(ambientTempC);

  const wingAutoDeployed = clampedSpeed > AUTO_WING_THRESHOLD_KMH;
  const wingActive = manualWingDeployed || wingAutoDeployed;

  // Dynamic active aero angle scales from 0 deg stowed -> 14-26 deg deployed
  const wingAngleDeg = !wingActive
    ? 0
    : clampedSpeed <= AUTO_WING_THRESHOLD_KMH
      ? 14
      : Number(
          Math.min(
            26,
            14 + ((clampedSpeed - AUTO_WING_THRESHOLD_KMH) / 140) * 12,
          ).toFixed(1),
        );

  // Active spoiler adds small drag delta (+0.018 at full track downforce angle)
  const wingCdPenalty = wingActive ? 0.008 + (wingAngleDeg / 26) * 0.012 : 0;
  const effectiveCd = Number((spec.effectiveCd + wingCdPenalty).toFixed(3));

  // Downforce coefficient Cl: clean underbody venturi diffuser + aero package kit + active rear wing
  const baseCl =
    (spec.model.id === 'gt9' ? 0.24 : spec.model.id === 'urbans' ? 0.16 : 0.14) +
    spec.aeroPackage.downforceClBonus;
  const wingCl = wingActive ? 0.22 + (wingAngleDeg / 26) * 0.28 : 0;
  const downforceN =
    0.5 * airDensity * (baseCl + wingCl) * spec.model.frontalAreaM2 * speedMs * speedMs;
  const downforceKg = Math.round(downforceN / GRAVITY_MS2);

  // Aerodynamic drag power (kW) & tire rolling resistance power (kW)
  const aeroDragN =
    0.5 * airDensity * effectiveCd * spec.model.frontalAreaM2 * speedMs * speedMs;
  const aeroDragPowerKw = Number(((aeroDragN * speedMs) / 1000).toFixed(2));

  const loadedMassKg = spec.effectiveWeightKg + 80;
  const rollingForceN =
    spec.rollingResistanceCoeff * (loadedMassKg * GRAVITY_MS2 + downforceN * 0.35);
  const rollingPowerKw = Number(((rollingForceN * speedMs) / 1000).toFixed(2));

  const auxKw = 1.25;
  const totalDrawKw =
    clampedSpeed <= 0
      ? auxKw
      : Number(((aeroDragPowerKw + rollingPowerKw) / DRIVETRAIN_EFF + auxKw).toFixed(2));

  const usableKwh =
    spec.model.batteryGrossKwh * 0.95 * computeBatteryThermalFactor(ambientTempC);

  const estimatedRangeKm =
    clampedSpeed < 10
      ? spec.wltpRangeKm
      : Math.max(85, Math.min(920, Math.round((usableKwh / totalDrawKw) * clampedSpeed)));

  const rangeImpactPct =
    clampedSpeed < 10
      ? 0
      : Number((((estimatedRangeKm - spec.wltpRangeKm) / spec.wltpRangeKm) * 100).toFixed(1));

  return {
    speedKmh: Math.round(clampedSpeed),
    effectiveCd,
    downforceKg,
    aeroDragPowerKw,
    rollingPowerKw,
    totalDrawKw,
    estimatedRangeKm,
    rangeImpactPct,
    wingAutoDeployed,
    wingAngleDeg,
  };
}

/**
 * Deterministic 800V EV Launch Control Physics Engine.
 * Integrates longitudinal Newtonian dynamics (dt = 0.02s) with dual-motor torque vectoring,
 * tire surface grip mu (Dry Asphalt / Wet / Track Slicks), aerodynamic downforce grip gain,
 * and power-limited inverter taper.
 */
export function simulateLaunchControlRun(
  spec: ComputedBuildSpec,
  input: LaunchControlInput,
): LaunchRunResult {
  const modeCfg = DRIVE_MODE_SCALING[input.driveMode];
  const baseMu = SURFACE_GRIP_MU[input.surface];
  const socPct = Math.max(15, Math.min(100, input.batterySocPct ?? 92));

  // Low SOC slightly derates peak 800V discharge power below 30%
  const socDerate = socPct >= 30 ? 1.0 : 0.82 + ((socPct - 15) / 15) * 0.18;

  const isAwd = spec.model.id !== 'urbans';
  const massKg = spec.effectiveWeightKg + 75;
  const tireRadiusM = spec.model.id === 'crossx' ? 0.41 : 0.37;
  const gearRatio = spec.model.id === 'gt9' ? 9.85 : spec.model.id === 'crossx' ? 9.6 : 9.1;

  // Rim & forged wheel style track compound grip bonus
  const rimGripBonus =
    (spec.rim.size === 21 ? 1.045 : spec.rim.size === 20 ? 1.02 : 0.985) *
    spec.wheelStyle.gripMultiplier;

  // Dual-motor 800V SiC Launch Overboost (GT-9 reaches 1,280 Nm & 850 kW peak transient in Track mode)
  const overboostPowerRatio =
    input.driveMode === 'track'
      ? spec.model.id === 'gt9'
        ? 1.52
        : spec.model.id === 'crossx'
          ? 1.24
          : 1.15
      : modeCfg.overboostRatio;

  const peakTorqueNm = Math.round(
    spec.model.torqueNm * modeCfg.torqueMultiplier * modeCfg.overboostRatio * socDerate,
  );
  const peakPowerKw = Math.round(
    spec.model.powerKw * modeCfg.powerMultiplier * overboostPowerRatio * socDerate,
  );

  // RWD traction limit is lower than e-AWD torque vectoring on launch
  const awdTractionFactor = isAwd ? 1.0 : 0.72;
  const effectiveMu = baseMu * rimGripBonus * awdTractionFactor;

  const airDensity = computeAirDensity(24);
  const topSpeedMs = spec.model.topSpeedKmh / 3.6;

  const dt = 0.02;
  const maxTimeSec = 13.0;
  let t = 0;
  let v = 0;
  let dist = 0;

  let zeroTo100Sec = 0;
  let zeroTo200Sec = 0;
  let zeroTo400mSec = 0;
  let trap400mKmh = 0;
  let quarterMileSec = 0;
  let quarterMileTrapKmh = 0;
  let peakAccelerationG = 0;
  let peakBatteryDischargeKw = 0;
  let maxDownforceKg = 0;

  const samples: LaunchTelemetrySample[] = [];
  const sampleIntervalSteps = 5; // 0.10s sampling for crisp SVG curve & live playback

  const totalSteps = Math.round(maxTimeSec / dt);

  for (let step = 0; step <= totalSteps; step += 1) {
    const speedKmh = v * 3.6;
    const wingActive = speedKmh > AUTO_WING_THRESHOLD_KMH || input.driveMode === 'track';
    const cl = (spec.model.id === 'gt9' ? 0.24 : 0.16) + (wingActive ? 0.42 : 0);
    const cd = spec.effectiveCd + (wingActive ? 0.015 : 0);

    const downforceN = 0.5 * airDensity * cl * spec.model.frontalAreaM2 * v * v;
    const downforceKg = Math.round(downforceN / GRAVITY_MS2);
    if (downforceKg > maxDownforceKg) maxDownforceKg = downforceKg;

    // Smooth SiC launch ramp during first 0.14s (realistic inverter torque ramp)
    const launchRamp = Math.min(1, t / 0.14);

    // Torque-limited wheel force vs power-limited wheel force
    const fTorqueLimit =
      ((peakTorqueNm * launchRamp * gearRatio * DRIVETRAIN_EFF) / tireRadiusM);
    const fPowerLimit =
      v > 2 ? (peakPowerKw * 1000 * DRIVETRAIN_EFF) / v : fTorqueLimit;
    const fMotorRequested = Math.min(fTorqueLimit, fPowerLimit);

    // Tire traction envelope increases dynamically with aerodynamic downforce
    const normalForceN = massKg * GRAVITY_MS2 + downforceN;
    const fTractionMax = effectiveMu * normalForceN;
    const fDrive = Math.min(fMotorRequested, fTractionMax);

    // Compute realistic wheel slip percentage when near traction ceiling
    const slipRatio = fMotorRequested > fTractionMax ? (fMotorRequested - fTractionMax) / fTractionMax : 0;
    const wheelSlipPct = Number(
      Math.min(14.5, Math.max(0.4, slipRatio * 18 + (v < 12 ? 1.8 * launchRamp : 0.6))).toFixed(1),
    );

    const fAero = 0.5 * airDensity * cd * spec.model.frontalAreaM2 * v * v;
    const fRoll = spec.rollingResistanceCoeff * normalForceN;

    let netForce = fDrive - fAero - fRoll;
    if (v >= topSpeedMs && netForce > 0) {
      netForce = 0;
    }

    const accelMs2 = Math.max(0, netForce / massKg);
    const accelG = Number((accelMs2 / GRAVITY_MS2).toFixed(2));
    if (accelG > peakAccelerationG) peakAccelerationG = accelG;

    // Effective motor torque & power delivered
    const deliveredTorqueNm = Math.round((fDrive * tireRadiusM) / (gearRatio * DRIVETRAIN_EFF));
    const frontShare = isAwd
      ? Math.max(0.28, Math.min(0.48, modeCfg.frontBias - accelG * 0.04))
      : 0;
    const frontTorqueNm = Math.round(deliveredTorqueNm * frontShare);
    const rearTorqueNm = Math.max(0, deliveredTorqueNm - frontTorqueNm);

    const wheelPowerKw = (fDrive * v) / 1000;
    const deliveredPowerKw = Number(
      Math.min(peakPowerKw, wheelPowerKw / DRIVETRAIN_EFF).toFixed(1),
    );
    const batteryDischargeKw = Number(
      Math.min(peakPowerKw * 1.12, deliveredPowerKw / INVERTER_DISCHARGE_EFF + 2.4).toFixed(1),
    );
    if (batteryDischargeKw > peakBatteryDischargeKw) {
      peakBatteryDischargeKw = batteryDischargeKw;
    }

    if (step % sampleIntervalSteps === 0) {
      samples.push({
        timeSec: Number(t.toFixed(2)),
        speedKmh: Number(speedKmh.toFixed(1)),
        accelerationG: accelG,
        torqueNm: deliveredTorqueNm,
        frontTorqueNm,
        rearTorqueNm,
        powerKw: deliveredPowerKw,
        batteryDischargeKw,
        distanceM: Number(dist.toFixed(1)),
        wheelSlipPct,
        downforceKg,
      });
    }

    // Advance kinematics & detect exact milestone crossings with linear interpolation
    const prevV = v;
    const prevDist = dist;
    v = Math.min(topSpeedMs, v + accelMs2 * dt);
    dist += ((prevV + v) * 0.5) * dt;
    const nextT = t + dt;

    const prevKmh = prevV * 3.6;
    const nextKmh = v * 3.6;

    if (zeroTo100Sec === 0 && nextKmh >= 100) {
      const frac = (100 - prevKmh) / Math.max(0.0001, nextKmh - prevKmh);
      zeroTo100Sec = Number((t + frac * dt).toFixed(2));
    }

    if (zeroTo200Sec === 0 && nextKmh >= 200) {
      const frac = (200 - prevKmh) / Math.max(0.0001, nextKmh - prevKmh);
      zeroTo200Sec = Number((t + frac * dt).toFixed(2));
    }

    if (zeroTo400mSec === 0 && dist >= FOUR_HUNDRED_M) {
      const frac = (FOUR_HUNDRED_M - prevDist) / Math.max(0.0001, dist - prevDist);
      zeroTo400mSec = Number((t + frac * dt).toFixed(2));
      trap400mKmh = Number((prevKmh + frac * (nextKmh - prevKmh)).toFixed(1));
    }

    if (quarterMileSec === 0 && dist >= QUARTER_MILE_M) {
      const frac = (QUARTER_MILE_M - prevDist) / Math.max(0.0001, dist - prevDist);
      quarterMileSec = Number((t + frac * dt).toFixed(2));
      quarterMileTrapKmh = Number((prevKmh + frac * (nextKmh - prevKmh)).toFixed(1));
    }

    t = nextT;
    if (quarterMileSec > 0 && zeroTo200Sec > 0 && t >= Math.max(quarterMileSec, zeroTo200Sec) + 0.8) {
      break;
    }
  }

  return {
    driveMode: input.driveMode,
    surface: input.surface,
    zeroTo100Sec: zeroTo100Sec || Number(maxTimeSec.toFixed(2)),
    zeroTo200Sec: zeroTo200Sec || Number(maxTimeSec.toFixed(2)),
    zeroTo400mSec: zeroTo400mSec || Number(maxTimeSec.toFixed(2)),
    trap400mKmh: trap400mKmh || Number((v * 3.6).toFixed(1)),
    quarterMileSec: quarterMileSec || Number(maxTimeSec.toFixed(2)),
    quarterMileTrapKmh: quarterMileTrapKmh || Number((v * 3.6).toFixed(1)),
    peakAccelerationG: Number(peakAccelerationG.toFixed(2)),
    peakTorqueNm,
    peakPowerKw,
    peakBatteryDischargeKw: Number(peakBatteryDischargeKw.toFixed(1)),
    maxDownforceKg,
    samples,
  };
}
