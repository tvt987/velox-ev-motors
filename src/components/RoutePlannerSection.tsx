import type { TranslationDict } from '../data/i18n';
import { formatCurrency } from '../engines/evPhysics';
import { VIETNAM_SUPERCHARGER_ROUTES } from '../engines/routePlannerEngine';
import type {
  ComputedBuildSpec,
  Currency,
  HvacMode,
  Language,
  RoutePlannerInput,
  RoutePlanResult,
} from '../types/velox';
import { IconBolt, IconGauge, IconRoute } from './Icons';

interface RoutePlannerSectionProps {
  spec: ComputedBuildSpec;
  input: RoutePlannerInput;
  plan: RoutePlanResult;
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  onUpdateInput: (patch: Partial<RoutePlannerInput>) => void;
}

function formatDuration(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

// Stylized precision vector outline of Vietnam mainland coastline (360 x 560 coordinate grid)
const VIETNAM_COASTLINE_PATH =
  'M 102 36 L 138 24 L 178 28 L 218 46 L 238 78 L 228 106 L 198 118 L 194 152 L 212 192 L 240 228 L 258 262 L 274 304 L 284 352 L 280 398 L 254 436 L 228 458 L 204 474 L 188 498 L 166 522 L 154 510 L 162 482 L 146 472 L 158 446 L 174 438 L 196 410 L 214 374 L 224 336 L 222 292 L 202 252 L 178 214 L 158 176 L 148 134 L 116 106 L 94 74 Z';

// Major North-South CT01 Expressway backbone visual reference
const CT01_SPINE_PATH =
  'M 175 92 Q 190 165, 224 218 T 256 286 T 274 392 Q 254 434, 194 464';

export function RoutePlannerSection({
  spec,
  input,
  plan,
  lang,
  currency,
  t,
  onUpdateInput,
}: RoutePlannerSectionProps) {
  const hvacModes: Array<{ id: HvacMode; label: string }> = [
    { id: 'off', label: t.physics.hvacOff },
    { id: 'eco', label: t.physics.hvacEco },
    { id: 'standard', label: t.physics.hvacStandard },
    { id: 'max', label: t.physics.hvacMax },
  ];

  // Elevation profile SVG coordinates
  const elevW = 340;
  const elevH = 88;
  const maxElev = Math.max(250, ...plan.route.elevationProfile);
  const elevPoints = plan.route.elevationProfile
    .map((val, idx) => {
      const x = 10 + (idx / Math.max(1, plan.route.elevationProfile.length - 1)) * (elevW - 20);
      const y = elevH - 14 - (val / maxElev) * (elevH - 26);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const elevAreaPath = `M 10 ${elevH - 14} ${plan.route.elevationProfile
    .map((val, idx) => {
      const x = 10 + (idx / Math.max(1, plan.route.elevationProfile.length - 1)) * (elevW - 20);
      const y = elevH - 14 - (val / maxElev) * (elevH - 26);
      return `L ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ')} L ${elevW - 10} ${elevH - 14} Z`;

  const plannedStationIds = new Set(plan.stops.map((s) => s.station.id));

  return (
    <section
      id="routes"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-cyan-400 uppercase">
              <IconRoute className="h-3.5 w-3.5" />
              {t.routes.eyebrow}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {t.routes.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {t.routes.subtitle}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 font-mono-tech text-xs">
            <span className="text-[var(--muted)]">{spec.model.name}: </span>
            <span className="font-bold text-[var(--lime)]">{spec.model.peakChargeKw} kW DC</span>
            <span className="text-[var(--muted)]"> • </span>
            <span className="font-semibold text-[var(--ink)]">
              {plan.usableBatteryKwh} kWh net @ {plan.route.typicalAmbientC}°C
            </span>
          </div>
        </div>

        {/* 6 Real Vietnam Route Corridor Selector Pills */}
        <div className="mb-6">
          <div className="mb-2.5 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
            {t.routes.selectCorridor}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {VIETNAM_SUPERCHARGER_ROUTES.map((r) => {
              const active = r.id === input.routeId;
              return (
                <button
                  key={r.id}
                  type="button"
                  data-testid={`route-btn-${r.id}`}
                  aria-pressed={active}
                  onClick={() => onUpdateInput({ routeId: r.id })}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/10 shadow-[0_0_0_1px_rgba(34,211,238,0.45)]'
                      : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="font-display text-xs font-bold text-[var(--ink)] sm:text-[13px]">
                    {lang === 'vi'
                      ? `${r.originVi} → ${r.destinationVi}`
                      : `${r.originEn} → ${r.destinationEn}`}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                    <span className={active ? 'font-bold text-cyan-300' : 'text-[var(--muted)]'}>
                      {r.distanceKm} km
                    </span>
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--ink-secondary)]">
                      +{r.elevationGainM}m
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Interactive SVG Vietnam Corridor Map + Elevation Profile */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[var(--ink)]">
                {t.routes.corridorMapTitle}
              </h3>
              <span className="rounded bg-[var(--cobalt-soft)] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--cobalt-bright)]">
                350 kW 800V
              </span>
            </div>

            <div className="relative overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-2">
              <svg
                viewBox="0 0 360 560"
                className="mx-auto h-auto max-h-[430px] w-full"
                role="img"
                aria-label={t.routes.corridorMapTitle}
              >
                <defs>
                  <linearGradient id="vnLandGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#1e293b" stopOpacity="0.88" />
                    <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
                  </linearGradient>
                  <linearGradient id="activeRouteGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#84cc16" />
                  </linearGradient>
                </defs>

                {/* Technical Coordinate Grid */}
                {[90, 180, 270].map((gx) => (
                  <line
                    key={`gx-${gx}`}
                    x1={gx}
                    y1="10"
                    x2={gx}
                    y2="550"
                    stroke="var(--border)"
                    strokeWidth="0.6"
                    strokeDasharray="3 5"
                  />
                ))}
                {[110, 220, 330, 440].map((gy) => (
                  <line
                    key={`gy-${gy}`}
                    x1="10"
                    y1={gy}
                    x2="350"
                    y2={gy}
                    stroke="var(--border)"
                    strokeWidth="0.6"
                    strokeDasharray="3 5"
                  />
                ))}

                {/* Stylized Vietnam Mainland Silhouette */}
                <path
                  d={VIETNAM_COASTLINE_PATH}
                  fill="url(#vnLandGrad)"
                  stroke="#334155"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />

                {/* North-South CT01 Spine */}
                <path
                  d={CT01_SPINE_PATH}
                  fill="none"
                  stroke="#3b82f6"
                  strokeOpacity="0.28"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />

                {/* Inactive Corridors (clickable) */}
                {VIETNAM_SUPERCHARGER_ROUTES.map((r) => {
                  const isActive = r.id === input.routeId;
                  const pts = r.waypoints.map(([x, y]) => `${x},${y}`).join(' ');
                  return (
                    <g
                      key={r.id}
                      onClick={() => onUpdateInput({ routeId: r.id })}
                      style={{ cursor: 'pointer' }}
                    >
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={isActive ? 'url(#activeRouteGrad)' : '#475569'}
                        strokeWidth={isActive ? 4.2 : 1.6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity={isActive ? 1 : 0.45}
                      />
                    </g>
                  );
                })}

                {/* Active Route Supercharger 350 kW Nodes */}
                {plan.route.superchargers.map((station) => {
                  const isPlannedStop = plannedStationIds.has(station.id);
                  return (
                    <g key={station.id}>
                      <circle
                        cx={station.mapX}
                        cy={station.mapY}
                        r={isPlannedStop ? 8 : 5.2}
                        fill={isPlannedStop ? '#84cc16' : '#0ea5e9'}
                        fillOpacity="0.25"
                      />
                      <circle
                        cx={station.mapX}
                        cy={station.mapY}
                        r={isPlannedStop ? 4.2 : 3}
                        fill={isPlannedStop ? '#84cc16' : '#38bdf8'}
                        stroke="#090b0f"
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}

                {/* Active Route Origin & Destination Markers */}
                <g>
                  <circle
                    cx={plan.route.originCoords[0]}
                    cy={plan.route.originCoords[1]}
                    r="10"
                    fill="#22d3ee"
                    fillOpacity="0.2"
                  />
                  <circle
                    cx={plan.route.originCoords[0]}
                    cy={plan.route.originCoords[1]}
                    r="5"
                    fill="#22d3ee"
                    stroke="#090b0f"
                    strokeWidth="1.5"
                  />
                  <text
                    x={plan.route.originCoords[0] - 8}
                    y={plan.route.originCoords[1] + 4}
                    textAnchor="end"
                    fill="#f8fafc"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {lang === 'vi' ? plan.route.originVi : plan.route.originEn}
                  </text>

                  <circle
                    cx={plan.route.destinationCoords[0]}
                    cy={plan.route.destinationCoords[1]}
                    r="11"
                    fill="#84cc16"
                    fillOpacity="0.24"
                  />
                  <circle
                    cx={plan.route.destinationCoords[0]}
                    cy={plan.route.destinationCoords[1]}
                    r="5.5"
                    fill="#84cc16"
                    stroke="#090b0f"
                    strokeWidth="1.5"
                  />
                  <text
                    x={
                      plan.route.destinationCoords[0] > 230
                        ? plan.route.destinationCoords[0] - 10
                        : plan.route.destinationCoords[0] + 10
                    }
                    y={plan.route.destinationCoords[1] - 10}
                    textAnchor={plan.route.destinationCoords[0] > 230 ? 'end' : 'start'}
                    fill="#a3e635"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {lang === 'vi' ? plan.route.destinationVi : plan.route.destinationEn}
                  </text>
                </g>

                {/* Legend Watermark */}
                <g transform="translate(14, 518)">
                  <circle cx="6" cy="6" r="4" fill="#22d3ee" />
                  <text x="16" y="10" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    Origin
                  </text>
                  <circle cx="78" cy="6" r="4" fill="#84cc16" />
                  <text x="88" y="10" fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    350 kW Stop / Dest
                  </text>
                </g>
              </svg>
            </div>

            {/* Elevation Profile Mini-Chart */}
            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="min-w-0 truncate font-semibold text-[var(--ink)]">
                  {t.routes.elevationProfileTitle}
                </span>
                <span className="shrink-0 whitespace-nowrap font-mono-tech font-bold text-cyan-400">
                  +{plan.route.elevationGainM} m ({plan.climbEnergyKwh} kWh)
                </span>
              </div>
              <svg
                viewBox={`0 0 ${elevW} ${elevH}`}
                className="h-auto w-full"
                role="img"
                aria-label={t.routes.elevationProfileTitle}
              >
                <defs>
                  <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={elevAreaPath} fill="url(#elevFill)" />
                <polyline
                  points={elevPoints}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <text
                  x="10"
                  y={elevH - 2}
                  fill="var(--muted)"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  0 km
                </text>
                <text
                  x={elevW - 10}
                  y={elevH - 2}
                  textAnchor="end"
                  fill="var(--muted)"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {plan.route.distanceKm} km
                </text>
              </svg>
            </div>
          </div>

          {/* Right: Interactive Route Parameters + Live Supercharger Telemetry & Savings */}
          <div className="space-y-5 lg:col-span-7">
            {/* Corridor Parameters Card */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--ink)]">
                    {lang === 'vi'
                      ? `${plan.route.originVi} → ${plan.route.destinationVi}`
                      : `${plan.route.originEn} → ${plan.route.destinationEn}`}
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    {lang === 'vi' ? plan.route.highwayVi : plan.route.highwayEn}
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono-tech text-xs">
                  <span className="rounded bg-[var(--bg-subtle)] px-2.5 py-1 font-bold text-[var(--ink)]">
                    {plan.route.distanceKm} km
                  </span>
                  <span className="rounded bg-cyan-500/15 px-2.5 py-1 font-bold text-cyan-400">
                    +{plan.route.elevationGainM} m
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {/* Highway Speed */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label
                      htmlFor="route-speed-slider"
                      className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]"
                    >
                      <IconGauge className="h-3.5 w-3.5 text-[var(--lime)]" />
                      {t.routes.highwaySpeed}
                    </label>
                    <span className="font-mono-tech font-bold text-[var(--lime)]">
                      {input.speedKmh} km/h
                    </span>
                  </div>
                  <input
                    id="route-speed-slider"
                    data-testid="route-speed-slider"
                    type="range"
                    min={70}
                    max={130}
                    step={5}
                    value={input.speedKmh}
                    onChange={(e) => onUpdateInput({ speedKmh: Number(e.target.value) })}
                    className="velox-slider"
                  />
                </div>

                {/* Departure SOC */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label
                      htmlFor="route-soc-slider"
                      className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]"
                    >
                      <IconBolt className="h-3.5 w-3.5 text-cyan-400" />
                      {t.routes.departureSoc}
                    </label>
                    <span className="font-mono-tech font-bold text-cyan-400">
                      {input.departureSocPct}%
                    </span>
                  </div>
                  <input
                    id="route-soc-slider"
                    data-testid="route-soc-slider"
                    type="range"
                    min={60}
                    max={100}
                    step={5}
                    value={input.departureSocPct}
                    onChange={(e) => onUpdateInput({ departureSocPct: Number(e.target.value) })}
                    className="velox-slider velox-slider-cobalt"
                  />
                </div>

                {/* Passenger & Luggage Load */}
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--ink)]">{t.routes.passengers}</span>
                    <span className="font-mono-tech text-[11px] text-[var(--muted)]">
                      {plan.totalMassKg.toLocaleString('en-US')} kg
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((pax) => {
                      const active = input.passengers === pax;
                      return (
                        <button
                          key={pax}
                          type="button"
                          data-testid={`route-pax-${pax}`}
                          aria-pressed={active}
                          onClick={() => onUpdateInput({ passengers: pax })}
                          className={`rounded-lg border py-1.5 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {pax}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cabin AC Mode */}
                <div>
                  <div className="mb-2 text-xs font-semibold text-[var(--ink)]">
                    {t.routes.cabinAc}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {hvacModes.map((mode) => {
                      const active = input.hvacMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          data-testid={`route-hvac-${mode.id}`}
                          aria-pressed={active}
                          onClick={() => onUpdateInput({ hvacMode: mode.id })}
                          className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Route Output KPI Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.routes.arrivalSoc}
                </div>
                <div
                  data-testid="route-arrival-soc"
                  className="mt-1 font-mono-tech text-2xl font-bold text-[var(--lime)]"
                >
                  {plan.finalArrivalSocPct}%
                </div>
                <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
                  {plan.avgWhPerKm} Wh/km
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.routes.superchargerStops}
                </div>
                <div
                  data-testid="route-stops-count"
                  className="mt-1 font-mono-tech text-2xl font-bold text-cyan-400"
                >
                  {plan.stopsRequired}
                </div>
                <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
                  {plan.reachableNonStop
                    ? t.routes.nonStopBadge
                    : `${plan.totalChargeMinutes} min DC`}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.routes.charge10to80}
                </div>
                <div className="mt-1 font-mono-tech text-2xl font-bold text-[var(--ink)]">
                  {plan.ratedCharge10to80Min}m
                </div>
                <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
                  {formatDuration(plan.totalTripMinutes)} total
                </div>
              </div>

              <div className="rounded-xl border border-[var(--lime)]/40 bg-[var(--lime-soft)] p-3.5">
                <div className="font-mono-tech text-[10px] text-[var(--ink-secondary)] uppercase">
                  {t.routes.tripSavings}
                </div>
                <div
                  data-testid="route-petrol-savings"
                  className="mt-1 font-mono-tech text-xl font-bold text-[var(--lime)] sm:text-2xl"
                >
                  {formatCurrency(plan.petrolSavingsVnd, currency)}
                </div>
                <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                  -{plan.co2SavedKg} kg CO₂
                </div>
              </div>
            </div>

            {/* 350 kW Supercharger Itinerary + Cost Comparison */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[var(--ink)]">
                  {t.routes.stationPlanTitle}
                </h3>
                <span className="font-mono-tech text-[11px] text-[var(--muted)]">
                  {t.routes.tripEnergy}:{' '}
                  <strong className="text-[var(--ink)]">{plan.totalTripEnergyKwh} kWh</strong> (
                  {t.routes.climbPenalty}: +{plan.climbEnergyKwh} kWh)
                </span>
              </div>

              {plan.stops.length === 0 ? (
                <div className="rounded-lg border border-[var(--lime)]/40 bg-[var(--lime-soft)] p-3.5 text-xs text-[var(--ink)]">
                  <div className="font-mono-tech text-[11px] font-bold text-[var(--lime)] uppercase">
                    {t.routes.nonStopBadge} • {plan.finalArrivalSocPct}% {t.routes.arrivalSoc}
                  </div>
                  <p className="mt-1 text-[var(--ink-secondary)]">{t.routes.nonStopMessage}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {plan.stops.map((stop, idx) => (
                    <div
                      key={stop.station.id}
                      data-testid={`planned-stop-${idx}`}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-cyan-400/40 bg-cyan-500/10 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-cyan-300">
                            STOP #{idx + 1} • KM {stop.station.distanceFromStartKm}
                          </span>
                          <span className="font-mono-tech text-[10px] text-[var(--muted)]">
                            {stop.peakUsedKw} kW • {stop.station.stalls} stalls
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-[var(--ink)]">
                          {lang === 'vi' ? stop.station.nameVi : stop.station.nameEn}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 font-mono-tech text-xs">
                        <div>
                          <span className="text-[var(--muted)]">{t.routes.arriveLabel} </span>
                          <strong className="text-[var(--ink)]">{stop.arrivalSocPct}%</strong>
                          <span className="mx-1 text-cyan-400">→</span>
                          <span className="text-[var(--muted)]">{t.routes.departLabel} </span>
                          <strong className="text-[var(--lime)]">{stop.departSocPct}%</strong>
                        </div>
                        <span className="rounded bg-[var(--bg)] px-2 py-1 font-bold text-[var(--lime)]">
                          {stop.chargeMinutes} min
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* EV Charging vs Petrol Trip Cost Bar */}
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="text-[11px] text-[var(--muted)]">{t.routes.evTripCost}</div>
                  <div className="mt-1 font-mono-tech text-sm font-bold text-[var(--lime)]">
                    {formatCurrency(plan.evChargingCostVnd, currency)}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="text-[11px] text-[var(--muted)]">{t.routes.petrolTripCost}</div>
                  <div className="mt-1 font-mono-tech text-sm font-bold text-[var(--ink-secondary)]">
                    {formatCurrency(plan.petrolCostVnd, currency)}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                  <div className="text-[11px] text-[var(--muted)]">{t.routes.tripSavings}</div>
                  <div className="mt-1 font-mono-tech text-sm font-bold text-cyan-400">
                    +{formatCurrency(plan.petrolSavingsVnd, currency)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
