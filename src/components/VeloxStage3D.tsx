import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import * as THREE from 'three';
import {
  clampFrameDelta,
  frameDamping,
  shouldRunRafLoop,
  subscribeReducedMotion,
  type FpsTelemetrySample,
} from '../utils/studioMotion';
import {
  ClientPerfTelemetryGuard,
  type PerfTelemetrySnapshot,
} from '../utils/clientPerfTelemetryGuard';
import {
  createInitialDriveState,
  DRIVE_GHOST_RIVALS,
  resetToFreeDrive,
  startGhostDragRace,
  stepDrivePhysics,
} from '../engines/drivePhysicsEngine';
import { EvHarmonicSynth } from '../engines/evHarmonicSynth';
import {
  createInitialGuidedTourState,
  jumpToGuidedTourStop,
  sampleGuidedTourPose,
  startGuidedTour,
  stepGuidedTour,
  stopGuidedTour,
  type GuidedTourPoseSample,
  type GuidedTourState,
} from '../engines/guidedTourDirector';
import {
  createInitialPitCrewState,
  getPitCrewChoreographyTargets,
  selectPitCrewPhase,
  stepPitCrewDirector,
  togglePitCrewAutoCycle,
  type PitCrewDirectorState,
  type PitCrewPhaseId,
} from '../engines/pitCrewActivityDirector';
import {
  createCockpitOledController,
  type CockpitOledController,
} from '../scene/cockpitOledTexture';
import type { DriveTrackController } from '../scene/driveTrackEnvironment';
import {
  buildVeloxHypercarGroup,
  createBrakeRotorTexture,
  createForgedCarbonTexture,
  disposeObjectTree,
  type DynamicCarRefs,
} from '../scene/hypercarBuilder';
import {
  createSoftContactShadowTexture,
  getHypercarSculptMetrics,
} from '../scene/hypercarSculpt';
import type {
  LivingPitCrewController,
  LivingPitCrewFrameEffect,
} from '../scene/livingPitCrewActors';
import {
  applyShowroomLightingEnv,
  buildShowroomStageRig,
  detectIntegratedGpu,
  detectSwiftShader,
  inspectVeloxStageScene,
  type LightingRefs,
  type SceneInspectionSummary,
} from '../scene/showroomStageRig';
import {
  applyPaintToCarMaterial,
  createVeloxPbrTexturePack,
  type VeloxPbrTexturePack,
} from '../scene/veloxBespokeShaders';
import type {
  CabinAmbientId,
  CameraPreset,
  ComputedBuildSpec,
  DriveCameraMode,
  DriveGhostRivalId,
  DriveMode,
  DrivePhysicsState,
  HotspotId,
  Language,
  LightingEnv,
  ModelId,
  ThemeMode,
} from '../types/velox';
import {
  CABIN_AMBIENT_PRESETS,
  CockpitOsDeck,
  DriveHudOverlay,
  GuidedTourOverlay,
  PitLaneScenarioBar,
  syncDriveHudDomRefs,
  type DriveHudDomRefs,
  type PedalState,
} from './VeloxStageOverlays';

const EvStudioBlueprint = lazy(() =>
  import('./EvStudioBlueprint').then((m) => ({ default: m.EvStudioBlueprint })),
);

const NEUTRAL_PIT_EFFECT: LivingPitCrewFrameEffect = {
  carStanceDropM: 0,
  carLaunchRakeRad: 0,
  carWingOverride: false,
  carWingAngleBoost: 0,
  caliperAmberGlow: 0,
  simulatedWheelSpeedKmh: 0,
  aeroSmokeActive: false,
  shadowsDirty: false,
};

export interface VeloxStageInspectorContext {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  keyLight: THREE.DirectionalLight;
  container: HTMLElement;
  getPerfSnapshot: () => Readonly<PerfTelemetrySnapshot>;
  invalidateShadows: () => void;
}

export interface VeloxStage3DProps {
  spec: ComputedBuildSpec;
  theme: ThemeMode;
  lang: Language;
  cameraPreset: CameraPreset;
  autoRotate: boolean;
  xrayMode: boolean;
  headlightsOn: boolean;
  spoilerDeployed: boolean;
  openDoors: boolean;
  windTunnelOn: boolean;
  rollingSpeedKmh: number;
  driveMode: DriveMode;
  downforceKg: number;
  powerDrawKw: number;
  lightingEnv: LightingEnv;
  driveModeActive: boolean;
  hotspotsEnabled: boolean;
  guidedTourActive?: boolean;
  resetSignal?: number;
  zoomDeltaSeq?: { seq: number; delta: number };
  fpsHudRef?: RefObject<HTMLSpanElement | null>;
  onHotspotAction?: (id: HotspotId) => void;
  onChangeDriveMode?: (mode: DriveMode) => void;
  onGuidedTourActiveChange?: (active: boolean) => void;
  onToggleHeadlights?: () => void;
  onToggleDoors?: () => void;
  onCaptureReady?: (captureFn: (() => HTMLCanvasElement | null) | null) => void;
  onFpsTelemetry?: (sample: FpsTelemetrySample) => void;
  onStageContextReady?: (ctx: VeloxStageInspectorContext | null) => void;
}

interface OrbitState {
  targetYaw: number;
  targetPitch: number;
  targetRadius: number;
  targetLookX: number;
  targetLookY: number;
  targetLookZ: number;
  currentYaw: number;
  currentPitch: number;
  currentRadius: number;
  currentLookX: number;
  currentLookY: number;
  currentLookZ: number;
  dragging: boolean;
  lastX: number;
  lastY: number;
}

interface CameraPresetTarget {
  yaw: number;
  pitch: number;
  radius: number;
  lookAt: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPreset, CameraPresetTarget> = {
  hero: { yaw: -0.76, pitch: 0.22, radius: 6.85, lookAt: [0.14, 0.58, -0.06] },
  front: { yaw: -1.44, pitch: 0.14, radius: 4.75, lookAt: [-1.32, 0.52, 0] },
  rear: { yaw: 2.28, pitch: 0.19, radius: 5.05, lookAt: [1.1, 0.62, 0] },
  gullwing: { yaw: -0.56, pitch: 0.32, radius: 6.05, lookAt: [0.05, 0.86, 0] },
  cockpit: { yaw: 1.56, pitch: 0.06, radius: 0.72, lookAt: [-0.27, 0.98, 0.09] },
  xray: { yaw: -0.92, pitch: 0.42, radius: 6.5, lookAt: [0, 0.6, 0] },
  wheel: { yaw: -0.22, pitch: 0.11, radius: 2.32, lookAt: [-1.46, 0.39, 0.84] },
  roof: { yaw: -0.38, pitch: 1.14, radius: 6.45, lookAt: [0, 0.62, 0] },
  track: { yaw: 2.58, pitch: 0.12, radius: 5.2, lookAt: [0.32, 0.52, 0] },
};

interface HotspotMeta {
  id: HotspotId;
  labelEn: string;
  labelVi: string;
  anchor: [number, number, number];
}

function getModelHotspots(modelId: ComputedBuildSpec['model']['id']): HotspotMeta[] {
  const m = getHypercarSculptMetrics(modelId);
  return [
    { id: 'doors', labelEn: 'Gullwing Doors', labelVi: 'Cửa Cánh Chim', anchor: [-0.22, m.canopyPeakY - 0.24, m.canopyBaseHalfW * 0.94] },
    { id: 'lights', labelEn: 'Matrix LED Optics', labelVi: 'Đèn Matrix LED', anchor: [-m.halfLen + 0.28, m.frontLightY + 0.1, m.frontHalfWidth * 0.72] },
    { id: 'wing', labelEn: 'Active Carbon Wing', labelVi: 'Cánh Gió Carbon Chủ Động', anchor: [m.halfLen - 0.04, m.spoilerBaseY + 0.24, -0.22] },
    { id: 'brakes', labelEn: '420mm CCM Brakes', labelVi: 'Phanh Gốm 420mm', anchor: [-m.wheelbaseHalf, m.tireRadius + 0.05, m.frontTrackHalf + 0.18] },
    { id: 'battery', labelEn: '800V Solid-State Pack', labelVi: 'Khối Pin Thể Rắn 800V', anchor: [0.08, m.floorY + 0.22, m.waistHalfWidth * 0.96] },
  ];
}

export const VeloxStage3D = memo(function VeloxStage3D({
  spec,
  theme,
  lang,
  cameraPreset,
  autoRotate,
  xrayMode,
  headlightsOn,
  spoilerDeployed,
  openDoors,
  windTunnelOn,
  rollingSpeedKmh,
  driveMode,
  downforceKg,
  powerDrawKw,
  lightingEnv,
  driveModeActive,
  hotspotsEnabled,
  guidedTourActive = false,
  resetSignal = 0,
  zoomDeltaSeq,
  fpsHudRef,
  onHotspotAction,
  onChangeDriveMode,
  onGuidedTourActiveChange,
  onToggleHeadlights,
  onToggleDoors,
  onCaptureReady,
  onFpsTelemetry,
  onStageContextReady,
}: VeloxStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const [driveCameraMode, setDriveCameraMode] = useState<DriveCameraMode>('chase');
  const [cabinAmbient, setCabinAmbient] = useState<CabinAmbientId>('cobalt');
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [hoveredHotspot, setHoveredHotspot] = useState<HotspotId | null>(null);
  const [guidedTourStopIndex, setGuidedTourStopIndex] = useState(0);
  const [pitCrewUiState, setPitCrewUiState] = useState<{
    activePhase: PitCrewPhaseId;
    autoCycle: boolean;
  }>(() => ({
    activePhase: 'engineer-brief',
    autoCycle: true,
  }));
  const [driveTelemetry, setDriveTelemetry] = useState<DrivePhysicsState>(() =>
    createInitialDriveState('taycan-turbo-gt'),
  );
  const [activePedals, setActivePedals] = useState<PedalState>({
    throttle: false,
    brake: false,
    left: false,
    right: false,
    boost: false,
  });

  const speedElRef = useRef<HTMLSpanElement | null>(null);
  const zeroTo100ElRef = useRef<HTMLElement | null>(null);
  const gCircleElRef = useRef<SVGCircleElement | null>(null);
  const gTextElRef = useRef<HTMLSpanElement | null>(null);
  const powerModeElRef = useRef<HTMLSpanElement | null>(null);
  const powerValElRef = useRef<HTMLSpanElement | null>(null);
  const powerBarElRef = useRef<HTMLDivElement | null>(null);
  const discTempElRef = useRef<HTMLSpanElement | null>(null);
  const wingBadgeElRef = useRef<HTMLSpanElement | null>(null);
  const arLongGElRef = useRef<HTMLSpanElement | null>(null);
  const arPowerElRef = useRef<HTMLSpanElement | null>(null);
  const deltaReadoutElRef = useRef<HTMLSpanElement | null>(null);
  const raceDistElRef = useRef<HTMLSpanElement | null>(null);
  const ghostProgressElRef = useRef<HTMLDivElement | null>(null);
  const playerProgressElRef = useRef<HTMLDivElement | null>(null);
  const boostFillElRef = useRef<HTMLSpanElement | null>(null);

  const driveHudDomRefs: DriveHudDomRefs = useMemo(
    () => ({
      speedEl: speedElRef,
      zeroTo100El: zeroTo100ElRef,
      gCircleEl: gCircleElRef,
      gTextEl: gTextElRef,
      powerModeEl: powerModeElRef,
      powerValEl: powerValElRef,
      powerBarEl: powerBarElRef,
      discTempEl: discTempElRef,
      wingBadgeEl: wingBadgeElRef,
      arLongGEl: arLongGElRef,
      arPowerEl: arPowerElRef,
      deltaReadoutEl: deltaReadoutElRef,
      raceDistEl: raceDistElRef,
      ghostProgressEl: ghostProgressElRef,
      playerProgressEl: playerProgressElRef,
      boostFillEl: boostFillElRef,
    }),
    [],
  );

  const hoverCalloutRef = useRef<HTMLButtonElement | null>(null);
  const hoveredHotspotRef = useRef<HotspotId | null>(null);

  const carContainerRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const dynamicRefs = useRef<DynamicCarRefs | null>(null);
  const lightingRefs = useRef<LightingRefs | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const oledControllerRef = useRef<CockpitOledController | null>(null);
  const trackControllerRef = useRef<DriveTrackController | null>(null);
  const trackLoadingRef = useRef(false);
  const pitCrewSystemRef = useRef<LivingPitCrewController | null>(null);
  const pitCrewDirectorRef = useRef<PitCrewDirectorState>(
    createInitialPitCrewState('engineer-brief', true),
  );
  const guidedTourStateRef = useRef<GuidedTourState>(createInitialGuidedTourState(false));
  const guidedTourSampleRef = useRef<GuidedTourPoseSample>({
    yaw: CAMERA_PRESETS.hero.yaw,
    pitch: CAMERA_PRESETS.hero.pitch,
    radius: CAMERA_PRESETS.hero.radius,
    lookX: CAMERA_PRESETS.hero.lookAt[0],
    lookY: CAMERA_PRESETS.hero.lookAt[1],
    lookZ: CAMERA_PRESETS.hero.lookAt[2],
    stopIndex: 0,
    stopId: 'nose-aero',
    stopProgress: 0,
    isGliding: false,
    openDoorsHint: false,
    spoilerHint: false,
  });
  const triggerPhaseRenderRef = useRef<((phase: PitCrewPhaseId) => void) | null>(null);
  const triggerTourRenderRef = useRef<(() => void) | null>(null);
  const pitCameraPinnedRef = useRef(false);
  const baseCaliperEmissiveHexRef = useRef<string>(spec.caliper.emissiveHex);
  const builtGeometryKeyRef = useRef<string>('');
  const builtModelIdRef = useRef<ModelId | null>(null);
  const isExternalPausedRef = useRef(false);
  const pbrPackRef = useRef<VeloxPbrTexturePack | null>(null);
  const synthRef = useRef<EvHarmonicSynth | null>(null);
  const rotorTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const forgedCarbonTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const contactShadowTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const invalidateShadowsRef = useRef<() => void>(() => {});

  const deferredSpec = useDeferredValue(spec);

  const specRef = useRef(spec);
  const themeRef = useRef(theme);
  const autoRotateRef = useRef(autoRotate);
  const xrayModeRef = useRef(xrayMode);
  const headlightsRef = useRef(headlightsOn);
  const spoilerRef = useRef(spoilerDeployed);
  const openDoorsRef = useRef(openDoors);
  const windTunnelRef = useRef(windTunnelOn);
  const rollingSpeedRef = useRef(rollingSpeedKmh);
  const driveModeRef = useRef(driveMode);
  const cameraPresetRef = useRef(cameraPreset);
  const driveModeActiveRef = useRef(driveModeActive);
  const driveCameraModeRef = useRef<DriveCameraMode>(driveCameraMode);
  const hotspotsEnabledRef = useRef(hotspotsEnabled);
  const cabinAmbientRef = useRef<CabinAmbientId>(cabinAmbient);
  const audioEnabledRef = useRef(audioEnabled);
  const isVisibleRef = useRef(true);
  const reducedMotionRef = useRef(false);
  const fpsHudRefLatest = useRef(fpsHudRef);
  const onCaptureReadyRef = useRef(onCaptureReady);
  const onHotspotActionRef = useRef(onHotspotAction);
  const onGuidedTourActiveChangeRef = useRef(onGuidedTourActiveChange);
  const onFpsTelemetryRef = useRef(onFpsTelemetry);
  const onStageContextReadyRef = useRef(onStageContextReady);

  const driveStateRef = useRef<DrivePhysicsState>(createInitialDriveState('taycan-turbo-gt'));
  const raceAutoThrottleRef = useRef(false);
  const keyInputRef = useRef({
    throttle: false,
    brake: false,
    handbrake: false,
    left: false,
    right: false,
    boost: false,
  });
  const pedalInputRef = useRef<PedalState>({
    throttle: false,
    brake: false,
    left: false,
    right: false,
    boost: false,
  });

  const modelHotspots = useMemo(() => getModelHotspots(spec.model.id), [spec.model.id]);
  const modelHotspotsRef = useRef(modelHotspots);

  const orbitRef = useRef<OrbitState>({
    targetYaw: CAMERA_PRESETS.hero.yaw,
    targetPitch: CAMERA_PRESETS.hero.pitch,
    targetRadius: CAMERA_PRESETS.hero.radius,
    targetLookX: CAMERA_PRESETS.hero.lookAt[0],
    targetLookY: CAMERA_PRESETS.hero.lookAt[1],
    targetLookZ: CAMERA_PRESETS.hero.lookAt[2],
    currentYaw: CAMERA_PRESETS.hero.yaw,
    currentPitch: CAMERA_PRESETS.hero.pitch,
    currentRadius: CAMERA_PRESETS.hero.radius,
    currentLookX: CAMERA_PRESETS.hero.lookAt[0],
    currentLookY: CAMERA_PRESETS.hero.lookAt[1],
    currentLookZ: CAMERA_PRESETS.hero.lookAt[2],
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => { specRef.current = spec; }, [spec]);
  useEffect(() => { themeRef.current = theme; }, [theme]);
  useEffect(() => { modelHotspotsRef.current = modelHotspots; }, [modelHotspots]);
  useEffect(() => { fpsHudRefLatest.current = fpsHudRef; }, [fpsHudRef]);
  useEffect(() => { onCaptureReadyRef.current = onCaptureReady; }, [onCaptureReady]);
  useEffect(() => { onHotspotActionRef.current = onHotspotAction; }, [onHotspotAction]);
  useEffect(() => { onGuidedTourActiveChangeRef.current = onGuidedTourActiveChange; }, [onGuidedTourActiveChange]);
  useEffect(() => { onFpsTelemetryRef.current = onFpsTelemetry; }, [onFpsTelemetry]);
  useEffect(() => { onStageContextReadyRef.current = onStageContextReady; }, [onStageContextReady]);

  useEffect(() => {
    return subscribeReducedMotion((reduced) => {
      reducedMotionRef.current = reduced;
    });
  }, []);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (autoRotate) pitCameraPinnedRef.current = false;
  }, [autoRotate]);
  useEffect(() => {
    xrayModeRef.current = xrayMode;
    const dyn = dynamicRefs.current;
    if (dyn && !driveModeActiveRef.current) {
      dyn.paintMat.uniforms.uXrayMix.value = xrayMode ? 1.0 : 0.0;
      dyn.paintMat.transparent = xrayMode;
      dyn.paintMat.depthWrite = !xrayMode;
      dyn.paintMat.needsUpdate = true;
      dyn.canopyGroup.position.y = xrayMode ? 0.34 : 0.0;
      dyn.glassMat.opacity = xrayMode ? 0.2 : 0.87;
      dyn.underbodyMesh.visible = !xrayMode;
      dyn.xrayChassisGroup.visible = xrayMode;
      dyn.xrayWireGroup.visible = xrayMode;
      dyn.windTunnelGroup.visible = xrayMode || windTunnelRef.current;
    }
    invalidateShadowsRef.current();
  }, [xrayMode]);
  useEffect(() => { headlightsRef.current = headlightsOn; }, [headlightsOn]);
  useEffect(() => { spoilerRef.current = spoilerDeployed; invalidateShadowsRef.current(); }, [spoilerDeployed]);
  useEffect(() => { openDoorsRef.current = openDoors; invalidateShadowsRef.current(); }, [openDoors]);
  useEffect(() => { windTunnelRef.current = windTunnelOn; }, [windTunnelOn]);
  useEffect(() => { rollingSpeedRef.current = rollingSpeedKmh; }, [rollingSpeedKmh]);
  useEffect(() => { driveModeRef.current = driveMode; }, [driveMode]);
  useEffect(() => { driveCameraModeRef.current = driveCameraMode; }, [driveCameraMode]);

  useEffect(() => {
    driveModeActiveRef.current = driveModeActive;
    invalidateShadowsRef.current();
    if (driveModeActive) {
      hoveredHotspotRef.current = null;
      setHoveredHotspot(null);
      if (guidedTourStateRef.current.active) {
        guidedTourStateRef.current = stopGuidedTour(guidedTourStateRef.current);
        onGuidedTourActiveChangeRef.current?.(false);
      }
      if (!trackControllerRef.current && !trackLoadingRef.current && sceneRef.current) {
        trackLoadingRef.current = true;
        void import('../scene/driveTrackEnvironment')
          .then(({ createDriveTrackEnvironment }) => {
            trackLoadingRef.current = false;
            const sc = sceneRef.current;
            if (!sc || trackControllerRef.current) return;
            const ctrl = createDriveTrackEnvironment();
            trackControllerRef.current = ctrl;
            sc.add(ctrl.root);
            invalidateShadowsRef.current();
          })
          .catch(() => {
            trackLoadingRef.current = false;
          });
      }
    } else {
      raceAutoThrottleRef.current = false;
      const fresh = createInitialDriveState(driveStateRef.current.raceRivalId);
      driveStateRef.current = fresh;
      setDriveTelemetry(fresh);
      setDriveCameraMode('chase');
      driveCameraModeRef.current = 'chase';
      synthRef.current?.stop();
    }
  }, [driveModeActive]);

  useEffect(() => {
    if (guidedTourActive && !driveModeActiveRef.current) {
      if (!guidedTourStateRef.current.active) {
        const o = orbitRef.current;
        const next = startGuidedTour(
          guidedTourStateRef.current,
          {
            yaw: o.currentYaw,
            pitch: o.currentPitch,
            radius: o.currentRadius,
            lookX: o.currentLookX,
            lookY: o.currentLookY,
            lookZ: o.currentLookZ,
          },
          0,
        );
        guidedTourStateRef.current = next;
        pitCameraPinnedRef.current = false;
        setGuidedTourStopIndex(next.stopIndex);
        triggerTourRenderRef.current?.();
      }
    } else if (!guidedTourActive && guidedTourStateRef.current.active) {
      guidedTourStateRef.current = stopGuidedTour(guidedTourStateRef.current);
    }
  }, [guidedTourActive]);

  useEffect(() => {
    hotspotsEnabledRef.current = hotspotsEnabled;
    if (!hotspotsEnabled) {
      hoveredHotspotRef.current = null;
      setHoveredHotspot(null);
    }
  }, [hotspotsEnabled]);

  useEffect(() => {
    if (!zoomDeltaSeq || zoomDeltaSeq.seq <= 0) return;
    orbitRef.current.targetRadius = Math.max(
      2.05,
      Math.min(8.4, orbitRef.current.targetRadius + zoomDeltaSeq.delta),
    );
  }, [zoomDeltaSeq]);

  useEffect(() => {
    cabinAmbientRef.current = cabinAmbient;
    const preset =
      CABIN_AMBIENT_PRESETS.find((p) => p.id === cabinAmbient) ?? CABIN_AMBIENT_PRESETS[0];
    const dyn = dynamicRefs.current;
    if (dyn) {
      dyn.cabinAmbientMat.color.setHex(preset.lightHex);
      dyn.cabinAmbientMat.emissive.setHex(preset.lightHex);
    }
  }, [cabinAmbient]);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
    if (!synthRef.current) synthRef.current = new EvHarmonicSynth();
    const synth = synthRef.current;
    const canPlayNow = shouldRunRafLoop({
      isVisible: isVisibleRef.current,
      isDocumentHidden: typeof document !== 'undefined' ? document.hidden : false,
      isPaused: isExternalPausedRef.current,
    });
    synth.setExternalPaused(!canPlayNow);
    if (audioEnabled) {
      synth.setMuted(false);
      synth.start();
      const s = driveModeActiveRef.current ? driveStateRef.current.speedKmh : rollingSpeedRef.current;
      synth.updateTelemetry(s, driveModeActiveRef.current ? Math.abs(driveStateRef.current.longitudinalG) : 0.15);
    } else {
      synth.stop();
    }
  }, [audioEnabled]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    pitCameraPinnedRef.current = false;
    const preset = CAMERA_PRESETS[cameraPreset] ?? CAMERA_PRESETS.hero;
    orbitRef.current.targetYaw = preset.yaw;
    orbitRef.current.targetPitch = preset.pitch;
    orbitRef.current.targetRadius = preset.radius;
    orbitRef.current.targetLookX = preset.lookAt[0];
    orbitRef.current.targetLookY = preset.lookAt[1];
    orbitRef.current.targetLookZ = preset.lookAt[2];
  }, [cameraPreset]);

  useEffect(() => {
    if (driveModeActive) return;
    const ctrl = oledControllerRef.current;
    if (!ctrl) return;
    const preset =
      CABIN_AMBIENT_PRESETS.find((p) => p.id === cabinAmbient) ?? CABIN_AMBIENT_PRESETS[0];
    const isAwd = spec.model.id !== 'urbans';
    const frontTorquePct = !isAwd ? 0 : driveMode === 'track' ? 44 : driveMode === 'sport' ? 40 : 30;
    ctrl.update({
      speedKmh: rollingSpeedKmh,
      batterySocPct: Math.max(64, Math.round(92 - (rollingSpeedKmh / 260) * 8)),
      frontTorquePct,
      rearTorquePct: 100 - frontTorquePct,
      driveMode,
      downforceKg,
      powerKw: powerDrawKw,
      modelCode: spec.model.code,
      ambientHex: preset.hex,
    });
  }, [driveModeActive, cabinAmbient, rollingSpeedKmh, driveMode, downforceKg, powerDrawKw, spec.model.code, spec.model.id]);

  const syncVisualPedals = useCallback(() => {
    const k = keyInputRef.current;
    const p = pedalInputRef.current;
    setActivePedals({
      throttle: k.throttle || p.throttle || raceAutoThrottleRef.current,
      brake: k.brake || k.handbrake || p.brake,
      left: k.left || p.left,
      right: k.right || p.right,
      boost: k.boost || p.boost,
    });
  }, []);

  useEffect(() => {
    if (!driveModeActive) return;
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };
    const handleKey = (e: KeyboardEvent, down: boolean) => {
      if (isEditableTarget(e.target)) return;
      let handled = true;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': keyInputRef.current.throttle = down; break;
        case 'KeyS':
        case 'ArrowDown':
          keyInputRef.current.brake = down;
          if (down) raceAutoThrottleRef.current = false;
          break;
        case 'Space':
          keyInputRef.current.handbrake = down;
          if (down) raceAutoThrottleRef.current = false;
          break;
        case 'KeyA':
        case 'ArrowLeft': keyInputRef.current.left = down; break;
        case 'KeyD':
        case 'ArrowRight': keyInputRef.current.right = down; break;
        case 'ShiftLeft':
        case 'ShiftRight': keyInputRef.current.boost = down; break;
        default: handled = false;
      }
      if (handled) {
        if (down && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
          e.preventDefault();
        }
        syncVisualPedals();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => handleKey(e, true);
    const onKeyUp = (e: KeyboardEvent) => handleKey(e, false);
    const onBlur = () => {
      keyInputRef.current = { throttle: false, brake: false, handbrake: false, left: false, right: false, boost: false };
      syncVisualPedals();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [driveModeActive, syncVisualPedals]);

  const handlePedalChange = useCallback((key: keyof PedalState, pressed: boolean) => {
    pedalInputRef.current[key] = pressed;
    if (key === 'brake' && pressed) raceAutoThrottleRef.current = false;
    syncVisualPedals();
  }, [syncVisualPedals]);

  const handleSelectRival = useCallback((rivalId: DriveGhostRivalId) => {
    const next = { ...driveStateRef.current, raceRivalId: rivalId };
    driveStateRef.current = next;
    setDriveTelemetry(next);
  }, []);

  const handleStartGhostRace = useCallback(() => {
    const staged = startGhostDragRace(driveStateRef.current, driveStateRef.current.raceRivalId, 3.0);
    driveStateRef.current = staged;
    raceAutoThrottleRef.current = true;
    setDriveTelemetry(staged);
    syncVisualPedals();
  }, [syncVisualPedals]);

  const handleResetDrive = useCallback(() => {
    raceAutoThrottleRef.current = false;
    const fresh = resetToFreeDrive(driveStateRef.current.raceRivalId);
    driveStateRef.current = fresh;
    setDriveTelemetry(fresh);
    syncVisualPedals();
  }, [syncVisualPedals]);

  useEffect(() => {
    if (resetSignal <= 0) return;
    if (driveModeActiveRef.current) {
      handleResetDrive();
      return;
    }
    const preset = CAMERA_PRESETS.hero;
    orbitRef.current.targetYaw = preset.yaw;
    orbitRef.current.targetPitch = preset.pitch;
    orbitRef.current.targetRadius = preset.radius;
    orbitRef.current.targetLookX = preset.lookAt[0];
    orbitRef.current.targetLookY = preset.lookAt[1];
    orbitRef.current.targetLookZ = preset.lookAt[2];
  }, [resetSignal, handleResetDrive]);

  const handleToggleDriveCamera = useCallback(() => {
    setDriveCameraMode((prev) => (prev === 'chase' ? 'cockpit' : 'chase'));
  }, []);
  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => !prev);
  }, []);

  const handleSelectPitPhase = useCallback((phase: PitCrewPhaseId) => {
    if (guidedTourStateRef.current.active) {
      guidedTourStateRef.current = stopGuidedTour(guidedTourStateRef.current);
      onGuidedTourActiveChangeRef.current?.(false);
    }
    const next = selectPitCrewPhase(pitCrewDirectorRef.current, phase, false);
    pitCrewDirectorRef.current = next;
    setPitCrewUiState({ activePhase: next.activePhase, autoCycle: next.autoCycle });
    if (!driveModeActiveRef.current && cameraPresetRef.current !== 'cockpit') {
      const hint = getPitCrewChoreographyTargets(phase).cameraHint;
      const heroLook = CAMERA_PRESETS.hero.lookAt;
      orbitRef.current.targetYaw = hint.yaw;
      orbitRef.current.targetPitch = hint.pitch;
      orbitRef.current.targetRadius = hint.radius;
      orbitRef.current.targetLookX = heroLook[0];
      orbitRef.current.targetLookY = heroLook[1];
      orbitRef.current.targetLookZ = heroLook[2];
      pitCameraPinnedRef.current = true;
    }
    triggerPhaseRenderRef.current?.(phase);
    invalidateShadowsRef.current();
  }, []);

  const handleTogglePitAutoCycle = useCallback(() => {
    const next = togglePitCrewAutoCycle(pitCrewDirectorRef.current);
    pitCrewDirectorRef.current = next;
    setPitCrewUiState({ activePhase: next.activePhase, autoCycle: next.autoCycle });
    if (next.autoCycle) {
      pitCameraPinnedRef.current = false;
    }
  }, []);

  const handleSelectTourStop = useCallback((stopIndex: number) => {
    const o = orbitRef.current;
    const next = jumpToGuidedTourStop(guidedTourStateRef.current, stopIndex, {
      yaw: o.currentYaw,
      pitch: o.currentPitch,
      radius: o.currentRadius,
      lookX: o.currentLookX,
      lookY: o.currentLookY,
      lookZ: o.currentLookZ,
    });
    guidedTourStateRef.current = next;
    pitCameraPinnedRef.current = false;
    setGuidedTourStopIndex(next.stopIndex);
    onGuidedTourActiveChangeRef.current?.(true);
    triggerTourRenderRef.current?.();
  }, []);

  const handleExitGuidedTour = useCallback(() => {
    guidedTourStateRef.current = stopGuidedTour(guidedTourStateRef.current);
    onGuidedTourActiveChangeRef.current?.(false);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }
    rendererRef.current = renderer;

    const isSwiftShader = detectSwiftShader(renderer);
    const isIntegratedGpu = !isSwiftShader && detectIntegratedGpu(renderer);
    const renderTier = isSwiftShader ? 'balanced-swiftshader' : 'high-hardware';
    const maxDpr = isSwiftShader ? 0.78 : isIntegratedGpu ? 1.25 : 1.5;
    let adaptiveDprScale = 1.0;
    let currentDpr = 1.0;
    let slowGpuFrames = 0;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isSwiftShader ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const invalidateShadows = () => { renderer.shadowMap.needsUpdate = true; };
    invalidateShadowsRef.current = invalidateShadows;

    const oledCtrl = createCockpitOledController();
    oledControllerRef.current = oledCtrl;

    const pbrPack = createVeloxPbrTexturePack();
    pbrPackRef.current = pbrPack;

    const rotorTex = createBrakeRotorTexture();
    rotorTextureRef.current = rotorTex;

    const forgedCarbonTex = createForgedCarbonTexture();
    forgedCarbonTextureRef.current = forgedCarbonTex;

    const contactShadowTex = createSoftContactShadowTexture();
    contactShadowTextureRef.current = contactShadowTex;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.dataset.testid = 'velox-webgl-canvas';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(
      33,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      260,
    );

    const L = buildShowroomStageRig(renderer, scene, isSwiftShader);
    lightingRefs.current = L;

    const carContainer = new THREE.Group();
    carContainerRef.current = carContainer;
    scene.add(carContainer);

    // Strictly lazy-load heavy Living Pit Crew actors sub-builder so first hero car frame paints immediately
    void import('../scene/livingPitCrewActors')
      .then(({ createLivingPitCrewSystem }) => {
        if (isDisposed) return;
        const loadedPitCrew = createLivingPitCrewSystem(specRef.current.model.id);
        pitCrewSystemRef.current = loadedPitCrew;
        scene.add(loadedPitCrew.root);
        loadedPitCrew.snapToPhase(pitCrewDirectorRef.current.activePhase, 1.0);
        loadedPitCrew.update({
          phase: pitCrewDirectorRef.current.activePhase,
          dtSec: 0.016,
          elapsed,
          windTunnelExternal: !driveModeActiveRef.current && windTunnelRef.current,
          isDriveMode: driveModeActiveRef.current,
          isLightTheme: themeRef.current === 'light',
          reducedMotion: reducedMotionRef.current,
        });
        invalidateShadowsRef.current();
        perfGuard.skipNextFrames(2);
        if (isSwiftShader && !driveModeActiveRef.current) {
          renderer.shadowMap.needsUpdate = true;
          renderer.render(scene, camera);
        } else {
          try {
            renderer.compile(scene, camera);
          } catch {
            // Ignore headless shader compile quirks
          }
        }
      })
      .catch(() => {
        // Non-fatal fallback: hypercar hero stage continues at 60 FPS
      });

    triggerPhaseRenderRef.current = (phase: PitCrewPhaseId) => {
      if (isDisposed || driveModeActiveRef.current) return;
      const crew = pitCrewSystemRef.current;
      if (isSwiftShader) {
        crew?.snapToPhase(phase, 1.0);
        const o = orbitRef.current;
        o.currentYaw = o.targetYaw;
        o.currentPitch = o.targetPitch;
        o.currentRadius = o.targetRadius;
        o.currentLookX = o.targetLookX;
        o.currentLookY = o.targetLookY;
        o.currentLookZ = o.targetLookZ;
        const horizontalR = o.currentRadius * Math.cos(o.currentPitch);
        camera.position.set(
          o.currentLookX + Math.sin(o.currentYaw) * horizontalR,
          o.currentLookY + Math.sin(o.currentPitch) * o.currentRadius,
          o.currentLookZ + Math.cos(o.currentYaw) * horizontalR,
        );
        camera.lookAt(o.currentLookX, o.currentLookY, o.currentLookZ);
        const eff = crew
          ? crew.update({
              phase,
              dtSec: 0.05,
              elapsed: elapsed + 0.35,
              windTunnelExternal: windTunnelRef.current,
              isDriveMode: false,
              isLightTheme: themeRef.current === 'light',
              reducedMotion: reducedMotionRef.current,
            })
          : NEUTRAL_PIT_EFFECT;
        const dynNow = dynamicRefs.current;
        if (dynNow) {
          dynNow.chassisPivot.position.y = 0.36 - eff.carStanceDropM;
          dynNow.chassisPivot.rotation.z = eff.carLaunchRakeRad;
          if (eff.carWingOverride || spoilerRef.current) {
            dynNow.spoilerGroup.position.y = dynNow.spoilerBaseY + 0.24;
            dynNow.spoilerGroup.rotation.z = 0.36 + eff.carWingAngleBoost;
          } else {
            dynNow.spoilerGroup.position.y = dynNow.spoilerBaseY;
            dynNow.spoilerGroup.rotation.z = 0.04;
          }
          if (eff.caliperAmberGlow > 0.01) {
            dynNow.caliperMat.emissive.setHex(0xff7a00);
            dynNow.caliperMat.emissiveIntensity = dynNow.baseCaliperEmissive + eff.caliperAmberGlow * 2.6;
          } else {
            dynNow.caliperMat.emissive.set(baseCaliperEmissiveHexRef.current);
            dynNow.caliperMat.emissiveIntensity = dynNow.baseCaliperEmissive;
          }
          dynNow.windTunnelGroup.visible = windTunnelRef.current || eff.aeroSmokeActive;
        }
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
      } else {
        crew?.snapToPhase(phase, 0.22);
      }
    };

    triggerTourRenderRef.current = () => {
      if (isDisposed || driveModeActiveRef.current || !guidedTourStateRef.current.active) return;
      if (isSwiftShader) {
        perfGuard.skipNextFrames(2);
        const curTour = guidedTourStateRef.current;
        const snappedState: GuidedTourState = {
          ...curTour,
          stopElapsedSec: Math.max(curTour.stopElapsedSec, 1.9),
        };
        guidedTourStateRef.current = snappedState;
        const sample = sampleGuidedTourPose(snappedState, guidedTourSampleRef.current);
        const o = orbitRef.current;
        o.targetYaw = o.currentYaw = sample.yaw;
        o.targetPitch = o.currentPitch = sample.pitch;
        o.targetRadius = o.currentRadius = sample.radius;
        o.targetLookX = o.currentLookX = sample.lookX;
        o.targetLookY = o.currentLookY = sample.lookY;
        o.targetLookZ = o.currentLookZ = sample.lookZ;
        const horizontalR = o.currentRadius * Math.cos(o.currentPitch);
        camera.position.set(
          o.currentLookX + Math.sin(o.currentYaw) * horizontalR,
          o.currentLookY + Math.sin(o.currentPitch) * o.currentRadius,
          o.currentLookZ + Math.cos(o.currentYaw) * horizontalR,
        );
        camera.lookAt(o.currentLookX, o.currentLookY, o.currentLookZ);
        const dynNow = dynamicRefs.current;
        if (dynNow) {
          const wantDoors = openDoorsRef.current || sample.openDoorsHint;
          dynNow.leftDoorPivot.rotation.x = wantDoors ? 1.85 : 0.0;
          dynNow.rightDoorPivot.rotation.x = wantDoors ? -1.85 : 0.0;
          dynNow.doorStruts.forEach((strut) => { strut.visible = wantDoors; });
          dynNow.doorShellMeshes.forEach((mesh) => { mesh.visible = wantDoors; });
          if (sample.spoilerHint || spoilerRef.current) {
            dynNow.spoilerGroup.position.y = dynNow.spoilerBaseY + 0.22;
            dynNow.spoilerGroup.rotation.z = 0.34;
          }
        }
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
      }
    };

    const getBaseShowroomFov = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      return aspect < 1.05 ? 54 : aspect < 1.38 ? 42 : 34;
    };

    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    let resizeRafId = 0;
    let cachedDomRect = renderer.domElement.getBoundingClientRect();
    const refreshDomRect = () => {
      if (!isDisposed) {
        cachedDomRect = renderer.domElement.getBoundingClientRect();
      }
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      currentDpr = Math.max(0.72, Math.min(window.devicePixelRatio || 1, maxDpr) * adaptiveDprScale);
      if (w === lastW && h === lastH && currentDpr === lastDpr) {
        refreshDomRect();
        return;
      }
      lastW = w;
      lastH = h;
      lastDpr = currentDpr;
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (!driveModeActiveRef.current) {
        camera.fov = getBaseShowroomFov();
      }
      camera.updateProjectionMatrix();
      cachedDomRect = renderer.domElement.getBoundingClientRect();
      invalidateShadows();
    };
    handleResize();
    try {
      renderer.compile(scene, camera);
    } catch {
      // Ignore headless shader compile quirks
    }

    const resizeObserver = new ResizeObserver(() => {
      if (resizeRafId === 0) {
        resizeRafId = window.requestAnimationFrame(() => {
          resizeRafId = 0;
          handleResize();
        });
      }
    });
    resizeObserver.observe(container);

    const perfGuard = new ClientPerfTelemetryGuard({
      skipFirstN: 2,
      windowSize: 16,
      domUpdateStride: 2,
      tierLabel: isSwiftShader ? 'SW' : 'GPU',
    });
    if (fpsHudRefLatest.current?.current) {
      perfGuard.bindElement(fpsHudRefLatest.current.current);
    }

    invalidateShadowsRef.current = () => {
      renderer.shadowMap.needsUpdate = true;
      if (!perfGuard.getSnapshot().warmingUp) {
        perfGuard.skipNextFrames(2);
      }
    };

    const gl = renderer.getContext();
    const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? gl : null;
    let activeFence: WebGLSync | null = null;
    let fenceDeferCount = 0;
    let scrollingUntilMs = 0;
    let isExternalPaused = false;

    let rafId = 0;
    let paceTimerId = 0;
    let isDisposed = false;
    let elapsed = 0;
    let renderedFrames = 0;
    let lastTimestamp = performance.now();
    let lastOledSyncMs = 0;
    let lastHoverRaycastMs = 0;
    let lastMetricsInspectMs = 0;

    let scheduleOrPause = () => {};

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
        scheduleOrPause();
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    onCaptureReadyRef.current?.(() => {
      try {
        renderer.render(scene, camera);
        return renderer.domElement;
      } catch {
        return null;
      }
    });

    onStageContextReadyRef.current?.({
      scene,
      renderer,
      keyLight: L.keyLight,
      container,
      getPerfSnapshot: () => perfGuard.getSnapshot(),
      invalidateShadows: invalidateShadowsRef.current,
    });

    const dom = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const resolveHitHotspot = (hit: THREE.Intersection): HotspotId | null => {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        const tag = cur.userData?.hotspotId as string | undefined;
        if (tag === 'doors' || tag === 'wing' || tag === 'brakes' || tag === 'lights' || tag === 'battery') {
          return tag;
        }
        if (tag === 'body-smart') {
          const lx = hit.point.x;
          if (lx < -1.45) return 'lights';
          if (lx > 1.45) return 'wing';
          if (hit.point.y < 0.34) return 'battery';
          return 'doors';
        }
        cur = cur.parent;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (driveModeActiveRef.current) return;
      pitCameraPinnedRef.current = false;
      if (guidedTourStateRef.current.active) {
        guidedTourStateRef.current = stopGuidedTour(guidedTourStateRef.current);
        onGuidedTourActiveChangeRef.current?.(false);
      }
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      downX = e.clientX;
      downY = e.clientY;
      refreshDomRect();
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (driveModeActiveRef.current) return;
      if (orbitRef.current.dragging) {
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        orbitRef.current.targetYaw -= dx * 0.0075;
        orbitRef.current.targetPitch = Math.max(0.09, Math.min(1.24, orbitRef.current.targetPitch + dy * 0.0055));
        return;
      }

      if (!hotspotsEnabledRef.current || cameraPresetRef.current === 'cockpit') return;
      const now = performance.now();
      if (now - lastHoverRaycastMs < 50) return;
      lastHoverRaycastMs = now;

      const dyn = dynamicRefs.current;
      if (!dyn) return;
      const rect = cachedDomRect;
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(dyn.raycastTargets, true);
      const nextHover = hits.length > 0 ? resolveHitHotspot(hits[0]) : null;
      dom.style.cursor = nextHover ? 'pointer' : 'grab';
      if (hoveredHotspotRef.current !== nextHover) {
        hoveredHotspotRef.current = nextHover;
        setHoveredHotspot(nextHover);
      }
    };

    const onPointerLeave = () => {
      if (!orbitRef.current.dragging && hoveredHotspotRef.current !== null) {
        hoveredHotspotRef.current = null;
        setHoveredHotspot(null);
        dom.style.cursor = driveModeActiveRef.current ? 'default' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasDragging = orbitRef.current.dragging;
      orbitRef.current.dragging = false;
      dom.style.cursor = driveModeActiveRef.current ? 'default' : 'grab';
      if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId);
      if (!wasDragging || driveModeActiveRef.current) return;

      const dragDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const dyn = dynamicRefs.current;
      if (dragDist < 5 && dyn && onHotspotActionRef.current) {
        const rect = dom.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(dyn.raycastTargets, true);
        if (hits.length > 0) {
          const hsId = resolveHitHotspot(hits[0]);
          if (hsId) onHotspotActionRef.current(hsId);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      if (driveModeActiveRef.current) return;
      const step = Math.sign(e.deltaY) * 0.36;
      orbitRef.current.targetRadius = Math.max(2.05, Math.min(8.4, orbitRef.current.targetRadius + step));
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    let currentCamX = 6.2;
    let currentCamY = 2.05;
    let currentCamZ = 0;
    let currentFov = 33;
    const projVec = new THREE.Vector3();
    const coldRotorColor = new THREE.Color(0x991b1b);
    const hotRotorColor = new THREE.Color(0xff5e00);
    const moltenRotorColor = new THREE.Color(0xff9e2c);
    let lastCaliperHex = baseCaliperEmissiveHexRef.current;
    const baseCaliperEmissiveColor = new THREE.Color(lastCaliperHex);
    const amberLaunchCaliperColor = new THREE.Color(0xff7a00);

    let cachedSceneSummary: SceneInspectionSummary = {
      shaderCount: 5,
      pbrTexCount: 16,
      walkedTris: 42000,
      hasCaster: true,
      losRatio: 1.0,
    };

    let lastPublishedPhase = driveStateRef.current.racePhase;
    let lastPublishedCountdown = Math.ceil(driveStateRef.current.countdownSec);
    let lastPublishedWinner = driveStateRef.current.raceWinner;
    let lastBoundFpsEl: HTMLSpanElement | null = fpsHudRefLatest.current?.current ?? null;

    const animate = (nowMs: number) => {
      rafId = 0;
      paceTimerId = 0;
      if (
        isDisposed ||
        !shouldRunRafLoop({
          isVisible: isVisibleRef.current,
          isDocumentHidden: document.hidden,
          isPaused: isExternalPaused,
        })
      ) {
        perfGuard.setPaused(true);
        onFpsTelemetryRef.current?.({ fps: 0, frameMs: 0, paused: true });
        return;
      }

      const isDrive = driveModeActiveRef.current;

      // 220ms passive wheel/scroll burst GPU yield
      if (nowMs < scrollingUntilMs && renderedFrames >= 6 && !isDrive) {
        lastTimestamp = nowMs;
        paceTimerId = window.setTimeout(() => {
          paceTimerId = 0;
          if (!isDisposed) rafId = window.requestAnimationFrame(animate);
        }, 65);
        return;
      }

      // Non-blocking WebGL2 fenceSync pacing guard so SwiftShader/GPU never backs up event loop
      if (gl2 && activeFence) {
        const status = gl2.clientWaitSync(activeFence, gl2.SYNC_FLUSH_COMMANDS_BIT, 0);
        if (status === gl2.TIMEOUT_EXPIRED && fenceDeferCount < 2 && renderedFrames >= 3) {
          fenceDeferCount += 1;
          paceTimerId = window.setTimeout(() => {
            paceTimerId = 0;
            if (!isDisposed) rafId = window.requestAnimationFrame(animate);
          }, isSwiftShader ? 45 : 16);
          return;
        }
        gl2.deleteSync(activeFence);
        activeFence = null;
        fenceDeferCount = 0;
      }

      const rawDtMs = nowMs - lastTimestamp;
      if (!isSwiftShader && renderedFrames > 8 && rawDtMs > 0 && rawDtMs < 250) {
        if (rawDtMs > 24) {
          slowGpuFrames += 1;
          if (slowGpuFrames >= 6 && adaptiveDprScale > 0.72) {
            adaptiveDprScale = adaptiveDprScale > 0.9 ? 0.82 : 0.72;
            slowGpuFrames = 0;
            handleResize();
          }
        } else if (slowGpuFrames > 0) {
          slowGpuFrames -= 1;
        }
      }

      const curFpsEl = fpsHudRefLatest.current?.current ?? null;
      if (curFpsEl !== lastBoundFpsEl) {
        lastBoundFpsEl = curFpsEl;
        perfGuard.bindElement(curFpsEl);
      }
      perfGuard.setPaused(false);
      perfGuard.beginFrame(performance.now());

      const dtSec = clampFrameDelta(nowMs, lastTimestamp, 0.05);
      const wallDtSec = dtSec;
      lastTimestamp = nowMs;

      const reducedMotion = reducedMotionRef.current;
      elapsed += dtSec * (reducedMotion ? 0.45 : 1.5);

      const dyn = dynamicRefs.current;
      const isCockpitPov = isDrive
        ? driveCameraModeRef.current === 'cockpit'
        : cameraPresetRef.current === 'cockpit';

      let driveState = driveStateRef.current;
      if (isDrive) {
        const k = keyInputRef.current;
        const p = pedalInputRef.current;
        const userBraking = k.brake || k.handbrake || p.brake;
        if (raceAutoThrottleRef.current && driveState.racePhase === 'finished') {
          raceAutoThrottleRef.current = false;
        }
        const controls = {
          throttle: k.throttle || p.throttle || (raceAutoThrottleRef.current && !userBraking) ? 1 : 0,
          brake: k.brake || p.brake ? 1 : 0,
          steer: (k.right || p.right ? 1 : 0) - (k.left || p.left ? 1 : 0),
          handbrake: k.handbrake,
          boost: k.boost || p.boost,
        };

        const subStepMax = 1 / 48;
        let remaining = wallDtSec;
        while (remaining > 0.0001) {
          const stepDt = Math.min(subStepMax, remaining);
          driveState = stepDrivePhysics(driveState, controls, specRef.current, driveModeRef.current, stepDt);
          remaining -= stepDt;
        }
        driveStateRef.current = driveState;
        carContainer.position.set(0, 0, driveState.lateralOffsetM);

        const rival = DRIVE_GHOST_RIVALS[driveState.raceRivalId];
        trackControllerRef.current?.update(driveState, wallDtSec, elapsed, rival.accentHex, true, true);

        if (audioEnabledRef.current && synthRef.current) {
          synthRef.current.updateTelemetry(driveState.speedKmh, Math.abs(driveState.longitudinalG));
        }

        const speedNorm = Math.min(1, driveState.speedKmh / 320);
        const hiSpeedVib = driveState.speedKmh > 200 ? Math.pow((driveState.speedKmh - 200) / 120, 1.8) * 0.018 : 0;
        const vibY = Math.sin(elapsed * 46) * hiSpeedVib;
        const vibZ = Math.cos(elapsed * 39) * hiSpeedVib * 0.7;
        const camSmooth = frameDamping(9.5, dtSec);

        if (isCockpitPov) {
          const baseDashY = dyn?.dashBaseY ?? 0.873;
          const eyeY = (dyn?.canopyPeakY ?? 1.29) - 0.1;
          currentCamX += (0.34 - currentCamX) * Math.min(1, camSmooth * 1.9);
          currentCamY += (eyeY + vibY * 0.4 - driveState.chassisPitchRad * 0.22 - currentCamY) * Math.min(1, camSmooth * 1.9);
          currentCamZ += (driveState.lateralOffsetM + 0.165 + vibZ * 0.3 - currentCamZ) * Math.min(1, camSmooth * 1.9);
          camera.position.set(currentCamX, currentCamY, currentCamZ);
          camera.lookAt(-16.0, baseDashY + 0.22 + driveState.chassisPitchRad * 3.0, driveState.lateralOffsetM * 0.92 - driveState.steerAngleRad * 4.5);
          currentFov += (58 + speedNorm * 10 - currentFov) * camSmooth;
        } else {
          const isGhostRaceActive = driveState.racePhase !== 'free';
          const raceOffsetZ = isGhostRaceActive ? -0.75 : 0;
          const targetX = (isGhostRaceActive ? 6.45 : 5.85) + speedNorm * 1.3 + (driveState.boostActive ? 0.32 : 0);
          const targetY = (isGhostRaceActive ? 2.06 : 1.88) + speedNorm * 0.18 + vibY;
          const targetZ = driveState.lateralOffsetM * 0.72 + raceOffsetZ - driveState.steerAngleRad * 0.55 + vibZ;
          currentCamX += (targetX - currentCamX) * camSmooth;
          currentCamY += (targetY - currentCamY) * camSmooth;
          currentCamZ += (targetZ - currentCamZ) * camSmooth;
          camera.position.set(currentCamX, currentCamY, currentCamZ);
          camera.lookAt(isGhostRaceActive ? -9.5 : -6.5, 0.78, driveState.lateralOffsetM * 0.56 + (isGhostRaceActive ? -0.95 : 0));
          currentFov += ((isGhostRaceActive ? 46 : 42) + speedNorm * 14 - currentFov) * camSmooth;
        }

        if (Math.abs(camera.fov - currentFov) > 0.05) {
          camera.fov = currentFov;
          camera.updateProjectionMatrix();
        }

        syncDriveHudDomRefs(driveHudDomRefs, driveState, rival.shortName, isCockpitPov);

        if (nowMs - lastOledSyncMs > 120) {
          lastOledSyncMs = nowMs;
          const preset = CABIN_AMBIENT_PRESETS.find((cp) => cp.id === cabinAmbientRef.current) ?? CABIN_AMBIENT_PRESETS[0];
          const isAwd = specRef.current.model.id !== 'urbans';
          const frontPct = !isAwd ? 0 : driveModeRef.current === 'track' ? 44 : 36;
          oledCtrl.update({
            speedKmh: driveState.speedKmh,
            batterySocPct: Math.max(58, Math.round(92 - driveState.distanceM / 600)),
            frontTorquePct: frontPct,
            rearTorquePct: 100 - frontPct,
            driveMode: driveModeRef.current,
            downforceKg: Math.round(0.0085 * driveState.speedKmh * driveState.speedKmh),
            powerKw: Math.abs(driveState.powerKw),
            modelCode: specRef.current.model.code,
            ambientHex: preset.hex,
          });
        }

        const nextCountdownInt = Math.ceil(driveState.countdownSec);
        if (
          driveState.racePhase !== lastPublishedPhase ||
          nextCountdownInt !== lastPublishedCountdown ||
          driveState.raceWinner !== lastPublishedWinner
        ) {
          lastPublishedPhase = driveState.racePhase;
          lastPublishedCountdown = nextCountdownInt;
          lastPublishedWinner = driveState.raceWinner;
          setDriveTelemetry(driveState);
        }
      } else {
        trackControllerRef.current?.update(driveState, dtSec, elapsed, '#22d3ee', false, headlightsRef.current);
        carContainer.position.set(0, 0, 0);

        if (audioEnabledRef.current && synthRef.current) {
          synthRef.current.updateTelemetry(rollingSpeedRef.current, 0.14);
        }

        const o = orbitRef.current;
        let tourActiveNow = guidedTourStateRef.current.active && !isCockpitPov;
        if (tourActiveNow) {
          const prevStopIdx = guidedTourStateRef.current.stopIndex;
          const nextTour = stepGuidedTour(guidedTourStateRef.current, wallDtSec, reducedMotion);
          guidedTourStateRef.current = nextTour;
          if (nextTour.stopIndex !== prevStopIdx) {
            setGuidedTourStopIndex(nextTour.stopIndex);
            invalidateShadows();
          }
          const tourSample = sampleGuidedTourPose(nextTour, guidedTourSampleRef.current);
          o.targetYaw = tourSample.yaw;
          o.targetPitch = tourSample.pitch;
          o.targetRadius = tourSample.radius;
          o.targetLookX = tourSample.lookX;
          o.targetLookY = tourSample.lookY;
          o.targetLookZ = tourSample.lookZ;
        } else if (
          autoRotateRef.current &&
          !pitCameraPinnedRef.current &&
          !reducedMotion &&
          !o.dragging &&
          cameraPresetRef.current !== 'cockpit'
        ) {
          o.targetYaw += 0.145 * dtSec;
        }

        const camAlpha = frameDamping(
          cameraPresetRef.current === 'cockpit' ? 11.5 : tourActiveNow ? 9.5 : 7.5,
          dtSec,
        );
        if (isCockpitPov && dyn) {
          const targetY = Math.min(dyn.canopyPeakY - 0.11, dyn.dashBaseY + 0.29);
          currentCamX += (0.34 - currentCamX) * camAlpha;
          currentCamY += (targetY - currentCamY) * camAlpha;
          currentCamZ += (0.165 - currentCamZ) * camAlpha;
          camera.position.set(currentCamX, currentCamY, currentCamZ);
          camera.lookAt(-1.25, dyn.dashBaseY + 0.09, 0.09);
        } else {
          o.currentYaw += (o.targetYaw - o.currentYaw) * camAlpha;
          o.currentPitch += (o.targetPitch - o.currentPitch) * camAlpha;
          o.currentRadius += (o.targetRadius - o.currentRadius) * camAlpha;
          o.currentLookX += (o.targetLookX - o.currentLookX) * camAlpha;
          o.currentLookY += (o.targetLookY - o.currentLookY) * camAlpha;
          o.currentLookZ += (o.targetLookZ - o.currentLookZ) * camAlpha;

          const horizontalR = o.currentRadius * Math.cos(o.currentPitch);
          const cx = o.currentLookX + Math.sin(o.currentYaw) * horizontalR;
          const cy = o.currentLookY + Math.sin(o.currentPitch) * o.currentRadius;
          const cz = o.currentLookZ + Math.cos(o.currentYaw) * horizontalR;
          camera.position.set(cx, cy, cz);
          camera.lookAt(o.currentLookX, o.currentLookY, o.currentLookZ);
          currentCamX = cx;
          currentCamY = cy;
          currentCamZ = cz;
        }

        const targetShowroomFov = isCockpitPov ? 54 : getBaseShowroomFov();
        currentFov += (targetShowroomFov - currentFov) * camAlpha;
        if (Math.abs(camera.fov - currentFov) > 0.05) {
          camera.fov = currentFov;
          camera.updateProjectionMatrix();
        }
      }

      // Living World Pit-Crew Choreography Director (ZERO per-frame setState; syncs UI only on phase transition!)
      if (!isDrive) {
        const prevPitPhase = pitCrewDirectorRef.current.activePhase;
        const nextDirector = stepPitCrewDirector(pitCrewDirectorRef.current, wallDtSec);
        pitCrewDirectorRef.current = nextDirector;
        if (nextDirector.activePhase !== prevPitPhase) {
          setPitCrewUiState({
            activePhase: nextDirector.activePhase,
            autoCycle: nextDirector.autoCycle,
          });
          invalidateShadows();
        }
      }

      const pitCrewNow = pitCrewSystemRef.current;
      const pitEffect = pitCrewNow
        ? pitCrewNow.update({
            phase: pitCrewDirectorRef.current.activePhase,
            dtSec,
            elapsed,
            windTunnelExternal: !isDrive && windTunnelRef.current,
            isDriveMode: isDrive,
            isLightTheme: themeRef.current === 'light',
            reducedMotion,
          })
        : NEUTRAL_PIT_EFFECT;
      if (pitEffect.shadowsDirty) {
        invalidateShadows();
      }

      if (dyn) {
        const mechAlpha = frameDamping(9.0, dtSec);
        const speedKmh = isDrive
          ? driveState.speedKmh
          : Math.max(rollingSpeedRef.current, pitEffect.simulatedWheelSpeedKmh);
        const isXray = !isDrive && xrayModeRef.current;
        const wtOn = !isDrive && (windTunnelRef.current || isXray || pitEffect.aeroSmokeActive);
        const effectiveAeroSpeed = wtOn ? Math.max(155, speedKmh) : speedKmh;

        dyn.paintMat.uniforms.uTime.value = elapsed;
        dyn.sillBatteryMat.uniforms.uTime.value = elapsed;
        dyn.xrayBatteryMat.uniforms.uTime.value = elapsed;
        dyn.xrayBatteryMat.uniforms.uFluxSpeed.value = 3.8 + (speedKmh / 260) * 4.5;
        dyn.diffuserStreamMat.uniforms.uTime.value = elapsed;
        dyn.diffuserStreamMat.uniforms.uSpeedNorm.value = Math.min(1, effectiveAeroSpeed / 260);
        dyn.fullWindStreamMat.uniforms.uTime.value = elapsed;
        dyn.fullWindStreamMat.uniforms.uSpeedNorm.value = Math.min(1, effectiveAeroSpeed / 260);

        if (!isDrive) {
          L.floorMat.uniforms.uTime.value = elapsed;
          L.floorMat.uniforms.uSpeedKmh.value = speedKmh;
          L.floorMat.uniforms.uHeadlightGlow.value = headlightsRef.current ? 1.0 : 0.12;
          L.floorMat.uniforms.uBrakeFlare.value =
            (driveModeRef.current === 'track' ? 0.25 : 0.05) + pitEffect.caliperAmberGlow * 0.42;
        }

        const targetPitch = isDrive ? driveState.chassisPitchRad : pitEffect.carLaunchRakeRad;
        const targetRoll = isDrive ? driveState.chassisRollRad : 0;
        const microRumble = isDrive && driveState.speedKmh > 200 ? Math.sin(elapsed * 52) * 0.0028 * ((driveState.speedKmh - 200) / 120) : 0;
        const launchHum =
          !isDrive && pitEffect.caliperAmberGlow > 0.3 && !reducedMotion
            ? Math.sin(elapsed * 48) * 0.0022 * pitEffect.caliperAmberGlow
            : 0;
        dyn.chassisPivot.rotation.z += (targetPitch - dyn.chassisPivot.rotation.z) * mechAlpha;
        dyn.chassisPivot.rotation.x += (targetRoll - dyn.chassisPivot.rotation.x) * mechAlpha;
        dyn.chassisPivot.position.y =
          0.36 - (isDrive ? 0 : pitEffect.carStanceDropM) + microRumble + launchHum;

        const targetSteer = isDrive ? driveState.steerAngleRad : 0;
        dyn.frontWheelPivots.forEach((pivot) => { pivot.rotation.y += (targetSteer - pivot.rotation.y) * mechAlpha; });
        dyn.yokeGroup.rotation.x += (-targetSteer * 2.4 - dyn.yokeGroup.rotation.x) * mechAlpha;

        if (speedKmh > 0.2) {
          const omegaStep = ((speedKmh / 3.6) / dyn.tireRadius) * dtSec;
          dyn.wheelSpinners.forEach((w) => { w.rotation.z += omegaStep; });
        } else if (!isDrive && autoRotateRef.current && !pitCameraPinnedRef.current && !reducedMotion) {
          dyn.wheelSpinners.forEach((w) => { w.rotation.z += 0.72 * dtSec; });
        }

        const airBrake = isDrive && driveState.airBrakeActive;
        const tourSpoilerHint = !isDrive && guidedTourStateRef.current.active && guidedTourSampleRef.current.spoilerHint;
        const wingDeployed =
          airBrake || spoilerRef.current || tourSpoilerHint || (!isDrive && pitEffect.carWingOverride) || effectiveAeroSpeed > 120;
        const velocityRatio = Math.max(0, Math.min(1, (effectiveAeroSpeed - 80) / 180));
        const targetSpoilerY = airBrake
          ? dyn.spoilerBaseY + 0.27
          : wingDeployed ? dyn.spoilerBaseY + 0.16 + velocityRatio * 0.11 : dyn.spoilerBaseY + velocityRatio * 0.04;
        const targetSpoilerRotZ =
          (airBrake ? 0.56 : wingDeployed ? 0.24 + velocityRatio * 0.22 : 0.04 + velocityRatio * 0.06) +
          (!isDrive ? pitEffect.carWingAngleBoost : 0);

        dyn.spoilerGroup.position.y += (targetSpoilerY - dyn.spoilerGroup.position.y) * mechAlpha;
        dyn.spoilerGroup.rotation.z += (targetSpoilerRotZ - dyn.spoilerGroup.rotation.z) * mechAlpha;
        const strutScaleY = airBrake ? 2.05 : wingDeployed ? 1.55 + velocityRatio * 0.35 : 0.65;
        dyn.spoilerStruts.forEach((s) => { s.scale.y += (strutScaleY - s.scale.y) * mechAlpha; });

        const brakeHeat = isDrive ? driveState.brakeHeat : pitEffect.caliperAmberGlow * 0.45;
        if (brakeHeat > 0.02) {
          if (brakeHeat < 0.5) dyn.discMat.emissive.copy(coldRotorColor).lerp(hotRotorColor, brakeHeat * 2);
          else dyn.discMat.emissive.copy(hotRotorColor).lerp(moltenRotorColor, (brakeHeat - 0.5) * 2);
          dyn.discMat.emissiveIntensity = brakeHeat * (isDrive ? 4.8 : 3.2);
        } else {
          dyn.discMat.emissiveIntensity += (0 - dyn.discMat.emissiveIntensity) * mechAlpha;
        }

        if (baseCaliperEmissiveHexRef.current !== lastCaliperHex) {
          lastCaliperHex = baseCaliperEmissiveHexRef.current;
          baseCaliperEmissiveColor.set(lastCaliperHex);
        }
        if (!isDrive && pitEffect.caliperAmberGlow > 0.01) {
          dyn.caliperMat.emissive
            .copy(baseCaliperEmissiveColor)
            .lerp(amberLaunchCaliperColor, pitEffect.caliperAmberGlow);
        } else {
          dyn.caliperMat.emissive.copy(baseCaliperEmissiveColor);
        }
        const targetCaliperEmissive =
          dyn.baseCaliperEmissive +
          (driveModeRef.current === 'track' ? 0.24 : 0.06) +
          (speedKmh / 260) * 0.42 +
          brakeHeat * 1.4 +
          (!isDrive ? pitEffect.caliperAmberGlow * 2.6 : 0);
        dyn.caliperMat.emissiveIntensity += (targetCaliperEmissive - dyn.caliperMat.emissiveIntensity) * mechAlpha;

        const tourDoorsHint = !isDrive && guidedTourStateRef.current.active && guidedTourSampleRef.current.openDoorsHint;
        const doorsOpen = (openDoorsRef.current || tourDoorsHint) && (!isDrive || driveState.speedKmh < 15);
        dyn.leftDoorPivot.rotation.x += ((doorsOpen ? 1.85 : 0.0) - dyn.leftDoorPivot.rotation.x) * mechAlpha;
        dyn.rightDoorPivot.rotation.x += ((doorsOpen ? -1.85 : 0.0) - dyn.rightDoorPivot.rotation.x) * mechAlpha;
        const showDoorWings = Math.abs(dyn.leftDoorPivot.rotation.x) > 0.08;
        dyn.doorStruts.forEach((strut) => { strut.visible = showDoorWings; });
        dyn.doorShellMeshes.forEach((mesh) => { mesh.visible = showDoorWings; });

        dyn.canopyGroup.position.y += ((isXray ? 0.34 : 0.0) - dyn.canopyGroup.position.y) * mechAlpha;
        dyn.canopyGroup.visible = true;
        dyn.canopyGlassMesh.visible = !isCockpitPov;
        dyn.cockpitPovCowl.visible = isCockpitPov && !isXray;

        const nextXrayMix = dyn.paintMat.uniforms.uXrayMix.value + ((isXray ? 1.0 : 0.0) - dyn.paintMat.uniforms.uXrayMix.value) * mechAlpha;
        dyn.paintMat.uniforms.uXrayMix.value = nextXrayMix;
        const shouldBeTransparent = nextXrayMix > 0.02;
        if (dyn.paintMat.transparent !== shouldBeTransparent) {
          dyn.paintMat.transparent = shouldBeTransparent;
          dyn.paintMat.depthWrite = !shouldBeTransparent;
          dyn.paintMat.needsUpdate = true;
        }

        dyn.glassMat.opacity += ((isXray ? 0.2 : isCockpitPov ? 0.08 : 0.87) - dyn.glassMat.opacity) * mechAlpha;
        dyn.underbodyMesh.visible = !isXray;
        dyn.xrayChassisGroup.visible = isXray;
        dyn.xrayWireGroup.visible = isXray;

        const lightsOn = isDrive ? true : headlightsRef.current;
        const braking = isDrive && driveState.brakeLightsOn;
        dyn.headlightBeamGroup.visible = lightsOn && !isXray;
        dyn.frontDrlMat.emissiveIntensity += ((lightsOn ? 3.8 + Math.sin(elapsed * 2.2) * 0.24 : 0.22) - dyn.frontDrlMat.emissiveIntensity) * mechAlpha;
        dyn.matrixLensMat.emissiveIntensity += ((lightsOn ? 4.3 : 0.28) - dyn.matrixLensMat.emissiveIntensity) * mechAlpha;

        dyn.rearOledMat.emissiveIntensity += ((braking ? 9.8 : lightsOn ? 3.8 : 0.42) - dyn.rearOledMat.emissiveIntensity) * mechAlpha;
        dyn.rearBladeMat.emissiveIntensity += ((braking ? 8.8 : lightsOn ? 4.1 : 0.48) - dyn.rearBladeMat.emissiveIntensity) * mechAlpha;

        dyn.brakeFlareGroup.visible = braking;
        if (braking) dyn.brakeFlareMat.opacity = 0.44 + Math.sin(elapsed * 18) * 0.06;

        dyn.rainLightMat.emissiveIntensity =
          driveModeRef.current === 'track' || braking ? 2.6 + Math.abs(Math.sin(elapsed * 6.5)) * 3.2 : lightsOn ? 1.8 : 0.4;

        const showWindStreams = wtOn || (isDrive && speedKmh > 110);
        dyn.windTunnelGroup.visible = showWindStreams;
        if (showWindStreams) {
          dyn.fullWindStreamMat.uniforms.uOpacity.value = Math.min(0.88, 0.42 + (effectiveAeroSpeed / 260) * 0.42);
        }
      }

      renderer.render(scene, camera);
      perfGuard.endFrame(performance.now());
      renderedFrames += 1;

      if (gl2 && activeFence === null) {
        activeFence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
      }

      const perfSnap = perfGuard.getSnapshot();
      if (perfSnap.sampleCount >= 1) {
        if (nowMs - lastMetricsInspectMs > 320 || perfSnap.totalFramesRecorded === 1) {
          lastMetricsInspectMs = nowMs;
          cachedSceneSummary = inspectVeloxStageScene(scene, camera, carContainer.position);
        }
        const infoTris = renderer.info.render.triangles;
        (window as unknown as { __TVT_STAGE_METRICS__?: unknown }).__TVT_STAGE_METRICS__ = {
          mode: 'threejs',
          sceneHasEnvironment: scene.environment !== null && scene.environment !== undefined,
          totalTriangles: cachedSceneSummary.walkedTris > 0 ? cachedSceneSummary.walkedTris : infoTris,
          drawCalls: renderer.info.render.calls,
          activeCustomShaders: cachedSceneSummary.shaderCount,
          pbrTextureCount: cachedSceneSummary.pbrTexCount,
          hasShadows: renderer.shadowMap.enabled && cachedSceneSummary.hasCaster,
          hasRaycast: true,
          renderTier,
          fpsRolling: perfSnap.displayedFps,
          frameMsAvg: perfSnap.displayedMs,
          cpuRenderMs: Math.round(perfSnap.rawAvgMs * 10) / 10,
          warmupFramesSkipped: perfSnap.warmupFramesSkipped,
          heroLineOfSightRatio: cachedSceneSummary.losRatio,
          heroLineOfSightClear: cachedSceneSummary.losRatio >= 0.6,
          guidedTourActive: guidedTourStateRef.current.active,
          guidedTourStop: guidedTourSampleRef.current.stopId,
          disposed: false,
        };
      }

      const calloutEl = hoverCalloutRef.current;
      const activeHoverId = hoveredHotspotRef.current;
      if (calloutEl) {
        const showHover = !isDrive && !isCockpitPov && hotspotsEnabledRef.current && activeHoverId !== null;
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        if (!showHover || cw <= 0 || ch <= 0) {
          calloutEl.style.opacity = '0';
          calloutEl.style.pointerEvents = 'none';
        } else {
          const hs = modelHotspotsRef.current.find((h) => h.id === activeHoverId);
          if (hs) {
            projVec.set(hs.anchor[0], hs.anchor[1], hs.anchor[2]).project(camera);
            const sx = (projVec.x * 0.5 + 0.5) * cw;
            const sy = (-projVec.y * 0.5 + 0.5) * ch;
            const clampedX = Math.max(96, Math.min(cw - 96, sx));
            const clampedY = Math.max(48, Math.min(ch - 56, sy - 18));
            calloutEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
            calloutEl.style.opacity = '1';
            calloutEl.style.pointerEvents = 'auto';
          }
        }
      }

      if (
        !isDisposed &&
        shouldRunRafLoop({
          isVisible: isVisibleRef.current,
          isDocumentHidden: document.hidden,
          isPaused: isExternalPaused,
        })
      ) {
        if (isSwiftShader && renderedFrames >= 6 && !isDrive) {
          paceTimerId = window.setTimeout(() => {
            paceTimerId = 0;
            if (!isDisposed) rafId = window.requestAnimationFrame(animate);
          }, 130);
        } else {
          rafId = window.requestAnimationFrame(animate);
        }
      }
    };

    scheduleOrPause = () => {
      if (isDisposed) return;
      const canRun = shouldRunRafLoop({
        isVisible: isVisibleRef.current,
        isDocumentHidden: document.hidden,
        isPaused: isExternalPaused,
      });
      synthRef.current?.setExternalPaused(!canRun);
      if (canRun) {
        if (rafId === 0 && paceTimerId === 0) {
          lastTimestamp = performance.now();
          rafId = window.requestAnimationFrame(animate);
        }
      } else {
        if (rafId !== 0) { window.cancelAnimationFrame(rafId); rafId = 0; }
        if (paceTimerId !== 0) { window.clearTimeout(paceTimerId); paceTimerId = 0; }
        perfGuard.setPaused(true);
        onFpsTelemetryRef.current?.({ fps: 0, frameMs: 0, paused: true });
      }
    };

    const onVisibilityChange = () => scheduleOrPause();
    const onScrollOrWheel = () => {
      scrollingUntilMs = performance.now() + 220;
      refreshDomRect();
    };
    const onExternalPause = (ev: Event) => {
      const detail = (ev as CustomEvent<{ paused?: boolean }>).detail;
      isExternalPaused = Boolean(detail?.paused);
      isExternalPausedRef.current = isExternalPaused;
      scheduleOrPause();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('scroll', onScrollOrWheel, { passive: true });
    window.addEventListener('wheel', onScrollOrWheel, { passive: true });
    window.addEventListener('tvt:pause-bg-webgl', onExternalPause as EventListener);
    scheduleOrPause();

    return () => {
      isDisposed = true;
      perfGuard.dispose();
      onCaptureReadyRef.current?.(null);
      onStageContextReadyRef.current?.(null);
      const prevMetrics = (window as unknown as { __TVT_STAGE_METRICS__?: Record<string, unknown> }).__TVT_STAGE_METRICS__;
      if (prevMetrics) prevMetrics.disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (resizeRafId !== 0) window.cancelAnimationFrame(resizeRafId);
      if (paceTimerId !== 0) window.clearTimeout(paceTimerId);
      if (gl2 && activeFence) gl2.deleteSync(activeFence);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onScrollOrWheel);
      window.removeEventListener('wheel', onScrollOrWheel);
      window.removeEventListener('tvt:pause-bg-webgl', onExternalPause as EventListener);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      synthRef.current?.dispose();
      synthRef.current = null;
      triggerPhaseRenderRef.current = null;
      triggerTourRenderRef.current = null;
      pitCrewSystemRef.current?.dispose();
      pitCrewSystemRef.current = null;
      trackControllerRef.current?.dispose();
      trackControllerRef.current = null;
      sceneRef.current = null;
      disposeObjectTree(scene);
      pbrPack.dispose();
      oledCtrl.dispose();
      rotorTex?.dispose();
      forgedCarbonTex?.dispose();
      contactShadowTex?.dispose();
      L.envDark.dispose();
      L.envPavilion?.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, []);

  // Zero-stutter fast-path: update Paint GLSL uniforms, Caliper & Interior colors IN-PLACE (<0.05ms, 0 geometry rebuild!)
  useEffect(() => {
    const dyn = dynamicRefs.current;
    if (!dyn) return;
    applyPaintToCarMaterial(dyn.paintMat, spec.paint);
    dyn.caliperMat.color.set(spec.caliper.hex);
    dyn.caliperMat.emissive.set(spec.caliper.emissiveHex);
    const nextBaseEmissive = spec.caliper.id === 'obsidian' ? 0.08 : 0.36;
    dyn.baseCaliperEmissive = nextBaseEmissive;
    baseCaliperEmissiveHexRef.current = spec.caliper.emissiveHex;
    dyn.interiorMat.color.set(spec.interior.swatchPrimary);
    dyn.interiorAccentMat.color.set(spec.interior.swatchSecondary);
  }, [spec.paint, spec.caliper, spec.interior]);

  // Deferred structural geometry rebuild ONLY when model, rim, aero kit, wheel style, or FSD pod changes
  useEffect(() => {
    const carContainer = carContainerRef.current;
    const oledCtrl = oledControllerRef.current;
    const pbrPack = pbrPackRef.current;
    if (!carContainer || !oledCtrl || !pbrPack) return;

    const nextGeoKey = `${deferredSpec.model.id}:${deferredSpec.rim.size}:${deferredSpec.aeroPackage.id}:${deferredSpec.wheelStyle.id}:${deferredSpec.autonomousFsd ? '1' : '0'}`;
    if (builtGeometryKeyRef.current === nextGeoKey && dynamicRefs.current) {
      return;
    }
    builtGeometryKeyRef.current = nextGeoKey;

    while (carContainer.children.length > 0) {
      const child = carContainer.children[0];
      carContainer.remove(child);
      disposeObjectTree(child);
    }

    const { group, refs } = buildVeloxHypercarGroup(
      deferredSpec,
      oledCtrl.texture,
      rotorTextureRef.current,
      forgedCarbonTextureRef.current,
      contactShadowTextureRef.current,
      pbrPack,
    );

    const preset = CABIN_AMBIENT_PRESETS.find((p) => p.id === cabinAmbientRef.current) ?? CABIN_AMBIENT_PRESETS[0];
    refs.cabinAmbientMat.color.setHex(preset.lightHex);
    refs.cabinAmbientMat.emissive.setHex(preset.lightHex);

    const isDaylight = lightingEnv === 'alpine' || lightingEnv === 'pavilion';
    refs.paintMat.uniforms.uDaylightMix.value = !driveModeActiveRef.current && isDaylight ? 1.0 : 0.0;

    const isXrayNow = xrayModeRef.current && !driveModeActiveRef.current;
    refs.xrayChassisGroup.visible = isXrayNow;
    refs.xrayWireGroup.visible = isXrayNow;
    refs.underbodyMesh.visible = !isXrayNow;
    if (isXrayNow) {
      refs.paintMat.uniforms.uXrayMix.value = 1.0;
      refs.paintMat.transparent = true;
      refs.paintMat.depthWrite = false;
      refs.glassMat.opacity = 0.2;
      refs.canopyGroup.position.y = 0.34;
    }
    refs.headlightBeamGroup.visible = headlightsRef.current && !isXrayNow;
    if (spoilerRef.current || rollingSpeedRef.current > 120) {
      refs.spoilerGroup.position.y = refs.spoilerBaseY + 0.17;
      refs.spoilerGroup.rotation.z = 0.26;
    }
    if (openDoorsRef.current && !driveModeActiveRef.current) {
      refs.leftDoorPivot.rotation.x = 1.85;
      refs.rightDoorPivot.rotation.x = -1.85;
      refs.doorShellMeshes.forEach((dm) => { dm.visible = true; });
      refs.doorStruts.forEach((ds) => { ds.visible = true; });
    }
    refs.windTunnelGroup.visible = (windTunnelRef.current || isXrayNow) && !driveModeActiveRef.current;

    carContainer.add(group);
    dynamicRefs.current = refs;
    applyPaintToCarMaterial(refs.paintMat, specRef.current.paint);
    refs.caliperMat.color.set(specRef.current.caliper.hex);
    refs.caliperMat.emissive.set(specRef.current.caliper.emissiveHex);
    refs.baseCaliperEmissive = specRef.current.caliper.id === 'obsidian' ? 0.08 : 0.36;
    refs.interiorMat.color.set(specRef.current.interior.swatchPrimary);
    refs.interiorAccentMat.color.set(specRef.current.interior.swatchSecondary);
    baseCaliperEmissiveHexRef.current = specRef.current.caliper.emissiveHex;
    if (builtModelIdRef.current !== deferredSpec.model.id) {
      builtModelIdRef.current = deferredSpec.model.id;
      pitCrewSystemRef.current?.rebuildForModel(deferredSpec.model.id);
    }
    invalidateShadowsRef.current();
  }, [deferredSpec]);

  useEffect(() => {
    const L = lightingRefs.current;
    const renderer = rendererRef.current;
    if (!L || !renderer) return;
    applyShowroomLightingEnv(
      L,
      renderer,
      dynamicRefs.current?.paintMat ?? null,
      driveModeActive,
      lightingEnv,
      theme,
    );
    invalidateShadowsRef.current();
  }, [driveModeActive, lightingEnv, theme]);

  if (webglFailed) {
    return (
      <Suspense fallback={null}>
        <EvStudioBlueprint spec={spec} mode="side" theme={theme} lang={lang} />
      </Suspense>
    );
  }

  const showCockpitOs =
    (!driveModeActive && cameraPreset === 'cockpit') ||
    (driveModeActive && driveCameraMode === 'cockpit');

  const activeHoverMeta = hoveredHotspot
    ? modelHotspots.find((h) => h.id === hoveredHotspot) ?? null
    : null;

  const getHoverDynamicSub = (id: HotspotId): string => {
    switch (id) {
      case 'doors':
        return openDoors
          ? (lang === 'vi' ? 'ĐANG MỞ · Nhấn để đóng' : 'OPEN · Click to close')
          : (lang === 'vi' ? 'ĐANG ĐÓNG · Nhấn để mở cánh chim' : 'CLOSED · Click to open gullwing');
      case 'lights':
        return headlightsOn
          ? (lang === 'vi' ? 'ĐANG BẬT · Nhấn để tắt pha' : 'ACTIVE · Click to dim optics')
          : (lang === 'vi' ? 'CHỜ · Nhấn để bật Matrix LED' : 'STANDBY · Click to ignite LED');
      case 'wing':
        return spoilerDeployed || rollingSpeedKmh > 120
          ? (lang === 'vi' ? 'ĐÃ NÂNG +18° · Nhấn để thu' : 'DEPLOYED +18° · Click to stow')
          : (lang === 'vi' ? 'THU GỌN · Nhấn để nâng cánh gió' : 'STOWED · Click to deploy wing');
      case 'brakes':
        return lang === 'vi' ? `${spec.caliper.nameVi} · Góc quay mâm` : `${spec.caliper.nameEn} · Inspect wheel`;
      case 'battery':
        return xrayMode
          ? (lang === 'vi' ? 'X-RAY ĐANG MỞ · Nhấn để đóng' : 'CUTAWAY ON · Click to restore shell')
          : (lang === 'vi' ? `${spec.model.batteryGrossKwh} kWh 800V · Nhấn xem X-Ray` : `${spec.model.batteryGrossKwh} kWh 800V · Click for Cutaway`);
    }
  };

  return (
    <div
      data-testid="velox-stage-3d"
      className="relative h-full w-full overflow-hidden touch-pan-y select-none"
      aria-label={`${spec.model.name} Interactive 3D Hypercar Studio Stage`}
    >
      <div ref={containerRef} className="h-full w-full" />

      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        <button
          ref={hoverCalloutRef}
          type="button"
          data-testid={activeHoverMeta ? `hotspot-pin-${activeHoverMeta.id}` : 'hotspot-hover-callout'}
          onClick={(e) => {
            e.stopPropagation();
            if (activeHoverMeta) onHotspotAction?.(activeHoverMeta.id);
          }}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="absolute flex items-center gap-2 rounded-full border border-cyan-400/75 bg-[#050914]/95 px-3 py-1.5 text-left shadow-[0_6px_22px_rgba(0,0,0,0.65)] transition-opacity duration-100 cursor-pointer"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-lime-400 shadow-[0_0_8px_#84cc16]" />
          {activeHoverMeta && (
            <>
              <span className="whitespace-nowrap font-mono-tech text-[10px] font-bold tracking-wider text-slate-100 uppercase">
                {lang === 'vi' ? activeHoverMeta.labelVi : activeHoverMeta.labelEn}
              </span>
              <span className="whitespace-nowrap border-l border-slate-700 pl-2 font-mono-tech text-[10px] text-cyan-300">
                {getHoverDynamicSub(activeHoverMeta.id)}
              </span>
            </>
          )}
        </button>
      </div>

      {!driveModeActive && cameraPreset !== 'cockpit' && guidedTourActive && (
        <GuidedTourOverlay
          lang={lang}
          activeStopIndex={guidedTourStopIndex}
          onSelectStop={handleSelectTourStop}
          onStopTour={handleExitGuidedTour}
        />
      )}

      {!driveModeActive && cameraPreset !== 'cockpit' && (
        <PitLaneScenarioBar
          lang={lang}
          activePhase={pitCrewUiState.activePhase}
          autoCycle={pitCrewUiState.autoCycle}
          onSelectPhase={handleSelectPitPhase}
          onToggleAutoCycle={handleTogglePitAutoCycle}
        />
      )}

      {driveModeActive && (
        <DriveHudOverlay
          telemetry={driveTelemetry}
          lang={lang}
          driveCameraMode={driveCameraMode}
          audioEnabled={audioEnabled}
          activeKeys={activePedals}
          domRefs={driveHudDomRefs}
          onSelectRival={handleSelectRival}
          onStartRace={handleStartGhostRace}
          onResetDrive={handleResetDrive}
          onToggleCameraMode={handleToggleDriveCamera}
          onToggleAudio={handleToggleAudio}
          onPedalChange={handlePedalChange}
        />
      )}

      {showCockpitOs && (
        <CockpitOsDeck
          lang={lang}
          isDriveMode={driveModeActive}
          cabinAmbient={cabinAmbient}
          driveMode={driveMode}
          headlightsOn={headlightsOn}
          openDoors={openDoors}
          audioEnabled={audioEnabled}
          onSelectAmbient={setCabinAmbient}
          onChangeDriveMode={(mode) => onChangeDriveMode?.(mode)}
          onToggleHeadlights={() => onToggleHeadlights?.()}
          onToggleDoors={() => onToggleDoors?.()}
          onToggleAudio={handleToggleAudio}
        />
      )}
    </div>
  );
});

export default VeloxStage3D;
