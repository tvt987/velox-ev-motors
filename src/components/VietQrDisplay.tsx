import { useState } from 'react';
import { VIETQR_ACCOUNT } from '../data/veloxCatalog';
import { buildVietQrPayload } from '../engines/vietQr';
import { QrSvg } from './QrSvg';

interface VietQrDisplayProps {
  amountVnd: number;
  memo: string;
  sizePx?: number;
  liveLabel: string;
  offlineLabel: string;
  defaultMode?: 'live' | 'offline';
  showModeToggle?: boolean;
}

export function VietQrDisplay({
  amountVnd,
  memo,
  sizePx = 152,
  liveLabel,
  offlineLabel,
  defaultMode = 'offline',
  showModeToggle = true,
}: VietQrDisplayProps) {
  const [mode, setMode] = useState<'live' | 'offline'>(defaultMode);
  const emvPayload = buildVietQrPayload(amountVnd, memo);
  const useOffline = mode === 'offline';

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="flex flex-col items-center justify-center overflow-hidden rounded-md border border-[var(--border)] bg-white p-1.5"
        style={{ width: sizePx + 12, minHeight: sizePx + 12 }}
      >
        {!useOffline && (
          <div className="mb-1 flex w-full items-center justify-between rounded bg-slate-900 px-1.5 py-0.5 font-mono-tech text-[8px] font-bold tracking-wider text-white">
            <span>NAPAS 247</span>
            <span>{VIETQR_ACCOUNT.bankName}</span>
          </div>
        )}
        <QrSvg
          value={emvPayload}
          sizePx={useOffline ? sizePx : Math.max(96, sizePx - 18)}
          label={`${VIETQR_ACCOUNT.bankName} EMVCo VietQR ${VIETQR_ACCOUNT.accountNumber}`}
        />
      </div>

      {showModeToggle && (
        <div
          className="flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 font-mono-tech text-[10px]"
          role="group"
          aria-label="VietQR render mode"
        >
          <button
            type="button"
            data-testid="vietqr-mode-live"
            aria-pressed={!useOffline}
            onClick={() => setMode('live')}
            className={`rounded px-2 py-0.5 font-semibold transition-colors cursor-pointer ${
              !useOffline
                ? 'bg-[var(--cobalt)] text-white'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {liveLabel}
          </button>
          <button
            type="button"
            data-testid="vietqr-mode-offline"
            aria-pressed={useOffline}
            onClick={() => setMode('offline')}
          className={`rounded px-2 py-0.5 font-semibold transition-colors cursor-pointer ${
              useOffline
                ? 'bg-[var(--lime-soft)] text-[var(--lime)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {offlineLabel}
          </button>
        </div>
      )}
    </div>
  );
}
