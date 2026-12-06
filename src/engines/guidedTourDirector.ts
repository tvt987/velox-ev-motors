export type GuidedTourStopId =
  | 'nose-aero'
  | 'gullwing-cockpit'
  | 'rear-inverter'
  | 'showroom-turntable';

export interface GuidedTourCameraPose {
  yaw: number;
  pitch: number;
  radius: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export interface GuidedTourStopSpec {
  id: GuidedTourStopId;
  index: number;
  labelEn: string;
  labelVi: string;
  shortEn: string;
  shortVi: string;
  badgeEn: string;
  badgeVi: string;
  accentHex: string;
  durationSec: number;
  glideSec: number;
  yawDriftPerSec: number;
  openDoorsHint: boolean;
  spoilerHint: boolean;
  pose: GuidedTourCameraPose;
}

export interface GuidedTourState {
  active: boolean;
  stopIndex: number;
  stopElapsedSec: number;
  transitionSeq: number;
  completedLoops: number;
  fromPose: GuidedTourCameraPose | null;
}

export interface GuidedTourPoseSample {
  yaw: number;
  pitch: number;
  radius: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  stopIndex: number;
  stopId: GuidedTourStopId;
  stopProgress: number;
  isGliding: boolean;
  openDoorsHint: boolean;
  spoilerHint: boolean;
}

export const GUIDED_TOUR_STOPS: readonly GuidedTourStopSpec[] = [
  {
    id: 'nose-aero',
    index: 0,
    labelEn: 'Sculpted Hypercar Nose & Active Aero',
    labelVi: 'Mũi Siêu Xe & Khí Động Chủ Động',
    shortEn: 'Nose & Aero',
    shortVi: 'Mũi & Khí Động',
    badgeEn: '01/04 · SCULPTED NOSE & ACTIVE AERO',
    badgeVi: '01/04 · MŨI XE & KHÍ ĐỘNG CHỦ ĐỘNG',
    accentHex: '#38bdf8',
    durationSec: 5.5,
    glideSec: 1.7,
    yawDriftPerSec: 0.085,
    openDoorsHint: false,
    spoilerHint: false,
    pose: {
      yaw: -1.32,
      pitch: 0.16,
      radius: 4.95,
      lookX: -1.16,
      lookY: 0.54,
      lookZ: 0.04,
    },
  },
  {
    id: 'gullwing-cockpit',
    index: 1,
    labelEn: 'Gullwing Cockpit & Test Driver',
    labelVi: 'Khoang Cánh Chim & Tay Lái Thử',
    shortEn: 'Gullwing Cockpit',
    shortVi: 'Khoang Cánh Chim',
    badgeEn: '02/04 · GULLWING COCKPIT & TEST DRIVER',
    badgeVi: '02/04 · KHOANG CÁNH CHIM & TAY LÁI THỬ',
    accentHex: '#84cc16',
    durationSec: 5.5,
    glideSec: 1.8,
    yawDriftPerSec: 0.09,
    openDoorsHint: true,
    spoilerHint: false,
    pose: {
      yaw: -0.48,
      pitch: 0.3,
      radius: 5.55,
      lookX: -0.06,
      lookY: 0.86,
      lookZ: 0.04,
    },
  },
  {
    id: 'rear-inverter',
    index: 2,
    labelEn: 'Rear Diffuser & Tri-Motor Inverter',
    labelVi: 'Bộ Khuếch Tán & Biến Tần 3 Động Cơ',
    shortEn: 'Rear & Tri-Motor',
    shortVi: 'Đuôi & Biến Tần',
    badgeEn: '03/04 · REAR DIFFUSER & TRI-MOTOR INVERTER',
    badgeVi: '03/04 · KHUẾCH TÁN & BIẾN TẦN 3 ĐỘNG CƠ',
    accentHex: '#22d3ee',
    durationSec: 5.5,
    glideSec: 1.9,
    yawDriftPerSec: 0.085,
    openDoorsHint: false,
    spoilerHint: true,
    pose: {
      yaw: 1.26,
      pitch: 0.22,
      radius: 4.95,
      lookX: 1.05,
      lookY: 0.6,
      lookZ: 0.0,
    },
  },
  {
    id: 'showroom-turntable',
    index: 3,
    labelEn: 'Full Showroom Turntable',
    labelVi: 'Toàn Cảnh Sân Khấu Showroom',
    shortEn: 'Full Showroom',
    shortVi: 'Toàn Cảnh',
    badgeEn: '04/04 · FULL SHOWROOM TURNTABLE',
    badgeVi: '04/04 · TOÀN CẢNH SHOWROOM',
    accentHex: '#a3e635',
    durationSec: 6.0,
    glideSec: 1.9,
    yawDriftPerSec: 0.135,
    openDoorsHint: false,
    spoilerHint: false,
    pose: {
      yaw: -0.76,
      pitch: 0.23,
      radius: 7.05,
      lookX: 0.12,
      lookY: 0.58,
      lookZ: -0.06,
    },
  },
] as const;

const TAU = Math.PI * 2;

export function shortestAngleDelta(fromRad: number, toRad: number): number {
  if (!Number.isFinite(fromRad) || !Number.isFinite(toRad)) return 0;
  let diff = (((toRad - fromRad + Math.PI) % TAU) + TAU) % TAU - Math.PI;
  if (diff < -Math.PI) diff += TAU;
  return diff;
}

export function smootherstep(t: number): number {
  if (!Number.isFinite(t)) return 0;
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function getGuidedTourStopSpec(index: number): GuidedTourStopSpec {
  const count = GUIDED_TOUR_STOPS.length;
  const safeIdx = ((Math.trunc(Number.isFinite(index) ? index : 0) % count) + count) % count;
  return GUIDED_TOUR_STOPS[safeIdx];
}

export function cloneCameraPose(pose: GuidedTourCameraPose): GuidedTourCameraPose {
  return {
    yaw: pose.yaw,
    pitch: pose.pitch,
    radius: pose.radius,
    lookX: pose.lookX,
    lookY: pose.lookY,
    lookZ: pose.lookZ,
  };
}

export function createInitialGuidedTourState(active = false): GuidedTourState {
  return {
    active,
    stopIndex: 0,
    stopElapsedSec: 0,
    transitionSeq: 0,
    completedLoops: 0,
    fromPose: null,
  };
}

export function startGuidedTour(
  state: GuidedTourState,
  currentPose: GuidedTourCameraPose | null = null,
  startStopIndex = 0,
): GuidedTourState {
  const spec = getGuidedTourStopSpec(startStopIndex);
  return {
    active: true,
    stopIndex: spec.index,
    stopElapsedSec: 0,
    transitionSeq: state.transitionSeq + 1,
    completedLoops: state.completedLoops,
    fromPose: currentPose ? cloneCameraPose(currentPose) : null,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
    fromPose: null,
  };
}

export function toggleGuidedTour(
  state: GuidedTourState,
  currentPose: GuidedTourCameraPose | null = null,
): GuidedTourState {
  return state.active ? stopGuidedTour(state) : startGuidedTour(state, currentPose, 0);
}

export function jumpToGuidedTourStop(
  state: GuidedTourState,
  stopIndex: number,
  currentPose: GuidedTourCameraPose | null = null,
): GuidedTourState {
  const target = getGuidedTourStopSpec(stopIndex);
  const sampledFrom = currentPose
    ? cloneCameraPose(currentPose)
    : sampleGuidedTourPose(state);
  return {
    active: true,
    stopIndex: target.index,
    stopElapsedSec: 0,
    transitionSeq: state.transitionSeq + 1,
    completedLoops: state.completedLoops,
    fromPose: {
      yaw: sampledFrom.yaw,
      pitch: sampledFrom.pitch,
      radius: sampledFrom.radius,
      lookX: sampledFrom.lookX,
      lookY: sampledFrom.lookY,
      lookZ: sampledFrom.lookZ,
    },
  };
}

export function stepGuidedTour(
  state: GuidedTourState,
  rawDtSec: number,
  reducedMotion = false,
): GuidedTourState {
  if (!state.active) return state;
  const dt = Number.isFinite(rawDtSec) ? Math.max(0, Math.min(0.05, rawDtSec)) : 0;
  if (dt === 0) return state;

  const currentSpec = getGuidedTourStopSpec(state.stopIndex);
  const nextElapsed = state.stopElapsedSec + dt * (reducedMotion ? 0.55 : 1.0);

  if (nextElapsed >= currentSpec.durationSec) {
    const endPose = sampleGuidedTourPose({
      ...state,
      stopElapsedSec: currentSpec.durationSec,
    });
    const nextIndex = (currentSpec.index + 1) % GUIDED_TOUR_STOPS.length;
    const wrapped = nextIndex === 0;
    return {
      active: true,
      stopIndex: nextIndex,
      stopElapsedSec: Math.max(0, nextElapsed - currentSpec.durationSec),
      transitionSeq: state.transitionSeq + 1,
      completedLoops: wrapped ? state.completedLoops + 1 : state.completedLoops,
      fromPose: {
        yaw: endPose.yaw,
        pitch: endPose.pitch,
        radius: endPose.radius,
        lookX: endPose.lookX,
        lookY: endPose.lookY,
        lookZ: endPose.lookZ,
      },
    };
  }

  return {
    ...state,
    stopElapsedSec: nextElapsed,
  };
}

export function sampleGuidedTourPose(
  state: GuidedTourState,
  out?: GuidedTourPoseSample,
): GuidedTourPoseSample {
  const spec = getGuidedTourStopSpec(state.stopIndex);
  const prevSpec = getGuidedTourStopSpec(spec.index - 1);
  const origin = state.fromPose ?? prevSpec.pose;

  const glideT = spec.glideSec > 0 ? Math.min(1, Math.max(0, state.stopElapsedSec / spec.glideSec)) : 1;
  const eased = smootherstep(glideT);
  const dwellSec = Math.max(0, state.stopElapsedSec - spec.glideSec);
  const dwellNorm = Math.min(1, dwellSec / Math.max(0.001, spec.durationSec - spec.glideSec));

  // Gentle crane drift after glide settles
  const targetYawWithDrift = spec.pose.yaw + spec.yawDriftPerSec * dwellSec;
  const targetPitchWithLift = spec.pose.pitch + Math.sin(dwellNorm * Math.PI) * 0.025;
  const targetRadiusWithBreath = spec.pose.radius - Math.sin(dwellNorm * Math.PI) * 0.14;

  const yaw = origin.yaw + shortestAngleDelta(origin.yaw, targetYawWithDrift) * eased;
  const pitch = origin.pitch + (targetPitchWithLift - origin.pitch) * eased;
  const radius = origin.radius + (targetRadiusWithBreath - origin.radius) * eased;
  const lookX = origin.lookX + (spec.pose.lookX - origin.lookX) * eased;
  const lookY = origin.lookY + (spec.pose.lookY - origin.lookY) * eased;
  const lookZ = origin.lookZ + (spec.pose.lookZ - origin.lookZ) * eased;

  const stopProgress = Math.max(0, Math.min(1, state.stopElapsedSec / Math.max(0.001, spec.durationSec)));
  const isGliding = glideT < 0.995;

  if (out) {
    out.yaw = yaw;
    out.pitch = pitch;
    out.radius = radius;
    out.lookX = lookX;
    out.lookY = lookY;
    out.lookZ = lookZ;
    out.stopIndex = spec.index;
    out.stopId = spec.id;
    out.stopProgress = stopProgress;
    out.isGliding = isGliding;
    out.openDoorsHint = spec.openDoorsHint;
    out.spoilerHint = spec.spoilerHint;
    return out;
  }

  return {
    yaw,
    pitch,
    radius,
    lookX,
    lookY,
    lookZ,
    stopIndex: spec.index,
    stopId: spec.id,
    stopProgress,
    isGliding,
    openDoorsHint: spec.openDoorsHint,
    spoilerHint: spec.spoilerHint,
  };
}
