import type { TranslationDict } from '../data/i18n';
import { formatCurrency } from '../engines/evPhysics';
import { TRADE_IN_VEHICLES, TRADE_IN_YEARS } from '../engines/tradeInEngine';
import type {
  AutoLoanInput,
  AutoLoanResult,
  ComputedBuildSpec,
  CorporateTaxShieldInput,
  CorporateTaxShieldResult,
  Currency,
  FleetLeasingInput,
  FleetLeasingResult,
  Language,
  TcoInput,
  TcoResult,
  TradeInCondition,
  TradeInInput,
  TradeInValuationResult,
} from '../types/velox';
import { IconBolt, IconCheck, IconDownload, IconFleet, IconTaxShield, IconTradeIn } from './Icons';

interface FinanceTcoSectionProps {
  spec: ComputedBuildSpec;
  tcoInput: TcoInput;
  tco: TcoResult;
  tradeInInput: TradeInInput;
  tradeIn: TradeInValuationResult;
  loanInput: AutoLoanInput;
  loan: AutoLoanResult;
  fleetInput: FleetLeasingInput;
  fleet: FleetLeasingResult;
  taxShieldInput: CorporateTaxShieldInput;
  taxShield: CorporateTaxShieldResult;
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  onUpdateTcoInput: (patch: Partial<TcoInput>) => void;
  onUpdateTradeInInput: (patch: Partial<TradeInInput>) => void;
  onUpdateLoanInput: (patch: Partial<AutoLoanInput>) => void;
  onUpdateFleetInput: (patch: Partial<FleetLeasingInput>) => void;
  onUpdateTaxShieldInput: (patch: Partial<CorporateTaxShieldInput>) => void;
  onExportQuoteJson: () => void;
  onExportFleetCsv: () => void;
}

const LOAN_TERMS = [24, 36, 48, 60, 84] as const;
const LEASE_TERMS: Array<FleetLeasingInput['leaseTermMonths']> = [24, 36, 48, 60];
const CIT_RATES = [15, 20, 25] as const;
const TAX_FLEET_PRESETS = [1, 3, 5, 10] as const;

export function FinanceTcoSection({
  spec,
  tcoInput,
  tco,
  tradeInInput,
  tradeIn,
  loanInput,
  loan,
  fleetInput,
  fleet,
  taxShieldInput,
  taxShield,
  lang,
  currency,
  t,
  onUpdateTcoInput,
  onUpdateTradeInInput,
  onUpdateLoanInput,
  onUpdateFleetInput,
  onUpdateTaxShieldInput,
  onExportQuoteJson,
  onExportFleetCsv,
}: FinanceTcoSectionProps) {
  const maxSeriesVal = Math.max(
    1,
    ...tco.yearlySeries.map((pt) => Math.max(pt.evCumulativeVnd, pt.petrolCumulativeVnd)),
  );

  const effectiveMonthlyAfterFuel = Math.max(
    0,
    loan.monthlyPaymentVnd - tco.monthlyEnergySavingsVnd,
  );

  const principalSharePct =
    loan.totalPayableVnd > 0
      ? Math.round((loan.principalVnd / loan.totalPayableVnd) * 100)
      : 0;
  const downSharePct =
    loan.totalPayableVnd > 0
      ? Math.round((loan.downPaymentVnd / loan.totalPayableVnd) * 100)
      : 100;
  const interestSharePct = Math.max(0, 100 - principalSharePct - downSharePct);

  const conditions: Array<{ id: TradeInCondition; label: string }> = [
    { id: 'excellent', label: t.tradeIn.condExcellent },
    { id: 'good', label: t.tradeIn.condGood },
    { id: 'fair', label: t.tradeIn.condFair },
  ];

  return (
    <section
      id="finance"
      className="scroll-mt-16 border-b border-[var(--border)] bg-[var(--bg-subtle)] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="mb-8 max-w-3xl">
          <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--lime)] uppercase">
            <IconBolt className="h-3.5 w-3.5" />
            {t.finance.eyebrow}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
            {t.finance.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
            {t.finance.subtitle}
          </p>
        </div>

        {/* Interactive Trade-In Valuation Engine Panel */}
        <div className="mb-6 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-5 flex flex-col gap-3 border-b border-[var(--border)] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-1 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.16em] text-cyan-400 uppercase">
                <IconTradeIn className="h-3.5 w-3.5" />
                {t.tradeIn.eyebrow}
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl">
                {t.tradeIn.title}
              </h3>
              <p className="mt-1 max-w-2xl text-xs text-[var(--ink-secondary)]">
                {t.tradeIn.subtitle}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={tradeInInput.enabled}
              data-testid="toggle-trade-in"
              onClick={() => onUpdateTradeInInput({ enabled: !tradeInInput.enabled })}
              className={`inline-flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                tradeInInput.enabled
                  ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--ink)]'
                  : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)]'
              }`}
            >
              <span>{t.tradeIn.applyToggle}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                  tradeInInput.enabled
                    ? 'bg-[var(--lime)] text-[#090b0f]'
                    : 'bg-[var(--bg)] text-[var(--muted)]'
                }`}
              >
                {tradeInInput.enabled ? t.tradeIn.appliedBadge : t.tradeIn.disabledBadge}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Trade-In Inputs */}
            <div className="space-y-4 lg:col-span-7">
              {/* 01 / 6 Real Vehicles */}
              <div>
                <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                  {t.tradeIn.selectVehicle}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {TRADE_IN_VEHICLES.map((v) => {
                    const active = tradeInInput.vehicleId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        data-testid={`tradein-vehicle-${v.id}`}
                        aria-pressed={active}
                        onClick={() => onUpdateTradeInInput({ vehicleId: v.id })}
                        className={`rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                            : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="truncate text-xs font-bold text-[var(--ink)]">{v.name}</div>
                        <div className="mt-0.5 truncate text-[10px] text-[var(--muted)]">
                          {lang === 'vi' ? v.segmentVi : v.segmentEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 02 / Model Year (2019-2025) */}
              <div>
                <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                  {t.tradeIn.modelYear}
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                  {TRADE_IN_YEARS.map((yr) => {
                    const active = tradeInInput.modelYear === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        data-testid={`tradein-year-${yr}`}
                        aria-pressed={active}
                        onClick={() => onUpdateTradeInInput({ modelYear: yr })}
                        className={`rounded-lg border py-1.5 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white'
                            : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 03 / Odometer + 04 / Condition */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label
                      htmlFor="tradein-odometer"
                      className="font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[var(--muted)] uppercase"
                    >
                      {t.tradeIn.odometer}
                    </label>
                    <span className="font-mono-tech font-bold text-[var(--ink)]">
                      {tradeInInput.odometerKm.toLocaleString('en-US')} km
                    </span>
                  </div>
                  <input
                    id="tradein-odometer"
                    data-testid="tradein-odometer"
                    type="range"
                    min={5000}
                    max={180000}
                    step={5000}
                    value={tradeInInput.odometerKm}
                    onChange={(e) =>
                      onUpdateTradeInInput({ odometerKm: Number(e.target.value) })
                    }
                    className="velox-slider velox-slider-cobalt"
                  />
                  <div className="mt-1 font-mono-tech text-[10px] text-[var(--muted)]">
                    Ref: {tradeIn.expectedOdometerKm.toLocaleString('en-US')} km ({tradeIn.ageYears}y)
                  </div>
                </div>

                <div>
                  <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[var(--muted)] uppercase">
                    {t.tradeIn.condition}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {conditions.map((c) => {
                      const active = tradeInInput.condition === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          data-testid={`tradein-cond-${c.id}`}
                          aria-pressed={active}
                          onClick={() => onUpdateTradeInInput({ condition: c.id })}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Transparent Instant Trade-In Valuation Breakdown */}
            <div className="flex flex-col justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 sm:p-5 lg:col-span-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      {t.tradeIn.estimatedValue}
                    </div>
                    <div
                      data-testid="tradein-estimated-value"
                      className="mt-1 font-mono-tech text-2xl font-bold text-cyan-400 sm:text-3xl"
                    >
                      {formatCurrency(tradeIn.estimatedTradeInValueVnd, currency)}
                    </div>
                  </div>
                  <span className="rounded bg-[var(--surface)] px-2 py-1 font-mono-tech text-[10px] font-bold text-[var(--ink-secondary)]">
                    {tradeIn.retentionPct}% MSRP
                  </span>
                </div>

                <dl className="mt-4 space-y-2 border-t border-[var(--border)] pt-3 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--muted)]">{t.tradeIn.baseMarket}</dt>
                    <dd className="font-mono-tech font-semibold text-[var(--ink)]">
                      {formatCurrency(tradeIn.baseMarketValueVnd, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--muted)]">{t.tradeIn.mileageAdj}</dt>
                    <dd
                      className={`font-mono-tech font-semibold ${
                        tradeIn.mileageAdjustmentVnd >= 0
                          ? 'text-[var(--lime)]'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {tradeIn.mileageAdjustmentVnd >= 0 ? '+' : ''}
                      {formatCurrency(tradeIn.mileageAdjustmentVnd, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--muted)]">{t.tradeIn.conditionAdj}</dt>
                    <dd
                      className={`font-mono-tech font-semibold ${
                        tradeIn.conditionAdjustmentVnd >= 0
                          ? 'text-[var(--lime)]'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {tradeIn.conditionAdjustmentVnd >= 0 ? '+' : ''}
                      {formatCurrency(tradeIn.conditionAdjustmentVnd, currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--muted)]">{t.tradeIn.loyaltyBonus}</dt>
                    <dd className="font-mono-tech font-semibold text-[var(--lime)]">
                      +{formatCurrency(tradeIn.veloxUpgradeBonusVnd, currency)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 rounded-lg border border-[var(--lime)]/40 bg-[var(--surface)] p-3">
                <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                  <span>{t.tradeIn.netPayableLabel}</span>
                  {tradeIn.enabled && (
                    <span className="font-mono-tech font-semibold text-[var(--lime)]">
                      {tradeIn.equityCoversPct}% {t.tradeIn.equityCovered}
                    </span>
                  )}
                </div>
                <div
                  data-testid="tradein-net-payable"
                  className="mt-1 font-mono-tech text-xl font-bold text-[var(--ink)]"
                >
                  {formatCurrency(tradeIn.netVeloxPayableVnd, currency)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Card: 5-Year TCO vs Comparable Petrol SUV */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5">
              <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                {t.finance.tcoCardTitle}
              </h3>
              <span className="rounded bg-[var(--lime-soft)] px-2.5 py-1 font-mono-tech text-[11px] font-semibold text-[var(--lime)]">
                {t.finance.vnEvTaxBadge}
              </span>
            </div>

            {/* TCO Highlight Banner */}
            <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <div className="font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[var(--muted)] uppercase">
                  {t.finance.netSavings5Yr}
                </div>
                <div
                  data-testid="tco-net-savings"
                  className="mt-1 font-mono-tech text-2xl font-bold text-[var(--lime)] sm:text-3xl"
                >
                  {formatCurrency(tco.netSavings5YrVnd, currency)}
                </div>
              </div>
              <div className="flex flex-col justify-center border-t border-[var(--border)] pt-3 sm:col-span-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                  {t.finance.co2Avoided}
                </div>
                <div className="mt-1 font-mono-tech text-xl font-bold text-[var(--ink)]">
                  {tco.co2AvoidedTonnes} {t.finance.co2Unit}
                </div>
              </div>
            </div>

            {/* 3 Breakdown Tiles */}
            <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="text-[11px] text-[var(--muted)]">{t.finance.regFeeSaved}</div>
                <div className="mt-1 font-mono-tech text-sm font-bold text-[var(--ink)]">
                  {formatCurrency(tco.registrationFeeSavedVnd, currency, true)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="text-[11px] text-[var(--muted)]">{t.finance.fuelSaved}</div>
                <div className="mt-1 font-mono-tech text-sm font-bold text-[var(--ink)]">
                  {formatCurrency(tco.fuelSaved5YrVnd, currency, true)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                <div className="text-[11px] text-[var(--muted)]">{t.finance.maintSaved}</div>
                <div className="mt-1 font-mono-tech text-sm font-bold text-[var(--ink)]">
                  {formatCurrency(tco.maintenanceSaved5YrVnd, currency, true)}
                </div>
              </div>
            </div>

            {/* TCO Controls */}
            <div className="mb-6 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="tco-annual-km" className="font-semibold text-[var(--ink)]">
                    {t.finance.annualKm}
                  </label>
                  <span className="font-mono-tech font-bold text-[var(--lime)]">
                    {tcoInput.annualKm.toLocaleString('en-US')} km/yr
                  </span>
                </div>
                <input
                  id="tco-annual-km"
                  data-testid="tco-annual-km"
                  type="range"
                  min={8000}
                  max={45000}
                  step={1000}
                  value={tcoInput.annualKm}
                  onChange={(e) => onUpdateTcoInput({ annualKm: Number(e.target.value) })}
                  className="velox-slider"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="tco-elec-rate" className="font-semibold text-[var(--ink)]">
                      {t.finance.electricityRate}
                    </label>
                    <span className="font-mono-tech font-semibold text-[var(--ink-secondary)]">
                      {tcoInput.electricityVndPerKwh.toLocaleString('vi-VN')} ₫/kWh
                    </span>
                  </div>
                  <input
                    id="tco-elec-rate"
                    type="range"
                    min={2000}
                    max={5500}
                    step={100}
                    value={tcoInput.electricityVndPerKwh}
                    onChange={(e) =>
                      onUpdateTcoInput({ electricityVndPerKwh: Number(e.target.value) })
                    }
                    className="velox-slider velox-slider-cobalt"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="tco-petrol-rate" className="font-semibold text-[var(--ink)]">
                      {t.finance.petrolPrice}
                    </label>
                    <span className="font-mono-tech font-semibold text-[var(--ink-secondary)]">
                      {tcoInput.petrolVndPerLiter.toLocaleString('vi-VN')} ₫/L
                    </span>
                  </div>
                  <input
                    id="tco-petrol-rate"
                    type="range"
                    min={18000}
                    max={32000}
                    step={500}
                    value={tcoInput.petrolVndPerLiter}
                    onChange={(e) =>
                      onUpdateTcoInput({ petrolVndPerLiter: Number(e.target.value) })
                    }
                    className="velox-slider velox-slider-cobalt"
                  />
                </div>
              </div>

              {/* Vietnam 0% BEV Registration Exemption Toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={tcoInput.applyVnEvTaxExemption}
                data-testid="toggle-vn-ev-tax"
                onClick={() =>
                  onUpdateTcoInput({
                    applyVnEvTaxExemption: !tcoInput.applyVnEvTaxExemption,
                  })
                }
                className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                  tcoInput.applyVnEvTaxExemption
                    ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--ink)]'
                    : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                <span className="font-medium">{t.finance.vnEvTaxToggle}</span>
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    tcoInput.applyVnEvTaxExemption
                      ? 'border-[var(--lime)] bg-[var(--lime)] text-[#090b0f]'
                      : 'border-[var(--border-strong)] bg-[var(--bg)]'
                  }`}
                >
                  {tcoInput.applyVnEvTaxExemption && <IconCheck className="h-3.5 w-3.5" />}
                </span>
              </button>
            </div>

            {/* 5-Year Cumulative Outflow Chart */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[var(--ink)]">
                  {t.finance.cumulativeTitle}
                </div>
                <div className="flex items-center gap-3 font-mono-tech text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[var(--lime)]" />
                    {t.finance.evLabel}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[var(--muted)]" />
                    {t.finance.petrolLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 sm:gap-3">
                {tco.yearlySeries.map((pt) => {
                  const evH = Math.max(8, Math.round((pt.evCumulativeVnd / maxSeriesVal) * 100));
                  const petrolH = Math.max(
                    12,
                    Math.round((pt.petrolCumulativeVnd / maxSeriesVal) * 100),
                  );
                  return (
                    <div key={pt.year} className="flex flex-col items-center">
                      <div className="flex h-36 w-full items-end justify-center gap-1.5 border-b border-[var(--border)] pb-1">
                        <div className="flex h-full flex-1 flex-col items-center justify-end">
                          <span className="mb-1 hidden font-mono-tech text-[9px] text-[var(--lime)] sm:block">
                            {formatCurrency(pt.evCumulativeVnd, currency, true)}
                          </span>
                          <div
                            className="w-full max-w-[26px] rounded-t-sm bg-[var(--lime)] transition-all duration-300"
                            style={{ height: `${evH}%` }}
                          />
                        </div>
                        <div className="flex h-full flex-1 flex-col items-center justify-end">
                          <span className="mb-1 hidden font-mono-tech text-[9px] text-[var(--muted)] sm:block">
                            {formatCurrency(pt.petrolCumulativeVnd, currency, true)}
                          </span>
                          <div
                            className="w-full max-w-[26px] rounded-t-sm bg-[var(--muted)]/75 transition-all duration-300"
                            style={{ height: `${petrolH}%` }}
                          />
                        </div>
                      </div>
                      <div className="mt-1.5 font-mono-tech text-[11px] font-semibold text-[var(--ink-secondary)]">
                        {t.finance.yearPrefix} {pt.year}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Card: Bank Auto-Loan PMT Calculator (Synced live with Trade-In deduction!) */}
          <div className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-5">
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5">
                <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                  {t.finance.loanCardTitle}
                </h3>
                <span className="font-mono-tech text-xs font-semibold text-[var(--muted)]">
                  {spec.model.name}
                </span>
              </div>

              {/* Monthly Payment Hero Readout */}
              <div className="mb-5 rounded-xl border border-[var(--cobalt)]/50 bg-[var(--cobalt-soft)] p-4">
                <div className="font-mono-tech text-[11px] font-semibold tracking-[0.1em] text-[var(--ink-secondary)] uppercase">
                  {t.finance.estimatedMonthly}
                </div>
                <div
                  data-testid="loan-monthly-pmt"
                  className="mt-1 font-mono-tech text-3xl font-bold text-[var(--ink)]"
                >
                  {formatCurrency(loan.monthlyPaymentVnd, currency)}
                  <span className="ml-1 text-sm font-normal text-[var(--muted)]">/mo</span>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)]/70 pt-2.5 text-xs">
                  <span className="text-[var(--ink-secondary)]">
                    {t.finance.effectiveAfterFuel}
                  </span>
                  <span className="font-mono-tech font-bold text-[var(--lime)]">
                    {formatCurrency(effectiveMonthlyAfterFuel, currency)}/mo
                  </span>
                </div>
              </div>

              {/* Gross -> Trade-In Credit -> Net Payable Summary */}
              <div className="mb-5 space-y-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">{t.tradeIn.grossPrice}</span>
                  <span className="font-mono-tech font-semibold text-[var(--ink)]">
                    {formatCurrency(loan.grossVehiclePriceVnd, currency)}
                  </span>
                </div>
                {loan.tradeInCreditVnd > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-cyan-400">
                      {t.tradeIn.lessTradeIn} ({tradeIn.vehicle.name})
                    </span>
                    <span className="font-mono-tech font-bold text-cyan-400">
                      -{formatCurrency(loan.tradeInCreditVnd, currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-[var(--border)] pt-1.5">
                  <span className="font-semibold text-[var(--ink)]">{t.finance.netVehiclePrice}</span>
                  <span
                    data-testid="loan-net-price"
                    className="font-mono-tech font-bold text-[var(--lime)]"
                  >
                    {formatCurrency(loan.netVehiclePriceVnd, currency)}
                  </span>
                </div>
              </div>

              {/* Loan Sliders & Tenure */}
              <div className="space-y-5">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="loan-down-slider" className="font-semibold text-[var(--ink)]">
                      {t.finance.downPayment}
                    </label>
                    <span className="font-mono-tech font-bold text-[var(--ink)]">
                      {loanInput.downPaymentPct}% ({formatCurrency(loan.downPaymentVnd, currency, true)})
                    </span>
                  </div>
                  <input
                    id="loan-down-slider"
                    data-testid="loan-down-slider"
                    type="range"
                    min={10}
                    max={70}
                    step={5}
                    value={loanInput.downPaymentPct}
                    onChange={(e) =>
                      onUpdateLoanInput({ downPaymentPct: Number(e.target.value) })
                    }
                    className="velox-slider velox-slider-cobalt"
                  />
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold text-[var(--ink)]">
                    {t.finance.loanTerm}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {LOAN_TERMS.map((months) => {
                      const active = loanInput.termMonths === months;
                      return (
                        <button
                          key={months}
                          type="button"
                          aria-pressed={active}
                          data-testid={`loan-term-${months}`}
                          onClick={() => onUpdateLoanInput({ termMonths: months })}
                          className={`rounded-lg border py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {months}m
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="loan-apr-slider" className="font-semibold text-[var(--ink)]">
                      {t.finance.interestRate}
                    </label>
                    <span className="font-mono-tech font-bold text-[var(--cobalt-bright)]">
                      {loanInput.annualInterestRatePct.toFixed(1)}% / yr
                    </span>
                  </div>
                  <input
                    id="loan-apr-slider"
                    data-testid="loan-apr-slider"
                    type="range"
                    min={0}
                    max={14}
                    step={0.1}
                    value={loanInput.annualInterestRatePct}
                    onChange={(e) =>
                      onUpdateLoanInput({ annualInterestRatePct: Number(e.target.value) })
                    }
                    className="velox-slider velox-slider-cobalt"
                  />
                </div>
              </div>
            </div>

            {/* Amortization Composition Breakdown */}
            <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
              <div className="mb-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                <div
                  className="bg-[var(--lime)]"
                  style={{ width: `${downSharePct}%` }}
                  title={t.finance.downPayment}
                />
                <div
                  className="bg-[var(--cobalt-bright)]"
                  style={{ width: `${principalSharePct}%` }}
                  title={t.finance.financedPrincipal}
                />
                <div
                  className="bg-[var(--muted)]"
                  style={{ width: `${interestSharePct}%` }}
                  title={t.finance.totalInterest}
                />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">{t.finance.financedPrincipal}</span>
                  <span className="font-mono-tech font-semibold text-[var(--ink)]">
                    {formatCurrency(loan.principalVnd, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">{t.finance.totalInterest}</span>
                  <span className="font-mono-tech font-semibold text-[var(--ink)]">
                    {formatCurrency(loan.totalInterestVnd, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--border)] pt-2">
                  <span className="font-semibold text-[var(--ink)]">{t.finance.totalPayable}</span>
                  <span className="font-mono-tech font-bold text-[var(--ink)]">
                    {formatCurrency(loan.totalPayableVnd, currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Corporate Fleet & Executive EV Leasing ROI Panel (1-20 Vehicles + UTF-8 BOM Quote Export) */}
        <div
          id="fleet-leasing"
          data-testid="fleet-leasing-panel"
          className="mt-6 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <div className="mb-5 flex flex-col gap-3 border-b border-[var(--border)] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-1 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.16em] text-[var(--lime)] uppercase">
                <IconFleet className="h-3.5 w-3.5" />
                {t.fleet.eyebrow}
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl">
                {t.fleet.title}
              </h3>
              <p className="mt-1 max-w-2xl text-xs text-[var(--ink-secondary)]">
                {t.fleet.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="btn-export-quote-json"
                onClick={onExportQuoteJson}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cobalt)] px-3.5 py-2 font-mono-tech text-xs font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] cursor-pointer"
              >
                <IconDownload className="h-3.5 w-3.5" />
                {t.fleet.exportJsonBtn}
              </button>
              <button
                type="button"
                data-testid="btn-export-quote-csv"
                onClick={onExportFleetCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2 font-mono-tech text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <IconDownload className="h-3.5 w-3.5 text-[var(--lime)]" />
                {t.fleet.exportCsvBtn}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Fleet Controls */}
            <div className="space-y-4 lg:col-span-5">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="fleet-size-slider"
                    className="font-semibold text-[var(--ink)]"
                  >
                    {t.fleet.fleetSizeLabel}
                  </label>
                  <span
                    data-testid="fleet-size-readout"
                    className="font-mono-tech text-sm font-bold text-[var(--lime)]"
                  >
                    {fleet.fleetSize} {t.fleet.vehiclesUnit}
                  </span>
                </div>
                <input
                  id="fleet-size-slider"
                  data-testid="fleet-size-slider"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={fleetInput.fleetSize}
                  onChange={(e) => onUpdateFleetInput({ fleetSize: Number(e.target.value) })}
                  className="velox-slider"
                />
                <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[10px] text-[var(--muted)]">
                  <span>1–2 (0%) • 3–5 (3%) • 6–10 (5.5%) • 11–20 (8%)</span>
                  <span className="rounded bg-[var(--lime-soft)] px-1.5 py-0.5 font-bold text-[var(--lime)]">
                    -{fleet.volumeDiscountPct}% {t.fleet.volumeDiscountBadge}
                  </span>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--ink)]">
                  {t.fleet.leaseTermLabel}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {LEASE_TERMS.map((months) => {
                    const active = fleetInput.leaseTermMonths === months;
                    return (
                      <button
                        key={months}
                        type="button"
                        data-testid={`fleet-term-${months}`}
                        aria-pressed={active}
                        onClick={() => onUpdateFleetInput({ leaseTermMonths: months })}
                        className={`rounded-lg border py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white'
                            : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {months}m
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">{t.fleet.fleetCapex}</span>
                  <span className="font-mono-tech font-bold text-[var(--ink)]">
                    {formatCurrency(fleet.fleetGrossCapexVnd, currency, true)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-[var(--muted)]">{t.fleet.totalFleetMonthly}</span>
                  <span className="font-mono-tech font-bold text-cyan-400">
                    {formatCurrency(fleet.totalFleetMonthlyLeaseVnd, currency)}/mo
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Fleet ROI Telemetry Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-xl border border-[var(--cobalt)]/50 bg-[var(--cobalt-soft)] p-4">
                <div className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-secondary)] uppercase">
                  {t.fleet.monthlyLeasePerCar}
                </div>
                <div
                  data-testid="fleet-monthly-per-car"
                  className="mt-1 font-mono-tech text-2xl font-bold text-[var(--ink)]"
                >
                  {formatCurrency(fleet.monthlyLeasePerVehicleVnd, currency)}
                  <span className="ml-1 text-xs font-normal text-[var(--muted)]">/mo</span>
                </div>
                <div className="mt-2 border-t border-[var(--border)]/60 pt-2 font-mono-tech text-[11px] text-[var(--lime)]">
                  {t.fleet.effectiveNetMonthly}:{' '}
                  <strong>
                    {formatCurrency(fleet.effectiveNetMonthlyLeasePerVehicleVnd, currency)}/mo
                  </strong>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--lime)]/50 bg-[var(--lime-soft)] p-4">
                <div className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-secondary)] uppercase">
                  {t.fleet.total5YrSavings}
                </div>
                <div
                  data-testid="fleet-total-savings"
                  className="mt-1 font-mono-tech text-2xl font-bold text-[var(--lime)]"
                >
                  {formatCurrency(fleet.fleetTotal5YrSavingsVnd, currency, true)}
                </div>
                <div className="mt-2 border-t border-[var(--border)]/60 pt-2 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                  {t.fleet.co2Avoided}:{' '}
                  <strong className="text-[var(--ink)]">
                    {fleet.fleetCo2Avoided5YrTonnes} {t.finance.co2Unit}
                  </strong>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.fleet.regFeeSaved}
                </div>
                <div className="mt-1 font-mono-tech text-lg font-bold text-cyan-400">
                  {formatCurrency(fleet.fleetRegFeeSavedVnd, currency, true)}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5">
                <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                  {t.fleet.fuelMaintSaved}
                </div>
                <div className="mt-1 font-mono-tech text-lg font-bold text-[var(--ink)]">
                  {formatCurrency(
                    fleet.fleetFuelSaved5YrVnd + fleet.fleetMaintenanceSaved5YrVnd,
                    currency,
                    true,
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* v5.0 Corporate Fleet Tax-Shield & Ownership TCO Comparator (Cash vs 5-Yr Lease vs Corporate CIT 20%) */}
        <div
          id="corporate-tax-shield"
          data-testid="corporate-tax-shield-panel"
          className="mt-6 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <div className="mb-5 flex flex-col gap-3 border-b border-[var(--border)] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-1 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.16em] text-cyan-400 uppercase">
                <IconTaxShield className="h-3.5 w-3.5" />
                {t.taxShield.eyebrow}
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl">
                {t.taxShield.title}
              </h3>
              <p className="mt-1 max-w-3xl text-xs text-[var(--ink-secondary)]">
                {t.taxShield.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Quick Fleet Size Preset Sync */}
              <div>
                <div className="mb-1 font-mono-tech text-[9px] text-[var(--muted)] uppercase">
                  {t.fleet.fleetSizeLabel}
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                  {TAX_FLEET_PRESETS.map((qty) => {
                    const active = taxShield.fleetSize === qty;
                    return (
                      <button
                        key={qty}
                        type="button"
                        data-testid={`tax-shield-qty-${qty}`}
                        aria-pressed={active}
                        onClick={() => onUpdateFleetInput({ fleetSize: qty })}
                        className={`rounded px-2 py-1 font-mono-tech text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--cobalt)] text-white'
                            : 'text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {qty}x
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Corporate CIT Rate Toggle (15% / 20% VN Standard / 25%) */}
              <div>
                <div className="mb-1 font-mono-tech text-[9px] text-[var(--muted)] uppercase">
                  {t.taxShield.citRateLabel}
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                  {CIT_RATES.map((rate) => {
                    const active = taxShieldInput.corporateCitRatePct === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        data-testid={`tax-shield-cit-${rate}`}
                        aria-pressed={active}
                        onClick={() => onUpdateTaxShieldInput({ corporateCitRatePct: rate })}
                        className={`rounded px-2.5 py-1 font-mono-tech text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--lime)] text-[#090b0f]'
                            : 'text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        CIT {rate}%
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Benchmark Banner vs 9.8B VND Porsche Panamera */}
          <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-3">
            <div>
              <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                {t.taxShield.iceBenchmarkLabel}
              </div>
              <div className="mt-0.5 font-display text-sm font-bold text-[var(--ink)]">
                {taxShield.iceReferenceName}
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--muted)]">
                {t.taxShield.iceBenchmarkTag}
              </div>
            </div>
            <div>
              <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                {t.taxShield.vnRegFeeSaved} ({taxShield.fleetSize}x)
              </div>
              <div
                data-testid="tax-shield-reg-advantage"
                className="mt-0.5 font-mono-tech text-lg font-bold text-cyan-400"
              >
                {formatCurrency(taxShield.vnEvRegFeeAdvantageVnd, currency)}
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--muted)]">
                0% EV vs {formatCurrency(taxShield.iceRegistrationFee5YrVnd, currency, true)} ICE Tax
              </div>
            </div>
            <div>
              <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                {t.taxShield.annualDepreciation} ({taxShield.fleetSize}x)
              </div>
              <div className="mt-0.5 font-mono-tech text-lg font-bold text-[var(--lime)]">
                {formatCurrency(taxShield.annualCorporateDepreciationVnd, currency, true)}/yr
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--muted)]">
                5-Yr Straight-Line • CIT {taxShieldInput.corporateCitRatePct}% Shield
              </div>
            </div>
          </div>

          {/* 3 Side-by-Side Ownership Structure Cards: Cash vs 5-Yr Lease vs Corporate CIT 20% */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {[
              {
                opt: taxShield.cashOption,
                title: t.taxShield.cashTitle,
                sub: t.taxShield.cashSub,
                netTestId: 'tax-shield-net-cash',
              },
              {
                opt: taxShield.leaseOption,
                title: t.taxShield.leaseTitle,
                sub: t.taxShield.leaseSub,
                netTestId: 'tax-shield-net-lease',
              },
              {
                opt: taxShield.corporateCitOption,
                title: t.taxShield.citTitle,
                sub: t.taxShield.citSub,
                netTestId: 'tax-shield-net-cit',
              },
            ].map(({ opt, title, sub, netTestId }) => {
              const isBest = taxShield.recommendedStructure === opt.structureId;
              return (
                <div
                  key={opt.structureId}
                  data-testid={`tax-shield-card-${opt.structureId}`}
                  className={`flex flex-col justify-between rounded-xl border p-4 sm:p-5 ${
                    isBest
                      ? 'border-[var(--lime)] bg-[var(--lime-soft)]/50 shadow-sm'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-bold text-[var(--ink)]">
                          {title}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">{sub}</p>
                      </div>
                      {isBest && (
                        <span className="shrink-0 rounded bg-[var(--lime)] px-2 py-0.5 font-mono-tech text-[9px] font-bold text-[#090b0f] uppercase">
                          {t.taxShield.recommendedBadge}
                        </span>
                      )}
                    </div>

                    <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                      <div className="font-mono-tech text-[10px] text-[var(--muted)] uppercase">
                        {t.taxShield.netEffective5Yr}
                      </div>
                      <div
                        data-testid={netTestId}
                        className={`mt-1 font-mono-tech text-xl font-bold sm:text-2xl ${
                          isBest ? 'text-[var(--lime)]' : 'text-[var(--ink)]'
                        }`}
                      >
                        {formatCurrency(opt.fiveYearNetEffectiveCostVnd, currency)}
                      </div>
                      <div className="mt-1 font-mono-tech text-xs text-cyan-400">
                        {t.taxShield.monthlyCashflow}:{' '}
                        <strong>{formatCurrency(opt.monthlyNetCashflowVnd, currency)}/mo</strong>
                      </div>
                    </div>

                    <dl className="mt-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <dt className="text-[var(--muted)]">{t.taxShield.upfrontOutflow}</dt>
                        <dd className="font-mono-tech font-semibold text-[var(--ink)]">
                          {formatCurrency(opt.upfrontCashOutflowVnd, currency, true)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-[var(--muted)]">{t.taxShield.citShieldSaved}</dt>
                        <dd
                          data-testid={
                            opt.structureId === 'corporate-cit' ? 'tax-shield-cit-saved' : undefined
                          }
                          className={`font-mono-tech font-bold ${
                            opt.totalCitTaxShieldVnd > 0
                              ? 'text-[var(--lime)]'
                              : 'text-[var(--muted)]'
                          }`}
                        >
                          {opt.totalCitTaxShieldVnd > 0
                            ? `-${formatCurrency(opt.totalCitTaxShieldVnd, currency, true)}`
                            : formatCurrency(0, currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--border)] pt-2">
                        <dt className="font-semibold text-[var(--ink-secondary)]">
                          {t.taxShield.savingsVsIce}
                        </dt>
                        <dd className="font-mono-tech font-bold text-emerald-400">
                          +{formatCurrency(opt.savingsVsIceBenchmarkVnd, currency, true)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visual 5-Year Net Effective Cost Bar Chart (vs 9.8B Porsche Panamera) */}
          <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
            <div className="mb-3 font-mono-tech text-[11px] font-semibold text-[var(--ink)]">
              {t.taxShield.comparisonChartTitle}
            </div>
            <div className="space-y-2.5">
              {[
                {
                  label: t.taxShield.citTitle,
                  val: taxShield.corporateCitOption.fiveYearNetEffectiveCostVnd,
                  barClass: 'bg-[var(--lime)]',
                },
                {
                  label: t.taxShield.cashTitle,
                  val: taxShield.cashOption.fiveYearNetEffectiveCostVnd,
                  barClass: 'bg-cyan-400',
                },
                {
                  label: t.taxShield.leaseTitle,
                  val: taxShield.leaseOption.fiveYearNetEffectiveCostVnd,
                  barClass: 'bg-[var(--cobalt-bright)]',
                },
                {
                  label: `${taxShield.iceReferenceName} (${taxShield.fleetSize}x)`,
                  val: taxShield.iceNetEffectiveCost5YrVnd,
                  barClass: 'bg-[var(--muted)]',
                },
              ].map((row) => {
                const maxBar = Math.max(1, taxShield.iceNetEffectiveCost5YrVnd);
                const widthPct = Math.max(8, Math.min(100, Math.round((row.val / maxBar) * 100)));
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--ink-secondary)]">{row.label}</span>
                      <span className="font-mono-tech font-bold text-[var(--ink)]">
                        {formatCurrency(row.val, currency)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
