import {
  AERO_PACKAGE_OPTIONS,
  AUTONOMOUS_FSD_CD_DELTA,
  AUTONOMOUS_FSD_PRICE_VND,
  AUTONOMOUS_FSD_WEIGHT_KG,
  AUTONOMOUS_FSD_WLTP_DELTA_KM,
  CALIPER_OPTIONS,
  EV_MODELS,
  INTERIOR_OPTIONS,
  PAINT_OPTIONS,
  PRIORITY_DEPOSIT_VND,
  RIM_OPTIONS,
  VIETNAM_CORRIDORS,
  VND_PER_USD,
  WHEEL_STYLE_OPTIONS,
} from '../data/veloxCatalog';
import type {
  AmortizationInstallment,
  AutoLoanAmortizationResult,
  AutoLoanInput,
  AutoLoanResult,
  BuildConfig,
  ComputedBuildSpec,
  HvacMode,
  PhysicsEnvInput,
  RangePhysicsResult,
  RouteFeasibility,
  TcoInput,
  TcoResult,
  TcoYearPoint,
} from '../types/velox';

const GRAVITY_MS2 = 9.80665;
const USABLE_BATTERY_FRACTION = 0.95;
const DRIVETRAIN_EFFICIENCY = 0.91;
const BASE_AUX_POWER_KW = 0.45;
const STANDARD_AIR_PRESSURE_PA = 101_325;
const SPECIFIC_GAS_CONSTANT_AIR = 287.05;

export function generateBuildCode(config: BuildConfig): string {
  const model = EV_MODELS[config.modelId];
  const caliperId = config.caliperId ?? 'obsidian';
  const aeroId = config.aeroPackageId ?? 'gt-standard';
  const wheelStyleId = config.wheelStyleId ?? 'aero-blade';
  const baseRaw = `${config.modelId}|${config.paintId}|${config.rimSize}|${caliperId}|${config.interiorId}|${config.autonomousFsd ? 'FSD' : 'STD'}`;
  const raw =
    aeroId === 'gt-standard' && wheelStyleId === 'aero-blade'
      ? baseRaw
      : `${baseRaw}|${aeroId}|${wheelStyleId}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
  return `VLX-${model.code.replace('-', '')}-${suffix}`;
}

export function computeBuildSpec(config: BuildConfig): ComputedBuildSpec {
  const model = EV_MODELS[config.modelId];
  const paint = PAINT_OPTIONS[config.paintId];
  const rim = RIM_OPTIONS[config.rimSize];
  const aeroPackage =
    AERO_PACKAGE_OPTIONS[config.aeroPackageId ?? 'gt-standard'] ??
    AERO_PACKAGE_OPTIONS['gt-standard'];
  const wheelStyle =
    WHEEL_STYLE_OPTIONS[config.wheelStyleId ?? 'aero-blade'] ??
    WHEEL_STYLE_OPTIONS['aero-blade'];
  const caliper = CALIPER_OPTIONS[config.caliperId ?? 'obsidian'] ?? CALIPER_OPTIONS.obsidian;
  const interior =
    INTERIOR_OPTIONS.find((item) => item.id === config.interiorId) ?? INTERIOR_OPTIONS[0];

  const fsdPrice = config.autonomousFsd ? AUTONOMOUS_FSD_PRICE_VND : 0;
  const optionsPriceVnd =
    paint.priceDeltaVnd +
    rim.priceDeltaVnd +
    aeroPackage.priceDeltaVnd +
    wheelStyle.priceDeltaVnd +
    caliper.priceDeltaVnd +
    interior.priceDeltaVnd +
    fsdPrice;
  const totalPriceVnd = model.basePriceVnd + optionsPriceVnd;
  const totalPriceUsd = Math.round(totalPriceVnd / VND_PER_USD);

  const wltpRangeKm = Math.max(
    250,
    model.wltpRangeKm +
      rim.wltpRangeDeltaKm +
      aeroPackage.wltpRangeDeltaKm +
      wheelStyle.wltpRangeDeltaKm +
      (config.autonomousFsd ? AUTONOMOUS_FSD_WLTP_DELTA_KM : 0),
  );

  const zeroToHundredSec = Number(
    Math.max(
      2.1,
      model.zeroToHundredSec +
        rim.zeroToHundredDeltaSec +
        aeroPackage.zeroToHundredDeltaSec +
        wheelStyle.zeroToHundredDeltaSec,
    ).toFixed(2),
  );

  const effectiveCd = Number(
    (
      model.dragCoefficientCd +
      rim.aeroCdDelta +
      aeroPackage.aeroCdDelta +
      wheelStyle.aeroCdDelta +
      (config.autonomousFsd ? AUTONOMOUS_FSD_CD_DELTA : 0)
    ).toFixed(3),
  );

  const effectiveWeightKg =
    model.curbWeightKg +
    rim.weightDeltaKg +
    aeroPackage.weightDeltaKg +
    wheelStyle.weightDeltaKg +
    (config.autonomousFsd ? AUTONOMOUS_FSD_WEIGHT_KG : 0);

  return {
    buildCode: generateBuildCode(config),
    model,
    paint,
    rim,
    aeroPackage,
    wheelStyle,
    caliper,
    interior,
    autonomousFsd: config.autonomousFsd,
    totalPriceVnd,
    totalPriceUsd,
    optionsPriceVnd,
    wltpRangeKm,
    zeroToHundredSec,
    effectiveCd,
    effectiveWeightKg,
    rollingResistanceCoeff: rim.rollingResistanceCoeff,
    depositVnd: PRIORITY_DEPOSIT_VND,
  };
}

/**
 * Ideal gas law air density rho(T) in kg/m^3.
 * Cold dense air increases aerodynamic drag; hot thin air reduces drag slightly.
 */
export function computeAirDensity(ambientTempC: number): number {
  const clampedTemp = Math.max(-20, Math.min(55, ambientTempC));
  const tempKelvin = clampedTemp + 273.15;
  return Number((STANDARD_AIR_PRESSURE_PA / (SPECIFIC_GAS_CONSTANT_AIR * tempKelvin)).toFixed(4));
}

/**
 * Lithium-ion 800V pack thermal efficiency factor with heat pump.
 * Peak electrochemical availability between 18C and 28C.
 */
export function computeBatteryThermalFactor(ambientTempC: number): number {
  if (ambientTempC >= 18 && ambientTempC <= 28) {
    return 1.0;
  }
  if (ambientTempC < 18) {
    const coldDelta = 18 - ambientTempC;
    return Number(Math.max(0.76, 1.0 - coldDelta * 0.0085).toFixed(4));
  }
  const heatDelta = ambientTempC - 28;
  return Number(Math.max(0.88, 1.0 - heatDelta * 0.0045).toFixed(4));
}

/**
 * HVAC compressor / heat-pump electrical draw in kW depending on |T - 22C| and mode.
 */
export function computeHvacPowerKw(ambientTempC: number, hvacMode: HvacMode): number {
  if (hvacMode === 'off') return 0;

  const tempDiff = Math.abs(ambientTempC - 22);
  const modeMultiplier: Record<Exclude<HvacMode, 'off'>, number> = {
    eco: 0.65,
    standard: 1.0,
    max: 1.48,
  };

  // Heat pump cooling above 22C or heating below 22C
  const baseLoad = 0.42 + tempDiff * (ambientTempC < 22 ? 0.13 : 0.115);
  return Number((baseLoad * modeMultiplier[hvacMode]).toFixed(2));
}

/**
 * Real-world steady-state aerodynamic + rolling + thermal EV range simulation.
 */
export function simulateRealWorldRange(
  config: BuildConfig,
  env: PhysicsEnvInput,
): RangePhysicsResult {
  const build = computeBuildSpec(config);
  const speedKmh = Math.max(40, Math.min(180, env.speedKmh));
  const speedMs = speedKmh / 3.6;
  const headwindMs = (env.headwindKmh ?? 0) / 3.6;
  const relativeAirMs = Math.max(0, speedMs + headwindMs);

  const airDensity = computeAirDensity(env.ambientTempC);
  const batteryThermalFactor = computeBatteryThermalFactor(env.ambientTempC);

  // Aerodynamic power at wheels (kW): 0.5 * rho * Cd * A * v_air^2 * v_ground
  const aeroForceN =
    0.5 * airDensity * build.effectiveCd * build.model.frontalAreaM2 * relativeAirMs * relativeAirMs;
  const aeroPowerKw = (aeroForceN * speedMs) / 1000;

  // Rolling resistance power at wheels (kW): Crr * m * g * v (incl. driver 80kg)
  const loadedMassKg = build.effectiveWeightKg + 80;
  const rollingForceN = build.rollingResistanceCoeff * loadedMassKg * GRAVITY_MS2;
  const rollingPowerKw = (rollingForceN * speedMs) / 1000;

  const totalMechanicalWheelPowerKw = aeroPowerKw + rollingPowerKw;
  const tractionBatteryDrawKw = totalMechanicalWheelPowerKw / DRIVETRAIN_EFFICIENCY;

  const hvacPowerKw = computeHvacPowerKw(env.ambientTempC, env.hvacMode);
  const hvacAuxPowerKw = BASE_AUX_POWER_KW + hvacPowerKw;

  const totalBatteryDrawKw = tractionBatteryDrawKw + hvacAuxPowerKw;

  const usableBatteryKwh =
    build.model.batteryGrossKwh * USABLE_BATTERY_FRACTION * batteryThermalFactor;

  const hoursOfDriving = usableBatteryKwh / totalBatteryDrawKw;
  const realWorldRangeKm = Math.round(speedKmh * hoursOfDriving);

  const consumptionKwhPer100Km = Number(((totalBatteryDrawKw / speedKmh) * 100).toFixed(1));
  const consumptionWhPerKm = Math.round(consumptionKwhPer100Km * 10);

  const deltaKm = realWorldRangeKm - build.wltpRangeKm;
  const deltaPct = Number(((deltaKm / build.wltpRangeKm) * 100).toFixed(1));

  // Share of battery draw attributed to each physical loss
  const aeroBatteryKw = aeroPowerKw / DRIVETRAIN_EFFICIENCY;
  const rollingBatteryKw = rollingPowerKw / DRIVETRAIN_EFFICIENCY;
  const aeroSharePct = Math.round((aeroBatteryKw / totalBatteryDrawKw) * 100);
  const rollingSharePct = Math.round((rollingBatteryKw / totalBatteryDrawKw) * 100);
  const hvacSharePct = Math.max(0, 100 - aeroSharePct - rollingSharePct);

  const routes: RouteFeasibility[] = VIETNAM_CORRIDORS.map((corridor) => {
    const reachableSingleCharge = realWorldRangeKm >= corridor.distanceKm * 1.05;
    const remainingPct = Math.max(
      0,
      Math.round(((realWorldRangeKm - corridor.distanceKm) / realWorldRangeKm) * 100),
    );
    const stopsRequired =
      realWorldRangeKm >= corridor.distanceKm
        ? 0
        : Math.ceil(corridor.distanceKm / Math.max(120, realWorldRangeKm * 0.72)) - 1;

    return {
      id: corridor.id,
      nameEn: corridor.nameEn,
      nameVi: corridor.nameVi,
      distanceKm: corridor.distanceKm,
      reachableSingleCharge,
      remainingPct,
      stopsRequired,
    };
  });

  return {
    realWorldRangeKm,
    wltpRangeKm: build.wltpRangeKm,
    deltaKm,
    deltaPct,
    consumptionWhPerKm,
    consumptionKwhPer100Km,
    aeroPowerKw: Number(aeroPowerKw.toFixed(2)),
    rollingPowerKw: Number(rollingPowerKw.toFixed(2)),
    hvacAuxPowerKw: Number(hvacAuxPowerKw.toFixed(2)),
    totalMechanicalWheelPowerKw: Number(totalMechanicalWheelPowerKw.toFixed(2)),
    totalBatteryDrawKw: Number(totalBatteryDrawKw.toFixed(2)),
    aeroSharePct,
    rollingSharePct,
    hvacSharePct,
    airDensityKgM3: airDensity,
    batteryThermalFactor,
    usableBatteryKwh: Number(usableBatteryKwh.toFixed(1)),
    routes,
  };
}

/**
 * Generates a speed-vs-range telemetry curve (60 to 130 km/h in 10 km/h steps).
 */
export function computeSpeedRangeCurve(
  config: BuildConfig,
  ambientTempC: number,
  hvacMode: HvacMode,
): Array<{ speedKmh: number; rangeKm: number; whPerKm: number }> {
  const speeds = [60, 70, 80, 90, 100, 110, 120, 130];
  return speeds.map((speedKmh) => {
    const sim = simulateRealWorldRange(config, { speedKmh, ambientTempC, hvacMode });
    return {
      speedKmh,
      rangeKm: sim.realWorldRangeKm,
      whPerKm: sim.consumptionWhPerKm,
    };
  });
}

/**
 * 5-Year Total Cost of Ownership (TCO): Velox EV vs comparable luxury Petrol SUV.
 * Incorporates Vietnam BEV 0% Registration Fee Exemption vs 10-12% Petrol registration tax.
 */
export function computeFiveYearTco(evPriceVnd: number, input: TcoInput): TcoResult {
  const years = 5;
  const regRate = Math.max(0, input.registrationTaxRatePct) / 100;

  const evUpfrontRegFeeVnd = input.applyVnEvTaxExemption ? 0 : Math.round(evPriceVnd * regRate);
  const petrolUpfrontRegFeeVnd = Math.round(input.comparablePetrolPriceVnd * regRate);
  const registrationFeeSavedVnd = petrolUpfrontRegFeeVnd - evUpfrontRegFeeVnd;

  // Charging losses ~8% AC/DC efficiency overhead
  const annualEvKwh = (input.annualKm / 100) * input.evEnergyKwhPer100Km * 1.08;
  const annualEvEnergyVnd = Math.round(annualEvKwh * input.electricityVndPerKwh);

  const annualPetrolLiters = (input.annualKm / 100) * input.petrolLPer100Km;
  const annualPetrolFuelVnd = Math.round(annualPetrolLiters * input.petrolVndPerLiter);

  // Scheduled service: EV (cabin filter, brake fluid, tire rotation) vs ICE (oil, spark plugs, transmission, timing)
  const annualEvMaintVnd = Math.round(3_600_000 + (input.annualKm / 20_000) * 1_400_000);
  const annualPetrolMaintVnd = Math.round(16_500_000 + (input.annualKm / 20_000) * 6_200_000);

  const evEnergy5YrVnd = annualEvEnergyVnd * years;
  const petrolFuel5YrVnd = annualPetrolFuelVnd * years;
  const fuelSaved5YrVnd = petrolFuel5YrVnd - evEnergy5YrVnd;

  const evMaintenance5YrVnd = annualEvMaintVnd * years;
  const petrolMaintenance5YrVnd = annualPetrolMaintVnd * years;
  const maintenanceSaved5YrVnd = petrolMaintenance5YrVnd - evMaintenance5YrVnd;

  const evTotal5YrVnd = evUpfrontRegFeeVnd + evEnergy5YrVnd + evMaintenance5YrVnd;
  const petrolTotal5YrVnd = petrolUpfrontRegFeeVnd + petrolFuel5YrVnd + petrolMaintenance5YrVnd;
  const netSavings5YrVnd = petrolTotal5YrVnd - evTotal5YrVnd;

  const monthlyEnergySavingsVnd = Math.round(fuelSaved5YrVnd / (years * 12));

  // Tailpipe CO2 avoided: 2.31 kg CO2/L petrol minus Vietnam grid ~0.42 kg CO2/kWh
  const petrolCo2Kg = annualPetrolLiters * years * 2.31;
  const evGridCo2Kg = annualEvKwh * years * 0.42;
  const co2AvoidedTonnes = Number(Math.max(0, (petrolCo2Kg - evGridCo2Kg) / 1000).toFixed(1));

  const yearlySeries: TcoYearPoint[] = [];
  for (let year = 1; year <= years; year += 1) {
    yearlySeries.push({
      year,
      evCumulativeVnd:
        evUpfrontRegFeeVnd + (annualEvEnergyVnd + annualEvMaintVnd) * year,
      petrolCumulativeVnd:
        petrolUpfrontRegFeeVnd + (annualPetrolFuelVnd + annualPetrolMaintVnd) * year,
    });
  }

  return {
    evUpfrontRegFeeVnd,
    petrolUpfrontRegFeeVnd,
    registrationFeeSavedVnd,
    evEnergy5YrVnd,
    petrolFuel5YrVnd,
    fuelSaved5YrVnd,
    evMaintenance5YrVnd,
    petrolMaintenance5YrVnd,
    maintenanceSaved5YrVnd,
    evTotal5YrVnd,
    petrolTotal5YrVnd,
    netSavings5YrVnd,
    monthlyEnergySavingsVnd,
    co2AvoidedTonnes,
    yearlySeries,
  };
}

/**
 * Standard Bank Auto-Loan Amortization (PMT formula) with optional Trade-In credit deduction.
 */
export function computeAutoLoan(input: AutoLoanInput): AutoLoanResult {
  const clampedDownPct = Math.max(0, Math.min(90, input.downPaymentPct));
  const termMonths = Math.max(6, Math.round(input.termMonths));
  const aprPct = Math.max(0, input.annualInterestRatePct);

  const grossVehiclePriceVnd = Math.max(0, Math.round(input.vehiclePriceVnd));
  const tradeInCreditVnd = Math.max(
    0,
    Math.min(grossVehiclePriceVnd, Math.round(input.tradeInCreditVnd ?? 0)),
  );
  const netVehiclePriceVnd = Math.max(0, grossVehiclePriceVnd - tradeInCreditVnd);

  const downPaymentVnd = Math.round(netVehiclePriceVnd * (clampedDownPct / 100));
  const principalVnd = Math.max(0, netVehiclePriceVnd - downPaymentVnd);

  if (principalVnd === 0) {
    return {
      grossVehiclePriceVnd,
      tradeInCreditVnd,
      netVehiclePriceVnd,
      downPaymentVnd,
      principalVnd: 0,
      monthlyPaymentVnd: 0,
      totalInterestVnd: 0,
      totalPayableVnd: downPaymentVnd,
      effectiveAprPct: aprPct,
    };
  }

  const monthlyRate = aprPct / 100 / 12;
  let monthlyPaymentVnd: number;

  if (monthlyRate === 0) {
    monthlyPaymentVnd = Math.round(principalVnd / termMonths);
  } else {
    const factor = Math.pow(1 + monthlyRate, termMonths);
    monthlyPaymentVnd = Math.round((principalVnd * (monthlyRate * factor)) / (factor - 1));
  }

  const totalFinancedOutflow = monthlyPaymentVnd * termMonths;
  const totalInterestVnd = Math.max(0, totalFinancedOutflow - principalVnd);
  const totalPayableVnd = downPaymentVnd + totalFinancedOutflow;

  return {
    grossVehiclePriceVnd,
    tradeInCreditVnd,
    netVehiclePriceVnd,
    downPaymentVnd,
    principalVnd,
    monthlyPaymentVnd,
    totalInterestVnd,
    totalPayableVnd,
    effectiveAprPct: aprPct,
  };
}

/**
 * Full month-by-month integer VND loan amortization schedule with exact final-month
 * residual reconciliation (`finalMonthResidualVnd === 0`, `sum(principalPaid) === principalVnd`).
 */
export function computeAutoLoanAmortization(input: AutoLoanInput): AutoLoanAmortizationResult {
  const summary = computeAutoLoan(input);
  const termMonths = Math.max(6, Math.round(input.termMonths));
  const monthlyRate = summary.effectiveAprPct / 100 / 12;

  if (summary.principalVnd === 0) {
    return {
      summary,
      schedule: [],
      totalPrincipalPaidVnd: 0,
      totalInterestActualVnd: 0,
      finalMonthResidualVnd: 0,
    };
  }

  const schedule: AmortizationInstallment[] = [];
  let balance = summary.principalVnd;
  let totalPrincipalPaidVnd = 0;
  let totalInterestActualVnd = 0;

  for (let month = 1; month <= termMonths; month += 1) {
    const openingBalanceVnd = balance;
    const interestVnd = monthlyRate === 0 ? 0 : Math.round(openingBalanceVnd * monthlyRate);

    let principalPaidVnd: number;
    let paymentVnd: number;
    let endingBalanceVnd: number;

    if (month < termMonths) {
      principalPaidVnd = Math.min(
        openingBalanceVnd,
        Math.max(0, summary.monthlyPaymentVnd - interestVnd),
      );
      paymentVnd = principalPaidVnd + interestVnd;
      endingBalanceVnd = openingBalanceVnd - principalPaidVnd;
    } else {
      principalPaidVnd = openingBalanceVnd;
      paymentVnd = principalPaidVnd + interestVnd;
      endingBalanceVnd = 0;
    }

    balance = endingBalanceVnd;
    totalPrincipalPaidVnd += principalPaidVnd;
    totalInterestActualVnd += interestVnd;

    schedule.push({
      month,
      openingBalanceVnd,
      paymentVnd,
      interestVnd,
      principalPaidVnd,
      endingBalanceVnd,
    });
  }

  return {
    summary,
    schedule,
    totalPrincipalPaidVnd,
    totalInterestActualVnd,
    finalMonthResidualVnd: balance,
  };
}

export function formatCurrency(
  amountVnd: number,
  currency: 'VND' | 'USD',
  compact = false,
): string {
  const sign = amountVnd < 0 ? '-' : '';
  const absVnd = Math.abs(amountVnd);

  if (currency === 'USD') {
    const usd = absVnd / VND_PER_USD;
    if (compact && usd >= 1000) {
      return `${sign}$${(usd / 1000).toFixed(1)}k`;
    }
    return `${sign}$${Math.round(usd).toLocaleString('en-US')}`;
  }

  if (compact) {
    if (absVnd >= 1_000_000_000) {
      return `${sign}${(absVnd / 1_000_000_000).toFixed(2)}B ₫`;
    }
    if (absVnd >= 1_000_000) {
      return `${sign}${Math.round(absVnd / 1_000_000)}M ₫`;
    }
  }

  return `${sign}${Math.round(absVnd).toLocaleString('vi-VN')} ₫`;
}
