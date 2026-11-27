import { useMemo, useState } from 'react';
import type { TranslationDict } from '../data/i18n';
import {
  DEFAULT_GHOST_TELEMETRY_INPUT,
  formatTimeDelta,
  GHOST_CIRCUIT_LIST,
  GHOST_COMPETITOR_LIST,
  simulateGhostTelemetry,
  TIRE_COMPOUND_LIST,
} from '../engines/ghostTelemetryEngine';
import type {
  ComputedBuildSpec,
  GhostCircuitId,
  GhostCompetitorId,
  Language,
  TireCompoundId,
} from '../types/velox';
import { IconBolt, IconGauge, IconGhostTelemetry } from './Icons';

interface GhostTelemetryArenaProps {
  spec: ComputedBuildSpec;
  lang: Language;
  t: TranslationDict;
}

export function GhostTelemetryArena({ spec, lang, t }: GhostTelemetryArenaProps) {
  const [circuitId, setCircuitId] = useState<GhostCircuitId>(
    DEFAULT_GHOST_TELEMETRY_INPUT.circuitId,
  );
  const [competitorId, setCompetitorId] = useState<GhostCompetitorId>(
    DEFAULT_GHOST_TELEMETRY_INPUT.competitorId,
  );
  const [tireCompoundId, setTireCompoundId] = useState<TireCompoundId>(
    DEFAULT_GHOST_TELEMETRY_INPUT.tireCompoundId,
  );
  const [selectedSector, setSelectedSector] = useState<number>(12);

  const result = useMemo(
    () =>
      simulateGhostTelemetry(spec, {
        circuitId,
        competitorId,
        tireCompoundId,
      }),
    [spec, circuitId, competitorId, tireCompoundId],
  );

  // Dual-Curve SVG Chart Geometry (720 x 340: Top Speed Trace + Bottom Cumulative Time-Delta)
  const svgW = 720;
  const svgH = 340;
  const padL = 46;
  const padR = 26;
  const speedTop = 18;
  const speedH = 152;
  const deltaTop = 202;
  const deltaH = 104;
  const plotW = svgW - padL - padR;

  const maxSpeedAxis = Math.max(
    260,
    Math.ceil(Math.max(result.veloxTopSpeedKmh, result.rivalTopSpeedKmh, 280) / 40) * 40,
  );
  const minSpeedAxis = 60;

  const maxAbsDelta = Math.max(
    0.5,
    ...result.sectors.map((s) => Math.abs(s.cumulativeDeltaSec)),
  );
  const deltaScaleMax = Math.ceil(maxAbsDelta * 1.25 * 10) / 10;

  const toX = (sectorIdx: number) =>
    padL + (sectorIdx / Math.max(1, result.sectors.length - 1)) * plotW;

  const toSpeedY = (kmh: number) => {
    const norm = Math.max(
      0,
      Math.min(1, (kmh - minSpeedAxis) / (maxSpeedAxis - minSpeedAxis)),
    );
    return speedTop + speedH - norm * speedH;
  };

  const toDeltaY = (deltaSec: number) => {
    const clamped = Math.max(-deltaScaleMax, Math.min(deltaScaleMax, deltaSec));
    const norm = (clamped + deltaScaleMax) / (2 * deltaScaleMax);
    // Negative delta (Velox faster) rises ABOVE the 0.00s centerline for intuitive telemetry reading
    return deltaTop + norm * deltaH;
  };

  const veloxSpeedLine = result.sectors
    .map((s, i) => `${toX(i).toFixed(1)},${toSpeedY(s.veloxSpeedKmh).toFixed(1)}`)
    .join(' ');
  const rivalSpeedLine = result.sectors
    .map((s, i) => `${toX(i).toFixed(1)},${toSpeedY(s.rivalSpeedKmh).toFixed(1)}`)
    .join(' ');
  const veloxSpeedFill = `${toX(0).toFixed(1)},${speedTop + speedH} ${veloxSpeedLine} ${toX(
    result.sectors.length - 1,
  ).toFixed(1)},${speedTop + speedH}`;

  const deltaZeroY = deltaTop + deltaH / 2;
  const deltaLine = result.sectors
    .map((s, i) => `${toX(i).toFixed(1)},${toDeltaY(s.cumulativeDeltaSec).toFixed(1)}`)
    .join(' ');
  const deltaArea = `${toX(0).toFixed(1)},${deltaZeroY.toFixed(1)} ${deltaLine} ${toX(
    result.sectors.length - 1,
  ).toFixed(1)},${deltaZeroY.toFixed(1)}`;

  const activeSec =
    result.sectors.find((s) => s.sector === selectedSector) ?? result.sectors[result.sectors.length - 1];
  const activeIdx = Math.max(0, result.sectors.findIndex((s) => s.sector === activeSec.sector));
  const veloxLeadsOverall = result.finalDeltaSec <= 0;

  return (
    <section
      id="ghost-arena"
      data-testid="ghost-telemetry-arena"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg-subtle)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Section Heading + Live Delta Banner */}
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-cyan-400 uppercase">
              <IconGhostTelemetry className="h-3.5 w-3.5" />
              {t.ghostArena.eyebrow}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {t.ghostArena.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {t.ghostArena.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-lg border border-cyan-400/40 bg-[var(--surface)] px-3.5 py-2">
              <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                {result.veloxLabel}
              </div>
              <div
                data-testid="ghost-velox-lap"
                className="font-mono-tech text-lg font-bold text-cyan-400"
              >
                {result.veloxLapTimeFormatted}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2">
              <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                {result.competitor.name}
              </div>
              <div
                data-testid="ghost-rival-lap"
                className="font-mono-tech text-lg font-bold"
                style={{ color: result.competitor.accentHex }}
              >
                {result.rivalLapTimeFormatted}
              </div>
            </div>
            <div
              className={`rounded-lg border px-4 py-2 ${
                veloxLeadsOverall
                  ? 'border-[var(--lime)]/70 bg-[var(--lime-soft)]'
                  : 'border-amber-500/60 bg-amber-500/10'
              }`}
            >
              <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                {t.ghostArena.finalDelta}
              </div>
              <div
                data-testid="ghost-final-delta"
                className={`font-mono-tech text-xl font-bold ${
                  veloxLeadsOverall ? 'text-[var(--lime)]' : 'text-amber-400'
                }`}
              >
                {result.finalDeltaFormatted}
              </div>
            </div>
          </div>
        </div>

        {/* Control Deck: 3 Legendary Circuits + 2 Rival Ghosts + 2 Track Tire Compounds */}
        <div className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:grid-cols-12">
          {/* 01 / 3 Legendary Circuits */}
          <div className="lg:col-span-5">
            <div className="mb-2 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
              {t.ghostArena.selectCircuit}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="tablist">
              {GHOST_CIRCUIT_LIST.map((circuit) => {
                const active = circuitId === circuit.id;
                return (
                  <button
                    key={circuit.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`ghost-circuit-${circuit.id}`}
                    onClick={() => {
                      setCircuitId(circuit.id);
                      setSelectedSector(12);
                    }}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="font-mono-tech text-[10px] font-bold text-[var(--lime)]">
                      {circuit.code}
                    </div>
                    <div className="truncate font-display text-xs font-bold text-[var(--ink)]">
                      {lang === 'vi' ? circuit.nameVi : circuit.nameEn}
                    </div>
                    <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
                      {circuit.lengthKm} km • {circuit.turns}T
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 02 / Competitor Ghost Selector */}
          <div className="lg:col-span-4">
            <div className="mb-2 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
              {t.ghostArena.selectCompetitor}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {GHOST_COMPETITOR_LIST.map((comp) => {
                const active = competitorId === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`ghost-rival-${comp.id}`}
                    onClick={() => setCompetitorId(comp.id)}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/12'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: comp.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-display text-xs font-bold text-[var(--ink)]">
                        {comp.name}
                      </span>
                    </div>
                    <div className="mt-1 font-mono-tech text-[10px] text-[var(--muted)]">
                      {comp.horsepower} hp • {comp.torqueNm} Nm • {comp.curbWeightKg} kg
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 03 / Track Tire Compound Toggle */}
          <div className="lg:col-span-3">
            <div className="mb-2 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
              {t.ghostArena.selectTire}
            </div>
            <div className="grid grid-cols-1 gap-2">
              {TIRE_COMPOUND_LIST.map((tire) => {
                const active = tireCompoundId === tire.id;
                return (
                  <button
                    key={tire.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`ghost-tire-${tire.id}`}
                    onClick={() => setTireCompoundId(tire.id)}
                    className={`rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="truncate font-display text-xs font-bold text-[var(--ink)]">
                      {tire.name}
                    </div>
                    <div className="truncate font-mono-tech text-[9px] text-[var(--muted)]">
                      {lang === 'vi' ? tire.specVi : tire.specEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4 Summary Telemetry KPI Tiles */}
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
              <IconGauge className="h-3.5 w-3.5 text-cyan-400" />
              {t.ghostArena.topTrap}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2 font-mono-tech">
              <span className="text-xl font-bold text-cyan-400">{result.veloxTopSpeedKmh}</span>
              <span className="text-xs text-[var(--muted)]">
                vs {result.rivalTopSpeedKmh} km/h
              </span>
            </div>
            <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
              Aero: {lang === 'vi' ? spec.aeroPackage.nameVi : spec.aeroPackage.nameEn}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
              <IconGhostTelemetry className="h-3.5 w-3.5 text-[var(--lime)]" />
              {t.ghostArena.peakApexG}
            </div>
            <div
              data-testid="ghost-peak-g"
              className="mt-1.5 flex items-baseline gap-2 font-mono-tech"
            >
              <span className="text-xl font-bold text-[var(--lime)]">
                {result.veloxPeakApexG.toFixed(2)} G
              </span>
              <span className="text-xs text-[var(--muted)]">
                vs {result.rivalPeakApexG.toFixed(2)} G
              </span>
            </div>
            <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
              {result.tireCompound.name}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
              <IconBolt className="h-3.5 w-3.5 text-emerald-400" />
              {t.ghostArena.totalRegen}
            </div>
            <div
              data-testid="ghost-regen-kwh"
              className="mt-1.5 flex items-baseline gap-2 font-mono-tech"
            >
              <span className="text-xl font-bold text-emerald-400">
                +{result.veloxTotalRegenKwh.toFixed(2)} kWh
              </span>
              <span className="text-xs text-[var(--muted)]">
                vs +{result.rivalTotalRegenKwh.toFixed(2)}
              </span>
            </div>
            <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
              800V 350 kW Regen Capture
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
              {t.ghostArena.sectorsWon}
            </div>
            <div
              data-testid="ghost-sectors-won"
              className="mt-1.5 flex items-baseline gap-2 font-mono-tech"
            >
              <span className="text-xl font-bold text-[var(--ink)]">
                {result.veloxSectorsWon} / 12
              </span>
              <span className="text-xs text-[var(--muted)]">
                ({result.rivalSectorsWon} rival)
              </span>
            </div>
            <div className="mt-0.5 font-mono-tech text-[10px] font-semibold text-[var(--lime)]">
              {veloxLeadsOverall ? t.ghostArena.veloxAhead : t.ghostArena.rivalAhead}
            </div>
          </div>
        </div>

        {/* Main Split: Synchronized Dual-Curve SVG Chart + 12-Sector Split Table */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 7 cols: Dual-Curve SVG Speed & Cumulative Delta-Time Chart */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 xl:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                  {t.ghostArena.chartSpeedTitle}
                </h3>
                <p className="font-mono-tech text-[10px] text-[var(--muted)]">
                  {t.ghostArena.chartDeltaTitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px]">
                <span className="inline-flex items-center gap-1.5 text-cyan-400">
                  <span className="h-2 w-3 rounded-sm bg-cyan-400" />
                  {result.veloxLabel}
                </span>
                <span
                  className="inline-flex items-center gap-1.5"
                  style={{ color: result.competitor.accentHex }}
                >
                  <span
                    className="h-0.5 w-3.5 border-t-2 border-dashed"
                    style={{ borderColor: result.competitor.accentHex }}
                  />
                  {result.competitor.name}
                </span>
                <span className="inline-flex items-center gap-1.5 text-red-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-red-500/25 border border-red-400/40" />
                  {t.ghostArena.brakingBand}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-[310px] w-full sm:h-[340px]"
                role="img"
                aria-label={`${result.circuit.nameEn} Head-to-Head Ghost Telemetry Chart`}
                data-testid="ghost-telemetry-svg"
              >
                <defs>
                  <linearGradient id="ghostVeloxSpeedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="ghostDeltaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#84cc16" stopOpacity="0.28" />
                    <stop offset="50%" stopColor="#84cc16" stopOpacity="0.04" />
                    <stop offset="100%" stopColor="#ef4444" stopOpacity="0.24" />
                  </linearGradient>
                </defs>

                {/* Heavy Braking Zone Vertical Shaded Bands */}
                {result.sectors.map((sec, i) => {
                  if (sec.brakingZoneIntensityPct < 75) return null;
                  const x = toX(i);
                  const bandW = plotW / result.sectors.length;
                  return (
                    <rect
                      key={`brake-${sec.sector}`}
                      x={Math.max(padL, x - bandW * 0.42)}
                      y={speedTop}
                      width={bandW * 0.84}
                      height={speedH}
                      fill="#ef4444"
                      fillOpacity="0.11"
                    />
                  );
                })}

                {/* Speed Grid Horizontal Lines */}
                {[0, 0.33, 0.67, 1].map((frac) => {
                  const y = speedTop + speedH * (1 - frac);
                  const label = Math.round(minSpeedAxis + (maxSpeedAxis - minSpeedAxis) * frac);
                  return (
                    <g key={`spd-grid-${frac}`}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={svgW - padR}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={padL - 7}
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--muted)"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {/* Speed Fill + Dual Speed Traces */}
                <polygon fill="url(#ghostVeloxSpeedGrad)" points={veloxSpeedFill} />
                <polyline
                  fill="none"
                  stroke={result.competitor.accentHex}
                  strokeWidth="2.2"
                  strokeDasharray="6 3"
                  points={rivalSpeedLine}
                />
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.7"
                  points={veloxSpeedLine}
                />

                {/* Lower Panel: Cumulative Time-Delta Chart */}
                <line
                  x1={padL}
                  y1={deltaTop}
                  x2={svgW - padR}
                  y2={deltaTop}
                  stroke="var(--border)"
                />
                <line
                  x1={padL}
                  y1={deltaTop + deltaH}
                  x2={svgW - padR}
                  y2={deltaTop + deltaH}
                  stroke="var(--border)"
                />
                <line
                  x1={padL}
                  y1={deltaZeroY}
                  x2={svgW - padR}
                  y2={deltaZeroY}
                  stroke="var(--border-strong)"
                  strokeDasharray="4 3"
                />

                <text
                  x={padL - 7}
                  y={deltaTop + 7}
                  textAnchor="end"
                  fill="#84cc16"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  -{deltaScaleMax.toFixed(1)}s
                </text>
                <text
                  x={padL - 7}
                  y={deltaZeroY + 3}
                  textAnchor="end"
                  fill="var(--muted)"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  0.00s
                </text>
                <text
                  x={padL - 7}
                  y={deltaTop + deltaH}
                  textAnchor="end"
                  fill="#f87171"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  +{deltaScaleMax.toFixed(1)}s
                </text>

                <polygon fill="url(#ghostDeltaGrad)" points={deltaArea} />
                <polyline
                  fill="none"
                  stroke={veloxLeadsOverall ? '#84cc16' : '#f59e0b'}
                  strokeWidth="2.4"
                  points={deltaLine}
                />

                {/* Active Scrubber Inspection Vertical Cursor */}
                <g>
                  <line
                    x1={toX(activeIdx)}
                    y1={speedTop}
                    x2={toX(activeIdx)}
                    y2={deltaTop + deltaH}
                    stroke="#f8fafc"
                    strokeOpacity="0.6"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={toX(activeIdx)}
                    cy={toSpeedY(activeSec.veloxSpeedKmh)}
                    r="4.5"
                    fill="#22d3ee"
                    stroke="#090b0f"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={toX(activeIdx)}
                    cy={toSpeedY(activeSec.rivalSpeedKmh)}
                    r="4"
                    fill={result.competitor.accentHex}
                    stroke="#090b0f"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={toX(activeIdx)}
                    cy={toDeltaY(activeSec.cumulativeDeltaSec)}
                    r="4.5"
                    fill={activeSec.cumulativeDeltaSec <= 0 ? '#84cc16' : '#f59e0b'}
                    stroke="#090b0f"
                    strokeWidth="1.5"
                  />
                </g>

                {/* Interactive Hover / Click Sector Columns + X-Axis Sector Labels */}
                {result.sectors.map((sec, idx) => {
                  const x = toX(idx);
                  const colW = plotW / result.sectors.length;
                  return (
                    <g key={`sec-col-${sec.sector}`}>
                      <rect
                        x={x - colW / 2}
                        y={speedTop}
                        width={colW}
                        height={deltaTop + deltaH - speedTop}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setSelectedSector(sec.sector)}
                        onClick={() => setSelectedSector(sec.sector)}
                      />
                      <text
                        x={x}
                        y={svgH - 8}
                        textAnchor="middle"
                        fill={sec.sector === activeSec.sector ? '#84cc16' : 'var(--muted)'}
                        fontSize="9"
                        fontWeight={sec.sector === activeSec.sector ? '700' : '500'}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        S{sec.sector}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Active Sector Telemetry Strip */}
            <div
              data-testid="ghost-active-sector-hud"
              className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 font-mono-tech text-[11px] sm:grid-cols-5"
            >
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[9px] text-[var(--muted)] uppercase">SECTOR {activeSec.sector}</div>
                <div className="truncate font-bold text-[var(--ink)]">
                  {lang === 'vi' ? activeSec.nameVi : activeSec.nameEn}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">SPEED TRACE</div>
                <div className="font-bold text-cyan-400">
                  {activeSec.veloxSpeedKmh} / {activeSec.rivalSpeedKmh}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">APEX G-LOAD</div>
                <div className="font-bold text-[var(--lime)]">
                  {activeSec.veloxApexG.toFixed(2)}G / {activeSec.rivalApexG.toFixed(2)}G
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">BRAKE / REGEN</div>
                <div className="font-bold text-emerald-400">
                  {activeSec.brakingZoneIntensityPct}% • +{activeSec.veloxRegenKwh.toFixed(2)} kWh
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--muted)] uppercase">CUMULATIVE Δ</div>
                <div
                  className={`font-bold ${
                    activeSec.cumulativeDeltaSec <= 0 ? 'text-[var(--lime)]' : 'text-amber-400'
                  }`}
                >
                  {formatTimeDelta(activeSec.cumulativeDeltaSec)}
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 cols: 12-Sector Split Table */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 xl:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                {t.ghostArena.tableTitle}
              </h3>
              <span className="font-mono-tech text-[10px] text-[var(--muted)]">
                12 SECTORS • {result.circuit.lengthKm} KM
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
              <table
                data-testid="ghost-sector-table"
                className="w-full min-w-[480px] border-collapse text-left font-mono-tech text-[11px]"
              >
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-elevated)] text-[9px] text-[var(--muted)] uppercase">
                    <th className="px-2 py-2">{t.ghostArena.colSector}</th>
                    <th className="px-2 py-2">{t.ghostArena.colZone}</th>
                    <th className="px-2 py-2 text-right">{t.ghostArena.colSpeed}</th>
                    <th className="px-2 py-2 text-right">{t.ghostArena.colApexG}</th>
                    <th className="px-2 py-2 text-right">{t.ghostArena.colRegen}</th>
                    <th className="px-2 py-2 text-right">{t.ghostArena.colSplit}</th>
                    <th className="px-2 py-2 text-right">{t.ghostArena.colCumDelta}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]/60">
                  {result.sectors.map((sec) => {
                    const active = sec.sector === activeSec.sector;
                    const faster = sec.sectorDeltaSec <= 0;
                    const cumFaster = sec.cumulativeDeltaSec <= 0;
                    return (
                      <tr
                        key={sec.sector}
                        onClick={() => setSelectedSector(sec.sector)}
                        className={`cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--cobalt-soft)]'
                            : 'hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <td className="px-2 py-1.5 font-bold text-cyan-400">S{sec.sector}</td>
                        <td className="max-w-[130px] truncate px-2 py-1.5 font-sans text-[11px] font-medium text-[var(--ink)]">
                          {lang === 'vi' ? sec.nameVi : sec.nameEn}
                        </td>
                        <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                          <span className="font-semibold text-cyan-400">{Math.round(sec.veloxSpeedKmh)}</span>
                          <span className="text-[var(--muted)]">/{Math.round(sec.rivalSpeedKmh)}</span>
                        </td>
                        <td className="px-2 py-1.5 text-right text-[var(--ink)]">
                          {sec.veloxApexG.toFixed(2)}G
                        </td>
                        <td className="px-2 py-1.5 text-right text-emerald-400">
                          +{sec.veloxRegenKwh.toFixed(2)}
                        </td>
                        <td
                          className={`px-2 py-1.5 text-right font-semibold ${
                            faster ? 'text-[var(--lime)]' : 'text-amber-400'
                          }`}
                        >
                          {formatTimeDelta(sec.sectorDeltaSec)}
                        </td>
                        <td
                          className={`px-2 py-1.5 text-right font-bold ${
                            cumFaster ? 'text-[var(--lime)]' : 'text-amber-400'
                          }`}
                        >
                          {formatTimeDelta(sec.cumulativeDeltaSec)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default GhostTelemetryArena;
