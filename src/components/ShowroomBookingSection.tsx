import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { TranslationDict } from '../data/i18n';
import { EV_MODELS, SHOWROOMS, VIETQR_ACCOUNT } from '../data/veloxCatalog';
import {
  attemptBookTestDrive,
  buildReservationQrPayload,
  generateTestDriveIcs,
  getDefaultBookingDate,
  getShowroomSlots,
} from '../engines/bookingEngine';
import { formatCurrency } from '../engines/evPhysics';
import type {
  BookingRecord,
  ComputedBuildSpec,
  Currency,
  Language,
  ShowroomId,
} from '../types/velox';
import { triggerTextDownload } from '../utils/fileExport';
import {
  IconCalendar,
  IconCheck,
  IconCopy,
  IconDownload,
  IconMapPin,
  IconPrinter,
  IconShieldCheck,
} from './Icons';
import { QrSvg } from './QrSvg';
import { VietQrDisplay } from './VietQrDisplay';

interface ShowroomBookingSectionProps {
  spec: ComputedBuildSpec;
  bookings: BookingRecord[];
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  onBookingCreated: (booking: BookingRecord) => void;
  onPrintProForma: () => void;
  onNotify: (message: string) => void;
}

export function ShowroomBookingSection({
  spec,
  bookings,
  lang,
  currency,
  t,
  onBookingCreated,
  onPrintProForma,
  onNotify,
}: ShowroomBookingSectionProps) {
  const [showroomId, setShowroomId] = useState<ShowroomId>('hcmc');
  const [date, setDate] = useState<string>(() => getDefaultBookingDate());
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [licenseConfirmed, setLicenseConfirmed] = useState(true);
  const [depositRequested, setDepositRequested] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeBooking, setActiveBooking] = useState<BookingRecord | null>(null);
  const [copiedMemo, setCopiedMemo] = useState(false);

  const slots = useMemo(
    () => getShowroomSlots(showroomId, date, bookings),
    [showroomId, date, bookings],
  );

  useEffect(() => {
    const current = slots.find((s) => s.timeSlot === selectedSlot);
    if (!current || !current.available) {
      const firstOpen = slots.find((s) => s.available);
      setSelectedSlot(firstOpen ? firstOpen.timeSlot : '');
    }
  }, [slots, selectedSlot]);

  const activeShowroom =
    SHOWROOMS.find((s) => s.id === (activeBooking?.showroomId ?? showroomId)) ??
    SHOWROOMS[0];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!licenseConfirmed) {
      setErrorMsg(t.showroom.invalidFieldsError);
      return;
    }

    if (!selectedSlot) {
      setErrorMsg(t.showroom.slotLockedError);
      return;
    }

    const result = attemptBookTestDrive(
      {
        showroomId,
        date,
        timeSlot: selectedSlot,
        customerName,
        customerEmail,
        customerPhone,
        buildCode: spec.buildCode,
        modelId: spec.model.id,
        depositRequested,
      },
      bookings,
    );

    if (!result.ok || !result.booking) {
      setErrorMsg(
        result.errorCode === 'SLOT_LOCKED'
          ? t.showroom.slotLockedError
          : t.showroom.invalidFieldsError,
      );
      return;
    }

    onBookingCreated(result.booking);
    setActiveBooking(result.booking);
    onNotify(`${t.showroom.passVerified}: ${result.booking.reservationId}`);
  };

  const handleDownloadIcs = (booking: BookingRecord) => {
    const modelName = EV_MODELS[booking.modelId].name;
    const icsContent = generateTestDriveIcs(booking, modelName);
    triggerTextDownload(
      icsContent,
      `${booking.reservationId}-velox-test-drive.ics`,
      'text/calendar;charset=utf-8',
    );
  };

  const transferMemo = activeBooking
    ? `VELOX ${activeBooking.reservationId} ${activeBooking.buildCode}`
    : `VELOX DEPOSIT ${spec.buildCode}`;

  const handleCopyMemo = async () => {
    try {
      await navigator.clipboard.writeText(transferMemo);
      setCopiedMemo(true);
      onNotify(`${t.showroom.copied}: ${transferMemo}`);
      window.setTimeout(() => setCopiedMemo(false), 2000);
    } catch {
      setCopiedMemo(true);
      window.setTimeout(() => setCopiedMemo(false), 2000);
    }
  };

  return (
    <section id="showroom" className="scroll-mt-16 bg-[var(--bg)] py-14 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1.5 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--cobalt-bright)] uppercase">
              <IconMapPin className="h-3.5 w-3.5" />
              {t.showroom.eyebrow}
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {t.showroom.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {t.showroom.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onPrintProForma}
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)] lg:self-auto cursor-pointer"
          >
            <IconPrinter className="h-4 w-4 text-[var(--lime)]" />
            {t.showroom.printProForma}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Showroom Selection + Date + Anti-Double-Booking Slots */}
          <div className="space-y-5 lg:col-span-6">
            {/* 01 / Flagship Ateliers */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-3 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                {t.showroom.selectShowroom}
              </div>
              <div className="space-y-2.5">
                {SHOWROOMS.map((room) => {
                  const active = showroomId === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`showroom-${room.id}`}
                      onClick={() => {
                        setShowroomId(room.id);
                        setErrorMsg(null);
                      }}
                      className={`w-full rounded-lg border p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[var(--ink)]">
                          {lang === 'vi' ? room.nameVi : room.nameEn}
                        </span>
                        <span className="rounded bg-[var(--lime-soft)] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--lime)]">
                          {room.superchargerBays} {t.showroom.superchargerBays}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {lang === 'vi' ? room.addressVi : room.addressEn}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-[var(--muted)]">
                        <span>{room.hours}</span>
                        <span>{room.coordinates}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 02 / Date + 03 / Slot Lock Matrix */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex-1">
                  <label
                    htmlFor="booking-date-input"
                    className="mb-2 block font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase"
                  >
                    {t.showroom.selectDate}
                  </label>
                  <input
                    id="booking-date-input"
                    data-testid="booking-date-input"
                    type="date"
                    value={date}
                    min={getDefaultBookingDate()}
                    onChange={(e) => {
                      if (e.target.value) {
                        setDate(e.target.value);
                        setErrorMsg(null);
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2 font-mono-tech text-sm text-[var(--ink)] outline-none focus:border-[var(--cobalt-bright)]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px] text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--cobalt-bright)]" />
                    {t.showroom.slotOpen}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--lime)]" />
                    {t.showroom.slotBookedByYou}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
                    {t.showroom.slotReserved}
                  </span>
                </div>
              </div>

              <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                {t.showroom.selectSlot}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {slots.map((slot) => {
                  const isSelected = slot.available && selectedSlot === slot.timeSlot;
                  const statusLabel =
                    slot.reason === 'user-booked'
                      ? t.showroom.slotBookedByYou
                      : slot.reason === 'showroom-held'
                        ? t.showroom.slotReserved
                        : t.showroom.slotOpen;

                  return (
                    <button
                      key={slot.timeSlot}
                      type="button"
                      disabled={!slot.available}
                      data-testid={`slot-${slot.timeSlot.replace(':', '')}`}
                      data-slot-status={slot.reason}
                      onClick={() => {
                        setSelectedSlot(slot.timeSlot);
                        setErrorMsg(null);
                      }}
                      className={`flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-all ${
                        isSelected
                          ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white cursor-pointer'
                          : slot.available
                            ? 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink)] hover:border-[var(--cobalt-bright)] cursor-pointer'
                            : slot.reason === 'user-booked'
                              ? 'border-[var(--lime)]/60 bg-[var(--lime-soft)] text-[var(--ink)] cursor-not-allowed'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <span className="font-mono-tech text-sm font-bold">{slot.timeSlot}</span>
                      <span
                        className={`mt-0.5 font-mono-tech text-[10px] uppercase ${
                          isSelected
                            ? 'text-blue-100'
                            : slot.reason === 'user-booked'
                              ? 'text-[var(--lime)] font-semibold'
                              : 'text-[var(--muted)]'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Driver Form OR Issued QR Reservation Pass + Live MBBank VietQR */}
          <div className="lg:col-span-6">
            {activeBooking ? (
              <div
                data-testid="reservation-pass"
                className="space-y-4 rounded-xl border border-[var(--lime)]/60 bg-[var(--surface)] p-5 sm:p-6"
              >
                {/* Pass Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5">
                  <div>
                    <div className="font-mono-tech text-[11px] font-bold tracking-[0.14em] text-[var(--lime)] uppercase">
                      {t.showroom.passVerified}
                    </div>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-[var(--ink)]">
                      {t.showroom.passTitle}
                    </h3>
                  </div>
                  <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-right">
                    <div className="font-mono-tech text-[9px] text-[var(--muted)] uppercase">
                      {t.showroom.reservationId}
                    </div>
                    <div
                      data-testid="reservation-id"
                      className="font-mono-tech text-sm font-bold text-[var(--ink)]"
                    >
                      {activeBooking.reservationId}
                    </div>
                  </div>
                </div>

                {/* Pass Details + QR Code */}
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <div className="shrink-0">
                    <QrSvg
                      value={buildReservationQrPayload(activeBooking)}
                      sizePx={148}
                      label={`Reservation Pass QR ${activeBooking.reservationId}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2 text-xs">
                    <div>
                      <span className="text-[var(--muted)]">{t.showroom.driverName}: </span>
                      <span className="font-semibold text-[var(--ink)]">
                        {activeBooking.customerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--muted)]">Showroom: </span>
                      <span className="font-semibold text-[var(--ink)]">
                        {lang === 'vi' ? activeShowroom.nameVi : activeShowroom.nameEn}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech">
                      <span className="rounded bg-[var(--cobalt-soft)] px-2 py-0.5 font-semibold text-[var(--cobalt-bright)]">
                        {activeBooking.date} • {activeBooking.timeSlot}
                      </span>
                      <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-semibold text-[var(--ink)]">
                        {activeBooking.buildCode}
                      </span>
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                      {EV_MODELS[activeBooking.modelId].name} • {activeBooking.customerPhone}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        data-testid="btn-download-ics"
                        onClick={() => handleDownloadIcs(activeBooking)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cobalt)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] cursor-pointer"
                      >
                        <IconCalendar className="h-3.5 w-3.5" />
                        {t.showroom.downloadIcs}
                      </button>
                      <button
                        type="button"
                        data-testid="btn-book-another"
                        onClick={() => setActiveBooking(null)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        {t.showroom.bookAnother}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live MBBank VietQR Deposit Card (970422 / 0325456574 / TRUONG VAN TINH) */}
                {activeBooking.depositRequested && (
                  <div
                    data-testid="vietqr-deposit-panel"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4"
                  >
                    <div className="mb-3">
                      <div className="font-display text-sm font-bold text-[var(--ink)]">
                        {t.showroom.vietQrTitle}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {t.showroom.vietQrSubtitle}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                      <div className="shrink-0">
                        <VietQrDisplay
                          amountVnd={spec.depositVnd}
                          memo={transferMemo}
                          sizePx={148}
                          liveLabel={t.showroom.vietQrModeLive}
                          offlineLabel={t.showroom.vietQrModeOffline}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5 font-mono-tech text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Bank</span>
                          <span className="font-semibold text-[var(--ink)]">
                            {VIETQR_ACCOUNT.bankName} ({VIETQR_ACCOUNT.bankBin})
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Account</span>
                          <span className="font-bold text-[var(--ink)]">
                            {VIETQR_ACCOUNT.accountNumber}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Holder</span>
                          <span className="font-semibold text-[var(--ink)]">
                            {VIETQR_ACCOUNT.accountHolder}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[var(--muted)]">Deposit</span>
                          <span className="font-bold text-[var(--lime)]">
                            {formatCurrency(spec.depositVnd, currency)}
                          </span>
                        </div>
                        <div className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] text-[var(--ink)]">
                          {transferMemo}
                        </div>

                        <button
                          type="button"
                          onClick={handleCopyMemo}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 font-sans text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          {copiedMemo ? (
                            <IconCheck className="h-3.5 w-3.5 text-[var(--lime)]" />
                          ) : (
                            <IconCopy className="h-3.5 w-3.5" />
                          )}
                          {copiedMemo ? t.showroom.copied : t.showroom.copyMemo}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-[var(--border)] pt-2 font-mono-tech text-[10px] text-[var(--muted)]">
                      {t.showroom.depositRefundable}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
              >
                {/* Configured Build Summary Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/30"
                      style={{ backgroundColor: spec.paint.hex }}
                    />
                    <div>
                      <div className="font-display text-sm font-bold text-[var(--ink)]">
                        {spec.model.name} • {spec.rim.size}&quot;
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                        {spec.buildCode} • {date} {selectedSlot || '--:--'}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-tech text-sm font-bold text-[var(--lime)]">
                    {formatCurrency(spec.totalPriceVnd, currency, true)}
                  </div>
                </div>

                {/* Driver Input Fields */}
                <div>
                  <label
                    htmlFor="driver-name"
                    className="mb-1.5 block text-xs font-semibold text-[var(--ink)]"
                  >
                    {t.showroom.driverName}
                  </label>
                  <input
                    id="driver-name"
                    data-testid="driver-name"
                    type="text"
                    required
                    placeholder="Truong Van Tinh"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder-[var(--muted)] outline-none focus:border-[var(--cobalt-bright)]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="driver-email"
                      className="mb-1.5 block text-xs font-semibold text-[var(--ink)]"
                    >
                      {t.showroom.driverEmail}
                    </label>
                    <input
                      id="driver-email"
                      data-testid="driver-email"
                      type="email"
                      required
                      placeholder="driver@velox-client.vn"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder-[var(--muted)] outline-none focus:border-[var(--cobalt-bright)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="driver-phone"
                      className="mb-1.5 block text-xs font-semibold text-[var(--ink)]"
                    >
                      {t.showroom.driverPhone}
                    </label>
                    <input
                      id="driver-phone"
                      data-testid="driver-phone"
                      type="tel"
                      required
                      placeholder="0931 467 024"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder-[var(--muted)] outline-none focus:border-[var(--cobalt-bright)]"
                    />
                  </div>
                </div>

                {/* Checkboxes */}
                <div className="space-y-2.5 pt-1">
                  <label className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={licenseConfirmed}
                      onChange={(e) => setLicenseConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[var(--cobalt)]"
                    />
                    <span>{t.showroom.licenseConfirm}</span>
                  </label>

                  <label className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={depositRequested}
                      onChange={(e) => setDepositRequested(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[var(--lime)]"
                    />
                    <span>{t.showroom.includeVietQrDeposit}</span>
                  </label>
                </div>

                {/* Live MBBank VietQR Deposit Preview Strip */}
                {depositRequested && (
                  <div className="flex flex-col items-start gap-3.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center">
                    <div className="shrink-0">
                      <VietQrDisplay
                        amountVnd={spec.depositVnd}
                        memo={transferMemo}
                        sizePx={104}
                        liveLabel={t.showroom.vietQrModeLive}
                        offlineLabel={t.showroom.vietQrModeOffline}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <div className="font-semibold text-[var(--ink)]">
                        {VIETQR_ACCOUNT.bankName} • {VIETQR_ACCOUNT.accountNumber}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--muted)]">
                        BIN {VIETQR_ACCOUNT.bankBin} • {VIETQR_ACCOUNT.accountHolder}
                      </div>
                      <div className="font-mono-tech text-[11px] font-semibold text-[var(--lime)]">
                        {formatCurrency(spec.depositVnd, currency)} • {t.showroom.depositRefundable}
                      </div>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[var(--danger)]/50 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]"
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="btn-confirm-booking"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--cobalt)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--cobalt-bright)] cursor-pointer"
                >
                  <IconDownload className="h-4 w-4" />
                  {t.showroom.confirmBooking}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Persisted Showroom Reservations Vault Strip */}
        {bookings.length > 0 && (
          <div
            data-testid="reservations-vault-strip"
            className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 font-display text-sm font-bold text-[var(--ink)]">
                <IconShieldCheck className="h-4 w-4 text-[var(--lime)]" />
                {t.showroom.vaultStripTitle} ({bookings.length})
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {bookings.map((b) => {
                const room = SHOWROOMS.find((s) => s.id === b.showroomId) ?? SHOWROOMS[0];
                return (
                  <div
                    key={b.reservationId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech text-xs font-bold text-[var(--lime)]">
                          {b.reservationId}
                        </span>
                        <span className="font-mono-tech text-[10px] text-[var(--muted)]">
                          {b.buildCode}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs font-semibold text-[var(--ink)]">
                        {EV_MODELS[b.modelId].name} • {b.customerName}
                      </div>
                      <div className="truncate font-mono-tech text-[10px] text-[var(--muted)]">
                        {lang === 'vi' ? room.cityVi : room.cityEn} • {b.date} {b.timeSlot}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveBooking(b)}
                      className="shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--cobalt-bright)] cursor-pointer"
                    >
                      {t.showroom.openPass}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
