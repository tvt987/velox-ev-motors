import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TranslationDict } from '../data/i18n';
import { EvHarmonicSynth } from '../engines/evHarmonicSynth';
import { simulateLaunchControlRun } from '../engines/launchControl';
import type {
  ComputedBuildSpec,
  DriveMode,
  LaunchTelemetrySample,
  SurfaceCondition,
} from '../types/velox';
import { clampFrameDelta, shouldRunRafLoop } from '../utils/studioMotion';
import { IconBolt, IconGauge, IconVolumeOff, IconVolumeOn } from './Icons';

interface LaunchControlLabProps {
  spec: ComputedBuildSpec;
  driveMode: DriveMode;
  onChangeDriveMode: (mode: DriveMode) => void;
  t: TranslationDict;
}

export function LaunchControlLab({
  spec,
  driveMode,
  onChangeDriveMode,
  t,
}: LaunchControlLabProps) {
  const [surface, setSurface] = useState<SurfaceCondition>('slicks');
  const [audioMuted, setAudioMuted] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  const [playbackTimeSec, setPlaybackTimeSec] = useState(0);

  const sectionRef = useRef<HTMLElement | null>(null);
  const synthRef = useRef<EvHarmonicSynth | null>(null);
  const rafRef = useRef<number>(0);
  const lastFrameMsRef = useRef<number>(0);
  const elapsedSecRef = useRef<number>(0);
  const isVisibleRef = useRef<boolean>(true);
  const isRunningRef = useRef<boolean>(false);

  const runResult = useMemo(
    () =>
      simulateLaunchControlRun(spec, {
        driveMode,
        surface,
        batterySocPct: 92,
      }),
    [spec, driveMode, surface],
  );

  const totalDurationSec = useMemo(() => {
    const lastSample = runResult.samples[runResult.samples.length - 1];
    return Math.min(10.2, lastSample ? lastSample.timeSec : 9.5);
  }, [runResult]);

  // Initialize & dispose Web Audio synth safely
  useEffect(() => {
    const synth = new EvHarmonicSynth();
    synthRef.current = synth;
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      synth.dispose();
      synthRef.current = null;
    };
  }, []);

  useEffect(() => {
    synthRef.current?.setMuted(audioMuted);
  }, [audioMuted]);

  // Reset run cleanly if vehicle spec / mode / surface changes while idle
  useEffect(() => {
    window.cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    isRunningRef.current = false;
    elapsedSecRef.current = 0;
    synthRef.current?.stop();
    setIsRunning(false);
    setHasCompleted(false);
    setPlaybackTimeSec(0);
  }, [spec.buildCode, driveMode, surface]);

  const stopRun = useCallback(() => {
    window.cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    isRunningRef.current = false;
    synthRef.current?.stop();
    setIsRunning(false);
  }, []);

  const handleReset = useCallback(() => {
    stopRun();
    elapsedSecRef.current = 0;
    setHasCompleted(false);
    setPlaybackTimeSec(0);
  }, [stopRun]);

  // Interpolate sample at current playback time
  const currentSample: LaunchTelemetrySample = useMemo(() => {
    const samples = runResult.samples;
    if (samples.length === 0) {
      return {
        timeSec: 0,
        speedKmh: 0,
        accelerationG: 0,
        torqueNm: 0,
        frontTorqueNm: 0,
        rearTorqueNm: 0,
        powerKw: 0,
        batteryDischargeKw: 0,
        distanceM: 0,
        wheelSlipPct: 0,
        downforceKg: 0,
      };
    }

    if (!isRunning && !hasCompleted && playbackTimeSec === 0) {
      return samples[0];
    }

    for (let i = 1; i < samples.length; i += 1) {
      if (samples[i].timeSec >= playbackTimeSec) {
        const prev = samples[i - 1];
        const next = samples[i];
        const span = Math.max(0.0001, next.timeSec - prev.timeSec);
        const f = Math.max(0, Math.min(1, (playbackTimeSec - prev.timeSec) / span));
        return {
          timeSec: Number(playbackTimeSec.toFixed(2)),
          speedKmh: Number((prev.speedKmh + (next.speedKmh - prev.speedKmh) * f).toFixed(1)),
          accelerationG: Number(
            (prev.accelerationG + (next.accelerationG - prev.accelerationG) * f).toFixed(2),
          ),
          torqueNm: Math.round(prev.torqueNm + (next.torqueNm - prev.torqueNm) * f),
          frontTorqueNm: Math.round(
            prev.frontTorqueNm + (next.frontTorqueNm - prev.frontTorqueNm) * f,
          ),
          rearTorqueNm: Math.round(
            prev.rearTorqueNm + (next.rearTorqueNm - prev.rearTorqueNm) * f,
          ),
          powerKw: Number((prev.powerKw + (next.powerKw - prev.powerKw) * f).toFixed(1)),
          batteryDischargeKw: Number(
            (
              prev.batteryDischargeKw +
              (next.batteryDischargeKw - prev.batteryDischargeKw) * f
            ).toFixed(1),
          ),
          distanceM: Number((prev.distanceM + (next.distanceM - prev.distanceM) * f).toFixed(1)),
          wheelSlipPct: Number(
            (prev.wheelSlipPct + (next.wheelSlipPct - prev.wheelSlipPct) * f).toFixed(1),
          ),
          downforceKg: Math.round(prev.downforceKg + (next.downforceKg - prev.downforceKg) * f),
        };
      }
    }

    return samples[samples.length - 1];
  }, [runResult.samples, isRunning, hasCompleted, playbackTimeSec]);

  const scheduleStep = useCallback(() => {
    if (!isRunningRef.current) return;
    if (!shouldRunRafLoop({ isVisible: isVisibleRef.current, isDocumentHidden: document.hidden })) {
      if (rafRef.current !== 0) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      return;
    }
    if (rafRef.current !== 0) return;

    lastFrameMsRef.current = performance.now();

    const step = (nowMs: number) => {
      rafRef.current = 0;
      if (
        !isRunningRef.current ||
        !shouldRunRafLoop({ isVisible: isVisibleRef.current, isDocumentHidden: document.hidden })
      ) {
        return;
      }

      const dtSec = clampFrameDelta(nowMs, lastFrameMsRef.current, 0.05);
      lastFrameMsRef.current = nowMs;
      const elapsedSec = elapsedSecRef.current + dtSec;
      elapsedSecRef.current = elapsedSec;

      if (elapsedSec >= totalDurationSec) {
        elapsedSecRef.current = totalDurationSec;
        isRunningRef.current = false;
        setPlaybackTimeSec(totalDurationSec);
        setIsRunning(false);
        setHasCompleted(true);
        synthRef.current?.stop();
        return;
      }

      setPlaybackTimeSec(elapsedSec);

      // Update Web Audio pitch smoothly from current telemetry point
      const samples = runResult.samples;
      const idx = Math.min(
        samples.length - 1,
        Math.max(0, Math.floor((elapsedSec / Math.max(0.1, totalDurationSec)) * (samples.length - 1))),
      );
      const pt = samples[idx];
      if (pt) {
        synthRef.current?.updateTelemetry(pt.speedKmh, pt.accelerationG);
      }

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [runResult.samples, totalDurationSec]);

  useEffect(() => {
    const el = sectionRef.current;
    const io =
      el && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisibleRef.current = entries[0]?.isIntersecting ?? true;
              scheduleStep();
            },
            { threshold: 0.05 },
          )
        : null;
    if (el && io) {
      io.observe(el);
    }

    const onVisibilityChange = () => {
      scheduleStep();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      io?.disconnect();
    };
  }, [scheduleStep]);

  const handleLaunch = useCallback(() => {
    window.cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    elapsedSecRef.current = 0;
    isRunningRef.current = true;
    setHasCompleted(false);
    setPlaybackTimeSec(0);
    setIsRunning(true);

    // Start Web Audio EV Harmonic Whine safely inside user gesture handler
    if (!audioMuted) {
      synthRef.current?.start();
    }

    scheduleStep();
  }, [audioMuted, scheduleStep]);

  const driveModes: Array<{ id: DriveMode; label: string }> = [
    { id: 'eco', label: t.launch.modeEco },
    { id: 'sport', label: t.launch.modeSport },
    { id: 'track', label: t.launch.modeTrack },
  ];

  const surfaces: Array<{ id: SurfaceCondition; label: string }> = [
    { id: 'slicks', label: t.launch.surfaceSlicks },
    { id: 'dry', label: t.launch.surfaceDry },
    { id: 'wet', label: t.launch.surfaceWet },
  ];

  // Radial Speedometer geometry
  const speedRatio = Math.min(1, currentSample.speedKmh / spec.model.topSpeedKmh);
  const arcCircumference = 2 * Math.PI * 78;
  const arcSweep = arcCircumference * 0.75;
  const arcFilled = arcSweep * speedRatio;

  const frontTorqueShare =
    currentSample.torqueNm > 0
      ? Math.round((currentSample.frontTorqueNm / currentSample.torqueNm) * 100)
      : spec.model.id === 'urbans'
        ? 0
        : 42;
  const rearTorqueShare = 100 - frontTorqueShare;

  // SVG Telemetry Chart geometry (580 x 210)
  const chartW = 580;
  const chartH = 210;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxChartTime = Math.max(1, totalDurationSec);
  const maxChartSpeed = Math.max(220, spec.model.topSpeedKmh);
  const maxChartG = 1.65;
  const maxChartTorque = Math.max(1350, runResult.peakTorqueNm * 1.08);

  const visibleSamples = runResult.samples.filter((s) => s.timeSec <= maxChartTime + 0.05);

  const toX = (tSec: number) => padL + (Math.min(maxChartTime, tSec) / maxChartTime) * plotW;
  const toSpeedY = (kmh: number) => padT + plotH - (Math.min(maxChartSpeed, kmh) / maxChartSpeed) * plotH;
  const toGY = (g: number) => padT + plotH - (Math.min(maxChartG, g) / maxChartG) * plotH;
  const toTorqueY = (nm: number) => padT + plotH - (Math.min(maxChartTorque, nm) / maxChartTorque) * plotH;

  const speedPolyline = visibleSamples
    .map((s) => `${toX(s.timeSec).toFixed(1)},${toSpeedY(s.speedKmh).toFixed(1)}`)
    .join(' ');
  const gPolyline = visibleSamples
    .map((s) => `${toX(s.timeSec).toFixed(1)},${toGY(s.accelerationG).toFixed(1)}`)
    .join(' ');
  const torquePolyline = visibleSamples
    .map((s) => `${toX(s.timeSec).toFixed(1)},${toTorqueY(s.torqueNm).toFixed(1)}`)
    .join(' ');

  const cursorX = toX(playbackTimeSec);

  return (
    <section
      ref={sectionRef}
      id="launch-control"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg-subtle)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Heading + Ignition Controls */}
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--lime)] uppercase">
              <IconBolt className="h-3.5 w-3.5" />
              {t.launch.eyebrow}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {t.launch.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {t.launch.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="toggle-launch-audio"
              aria-pressed={!audioMuted}
              onClick={() => setAudioMuted((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                !audioMuted
                  ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]'
              }`}
            >
              {audioMuted ? (
                <IconVolumeOff className="h-4 w-4 text-[var(--muted)]" />
              ) : (
                <IconVolumeOn className="h-4 w-4 text-cyan-400" />
              )}
              {audioMuted ? t.launch.audioMuted : t.launch.audioOn}
            </button>

            <button
              type="button"
              data-testid="btn-launch-control"
              onClick={handleLaunch}
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider uppercase shadow-lg transition-all cursor-pointer ${
                isRunning
                  ? 'bg-red-600 text-white shadow-red-600/30'
                  : 'bg-[var(--lime)] text-[#090b0f] hover:bg-[var(--lime-bright)] shadow-[var(--lime)]/25'
              }`}
            >
              <IconGauge className="h-4 w-4" />
              {isRunning ? t.launch.launchingBtn : t.launch.launchBtn}
            </button>

            {(isRunning || hasCompleted || playbackTimeSec > 0) && (
              <button
                type="button"
                data-testid="btn-launch-reset"
                onClick={handleReset}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 font-mono-tech text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                {t.launch.resetBtn}
              </button>
            )}
          </div>
        </div>

        {/* Mode + Surface Configuration Strip */}
        <div className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
              {t.launch.driveModeLabel}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {driveModes.map((m) => {
                const active = driveMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`launch-mode-${m.id}`}
                    aria-pressed={active}
                    onClick={() => onChangeDriveMode(m.id)}
                    className={`rounded-lg border px-2.5 py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? m.id === 'track'
                          ? 'border-red-500 bg-red-500/15 text-red-400'
                          : 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
              {t.launch.surfaceLabel}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {surfaces.map((s) => {
                const active = surface === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`launch-surface-${s.id}`}
                    aria-pressed={active}
                    onClick={() => setSurface(s.id)}
                    className={`rounded-lg border px-2.5 py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Telemetry Dyno Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Radial Digital Speedometer + G-Meter + Torque Vectoring Split */}
          <div className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-around">
              {/* SVG Radial Speedometer */}
              <div className="relative flex h-48 w-48 items-center justify-center">
                <svg viewBox="0 0 200 200" className="h-full w-full -rotate-[225deg]">
                  <circle
                    cx="100"
                    cy="100"
                    r="78"
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth="12"
                    strokeDasharray={`${arcSweep} ${arcCircumference}`}
                    strokeLinecap="round"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="78"
                    fill="none"
                    stroke={driveMode === 'track' ? '#ef4444' : '#38bdf8'}
                    strokeWidth="12"
                    strokeDasharray={`${arcFilled} ${arcCircumference}`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--muted)] uppercase">
                    {t.launch.speedLabel}
                  </span>
                  <span
                    data-testid="launch-live-speed"
                    className="font-mono-tech text-4xl font-bold text-[var(--ink)]"
                  >
                    {Math.round(currentSample.speedKmh)}
                  </span>
                  <span className="font-mono-tech text-xs text-[var(--muted)]">km/h</span>
                  <span className="mt-1 font-mono-tech text-[11px] font-semibold text-cyan-400">
                    T+{playbackTimeSec.toFixed(2)}s
                  </span>
                </div>
              </div>

              {/* Longitudinal G-Force Meter & Live Readouts */}
              <div className="w-full flex-1 space-y-3 sm:max-w-[200px]">
                <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 text-center">
                  <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.launch.gForceLabel}
                  </div>
                  <div
                    data-testid="launch-live-g"
                    className="mt-0.5 font-mono-tech text-3xl font-bold text-[var(--lime)]"
                  >
                    {currentSample.accelerationG.toFixed(2)}
                    <span className="ml-0.5 text-sm">G</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className="h-full bg-[var(--lime)] transition-all duration-75"
                      style={{
                        width: `${Math.min(100, (currentSample.accelerationG / 1.5) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center font-mono-tech">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-2">
                    <div className="text-[9px] text-[var(--muted)] uppercase">
                      {t.launch.downforce}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-cyan-400">
                      {currentSample.downforceKg} kg
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-2">
                    <div className="text-[9px] text-[var(--muted)] uppercase">
                      {t.launch.wheelSlip}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-[var(--ink)]">
                      {currentSample.wheelSlipPct}%
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Dual-Motor e-AWD Torque Vectoring Split Bar */}
            <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">
                  {t.launch.torqueVectorTitle}
                </span>
                <span className="font-mono-tech font-bold text-[var(--lime)]">
                  {currentSample.torqueNm || runResult.peakTorqueNm} Nm
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                <div
                  className="bg-cyan-400 transition-all duration-100"
                  style={{ width: `${frontTorqueShare}%` }}
                />
                <div
                  className="bg-[var(--lime)] transition-all duration-100"
                  style={{ width: `${rearTorqueShare}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono-tech text-[11px]">
                <span className="text-cyan-400">
                  {t.launch.frontMotor}: {frontTorqueShare}% ({currentSample.frontTorqueNm} Nm)
                </span>
                <span className="text-[var(--lime)]">
                  {t.launch.rearMotor}: {rearTorqueShare}% ({currentSample.rearTorqueNm} Nm)
                </span>
              </div>
            </div>
          </div>

          {/* Right: 6 Benchmark Tiles + Live SVG Speed / G-Force / Torque Telemetry Curve */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--lime)]/40 bg-[var(--lime-soft)] p-3">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.launch.zeroTo100}
                </div>
                <div
                  data-testid="launch-stat-0-100"
                  className="mt-1 font-mono-tech text-xl font-bold text-[var(--lime)]"
                >
                  {runResult.zeroTo100Sec.toFixed(2)} s
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.launch.zeroTo200}
                </div>
                <div
                  data-testid="launch-stat-0-200"
                  className="mt-1 font-mono-tech text-xl font-bold text-[var(--ink)]"
                >
                  {runResult.zeroTo200Sec.toFixed(2)} s
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.launch.quarterMile}
                </div>
                <div
                  data-testid="launch-stat-qmile"
                  className="mt-1 font-mono-tech text-xl font-bold text-cyan-400"
                >
                  {runResult.quarterMileSec.toFixed(2)} s
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--muted)]">
                  @ {Math.round(runResult.quarterMileTrapKmh)} km/h
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.launch.peakG}
                </div>
                <div
                  data-testid="launch-stat-peak-g"
                  className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]"
                >
                  {runResult.peakAccelerationG.toFixed(2)} G
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.launch.peakTorque}
                </div>
                <div
                  data-testid="launch-stat-torque"
                  className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]"
                >
                  {runResult.peakTorqueNm.toLocaleString('en-US')} Nm
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.launch.batteryDischarge}
                </div>
                <div className="mt-1 font-mono-tech text-lg font-bold text-[var(--cobalt-bright)]">
                  {Math.round(runResult.peakBatteryDischargeKw)} kW
                </div>
              </div>
            </div>

            {/* Live SVG Speed / G-Force / Torque Telemetry Graph */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  {t.launch.chartTitle}
                </span>
                <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px]">
                  <span className="inline-flex items-center gap-1 text-cyan-400">
                    <span className="h-2 w-2 rounded-full bg-cyan-400" />
                    {t.launch.chartSpeedLegend}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--lime)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--lime)]" />
                    {t.launch.chartGForceLegend}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--cobalt-bright)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--cobalt-bright)]" />
                    {t.launch.chartTorqueLegend}
                  </span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-48 w-full"
                role="img"
                aria-label="Launch Control Speed, G-Force and Torque Telemetry Graph"
              >
                {/* Horizontal grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + plotH * (1 - frac);
                  const speedTick = Math.round(maxChartSpeed * frac);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--muted)"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {speedTick}
                      </text>
                    </g>
                  );
                })}

                {/* 0-100 km/h milestone marker */}
                {runResult.zeroTo100Sec <= maxChartTime && (
                  <g>
                    <line
                      x1={toX(runResult.zeroTo100Sec)}
                      y1={padT}
                      x2={toX(runResult.zeroTo100Sec)}
                      y2={padT + plotH}
                      stroke="#84cc16"
                      strokeDasharray="4 3"
                      strokeOpacity="0.65"
                    />
                    <text
                      x={toX(runResult.zeroTo100Sec) + 4}
                      y={padT + 12}
                      fill="#84cc16"
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      100 km/h ({runResult.zeroTo100Sec.toFixed(2)}s)
                    </text>
                  </g>
                )}

                {/* Torque curve (cobalt dashed) */}
                {torquePolyline && (
                  <polyline
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="1.8"
                    strokeDasharray="5 3"
                    points={torquePolyline}
                  />
                )}

                {/* G-Force curve (lime) */}
                {gPolyline && (
                  <polyline
                    fill="none"
                    stroke="#84cc16"
                    strokeWidth="2.2"
                    points={gPolyline}
                  />
                )}

                {/* Speed curve (cyan) */}
                {speedPolyline && (
                  <polyline
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2.6"
                    points={speedPolyline}
                  />
                )}

                {/* Live playback cursor */}
                {(isRunning || hasCompleted || playbackTimeSec > 0) && (
                  <g>
                    <line
                      x1={cursorX}
                      y1={padT}
                      x2={cursorX}
                      y2={padT + plotH}
                      stroke="#f8fafc"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cursorX}
                      cy={toSpeedY(currentSample.speedKmh)}
                      r="4.5"
                      fill="#22d3ee"
                      stroke="#090b0f"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cursorX}
                      cy={toGY(currentSample.accelerationG)}
                      r="4"
                      fill="#84cc16"
                      stroke="#090b0f"
                      strokeWidth="1.5"
                    />
                  </g>
                )}

                {/* X-axis time ticks */}
                {[0, 2, 4, 6, 8, 10].map((sec) => {
                  if (sec > maxChartTime) return null;
                  return (
                    <text
                      key={sec}
                      x={toX(sec)}
                      y={chartH - 8}
                      textAnchor="middle"
                      fill="var(--muted)"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {sec}s
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
