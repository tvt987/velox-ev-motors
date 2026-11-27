import type { TranslationDict } from '../data/i18n';
import { EV_MODEL_LIST } from '../data/veloxCatalog';
import { formatCurrency } from '../engines/evPhysics';
import type { Currency, Language, ModelId } from '../types/velox';
import { IconCompare } from './Icons';

interface SpecArenaSectionProps {
  activeModelId: ModelId;
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  onSelectModel: (modelId: ModelId) => void;
}

export function SpecArenaSection({
  activeModelId,
  lang,
  currency,
  t,
  onSelectModel,
}: SpecArenaSectionProps) {
  const maxHp = Math.max(...EV_MODEL_LIST.map((m) => m.horsepower));
  const maxRange = Math.max(...EV_MODEL_LIST.map((m) => m.wltpRangeKm));
  const maxBattery = Math.max(...EV_MODEL_LIST.map((m) => m.batteryGrossKwh));
  const maxChargeKw = Math.max(...EV_MODEL_LIST.map((m) => m.peakChargeKw));
  const minSprint = Math.min(...EV_MODEL_LIST.map((m) => m.zeroToHundredSec));
  const minCd = Math.min(...EV_MODEL_LIST.map((m) => m.dragCoefficientCd));

  return (
    <section
      id="arena"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="mb-8 max-w-3xl">
          <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--lime)] uppercase">
            <IconCompare className="h-3.5 w-3.5" />
            {t.arena.eyebrow}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
            {t.arena.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
            {t.arena.subtitle}
          </p>
        </div>

        {/* 3-Model Side-by-Side Comparison Cards (Responsive Grid, zero page overflow) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {EV_MODEL_LIST.map((m) => {
            const isActive = m.id === activeModelId;
            const hpPct = Math.round((m.horsepower / maxHp) * 100);
            const rangePct = Math.round((m.wltpRangeKm / maxRange) * 100);
            const battPct = Math.round((m.batteryGrossKwh / maxBattery) * 100);
            const chargePct = Math.round((m.peakChargeKw / maxChargeKw) * 100);
            const sprintScorePct = Math.round((minSprint / m.zeroToHundredSec) * 100);

            return (
              <article
                key={m.id}
                data-testid={`arena-card-${m.id}`}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-all ${
                  isActive
                    ? 'border-[var(--cobalt-bright)] bg-[var(--surface)] shadow-[0_0_0_1px_var(--cobalt-bright)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div>
                  {/* Card Top Header */}
                  <div className="mb-4 border-b border-[var(--border)] pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[var(--cobalt-bright)]">
                        {m.code} • {m.voltageArchitecture}V
                      </span>
                      {isActive && (
                        <span className="rounded bg-[var(--lime-soft)] px-2 py-0.5 font-mono-tech text-[10px] font-bold text-[var(--lime)]">
                          {t.arena.activeBadge}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-xl font-bold text-[var(--ink)]">
                        {m.name}
                      </h3>
                      <span className="font-mono-tech text-base font-bold text-[var(--lime)]">
                        {formatCurrency(m.basePriceVnd, currency, true)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {lang === 'vi' ? m.segmentVi : m.segmentEn}
                    </p>
                  </div>

                  {/* Proportional Visual Benchmark Bars */}
                  <div className="space-y-3.5">
                    {/* 0-100 Sprint */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">{t.arena.sprint}</span>
                        <span className="font-mono-tech font-bold text-[var(--ink)]">
                          {m.zeroToHundredSec.toFixed(1)} s
                          {m.zeroToHundredSec === minSprint && (
                            <span className="ml-1.5 rounded bg-[var(--lime-soft)] px-1 py-0.5 text-[9px] text-[var(--lime)]">
                              {t.arena.leaderTag}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--lime)]"
                          style={{ width: `${sprintScorePct}%` }}
                        />
                      </div>
                    </div>

                    {/* Peak Power / Torque */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">{t.arena.powerTorque}</span>
                        <span className="font-mono-tech font-bold text-[var(--ink)]">
                          {m.horsepower} hp / {m.torqueNm} Nm
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--cobalt-bright)]"
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Battery Pack */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">{t.arena.batteryPack}</span>
                        <span className="font-mono-tech font-bold text-[var(--ink)]">
                          {lang === 'vi' ? m.batteryChemistryVi : m.batteryChemistryEn}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-cyan-400"
                          style={{ width: `${battPct}%` }}
                        />
                      </div>
                    </div>

                    {/* WLTP Range */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">{t.arena.wltpRange}</span>
                        <span className="font-mono-tech font-bold text-[var(--ink)]">
                          {m.wltpRangeKm} km
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--lime)]"
                          style={{ width: `${rangePct}%` }}
                        />
                      </div>
                    </div>

                    {/* Peak DC Supercharge */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">{t.arena.supercharge}</span>
                        <span className="font-mono-tech font-bold text-[var(--ink)]">
                          {m.peakChargeKw} kW ({m.charge10to80Min} min)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--cobalt-bright)]"
                          style={{ width: `${chargePct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Engineering Spec Table */}
                  <dl className="mt-5 space-y-2 border-t border-[var(--border)] pt-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--muted)]">{t.arena.dragCoeff}</dt>
                      <dd className="font-mono-tech font-semibold text-[var(--ink)]">
                        Cd {m.dragCoefficientCd.toFixed(3)}
                        {m.dragCoefficientCd === minCd ? ' *' : ''}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--muted)]">{t.arena.topSpeed}</dt>
                      <dd className="font-mono-tech font-semibold text-[var(--ink)]">
                        {m.topSpeedKmh} km/h
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--muted)]">{t.arena.curbWeight}</dt>
                      <dd className="font-mono-tech font-semibold text-[var(--ink)]">
                        {m.curbWeightKg.toLocaleString('en-US')} kg
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-[var(--muted)]">{t.arena.dimensions}</dt>
                      <dd className="font-mono-tech font-semibold text-[var(--ink)]">
                        {m.lengthMm} × {m.wheelbaseMm} × {m.heightMm}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="shrink-0 text-[var(--muted)]">{t.arena.drivetrain}</dt>
                      <dd className="text-right font-medium text-[var(--ink-secondary)]">
                        {lang === 'vi' ? m.drivetrainVi : m.drivetrainEn}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  data-testid={`arena-select-${m.id}`}
                  onClick={() => onSelectModel(m.id)}
                  className={`mt-5 w-full rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'border border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                      : 'bg-[var(--cobalt)] text-white hover:bg-[var(--cobalt-bright)]'
                  }`}
                >
                  {isActive ? t.arena.activeBadge : t.arena.configureBtn}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
