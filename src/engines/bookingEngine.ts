import { SHOWROOMS, TEST_DRIVE_TIME_SLOTS } from '../data/veloxCatalog';
import type {
  BookingRecord,
  ComputedBuildSpec,
  RangePhysicsResult,
  ShowroomId,
  TcoResult,
} from '../types/velox';

export interface SlotStatus {
  timeSlot: string;
  available: boolean;
  reason: 'open' | 'showroom-held' | 'user-booked';
}

export function makeSlotKey(showroomId: ShowroomId, date: string, timeSlot: string): string {
  return `${showroomId}|${date}|${timeSlot}`;
}

/**
 * Deterministic baseline occupancy so showroom calendars feel authentic
 * while guaranteeing at least 4 open test-drive slots per day.
 */
export function getBaselineReservedSlots(showroomId: ShowroomId, date: string): Set<string> {
  const seedStr = `${showroomId}:${date}`;
  let hash = 5381;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = ((hash << 5) + hash + seedStr.charCodeAt(i)) >>> 0;
  }

  const reserved = new Set<string>();
  const firstIdx = hash % TEST_DRIVE_TIME_SLOTS.length;
  const secondIdx = (firstIdx + 2 + (hash % 2)) % TEST_DRIVE_TIME_SLOTS.length;
  reserved.add(TEST_DRIVE_TIME_SLOTS[firstIdx]);
  reserved.add(TEST_DRIVE_TIME_SLOTS[secondIdx]);
  return reserved;
}

export function getShowroomSlots(
  showroomId: ShowroomId,
  date: string,
  userBookings: BookingRecord[],
): SlotStatus[] {
  const baseline = getBaselineReservedSlots(showroomId, date);
  const bookedKeys = new Set(
    userBookings.map((b) => makeSlotKey(b.showroomId, b.date, b.timeSlot)),
  );

  return TEST_DRIVE_TIME_SLOTS.map((timeSlot) => {
    const key = makeSlotKey(showroomId, date, timeSlot);
    if (bookedKeys.has(key)) {
      return { timeSlot, available: false, reason: 'user-booked' };
    }
    if (baseline.has(timeSlot)) {
      return { timeSlot, available: false, reason: 'showroom-held' };
    }
    return { timeSlot, available: true, reason: 'open' };
  });
}

export function isSlotAvailable(
  showroomId: ShowroomId,
  date: string,
  timeSlot: string,
  userBookings: BookingRecord[],
): boolean {
  const slots = getShowroomSlots(showroomId, date, userBookings);
  const target = slots.find((s) => s.timeSlot === timeSlot);
  return target ? target.available : false;
}

export interface CreateBookingPayload {
  showroomId: ShowroomId;
  date: string;
  timeSlot: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  buildCode: string;
  modelId: BookingRecord['modelId'];
  depositRequested: boolean;
}

export interface BookingAttemptResult {
  ok: boolean;
  errorCode?: 'SLOT_LOCKED' | 'INVALID_FIELDS';
  booking?: BookingRecord;
}

export function attemptBookTestDrive(
  payload: CreateBookingPayload,
  existingBookings: BookingRecord[],
): BookingAttemptResult {
  const name = payload.customerName.trim();
  const email = payload.customerEmail.trim();
  const phone = payload.customerPhone.trim();

  if (name.length < 2 || !email.includes('@') || phone.length < 8 || !payload.date) {
    return { ok: false, errorCode: 'INVALID_FIELDS' };
  }

  if (!isSlotAvailable(payload.showroomId, payload.date, payload.timeSlot, existingBookings)) {
    return { ok: false, errorCode: 'SLOT_LOCKED' };
  }

  const rawId = `${payload.showroomId}|${payload.date}|${payload.timeSlot}|${email}|${payload.buildCode}`;
  let hash = 2166136261;
  for (let i = 0; i < rawId.length; i += 1) {
    hash ^= rawId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = String((hash >>> 0) % 9000 + 1000);
  const reservationId = `VLX-${payload.showroomId.toUpperCase().slice(0, 2)}-${code}`;

  const booking: BookingRecord = {
    reservationId,
    showroomId: payload.showroomId,
    date: payload.date,
    timeSlot: payload.timeSlot,
    customerName: name,
    customerEmail: email,
    customerPhone: phone,
    buildCode: payload.buildCode,
    modelId: payload.modelId,
    createdAtIso: new Date().toISOString(),
    depositRequested: payload.depositRequested,
  };

  return { ok: true, booking };
}

export function buildReservationQrPayload(booking: BookingRecord): string {
  const showroom = SHOWROOMS.find((s) => s.id === booking.showroomId) ?? SHOWROOMS[0];
  return [
    'VELOX-EV-PASS:v1',
    `ID:${booking.reservationId}`,
    `BUILD:${booking.buildCode}`,
    `MODEL:${booking.modelId.toUpperCase()}`,
    `SHOWROOM:${showroom.cityEn}`,
    `SLOT:${booking.date} ${booking.timeSlot}`,
    `DRIVER:${booking.customerName}`,
  ].join('|');
}

export function generateTestDriveIcs(booking: BookingRecord, modelName: string): string {
  const showroom = SHOWROOMS.find((s) => s.id === booking.showroomId) ?? SHOWROOMS[0];
  const dateCompact = booking.date.replace(/-/g, '');
  const [hourStr, minStr] = booking.timeSlot.split(':');
  const startHour = Number(hourStr);
  const endHour = String(startHour + 1).padStart(2, '0');
  const startDt = `${dateCompact}T${hourStr}${minStr}00`;
  const endDt = `${dateCompact}T${endHour}${minStr}00`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Velox EV Motors//Test Drive Pass//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.reservationId}@velox-ev-motors.local`,
    `DTSTART:${startDt}`,
    `DTEND:${endDt}`,
    `SUMMARY:Velox Test Drive — ${modelName} (${booking.buildCode})`,
    `LOCATION:${showroom.nameEn}, ${showroom.addressEn}`,
    `DESCRIPTION:Reservation ID: ${booking.reservationId}\\nBuild Code: ${booking.buildCode}\\nDriver: ${booking.customerName}\\nPlease bring a valid B1/B2 driver license.`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function generateBuildSpecCsv(
  spec: ComputedBuildSpec,
  physics: RangePhysicsResult,
  tco: TcoResult,
): string {
  const rows: Array<[string, string]> = [
    ['Build Code', spec.buildCode],
    ['Model', spec.model.name],
    ['Exterior Paint', spec.paint.nameEn],
    ['Aero Package', spec.aeroPackage.nameEn],
    ['Forged Wheels', `${spec.rim.nameEn} (${spec.wheelStyle.nameEn})`],
    ['Brake Calipers', spec.caliper.nameEn],
    ['Interior Trim', spec.interior.nameEn],
    ['Velox Pilot L3+ FSD', spec.autonomousFsd ? 'Included' : 'Not Selected'],
    ['Total Price (VND)', String(spec.totalPriceVnd)],
    ['Total Price (USD)', String(spec.totalPriceUsd)],
    ['0-100 km/h (sec)', String(spec.zeroToHundredSec)],
    ['WLTP Range (km)', String(spec.wltpRangeKm)],
    ['Simulated Real-World Range (km)', String(physics.realWorldRangeKm)],
    ['Energy Consumption (Wh/km)', String(physics.consumptionWhPerKm)],
    ['Effective Drag Cd', String(spec.effectiveCd)],
    ['Curb Weight (kg)', String(spec.effectiveWeightKg)],
    ['5-Year Net Savings vs Petrol (VND)', String(tco.netSavings5YrVnd)],
    ['5-Year CO2 Avoided (Tonnes)', String(tco.co2AvoidedTonnes)],
  ];

  const csvBody = [
    'Specification,Value',
    ...rows.map(([k, v]) => `"${k.replace(/"/g, '""')}","${v.replace(/"/g, '""')}"`),
  ].join('\r\n');

  // Prepend UTF-8 BOM for flawless Vietnamese Excel / spreadsheet display
  return `\uFEFF${csvBody}`;
}

export function generateBuildMarkdown(
  spec: ComputedBuildSpec,
  physics: RangePhysicsResult,
  tco: TcoResult,
): string {
  return `\uFEFF# VELOX EV MOTORS — Technical Build Dossier (${spec.buildCode})

## Vehicle Configuration
- **Model**: ${spec.model.name} (${spec.model.segmentEn})
- **Drivetrain**: ${spec.model.drivetrainEn} (${spec.model.powerKw} kW / ${spec.model.horsepower} hp / ${spec.model.torqueNm} Nm)
- **Exterior Paint**: ${spec.paint.nameEn}
- **Aero Package**: ${spec.aeroPackage.nameEn}
- **Wheels**: ${spec.rim.nameEn} • ${spec.wheelStyle.nameEn}
- **Brake Calipers**: ${spec.caliper.nameEn}
- **Interior**: ${spec.interior.nameEn}
- **Autonomous Pilot L3+ FSD**: ${spec.autonomousFsd ? 'Enabled (Roof Solid-State LiDAR + Dual Orin-X)' : 'Standard ADAS'}
- **Total Configured Price**: ${spec.totalPriceVnd.toLocaleString('vi-VN')} VND ($${spec.totalPriceUsd.toLocaleString('en-US')} USD)

## Performance & Real-World Telemetry
- **0–100 km/h**: ${spec.zeroToHundredSec} s
- **WLTP Rated Range**: ${spec.wltpRangeKm} km
- **Simulated Real-World Range**: ${physics.realWorldRangeKm} km (${physics.consumptionWhPerKm} Wh/km)
- **Aerodynamic Drag Coefficient**: Cd ${spec.effectiveCd}
- **Peak 800V DC Fast Charging**: ${spec.model.peakChargeKw} kW (10–80% in ${spec.model.charge10to80Min} min)

## 5-Year Ownership Advantage vs Comparable Petrol SUV
- **5-Year Net Savings**: ${tco.netSavings5YrVnd.toLocaleString('vi-VN')} VND
- **VN Registration Fee Advantage**: ${tco.registrationFeeSavedVnd.toLocaleString('vi-VN')} VND
- **CO2 Tailpipe Avoided**: ${tco.co2AvoidedTonnes} tonnes
`;
}

export function getDefaultBookingDate(): string {
  const now = new Date();
  now.setDate(now.getDate() + 2);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
