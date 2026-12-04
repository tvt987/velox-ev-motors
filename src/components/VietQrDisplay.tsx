import { useState } from 'react';
import { VIETQR_ACCOUNT } from '../data/veloxCatalog';
import { buildLiveVietQrImageUrl, buildVietQrPayload } from '../engines/vietQr';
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
  defaultMode = 'live',
  showModeToggle = true,
}: VietQrDisplayProps) {
  const [mode, setMode] = useState<'live' | 'offline'>(defaultMode);
  const [liveError, setLiveError] = useState(false);

  const emvPayload = buildVietQrPayload(amountVnd, memo);
  const liveImageUrl = buildLiveVietQrImageUrl(amountVnd, memo, 'qr_only');
  const useOffline = mode === 'offline' || liveError;

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="flex items-center justify-center overflow-hidden rounded-md border border-[var(--border)] bg-white p-1.5"
        style={{ width: sizePx + 12, height: sizePx + 12 }}
      >
        {useOffline ? (
          <QrSvg
            value={emvPayload}
            sizePx={sizePx}
            label={`${VIETQR_ACCOUNT.bankName} EMVCo VietQR ${VIETQR_ACCOUNT.accountNumber}`}
          />
        ) : (
          <img
            src={liveImageUrl}
            alt={`${VIETQR_ACCOUNT.bankName} Live VietQR ${VIETQR_ACCOUNT.accountNumber}`}
            width={sizePx}
            height={sizePx}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setLiveError(true)}
            className="h-full w-full object-contain"
          />
        )}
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
            onClick={() => {
              setLiveError(false);
              setMode('live');
            }}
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
