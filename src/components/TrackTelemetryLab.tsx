import { useMemo, useState } from 'react';
import type { TranslationDict } from '../data/i18n';
import {
  CIRCUIT_LIST,
  DEFAULT_TRACK_SIM_INPUT,
  simulateTrackTelemetry,
} from '../engines/trackPhysicsEngine';
import type {
  CircuitId,
  ComputedBuildSpec,
  DriveMode,
  Language,
  TrackSimInput,
} from '../types/velox';
import { IconBolt, IconGauge, IconThermometer, IconTrackCircuit } from './Icons';

interface TrackTelemetryLabProps {
  spec: ComputedBuildSpec;
  driveMode: DriveMode;
  onChangeDriveMode: (mode: DriveMode) => void;
  lang: Language;
  t: TranslationDict;
}

const CIRCUIT_SILHOUETTE_PATHS: Record<CircuitId, string> = {
  'saigon-wet':
    'M 24 72 L 92 72 Q 112 72 114 54 L 112 30 Q 110 18 94 22 L 72 28 Q 58 32 58 46 Q 58 58 44 56 L 26 52 Q 14 50 16 62 Q 17 72 24 72 Z',
  'dainam-dry':
    'M 20 68 L 106 68 Q 124 68 122 50 L 116 28 Q 112 16 94 18 L 62 24 Q 44 26 42 40 Q 40 50 28 46 L 18 42 Q 10 40 12 56 Q 13 68 20 68 Z',
  nurburgring:
    'M 18 68 L 58 72 L 96 66 Q 116 64 122 48 L 118 28 Q 114 14 96 18 L 80 26 Q 70 30 62 20 Q 52 12 40 24 L 30 38 Q 22 46 34 52 Q 44 56 26 58 Q 14 60 18 68 Z',
};

export function TrackTelemetryLab({
  spec,
  driveMode,
  onChangeDriveMode,
  lang,
  t,
}: TrackTelemetryLabProps) {
  const [circuitId, setCircuitId] = useState<CircuitId>(DEFAULT_TRACK_SIM_INPUT.circuitId);
  const [attackLaps, setAttackLaps] = useState<number>(DEFAULT_TRACK_SIM_INPUT.attackLaps);
  const [startingSocPct, setStartingSocPct] = useState<number>(
    DEFAULT_TRACK_SIM_INPUT.startingSocPct,
  );
  const [activeSampleIdx, setActiveSampleIdx] = useState<number | null>(null);

  const simInput: TrackSimInput = useMemo(
    () => ({
      circuitId,
      driveMode,
      attackLaps,
      startingSocPct,
    }),
    [circuitId, driveMode, attackLaps, startingSocPct],
  );

  const sim = useMemo(() => simulateTrackTelemetry(spec, simInput), [spec, simInput]);

  const driveModes: Array<{ id: DriveMode; label: string }> = [
    { id: 'eco', label: t.launch.modeEco },
    { id: 'sport', label: t.launch.modeSport },
    { id: 'track', label: t.launch.modeTrack },
  ];

  // SVG Multi-Channel Lap Telemetry Chart Geometry (680 x 240)
  const chartW = 680;
  const chartH = 240;
  const padL = 42;
  const padR = 38;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxSpeedAxis = Math.max(240, spec.model.topSpeedKmh);
  const maxGAxis = 2.0;

  const toX = (distPct: number) => padL + (Math.min(100, Math.max(0, distPct)) / 100) * plotW;
  const toSpeedY = (kmh: number) =>
    padT + plotH - (Math.min(maxSpeedAxis, kmh) / maxSpeedAxis) * plotH;
  const toGY = (g: number) => padT + plotH - (Math.min(maxGAxis, g) / maxGAxis) * plotH;
  const toSocY = (soc: number) => padT + plotH - (Math.min(100, Math.max(0, soc)) / 100) * plotH;

  const speedPoints = sim.samples
    .map((s) => `${toX(s.distancePct).toFixed(1)},${toSpeedY(s.speedKmh).toFixed(1)}`)
    .join(' ');
  const gPoints = sim.samples
    .map((s) => `${toX(s.distancePct).toFixed(1)},${toGY(s.lateralG).toFixed(1)}`)
    .join(' ');
  const socPoints = sim.samples
    .map((s) => `${toX(s.distancePct).toFixed(1)},${toSocY(s.socPct).toFixed(1)}`)
    .join(' ');

  const speedAreaPoints = `${padL},${padT + plotH} ${speedPoints} ${padL + plotW},${padT + plotH}`;

  const sector1EndPct = (sim.circuit.sectors[0].lengthKm / sim.circuit.lengthKm) * 100;
  const sector2EndPct =
    ((sim.circuit.sectors[0].lengthKm + sim.circuit.sectors[1].lengthKm) /
      sim.circuit.lengthKm) *
    100;

  const inspectedSample =
    activeSampleIdx !== null && sim.samples[activeSampleIdx]
      ? sim.samples[activeSampleIdx]
      : null;

  return (
    <section
      id="circuit-telemetry"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--lime)] uppercase">
              <IconTrackCircuit className="h-3.5 w-3.5" />
              {t.trackLab.eyebrow}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {t.trackLab.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {t.trackLab.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2">
              <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">
                {spec.model.name} • {spec.rim.size}&quot;
              </div>
              <div className="font-mono-tech text-xs font-bold text-cyan-400">
                Cd {spec.effectiveCd.toFixed(3)} • {spec.effectiveWeightKg} kg
              </div>
            </div>
            <div className="rounded-lg border border-[var(--lime)]/60 bg-[var(--lime-soft)] px-4 py-2">
              <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">
                {t.trackLab.predictedLapTime}
              </div>
              <div
                data-testid="track-lap-time"
                className="font-mono-tech text-xl font-bold text-[var(--lime)]"
              >
                {sim.lapTimeFormatted}
              </div>
            </div>
          </div>
        </div>

        {/* 01 / 3-Circuit Interactive Selector Tabs */}
        <div className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="mb-2.5 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
            {t.trackLab.selectCircuit}
          </div>
          <div
            className="grid grid-cols-1 gap-3 md:grid-cols-3"
            role="tablist"
            aria-label={t.trackLab.selectCircuit}
          >
            {CIRCUIT_LIST.map((circuit) => {
              const active = circuitId === circuit.id;
              return (
                <button
                  key={circuit.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`track-tab-${circuit.id}`}
                  onClick={() => {
                    setCircuitId(circuit.id);
                    setActiveSampleIdx(null);
                  }}
                  className={`group flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] shadow-sm'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[var(--bg)] px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-[var(--lime)]">
                        {circuit.code}
                      </span>
                      <span className="truncate font-display text-sm font-bold text-[var(--ink)]">
                        {lang === 'vi' ? circuit.nameVi : circuit.nameEn}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-[var(--ink-secondary)]">
                      {lang === 'vi' ? circuit.surfaceLabelVi : circuit.surfaceLabelEn}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 font-mono-tech text-[10px] text-[var(--muted)]">
                      <span>{circuit.lengthKm} km</span>
                      <span>• {circuit.turns} T</span>
                      <span>• +{circuit.elevationGainM}m</span>
                      <span>• {circuit.ambientTempC}°C</span>
                    </div>
                  </div>
                  <svg
                    viewBox="0 0 136 88"
                    className="h-12 w-20 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d={CIRCUIT_SILHOUETTE_PATHS[circuit.id]}
                      fill="none"
                      stroke={active ? '#84cc16' : '#64748b'}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              );
            })}
          </div>

          {/* Dynamic Drive Controls Row */}
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 md:grid-cols-3">
            {/* Drive Mode */}
            <div>
              <div className="mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                {t.trackLab.driveModeLabel}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {driveModes.map((dm) => {
                  const active = driveMode === dm.id;
                  return (
                    <button
                      key={dm.id}
                      type="button"
                      data-testid={`track-mode-${dm.id}`}
                      aria-pressed={active}
                      onClick={() => onChangeDriveMode(dm.id)}
                      className={`rounded-lg border px-2 py-1.5 font-mono-tech text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? dm.id === 'track'
                            ? 'border-red-500 bg-red-500/15 text-red-400'
                            : 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {dm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Consecutive Hot Laps (1 -> 5) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                <span className="font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                  {t.trackLab.attackLapsLabel}
                </span>
                <span
                  data-testid="track-laps-readout"
                  className="font-bold text-[var(--lime)]"
                >
                  {attackLaps} {t.trackLab.lapsUnit}
                </span>
              </div>
              <input
                type="range"
                data-testid="track-laps-slider"
                aria-label={t.trackLab.attackLapsLabel}
                min={1}
                max={5}
                step={1}
                value={attackLaps}
                onChange={(e) => setAttackLaps(Number(e.target.value))}
                className="velox-slider"
              />
              <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-[var(--muted)]">
                <span>1 Lap (Quali)</span>
                <span>3 Laps</span>
                <span>5 Laps (Thermal)</span>
              </div>
            </div>

            {/* Starting Battery SOC */}
            <div>
              <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                <span className="font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                  {t.trackLab.startingSocLabel}
                </span>
                <span className="font-bold text-cyan-400">{startingSocPct}%</span>
              </div>
              <input
                type="range"
                data-testid="track-soc-slider"
                aria-label={t.trackLab.startingSocLabel}
                min={30}
                max={100}
                step={2}
                value={startingSocPct}
                onChange={(e) => setStartingSocPct(Number(e.target.value))}
                className="velox-slider velox-slider-cobalt"
              />
              <div className="mt-1 flex justify-between font-mono-tech text-[9px] text-[var(--muted)]">
                <span>30%</span>
                <span>65%</span>
                <span>100% Full 800V</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Telemetry Grid: 6 Engineering KPIs + Torque Vectoring + SVG Multi-Channel Trace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 5 cols: KPI Engineering Cards & 800V Torque Vectoring Split */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              {/* Peak Cornering Lateral G */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                  <IconGauge className="h-3.5 w-3.5 text-[var(--lime)]" />
                  {t.trackLab.peakLateralG}
                </div>
                <div
                  data-testid="track-peak-g"
                  className="mt-1.5 font-mono-tech text-2xl font-bold text-[var(--lime)]"
                >
                  {sim.peakLateralG.toFixed(2)} G
                </div>
                <div className="mt-1 font-mono-tech text-[10px] text-[var(--muted)]">
                  {t.trackLab.avgCornerG}: {sim.avgLateralG.toFixed(2)} G
                </div>
              </div>

              {/* Thermal Battery Derating */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                  <IconThermometer className="h-3.5 w-3.5 text-amber-400" />
                  {t.trackLab.thermalDerating}
                </div>
                <div
                  data-testid="track-thermal-derate"
                  className={`mt-1.5 font-mono-tech text-2xl font-bold ${
                    sim.thermalDeratingPct >= 10
                      ? 'text-red-400'
                      : sim.thermalDeratingPct > 0
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  -{sim.thermalDeratingPct.toFixed(1)}%
                </div>
                <div className="mt-1 font-mono-tech text-[10px] text-[var(--muted)]">
                  {t.trackLab.packPeakTemp}: {sim.batteryPeakTempC}°C • {sim.sustainedPowerKw} kW
                </div>
              </div>

              {/* Regen Braking Recovery */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                  <IconBolt className="h-3.5 w-3.5 text-emerald-400" />
                  {t.trackLab.regenRecovery}
                </div>
                <div
                  data-testid="track-regen-kwh"
                  className="mt-1.5 font-mono-tech text-2xl font-bold text-emerald-400"
                >
                  +{sim.regenRecoveredKwh.toFixed(2)} kWh
                </div>
                <div className="mt-1 font-mono-tech text-[10px] text-[var(--muted)]">
                  {sim.regenEfficiencyPct}% recapture • Net {sim.netLapEnergyKwh} kWh
                </div>
              </div>

              {/* Top Speed & Active Aero Downforce */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                  {t.trackLab.topTrapSpeed}
                </div>
                <div
                  data-testid="track-top-speed"
                  className="mt-1.5 font-mono-tech text-2xl font-bold text-cyan-400"
                >
                  {sim.topSpeedKmh} km/h
                </div>
                <div className="mt-1 font-mono-tech text-[10px] text-[var(--muted)]">
                  {t.trackLab.peakDownforce}: {sim.peakDownforceKg} kg • End SOC {sim.endSocPct}%
                </div>
              </div>
            </div>

            {/* 800V e-AWD Torque Vectoring Split Bar */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">
                  {t.trackLab.torqueVectorSplit}
                </span>
                <span
                  data-testid="track-torque-split"
                  className="font-mono-tech font-bold text-[var(--lime)]"
                >
                  {sim.frontTorquePct}% F / {sim.rearTorquePct}% R
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="bg-cyan-400 transition-all duration-200"
                  style={{ width: `${sim.frontTorquePct}%` }}
                />
                <div
                  className="bg-[var(--lime)] transition-all duration-200"
                  style={{ width: `${sim.rearTorquePct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono-tech text-[11px]">
                <span className="text-cyan-400">
                  {t.trackLab.frontAxle}: {sim.frontTorquePct}%
                </span>
                <span className="text-[var(--lime)]">
                  {t.trackLab.rearAxle}: {sim.rearTorquePct}%
                </span>
              </div>
            </div>

            {/* Sector Breakdown Strip */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-2.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                {t.trackLab.sectorSplits}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {sim.circuit.sectors.map((sec, idx) => (
                  <div
                    key={sec.sector}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-2.5"
                  >
                    <div className="font-mono-tech text-[10px] font-bold text-cyan-400">
                      S{sec.sector} • {sec.lengthKm} km
                    </div>
                    <div className="mt-0.5 font-mono-tech text-sm font-bold text-[var(--ink)]">
                      {sim.sectorTimesSec[idx].toFixed(2)} s
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[var(--muted)]">
                      {lang === 'vi' ? sec.nameVi : sec.nameEn}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 7 cols: Multi-Channel SVG Telemetry Trace (Speed + Lateral G + SOC) */}
          <div className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                  {t.trackLab.traceTitle}
                </h3>
                <p className="font-mono-tech text-[11px] text-[var(--muted)]">
                  {lang === 'vi' ? sim.circuit.locationVi : sim.circuit.locationEn} • Avg{' '}
                  {sim.avgSpeedKmh} km/h
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px]">
                <span className="inline-flex items-center gap-1 text-cyan-400">
                  <span className="h-2 w-2 rounded-full bg-cyan-400" />
                  {t.trackLab.traceSpeedLegend}
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--lime)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--lime)]" />
                  {t.trackLab.traceGForceLegend}
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--cobalt-bright)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--cobalt-bright)]" />
                  {t.trackLab.traceSocLegend}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-60 w-full"
                role="img"
                aria-label={`${sim.circuit.nameEn} Lap Telemetry Trace`}
                data-testid="track-telemetry-svg"
                onMouseLeave={() => setActiveSampleIdx(null)}
              >
                <defs>
                  <linearGradient id="veloxSpeedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + plotH * (1 - frac);
                  const spdLabel = Math.round(maxSpeedAxis * frac);
                  const socLabel = Math.round(100 * frac);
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
                        {spdLabel}
                      </text>
                      <text
                        x={chartW - padR + 6}
                        y={y + 3}
                        textAnchor="start"
                        fill="#3b82f6"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {socLabel}%
                      </text>
                    </g>
                  );
                })}

                {/* Sector 1 / 2 / 3 Dividers */}
                {[sector1EndPct, sector2EndPct].map((pct, i) => (
                  <g key={pct}>
                    <line
                      x1={toX(pct)}
                      y1={padT}
                      x2={toX(pct)}
                      y2={padT + plotH}
                      stroke="var(--border-strong)"
                      strokeDasharray="4 3"
                    />
                    <text
                      x={toX(pct) + 4}
                      y={padT + 11}
                      fill="var(--muted)"
                      fontSize="9"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      S{i + 2}
                    </text>
                  </g>
                ))}
                <text
                  x={padL + 4}
                  y={padT + 11}
                  fill="var(--muted)"
                  fontSize="9"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  S1
                </text>

                {/* Speed Fill Area */}
                <polygon fill="url(#veloxSpeedGrad)" points={speedAreaPoints} />

                {/* Battery SOC Curve (Cobalt dashed) */}
                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                  points={socPoints}
                />

                {/* Lateral G-Force Curve (Lime) */}
                <polyline
                  fill="none"
                  stroke="#84cc16"
                  strokeWidth="2.1"
                  points={gPoints}
                />

                {/* Speed Curve (Cyan) */}
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.6"
                  points={speedPoints}
                />

                {/* Interactive Telemetry Hover Columns */}
                {sim.samples.map((sample, idx) => {
                  const x = toX(sample.distancePct);
                  const colW = plotW / sim.samples.length;
                  return (
                    <rect
                      key={sample.distancePct}
                      x={x - colW / 2}
                      y={padT}
                      width={colW}
                      height={plotH}
                      fill="transparent"
                      onMouseEnter={() => setActiveSampleIdx(idx)}
                    />
                  );
                })}

                {/* Active Scrubber Inspection Pin */}
                {inspectedSample && (
                  <g>
                    <line
                      x1={toX(inspectedSample.distancePct)}
                      y1={padT}
                      x2={toX(inspectedSample.distancePct)}
                      y2={padT + plotH}
                      stroke="#f8fafc"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={toX(inspectedSample.distancePct)}
                      cy={toSpeedY(inspectedSample.speedKmh)}
                      r="4.5"
                      fill="#22d3ee"
                      stroke="#090b0f"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={toX(inspectedSample.distancePct)}
                      cy={toGY(inspectedSample.lateralG)}
                      r="4"
                      fill="#84cc16"
                      stroke="#090b0f"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={toX(inspectedSample.distancePct)}
                      cy={toSocY(inspectedSample.socPct)}
                      r="3.5"
                      fill="#3b82f6"
                      stroke="#090b0f"
                      strokeWidth="1.2"
                    />
                  </g>
                )}

                {/* X-Axis Distance Ticks */}
                {[0, 25, 50, 75, 100].map((pct) => (
                  <text
                    key={pct}
                    x={toX(pct)}
                    y={chartH - 8}
                    textAnchor="middle"
                    fill="var(--muted)"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {((sim.circuit.lengthKm * pct) / 100).toFixed(1)} km
                  </text>
                ))}
              </svg>
            </div>

            {/* Live Cursor Telemetry Readout Bar */}
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 font-mono-tech text-[11px] sm:grid-cols-5">
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">DISTANCE</div>
                <div className="font-bold text-[var(--ink)]">
                  {inspectedSample
                    ? `${inspectedSample.distanceKm} km (S${inspectedSample.sector})`
                    : `${sim.circuit.lengthKm} km Lap`}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">VELOCITY</div>
                <div className="font-bold text-cyan-400">
                  {inspectedSample ? `${inspectedSample.speedKmh} km/h` : `${sim.topSpeedKmh} km/h Peak`}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">LATERAL G</div>
                <div className="font-bold text-[var(--lime)]">
                  {inspectedSample ? `${inspectedSample.lateralG} G` : `${sim.peakLateralG} G Peak`}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">PACK TEMP / SOC</div>
                <div className="font-bold text-[var(--cobalt-bright)]">
                  {inspectedSample
                    ? `${inspectedSample.batteryTempC}°C • ${inspectedSample.socPct}%`
                    : `${sim.batteryPeakTempC}°C • ${sim.endSocPct}%`}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">REGEN CAPTURE</div>
                <div className="font-bold text-emerald-400">
                  {inspectedSample
                    ? `${inspectedSample.regenKw} kW`
                    : `+${sim.regenRecoveredKwh} kWh`}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TrackTelemetryLab;
