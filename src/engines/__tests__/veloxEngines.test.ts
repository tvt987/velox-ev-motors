import { describe, expect, it } from 'vitest';
import {
  AUTONOMOUS_FSD_PRICE_VND,
  DEFAULT_BUILD_CONFIG,
  EV_MODELS,
  PAINT_OPTIONS,
  RIM_OPTIONS,
  VIETQR_ACCOUNT,
} from '../../data/veloxCatalog';
import {
  attemptBookTestDrive,
  buildReservationQrPayload,
  generateBuildMarkdown,
  generateBuildSpecCsv,
  generateTestDriveIcs,
  getShowroomSlots,
  isSlotAvailable,
} from '../bookingEngine';
import {
  computeAirDensity,
  computeAutoLoan,
  computeBatteryThermalFactor,
  computeBuildSpec,
  computeFiveYearTco,
  computeHvacPowerKw,
  computeSpeedRangeCurve,
  formatCurrency,
  generateBuildCode,
  simulateRealWorldRange,
} from '../evPhysics';
import { buildVietQrPayload, computeCrc16Ccitt, generateQrMatrix } from '../vietQr';

describe('Velox Configurator Spec Engine', () => {
  it('computes base model price accurately when all default included options are chosen', () => {
    const spec = computeBuildSpec({
      modelId: 'urbans',
      paintId: 'glacier',
      rimSize: 19,
      interiorId: 'weavetek',
      autonomousFsd: false,
    });
    expect(spec.totalPriceVnd).toBe(EV_MODELS.urbans.basePriceVnd);
    expect(spec.optionsPriceVnd).toBe(0);
    expect(spec.wltpRangeKm).toBe(EV_MODELS.urbans.wltpRangeKm);
    expect(spec.zeroToHundredSec).toBe(EV_MODELS.urbans.zeroToHundredSec);
  });

  it('adds paint, rim, interior, and Autonomous Pilot FSD deltas correctly', () => {
    const spec = computeBuildSpec({
      modelId: 'gt9',
      paintId: 'lime',
      rimSize: 21,
      interiorId: 'chalk',
      autonomousFsd: true,
    });
    const expectedOptions =
      PAINT_OPTIONS.lime.priceDeltaVnd +
      RIM_OPTIONS[21].priceDeltaVnd +
      85_000_000 +
      AUTONOMOUS_FSD_PRICE_VND;
    expect(spec.optionsPriceVnd).toBe(expectedOptions);
    expect(spec.totalPriceVnd).toBe(EV_MODELS.gt9.basePriceVnd + expectedOptions);
    expect(spec.wltpRangeKm).toBeLessThan(EV_MODELS.gt9.wltpRangeKm);
    expect(spec.zeroToHundredSec).toBeLessThan(EV_MODELS.gt9.zeroToHundredSec);
    expect(spec.effectiveCd).toBeGreaterThan(EV_MODELS.gt9.dragCoefficientCd);
  });

  it('produces deterministic build codes unique to each specification', () => {
    const codeA = generateBuildCode(DEFAULT_BUILD_CONFIG);
    const codeB = generateBuildCode({ ...DEFAULT_BUILD_CONFIG });
    const codeC = generateBuildCode({ ...DEFAULT_BUILD_CONFIG, paintId: 'magma' });
    expect(codeA).toBe(codeB);
    expect(codeA).not.toBe(codeC);
    expect(codeA).toMatch(/^VLX-GT9-[A-Z0-9]{4}$/);
  });

  it('formats VND and USD currency strings cleanly in full and compact modes', () => {
    expect(formatCurrency(2_490_000_000, 'VND', true)).toBe('2.49B ₫');
    expect(formatCurrency(45_000_000, 'VND', true)).toBe('45M ₫');
    expect(formatCurrency(25_400_000, 'USD', false)).toBe('$1,000');
    expect(formatCurrency(2_540_000_000, 'USD', true)).toBe('$100.0k');
  });
});

describe('Real-World EV Aerodynamic & Thermal Range Physics Engine', () => {
  it('computes higher air density in cold air than hot air per ideal gas law', () => {
    const rhoCold = computeAirDensity(5);
    const rhoStd = computeAirDensity(20);
    const rhoHot = computeAirDensity(42);
    expect(rhoCold).toBeGreaterThan(rhoStd);
    expect(rhoStd).toBeGreaterThan(rhoHot);
    expect(rhoStd).toBeCloseTo(1.204, 2);
  });

  it('applies optimal 1.0 battery thermal factor at 18–28°C and derates at cold/hot extremes', () => {
    expect(computeBatteryThermalFactor(24)).toBe(1.0);
    expect(computeBatteryThermalFactor(5)).toBeLessThan(0.92);
    expect(computeBatteryThermalFactor(42)).toBeLessThan(0.96);
    expect(computeBatteryThermalFactor(5)).toBeGreaterThan(0.75);
  });

  it('scales HVAC power monotonically across Off -> Eco -> Standard -> Max at 38°C', () => {
    const pOff = computeHvacPowerKw(38, 'off');
    const pEco = computeHvacPowerKw(38, 'eco');
    const pStd = computeHvacPowerKw(38, 'standard');
    const pMax = computeHvacPowerKw(38, 'max');
    expect(pOff).toBe(0);
    expect(pEco).toBeGreaterThan(pOff);
    expect(pStd).toBeGreaterThan(pEco);
    expect(pMax).toBeGreaterThan(pStd);
  });

  it('shows nonlinear v^3 aerodynamic drag growth reducing range sharply at 130 km/h vs 80 km/h', () => {
    const slow = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 80,
      ambientTempC: 25,
      hvacMode: 'eco',
    });
    const fast = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 130,
      ambientTempC: 25,
      hvacMode: 'eco',
    });
    expect(fast.aeroPowerKw).toBeGreaterThan(slow.aeroPowerKw * 3.5);
    expect(fast.realWorldRangeKm).toBeLessThan(slow.realWorldRangeKm * 0.72);
    expect(fast.consumptionWhPerKm).toBeGreaterThan(slow.consumptionWhPerKm);
    expect(fast.aeroSharePct).toBeGreaterThan(slow.aeroSharePct);
  });

  it('penalizes real-world range when moving from 19" Aero Blade to 21" Carbon Track wheels', () => {
    const env = { speedKmh: 110, ambientTempC: 28, hvacMode: 'standard' as const };
    const r19 = simulateRealWorldRange({ ...DEFAULT_BUILD_CONFIG, rimSize: 19 }, env);
    const r21 = simulateRealWorldRange({ ...DEFAULT_BUILD_CONFIG, rimSize: 21 }, env);
    expect(r21.realWorldRangeKm).toBeLessThan(r19.realWorldRangeKm);
    expect(r21.rollingPowerKw).toBeGreaterThan(r19.rollingPowerKw);
    expect(r21.aeroPowerKw).toBeGreaterThan(r19.aeroPowerKw);
  });

  it('penalizes range in 5°C cold weather compared to 24°C optimal weather', () => {
    const optimal = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 100,
      ambientTempC: 24,
      hvacMode: 'standard',
    });
    const cold = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 100,
      ambientTempC: 5,
      hvacMode: 'standard',
    });
    expect(cold.realWorldRangeKm).toBeLessThan(optimal.realWorldRangeKm);
    expect(cold.usableBatteryKwh).toBeLessThan(optimal.usableBatteryKwh);
  });

  it('ensures aerodynamic + rolling + HVAC energy shares sum cleanly to 100%', () => {
    const sim = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 110,
      ambientTempC: 36,
      hvacMode: 'max',
    });
    expect(sim.aeroSharePct + sim.rollingSharePct + sim.hvacSharePct).toBe(100);
  });

  it('evaluates Vietnam expressway corridors accurately against simulated range', () => {
    const sim = simulateRealWorldRange(
      { ...DEFAULT_BUILD_CONFIG, modelId: 'gt9', rimSize: 19 },
      { speedKmh: 90, ambientTempC: 24, hvacMode: 'eco' },
    );
    expect(sim.routes).toHaveLength(3);
    const hcmcDalat = sim.routes.find((r) => r.id === 'hcmc-dalat');
    expect(hcmcDalat?.reachableSingleCharge).toBe(true);
    expect(hcmcDalat?.stopsRequired).toBe(0);
  });

  it('generates a strictly decreasing speed-range telemetry curve from 60 to 130 km/h', () => {
    const curve = computeSpeedRangeCurve(DEFAULT_BUILD_CONFIG, 26, 'standard');
    expect(curve).toHaveLength(8);
    expect(curve[0].speedKmh).toBe(60);
    expect(curve[curve.length - 1].speedKmh).toBe(130);
    for (let i = 1; i < curve.length; i += 1) {
      expect(curve[i].rangeKm).toBeLessThan(curve[i - 1].rangeKm);
    }
  });
});

describe('5-Year TCO vs Petrol SUV & Auto-Loan PMT Engine', () => {
  it('captures massive Vietnam 0% BEV registration fee advantage vs 10% Petrol tax', () => {
    const tcoWithExemption = computeFiveYearTco(2_490_000_000, {
      annualKm: 20_000,
      electricityVndPerKwh: 3_200,
      petrolVndPerLiter: 23_500,
      petrolLPer100Km: 11.4,
      comparablePetrolPriceVnd: 2_650_000_000,
      evEnergyKwhPer100Km: 18.5,
      applyVnEvTaxExemption: true,
      registrationTaxRatePct: 10,
    });
    const tcoNoExemption = computeFiveYearTco(2_490_000_000, {
      annualKm: 20_000,
      electricityVndPerKwh: 3_200,
      petrolVndPerLiter: 23_500,
      petrolLPer100Km: 11.4,
      comparablePetrolPriceVnd: 2_650_000_000,
      evEnergyKwhPer100Km: 18.5,
      applyVnEvTaxExemption: false,
      registrationTaxRatePct: 10,
    });

    expect(tcoWithExemption.evUpfrontRegFeeVnd).toBe(0);
    expect(tcoWithExemption.petrolUpfrontRegFeeVnd).toBe(265_000_000);
    expect(tcoWithExemption.registrationFeeSavedVnd).toBe(265_000_000);
    expect(tcoWithExemption.netSavings5YrVnd).toBeGreaterThan(tcoNoExemption.netSavings5YrVnd);
    expect(tcoWithExemption.fuelSaved5YrVnd).toBeGreaterThan(150_000_000);
    expect(tcoWithExemption.co2AvoidedTonnes).toBeGreaterThan(10);
    expect(tcoWithExemption.yearlySeries).toHaveLength(5);
  });

  it('produces monotonically rising cumulative cost series over 5 years', () => {
    const tco = computeFiveYearTco(1_890_000_000, {
      annualKm: 25_000,
      electricityVndPerKwh: 3_400,
      petrolVndPerLiter: 24_000,
      petrolLPer100Km: 10.6,
      comparablePetrolPriceVnd: 2_050_000_000,
      evEnergyKwhPer100Km: 19.2,
      applyVnEvTaxExemption: true,
      registrationTaxRatePct: 12,
    });
    for (let i = 1; i < tco.yearlySeries.length; i += 1) {
      expect(tco.yearlySeries[i].evCumulativeVnd).toBeGreaterThan(
        tco.yearlySeries[i - 1].evCumulativeVnd,
      );
      expect(tco.yearlySeries[i].petrolCumulativeVnd).toBeGreaterThan(
        tco.yearlySeries[i - 1].petrolCumulativeVnd,
      );
    }
  });

  it('calculates exact PMT auto-loan installment matching financial amortization math', () => {
    // 1,000,000,000 VND vehicle, 20% down => 800,000,000 principal, 60 months @ 8.4% APR (0.7%/mo)
    const loan = computeAutoLoan({
      vehiclePriceVnd: 1_000_000_000,
      downPaymentPct: 20,
      termMonths: 60,
      annualInterestRatePct: 8.4,
    });
    expect(loan.downPaymentVnd).toBe(200_000_000);
    expect(loan.principalVnd).toBe(800_000_000);
    // Exact PMT for 800M @ 0.7%/mo over 60 mos = 16,374,686 VND
    expect(loan.monthlyPaymentVnd).toBeCloseTo(16_374_686, -3);
    expect(loan.totalInterestVnd).toBeGreaterThan(180_000_000);
    expect(loan.totalPayableVnd).toBe(loan.downPaymentVnd + loan.monthlyPaymentVnd * 60);
  });

  it('handles 0% promotional APR loans without NaN or division by zero', () => {
    const loan = computeAutoLoan({
      vehiclePriceVnd: 1_200_000_000,
      downPaymentPct: 50,
      termMonths: 60,
      annualInterestRatePct: 0,
    });
    expect(loan.principalVnd).toBe(600_000_000);
    expect(loan.monthlyPaymentVnd).toBe(10_000_000);
    expect(loan.totalInterestVnd).toBe(0);
  });
});

describe('Showroom Booking Anti-Double-Booking & Export Engine', () => {
  it('guarantees at least 4 open test-drive slots per showroom date initially', () => {
    const slots = getShowroomSlots('hcmc', '2026-12-10', []);
    const openSlots = slots.filter((s) => s.available);
    expect(slots).toHaveLength(6);
    expect(openSlots.length).toBeGreaterThanOrEqual(4);
  });

  it('locks a booked slot and prevents double-booking the identical showroom/date/time', () => {
    const slots = getShowroomSlots('hcmc', '2026-12-12', []);
    const openSlot = slots.find((s) => s.available)!;

    const firstAttempt = attemptBookTestDrive(
      {
        showroomId: 'hcmc',
        date: '2026-12-12',
        timeSlot: openSlot.timeSlot,
        customerName: 'Nguyen Minh Khoa',
        customerEmail: 'khoa.nguyen@velox-client.vn',
        customerPhone: '0901234567',
        buildCode: 'VLX-GT9-AB12',
        modelId: 'gt9',
        depositRequested: true,
      },
      [],
    );

    expect(firstAttempt.ok).toBe(true);
    expect(firstAttempt.booking?.reservationId).toMatch(/^VLX-HC-\d{4}$/);

    const existing = [firstAttempt.booking!];
    expect(isSlotAvailable('hcmc', '2026-12-12', openSlot.timeSlot, existing)).toBe(false);

    const secondAttempt = attemptBookTestDrive(
      {
        showroomId: 'hcmc',
        date: '2026-12-12',
        timeSlot: openSlot.timeSlot,
        customerName: 'Tran Gia Huy',
        customerEmail: 'huy.tran@velox-client.vn',
        customerPhone: '0909876543',
        buildCode: 'VLX-GT9-ZZ99',
        modelId: 'gt9',
        depositRequested: false,
      },
      existing,
    );

    expect(secondAttempt.ok).toBe(false);
    expect(secondAttempt.errorCode).toBe('SLOT_LOCKED');
  });

  it('rejects bookings with invalid contact fields', () => {
    const slots = getShowroomSlots('hanoi', '2026-12-15', []);
    const openSlot = slots.find((s) => s.available)!;
    const result = attemptBookTestDrive(
      {
        showroomId: 'hanoi',
        date: '2026-12-15',
        timeSlot: openSlot.timeSlot,
        customerName: 'A',
        customerEmail: 'invalid-email',
        customerPhone: '123',
        buildCode: 'VLX-GT9-AB12',
        modelId: 'gt9',
        depositRequested: false,
      },
      [],
    );
    expect(result.ok).toBe(false);
    expect(result.errorCode).toBe('INVALID_FIELDS');
  });

  it('generates valid RFC-5545 .ics calendar file and QR reservation payload', () => {
    const booking = {
      reservationId: 'VLX-HN-4821',
      showroomId: 'hanoi' as const,
      date: '2026-12-20',
      timeSlot: '10:30',
      customerName: 'Le Hoang Nam',
      customerEmail: 'nam.le@example.com',
      customerPhone: '0931467024',
      buildCode: 'VLX-GT9-9X4A',
      modelId: 'gt9' as const,
      createdAtIso: '2026-11-26T10:00:00.000Z',
      depositRequested: true,
    };

    const ics = generateTestDriveIcs(booking, 'Velox GT-9');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261220T103000');
    expect(ics).toContain('DTEND:20261220T113000');
    expect(ics).toContain('VLX-HN-4821');

    const qrPayload = buildReservationQrPayload(booking);
    expect(qrPayload).toContain('VELOX-EV-PASS:v1');
    expect(qrPayload).toContain('ID:VLX-HN-4821');
    expect(qrPayload).toContain('BUILD:VLX-GT9-9X4A');
  });

  it('exports UTF-8 BOM CSV and Markdown technical spec dossiers', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const physics = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 100,
      ambientTempC: 28,
      hvacMode: 'standard',
    });
    const tco = computeFiveYearTco(spec.totalPriceVnd, {
      annualKm: 20_000,
      electricityVndPerKwh: 3_200,
      petrolVndPerLiter: 23_500,
      petrolLPer100Km: spec.model.comparablePetrolLPer100Km,
      comparablePetrolPriceVnd: spec.model.comparablePetrolPriceVnd,
      evEnergyKwhPer100Km: physics.consumptionKwhPer100Km,
      applyVnEvTaxExemption: true,
      registrationTaxRatePct: 10,
    });

    const csv = generateBuildSpecCsv(spec, physics, tco);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(spec.buildCode);
    expect(csv).toContain(spec.model.name);

    const md = generateBuildMarkdown(spec, physics, tco);
    expect(md.startsWith('\uFEFF')).toBe(true);
    expect(md).toContain('# VELOX EV MOTORS');
    expect(md).toContain(spec.buildCode);
  });
});

describe('EMVCo VietQR Techcombank & Local Vector QR Matrix Engine', () => {
  it('computes standard CRC-16/CCITT-FALSE checksum matching EMVCo test vector', () => {
    // Standard CRC-16/CCITT-FALSE check value for "123456789" is 0x29B1
    expect(computeCrc16Ccitt('123456789')).toBe('29B1');
  });

  it('builds a valid NAPAS247 Techcombank VietQR payload with exact BIN, account, amount & CRC', () => {
    const payload = buildVietQrPayload(20_000_000, 'VELOX VLX-GT9-8812');
    expect(payload).toContain('A000000727');
    expect(payload).toContain(VIETQR_ACCOUNT.bankBin);
    expect(payload).toContain(VIETQR_ACCOUNT.accountNumber);
    expect(payload).toContain('5303704'); // VND
    expect(payload).toContain('540820000000'); // 20,000,000 VND
    expect(payload).toContain('5802VN');

    const bodyWithoutCrc = payload.slice(0, -4);
    const embeddedCrc = payload.slice(-4);
    expect(embeddedCrc).toBe(computeCrc16Ccitt(bodyWithoutCrc));
  });

  it('synchronously renders a square boolean QR matrix for both VietQR and Reservation Pass', () => {
    const payload = buildVietQrPayload(20_000_000, 'VELOX DEPOSIT');
    const matrix = generateQrMatrix(payload);
    expect(matrix.size).toBeGreaterThanOrEqual(29);
    expect(matrix.modules).toHaveLength(matrix.size * matrix.size);
    expect(matrix.modules.some(Boolean)).toBe(true);
  });
});
