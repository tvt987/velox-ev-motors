import { VIETQR_ACCOUNT } from '../data/veloxCatalog';
import { formatCurrency } from '../engines/evPhysics';
import { buildVietQrPayload } from '../engines/vietQr';
import type {
  AutoLoanResult,
  ComputedBuildSpec,
  Currency,
  Language,
  RangePhysicsResult,
  TcoResult,
} from '../types/velox';
import { EvStudioBlueprint } from './EvStudioBlueprint';
import { IconVeloxMark } from './Icons';
import { QrSvg } from './QrSvg';

interface SpecPrintSheetProps {
  spec: ComputedBuildSpec;
  physics: RangePhysicsResult;
  tco: TcoResult;
  loan: AutoLoanResult;
  lang: Language;
  currency: Currency;
}

export function SpecPrintSheet({
  spec,
  physics,
  tco,
  loan,
  lang,
  currency,
}: SpecPrintSheetProps) {
  const depositMemo = `VELOX SPEC ${spec.buildCode}`;
  const qrValue = buildVietQrPayload(spec.depositVnd, depositMemo);

  return (
    <div className="print-only bg-white p-6 text-[#0b0e14]">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-[#0b0e14] pb-4">
        <div className="flex items-center gap-3">
          <IconVeloxMark className="h-8 w-8 text-[#0b0e14]" />
          <div>
            <div className="font-display text-lg font-bold tracking-[0.2em]">
              VELOX EV MOTORS
            </div>
            <div className="font-mono-tech text-[10px] text-[#475569] uppercase">
              {lang === 'vi'
                ? 'HỒ SƠ KỸ THUẬT & BÁO GIÁ CẤU HÌNH A4'
                : 'A4 TECHNICAL SPECIFICATION & CONFIGURATION DOSSIER'}
            </div>
          </div>
        </div>
        <div className="text-right font-mono-tech">
          <div className="text-xs font-bold">{spec.buildCode}</div>
          <div className="text-[11px] text-[#475569]">
            {spec.model.name} • 800V SiC
          </div>
        </div>
      </div>

      {/* Blueprint Profile */}
      <div className="my-4 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] p-2">
        <EvStudioBlueprint
          spec={spec}
          mode="side"
          theme="light"
          lang={lang}
          compactForPrint
        />
      </div>

      {/* Two-Column Technical & Financial Table */}
      <div className="grid grid-cols-2 gap-6 text-xs">
        <div>
          <h3 className="mb-2 border-b border-[#cbd5e1] pb-1 font-display text-sm font-bold uppercase">
            {lang === 'vi' ? 'Cấu Hình Đã Chọn' : 'Configured Specification'}
          </h3>
          <dl className="space-y-1.5 font-mono-tech">
            <div className="flex justify-between">
              <dt className="text-[#475569]">Model</dt>
              <dd className="font-semibold">{spec.model.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Paint</dt>
              <dd className="font-semibold">
                {lang === 'vi' ? spec.paint.nameVi : spec.paint.nameEn}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Wheels</dt>
              <dd className="font-semibold">{spec.rim.size}&quot; Forged</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Interior</dt>
              <dd className="font-semibold">
                {lang === 'vi' ? spec.interior.nameVi : spec.interior.nameEn}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Pilot L3+ FSD</dt>
              <dd className="font-semibold">
                {spec.autonomousFsd ? 'Active (LiDAR + Orin-X)' : 'Standard'}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#cbd5e1] pt-1.5 text-sm">
              <dt className="font-bold">Total Price</dt>
              <dd className="font-bold">
                {formatCurrency(spec.totalPriceVnd, currency)}
              </dd>
            </div>
          </dl>
        </div>

        <div>
          <h3 className="mb-2 border-b border-[#cbd5e1] pb-1 font-display text-sm font-bold uppercase">
            {lang === 'vi' ? 'Hiệu Năng & Tài Chính' : 'Telemetry & 5-Year Economics'}
          </h3>
          <dl className="space-y-1.5 font-mono-tech">
            <div className="flex justify-between">
              <dt className="text-[#475569]">0–100 km/h</dt>
              <dd className="font-semibold">{spec.zeroToHundredSec} s</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">WLTP / Real-World</dt>
              <dd className="font-semibold">
                {spec.wltpRangeKm} km / {physics.realWorldRangeKm} km
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Drag Coeff / Mass</dt>
              <dd className="font-semibold">
                Cd {spec.effectiveCd} / {spec.effectiveWeightKg} kg
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">5-Yr EV Savings</dt>
              <dd className="font-semibold">
                {formatCurrency(tco.netSavings5YrVnd, currency)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Est. Monthly PMT</dt>
              <dd className="font-semibold">
                {formatCurrency(loan.monthlyPaymentVnd, currency)}/mo
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">CO2 Avoided (5 Yr)</dt>
              <dd className="font-semibold">{tco.co2AvoidedTonnes} tonnes</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Priority VietQR Deposit Block */}
      <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-[#cbd5e1] p-4">
        <div className="space-y-1 font-mono-tech text-xs">
          <div className="font-display text-sm font-bold">
            Priority Production Slot Deposit — VietQR NAPAS247
          </div>
          <div>
            {VIETQR_ACCOUNT.bankName} ({VIETQR_ACCOUNT.bankBin}) • Account{' '}
            <strong>{VIETQR_ACCOUNT.accountNumber}</strong>
          </div>
          <div>Holder: {VIETQR_ACCOUNT.accountHolder}</div>
          <div>
            Amount: <strong>{formatCurrency(spec.depositVnd, currency)}</strong> • Memo:{' '}
            <strong>{depositMemo}</strong>
          </div>
        </div>
        <QrSvg value={qrValue} sizePx={104} label="VietQR Priority Deposit" />
      </div>
    </div>
  );
}
