import { useMemo } from 'react';
import type { TranslationDict } from '../data/i18n';
import { computeSpeedRangeCurve } from '../engines/evPhysics';
import type {
  BuildConfig,
  ComputedBuildSpec,
  HvacMode,
  Language,
  PhysicsEnvInput,
  RangePhysicsResult,
} from '../types/velox';
import { IconAeroWind, IconBolt, IconGauge, IconThermometer } from './Icons';

interface RangePhysicsLabProps {
  config: BuildConfig;
  spec: ComputedBuildSpec;
  env: PhysicsEnvInput;
  physics: RangePhysicsResult;
  lang: Language;
  t: TranslationDict;
  onUpdateEnv: (patch: Partial<PhysicsEnvInput>) => void;
}

export function RangePhysicsLab({
  config,
  spec,
  env,
  physics,
  lang,
  t,
  onUpdateEnv,
}: RangePhysicsLabProps) {
  const speedCurve = useMemo(
    () => computeSpeedRangeCurve(config, env.ambientTempC, env.hvacMode),
    [config, env.ambientTempC, env.hvacMode],
  );

  const hvacModes: Array<{ id: HvacMode; label: string }> = [
    { id: 'off', label: t.physics.hvacOff },
    { id: 'eco', label: t.physics.hvacEco },
    { id: 'standard', label: t.physics.hvacStandard },
    { id: 'max', label: t.physics.hvacMax },
  ];

  // SVG chart dimensions for Speed vs Range Decay Curve
  const svgW = 640;
  const svgH = 220;
  const padL = 44;
  const padR = 22;
  const padT = 22;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxRangeY = Math.max(
    spec.wltpRangeKm * 1.12,
    ...speedCurve.map((pt) => pt.rangeKm),
    450,
  );
  const minRangeY = 150;

  const mapX = (speedKmh: number) =>
    padL + ((Math.max(60, Math.min(130, speedKmh)) - 60) / (130 - 60)) * plotW;
  const mapY = (rangeKm: number) =>
    padT +
    plotH -
    ((Math.max(minRangeY, Math.min(maxRangeY, rangeKm)) - minRangeY) /
      (maxRangeY - minRangeY)) *
      plotH;

  const curvePoints = speedCurve
    .map((pt) => `${mapX(pt.speedKmh).toFixed(1)},${mapY(pt.rangeKm).toFixed(1)}`)
    .join(' ');

  const areaPath = `M ${mapX(speedCurve[0].speedKmh).toFixed(1)} ${(padT + plotH).toFixed(1)} ${speedCurve
    .map((pt) => `L ${mapX(pt.speedKmh).toFixed(1)} ${mapY(pt.rangeKm).toFixed(1)}`)
    .join(' ')} L ${mapX(speedCurve[speedCurve.length - 1].speedKmh).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const wltpY = mapY(spec.wltpRangeKm);
  const clampedMarkerSpeed = Math.max(60, Math.min(130, env.speedKmh));
  const markerX = mapX(clampedMarkerSpeed);
  const markerY = mapY(physics.realWorldRangeKm);

  const deltaPositive = physics.deltaKm >= 0;

  return (
    <section
      id="physics"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg-subtle)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--cobalt-bright)] uppercase">
              <IconAeroWind className="h-3.5 w-3.5" />
              {t.physics.eyebrow}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {t.physics.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {t.physics.subtitle}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs">
            <div className="text-[var(--muted)]">{t.physics.rimSyncNote}</div>
            <div className="mt-0.5 font-mono-tech font-semibold text-[var(--ink)]">
              {spec.model.name} • {spec.rim.size}&quot; • Cd {spec.effectiveCd.toFixed(3)} • Crr{' '}
              {spec.rollingResistanceCoeff.toFixed(4)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Environmental & Aerodynamic Input Controls */}
          <div className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5">
            {/* Highway Speed Slider */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="physics-speed-slider"
                  className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--ink)] uppercase"
                >
                  <IconGauge className="h-4 w-4 text-[var(--lime)]" />
                  {t.physics.highwaySpeed}
                </label>
                <span
                  data-testid="physics-speed-value"
                  className="font-mono-tech text-base font-bold text-[var(--lime)]"
                >
                  {env.speedKmh} km/h
                </span>
              </div>
              <input
                id="physics-speed-slider"
                data-testid="physics-speed-slider"
                type="range"
                min={60}
                max={140}
                step={5}
                value={env.speedKmh}
                onChange={(e) => onUpdateEnv({ speedKmh: Number(e.target.value) })}
                className="velox-slider"
              />
              <div className="mt-2 flex items-center justify-between gap-1.5">
                {[70, 90, 110, 130].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateEnv({ speedKmh: preset })}
                    className={`rounded border px-2 py-0.5 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                      env.speedKmh === preset
                        ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {preset} km/h
                  </button>
                ))}
              </div>
            </div>

            {/* Ambient Temperature Slider */}
            <div className="border-t border-[var(--border)] pt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="physics-temp-slider"
                  className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--ink)] uppercase"
                >
                  <IconThermometer className="h-4 w-4 text-[var(--cobalt-bright)]" />
                  {t.physics.ambientTemp}
                </label>
                <span
                  data-testid="physics-temp-value"
                  className="font-mono-tech text-base font-bold text-[var(--cobalt-bright)]"
                >
                  {env.ambientTempC}°C
                </span>
              </div>
              <input
                id="physics-temp-slider"
                data-testid="physics-temp-slider"
                type="range"
                min={0}
                max={45}
                step={1}
                value={env.ambientTempC}
                onChange={(e) => onUpdateEnv({ ambientTempC: Number(e.target.value) })}
                className="velox-slider velox-slider-cobalt"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                {[
                  { temp: 5, label: lang === 'vi' ? '5°C Sa Pa' : '5°C Highland' },
                  { temp: 24, label: lang === 'vi' ? '24°C Lý tưởng' : '24°C Optimal' },
                  { temp: 38, label: lang === 'vi' ? '38°C Nắng gắt' : '38°C Tropical' },
                ].map((preset) => (
                  <button
                    key={preset.temp}
                    type="button"
                    onClick={() => onUpdateEnv({ ambientTempC: preset.temp })}
                    className={`rounded border px-2 py-0.5 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                      env.ambientTempC === preset.temp
                        ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* HVAC Heat-Pump Mode */}
            <div className="border-t border-[var(--border)] pt-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--ink)] uppercase">
                  <IconBolt className="h-4 w-4 text-[var(--lime)]" />
                  {t.physics.hvacLoad}
                </span>
                <span className="font-mono-tech text-xs text-[var(--muted)]">
                  {physics.hvacAuxPowerKw.toFixed(2)} kW
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {hvacModes.map((mode) => {
                  const active = env.hvacMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`hvac-mode-${mode.id}`}
                      onClick={() => onUpdateEnv({ hvacMode: mode.id })}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real-Time Energy Loss Breakdown */}
            <div className="border-t border-[var(--border)] pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-[var(--ink)] uppercase">
                  {t.physics.powerSplitTitle}
                </span>
                <span className="font-mono-tech text-xs text-[var(--muted)]">
                  {physics.totalBatteryDrawKw} kW
                </span>
              </div>

              {/* Stacked Horizontal Bar */}
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="bg-[var(--cobalt-bright)] transition-all duration-300"
                  style={{ width: `${physics.aeroSharePct}%` }}
                  title={`${t.physics.aeroDrag}: ${physics.aeroSharePct}%`}
                />
                <div
                  className="bg-[var(--muted)] transition-all duration-300"
                  style={{ width: `${physics.rollingSharePct}%` }}
                  title={`${t.physics.rollingResistance}: ${physics.rollingSharePct}%`}
                />
                <div
                  className="bg-[var(--lime)] transition-all duration-300"
                  style={{ width: `${physics.hvacSharePct}%` }}
                  title={`${t.physics.hvacAuxiliary}: ${physics.hvacSharePct}%`}
                />
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[var(--ink-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[var(--cobalt-bright)]" />
                    {t.physics.aeroDrag}
                  </span>
                  <span className="font-mono-tech font-semibold text-[var(--ink)]">
                    {physics.aeroPowerKw.toFixed(1)} kW ({physics.aeroSharePct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[var(--ink-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[var(--muted)]" />
                    {t.physics.rollingResistance}
                  </span>
                  <span className="font-mono-tech font-semibold text-[var(--ink)]">
                    {physics.rollingPowerKw.toFixed(1)} kW ({physics.rollingSharePct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[var(--ink-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[var(--lime)]" />
                    {t.physics.hvacAuxiliary}
                  </span>
                  <span className="font-mono-tech font-semibold text-[var(--ink)]">
                    {physics.hvacAuxPowerKw.toFixed(1)} kW ({physics.hvacSharePct}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Range Telemetry, Decay Curve & Vietnam Corridors */}
          <div className="space-y-5 lg:col-span-7">
            {/* Top Range Readout + 4 Engineering Gauges */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-12">
              <div className="flex flex-col justify-between border-b border-[var(--border)] pb-4 sm:col-span-5 sm:border-r sm:border-b-0 sm:pr-4 sm:pb-0">
                <div className="font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                  {t.physics.realWorldRange}
                </div>
                <div className="my-2 flex items-baseline gap-2">
                  <span
                    data-testid="simulated-range-km"
                    className="font-mono-tech text-4xl font-bold tracking-tight text-[var(--lime)] sm:text-5xl"
                  >
                    {physics.realWorldRangeKm}
                  </span>
                  <span className="font-mono-tech text-base font-semibold text-[var(--muted)]">
                    km
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
                  <span
                    className={`rounded px-2 py-0.5 font-semibold ${
                      deltaPositive
                        ? 'bg-[var(--lime-soft)] text-[var(--lime)]'
                        : 'bg-[var(--cobalt-soft)] text-[var(--cobalt-bright)]'
                    }`}
                  >
                    {deltaPositive ? '+' : ''}
                    {physics.deltaKm} km ({deltaPositive ? '+' : ''}
                    {physics.deltaPct}%)
                  </span>
                  <span className="text-[var(--muted)]">
                    {t.physics.vsWltp} ({physics.wltpRangeKm} km)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:col-span-7">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                    {t.physics.efficiency}
                  </div>
                  <div className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]">
                    {physics.consumptionWhPerKm} Wh/km
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                    {physics.consumptionKwhPer100Km} kWh/100km
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                    {t.physics.batteryDraw}
                  </div>
                  <div className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]">
                    {physics.totalBatteryDrawKw} kW
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                    {physics.usableBatteryKwh} kWh net
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                    {t.physics.airDensity}
                  </div>
                  <div className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]">
                    {physics.airDensityKgM3.toFixed(3)}
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                    kg/m³ @ {env.ambientTempC}°C
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                    {t.physics.thermalEff}
                  </div>
                  <div className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]">
                    {Math.round(physics.batteryThermalFactor * 100)}%
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                    800V Heat-Pump
                  </div>
                </div>
              </div>
            </div>

            {/* Speed vs Range Telemetry Decay Curve (SVG) */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[var(--ink)]">
                  {t.physics.speedCurveTitle}
                </h3>
                <span className="font-mono-tech text-[11px] text-[var(--muted)]">
                  WLTP {spec.wltpRangeKm} km
                </span>
              </div>

              <div className="w-full overflow-hidden">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="h-auto w-full"
                  role="img"
                  aria-label={t.physics.speedCurveTitle}
                >
                  <defs>
                    <linearGradient id="speedCurveArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal reference gridlines */}
                  {[250, 450, 650, 850].map((val) => {
                    if (val > maxRangeY) return null;
                    const y = mapY(val);
                    return (
                      <g key={val}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={svgW - padR}
                          y2={y}
                          stroke="var(--border)"
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fill="var(--muted)"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* WLTP Rated Reference Line */}
                  <line
                    x1={padL}
                    y1={wltpY}
                    x2={svgW - padR}
                    y2={wltpY}
                    stroke="#84cc16"
                    strokeWidth="1.2"
                    strokeDasharray="5 5"
                  />
                  <text
                    x={padL + 6}
                    y={Math.min(padT + plotH - 6, wltpY + 13)}
                    textAnchor="start"
                    fill="#84cc16"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    WLTP {spec.wltpRangeKm} km
                  </text>

                  {/* Area + Polyline */}
                  <path d={areaPath} fill="url(#speedCurveArea)" />
                  <polyline
                    points={curvePoints}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />

                  {/* Data nodes & X-axis speed ticks */}
                  {speedCurve.map((pt) => {
                    const cx = mapX(pt.speedKmh);
                    const cy = mapY(pt.rangeKm);
                    return (
                      <g key={pt.speedKmh}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r="3.2"
                          fill="var(--surface)"
                          stroke="#3b82f6"
                          strokeWidth="2"
                        />
                        <text
                          x={cx}
                          y={svgH - 10}
                          textAnchor="middle"
                          fill="var(--muted)"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {pt.speedKmh}
                        </text>
                      </g>
                    );
                  })}

                  {/* Current Live Speed Marker */}
                  <line
                    x1={markerX}
                    y1={padT}
                    x2={markerX}
                    y2={padT + plotH}
                    stroke="#84cc16"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={markerX}
                    cy={markerY}
                    r="6"
                    fill="#84cc16"
                    stroke="var(--bg)"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            </div>

            {/* Vietnam Expressway Single-Charge Verification */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <h3 className="mb-3 font-display text-sm font-bold text-[var(--ink)]">
                {t.physics.corridorsTitle}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {physics.routes.map((route) => {
                  const usedPct = Math.min(
                    100,
                    Math.round((route.distanceKm / Math.max(1, physics.realWorldRangeKm)) * 100),
                  );
                  return (
                    <div
                      key={route.id}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-[var(--ink)]">
                          {lang === 'vi' ? route.nameVi : route.nameEn}
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                            route.reachableSingleCharge
                              ? 'bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'bg-[var(--cobalt-soft)] text-[var(--cobalt-bright)]'
                          }`}
                        >
                          {route.reachableSingleCharge
                            ? t.physics.nonStop
                            : `${Math.max(1, route.stopsRequired)} ${t.physics.stopsNeeded}`}
                        </span>
                      </div>

                      <div className="mt-1 font-mono-tech text-xs text-[var(--muted)]">
                        {route.distanceKm} km
                      </div>

                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            route.reachableSingleCharge
                              ? 'bg-[var(--lime)]'
                              : 'bg-[var(--cobalt-bright)]'
                          }`}
                          style={{ width: `${usedPct}%` }}
                        />
                      </div>

                      <div className="mt-1.5 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                        {route.reachableSingleCharge
                          ? `${route.remainingPct}% ${t.physics.reserveArrival}`
                          : lang === 'vi'
                            ? 'Khuyến nghị sạc nhanh 12 phút'
                            : '12-min 800V DC top-up'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
