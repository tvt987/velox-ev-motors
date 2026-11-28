import { describe, expect, it } from 'vitest';
import { DEFAULT_BUILD_CONFIG } from '../../data/veloxCatalog';
import type { BuildConfig, DriveControlsInput, DrivePhysicsState } from '../../types/velox';
import {
  buildShareableBuildUrl,
  decodeBuildFromHash,
  encodeBuildToHash,
} from '../buildShareUrl';
import {
  AIR_BRAKE_ANGLE_DEG,
  computeGhostRivalAccelerationMs2,
  createInitialDriveState,
  DRAG_RACE_DISTANCE_M,
  DRIVE_GHOST_RIVAL_LIST,
  DRIVE_GHOST_RIVALS,
  getEffectiveTopSpeedKmh,
  LANE_HALF_WIDTH_M,
  resetToFreeDrive,
  startGhostDragRace,
  stepDrivePhysics,
} from '../drivePhysicsEngine';
import { computeBuildSpec } from '../evPhysics';

const NEUTRAL_CONTROLS: DriveControlsInput = {
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  boost: false,
};

function runSteps(
  initial: DrivePhysicsState,
  controls: DriveControlsInput,
  config: BuildConfig,
  driveMode: 'eco' | 'sport' | 'track',
  seconds: number,
  dt = 1 / 60,
): DrivePhysicsState {
  const spec = computeBuildSpec(config);
  const steps = Math.round(seconds / dt);
  let state = initial;
  for (let i = 0; i < steps; i += 1) {
    state = stepDrivePhysics(state, controls, spec, driveMode, dt);
  }
  return state;
}

describe('Velox v7.0 Real-Time 60fps Vehicle Dynamics Engine (drivePhysicsEngine)', () => {
  it('initializes clean stationary drive state with full 800V boost reserve', () => {
    const state = createInitialDriveState('taycan-turbo-gt');
    expect(state.speedKmh).toBe(0);
    expect(state.distanceM).toBe(0);
    expect(state.lateralOffsetM).toBe(0);
    expect(state.brakeHeat).toBe(0);
    expect(state.brakeTempC).toBe(65);
    expect(state.boostCharge).toBe(1);
    expect(state.racePhase).toBe('free');
    expect(state.raceRivalId).toBe('taycan-turbo-gt');
  });

  it('accelerates GT-9 in Track mode to 0-100 km/h in hypercar 1.9-2.6s territory', () => {
    const state = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      3.5,
    );
    expect(state.zeroTo100Sec).not.toBeNull();
    expect(state.zeroTo100Sec!).toBeGreaterThanOrEqual(1.85);
    expect(state.zeroTo100Sec!).toBeLessThanOrEqual(2.6);
    expect(state.speedKmh).toBeGreaterThan(140);
    expect(state.powerKw).toBeGreaterThan(400);
  });

  it('scales acceleration distinctly across configured models (GT-9 > Cross-X > Urban-S)', () => {
    const gt9 = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      { ...DEFAULT_BUILD_CONFIG, modelId: 'gt9' },
      'track',
      4.0,
    );
    const crossx = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      { ...DEFAULT_BUILD_CONFIG, modelId: 'crossx' },
      'track',
      4.0,
    );
    const urbans = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      { ...DEFAULT_BUILD_CONFIG, modelId: 'urbans' },
      'track',
      4.0,
    );

    expect(gt9.speedKmh).toBeGreaterThan(crossx.speedKmh + 25);
    expect(crossx.speedKmh).toBeGreaterThan(urbans.speedKmh + 15);
    expect(gt9.zeroTo100Sec!).toBeLessThan(crossx.zeroTo100Sec!);
  });

  it('scales acceleration & top speed smoothly across ECO, SPORT, and TRACK modes', () => {
    const eco = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'eco',
      4.0,
    );
    const sport = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      4.0,
    );
    const track = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      4.0,
    );

    expect(track.speedKmh).toBeGreaterThan(sport.speedKmh);
    expect(sport.speedKmh).toBeGreaterThan(eco.speedKmh);

    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    expect(getEffectiveTopSpeedKmh(spec, 'eco', false)).toBeLessThan(210);
    expect(getEffectiveTopSpeedKmh(spec, 'track', true)).toBe(320);
  });

  it('engages 800V SiC overboost to exceed standard track pull and drains/recharges boost charge', () => {
    const noBoost = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1, boost: false },
      DEFAULT_BUILD_CONFIG,
      'track',
      3.0,
    );
    const withBoost = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1, boost: true },
      DEFAULT_BUILD_CONFIG,
      'track',
      3.0,
    );

    expect(withBoost.speedKmh).toBeGreaterThan(noBoost.speedKmh);
    expect(withBoost.boostCharge).toBeLessThan(0.5);
    expect(withBoost.boostActive).toBe(true);

    // Releasing boost and braking recharges 800V boost capacitor
    const recharged = runSteps(
      withBoost,
      { ...NEUTRAL_CONTROLS, brake: 0.8 },
      DEFAULT_BUILD_CONFIG,
      'track',
      2.0,
    );
    expect(recharged.boostCharge).toBeGreaterThan(withBoost.boostCharge);
  });

  it('reaches up to 320 km/h on GT-9 Track + Boost without exceeding governor cap', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    let s = createInitialDriveState();
    for (let i = 0; i < 60 * 18; i += 1) {
      s = stepDrivePhysics(
        { ...s, boostCharge: 1.0 },
        { ...NEUTRAL_CONTROLS, throttle: 1, boost: true },
        spec,
        'track',
        1 / 60,
      );
    }
    expect(s.speedKmh).toBeGreaterThan(305);
    expect(s.speedKmh).toBeLessThanOrEqual(322);
  });

  it('heats carbon-ceramic brake rotors rapidly under heavy braking from >120 km/h and cools via airflow', () => {
    const fast = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      4.5,
    );
    expect(fast.speedKmh).toBeGreaterThan(180);
    expect(fast.brakeHeat).toBe(0);

    const braked = runSteps(
      fast,
      { ...NEUTRAL_CONTROLS, brake: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      1.2,
    );
    expect(braked.brakeHeat).toBeGreaterThan(0.65);
    expect(braked.brakeTempC).toBeGreaterThan(550);
    expect(braked.brakeLightsOn).toBe(true);
    expect(braked.powerKw).toBeLessThan(0); // Regen recovery active!

    // Cruise/coast cools rotors back down via convective airflow
    const cooled = runSteps(
      braked,
      { ...NEUTRAL_CONTROLS, throttle: 0.4 },
      DEFAULT_BUILD_CONFIG,
      'track',
      4.0,
    );
    expect(cooled.brakeHeat).toBeLessThan(braked.brakeHeat);
    expect(cooled.brakeTempC).toBeLessThan(braked.brakeTempC);
  });

  it('deploys active rear wing to +28 deg steep Air-Brake angle during high-speed braking or Space handbrake', () => {
    const fast = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      4.0,
    );
    expect(fast.speedKmh).toBeGreaterThan(150);
    expect(fast.airBrakeActive).toBe(false);
    expect(fast.wingAngleDeg).toBeGreaterThan(12);
    expect(fast.wingAngleDeg).toBeLessThan(24);

    const braking = runSteps(
      fast,
      { ...NEUTRAL_CONTROLS, brake: 0.9 },
      DEFAULT_BUILD_CONFIG,
      'track',
      0.5,
    );
    expect(braking.airBrakeActive).toBe(true);
    expect(braking.wingAngleDeg).toBeGreaterThan(25);
    expect(braking.wingAngleDeg).toBeLessThanOrEqual(AIR_BRAKE_ANGLE_DEG + 0.1);

    const handbrakeState = runSteps(
      fast,
      { ...NEUTRAL_CONTROLS, handbrake: true },
      DEFAULT_BUILD_CONFIG,
      'track',
      0.5,
    );
    expect(handbrakeState.airBrakeActive).toBe(true);
    expect(handbrakeState.brakeLightsOn).toBe(true);
  });

  it('pitches chassis nose UP under hard launch (-rotZ) and dives nose DOWN under heavy braking (+rotZ)', () => {
    const accelerating = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      0.8,
    );
    expect(accelerating.longitudinalG).toBeGreaterThan(0.8);
    expect(accelerating.chassisPitchRad).toBeLessThan(-0.02); // nose pitched UP (-Z rotation)

    const fast = runSteps(
      accelerating,
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      2.5,
    );
    const braking = runSteps(
      fast,
      { ...NEUTRAL_CONTROLS, brake: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      0.5,
    );
    expect(braking.longitudinalG).toBeLessThan(-0.9);
    expect(braking.chassisPitchRad).toBeGreaterThan(0.025); // nose dives DOWN (+Z rotation)
  });

  it('steers left (+Z) and right (-Z) with matching front wheel angle and outward body roll', () => {
    const cruising = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      2.5,
    );

    const steerLeft = runSteps(
      cruising,
      { ...NEUTRAL_CONTROLS, throttle: 0.5, steer: -1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      0.45,
    );
    expect(steerLeft.lateralOffsetM).toBeGreaterThan(0.5);
    expect(steerLeft.steerAngleRad).toBeGreaterThan(0.05);
    expect(steerLeft.lateralG).toBeGreaterThan(0.3);
    expect(steerLeft.chassisRollRad).toBeLessThan(-0.01); // leans outward to right (-Z)

    const steerRight = runSteps(
      cruising,
      { ...NEUTRAL_CONTROLS, throttle: 0.5, steer: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      0.45,
    );
    expect(steerRight.lateralOffsetM).toBeLessThan(-0.5);
    expect(steerRight.steerAngleRad).toBeLessThan(-0.05);
    expect(steerRight.lateralG).toBeLessThan(-0.3);
    expect(steerRight.chassisRollRad).toBeGreaterThan(0.01); // leans outward to left (+Z)
  });

  it('clamps lateral position strictly inside the 3-lane highway guardrail bounds', () => {
    const cruising = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      2.0,
    );

    const farLeft = runSteps(
      cruising,
      { ...NEUTRAL_CONTROLS, throttle: 0.6, steer: -1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      3.0,
    );
    expect(farLeft.lateralOffsetM).toBeLessThanOrEqual(LANE_HALF_WIDTH_M);
    expect(farLeft.lateralOffsetM).toBeGreaterThan(LANE_HALF_WIDTH_M - 0.1);

    const farRight = runSteps(
      cruising,
      { ...NEUTRAL_CONTROLS, throttle: 0.6, steer: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      3.0,
    );
    expect(farRight.lateralOffsetM).toBeGreaterThanOrEqual(-LANE_HALF_WIDTH_M);
    expect(farRight.lateralOffsetM).toBeLessThan(-LANE_HALF_WIDTH_M + 0.1);
  });

  it('does not slide laterally while stationary at 0 km/h', () => {
    const parkedSteer = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, steer: -1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      1.0,
    );
    expect(parkedSteer.lateralOffsetM).toBe(0);
    // Front wheels still physically turn in place when steering parked!
    expect(parkedSteer.steerAngleRad).toBeGreaterThan(0.2);
  });

  it('applies regenerative coasting deceleration and recovers negative kW when lifting throttle', () => {
    const cruising = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'eco',
      3.0,
    );
    const coasting = runSteps(cruising, NEUTRAL_CONTROLS, DEFAULT_BUILD_CONFIG, 'eco', 1.5);

    expect(coasting.speedKmh).toBeLessThan(cruising.speedKmh);
    expect(coasting.powerKw).toBeLessThan(0);
  });

  it('stops cleanly at 0 km/h without ever going into negative reverse speed', () => {
    const cruising = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      1.5,
    );
    const stopped = runSteps(
      cruising,
      { ...NEUTRAL_CONTROLS, brake: 1 },
      DEFAULT_BUILD_CONFIG,
      'sport',
      4.0,
    );
    expect(stopped.speedMs).toBe(0);
    expect(stopped.speedKmh).toBe(0);
  });

  it('accounts for Forged Carbon Aero Kit lighter weight and Track-Mesh tire grip in acceleration', () => {
    const baseSpec: BuildConfig = {
      ...DEFAULT_BUILD_CONFIG,
      aeroPackageId: 'gt-standard',
      wheelStyleId: 'aero-blade',
      rimSize: 19,
    };
    const trackSpec: BuildConfig = {
      ...DEFAULT_BUILD_CONFIG,
      aeroPackageId: 'forged-carbon',
      wheelStyleId: 'track-mesh',
      rimSize: 21,
    };
    const baseRun = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      baseSpec,
      'track',
      2.5,
    );
    const trackRun = runSteps(
      createInitialDriveState(),
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      trackSpec,
      'track',
      2.5,
    );
    expect(trackRun.speedKmh).toBeGreaterThan(baseRun.speedKmh);
  });

  it('exposes 3 calibrated Ghost Rivals with distinct real-world acceleration curves', () => {
    expect(DRIVE_GHOST_RIVAL_LIST).toHaveLength(3);
    const neveraA = computeGhostRivalAccelerationMs2(DRIVE_GHOST_RIVALS['rimac-nevera'], 10);
    const plaidA = computeGhostRivalAccelerationMs2(DRIVE_GHOST_RIVALS['model-s-plaid'], 10);
    const taycanA = computeGhostRivalAccelerationMs2(DRIVE_GHOST_RIVALS['taycan-turbo-gt'], 10);

    expect(neveraA).toBeGreaterThan(plaidA);
    expect(plaidA).toBeGreaterThan(taycanA);
    expect(computeGhostRivalAccelerationMs2(DRIVE_GHOST_RIVALS['taycan-turbo-gt'], 90)).toBe(0);
  });

  it('holds player and Ghost at the 0m line during 3-2-1 countdown then transitions cleanly to racing', () => {
    const staged = startGhostDragRace(createInitialDriveState(), 'taycan-turbo-gt', 3.0);
    expect(staged.racePhase).toBe('countdown');
    expect(staged.countdownSec).toBe(3.0);

    const midCount = runSteps(
      staged,
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      1.5,
    );
    expect(midCount.racePhase).toBe('countdown');
    expect(midCount.countdownSec).toBeCloseTo(1.5, 1);
    expect(midCount.speedKmh).toBe(0);
    expect(midCount.racePlayerDistanceM).toBe(0);
    expect(midCount.raceGhostDistanceM).toBe(0);

    const launched = runSteps(
      midCount,
      { ...NEUTRAL_CONTROLS, throttle: 1 },
      DEFAULT_BUILD_CONFIG,
      'track',
      2.6,
    );
    expect(launched.racePhase).toBe('racing');
    expect(launched.racePlayerDistanceM).toBeGreaterThan(5);
    expect(launched.raceGhostDistanceM).toBeGreaterThan(5);
  });

  it('completes a full 0-400m Drag Race vs Porsche Taycan Turbo GT with exact finish times & delta', () => {
    const staged = startGhostDragRace(createInitialDriveState(), 'taycan-turbo-gt', 0);
    expect(staged.racePhase).toBe('racing');

    const result = runSteps(
      staged,
      { ...NEUTRAL_CONTROLS, throttle: 1, boost: true },
      {
        ...DEFAULT_BUILD_CONFIG,
        aeroPackageId: 'forged-carbon',
        wheelStyleId: 'track-mesh',
        rimSize: 21,
      },
      'track',
      12.0,
    );

    expect(result.racePhase).toBe('finished');
    expect(result.racePlayerDistanceM).toBeGreaterThanOrEqual(DRAG_RACE_DISTANCE_M);
    expect(result.raceGhostDistanceM).toBeGreaterThanOrEqual(DRAG_RACE_DISTANCE_M);
    expect(result.racePlayerFinishSec).not.toBeNull();
    expect(result.raceGhostFinishSec).not.toBeNull();
    expect(result.racePlayerFinishSec!).toBeGreaterThan(8.2);
    expect(result.racePlayerFinishSec!).toBeLessThan(10.8);
    expect(result.raceGhostFinishSec!).toBeGreaterThan(8.8);
    expect(result.raceGhostFinishSec!).toBeLessThan(10.8);
    expect(['player', 'ghost', 'tie']).toContain(result.raceWinner);
  });

  it('makes Rimac Nevera pull ahead (negative raceDeltaM) against a stock GT-9 without boost', () => {
    const staged = startGhostDragRace(createInitialDriveState(), 'rimac-nevera', 0);
    const midRace = runSteps(
      staged,
      { ...NEUTRAL_CONTROLS, throttle: 1, boost: false },
      DEFAULT_BUILD_CONFIG,
      'sport',
      5.0,
    );
    expect(midRace.raceDeltaM).toBeLessThan(-10);
    expect(midRace.raceGhostDistanceM).toBeGreaterThan(midRace.racePlayerDistanceM);
  });

  it('records Ghost winner when player sits idle during a 0-400m race', () => {
    const staged = startGhostDragRace(createInitialDriveState(), 'model-s-plaid', 0);
    const after = runSteps(staged, NEUTRAL_CONTROLS, DEFAULT_BUILD_CONFIG, 'track', 15.0);

    expect(after.racePhase).toBe('finished');
    expect(after.raceWinner).toBe('ghost');
    expect(after.raceGhostFinishSec).not.toBeNull();
    expect(after.racePlayerFinishSec).toBeNull();
  });

  it('resets back to Free Drive cleanly preserving the selected rival', () => {
    const reset = resetToFreeDrive('rimac-nevera');
    expect(reset.racePhase).toBe('free');
    expect(reset.raceRivalId).toBe('rimac-nevera');
    expect(reset.speedKmh).toBe(0);
    expect(reset.raceDeltaM).toBe(0);
  });

  it('is 100% deterministic for identical input sequences', () => {
    const runA = runSteps(
      startGhostDragRace(createInitialDriveState(), 'taycan-turbo-gt', 0),
      { throttle: 1, brake: 0, steer: -0.35, handbrake: false, boost: true },
      DEFAULT_BUILD_CONFIG,
      'track',
      3.0,
    );
    const runB = runSteps(
      startGhostDragRace(createInitialDriveState(), 'taycan-turbo-gt', 0),
      { throttle: 1, brake: 0, steer: -0.35, handbrake: false, boost: true },
      DEFAULT_BUILD_CONFIG,
      'track',
      3.0,
    );
    expect(runA).toEqual(runB);
  });

  it('clamps extreme dt spikes gracefully without producing NaN or Infinity', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const s = stepDrivePhysics(
      createInitialDriveState(),
      { throttle: 1, brake: 0, steer: -1, handbrake: false, boost: true },
      spec,
      'track',
      5.0, // huge tab-switch frame delta
    );
    expect(Number.isFinite(s.speedKmh)).toBe(true);
    expect(Number.isFinite(s.lateralOffsetM)).toBe(true);
    expect(Number.isFinite(s.chassisPitchRad)).toBe(true);
    expect(s.speedKmh).toBeLessThan(20); // clamped dt <= 0.05s
  });
});

describe('Velox v7.0 Shareable Build URL Hash Codec (buildShareUrl)', () => {
  it('round-trips the default GT-9 build cleanly through #build= URL hash', () => {
    const hash = encodeBuildToHash(DEFAULT_BUILD_CONFIG);
    expect(hash).toBe('#build=gt9.cobalt.20.gt-standard.aero-blade.gold.nappa.1');

    const decoded = decodeBuildFromHash(hash);
    expect(decoded).toEqual(DEFAULT_BUILD_CONFIG);
  });

  it('round-trips custom Forged Carbon Apex-R and Urban-S builds with exact fidelity', () => {
    const customBuilds: BuildConfig[] = [
      {
        modelId: 'gt9',
        paintId: 'magma',
        rimSize: 21,
        aeroPackageId: 'forged-carbon',
        wheelStyleId: 'track-mesh',
        caliperId: 'red',
        interiorId: 'chalk',
        autonomousFsd: false,
      },
      {
        modelId: 'crossx',
        paintId: 'tungsten',
        rimSize: 20,
        aeroPackageId: 'gt-standard',
        wheelStyleId: 'aero-blade',
        caliperId: 'obsidian',
        interiorId: 'weavetek',
        autonomousFsd: true,
      },
      {
        modelId: 'urbans',
        paintId: 'lime',
        rimSize: 19,
        aeroPackageId: 'forged-carbon',
        wheelStyleId: 'track-mesh',
        caliperId: 'lime',
        interiorId: 'nappa',
        autonomousFsd: false,
      },
    ];

    customBuilds.forEach((cfg) => {
      const hash = encodeBuildToHash(cfg);
      expect(decodeBuildFromHash(hash)).toEqual(cfg);
    });
  });

  it('builds a full shareable URL replacing any stale hash fragment', () => {
    const cfg: BuildConfig = {
      modelId: 'gt9',
      paintId: 'obsidian',
      rimSize: 21,
      aeroPackageId: 'forged-carbon',
      wheelStyleId: 'track-mesh',
      caliperId: 'lime',
      interiorId: 'nappa',
      autonomousFsd: true,
    };
    const url = buildShareableBuildUrl(cfg, 'https://tvt987.github.io/velox-ev-motors/#studio');
    expect(url).toBe(
      'https://tvt987.github.io/velox-ev-motors/#build=gt9.obsidian.21.forged-carbon.track-mesh.lime.nappa.1',
    );
  });

  it('rejects malformed, tampered, or non-build hashes safely returning null', () => {
    expect(decodeBuildFromHash('')).toBeNull();
    expect(decodeBuildFromHash('#studio')).toBeNull();
    expect(decodeBuildFromHash('#build=')).toBeNull();
    expect(decodeBuildFromHash('#build=gt9.cobalt.20')).toBeNull();
    expect(decodeBuildFromHash('#build=ferrari.cobalt.20.gt-standard.aero-blade.gold.nappa.1')).toBeNull();
    expect(decodeBuildFromHash('#build=gt9.neonpink.20.gt-standard.aero-blade.gold.nappa.1')).toBeNull();
    expect(decodeBuildFromHash('#build=gt9.cobalt.24.gt-standard.aero-blade.gold.nappa.1')).toBeNull();
    expect(decodeBuildFromHash('#build=gt9.cobalt.20.gt-standard.aero-blade.gold.nappa.2')).toBeNull();
  });

  it('accepts build hashes without leading # prefix', () => {
    const decoded = decodeBuildFromHash('build=gt9.glacier.19.gt-standard.aero-blade.gold.weavetek.0');
    expect(decoded).not.toBeNull();
    expect(decoded!.paintId).toBe('glacier');
    expect(decoded!.autonomousFsd).toBe(false);
  });
});
