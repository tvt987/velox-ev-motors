import { useEffect, useMemo } from 'react';
import type { TranslationDict } from '../data/i18n';
import {
  BUILD_COMPARE_PRESET_LIST,
  compareVehicleBuilds,
} from '../engines/buildCompareEngine';
import { formatCurrency } from '../engines/evPhysics';
import type {
  BuildConfig,
  CompareWinner,
  Currency,
  Language,
} from '../types/velox';
import {
  IconClose,
  IconCompare,
  IconPinBuild,
  IconSwapArrows,
} from './Icons';

interface BuildCompareModalProps {
  open: boolean;
  liveConfig: BuildConfig;
  specAConfig: BuildConfig;
  specBConfig: BuildConfig;
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  onClose: () => void;
  onChangeSpecA: (cfg: BuildConfig) => void;
  onChangeSpecB: (cfg: BuildConfig) => void;
  onSwapSpecs: () => void;
  onLoadInStudio: (cfg: BuildConfig) => void;
}

function formatSignedNumber(val: number, unit: string, decimals = 0): string {
  if (Math.abs(val) < 1e-9) return `0 ${unit}`;
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)} ${unit}`;
}

function formatSignedCurrency(deltaVnd: number, currency: Currency): string {
  if (deltaVnd === 0) return currency === 'USD' ? '$0' : '0 ₫';
  const sign = deltaVnd > 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(deltaVnd), currency, true)}`;
}

export function BuildCompareModal({
  open,
  liveConfig,
  specAConfig,
  specBConfig,
  lang,
  currency,
  t,
  onClose,
  onChangeSpecA,
  onChangeSpecB,
  onSwapSpecs,
  onLoadInStudio,
}: BuildCompareModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const comparison = useMemo(
    () =>
      compareVehicleBuilds(specAConfig, specBConfig, {
        labelA: t.compareModal.specALabel,
        labelB: t.compareModal.specBLabel,
        referenceSpeedKmh: 200,
        corporateCitRatePct: 20,
      }),
    [specAConfig, specBConfig, t.compareModal.specALabel, t.compareModal.specBLabel],
  );

  if (!open) return null;

  const { specA, specB, deltas, winners } = comparison;

  const rows: Array<{
    id: string;
    label: string;
    valA: string;
    valB: string;
    deltaText: string;
    winner: CompareWinner;
  }> = [
    {
      id: 'price',
      label: t.compareModal.metricPrice,
      valA: formatCurrency(specA.spec.totalPriceVnd, currency),
      valB: formatCurrency(specB.spec.totalPriceVnd, currency),
      deltaText: formatSignedCurrency(deltas.priceDeltaVnd, currency),
      winner: winners.priceWinner,
    },
    {
      id: 'weight',
      label: t.compareModal.metricWeight,
      valA: `${specA.spec.effectiveWeightKg.toLocaleString('en-US')} kg`,
      valB: `${specB.spec.effectiveWeightKg.toLocaleString('en-US')} kg`,
      deltaText: formatSignedNumber(deltas.weightDeltaKg, 'kg', 0),
      winner: winners.weightWinner,
    },
    {
      id: 'downforce',
      label: t.compareModal.metricDownforce,
      valA: `${specA.downforceAt200Kg} kg`,
      valB: `${specB.downforceAt200Kg} kg`,
      deltaText: formatSignedNumber(deltas.downforceDeltaKg, 'kg', 0),
      winner: winners.downforceWinner,
    },
    {
      id: 'range',
      label: t.compareModal.metricRange,
      valA: `${specA.spec.wltpRangeKm} km`,
      valB: `${specB.spec.wltpRangeKm} km`,
      deltaText: formatSignedNumber(deltas.wltpRangeDeltaKm, 'km', 0),
      winner: winners.rangeWinner,
    },
    {
      id: 'sprint',
      label: t.compareModal.metricSprint,
      valA: `${specA.spec.zeroToHundredSec.toFixed(2)} s`,
      valB: `${specB.spec.zeroToHundredSec.toFixed(2)} s`,
      deltaText: formatSignedNumber(deltas.zeroToHundredDeltaSec, 's', 2),
      winner: winners.sprintWinner,
    },
    {
      id: 'cd',
      label: t.compareModal.metricCd,
      valA: `Cd ${specA.spec.effectiveCd.toFixed(3)}`,
      valB: `Cd ${specB.spec.effectiveCd.toFixed(3)}`,
      deltaText: formatSignedNumber(deltas.effectiveCdDelta, 'Cd', 3),
      winner:
        Math.abs(deltas.effectiveCdDelta) < 0.0005
          ? 'tie'
          : deltas.effectiveCdDelta > 0
            ? 'A'
            : 'B',
    },
    {
      id: 'lease',
      label: t.compareModal.metricLease,
      valA: formatCurrency(specA.monthlyLease5YrVnd, currency, true),
      valB: formatCurrency(specB.monthlyLease5YrVnd, currency, true),
      deltaText: formatSignedCurrency(deltas.monthlyLeaseDeltaVnd, currency),
      winner: winners.leaseWinner,
    },
    {
      id: 'cit',
      label: t.compareModal.metricCitNet,
      valA: formatCurrency(specA.corporateCitNet5YrVnd, currency, true),
      valB: formatCurrency(specB.corporateCitNet5YrVnd, currency, true),
      deltaText: formatSignedCurrency(deltas.corporateCitNetDeltaVnd, currency),
      winner: winners.corporateCitWinner,
    },
  ];

  const renderSlotCard = (
    slot: 'A' | 'B',
    snapshot: typeof specA,
    onPinLive: () => void,
    onSelectPreset: (cfg: BuildConfig) => void,
    onLoad: () => void,
  ) => {
    const accentBorder =
      slot === 'A' ? 'border-[var(--cobalt-bright)]/70' : 'border-[var(--lime)]/70';
    const badgeClass =
      slot === 'A'
        ? 'bg-[var(--cobalt)] text-white'
        : 'bg-[var(--lime)] text-[#090b0f]';
    const slotLabel = slot === 'A' ? t.compareModal.specALabel : t.compareModal.specBLabel;
    const pinLabel = slot === 'A' ? t.compareModal.pinLiveToA : t.compareModal.pinLiveToB;
    const wins = slot === 'A' ? winners.aAdvantageCount : winners.bAdvantageCount;

    return (
      <div
        data-testid={`compare-card-${slot.toLowerCase()}`}
        className={`rounded-xl border ${accentBorder} bg-[var(--surface-elevated)] p-3.5 sm:p-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 font-mono-tech text-[10px] font-bold tracking-wider uppercase ${badgeClass}`}
            >
              {slotLabel}
            </span>
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
              style={{ backgroundColor: snapshot.spec.paint.hex }}
              aria-hidden="true"
            />
            <span
              data-testid={`compare-build-code-${slot.toLowerCase()}`}
              className="font-mono-tech text-xs font-bold text-[var(--ink)]"
            >
              {snapshot.spec.buildCode}
            </span>
          </div>
          <span className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--ink-secondary)]">
            {wins} {t.compareModal.summaryScore}
          </span>
        </div>

        <div className="mt-2.5">
          <div className="font-display text-base font-bold text-[var(--ink)]">
            {snapshot.spec.model.name}
          </div>
          <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {lang === 'vi' ? snapshot.spec.paint.nameVi : snapshot.spec.paint.nameEn} •{' '}
            {lang === 'vi' ? snapshot.spec.aeroPackage.nameVi : snapshot.spec.aeroPackage.nameEn}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 font-mono-tech text-[10px] text-[var(--muted)]">
            <span className="rounded bg-[var(--bg)] px-1.5 py-0.5">
              {snapshot.spec.rim.size}&quot; •{' '}
              {lang === 'vi' ? snapshot.spec.wheelStyle.nameVi : snapshot.spec.wheelStyle.nameEn}
            </span>
            <span className="rounded bg-[var(--bg)] px-1.5 py-0.5">
              {lang === 'vi' ? snapshot.spec.caliper.nameVi : snapshot.spec.caliper.nameEn}
            </span>
            {snapshot.spec.autonomousFsd && (
              <span className="rounded bg-[var(--lime-soft)] px-1.5 py-0.5 text-[var(--lime)]">
                PILOT L3+
              </span>
            )}
          </div>
        </div>

        {/* Pin Live Build & Load Studio Buttons */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid={`btn-pin-spec-${slot.toLowerCase()}`}
            onClick={onPinLive}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--cobalt-bright)] cursor-pointer"
          >
            <IconPinBuild className="h-3.5 w-3.5 text-[var(--lime)]" />
            {pinLabel}
          </button>
          <button
            type="button"
            data-testid={`btn-load-spec-${slot.toLowerCase()}`}
            onClick={() => {
              onLoad();
              onClose();
            }}
            className="rounded-lg bg-[var(--cobalt)] px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] cursor-pointer"
          >
            {t.compareModal.loadInStudio}
          </button>
        </div>

        {/* Quick Preset Chips */}
        <div className="mt-2.5 border-t border-[var(--border)]/70 pt-2">
          <div className="mb-1.5 font-mono-tech text-[9px] font-semibold tracking-wider text-[var(--muted)] uppercase">
            {t.compareModal.presetsLabel}
          </div>
          <div className="flex flex-wrap gap-1">
            {BUILD_COMPARE_PRESET_LIST.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`preset-${slot.toLowerCase()}-${preset.id}`}
                onClick={() => onSelectPreset({ ...preset.config })}
                className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono-tech text-[10px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--cobalt-bright)] hover:text-[var(--ink)] cursor-pointer"
              >
                {lang === 'vi' ? preset.nameVi : preset.nameEn}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="build-compare-modal"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t.compareModal.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.16em] text-[var(--lime)] uppercase">
              <IconCompare className="h-3.5 w-3.5" />
              {t.compareModal.eyebrow}
            </div>
            <h2 className="mt-0.5 font-display text-lg font-bold text-[var(--ink)] sm:text-xl">
              {t.compareModal.title}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {t.compareModal.subtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="btn-swap-specs"
              onClick={onSwapSpecs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--cobalt-bright)] cursor-pointer"
            >
              <IconSwapArrows className="h-3.5 w-3.5 text-[var(--cobalt-bright)]" />
              <span className="hidden sm:inline">{t.compareModal.swapSpecs}</span>
            </button>
            <button
              type="button"
              data-testid="btn-close-compare"
              onClick={onClose}
              aria-label={t.configurator.close}
              className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--ink)] cursor-pointer"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {/* Dual Slot Cards */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {renderSlotCard(
              'A',
              specA,
              () => onChangeSpecA({ ...liveConfig }),
              onChangeSpecA,
              () => onLoadInStudio(specAConfig),
            )}
            {renderSlotCard(
              'B',
              specB,
              () => onChangeSpecB({ ...liveConfig }),
              onChangeSpecB,
              () => onLoadInStudio(specBConfig),
            )}
          </div>

          {/* Side-by-Side Delta Matrix */}
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]">
            <div className="hidden grid-cols-12 border-b border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 font-mono-tech text-[10px] font-bold tracking-wider text-[var(--muted)] uppercase sm:grid">
              <div className="col-span-4">{t.compareModal.metricHeader}</div>
              <div className="col-span-3 text-right text-[var(--cobalt-bright)]">
                {t.compareModal.specALabel}
              </div>
              <div className="col-span-3 text-right text-[var(--lime)]">
                {t.compareModal.specBLabel}
              </div>
              <div className="col-span-2 text-right">{t.compareModal.deltaHeader}</div>
            </div>

            <div className="divide-y divide-[var(--border)]/70">
              {rows.map((row) => {
                const aWins = row.winner === 'A';
                const bWins = row.winner === 'B';
                return (
                  <div
                    key={row.id}
                    data-testid={`compare-row-${row.id}`}
                    className="grid grid-cols-1 gap-1.5 px-4 py-3 sm:grid-cols-12 sm:items-center sm:gap-2"
                  >
                    <div className="text-xs font-semibold text-[var(--ink)] sm:col-span-4">
                      {row.label}
                    </div>
                    <div className="flex items-center justify-between sm:col-span-3 sm:justify-end sm:gap-1.5">
                      <span className="font-mono-tech text-[10px] text-[var(--muted)] sm:hidden">
                        {t.compareModal.specALabel}
                      </span>
                      <span
                        className={`font-mono-tech text-xs font-bold ${
                          aWins ? 'text-[var(--cobalt-bright)]' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {row.valA}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:col-span-3 sm:justify-end sm:gap-1.5">
                      <span className="font-mono-tech text-[10px] text-[var(--muted)] sm:hidden">
                        {t.compareModal.specBLabel}
                      </span>
                      <span
                        className={`font-mono-tech text-xs font-bold ${
                          bWins ? 'text-[var(--lime)]' : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {row.valB}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:col-span-2 sm:justify-end">
                      <span className="font-mono-tech text-[10px] text-[var(--muted)] sm:hidden">
                        {t.compareModal.deltaHeader}
                      </span>
                      <span
                        data-testid={`compare-delta-${row.id}`}
                        className={`rounded px-2 py-0.5 font-mono-tech text-[11px] font-bold ${
                          row.winner === 'tie'
                            ? 'bg-[var(--surface)] text-[var(--muted)]'
                            : bWins
                              ? 'bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'bg-[var(--cobalt-soft)] text-[var(--cobalt-bright)]'
                        }`}
                      >
                        {row.winner === 'tie' ? t.compareModal.evenTag : row.deltaText}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
