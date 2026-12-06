import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import {
  DRIVE_GHOST_RIVAL_LIST,
  DRIVE_GHOST_RIVALS,
} from '../engines/drivePhysicsEngine';
import {
  getPitCrewPhaseSpec,
  PIT_CREW_PHASES,
  type PitCrewPhaseId,
} from '../engines/pitCrewActivityDirector';
import {
  getGuidedTourStopSpec,
  GUIDED_TOUR_STOPS,
} from '../engines/guidedTourDirector';
import type {
  CabinAmbientId,
  DriveCameraMode,
  DriveGhostRivalId,
  DriveMode,
  DrivePhysicsState,
  Language,
} from '../types/velox';
import {
  IconAeroWind,
  IconBolt,
  IconCameraTour,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconCockpitView,
  IconFlagCheckered,
  IconGauge,
  IconGullwingDoor,
  IconHeadlight,
  IconOrbit,
  IconReset,
  IconVolumeOff,
  IconVolumeOn,
} from './Icons';

export interface CabinAmbientPreset {
  id: CabinAmbientId;
  labelEn: string;
  labelVi: string;
  hex: string;
  lightHex: number;
}

export const CABIN_AMBIENT_PRESETS: CabinAmbientPreset[] = [
  { id: 'cobalt', labelEn: 'Cobalt Pulse', labelVi: 'Cobalt Xung', hex: '#38bdf8', lightHex: 0x38bdf8 },
  { id: 'emerald', labelEn: 'Emerald Calm', labelVi: 'Ngọc Lục Bảo', hex: '#34d399', lightHex: 0x34d399 },
  { id: 'crimson', labelEn: 'Crimson Track', labelVi: 'Đỏ Đường Đua', hex: '#fb7185', lightHex: 0xfb7185 },
  { id: 'champagne', labelEn: 'Champagne Lounge', labelVi: 'Champagne Ấm', hex: '#fbbf24', lightHex: 0xfbbf24 },
];

export interface PedalState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
}

/**
 * Direct DOM refs for 60 FPS Drive Mode HUD updates (Rule 9: zero React setState inside rAF).
 */
export interface DriveHudDomRefs {
  speedEl: RefObject<HTMLSpanElement | null>;
  zeroTo100El: RefObject<HTMLElement | null>;
  gCircleEl: RefObject<SVGCircleElement | null>;
  gTextEl: RefObject<HTMLSpanElement | null>;
  powerModeEl: RefObject<HTMLSpanElement | null>;
  powerValEl: RefObject<HTMLSpanElement | null>;
  powerBarEl: RefObject<HTMLDivElement | null>;
  discTempEl: RefObject<HTMLSpanElement | null>;
  wingBadgeEl: RefObject<HTMLSpanElement | null>;
  arLongGEl: RefObject<HTMLSpanElement | null>;
  arPowerEl: RefObject<HTMLSpanElement | null>;
  deltaReadoutEl: RefObject<HTMLSpanElement | null>;
  raceDistEl: RefObject<HTMLSpanElement | null>;
  ghostProgressEl: RefObject<HTMLDivElement | null>;
  playerProgressEl: RefObject<HTMLDivElement | null>;
  boostFillEl: RefObject<HTMLSpanElement | null>;
}

export function syncDriveHudDomRefs(
  refs: DriveHudDomRefs,
  telemetry: DrivePhysicsState,
  rivalShortName: string,
  isCockpit: boolean,
): void {
  const roundedSpeed = String(Math.round(telemetry.speedKmh));
  if (refs.speedEl.current && refs.speedEl.current.textContent !== roundedSpeed) {
    refs.speedEl.current.textContent = roundedSpeed;
    if (!isCockpit) {
      refs.speedEl.current.className = `text-2xl font-bold tracking-tight sm:text-3xl ${
        telemetry.speedKmh > 240
          ? 'text-lime-300'
          : telemetry.speedKmh > 120
            ? 'text-cyan-300'
            : 'text-white'
      }`;
    }
  }

  if (refs.zeroTo100El.current) {
    const zText = telemetry.zeroTo100Sec !== null ? `${telemetry.zeroTo100Sec.toFixed(2)}s` : '--';
    if (refs.zeroTo100El.current.textContent !== zText) {
      refs.zeroTo100El.current.textContent = zText;
    }
  }

  if (refs.gCircleEl.current) {
    const gDotX = Math.max(-18, Math.min(18, -telemetry.lateralG * 13));
    const gDotY = Math.max(-18, Math.min(18, -telemetry.longitudinalG * 13));
    refs.gCircleEl.current.setAttribute('cx', gDotX.toFixed(1));
    refs.gCircleEl.current.setAttribute('cy', gDotY.toFixed(1));
    refs.gCircleEl.current.setAttribute('fill', telemetry.brakeLightsOn ? '#fb7185' : '#a3e635');
  }

  if (refs.gTextEl.current) {
    const gTot = `${Math.hypot(telemetry.longitudinalG, telemetry.lateralG).toFixed(2)}G`;
    if (refs.gTextEl.current.textContent !== gTot) {
      refs.gTextEl.current.textContent = gTot;
    }
  }

  const isRegen = telemetry.powerKw < -5;
  if (refs.powerModeEl.current) {
    const modeLabel = isRegen ? 'REGEN' : '800V OUT';
    if (refs.powerModeEl.current.textContent !== modeLabel) {
      refs.powerModeEl.current.textContent = modeLabel;
      refs.powerModeEl.current.className = isRegen ? 'font-bold text-emerald-400' : 'text-slate-400';
    }
  }

  const powerStr = `${telemetry.powerKw >= 0 ? `+${telemetry.powerKw}` : telemetry.powerKw} kW`;
  if (refs.powerValEl.current && refs.powerValEl.current.textContent !== powerStr) {
    refs.powerValEl.current.textContent = powerStr;
    refs.powerValEl.current.className = isRegen ? 'font-bold text-emerald-300' : 'font-bold text-cyan-300';
  }

  if (refs.powerBarEl.current) {
    const powerPct = Math.min(100, Math.abs(telemetry.powerKw) / 9.5);
    refs.powerBarEl.current.style.width = `${Math.max(4, powerPct).toFixed(1)}%`;
    refs.powerBarEl.current.className = `h-full ${
      isRegen ? 'bg-emerald-400' : telemetry.boostActive ? 'bg-lime-400' : 'bg-cyan-400'
    }`;
  }

  if (refs.discTempEl.current) {
    const discTxt = `DISC ${telemetry.brakeTempC}°C`;
    if (refs.discTempEl.current.textContent !== discTxt) {
      refs.discTempEl.current.textContent = discTxt;
      refs.discTempEl.current.className =
        telemetry.brakeHeat > 0.35 ? 'font-bold text-orange-400' : 'text-slate-400';
    }
  }

  if (refs.wingBadgeEl.current) {
    const wingTxt = telemetry.airBrakeActive
      ? 'AIR-BRAKE +28°'
      : `WING ${Math.round(telemetry.wingAngleDeg)}°`;
    if (refs.wingBadgeEl.current.textContent !== wingTxt) {
      refs.wingBadgeEl.current.textContent = wingTxt;
      refs.wingBadgeEl.current.className = telemetry.airBrakeActive
        ? 'rounded bg-rose-500/25 px-1 font-bold text-rose-300'
        : 'text-slate-400';
    }
  }

  if (refs.arLongGEl.current) {
    const arG = `${telemetry.longitudinalG >= 0 ? '+' : ''}${telemetry.longitudinalG.toFixed(2)}G LONG`;
    if (refs.arLongGEl.current.textContent !== arG) {
      refs.arLongGEl.current.textContent = arG;
    }
  }

  if (refs.arPowerEl.current && refs.arPowerEl.current.textContent !== powerStr) {
    refs.arPowerEl.current.textContent = powerStr;
  }

  if (refs.deltaReadoutEl.current && telemetry.racePhase !== 'free') {
    const deltaTxt = isCockpit
      ? telemetry.raceDeltaM >= 0
        ? `+${telemetry.raceDeltaM.toFixed(1)}m vs ${rivalShortName}`
        : `${telemetry.raceDeltaM.toFixed(1)}m vs ${rivalShortName}`
      : telemetry.raceDeltaM >= 0
        ? `+${telemetry.raceDeltaM.toFixed(1)}m AHEAD`
        : `${telemetry.raceDeltaM.toFixed(1)}m BEHIND`;
    if (refs.deltaReadoutEl.current.textContent !== deltaTxt) {
      refs.deltaReadoutEl.current.textContent = deltaTxt;
      refs.deltaReadoutEl.current.className = isCockpit
        ? telemetry.raceDeltaM >= 0
          ? 'font-bold text-emerald-300'
          : 'font-bold text-rose-300'
        : `rounded px-2 py-0.5 font-bold ${
            telemetry.raceDeltaM >= 0
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/20 text-rose-300'
          }`;
    }
  }

  if (refs.raceDistEl.current) {
    const distTxt = `${Math.min(400, Math.round(telemetry.racePlayerDistanceM))}m / 400m`;
    if (refs.raceDistEl.current.textContent !== distTxt) {
      refs.raceDistEl.current.textContent = distTxt;
    }
  }

  if (refs.ghostProgressEl.current) {
    const ghostPct = Math.min(100, (telemetry.raceGhostDistanceM / telemetry.raceDistanceTargetM) * 100);
    refs.ghostProgressEl.current.style.width = `${ghostPct.toFixed(1)}%`;
  }

  if (refs.playerProgressEl.current) {
    const playerPct = Math.min(100, (telemetry.racePlayerDistanceM / telemetry.raceDistanceTargetM) * 100);
    refs.playerProgressEl.current.style.width = `${playerPct.toFixed(1)}%`;
  }

  if (refs.boostFillEl.current) {
    refs.boostFillEl.current.style.height = `${Math.round(telemetry.boostCharge * 100)}%`;
  }
}

interface DriveHudOverlayProps {
  telemetry: DrivePhysicsState;
  lang: Language;
  driveCameraMode: DriveCameraMode;
  audioEnabled: boolean;
  activeKeys: PedalState;
  domRefs?: DriveHudDomRefs;
  onSelectRival: (rivalId: DriveGhostRivalId) => void;
  onStartRace: () => void;
  onResetDrive: () => void;
  onToggleCameraMode: () => void;
  onToggleAudio: () => void;
  onPedalChange: (key: keyof PedalState, pressed: boolean) => void;
}

export function DriveHudOverlay({
  telemetry,
  lang,
  driveCameraMode,
  audioEnabled,
  activeKeys,
  domRefs,
  onSelectRival,
  onStartRace,
  onResetDrive,
  onToggleCameraMode,
  onToggleAudio,
  onPedalChange,
}: DriveHudOverlayProps) {
  const rival = DRIVE_GHOST_RIVALS[telemetry.raceRivalId];
  const isCockpit = driveCameraMode === 'cockpit';
  const powerPct = Math.min(100, Math.abs(telemetry.powerKw) / 9.5);
  const isRegen = telemetry.powerKw < -5;
  const gDotX = Math.max(-18, Math.min(18, -telemetry.lateralG * 13));
  const gDotY = Math.max(-18, Math.min(18, -telemetry.longitudinalG * 13));

  const bindPedal = (key: keyof PedalState) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onPedalChange(key, true);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      onPedalChange(key, false);
    },
    onPointerCancel: () => onPedalChange(key, false),
    onPointerLeave: () => onPedalChange(key, false),
  });

  const playerProgressPct = Math.min(
    100,
    (telemetry.racePlayerDistanceM / telemetry.raceDistanceTargetM) * 100,
  );
  const ghostProgressPct = Math.min(
    100,
    (telemetry.raceGhostDistanceM / telemetry.raceDistanceTargetM) * 100,
  );

  const countdownNum = Math.ceil(telemetry.countdownSec);

  return (
    <div
      data-testid="drive-mode-hud"
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5"
    >
      {/* Top Bar: Rival Selector + 0-400m Race Trigger + Camera/Audio Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#050914]/94 p-1.5 shadow-xl">
          <div
            className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-950/95 p-0.5"
            role="group"
            aria-label="Ghost rival selector"
          >
            {DRIVE_GHOST_RIVAL_LIST.map((r) => {
              const active = telemetry.raceRivalId === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  data-testid={`drive-rival-${r.id}`}
                  aria-pressed={active}
                  onClick={() => onSelectRival(r.id)}
                  className={`rounded px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/70'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {r.shortName}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="btn-race-ghost"
            onClick={onStartRace}
            className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-cyan-500 to-emerald-500 px-2.5 py-1 font-mono-tech text-[10px] font-bold tracking-wider text-slate-950 uppercase shadow-[0_0_16px_rgba(34,211,238,0.4)] transition-transform hover:brightness-110 active:scale-95 cursor-pointer"
          >
            <IconFlagCheckered className="h-3.5 w-3.5" />
            <span>{lang === 'vi' ? 'Đua Ghost (0–400m)' : 'Race Ghost (0–400m)'}</span>
          </button>

          <button
            type="button"
            data-testid="btn-drive-reset"
            onClick={onResetDrive}
            title={lang === 'vi' ? 'Đặt lại đường chạy' : 'Reset track run'}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900/95 px-2 py-1 font-mono-tech text-[10px] font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <IconReset className="h-3 w-3" />
            <span className="hidden sm:inline">{lang === 'vi' ? 'Đặt lại' : 'Reset'}</span>
          </button>
        </div>

        {/* Right Quick Controls: Chase/Cockpit POV + 800V Audio Synth */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-testid="btn-drive-camera"
            aria-pressed={isCockpit}
            onClick={onToggleCameraMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono-tech text-[10px] font-bold tracking-wider uppercase transition-colors cursor-pointer ${
              isCockpit
                ? 'border-lime-400/80 bg-[#0d1c0c]/94 text-lime-200 shadow-[0_0_14px_rgba(132,204,22,0.3)]'
                : 'border-slate-700/80 bg-[#050914]/94 text-slate-200 hover:border-cyan-400/70'
            }`}
          >
            <IconCockpitView className="h-3.5 w-3.5" />
            <span>
              {isCockpit
                ? lang === 'vi'
                  ? 'Góc Khoang Lái'
                  : 'Cockpit POV'
                : lang === 'vi'
                  ? 'Cam Đuổi'
                  : 'Chase Cam'}
            </span>
          </button>

          <button
            type="button"
            data-testid="btn-drive-audio"
            aria-pressed={audioEnabled}
            onClick={onToggleAudio}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono-tech text-[10px] font-bold tracking-wider uppercase transition-colors cursor-pointer ${
              audioEnabled
                ? 'border-cyan-400/80 bg-[#061826]/94 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                : 'border-slate-700/80 bg-[#050914]/94 text-slate-300 hover:border-slate-500'
            }`}
          >
            {audioEnabled ? (
              <IconVolumeOn className="h-3.5 w-3.5 text-cyan-300" />
            ) : (
              <IconVolumeOff className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span className="hidden sm:inline">800V Audio</span>
          </button>
        </div>
      </div>

      {/* Upper-Center Stage: Countdown / Live Ghost Race Split / Windshield AR Projection */}
      <div className="flex flex-1 flex-col items-center justify-start gap-1.5 pt-1.5">
        {telemetry.racePhase === 'countdown' && (
          <div
            data-testid="drive-race-countdown"
            className="mt-4 flex flex-col items-center rounded-2xl border border-cyan-400/60 bg-[#040916]/95 px-6 py-3 shadow-[0_0_32px_rgba(34,211,238,0.35)]"
          >
            <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-cyan-300 uppercase">
              0–400M DRAG VS {rival.shortName}
            </span>
            <span className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
              {countdownNum > 0 ? countdownNum : 'LAUNCH!'}
            </span>
            <span className="font-mono-tech text-[10px] text-lime-300">
              {lang === 'vi'
                ? '800V LAUNCH CONTROL ĐÃ NẠP'
                : '800V LAUNCH CONTROL ARMED'}
            </span>
          </div>
        )}

        {!isCockpit && (telemetry.racePhase === 'racing' || telemetry.racePhase === 'finished') && (
          <div
            data-testid="drive-ghost-delta-bar"
            className="w-full max-w-md rounded-xl border border-cyan-400/45 bg-[#040916]/94 px-3 py-1.5 shadow-lg"
          >
            <div className="flex items-center justify-between gap-2 font-mono-tech text-[11px]">
              <span className="font-semibold text-slate-300">
                VS <span className="text-cyan-300">{rival.shortName}</span>
              </span>
              <span
                ref={domRefs?.deltaReadoutEl}
                data-testid="drive-delta-readout"
                className={`rounded px-2 py-0.5 font-bold ${
                  telemetry.raceDeltaM >= 0
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {telemetry.raceDeltaM >= 0
                  ? `+${telemetry.raceDeltaM.toFixed(1)}m AHEAD`
                  : `${telemetry.raceDeltaM.toFixed(1)}m BEHIND`}
              </span>
              <span ref={domRefs?.raceDistEl} className="text-slate-300">
                {Math.min(400, Math.round(telemetry.racePlayerDistanceM))}m / 400m
              </span>
            </div>

            <div className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
              <div
                ref={domRefs?.ghostProgressEl}
                className="absolute inset-y-0 left-0 bg-cyan-400/50"
                style={{ width: `${ghostProgressPct}%` }}
              />
              <div
                ref={domRefs?.playerProgressEl}
                className="absolute inset-y-0 left-0 bg-lime-400/90"
                style={{ width: `${playerProgressPct}%` }}
              />
            </div>

            {telemetry.racePhase === 'finished' && (
              <div
                data-testid="drive-race-finish-banner"
                className="pointer-events-auto mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/70 pt-1.5 font-mono-tech text-[11px]"
              >
                <div>
                  <span
                    className={`font-bold uppercase ${
                      telemetry.raceWinner === 'player'
                        ? 'text-lime-300'
                        : telemetry.raceWinner === 'ghost'
                          ? 'text-cyan-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {telemetry.raceWinner === 'player'
                      ? '400M VELOX VICTORY'
                      : telemetry.raceWinner === 'ghost'
                        ? `400M ${rival.shortName.toUpperCase()} WINS`
                        : '400M PHOTO FINISH'}
                  </span>
                  <div className="text-[10px] text-slate-300">
                    VELOX {telemetry.racePlayerFinishSec ? `${telemetry.racePlayerFinishSec.toFixed(2)}s` : 'DNF'} ·{' '}
                    GHOST {telemetry.raceGhostFinishSec ? `${telemetry.raceGhostFinishSec.toFixed(2)}s` : '--'}
                    {telemetry.zeroTo100Sec !== null && ` · 0–100 ${telemetry.zeroTo100Sec.toFixed(2)}s`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartRace}
                  className="rounded-md bg-cyan-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 uppercase hover:bg-cyan-400 cursor-pointer"
                >
                  {lang === 'vi' ? 'Đua lại' : 'Rematch'}
                </button>
              </div>
            )}
          </div>
        )}

        {isCockpit && telemetry.racePhase !== 'countdown' && (
          <div
            data-testid="windshield-ar-hud"
            className="mt-2 mr-auto ml-2 flex items-center gap-3.5 rounded-xl border border-cyan-400/40 bg-[#030b18]/88 px-4 py-2 shadow-[0_0_24px_rgba(34,211,238,0.18)] sm:ml-6"
          >
            <div className="h-9 w-1 rounded-full bg-gradient-to-b from-transparent via-cyan-400/90 to-transparent" />
            <div className="text-center font-mono-tech">
              <div className="text-[9px] font-semibold tracking-[0.2em] text-cyan-300/90 uppercase">
                AR WINDSHIELD HUD
              </div>
              <div className="flex items-baseline justify-center gap-1.5">
                <span
                  ref={domRefs?.speedEl}
                  data-testid="drive-speed-readout"
                  className="text-3xl font-bold tracking-tight text-white"
                >
                  {Math.round(telemetry.speedKmh)}
                </span>
                <span className="text-[10px] font-semibold text-cyan-300">KM/H</span>
              </div>
            </div>
            <div className="flex flex-col font-mono-tech text-[10px] text-cyan-100">
              <span ref={domRefs?.arLongGEl}>
                {telemetry.longitudinalG >= 0 ? '+' : ''}
                {telemetry.longitudinalG.toFixed(2)}G LONG
              </span>
              <span ref={domRefs?.arPowerEl}>
                {telemetry.powerKw >= 0 ? `+${telemetry.powerKw}` : telemetry.powerKw} kW
              </span>
              {telemetry.racePhase !== 'free' && (
                <span
                  ref={domRefs?.deltaReadoutEl}
                  data-testid="drive-delta-readout"
                  className={telemetry.raceDeltaM >= 0 ? 'font-bold text-emerald-300' : 'font-bold text-rose-300'}
                >
                  {telemetry.raceDeltaM >= 0
                    ? `+${telemetry.raceDeltaM.toFixed(1)}m vs ${rival.shortName}`
                    : `${telemetry.raceDeltaM.toFixed(1)}m vs ${rival.shortName}`}
                </span>
              )}
              {telemetry.airBrakeActive && (
                <span className="font-bold text-rose-400">AIR-BRAKE +28°</span>
              )}
            </div>
            <div className="h-9 w-1 rounded-full bg-gradient-to-b from-transparent via-cyan-400/90 to-transparent" />
          </div>
        )}
      </div>

      {/* Bottom Row: On-Screen Steer Paddles + Gran Turismo Telemetry Pod + Pedals */}
      <div className="flex items-end justify-between gap-2 pb-10">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-testid="pedal-steer-left"
            aria-label="Steer Left"
            {...bindPedal('left')}
            className={`flex h-10 w-10 flex-col items-center justify-center rounded-xl border font-mono-tech text-[9px] font-bold transition-colors select-none cursor-pointer sm:h-11 sm:w-11 ${
              activeKeys.left
                ? 'border-cyan-400 bg-cyan-500/35 text-white shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                : 'border-slate-700/80 bg-[#050914]/94 text-slate-200 hover:border-cyan-400/60'
            }`}
          >
            <IconChevronLeft className="h-4 w-4" />
            <span>A</span>
          </button>
          <button
            type="button"
            data-testid="pedal-steer-right"
            aria-label="Steer Right"
            {...bindPedal('right')}
            className={`flex h-10 w-10 flex-col items-center justify-center rounded-xl border font-mono-tech text-[9px] font-bold transition-colors select-none cursor-pointer sm:h-11 sm:w-11 ${
              activeKeys.right
                ? 'border-cyan-400 bg-cyan-500/35 text-white shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                : 'border-slate-700/80 bg-[#050914]/94 text-slate-200 hover:border-cyan-400/60'
            }`}
          >
            <IconChevronRight className="h-4 w-4" />
            <span>D</span>
          </button>
        </div>

        {!isCockpit && (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-700/80 bg-[#040812]/94 px-3 py-1.5 shadow-2xl sm:gap-3.5 sm:px-4">
            <div className="hidden flex-col items-center sm:flex">
              <svg viewBox="-22 -22 44 44" className="h-10 w-10" aria-label="G-Force telemetry meter">
                <circle cx="0" cy="0" r="20" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
                <circle cx="0" cy="0" r="12" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="0.8" />
                <line x1="-20" y1="0" x2="20" y2="0" stroke="rgba(148,163,184,0.2)" strokeWidth="0.8" />
                <line x1="0" y1="-20" x2="0" y2="20" stroke="rgba(148,163,184,0.2)" strokeWidth="0.8" />
                <circle
                  ref={domRefs?.gCircleEl}
                  cx={gDotX}
                  cy={gDotY}
                  r="3.8"
                  fill={telemetry.brakeLightsOn ? '#fb7185' : '#a3e635'}
                />
              </svg>
              <span ref={domRefs?.gTextEl} className="font-mono-tech text-[9px] text-slate-400">
                {Math.hypot(telemetry.longitudinalG, telemetry.lateralG).toFixed(2)}G
              </span>
            </div>

            <div className="min-w-[82px] text-center font-mono-tech">
              <div className="flex items-baseline justify-center gap-1">
                <span
                  ref={domRefs?.speedEl}
                  data-testid="drive-speed-readout"
                  className={`text-2xl font-bold tracking-tight sm:text-3xl ${
                    telemetry.speedKmh > 240
                      ? 'text-lime-300'
                      : telemetry.speedKmh > 120
                        ? 'text-cyan-300'
                        : 'text-white'
                  }`}
                >
                  {Math.round(telemetry.speedKmh)}
                </span>
                <span className="text-[10px] text-slate-400">km/h</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 text-[9px] text-slate-400">
                <span>
                  0–100:{' '}
                  <strong ref={domRefs?.zeroTo100El} className="text-slate-200">
                    {telemetry.zeroTo100Sec !== null ? `${telemetry.zeroTo100Sec.toFixed(2)}s` : '--'}
                  </strong>
                </span>
              </div>
            </div>

            <div className="hidden w-32 flex-col gap-1 font-mono-tech sm:flex md:w-40">
              <div className="flex items-center justify-between text-[9px]">
                <span
                  ref={domRefs?.powerModeEl}
                  className={isRegen ? 'font-bold text-emerald-400' : 'text-slate-400'}
                >
                  {isRegen ? 'REGEN' : '800V OUT'}
                </span>
                <span
                  ref={domRefs?.powerValEl}
                  className={isRegen ? 'font-bold text-emerald-300' : 'font-bold text-cyan-300'}
                >
                  {telemetry.powerKw >= 0 ? `+${telemetry.powerKw}` : telemetry.powerKw} kW
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  ref={domRefs?.powerBarEl}
                  className={`h-full ${
                    isRegen
                      ? 'bg-emerald-400'
                      : telemetry.boostActive
                        ? 'bg-lime-400'
                        : 'bg-cyan-400'
                  }`}
                  style={{ width: `${Math.max(4, powerPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px]">
                <span
                  ref={domRefs?.discTempEl}
                  className={
                    telemetry.brakeHeat > 0.35
                      ? 'font-bold text-orange-400'
                      : 'text-slate-400'
                  }
                >
                  DISC {telemetry.brakeTempC}°C
                </span>
                <span
                  ref={domRefs?.wingBadgeEl}
                  className={
                    telemetry.airBrakeActive
                      ? 'rounded bg-rose-500/25 px-1 font-bold text-rose-300'
                      : 'text-slate-400'
                  }
                >
                  {telemetry.airBrakeActive
                    ? 'AIR-BRAKE +28°'
                    : `WING ${Math.round(telemetry.wingAngleDeg)}°`}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-testid="pedal-brake"
            {...bindPedal('brake')}
            className={`flex h-10 flex-col items-center justify-center rounded-xl border px-2.5 font-mono-tech text-[9px] font-bold uppercase transition-colors select-none cursor-pointer sm:h-11 sm:px-3 ${
              activeKeys.brake
                ? 'border-rose-400 bg-rose-500/40 text-white shadow-[0_0_16px_rgba(244,63,94,0.5)]'
                : 'border-rose-500/50 bg-[#14060b]/94 text-rose-200 hover:border-rose-400'
            }`}
          >
            <span>{lang === 'vi' ? 'Phanh' : 'Brake'}</span>
            <span className="text-[8px] opacity-75">S / SPC</span>
          </button>

          <button
            type="button"
            data-testid="pedal-boost"
            {...bindPedal('boost')}
            className={`relative flex h-10 flex-col items-center justify-center overflow-hidden rounded-xl border px-2.5 font-mono-tech text-[9px] font-bold uppercase transition-colors select-none cursor-pointer sm:h-11 sm:px-3 ${
              activeKeys.boost && telemetry.boostCharge > 0.05
                ? 'border-lime-300 bg-lime-500/35 text-white shadow-[0_0_18px_rgba(132,204,22,0.55)]'
                : 'border-cyan-500/50 bg-[#05101b]/94 text-cyan-200 hover:border-cyan-400'
            }`}
          >
            <span
              ref={domRefs?.boostFillEl}
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-cyan-400/20"
              style={{ height: `${Math.round(telemetry.boostCharge * 100)}%` }}
            />
            <IconBolt className="relative h-3.5 w-3.5 text-lime-300" />
            <span className="relative text-[8px]">BOOST</span>
          </button>

          <button
            type="button"
            data-testid="pedal-gas"
            {...bindPedal('throttle')}
            className={`flex h-10 flex-col items-center justify-center rounded-xl border px-3.5 font-mono-tech text-[10px] font-bold uppercase transition-colors select-none cursor-pointer sm:h-11 sm:px-4 ${
              activeKeys.throttle
                ? 'border-lime-300 bg-lime-500 text-slate-950 shadow-[0_0_20px_rgba(132,204,22,0.65)]'
                : 'border-lime-400/75 bg-[#0e1c0c]/94 text-lime-200 hover:bg-lime-500/35'
            }`}
          >
            <span>{lang === 'vi' ? 'Đạp Ga' : 'Gas'}</span>
            <span className="text-[8px] opacity-80">HOLD W</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface CockpitOsDeckProps {
  lang: Language;
  isDriveMode: boolean;
  cabinAmbient: CabinAmbientId;
  driveMode: DriveMode;
  headlightsOn: boolean;
  openDoors: boolean;
  audioEnabled: boolean;
  onSelectAmbient: (ambient: CabinAmbientId) => void;
  onChangeDriveMode: (mode: DriveMode) => void;
  onToggleHeadlights: () => void;
  onToggleDoors: () => void;
  onToggleAudio: () => void;
}

export function CockpitOsDeck({
  lang,
  isDriveMode,
  cabinAmbient,
  driveMode,
  headlightsOn,
  openDoors,
  audioEnabled,
  onSelectAmbient,
  onChangeDriveMode,
  onToggleHeadlights,
  onToggleDoors,
  onToggleAudio,
}: CockpitOsDeckProps) {
  const activePreset =
    CABIN_AMBIENT_PRESETS.find((p) => p.id === cabinAmbient) ?? CABIN_AMBIENT_PRESETS[0];

  return (
    <div
      data-testid="velox-os-console"
      className={`pointer-events-auto absolute z-30 w-[244px] rounded-xl border border-slate-700/85 bg-[#050914]/95 p-2.5 shadow-2xl sm:w-[264px] ${
        isDriveMode ? 'top-14 right-2.5 sm:right-3.5' : 'right-2.5 bottom-14 sm:right-3.5'
      }`}
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-1.5">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full shadow-sm"
            style={{ backgroundColor: activePreset.hex, boxShadow: `0 0 8px ${activePreset.hex}` }}
          />
          <span className="font-mono-tech text-[10px] font-bold tracking-[0.14em] text-slate-100 uppercase">
            VELOX OS 4.0
          </span>
        </div>
        <span className="font-mono-tech text-[9px] text-slate-400">
          {lang === 'vi' ? activePreset.labelVi : activePreset.labelEn}
        </span>
      </div>

      <div className="mb-2">
        <div className="mb-1 font-mono-tech text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
          {lang === 'vi' ? 'Đèn Viền Nội Thất LED' : 'Cabin Ambient LED'}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {CABIN_AMBIENT_PRESETS.map((preset) => {
            const active = cabinAmbient === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`ambient-led-${preset.id}`}
                aria-label={lang === 'vi' ? preset.labelVi : preset.labelEn}
                aria-pressed={active}
                onClick={() => onSelectAmbient(preset.id)}
                className={`flex flex-col items-center gap-1 rounded-md border px-1 py-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-white/80 bg-slate-800/95'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
                }`}
              >
                <span
                  className="h-3 w-6 rounded-full"
                  style={{
                    backgroundColor: preset.hex,
                    boxShadow: active ? `0 0 10px ${preset.hex}` : 'none',
                  }}
                />
                <span className="font-mono-tech text-[8px] font-semibold text-slate-300 uppercase">
                  {preset.id}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-2 grid grid-cols-3 gap-1 rounded-md border border-slate-800 bg-slate-950/90 p-0.5">
        {(['eco', 'sport', 'track'] as const).map((m) => {
          const active = driveMode === m;
          return (
            <button
              key={m}
              type="button"
              data-testid={`velox-os-mode-${m}`}
              aria-pressed={active}
              onClick={() => onChangeDriveMode(m)}
              className={`rounded py-1 font-mono-tech text-[9px] font-bold uppercase transition-colors cursor-pointer ${
                active
                  ? m === 'track'
                    ? 'bg-rose-600 text-white'
                    : 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {m}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          data-testid="velox-os-beams"
          aria-pressed={headlightsOn}
          onClick={onToggleHeadlights}
          className={`flex flex-col items-center gap-0.5 rounded-md border py-1.5 font-mono-tech text-[8px] font-bold uppercase transition-colors cursor-pointer ${
            headlightsOn
              ? 'border-cyan-400/75 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <IconHeadlight className="h-3.5 w-3.5" />
          <span>{lang === 'vi' ? 'Đèn Pha' : 'Beams'}</span>
        </button>

        <button
          type="button"
          data-testid="velox-os-doors"
          aria-pressed={openDoors}
          onClick={onToggleDoors}
          className={`flex flex-col items-center gap-0.5 rounded-md border py-1.5 font-mono-tech text-[8px] font-bold uppercase transition-colors cursor-pointer ${
            openDoors
              ? 'border-lime-400/75 bg-lime-500/20 text-lime-200'
              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <IconGullwingDoor className="h-3.5 w-3.5" />
          <span>{lang === 'vi' ? 'Cửa Xe' : 'Doors'}</span>
        </button>

        <button
          type="button"
          data-testid="velox-os-audio"
          aria-pressed={audioEnabled}
          onClick={onToggleAudio}
          className={`flex flex-col items-center gap-0.5 rounded-md border py-1.5 font-mono-tech text-[8px] font-bold uppercase transition-colors cursor-pointer ${
            audioEnabled
              ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          {audioEnabled ? (
            <IconVolumeOn className="h-3.5 w-3.5" />
          ) : (
            <IconVolumeOff className="h-3.5 w-3.5" />
          )}
          <span>Synth</span>
        </button>
      </div>
    </div>
  );
}

interface PitLaneScenarioBarProps {
  lang: Language;
  activePhase: PitCrewPhaseId;
  autoCycle: boolean;
  onSelectPhase: (phase: PitCrewPhaseId) => void;
  onToggleAutoCycle: () => void;
}

function renderPhaseIcon(phase: PitCrewPhaseId) {
  switch (phase) {
    case 'engineer-brief':
      return <IconGauge className="h-3 w-3 shrink-0" />;
    case 'pit-stop':
      return <IconBolt className="h-3 w-3 shrink-0" />;
    case 'aero-tunnel':
      return <IconAeroWind className="h-3 w-3 shrink-0" />;
    case 'launch-mode':
      return <IconFlagCheckered className="h-3 w-3 shrink-0" />;
  }
}

export function PitLaneScenarioBar({
  lang,
  activePhase,
  autoCycle,
  onSelectPhase,
  onToggleAutoCycle,
}: PitLaneScenarioBarProps) {
  const activeSpec = getPitCrewPhaseSpec(activePhase);

  return (
    <div
      data-testid="pit-lane-scenario-bar"
      className="pointer-events-none absolute inset-x-2 bottom-2.5 z-20 flex justify-center sm:inset-x-3"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-700/85 bg-[#050914]/92 px-2 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.68)] sm:gap-1.5 sm:px-2.5"
      >
        <div className="hidden items-center gap-1.5 border-r border-slate-700/80 pr-2 xl:flex">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor: activeSpec.accentHex,
              boxShadow: `0 0 8px ${activeSpec.accentHex}`,
            }}
          />
          <span className="font-mono-tech text-[9px] font-bold tracking-[0.14em] text-slate-300 uppercase">
            {lang === 'vi' ? 'ĐƯỜNG PIT' : 'PIT LANE'}
          </span>
          <span
            data-testid="pit-lane-phase-badge"
            className="rounded border border-slate-700/90 bg-slate-900/95 px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold tracking-wider uppercase"
            style={{ color: activeSpec.accentHex }}
          >
            {lang === 'vi' ? activeSpec.badgeVi : activeSpec.badgeEn}
          </span>
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-1"
          role="group"
          aria-label={lang === 'vi' ? 'Kịch bản đội Pit Lane' : 'Pit Lane Living Scenarios'}
        >
          {PIT_CREW_PHASES.map((phase) => {
            const active = activePhase === phase.id;
            const activeClass =
              phase.id === 'pit-stop'
                ? 'border-emerald-400/90 bg-emerald-500/25 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                : phase.id === 'launch-mode'
                  ? 'border-lime-400/90 bg-lime-500/25 text-lime-100 shadow-[0_0_12px_rgba(132,204,22,0.28)]'
                  : 'border-cyan-400/90 bg-cyan-500/25 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.28)]';

            return (
              <button
                key={phase.id}
                type="button"
                data-testid={`pit-phase-${phase.id}`}
                aria-pressed={active}
                onClick={() => onSelectPhase(phase.id)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[9px] font-semibold tracking-wide transition-colors cursor-pointer sm:px-2.5 sm:text-[10px] ${
                  active
                    ? activeClass
                    : 'border-slate-700/80 bg-slate-900/85 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {renderPhaseIcon(phase.id)}
                <span className="whitespace-nowrap">
                  {lang === 'vi' ? phase.labelVi : phase.labelEn}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="pit-phase-autocycle"
          aria-pressed={autoCycle}
          onClick={onToggleAutoCycle}
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[9px] font-semibold tracking-wide transition-colors cursor-pointer sm:text-[10px] ${
            autoCycle
              ? 'border-sky-400/80 bg-sky-500/20 text-sky-200'
              : 'border-slate-700/80 bg-slate-900/85 text-slate-400 hover:border-slate-500 hover:text-slate-200'
          }`}
        >
          <IconOrbit className="h-3 w-3 shrink-0" />
          <span className="whitespace-nowrap">
            {lang === 'vi' ? 'Tự Động' : 'Auto-Cycle'}
          </span>
        </button>
      </div>
    </div>
  );
}

interface GuidedTourOverlayProps {
  lang: Language;
  activeStopIndex: number;
  onSelectStop: (index: number) => void;
  onStopTour: () => void;
}

export function GuidedTourOverlay({
  lang,
  activeStopIndex,
  onSelectStop,
  onStopTour,
}: GuidedTourOverlayProps) {
  const activeStop = getGuidedTourStopSpec(activeStopIndex);

  return (
    <div
      data-testid="guided-tour-hud"
      className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-20 flex justify-start sm:top-3 sm:left-3"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-cyan-400/60 bg-[#050914]/94 px-2.5 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.68)]"
      >
        <div className="flex items-center gap-1.5 pr-1">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor: activeStop.accentHex,
              boxShadow: `0 0 8px ${activeStop.accentHex}`,
            }}
          />
          <IconCameraTour className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
          <span
            data-testid="guided-tour-stop-badge"
            className="font-mono-tech text-[10px] font-bold tracking-wider text-slate-100 uppercase"
          >
            {lang === 'vi' ? activeStop.badgeVi : activeStop.badgeEn}
          </span>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 border-l border-slate-700/80 pl-1.5"
          role="group"
          aria-label={lang === 'vi' ? 'Các điểm dừng tham quan 3D' : 'Guided 3D camera tour stops'}
        >
          {GUIDED_TOUR_STOPS.map((stop) => {
            const isCurrent = stop.index === activeStop.index;
            return (
              <button
                key={stop.id}
                type="button"
                data-testid={`guided-tour-stop-${stop.id}`}
                aria-pressed={isCurrent}
                onClick={() => onSelectStop(stop.index)}
                className={`rounded border px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold transition-colors cursor-pointer sm:text-[10px] ${
                  isCurrent
                    ? 'border-lime-400/90 bg-lime-500/25 text-lime-100'
                    : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:border-cyan-400/70 hover:text-white'
                }`}
              >
                {stop.index + 1}. {lang === 'vi' ? stop.shortVi : stop.shortEn}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="guided-tour-exit"
          onClick={onStopTour}
          aria-label={lang === 'vi' ? 'Dừng tham quan' : 'Stop guided tour'}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-300 transition-colors hover:border-rose-400/70 hover:text-white cursor-pointer"
        >
          <IconClose className="h-3 w-3" />
          <span className="hidden sm:inline">{lang === 'vi' ? 'Dừng' : 'Exit'}</span>
        </button>
      </div>
    </div>
  );
}
