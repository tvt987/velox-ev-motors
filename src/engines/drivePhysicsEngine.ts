import type {
  ComputedBuildSpec,
  DriveControlsInput,
  DriveGhostRivalId,
  DriveGhostRivalSpec,
  DriveMode,
  DrivePhysicsState,
} from '../types/velox';

const GRAVITY_MS2 = 9.80665;
const AIR_DENSITY_KG_M3 = 1.225;
const DRIVETRAIN_EFF = 0.93;
const WHEEL_RADIUS_M = 0.355;

export const LANE_HALF_WIDTH_M = 3.25;
export const DRAG_RACE_DISTANCE_M = 400;
export const RACE_COUNTDOWN_SECONDS = 3.0;
export const AIR_BRAKE_ANGLE_DEG = 28;
export const AUTO_WING_DEPLOY_KMH = 120;

export const DRIVE_GHOST_RIVALS: Record<DriveGhostRivalId, DriveGhostRivalSpec> = {
  'taycan-turbo-gt': {
    id: 'taycan-turbo-gt',
    name: 'Porsche Taycan Turbo GT',
    shortName: 'Taycan Turbo GT',
    powerKw: 760,
    horsepower: 1019,
    torqueNm: 1340,
    curbWeightKg: 2290,
    zeroTo100Sec: 2.2,
    quarterMileSec: 9.4,
    topSpeedKmh: 305,
    dragCd: 0.22,
    accentHex: '#22d3ee',
  },
  'rimac-nevera': {
    id: 'rimac-nevera',
    name: 'Rimac Nevera',
    shortName: 'Rimac Nevera',
    powerKw: 1408,
    horsepower: 1914,
    torqueNm: 2360,
    curbWeightKg: 2300,
    zeroTo100Sec: 1.85,
    quarterMileSec: 8.58,
    topSpeedKmh: 320,
    dragCd: 0.3,
    accentHex: '#38bdf8',
  },
  'model-s-plaid': {
    id: 'model-s-plaid',
    name: 'Tesla Model S Plaid',
    shortName: 'Model S Plaid',
    powerKw: 760,
    horsepower: 1020,
    torqueNm: 1420,
    curbWeightKg: 2162,
    zeroTo100Sec: 2.1,
    quarterMileSec: 9.25,
    topSpeedKmh: 310,
    dragCd: 0.208,
    accentHex: '#06b6d4',
  },
};

export const DRIVE_GHOST_RIVAL_LIST: DriveGhostRivalSpec[] = [
  DRIVE_GHOST_RIVALS['taycan-turbo-gt'],
  DRIVE_GHOST_RIVALS['rimac-nevera'],
  DRIVE_GHOST_RIVALS['model-s-plaid'],
];

const MODE_PROFILE: Record<
  DriveMode,
  {
    powerMult: number;
    torqueMult: number;
    topSpeedFactor: number;
    regenStrength: number;
    gripBonus: number;
  }
> = {
  eco: {
    powerMult: 0.52,
    torqueMult: 0.58,
    topSpeedFactor: 0.68,
    regenStrength: 1.25,
    gripBonus: 0.94,
  },
  sport: {
    powerMult: 0.94,
    torqueMult: 0.98,
    topSpeedFactor: 0.96,
    regenStrength: 1.0,
    gripBonus: 1.02,
  },
  track: {
    powerMult: 1.62, // 800V SiC Ludicrous Track Overboost (GT-9 ~907 kW peak)
    torqueMult: 1.44,
    topSpeedFactor: 1.095, // GT-9: 285 * 1.095 ≈ 312 km/h (320 km/h w/ Boost)
    regenStrength: 1.15,
    gripBonus: 1.08,
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createInitialDriveState(
  rivalId: DriveGhostRivalId = 'taycan-turbo-gt',
): DrivePhysicsState {
  return {
    speedMs: 0,
    speedKmh: 0,
    distanceM: 0,
    lateralOffsetM: 0,
    lateralVelocityMs: 0,
    steerAngleRad: 0,
    chassisPitchRad: 0,
    chassisRollRad: 0,
    longitudinalG: 0,
    lateralG: 0,
    powerKw: 0,
    brakeHeat: 0,
    brakeTempC: 65,
    brakeLightsOn: false,
    airBrakeActive: false,
    wingAngleDeg: 0,
    boostCharge: 1.0,
    boostActive: false,
    zeroTo100Sec: null,
    sprintTimerSec: 0,
    sprintRunning: false,
    racePhase: 'free',
    countdownSec: 0,
    raceRivalId: rivalId,
    raceDistanceTargetM: DRAG_RACE_DISTANCE_M,
    racePlayerDistanceM: 0,
    raceGhostDistanceM: 0,
    raceGhostSpeedKmh: 0,
    raceDeltaM: 0,
    raceElapsedSec: 0,
    racePlayerFinishSec: null,
    raceGhostFinishSec: null,
    raceWinner: null,
  };
}

/**
 * Transitions the simulation cleanly to the 0-400m Drag Race start grid alongside the chosen Hologram Ghost Rival.
 */
export function startGhostDragRace(
  prev: DrivePhysicsState,
  rivalId: DriveGhostRivalId = prev.raceRivalId,
  countdownSec = RACE_COUNTDOWN_SECONDS,
): DrivePhysicsState {
  return {
    ...createInitialDriveState(rivalId),
    boostCharge: 1.0,
    racePhase: countdownSec > 0 ? 'countdown' : 'racing',
    countdownSec: Math.max(0, countdownSec),
    raceRivalId: rivalId,
    raceDistanceTargetM: DRAG_RACE_DISTANCE_M,
  };
}

/**
 * Returns to Free Drive mode cleanly while preserving current rival selection.
 */
export function resetToFreeDrive(rivalId: DriveGhostRivalId = 'taycan-turbo-gt'): DrivePhysicsState {
  return createInitialDriveState(rivalId);
}

/**
 * Computes effective top speed (km/h) for a configured Velox build and drive mode.
 */
export function getEffectiveTopSpeedKmh(
  spec: ComputedBuildSpec,
  driveMode: DriveMode,
  boostActive: boolean,
): number {
  const mode = MODE_PROFILE[driveMode];
  const baseCap = spec.model.topSpeedKmh * mode.topSpeedFactor;
  const boostBonus = boostActive ? 14 : 0;
  // Low-drag GT Standard has slight top-end edge, Forged Carbon adds massive downforce stability
  const aeroBonus = spec.aeroPackage.id === 'forged-carbon' ? -2 : 2;
  return Math.min(320, Math.round(baseCap + boostBonus + aeroBonus));
}

/**
 * Computes the Ghost Rival's instantaneous acceleration (m/s^2) using realistic 800V EV torque/power curves
 * calibrated to each competitor's real-world 0-100 km/h and 400m drag trap performance.
 */
export function computeGhostRivalAccelerationMs2(
  rival: DriveGhostRivalSpec,
  ghostSpeedMs: number,
): number {
  const topSpeedMs = rival.topSpeedKmh / 3.6;
  if (ghostSpeedMs >= topSpeedMs) return 0;

  // Launch traction calibrated from real 0-100 time (accounts for launch control torque ramp)
  const targetLaunchG = (27.78 / (rival.zeroTo100Sec * GRAVITY_MS2)) * 1.16;
  const tractionForceN = rival.curbWeightKg * GRAVITY_MS2 * targetLaunchG;

  // Gear-reduced torque force & constant-power hyperbola (calibrated to real-world 8.5s Nevera / 9.4s Taycan 400m)
  const gearRatio = 9.0;
  const torqueForceN = (rival.torqueNm * gearRatio * DRIVETRAIN_EFF) / WHEEL_RADIUS_M;
  const powerForceN =
    (rival.powerKw * 1160 * DRIVETRAIN_EFF) / Math.max(ghostSpeedMs, 16.0);

  const driveForceN = Math.min(tractionForceN, Math.min(torqueForceN, powerForceN));
  const aeroDragN = 0.5 * AIR_DENSITY_KG_M3 * rival.dragCd * 2.28 * ghostSpeedMs * ghostSpeedMs;
  const rollN = 0.008 * rival.curbWeightKg * GRAVITY_MS2;

  // Soft electronic top-speed governor ramp in final 12 km/h
  const speedMargin = (topSpeedMs - ghostSpeedMs) / 3.5;
  const govFactor = clamp(speedMargin, 0, 1);

  const netForceN = Math.max(0, (driveForceN - aeroDragN - rollN) * govFactor);
  return netForceN / rival.curbWeightKg;
}

/**
 * Pure deterministic 60fps vehicle dynamics & Ghost Rival drag race step function.
 * Zero browser dependencies — safe for Vitest, Node, and WebGL requestAnimationFrame loops.
 */
export function stepDrivePhysics(
  state: DrivePhysicsState,
  controls: DriveControlsInput,
  spec: ComputedBuildSpec,
  driveMode: DriveMode,
  dtRawSec: number,
): DrivePhysicsState {
  const dt = clamp(dtRawSec, 0.001, 0.05);
  const mode = MODE_PROFILE[driveMode];
  const rival = DRIVE_GHOST_RIVALS[state.raceRivalId];

  const throttleIn = clamp(controls.throttle, 0, 1);
  const brakeIn = clamp(controls.brake, 0, 1);
  const steerIn = clamp(controls.steer, -1, 1);
  const handbrake = Boolean(controls.handbrake);

  let racePhase = state.racePhase;
  let countdownSec = state.countdownSec;
  let raceElapsedSec = state.raceElapsedSec;
  let racePlayerDistanceM = state.racePlayerDistanceM;
  let raceGhostDistanceM = state.raceGhostDistanceM;
  let raceGhostSpeedMs = state.raceGhostSpeedKmh / 3.6;
  let racePlayerFinishSec = state.racePlayerFinishSec;
  let raceGhostFinishSec = state.raceGhostFinishSec;
  let raceWinner = state.raceWinner;

  // 1) Handle Race Countdown Hold at Start Line
  if (racePhase === 'countdown') {
    countdownSec = Math.max(0, countdownSec - dt);
    const holdingBrakeLights = brakeIn > 0.1 || handbrake || throttleIn > 0.1;
    const prepPitch = throttleIn > 0.1 ? -0.012 : 0; // Launch-control preload squat
    const nextPitch = state.chassisPitchRad + (prepPitch - state.chassisPitchRad) * (1 - Math.exp(-10 * dt));

    if (countdownSec <= 0) {
      racePhase = 'racing';
      countdownSec = 0;
    }

    return {
      ...state,
      speedMs: 0,
      speedKmh: 0,
      lateralVelocityMs: 0,
      chassisPitchRad: nextPitch,
      chassisRollRad: state.chassisRollRad * Math.exp(-10 * dt),
      longitudinalG: 0,
      lateralG: 0,
      powerKw: 0,
      brakeLightsOn: holdingBrakeLights,
      airBrakeActive: false,
      wingAngleDeg: driveMode === 'track' ? 14 : 6,
      racePhase,
      countdownSec,
      raceElapsedSec: 0,
      racePlayerDistanceM: 0,
      raceGhostDistanceM: 0,
      raceGhostSpeedKmh: 0,
      raceDeltaM: 0,
      racePlayerFinishSec: null,
      raceGhostFinishSec: null,
      raceWinner: null,
    };
  }

  // 2) Boost Charge & Active 800V SiC Overboost
  let boostCharge = state.boostCharge;
  const wantsBoost = Boolean(controls.boost) && throttleIn > 0.15 && brakeIn < 0.15 && !handbrake;
  const boostActive = wantsBoost && boostCharge > 0.04;
  if (boostActive) {
    boostCharge = Math.max(0, boostCharge - 0.24 * dt);
  } else {
    const regenBoostRate = brakeIn > 0.1 ? 0.22 : 0.085;
    boostCharge = Math.min(1.0, boostCharge + regenBoostRate * dt);
  }

  const speedMs = state.speedMs;
  const speedKmh = speedMs * 3.6;
  const massKg = spec.effectiveWeightKg + 75; // driver mass
  const isAwd = spec.model.id !== 'urbans';

  // 3) Active Aerodynamics & Automatic Air-Brake Deployment (+28 deg)
  const brakeEffort = Math.max(brakeIn, handbrake ? 0.92 : 0);
  const airBrakeActive =
    (brakeIn > 0.3 && speedKmh > 90) || (handbrake && speedKmh > 60);

  const autoWing = speedKmh > AUTO_WING_DEPLOY_KMH;
  const targetWingDeg = airBrakeActive
    ? AIR_BRAKE_ANGLE_DEG
    : autoWing
      ? 14 + clamp((speedKmh - AUTO_WING_DEPLOY_KMH) / 180, 0, 1) * 8
      : driveMode === 'track' && speedKmh > 50
        ? 12
        : 0;
  const wingAlpha = 1 - Math.exp(-12 * dt);
  const wingAngleDeg = state.wingAngleDeg + (targetWingDeg - state.wingAngleDeg) * wingAlpha;

  const baseCl =
    (spec.model.id === 'gt9' ? 0.28 : spec.model.id === 'urbans' ? 0.18 : 0.15) +
    spec.aeroPackage.downforceClBonus;
  const wingCl = (wingAngleDeg / AIR_BRAKE_ANGLE_DEG) * 0.48;
  const downforceN =
    0.5 * AIR_DENSITY_KG_M3 * (baseCl + wingCl) * spec.model.frontalAreaM2 * speedMs * speedMs;

  const airBrakeCdBonus = airBrakeActive ? 0.28 : (wingAngleDeg / AIR_BRAKE_ANGLE_DEG) * 0.024;
  const effectiveCd = spec.effectiveCd + airBrakeCdBonus;
  const aeroDragN =
    0.5 * AIR_DENSITY_KG_M3 * effectiveCd * spec.model.frontalAreaM2 * speedMs * speedMs;
  const rollingN =
    speedMs > 0.05
      ? spec.rollingResistanceCoeff * (massKg * GRAVITY_MS2 + downforceN * 0.35)
      : 0;

  // 4) Longitudinal Propulsion, Regen & Carbon-Ceramic Braking Forces
  const topSpeedKmh = getEffectiveTopSpeedKmh(spec, driveMode, boostActive);
  const topSpeedMs = topSpeedKmh / 3.6;

  const boostPowerMult = boostActive ? 1.18 : 1.0;
  const boostTorqueMult = boostActive ? 1.14 : 1.0;

  // Scale slightly by rim/aero sprint bonus from catalog spec
  const sprintFactor = clamp(spec.model.zeroToHundredSec / Math.max(1.8, spec.zeroToHundredSec), 0.95, 1.12);

  const peakPowerKw = spec.model.powerKw * mode.powerMult * boostPowerMult * sprintFactor;
  const peakTorqueNm = spec.model.torqueNm * mode.torqueMult * boostTorqueMult * sprintFactor;

  const baseMu = (isAwd ? 1.36 : 0.98) * spec.wheelStyle.gripMultiplier * mode.gripBonus;
  const tractionLimitN = baseMu * (massKg * GRAVITY_MS2 + downforceN);

  const gearRatio = spec.model.id === 'gt9' ? 8.8 : spec.model.id === 'crossx' ? 9.2 : 8.5;
  const motorTorqueForceN = (peakTorqueNm * gearRatio * DRIVETRAIN_EFF) / WHEEL_RADIUS_M;
  const motorPowerForceN =
    (peakPowerKw * 1000 * DRIVETRAIN_EFF) / Math.max(speedMs, 14.2);

  const maxDriveForceN = Math.min(tractionLimitN, Math.min(motorTorqueForceN, motorPowerForceN));
  const topSpeedGov = clamp((topSpeedMs - speedMs) / 3.8, 0, 1);
  const driveForceN = brakeEffort > 0.1 ? 0 : throttleIn * maxDriveForceN * topSpeedGov;

  // Regenerative lift-off coasting + hydraulic carbon-ceramic braking
  const coastRegenN =
    throttleIn < 0.05 && brakeEffort < 0.05 && speedMs > 0.5
      ? Math.min(massKg * 1.45 * mode.regenStrength, (110_000 * mode.regenStrength) / Math.max(speedMs, 8))
      : 0;

  const maxBrakeG = (1.38 + (spec.aeroPackage.id === 'forged-carbon' ? 0.06 : 0)) * spec.wheelStyle.gripMultiplier;
  const hydraulicBrakeN =
    speedMs > 0.05 ? brakeEffort * (massKg * GRAVITY_MS2 * maxBrakeG + downforceN * 0.65) : 0;

  const netForceN = driveForceN - aeroDragN - rollingN - coastRegenN - hydraulicBrakeN;
  const rawAccelMs2 = netForceN / massKg;

  let nextSpeedMs = speedMs + rawAccelMs2 * dt;
  if (nextSpeedMs < 0) nextSpeedMs = 0;
  if (nextSpeedMs > topSpeedMs + 0.5) nextSpeedMs = topSpeedMs + 0.5;

  const actualAccelMs2 = (nextSpeedMs - speedMs) / dt;
  const longitudinalG = clamp(actualAccelMs2 / GRAVITY_MS2, -2.1, 2.0);
  const nextSpeedKmh = nextSpeedMs * 3.6;

  // Electrical power readout (+kW discharge, -kW regen recovery)
  let powerKw = 0;
  if (driveForceN > 10 && nextSpeedMs > 0.1) {
    powerKw = Math.min(peakPowerKw * 1.06, (driveForceN * Math.max(nextSpeedMs, 6)) / (1000 * DRIVETRAIN_EFF));
  } else if ((brakeEffort > 0.05 || coastRegenN > 0) && nextSpeedMs > 1.0) {
    const regenForce = Math.min(hydraulicBrakeN * 0.45 + coastRegenN, massKg * 4.2);
    powerKw = -Math.min(285, (regenForce * nextSpeedMs) / 1000);
  }

  // 5) Carbon-Ceramic Brake Rotor Heat Buildup & Convective Airflow Cooling
  const heatGain =
    brakeEffort > 0.12 && speedKmh > 25
      ? brakeEffort * Math.pow(speedKmh / 120, 1.55) * 0.88 * dt
      : 0;
  const convectiveCooling = (0.085 + 0.26 * (speedKmh / 220)) * state.brakeHeat * dt;
  const brakeHeat = clamp(state.brakeHeat + heatGain - convectiveCooling, 0, 1);
  const brakeTempC = Math.round(65 + brakeHeat * 785);
  const brakeLightsOn = brakeEffort > 0.1 || (coastRegenN > 0 && longitudinalG < -0.22);

  // 6) Lateral Steering, Lane Clamping, Front Wheel Turn Angle, Suspension Pitch & Roll
  const speedRatio = clamp(nextSpeedKmh / 280, 0, 1);
  const maxSteerRad = 0.35 / (1 + speedRatio * 1.65);
  // steerIn = -1 (left/+Z) -> +Y rotation (+steerAngleRad); steerIn = +1 (right/-Z) -> -Y rotation
  const targetSteerAngleRad = -steerIn * maxSteerRad;
  const steerAlpha = 1 - Math.exp(-14 * dt);
  const steerAngleRad =
    state.steerAngleRad + (targetSteerAngleRad - state.steerAngleRad) * steerAlpha;

  // Lateral speed scales smoothly with forward velocity (can't teleport sideways while stationary)
  const forwardMobility = clamp(nextSpeedKmh / 35, 0, 1);
  const aeroCornerBoost = 1 + spec.aeroPackage.downforceClBonus * 0.45;
  const maxLatSpeedMs = (6.8 + speedRatio * 3.8) * aeroCornerBoost * forwardMobility;
  const targetLatVelMs = -steerIn * maxLatSpeedMs;
  const latAlpha = 1 - Math.exp(-9.5 * dt);
  let nextLatVelMs =
    state.lateralVelocityMs + (targetLatVelMs - state.lateralVelocityMs) * latAlpha;

  let nextLateralOffsetM = state.lateralOffsetM + nextLatVelMs * dt;
  if (nextLateralOffsetM > LANE_HALF_WIDTH_M) {
    nextLateralOffsetM = LANE_HALF_WIDTH_M;
    nextLatVelMs = Math.min(0, nextLatVelMs * -0.15);
  } else if (nextLateralOffsetM < -LANE_HALF_WIDTH_M) {
    nextLateralOffsetM = -LANE_HALF_WIDTH_M;
    nextLatVelMs = Math.max(0, nextLatVelMs * -0.15);
  }

  const latAccelMs2 = (nextLatVelMs - state.lateralVelocityMs) / dt;
  // Combine instantaneous lateral accel + steady-state yaw rate cornering load
  const steadyLatG =
    forwardMobility * (-steerIn) * (0.45 + speedRatio * 0.92) * spec.wheelStyle.gripMultiplier;
  const lateralG = clamp(steadyLatG + (latAccelMs2 / GRAVITY_MS2) * 0.25, -1.6, 1.6);

  // Suspension Pitch (around +Z; nose is -X -> accel lifts nose = negative rotZ; braking dives nose = positive rotZ)
  const targetPitchRad = clamp(-longitudinalG * 0.036, -0.052, 0.058);
  // Suspension Roll (around +X; turning left (+Z) leans top outward to right (-Z) = negative rotX)
  const targetRollRad = clamp(-lateralG * 0.044, -0.068, 0.068);
  const suspAlpha = 1 - Math.exp(-10.5 * dt);
  const chassisPitchRad = state.chassisPitchRad + (targetPitchRad - state.chassisPitchRad) * suspAlpha;
  const chassisRollRad = state.chassisRollRad + (targetRollRad - state.chassisRollRad) * suspAlpha;

  // 7) Distance & Live 0-100 km/h Sprint Timer
  const stepDistM = 0.5 * (speedMs + nextSpeedMs) * dt;
  const distanceM = state.distanceM + stepDistM;

  let sprintRunning = state.sprintRunning;
  let sprintTimerSec = state.sprintTimerSec;
  let zeroTo100Sec = state.zeroTo100Sec;

  if (nextSpeedKmh < 1.5 && throttleIn < 0.05) {
    sprintRunning = false;
    sprintTimerSec = 0;
  } else if (!sprintRunning && speedKmh < 4 && throttleIn > 0.2) {
    sprintRunning = true;
    sprintTimerSec = dt;
    zeroTo100Sec = null;
  } else if (sprintRunning) {
    sprintTimerSec += dt;
    if (zeroTo100Sec === null && nextSpeedKmh >= 100) {
      // Linear sub-frame interpolation for millisecond accuracy
      const prevKmh = speedKmh;
      const frac = nextSpeedKmh > prevKmh ? (100 - prevKmh) / (nextSpeedKmh - prevKmh) : 1;
      zeroTo100Sec = Number((sprintTimerSec - dt + frac * dt).toFixed(2));
    }
  }

  // 8) 0-400m Hologram Ghost Rival Race Tracking
  if (racePhase === 'racing') {
    raceElapsedSec += dt;
    const prevPlayerDist = racePlayerDistanceM;
    racePlayerDistanceM += stepDistM;

    const ghostAccel = computeGhostRivalAccelerationMs2(rival, raceGhostSpeedMs);
    const nextGhostSpeedMs = Math.min(rival.topSpeedKmh / 3.6, raceGhostSpeedMs + ghostAccel * dt);
    const prevGhostDist = raceGhostDistanceM;
    raceGhostDistanceM += 0.5 * (raceGhostSpeedMs + nextGhostSpeedMs) * dt;
    raceGhostSpeedMs = nextGhostSpeedMs;

    if (racePlayerFinishSec === null && racePlayerDistanceM >= state.raceDistanceTargetM) {
      const frac =
        racePlayerDistanceM > prevPlayerDist
          ? (state.raceDistanceTargetM - prevPlayerDist) / (racePlayerDistanceM - prevPlayerDist)
          : 1;
      racePlayerFinishSec = Number((raceElapsedSec - dt + frac * dt).toFixed(2));
    }

    if (raceGhostFinishSec === null && raceGhostDistanceM >= state.raceDistanceTargetM) {
      const frac =
        raceGhostDistanceM > prevGhostDist
          ? (state.raceDistanceTargetM - prevGhostDist) / (raceGhostDistanceM - prevGhostDist)
          : 1;
      raceGhostFinishSec = Number((raceElapsedSec - dt + frac * dt).toFixed(2));
    }

    if (racePlayerFinishSec !== null && raceGhostFinishSec !== null) {
      racePhase = 'finished';
      if (Math.abs(racePlayerFinishSec - raceGhostFinishSec) < 0.02) {
        raceWinner = 'tie';
      } else {
        raceWinner = racePlayerFinishSec < raceGhostFinishSec ? 'player' : 'ghost';
      }
    } else if (racePlayerFinishSec !== null && raceElapsedSec - racePlayerFinishSec > 3.5) {
      racePhase = 'finished';
      raceWinner = 'player';
    } else if (raceGhostFinishSec !== null && raceElapsedSec - raceGhostFinishSec > 4.5) {
      racePhase = 'finished';
      raceWinner = 'ghost';
    }
  } else if (racePhase === 'finished') {
    // Let Ghost gently decelerate after finish line so it doesn't vanish abruptly
    raceGhostSpeedMs = Math.max(0, raceGhostSpeedMs - 9.5 * dt);
    raceGhostDistanceM += raceGhostSpeedMs * dt;
    racePlayerDistanceM += stepDistM;
  }

  const raceDeltaM = Number((racePlayerDistanceM - raceGhostDistanceM).toFixed(1));

  return {
    speedMs: nextSpeedMs,
    speedKmh: Number(nextSpeedKmh.toFixed(1)),
    distanceM,
    lateralOffsetM: nextLateralOffsetM,
    lateralVelocityMs: nextLatVelMs,
    steerAngleRad,
    chassisPitchRad,
    chassisRollRad,
    longitudinalG: Number(longitudinalG.toFixed(2)),
    lateralG: Number(lateralG.toFixed(2)),
    powerKw: Math.round(powerKw),
    brakeHeat,
    brakeTempC,
    brakeLightsOn,
    airBrakeActive,
    wingAngleDeg: Number(wingAngleDeg.toFixed(1)),
    boostCharge,
    boostActive,
    zeroTo100Sec,
    sprintTimerSec: Number(sprintTimerSec.toFixed(2)),
    sprintRunning,
    racePhase,
    countdownSec: Number(countdownSec.toFixed(2)),
    raceRivalId: state.raceRivalId,
    raceDistanceTargetM: state.raceDistanceTargetM,
    racePlayerDistanceM,
    raceGhostDistanceM,
    raceGhostSpeedKmh: Number((raceGhostSpeedMs * 3.6).toFixed(1)),
    raceDeltaM,
    raceElapsedSec: Number(raceElapsedSec.toFixed(2)),
    racePlayerFinishSec,
    raceGhostFinishSec,
    raceWinner,
  };
}
