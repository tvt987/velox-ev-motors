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
import {
  computeClimbEnergyKwh,
  computeSuperchargeMinutes,
  planVietnamEvRoute,
  VIETNAM_SUPERCHARGER_ROUTES,
} from '../routePlannerEngine';
import {
  DEFAULT_TRADE_IN_INPUT,
  evaluateTradeIn,
  TRADE_IN_VEHICLES,
  TRADE_IN_YEARS,
  VELOX_TRADE_IN_LOYALTY_BONUS_VND,
} from '../tradeInEngine';
import {
  buildLiveVietQrImageUrl,
  buildVietQrPayload,
  computeCrc16Ccitt,
  generateQrMatrix,
} from '../vietQr';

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

  it('equips flagship Velox GT-9 with 118 kWh Solid-State 800V architecture', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    expect(spec.model.batteryGrossKwh).toBe(118);
    expect(spec.model.voltageArchitecture).toBe(800);
    expect(spec.model.peakChargeKw).toBe(350);
    expect(spec.model.batteryChemistryEn).toContain('118 kWh Solid-State');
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

  it('reduces real-world range when encountering a 25 km/h headwind', () => {
    const calm = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 100,
      ambientTempC: 26,
      hvacMode: 'standard',
      headwindKmh: 0,
    });
    const windy = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 100,
      ambientTempC: 26,
      hvacMode: 'standard',
      headwindKmh: 25,
    });
    expect(windy.aeroPowerKw).toBeGreaterThan(calm.aeroPowerKw * 1.4);
    expect(windy.realWorldRangeKm).toBeLessThan(calm.realWorldRangeKm);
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

describe('Vietnam Inter-City EV Supercharger Route & Elevation Planner', () => {
  it('defines all 6 exact real Vietnam inter-city routes with supercharger hubs & elevation data', () => {
    expect(VIETNAM_SUPERCHARGER_ROUTES).toHaveLength(6);
    const ids = VIETNAM_SUPERCHARGER_ROUTES.map((r) => r.id);
    expect(ids).toEqual([
      'hcm-phanthiet',
      'hcm-dalat',
      'hcm-nhatrang',
      'hn-halong',
      'hn-sapa',
      'dn-quynhon',
    ]);
    VIETNAM_SUPERCHARGER_ROUTES.forEach((route) => {
      expect(route.distanceKm).toBeGreaterThan(100);
      expect(route.superchargers.length).toBeGreaterThanOrEqual(1);
      expect(route.elevationProfile.length).toBeGreaterThanOrEqual(6);
      expect(route.waypoints.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('computes exact gravitational potential climb energy E = m*g*h / (3.6e6 * eta)', () => {
    // 2,300 kg climbing 1,520 m @ 91% drivetrain efficiency
    const expected = (2300 * 9.80665 * 1520) / (3_600_000 * 0.91);
    expect(computeClimbEnergyKwh(2300, 1520, 0.91)).toBeCloseTo(expected, 2);
    expect(computeClimbEnergyKwh(2300, 0)).toBe(0);
  });

  it('shows higher Wh/km on mountain climbs (HCMC->Da Lat, Hanoi->Sa Pa) than flat coastal expressways', () => {
    const flatHaLong = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hn-halong',
      speedKmh: 100,
      hvacMode: 'standard',
      passengers: 2,
      departureSocPct: 90,
    });
    const climbDaLat = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hcm-dalat',
      speedKmh: 100,
      hvacMode: 'standard',
      passengers: 2,
      departureSocPct: 90,
    });
    const climbSaPa = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hn-sapa',
      speedKmh: 100,
      hvacMode: 'standard',
      passengers: 2,
      departureSocPct: 90,
    });

    expect(climbDaLat.climbEnergyKwh).toBeGreaterThan(10);
    expect(climbSaPa.climbEnergyKwh).toBeGreaterThan(climbDaLat.climbEnergyKwh);
    expect(climbDaLat.avgWhPerKm).toBeGreaterThan(flatHaLong.avgWhPerKm);
    expect(climbSaPa.avgWhPerKm).toBeGreaterThan(flatHaLong.avgWhPerKm);
  });

  it('increases total mass, climb energy, and trip kWh when adding passengers and luggage', () => {
    const solo = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hcm-dalat',
      speedKmh: 100,
      hvacMode: 'standard',
      passengers: 1,
      departureSocPct: 90,
    });
    const fullCar = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hcm-dalat',
      speedKmh: 100,
      hvacMode: 'standard',
      passengers: 5,
      departureSocPct: 90,
    });

    expect(fullCar.totalMassKg).toBeGreaterThan(solo.totalMassKg + 300);
    expect(fullCar.climbEnergyKwh).toBeGreaterThan(solo.climbEnergyKwh);
    expect(fullCar.totalTripEnergyKwh).toBeGreaterThan(solo.totalTripEnergyKwh);
  });

  it('completes Hanoi -> Ha Long and HCMC -> Phan Thiet non-stop with high arrival SOC', () => {
    const haLong = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hn-halong',
      speedKmh: 100,
      hvacMode: 'standard',
      passengers: 2,
      departureSocPct: 90,
    });
    const phanThiet = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'hcm-phanthiet',
      speedKmh: 105,
      hvacMode: 'standard',
      passengers: 2,
      departureSocPct: 90,
    });

    expect(haLong.reachableNonStop).toBe(true);
    expect(haLong.stopsRequired).toBe(0);
    expect(haLong.finalArrivalSocPct).toBeGreaterThan(50);

    expect(phanThiet.reachableNonStop).toBe(true);
    expect(phanThiet.stopsRequired).toBe(0);
    expect(phanThiet.finalArrivalSocPct).toBeGreaterThan(40);
  });

  it('automatically schedules 350 kW Supercharger stop(s) on demanding long/steep trips', () => {
    const urbanNhaTrang = planVietnamEvRoute(
      { ...DEFAULT_BUILD_CONFIG, modelId: 'urbans', rimSize: 21 },
      {
        routeId: 'hcm-nhatrang',
        speedKmh: 120,
        hvacMode: 'max',
        passengers: 4,
        departureSocPct: 80,
      },
    );

    expect(urbanNhaTrang.singleChargeArrivalSocPct).toBeLessThan(15);
    expect(urbanNhaTrang.reachableNonStop).toBe(false);
    expect(urbanNhaTrang.stopsRequired).toBeGreaterThanOrEqual(1);
    expect(urbanNhaTrang.stops[0].chargeMinutes).toBeGreaterThan(0);
    expect(urbanNhaTrang.stops[0].departSocPct).toBeGreaterThan(urbanNhaTrang.stops[0].arrivalSocPct);
    expect(urbanNhaTrang.finalArrivalSocPct).toBeGreaterThanOrEqual(15);
  });

  it('schedules highland Supercharger stop on Hanoi -> Sa Pa when starting at 65% SOC', () => {
    const sapaLowStart = planVietnamEvRoute(
      { ...DEFAULT_BUILD_CONFIG, modelId: 'crossx', rimSize: 20 },
      {
        routeId: 'hn-sapa',
        speedKmh: 110,
        hvacMode: 'standard',
        passengers: 4,
        departureSocPct: 65,
      },
    );
    expect(sapaLowStart.stopsRequired).toBeGreaterThanOrEqual(1);
    expect(sapaLowStart.totalChargeMinutes).toBeGreaterThan(0);
    expect(sapaLowStart.totalTripMinutes).toBe(
      sapaLowStart.estimatedDriveMinutes + sapaLowStart.totalChargeMinutes,
    );
  });

  it('models 10->80% 800V fast charging accurately and applies nonlinear taper above 80% SOC', () => {
    const full10to80 = computeSuperchargeMinutes(10, 80, 350, 350, 17);
    const partial30to65 = computeSuperchargeMinutes(30, 65, 350, 350, 17);
    const fast10PctSlice = computeSuperchargeMinutes(60, 70, 350, 350, 17);
    const taper10PctSlice = computeSuperchargeMinutes(80, 90, 350, 350, 17);

    expect(full10to80).toBe(17);
    expect(partial30to65).toBeLessThan(full10to80);
    expect(taper10PctSlice).toBeGreaterThanOrEqual(fast10PctSlice);
    expect(computeSuperchargeMinutes(80, 80, 350, 350, 17)).toBe(0);
  });

  it('computes positive VND petrol savings and CO2 avoided across all 6 Vietnam routes', () => {
    VIETNAM_SUPERCHARGER_ROUTES.forEach((route) => {
      const plan = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
        routeId: route.id,
        speedKmh: 100,
        hvacMode: 'standard',
        passengers: 2,
        departureSocPct: 90,
      });
      expect(plan.evChargingCostVnd).toBeGreaterThan(0);
      expect(plan.petrolCostVnd).toBeGreaterThan(plan.evChargingCostVnd);
      expect(plan.petrolSavingsVnd).toBe(plan.petrolCostVnd - plan.evChargingCostVnd);
      expect(plan.co2SavedKg).toBeGreaterThan(10);
    });
  });

  it('scales trip consumption sharply between 75 km/h Eco and 130 km/h Max AC', () => {
    const eco = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'dn-quynhon',
      speedKmh: 75,
      hvacMode: 'eco',
      passengers: 2,
      departureSocPct: 90,
    });
    const sprint = planVietnamEvRoute(DEFAULT_BUILD_CONFIG, {
      routeId: 'dn-quynhon',
      speedKmh: 130,
      hvacMode: 'max',
      passengers: 2,
      departureSocPct: 90,
    });
    expect(sprint.totalTripEnergyKwh).toBeGreaterThan(eco.totalTripEnergyKwh * 1.4);
    expect(sprint.singleChargeArrivalSocPct).toBeLessThan(eco.singleChargeArrivalSocPct);
  });

  it('bounds station charging peak power to min(stationPowerKw, vehiclePeakKw)', () => {
    const urbanPlan = planVietnamEvRoute(
      { ...DEFAULT_BUILD_CONFIG, modelId: 'urbans' },
      {
        routeId: 'hcm-nhatrang',
        speedKmh: 120,
        hvacMode: 'max',
        passengers: 4,
        departureSocPct: 70,
      },
    );
    expect(urbanPlan.stopsRequired).toBeGreaterThanOrEqual(1);
    expect(urbanPlan.stops[0].peakUsedKw).toBe(EV_MODELS.urbans.peakChargeKw);
  });
});

describe('Interactive Trade-In Valuation Engine', () => {
  it('provides all 6 exact trade-in vehicles and model years 2019-2025', () => {
    expect(TRADE_IN_VEHICLES).toHaveLength(6);
    expect(TRADE_IN_VEHICLES.map((v) => v.name)).toEqual([
      'Mercedes C300 AMG',
      'BMW 320i M-Sport',
      'VinFast VF8 Plus',
      'Toyota Camry 2.5Q',
      'Mazda CX-5 Signature',
      'Honda CR-V Hybrid',
    ]);
    expect(TRADE_IN_YEARS[0]).toBe(2025);
    expect(TRADE_IN_YEARS[TRADE_IN_YEARS.length - 1]).toBe(2019);
  });

  it('depreciates valuation monotonically from 2025 down to 2019', () => {
    let prevVal = Infinity;
    TRADE_IN_YEARS.forEach((yr) => {
      const res = evaluateTradeIn(
        {
          enabled: true,
          vehicleId: 'merc-c300',
          modelYear: yr,
          odometerKm: 30_000,
          condition: 'good',
        },
        2_700_000_000,
      );
      expect(res.estimatedTradeInValueVnd).toBeLessThan(prevVal);
      prevVal = res.estimatedTradeInValueVnd;
    });
  });

  it('penalizes high odometer mileage compared to low mileage for identical year & vehicle', () => {
    const lowKm = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'bmw-320i',
        modelYear: 2022,
        odometerKm: 15_000,
        condition: 'good',
      },
      2_700_000_000,
    );
    const highKm = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'bmw-320i',
        modelYear: 2022,
        odometerKm: 135_000,
        condition: 'good',
      },
      2_700_000_000,
    );
    expect(lowKm.mileageAdjustmentVnd).toBeGreaterThan(0);
    expect(highKm.mileageAdjustmentVnd).toBeLessThan(0);
    expect(lowKm.estimatedTradeInValueVnd).toBeGreaterThan(highKm.estimatedTradeInValueVnd);
  });

  it('orders valuation strictly by condition tier: Excellent > Good > Fair', () => {
    const base = {
      enabled: true,
      vehicleId: 'vf8-plus' as const,
      modelYear: 2023,
      odometerKm: 28_000,
    };
    const excellent = evaluateTradeIn({ ...base, condition: 'excellent' }, 2_500_000_000);
    const good = evaluateTradeIn({ ...base, condition: 'good' }, 2_500_000_000);
    const fair = evaluateTradeIn({ ...base, condition: 'fair' }, 2_500_000_000);

    expect(excellent.estimatedTradeInValueVnd).toBeGreaterThan(good.estimatedTradeInValueVnd);
    expect(good.estimatedTradeInValueVnd).toBeGreaterThan(fair.estimatedTradeInValueVnd);
  });

  it('reflects higher Vietnam resale retention percentage for Toyota Camry 2.5Q vs BMW 320i', () => {
    const camry = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'camry-25q',
        modelYear: 2021,
        odometerKm: 55_000,
        condition: 'good',
      },
      2_500_000_000,
    );
    const bmw = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'bmw-320i',
        modelYear: 2021,
        odometerKm: 55_000,
        condition: 'good',
      },
      2_500_000_000,
    );
    expect(camry.retentionPct).toBeGreaterThan(bmw.retentionPct);
  });

  it('includes transparent Velox Upgrade Loyalty Bonus and obeys floor/ceiling guardrails', () => {
    const res = evaluateTradeIn(DEFAULT_TRADE_IN_INPUT, 2_700_000_000);
    expect(res.veloxUpgradeBonusVnd).toBe(VELOX_TRADE_IN_LOYALTY_BONUS_VND);

    const extremeLow = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'cx5-sig',
        modelYear: 2019,
        odometerKm: 240_000,
        condition: 'fair',
      },
      2_500_000_000,
    );
    expect(extremeLow.estimatedTradeInValueVnd).toBeGreaterThanOrEqual(240_000_000);

    const extremeHigh = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'crv-hybrid',
        modelYear: 2025,
        odometerKm: 2_000,
        condition: 'excellent',
      },
      2_500_000_000,
    );
    expect(extremeHigh.estimatedTradeInValueVnd).toBeLessThanOrEqual(
      extremeHigh.vehicle.referenceMsrpVnd * 0.92,
    );
  });

  it('auto-deducts trade-in credit from Velox net payable when enabled, and preserves full price when disabled', () => {
    const veloxPrice = 2_700_000_000;
    const enabledRes = evaluateTradeIn({ ...DEFAULT_TRADE_IN_INPUT, enabled: true }, veloxPrice);
    const disabledRes = evaluateTradeIn({ ...DEFAULT_TRADE_IN_INPUT, enabled: false }, veloxPrice);

    expect(enabledRes.appliedTradeInCreditVnd).toBe(enabledRes.estimatedTradeInValueVnd);
    expect(enabledRes.netVeloxPayableVnd).toBe(veloxPrice - enabledRes.appliedTradeInCreditVnd);
    expect(enabledRes.equityCoversPct).toBeGreaterThan(40);

    expect(disabledRes.appliedTradeInCreditVnd).toBe(0);
    expect(disabledRes.netVeloxPayableVnd).toBe(veloxPrice);
    expect(disabledRes.estimatedTradeInValueVnd).toBe(enabledRes.estimatedTradeInValueVnd);
  });

  it('caps applied credit cleanly so net payable never drops below 0 VND', () => {
    const res = evaluateTradeIn(
      {
        enabled: true,
        vehicleId: 'merc-c300',
        modelYear: 2025,
        odometerKm: 5_000,
        condition: 'excellent',
      },
      1_180_000_000, // Urban-S base price lower than 2025 C300 AMG value
    );
    expect(res.appliedTradeInCreditVnd).toBe(1_180_000_000);
    expect(res.netVeloxPayableVnd).toBe(0);
    expect(res.equityCoversPct).toBe(100);
  });

  it('auto-reduces bank auto-loan principal, monthly PMT, and interest when trade-in is applied', () => {
    const veloxPrice = 2_600_000_000;
    const appraisal = evaluateTradeIn(DEFAULT_TRADE_IN_INPUT, veloxPrice);

    const loanWithoutTradeIn = computeAutoLoan({
      vehiclePriceVnd: veloxPrice,
      tradeInCreditVnd: 0,
      downPaymentPct: 20,
      termMonths: 60,
      annualInterestRatePct: 8.4,
    });

    const loanWithTradeIn = computeAutoLoan({
      vehiclePriceVnd: veloxPrice,
      tradeInCreditVnd: appraisal.appliedTradeInCreditVnd,
      downPaymentPct: 20,
      termMonths: 60,
      annualInterestRatePct: 8.4,
    });

    expect(loanWithTradeIn.netVehiclePriceVnd).toBe(
      veloxPrice - appraisal.appliedTradeInCreditVnd,
    );
    expect(loanWithTradeIn.principalVnd).toBeLessThan(loanWithoutTradeIn.principalVnd);
    expect(loanWithTradeIn.monthlyPaymentVnd).toBeLessThan(loanWithoutTradeIn.monthlyPaymentVnd);
    expect(loanWithTradeIn.totalInterestVnd).toBeLessThan(loanWithoutTradeIn.totalInterestVnd);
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
    const loan = computeAutoLoan({
      vehiclePriceVnd: 1_000_000_000,
      downPaymentPct: 20,
      termMonths: 60,
      annualInterestRatePct: 8.4,
    });
    expect(loan.downPaymentVnd).toBe(200_000_000);
    expect(loan.principalVnd).toBe(800_000_000);
    expect(loan.monthlyPaymentVnd).toBeCloseTo(16_374_686, -3);
    expect(loan.totalInterestVnd).toBeGreaterThan(180_000_000);
    expect(loan.totalPayableVnd).toBe(loan.downPaymentVnd + loan.monthlyPaymentVnd * 60);
  });

  it('handles 0% promotional APR loans and 100% trade-in coverage without NaN', () => {
    const zeroApr = computeAutoLoan({
      vehiclePriceVnd: 1_200_000_000,
      downPaymentPct: 50,
      termMonths: 60,
      annualInterestRatePct: 0,
    });
    expect(zeroApr.principalVnd).toBe(600_000_000);
    expect(zeroApr.monthlyPaymentVnd).toBe(10_000_000);
    expect(zeroApr.totalInterestVnd).toBe(0);

    const fullTradeIn = computeAutoLoan({
      vehiclePriceVnd: 1_200_000_000,
      tradeInCreditVnd: 1_500_000_000,
      downPaymentPct: 20,
      termMonths: 60,
      annualInterestRatePct: 8.4,
    });
    expect(fullTradeIn.netVehiclePriceVnd).toBe(0);
    expect(fullTradeIn.principalVnd).toBe(0);
    expect(fullTradeIn.monthlyPaymentVnd).toBe(0);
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

describe('MBBank Live & EMVCo VietQR Engine (970422 / 0325456574 / TRUONG VAN TINH)', () => {
  it('configures exact real MBBank VietQR beneficiary credentials', () => {
    expect(VIETQR_ACCOUNT.bankBin).toBe('970422');
    expect(VIETQR_ACCOUNT.bankName).toBe('MBBank');
    expect(VIETQR_ACCOUNT.accountNumber).toBe('0325456574');
    expect(VIETQR_ACCOUNT.accountHolder).toBe('TRUONG VAN TINH');
  });

  it('computes standard CRC-16/CCITT-FALSE checksum matching EMVCo test vector', () => {
    expect(computeCrc16Ccitt('123456789')).toBe('29B1');
  });

  it('builds a valid NAPAS247 MBBank VietQR payload with exact BIN, account, amount & CRC', () => {
    const payload = buildVietQrPayload(20_000_000, 'VELOX VLX-GT9-8812');
    expect(payload).toContain('A000000727');
    expect(payload).toContain('970422');
    expect(payload).toContain('0325456574');
    expect(payload).toContain('5303704'); // VND
    expect(payload).toContain('540820000000'); // 20,000,000 VND
    expect(payload).toContain('5802VN');

    const bodyWithoutCrc = payload.slice(0, -4);
    const embeddedCrc = payload.slice(-4);
    expect(embeddedCrc).toBe(computeCrc16Ccitt(bodyWithoutCrc));
  });

  it('builds a valid live img.vietqr.io MBBank Quick Link URL with sanitized memo & holder name', () => {
    const url = buildLiveVietQrImageUrl(20_000_000, 'VELOX <script> DEPOSIT 01');
    expect(url).toContain('https://img.vietqr.io/image/970422-0325456574-compact2.png?');
    expect(url).toContain('amount=20000000');
    expect(url).toContain('accountName=TRUONG+VAN+TINH');
    expect(url).not.toContain('<script>');
  });

  it('synchronously renders a square boolean QR matrix for offline EMVCo fallback', () => {
    const payload = buildVietQrPayload(20_000_000, 'VELOX DEPOSIT');
    const matrix = generateQrMatrix(payload);
    expect(matrix.size).toBeGreaterThanOrEqual(29);
    expect(matrix.modules).toHaveLength(matrix.size * matrix.size);
    expect(matrix.modules.some(Boolean)).toBe(true);
  });
});
