export type PitCrewPhaseId =
  | 'engineer-brief'
  | 'pit-stop'
  | 'aero-tunnel'
  | 'launch-mode';

export interface PitCrewPhaseSpec {
  id: PitCrewPhaseId;
  index: number;
  labelEn: string;
  labelVi: string;
  badgeEn: string;
  badgeVi: string;
  accentHex: string;
  accentInt: number;
  durationSec: number;
}

export interface PitCrewChoreographyTargets {
  phase: PitCrewPhaseId;
  engineerArmRaise: number;
  engineerLookAtCar: number;
  launchBatonActive: number;
  techWheelKneel: number;
  techWheelEngage: number;
  wheelTorquePulse: number;
  techChargeEngage: number;
  chargeFlowActive: number;
  crewClearPerimeter: number;
  aeroSmokeIntensity: number;
  carStanceDropM: number;
  carLaunchRakeRad: number;
  carWingOverride: boolean;
  carWingTargetAngleBoost: number;
  caliperAmberGlow: number;
  simulatedWheelSpeedKmh: number;
  telemetryHeadline: string;
  telemetryMetricA: string;
  telemetryMetricB: string;
  statusColorInt: number;
  cameraHint: {
    yaw: number;
    pitch: number;
    radius: number;
  };
}

export interface PitCrewDirectorState {
  activePhase: PitCrewPhaseId;
  autoCycle: boolean;
  phaseElapsedSec: number;
  cycleCount: number;
  lastTransitionSeq: number;
}

export const PIT_CREW_PHASES: readonly PitCrewPhaseSpec[] = [
  {
    id: 'engineer-brief',
    index: 0,
    labelEn: 'Engineer Brief',
    labelVi: 'Kỹ Sư Kiểm Tra',
    badgeEn: '800V TELEMETRY BRIEF · 34°C',
    badgeVi: 'KIỂM TRA 800V · 34°C',
    accentHex: '#38bdf8',
    accentInt: 0x38bdf8,
    durationSec: 7.5,
  },
  {
    id: 'pit-stop',
    index: 1,
    labelEn: '2.1s Pit-Stop',
    labelVi: 'Pit-Stop 2.1 Giây',
    badgeEn: 'TORQUE LOCK · 480KW CHARGE',
    badgeVi: 'SIẾT MÂM · SẠC NHANH 480KW',
    accentHex: '#10b981',
    accentInt: 0x10b981,
    durationSec: 7.0,
  },
  {
    id: 'aero-tunnel',
    index: 2,
    labelEn: 'Aero Tunnel',
    labelVi: 'Thử Khí Động Học',
    badgeEn: 'LAMINAR FLOW · Cd 0.19',
    badgeVi: 'LUỒNG KHÍ · Cd 0.19',
    accentHex: '#22d3ee',
    accentInt: 0x22d3ee,
    durationSec: 7.0,
  },
  {
    id: 'launch-mode',
    index: 3,
    labelEn: 'Launch Mode',
    labelVi: 'Sẵn Sàng Xuất Phát',
    badgeEn: 'LAUNCH ARMED · GREEN CLEAR',
    badgeVi: 'NẠP XUẤT PHÁT · ĐÈN XANH',
    accentHex: '#84cc16',
    accentInt: 0x84cc16,
    durationSec: 6.5,
  },
] as const;

const PHASE_SPEC_MAP: Record<PitCrewPhaseId, PitCrewPhaseSpec> = {
  'engineer-brief': PIT_CREW_PHASES[0],
  'pit-stop': PIT_CREW_PHASES[1],
  'aero-tunnel': PIT_CREW_PHASES[2],
  'launch-mode': PIT_CREW_PHASES[3],
};

const CHOREOGRAPHY_TARGETS: Record<PitCrewPhaseId, PitCrewChoreographyTargets> = {
  'engineer-brief': {
    phase: 'engineer-brief',
    engineerArmRaise: 0.24,
    engineerLookAtCar: 0.42,
    launchBatonActive: 0,
    techWheelKneel: 0,
    techWheelEngage: 0,
    wheelTorquePulse: 0,
    techChargeEngage: 0,
    chargeFlowActive: 0,
    crewClearPerimeter: 0,
    aeroSmokeIntensity: 0,
    carStanceDropM: 0,
    carLaunchRakeRad: 0,
    carWingOverride: false,
    carWingTargetAngleBoost: 0,
    caliperAmberGlow: 0,
    simulatedWheelSpeedKmh: 0,
    telemetryHeadline: 'PIT BAY BRIEFING',
    telemetryMetricA: 'PACK 800V · 34°C',
    telemetryMetricB: 'SOC 88% · READY',
    statusColorInt: 0x38bdf8,
    cameraHint: { yaw: -0.76, pitch: 0.22, radius: 6.85 },
  },
  'pit-stop': {
    phase: 'pit-stop',
    engineerArmRaise: 0.52,
    engineerLookAtCar: 0.78,
    launchBatonActive: 0,
    techWheelKneel: 1.0,
    techWheelEngage: 1.0,
    wheelTorquePulse: 1.0,
    techChargeEngage: 1.0,
    chargeFlowActive: 1.0,
    crewClearPerimeter: 0,
    aeroSmokeIntensity: 0,
    carStanceDropM: -0.028,
    carLaunchRakeRad: 0,
    carWingOverride: false,
    carWingTargetAngleBoost: 0,
    caliperAmberGlow: 0.12,
    simulatedWheelSpeedKmh: 0,
    telemetryHeadline: '2.1s PIT-STOP LIVE',
    telemetryMetricA: 'NUT LOCK 620 NM',
    telemetryMetricB: '480 KW UMBILICAL',
    statusColorInt: 0x10b981,
    cameraHint: { yaw: -0.62, pitch: 0.21, radius: 6.72 },
  },
  'aero-tunnel': {
    phase: 'aero-tunnel',
    engineerArmRaise: 0.44,
    engineerLookAtCar: 0.88,
    launchBatonActive: 0,
    techWheelKneel: 0,
    techWheelEngage: 0,
    wheelTorquePulse: 0,
    techChargeEngage: 0,
    chargeFlowActive: 0,
    crewClearPerimeter: 0.75,
    aeroSmokeIntensity: 1.0,
    carStanceDropM: 0.022,
    carLaunchRakeRad: -0.006,
    carWingOverride: true,
    carWingTargetAngleBoost: 0.22,
    caliperAmberGlow: 0,
    simulatedWheelSpeedKmh: 175,
    telemetryHeadline: 'CFD AERO TUNNEL',
    telemetryMetricA: 'FLOW 175 KM/H',
    telemetryMetricB: 'DOWNFORCE 245 KG',
    statusColorInt: 0x22d3ee,
    cameraHint: { yaw: -0.72, pitch: 0.24, radius: 6.95 },
  },
  'launch-mode': {
    phase: 'launch-mode',
    engineerArmRaise: 1.0,
    engineerLookAtCar: 0.94,
    launchBatonActive: 1.0,
    techWheelKneel: 0,
    techWheelEngage: 0,
    wheelTorquePulse: 0,
    techChargeEngage: 0,
    chargeFlowActive: 0,
    crewClearPerimeter: 1.0,
    aeroSmokeIntensity: 0.14,
    carStanceDropM: 0.068,
    carLaunchRakeRad: -0.016,
    carWingOverride: true,
    carWingTargetAngleBoost: 0.12,
    caliperAmberGlow: 1.0,
    simulatedWheelSpeedKmh: 0,
    telemetryHeadline: 'LAUNCH CLEARANCE',
    telemetryMetricA: 'TORQUE PRELOAD',
    telemetryMetricB: 'GREEN GO · 2.10s',
    statusColorInt: 0x84cc16,
    cameraHint: { yaw: -0.84, pitch: 0.18, radius: 6.68 },
  },
};

export function getPitCrewPhaseSpec(phase: PitCrewPhaseId): PitCrewPhaseSpec {
  return PHASE_SPEC_MAP[phase] ?? PIT_CREW_PHASES[0];
}

export function getPitCrewChoreographyTargets(
  phase: PitCrewPhaseId,
): PitCrewChoreographyTargets {
  return CHOREOGRAPHY_TARGETS[phase] ?? CHOREOGRAPHY_TARGETS['engineer-brief'];
}

export function createInitialPitCrewState(
  initialPhase: PitCrewPhaseId = 'engineer-brief',
  autoCycle = true,
): PitCrewDirectorState {
  return {
    activePhase: PHASE_SPEC_MAP[initialPhase] ? initialPhase : 'engineer-brief',
    autoCycle,
    phaseElapsedSec: 0,
    cycleCount: 0,
    lastTransitionSeq: 0,
  };
}

export function selectPitCrewPhase(
  state: PitCrewDirectorState,
  phase: PitCrewPhaseId,
  keepAutoCycle = false,
): PitCrewDirectorState {
  if (!PHASE_SPEC_MAP[phase]) return state;
  return {
    activePhase: phase,
    autoCycle: keepAutoCycle ? state.autoCycle : false,
    phaseElapsedSec: 0,
    cycleCount: state.cycleCount,
    lastTransitionSeq: state.lastTransitionSeq + 1,
  };
}

export function togglePitCrewAutoCycle(
  state: PitCrewDirectorState,
): PitCrewDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
    phaseElapsedSec: 0,
  };
}

export function advancePitCrewPhase(
  state: PitCrewDirectorState,
): PitCrewDirectorState {
  const cur = getPitCrewPhaseSpec(state.activePhase);
  const nextIndex = (cur.index + 1) % PIT_CREW_PHASES.length;
  const wrapped = nextIndex === 0;
  return {
    ...state,
    activePhase: PIT_CREW_PHASES[nextIndex].id,
    phaseElapsedSec: 0,
    cycleCount: wrapped ? state.cycleCount + 1 : state.cycleCount,
    lastTransitionSeq: state.lastTransitionSeq + 1,
  };
}

export function stepPitCrewDirector(
  state: PitCrewDirectorState,
  rawDtSec: number,
): PitCrewDirectorState {
  const dt = Number.isFinite(rawDtSec) ? Math.max(0, Math.min(0.25, rawDtSec)) : 0;
  if (dt === 0) return state;

  const nextElapsed = state.phaseElapsedSec + dt;
  if (!state.autoCycle) {
    return {
      ...state,
      phaseElapsedSec: nextElapsed,
    };
  }

  const currentSpec = getPitCrewPhaseSpec(state.activePhase);
  if (nextElapsed >= currentSpec.durationSec) {
    const advanced = advancePitCrewPhase(state);
    return {
      ...advanced,
      phaseElapsedSec: Math.max(0, nextElapsed - currentSpec.durationSec),
    };
  }

  return {
    ...state,
    phaseElapsedSec: nextElapsed,
  };
}
