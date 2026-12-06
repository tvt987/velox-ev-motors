import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  createInitialGuidedTourState,
  getGuidedTourStopSpec,
  GUIDED_TOUR_STOPS,
  jumpToGuidedTourStop,
  sampleGuidedTourPose,
  shortestAngleDelta,
  smootherstep,
  startGuidedTour,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
  type GuidedTourPoseSample,
} from '../guidedTourDirector';
import { EvHarmonicSynth } from '../evHarmonicSynth';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const FORBIDDEN_EMOJI_OR_DINGBAT = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Wave 19A+C Guided Cinematic Camera Tour Kinematics & Audio/Bundle Hygiene', () => {
  it('defines 4 bilingual Guided Tour stops covering Nose & Aero -> Gullwing Cockpit -> Rear Diffuser -> Full Showroom with zero emojis', () => {
    expect(GUIDED_TOUR_STOPS).toHaveLength(4);
    expect(GUIDED_TOUR_STOPS.map((s) => s.id)).toEqual([
      'nose-aero',
      'gullwing-cockpit',
      'rear-inverter',
      'showroom-turntable',
    ]);

    expect(GUIDED_TOUR_STOPS[0].labelEn).toMatch(/Nose.*Aero/i);
    expect(GUIDED_TOUR_STOPS[1].labelEn).toMatch(/Gullwing.*Cockpit/i);
    expect(GUIDED_TOUR_STOPS[1].openDoorsHint).toBe(true);
    expect(GUIDED_TOUR_STOPS[2].labelEn).toMatch(/Rear Diffuser.*Tri-Motor/i);
    expect(GUIDED_TOUR_STOPS[2].spoilerHint).toBe(true);
    expect(GUIDED_TOUR_STOPS[3].labelEn).toMatch(/Full Showroom Turntable/i);

    for (const stop of GUIDED_TOUR_STOPS) {
      expect(stop.durationSec).toBeGreaterThan(stop.glideSec);
      expect(stop.glideSec).toBeGreaterThanOrEqual(1.0);
      expect(stop.pose.radius).toBeGreaterThanOrEqual(4.0);
      expect(stop.pose.radius).toBeLessThanOrEqual(8.0);
      expect(stop.labelEn.length).toBeGreaterThan(5);
      expect(stop.labelVi.length).toBeGreaterThan(5);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(stop.labelEn)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(stop.labelVi)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(stop.badgeEn)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(stop.badgeVi)).toBe(false);
    }
  });

  it('computes shortest-arc angle deltas across +/-PI and monotonic C2 smootherstep easing', () => {
    // Shortest arc across the +/-PI wrap boundary
    const deltaAcrossWrap = shortestAngleDelta(2.9, -2.9);
    expect(deltaAcrossWrap).toBeGreaterThan(0);
    expect(deltaAcrossWrap).toBeLessThan(0.6);

    const deltaReverseWrap = shortestAngleDelta(-2.9, 2.9);
    expect(deltaReverseWrap).toBeLessThan(0);
    expect(deltaReverseWrap).toBeGreaterThan(-0.6);

    expect(shortestAngleDelta(Number.NaN, 1)).toBe(0);

    // Smootherstep boundaries & monotonicity
    expect(smootherstep(-0.5)).toBe(0);
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(0.5)).toBeCloseTo(0.5, 5);
    expect(smootherstep(1)).toBe(1);
    expect(smootherstep(1.5)).toBe(1);

    let prev = -1;
    for (let i = 0; i <= 20; i += 1) {
      const val = smootherstep(i / 20);
      expect(val).toBeGreaterThanOrEqual(prev);
      prev = val;
    }
  });

  it('glides across all 4 stops smoothly, clamps oversized dt, wraps loops, and supports zero-allocation out-sampling', () => {
    let state = createInitialGuidedTourState(false);
    expect(state.active).toBe(false);

    // Stepping while inactive is a strict no-op
    expect(stepGuidedTour(state, 0.05)).toBe(state);

    // Toggle on from an initial showroom pose
    const startPose = { yaw: -0.76, pitch: 0.22, radius: 6.85, lookX: 0.14, lookY: 0.58, lookZ: -0.06 };
    state = toggleGuidedTour(state, startPose);
    expect(state.active).toBe(true);
    expect(state.stopIndex).toBe(0);

    // NaN / negative dt does not corrupt state; oversized dt is clamped to 0.05s
    expect(stepGuidedTour(state, Number.NaN).stopElapsedSec).toBe(0);
    expect(stepGuidedTour(state, -1).stopElapsedSec).toBe(0);
    const clamped = stepGuidedTour(state, 9.0);
    expect(clamped.stopElapsedSec).toBeCloseTo(0.05, 5);

    // Reused pre-allocated output object for zero-GC rAF sampling
    const reusableOut: GuidedTourPoseSample = {
      yaw: 0,
      pitch: 0,
      radius: 0,
      lookX: 0,
      lookY: 0,
      lookZ: 0,
      stopIndex: 0,
      stopId: 'nose-aero',
      stopProgress: 0,
      isGliding: false,
      openDoorsHint: false,
      spoilerHint: false,
    };

    const visitedStops = new Set<number>([state.stopIndex]);
    const totalCycleSec = GUIDED_TOUR_STOPS.reduce((acc, s) => acc + s.durationSec, 0);
    const stepCount = Math.ceil((totalCycleSec + 0.5) / 0.05);

    for (let i = 0; i < stepCount; i += 1) {
      state = stepGuidedTour(state, 0.05);
      visitedStops.add(state.stopIndex);
      const sampled = sampleGuidedTourPose(state, reusableOut);
      expect(sampled).toBe(reusableOut);
      expect(Number.isFinite(sampled.yaw)).toBe(true);
      expect(Number.isFinite(sampled.pitch)).toBe(true);
      expect(sampled.radius).toBeGreaterThan(3.5);
      expect(sampled.radius).toBeLessThan(8.5);
    }

    expect(Array.from(visitedStops).sort()).toEqual([0, 1, 2, 3]);
    expect(state.completedLoops).toBeGreaterThanOrEqual(1);

    // Manual jump & toggle off
    state = jumpToGuidedTourStop(state, 2, startPose);
    expect(state.stopIndex).toBe(2);
    expect(getGuidedTourStopSpec(state.stopIndex).id).toBe('rear-inverter');
    const rearSample = sampleGuidedTourPose({ ...state, stopElapsedSec: 2.2 });
    expect(rearSample.spoilerHint).toBe(true);
    expect(rearSample.openDoorsHint).toBe(false);

    state = startGuidedTour(state, startPose, 1);
    expect(state.stopIndex).toBe(1);
    state = stopGuidedTour(state);
    expect(state.active).toBe(false);
  });

  it('enforces EvHarmonicSynth pause/resume lifecycle for tvt:pause-bg-webgl, document.hidden, and Docs open', () => {
    const synth = new EvHarmonicSynth();
    expect(synth.isActive()).toBe(false);
    expect(synth.isExternalPaused()).toBe(false);

    // Safe no-op in Node/Vitest without AudioContext
    synth.setExternalPaused(true);
    expect(synth.isExternalPaused()).toBe(true);
    synth.setExternalPaused(false);
    expect(synth.isExternalPaused()).toBe(false);

    // Verify with mocked Web Audio API context that suspend/resume obey external pause
    const suspendSpy = vi.fn(() => Promise.resolve());
    const resumeSpy = vi.fn(() => Promise.resolve());
    const cancelSpy = vi.fn();
    const targetSpy = vi.fn();
    const linearSpy = vi.fn();
    const setValSpy = vi.fn();

    const makeParam = () => ({
      setValueAtTime: setValSpy,
      linearRampToValueAtTime: linearSpy,
      setTargetAtTime: targetSpy,
      cancelScheduledValues: cancelSpy,
    });

    const mockCtx = {
      state: 'running' as 'running' | 'suspended',
      currentTime: 1.0,
      destination: {},
      suspend: () => {
        mockCtx.state = 'suspended';
        return suspendSpy();
      },
      resume: () => {
        mockCtx.state = 'running';
        return resumeSpy();
      },
      close: () => Promise.resolve(),
      createBiquadFilter: () => ({
        type: 'lowpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: vi.fn(),
      }),
      createGain: () => ({
        gain: makeParam(),
        connect: vi.fn(),
      }),
      createOscillator: () => ({
        type: 'sine',
        frequency: makeParam(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
      }),
    };

    const prevWindow = globalThis.window;
    (globalThis as unknown as { window?: unknown }).window = {
      AudioContext: function MockAudioContext() {
        return mockCtx;
      },
      setTimeout: globalThis.setTimeout,
    };

    try {
      const mockSynth = new EvHarmonicSynth();
      expect(mockSynth.isSupported()).toBe(true);
      mockSynth.start();
      expect(mockSynth.isActive()).toBe(true);

      mockSynth.setExternalPaused(true);
      expect(suspendSpy).toHaveBeenCalledTimes(1);
      expect(mockSynth.isExternalPaused()).toBe(true);

      mockSynth.setExternalPaused(false);
      expect(resumeSpy).toHaveBeenCalledTimes(1);
      expect(mockSynth.isExternalPaused()).toBe(false);

      mockSynth.dispose();
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as unknown as { window?: unknown }).window;
      } else {
        (globalThis as unknown as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it('enforces T=0 lean bundle hygiene, lazy sub-builder loading, modulePreload exclusions, and zero backdrop-filter', () => {
    const viteCfg = fs.readFileSync(path.join(REPO_ROOT, 'vite.config.ts'), 'utf8');
    const appSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'App.tsx'), 'utf8');
    const studioSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'ConfiguratorStudio.tsx'),
      'utf8',
    );
    const stageSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'VeloxStage3D.tsx'),
      'utf8',
    );
    const overlaysSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'VeloxStageOverlays.tsx'),
      'utf8',
    );

    // 1. Vite modulePreload strictly excludes heavy lazy chunks
    expect(viteCfg).toContain('modulePreload');
    expect(viteCfg).toContain('resolveDependencies');
    for (const token of ['three', 'stage-3d', 'pit-crew', 'drive-track', 'workbench-deep', 'project-docs']) {
      expect(viteCfg).toContain(`'${token}'`);
    }

    // 2. VeloxStage3D, WorkbenchDeep, and ProjectDocsDrawer are strictly React.lazy + click-gated
    expect(studioSrc).toMatch(/const\s+VeloxStage3D\s*=\s*lazy\s*\(/);
    expect(studioSrc).not.toMatch(/^import\s+VeloxStage3D\b/m);
    expect(appSrc).toMatch(/const\s+WorkbenchDeep\s*=\s*lazy\s*\(/);
    expect(appSrc).toMatch(/const\s+ProjectDocsDrawer\s*=\s*lazy\s*\(/);
    expect(appSrc).toContain('docsRequested');

    // 3. Heavy 3D sub-builders (livingPitCrewActors & driveTrackEnvironment) are strictly dynamically imported
    expect(stageSrc).toContain("import('../scene/livingPitCrewActors')");
    expect(stageSrc).toContain("import('../scene/driveTrackEnvironment')");
    expect(stageSrc).not.toMatch(/createLivingPitCrewSystem\s*\}\s*from\s*'\.\.\/scene\/livingPitCrewActors'/);
    expect(stageSrc).not.toMatch(/createDriveTrackEnvironment\s*\}\s*from\s*'\.\.\/scene\/driveTrackEnvironment'/);

    // 4. Audio obeys pause lifecycle & Tour pill has zero backdrop-filter and zero UI emojis
    expect(stageSrc).toContain('setExternalPaused(!canRun)');
    expect(studioSrc).toContain('toggle-guided-tour');
    expect(overlaysSrc).toContain('guided-tour-hud');
    for (const src of [appSrc, studioSrc, stageSrc, overlaysSrc]) {
      expect(src).not.toMatch(/backdrop-blur|backdrop-filter/);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(src)).toBe(false);
    }
  });
});
