import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  advancePitCrewPhase,
  createInitialPitCrewState,
  getPitCrewChoreographyTargets,
  getPitCrewPhaseSpec,
  PIT_CREW_PHASES,
  selectPitCrewPhase,
  stepPitCrewDirector,
  togglePitCrewAutoCycle,
  type PitCrewPhaseId,
} from '../pitCrewActivityDirector';
import { createLivingPitCrewSystem } from '../../scene/livingPitCrewActors';

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Wave 18 Pit Crew Activity Director & Living World Actors', () => {
  it('defines all 4 bilingual phases with zero UI emojis and valid positive durations', () => {
    expect(PIT_CREW_PHASES).toHaveLength(4);
    expect(PIT_CREW_PHASES.map((p) => p.id)).toEqual([
      'engineer-brief',
      'pit-stop',
      'aero-tunnel',
      'launch-mode',
    ]);

    for (const phase of PIT_CREW_PHASES) {
      expect(phase.labelEn.length).toBeGreaterThan(3);
      expect(phase.labelVi.length).toBeGreaterThan(3);
      expect(phase.badgeEn.length).toBeGreaterThan(3);
      expect(phase.badgeVi.length).toBeGreaterThan(3);
      expect(phase.durationSec).toBeGreaterThanOrEqual(5);
      expect(EMOJI_RE.test(phase.labelEn)).toBe(false);
      expect(EMOJI_RE.test(phase.labelVi)).toBe(false);
      expect(EMOJI_RE.test(phase.badgeEn)).toBe(false);
      expect(EMOJI_RE.test(phase.badgeVi)).toBe(false);
    }

    // Phase 2 label matches QA selector substring in both EN and VI
    expect(getPitCrewPhaseSpec('pit-stop').labelEn).toContain('Pit-Stop');
    expect(getPitCrewPhaseSpec('pit-stop').labelVi).toContain('Pit-Stop');
  });

  it('transitions cleanly across manual phase selection, auto-cycle toggle, and full loop wrap', () => {
    let state = createInitialPitCrewState();
    expect(state.activePhase).toBe('engineer-brief');
    expect(state.autoCycle).toBe(true);
    expect(state.cycleCount).toBe(0);

    // Selecting a phase manually pauses auto-cycle by default
    state = selectPitCrewPhase(state, 'pit-stop');
    expect(state.activePhase).toBe('pit-stop');
    expect(state.autoCycle).toBe(false);
    expect(state.phaseElapsedSec).toBe(0);
    expect(state.lastTransitionSeq).toBe(1);

    // Stepping while autoCycle=false keeps phase locked
    for (let i = 0; i < 60; i += 1) {
      state = stepPitCrewDirector(state, 0.2);
    }
    expect(state.activePhase).toBe('pit-stop');
    expect(state.phaseElapsedSec).toBeGreaterThan(10);

    // Re-enabling auto-cycle resets timer and steps through remaining phases
    state = togglePitCrewAutoCycle(state);
    expect(state.autoCycle).toBe(true);
    expect(state.phaseElapsedSec).toBe(0);

    // Advance manually through full cycle and verify wrap increments cycleCount
    state = advancePitCrewPhase(state); // -> aero-tunnel
    expect(state.activePhase).toBe('aero-tunnel');
    state = advancePitCrewPhase(state); // -> launch-mode
    expect(state.activePhase).toBe('launch-mode');
    expect(state.cycleCount).toBe(0);
    state = advancePitCrewPhase(state); // -> engineer-brief (wrap!)
    expect(state.activePhase).toBe('engineer-brief');
    expect(state.cycleCount).toBe(1);
  });

  it('auto-advances via stepPitCrewDirector and clamps oversized or non-finite dt', () => {
    let state = createInitialPitCrewState('engineer-brief', true);
    state = stepPitCrewDirector(state, Number.NaN);
    expect(state.phaseElapsedSec).toBe(0);

    // Oversized dt is clamped to 0.25s per step
    state = stepPitCrewDirector(state, 99);
    expect(state.phaseElapsedSec).toBeCloseTo(0.25, 4);
    expect(state.activePhase).toBe('engineer-brief');

    const briefDur = getPitCrewPhaseSpec('engineer-brief').durationSec;
    const stepsNeeded = Math.ceil(briefDur / 0.25) + 1;
    for (let i = 0; i < stepsNeeded; i += 1) {
      state = stepPitCrewDirector(state, 0.25);
    }
    expect(state.activePhase).toBe('pit-stop');
  });

  it('produces distinct physically grounded choreography targets for all 4 phases', () => {
    const brief = getPitCrewChoreographyTargets('engineer-brief');
    const pitStop = getPitCrewChoreographyTargets('pit-stop');
    const aero = getPitCrewChoreographyTargets('aero-tunnel');
    const launch = getPitCrewChoreographyTargets('launch-mode');

    expect(brief.techWheelKneel).toBe(0);
    expect(brief.launchBatonActive).toBe(0);
    expect(brief.aeroSmokeIntensity).toBe(0);

    expect(pitStop.techWheelKneel).toBe(1);
    expect(pitStop.techWheelEngage).toBe(1);
    expect(pitStop.wheelTorquePulse).toBe(1);
    expect(pitStop.techChargeEngage).toBe(1);
    expect(pitStop.chargeFlowActive).toBe(1);
    expect(pitStop.carStanceDropM).toBeLessThan(0);

    expect(aero.aeroSmokeIntensity).toBe(1);
    expect(aero.carWingOverride).toBe(true);
    expect(aero.carWingTargetAngleBoost).toBeGreaterThan(0.15);
    expect(aero.simulatedWheelSpeedKmh).toBeGreaterThanOrEqual(150);
    expect(aero.crewClearPerimeter).toBeGreaterThan(0.5);

    expect(launch.carStanceDropM).toBeGreaterThan(0.05);
    expect(launch.carLaunchRakeRad).toBeLessThan(0);
    expect(launch.caliperAmberGlow).toBe(1);
    expect(launch.launchBatonActive).toBe(1);
    expect(launch.crewClearPerimeter).toBe(1);
  });

  it('builds 3D Living Pit Crew actors with 0 PointLights, 0 MeshPhysicalMaterial, and smooth phase animation', () => {
    const system = createLivingPitCrewSystem('gt9');
    let pointLightCount = 0;
    let physicalMatCount = 0;
    let meshCount = 0;

    system.root.traverse((obj) => {
      if (obj instanceof THREE.PointLight) pointLightCount += 1;
      if (obj instanceof THREE.Mesh) {
        meshCount += 1;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && m.type === 'MeshPhysicalMaterial') physicalMatCount += 1;
        }
      }
    });

    expect(pointLightCount).toBe(0);
    expect(physicalMatCount).toBe(0);
    expect(meshCount).toBeGreaterThan(20);

    const phases: PitCrewPhaseId[] = [
      'engineer-brief',
      'pit-stop',
      'aero-tunnel',
      'launch-mode',
    ];
    let elapsed = 0;
    for (const phase of phases) {
      let lastEffect = system.update({
        phase,
        dtSec: 0.05,
        elapsed,
        windTunnelExternal: false,
        isDriveMode: false,
        isLightTheme: false,
        reducedMotion: false,
      });
      for (let f = 0; f < 18; f += 1) {
        elapsed += 0.05;
        lastEffect = system.update({
          phase,
          dtSec: 0.05,
          elapsed,
          windTunnelExternal: false,
          isDriveMode: false,
          isLightTheme: false,
          reducedMotion: false,
        });
      }
      if (phase === 'aero-tunnel') {
        expect(lastEffect.aeroSmokeActive).toBe(true);
        expect(lastEffect.carWingOverride).toBe(true);
      }
      if (phase === 'launch-mode') {
        expect(lastEffect.carStanceDropM).toBeGreaterThan(0.05);
        expect(lastEffect.caliperAmberGlow).toBeGreaterThan(0.9);
      }
    }

    // Instant snap transition cleanly converges blends for responsive clicks
    system.snapToPhase('pit-stop', 1.0);
    const snappedPit = system.update({
      phase: 'pit-stop',
      dtSec: 0.016,
      elapsed: elapsed + 0.016,
      windTunnelExternal: false,
      isDriveMode: false,
      isLightTheme: false,
      reducedMotion: false,
    });
    expect(snappedPit.carStanceDropM).toBeLessThan(0);

    system.snapToPhase('launch-mode', 1.0);
    const snappedLaunch = system.update({
      phase: 'launch-mode',
      dtSec: 0.016,
      elapsed: elapsed + 0.032,
      windTunnelExternal: false,
      isDriveMode: false,
      isLightTheme: false,
      reducedMotion: false,
    });
    expect(snappedLaunch.caliperAmberGlow).toBeCloseTo(1.0, 2);

    // Drive mode cleanly hides pit crew
    const driveEffect = system.update({
      phase: 'pit-stop',
      dtSec: 0.016,
      elapsed: elapsed + 0.016,
      windTunnelExternal: false,
      isDriveMode: true,
      isLightTheme: false,
      reducedMotion: false,
    });
    expect(system.root.visible).toBe(false);
    expect(driveEffect.carStanceDropM).toBe(0);

    // Model switching works without errors
    system.rebuildForModel('crossx');
    system.rebuildForModel('urbans');
    system.dispose();
  });
});
