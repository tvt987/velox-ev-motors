import type { TranslationDict } from '../data/i18n';
import { formatCurrency } from '../engines/evPhysics';
import type {
  AutoLoanInput,
  AutoLoanResult,
  ComputedBuildSpec,
  Currency,
  TcoInput,
  TcoResult,
} from '../types/velox';
import { IconBolt, IconCheck } from './Icons';

interface FinanceTcoSectionProps {
  spec: ComputedBuildSpec;
  tcoInput: TcoInput;
  tco: TcoResult;
  loanInput: AutoLoanInput;
  loan: AutoLoanResult;
  currency: Currency;
  t: TranslationDict;
  onUpdateTcoInput: (patch: Partial<TcoInput>) => void;
  onUpdateLoanInput: (patch: Partial<AutoLoanInput>) => void;
}

const LOAN_TERMS = [24, 36, 48, 60, 84] as const;

export function FinanceTcoSection({
  spec,
  tcoInput,
  tco,
  loanInput,
  loan,
  currency,
  t,
  onUpdateTcoInput,
  onUpdateLoanInput,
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

  return (
    <section
      id="finance"
      className="border-b border-[var(--border)] bg-[var(--bg)] py-14 sm:py-16 lg:py-20"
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

          {/* Right Card: Bank Auto-Loan PMT Calculator */}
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
      </div>
    </section>
  );
}
