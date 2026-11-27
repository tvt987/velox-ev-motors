import { VIETQR_ACCOUNT } from '../data/veloxCatalog';
import { formatCurrency } from '../engines/evPhysics';
import { buildVietQrPayload } from '../engines/vietQr';
import type {
  AutoLoanResult,
  BookingRecord,
  ComputedBuildSpec,
  Currency,
  Language,
  RangePhysicsResult,
  RoutePlanResult,
  TcoResult,
  TradeInValuationResult,
} from '../types/velox';
import { EvStudioBlueprint } from './EvStudioBlueprint';
import { IconVeloxMark } from './Icons';
import { QrSvg } from './QrSvg';

interface SpecPrintSheetProps {
  spec: ComputedBuildSpec;
  physics: RangePhysicsResult;
  routePlan: RoutePlanResult;
  tradeIn: TradeInValuationResult;
  tco: TcoResult;
  loan: AutoLoanResult;
  latestBooking?: BookingRecord;
  lang: Language;
  currency: Currency;
}

export function SpecPrintSheet({
  spec,
  physics,
  routePlan,
  tradeIn,
  tco,
  loan,
  latestBooking,
  lang,
  currency,
}: SpecPrintSheetProps) {
  const depositMemo = latestBooking
    ? `VELOX ${latestBooking.reservationId} ${spec.buildCode}`
    : `VELOX SPEC ${spec.buildCode}`;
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
                ? 'HỒ SƠ PRO-FORMA SHOWROOM & BÁO GIÁ KỸ THUẬT A4'
                : 'A4 SHOWROOM PRO-FORMA DOSSIER & TECHNICAL SPECIFICATION'}
            </div>
          </div>
        </div>
        <div className="text-right font-mono-tech">
          <div className="text-xs font-bold">{spec.buildCode}</div>
          <div className="text-[11px] text-[#475569]">
            {spec.model.name} • {spec.model.batteryGrossKwh} kWh 800V
          </div>
          {latestBooking && (
            <div className="text-[10px] font-semibold text-[#1d4ed8]">
              PASS {latestBooking.reservationId} • {latestBooking.date} {latestBooking.timeSlot}
            </div>
          )}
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

      {/* Two-Column Pro-Forma Pricing & Engineering Telemetry */}
      <div className="grid grid-cols-2 gap-6 text-xs">
        <div>
          <h3 className="mb-2 border-b border-[#cbd5e1] pb-1 font-display text-sm font-bold uppercase">
            {lang === 'vi' ? 'Cấu Hình & Báo Giá Pro-Forma' : 'Configuration & Pro-Forma Pricing'}
          </h3>
          <dl className="space-y-1.5 font-mono-tech">
            <div className="flex justify-between">
              <dt className="text-[#475569]">Model</dt>
              <dd className="font-semibold">{spec.model.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Battery</dt>
              <dd className="font-semibold">
                {lang === 'vi' ? spec.model.batteryChemistryVi : spec.model.batteryChemistryEn}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Paint / Aero Kit</dt>
              <dd className="font-semibold">
                {lang === 'vi' ? spec.paint.nameVi : spec.paint.nameEn} •{' '}
                {lang === 'vi' ? spec.aeroPackage.nameVi : spec.aeroPackage.nameEn}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Wheels</dt>
              <dd className="font-semibold">
                {spec.rim.size}&quot; •{' '}
                {lang === 'vi' ? spec.wheelStyle.nameVi : spec.wheelStyle.nameEn}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Brake Calipers</dt>
              <dd className="font-semibold">
                {lang === 'vi' ? spec.caliper.nameVi : spec.caliper.nameEn}
              </dd>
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
            <div className="flex justify-between border-t border-[#cbd5e1] pt-1.5">
              <dt className="text-[#475569]">Configured MSRP</dt>
              <dd className="font-semibold">{formatCurrency(spec.totalPriceVnd, currency)}</dd>
            </div>
            {tradeIn.enabled && tradeIn.appliedTradeInCreditVnd > 0 && (
              <div className="flex justify-between text-[#1d4ed8]">
                <dt>Trade-In ({tradeIn.vehicle.name})</dt>
                <dd className="font-semibold">
                  -{formatCurrency(tradeIn.appliedTradeInCreditVnd, currency)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-[#0b0e14] pt-1.5 text-sm">
              <dt className="font-bold">Net Payable</dt>
              <dd className="font-bold">{formatCurrency(loan.netVehiclePriceVnd, currency)}</dd>
            </div>
          </dl>
        </div>

        <div>
          <h3 className="mb-2 border-b border-[#cbd5e1] pb-1 font-display text-sm font-bold uppercase">
            {lang === 'vi' ? 'Hiệu Năng, Lộ Trình & Tài Chính' : 'Telemetry, Route & Financing'}
          </h3>
          <dl className="space-y-1.5 font-mono-tech">
            <div className="flex justify-between">
              <dt className="text-[#475569]">0–100 km/h / Cd</dt>
              <dd className="font-semibold">
                {spec.zeroToHundredSec} s / Cd {spec.effectiveCd}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">WLTP / Real-World</dt>
              <dd className="font-semibold">
                {spec.wltpRangeKm} km / {physics.realWorldRangeKm} km
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Planned Corridor</dt>
              <dd className="font-semibold">
                {routePlan.route.originEn} → {routePlan.route.destinationEn} (
                {routePlan.stopsRequired} stops)
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Arrival SOC / Savings</dt>
              <dd className="font-semibold">
                {routePlan.finalArrivalSocPct}% / {formatCurrency(routePlan.petrolSavingsVnd, currency)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">5-Yr EV Savings</dt>
              <dd className="font-semibold">{formatCurrency(tco.netSavings5YrVnd, currency)}</dd>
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

      {/* MBBank VietQR Priority Deposit Block */}
      <div className="mt-5 flex items-center justify-between gap-4 rounded-lg border border-[#cbd5e1] p-4">
        <div className="space-y-1 font-mono-tech text-xs">
          <div className="font-display text-sm font-bold">
            Priority Production Slot Deposit — MBBank VietQR NAPAS247
          </div>
          <div>
            {VIETQR_ACCOUNT.bankName} (BIN {VIETQR_ACCOUNT.bankBin}) • Account{' '}
            <strong>{VIETQR_ACCOUNT.accountNumber}</strong>
          </div>
          <div>Account Holder: {VIETQR_ACCOUNT.accountHolder}</div>
          <div>
            Deposit: <strong>{formatCurrency(spec.depositVnd, currency)}</strong> • Memo:{' '}
            <strong>{depositMemo}</strong>
          </div>
        </div>
        <QrSvg value={qrValue} sizePx={104} label="MBBank VietQR Priority Deposit" />
      </div>
    </div>
  );
}
