import { useEffect } from 'react';
import type { TranslationDict } from '../data/i18n';
import { EV_MODELS, PAINT_OPTIONS } from '../data/veloxCatalog';
import { formatCurrency } from '../engines/evPhysics';
import type {
  BuildConfig,
  Currency,
  Language,
  SavedBuildRecord,
} from '../types/velox';
import { IconBookmark, IconClose, IconTrash } from './Icons';

interface SavedBuildsDrawerProps {
  open: boolean;
  builds: SavedBuildRecord[];
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  onClose: () => void;
  onLoadBuild: (config: BuildConfig) => void;
  onDeleteBuild: (id: string) => void;
}

export function SavedBuildsDrawer({
  open,
  builds,
  lang,
  currency,
  t,
  onClose,
  onLoadBuild,
  onDeleteBuild,
}: SavedBuildsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t.configurator.savedDrawerTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <IconBookmark className="h-4 w-4 text-[var(--lime)]" />
            <h2 className="font-display text-base font-bold text-[var(--ink)]">
              {t.configurator.savedDrawerTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.configurator.close}
            className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--ink)] cursor-pointer"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {builds.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 text-center text-sm text-[var(--muted)]">
              {t.configurator.savedDrawerEmpty}
            </div>
          ) : (
            builds.map((item) => {
              const model = EV_MODELS[item.config.modelId];
              const paint = PAINT_OPTIONS[item.config.paintId];
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/30"
                        style={{ backgroundColor: paint.hex }}
                      />
                      <div>
                        <div className="font-display text-sm font-bold text-[var(--ink)]">
                          {model.name}
                        </div>
                        <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                          {item.buildCode} • {lang === 'vi' ? paint.nameVi : paint.nameEn}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tech text-xs font-bold text-[var(--lime)]">
                      {formatCurrency(item.totalPriceVnd, currency, true)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2 font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                    <span className="rounded bg-[var(--bg)] px-2 py-0.5">
                      {item.config.rimSize}&quot;
                    </span>
                    <span className="rounded bg-[var(--bg)] px-2 py-0.5">
                      {item.wltpRangeKm} km WLTP
                    </span>
                    <span className="rounded bg-[var(--bg)] px-2 py-0.5">
                      {item.zeroToHundredSec}s
                    </span>
                    {item.config.autonomousFsd && (
                      <span className="rounded bg-[var(--lime-soft)] px-2 py-0.5 text-[var(--lime)]">
                        FSD L3+
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadBuild(item.config);
                        onClose();
                      }}
                      className="flex-1 rounded-lg bg-[var(--cobalt)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] cursor-pointer"
                    >
                      {t.configurator.loadBuild}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBuild(item.id)}
                      aria-label={t.configurator.deleteBuild}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--muted)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      {t.configurator.deleteBuild}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
