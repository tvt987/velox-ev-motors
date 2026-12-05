import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeCorporateTaxShield } from '../corporateTaxShieldEngine';
import {
  computeAutoLoanAmortization,
  computeBuildSpec,
  computeFiveYearTco,
  simulateRealWorldRange,
} from '../evPhysics';
import { simulateLaunchControlRun } from '../launchControl';
import type {
  BuildConfig,
  DriveMode,
  HvacMode,
  PhysicsEnvInput,
  SurfaceCondition,
} from '../../types/velox';

interface GoldenVectorsFile {
  schemaVersion: string;
  project: string;
  rangeVectors: Array<{
    id: string;
    config: BuildConfig;
    env: PhysicsEnvInput;
    expected: {
      realWorldRangeKm: number;
      wltpRangeKm: number;
      deltaKm: number;
      deltaPct: number;
      consumptionWhPerKm: number;
      consumptionKwhPer100Km: number;
      aeroPowerKw: number;
      rollingPowerKw: number;
      hvacAuxPowerKw: number;
      totalMechanicalWheelPowerKw: number;
      totalBatteryDrawKw: number;
      aeroSharePct: number;
      rollingSharePct: number;
      hvacSharePct: number;
      airDensityKgM3: number;
      batteryThermalFactor: number;
      usableBatteryKwh: number;
    };
  }>;
  dragKinematicsVectors: Array<{
    id: string;
    config: BuildConfig;
    launch: {
      driveMode: DriveMode;
      surface: SurfaceCondition;
      batterySocPct: number;
    };
    expected: {
      zeroTo100Sec: number;
      zeroTo200Sec: number;
      zeroTo400mSec: number;
      trap400mKmh: number;
      quarterMileSec: number;
      quarterMileTrapKmh: number;
      peakAccelerationG: number;
      peakTorqueNm: number;
      peakPowerKw: number;
      peakBatteryDischargeKw: number;
      maxDownforceKg: number;
    };
  }>;
  tcoAndTaxShieldVectors: Array<{
    id: string;
    config: BuildConfig;
    tco: {
      annualKm: number;
      electricityVndPerKwh: number;
      petrolVndPerLiter: number;
      evEnergyKwhPer100Km: number;
      applyVnEvTaxExemption: boolean;
      registrationTaxRatePct: number;
    };
    shield: {
      fleetSize: number;
      iceReferencePriceVnd: number;
      corporateCitRatePct: number;
    };
    expectedQuote: {
      buildCode: string;
      totalPriceVnd: number;
      totalPriceUsd: number;
      effectiveCd: number;
      effectiveWeightKg: number;
      wltpRangeKm: number;
      zeroToHundredSec: number;
    };
    expectedTco: {
      evUpfrontRegFeeVnd: number;
      petrolUpfrontRegFeeVnd: number;
      registrationFeeSavedVnd: number;
      evEnergy5YrVnd: number;
      petrolFuel5YrVnd: number;
      fuelSaved5YrVnd: number;
      evMaintenance5YrVnd: number;
      petrolMaintenance5YrVnd: number;
      evTotal5YrVnd: number;
      petrolTotal5YrVnd: number;
      netSavings5YrVnd: number;
      co2AvoidedTonnes: number;
    };
    expectedShield: {
      volumeDiscountPct: number;
      discountedUnitPriceVnd: number;
      vnEvRegFeeAdvantageVnd: number;
      corporateCitGrossOutflowVnd: number;
      corporateCitTotalShieldVnd: number;
      corporateCitResidual5YrVnd: number;
      corporateCitNetEffective5YrVnd: number;
      leaseNetEffective5YrVnd: number;
      recommendedStructure: string;
    };
  }>;
  loanAmortizationVectors: Array<{
    id: string;
    loanInput: {
      vehiclePriceVnd: number;
      tradeInCreditVnd: number;
      downPaymentPct: number;
      termMonths: number;
      annualInterestRatePct: number;
    };
    expected: {
      netVehiclePriceVnd: number;
      downPaymentVnd: number;
      principalVnd: number;
      monthlyPaymentVnd: number;
      totalInterestVnd: number;
      totalPayableVnd: number;
      scheduleLength: number;
      totalPrincipalPaidVnd: number;
      totalInterestActualVnd: number;
      finalMonthResidualVnd: number;
      month1InterestVnd: number;
      month1PrincipalVnd: number;
      finalMonthPaymentVnd: number;
      finalMonthEndingBalanceVnd: number;
    };
  }>;
}

const GOLDEN_PATH = path.resolve(process.cwd(), 'tests', 'golden_vectors.json');
const golden: GoldenVectorsFile = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));

describe('Cross-Language Golden Vectors Parity (tests/golden_vectors.json)', () => {
  it('matches aerodynamic drag (0.5 * rho * Cd * A * v^2) + rolling resistance + thermal range vectors', () => {
    expect(golden.rangeVectors.length).toBeGreaterThanOrEqual(4);
    for (const vec of golden.rangeVectors) {
      const env: PhysicsEnvInput = {
        speedKmh: vec.env.speedKmh,
        ambientTempC: vec.env.ambientTempC,
        hvacMode: vec.env.hvacMode as HvacMode,
        headwindKmh: vec.env.headwindKmh ?? 0,
      };
      const res = simulateRealWorldRange(vec.config, env);

      expect(res.realWorldRangeKm, vec.id).toBe(vec.expected.realWorldRangeKm);
      expect(res.wltpRangeKm, vec.id).toBe(vec.expected.wltpRangeKm);
      expect(res.deltaKm, vec.id).toBe(vec.expected.deltaKm);
      expect(res.deltaPct, vec.id).toBeCloseTo(vec.expected.deltaPct, 2);
      expect(res.consumptionWhPerKm, vec.id).toBe(vec.expected.consumptionWhPerKm);
      expect(res.consumptionKwhPer100Km, vec.id).toBeCloseTo(vec.expected.consumptionKwhPer100Km, 2);
      expect(res.aeroPowerKw, vec.id).toBeCloseTo(vec.expected.aeroPowerKw, 2);
      expect(res.rollingPowerKw, vec.id).toBeCloseTo(vec.expected.rollingPowerKw, 2);
      expect(res.hvacAuxPowerKw, vec.id).toBeCloseTo(vec.expected.hvacAuxPowerKw, 2);
      expect(res.totalMechanicalWheelPowerKw, vec.id).toBeCloseTo(
        vec.expected.totalMechanicalWheelPowerKw,
        2,
      );
      expect(res.totalBatteryDrawKw, vec.id).toBeCloseTo(vec.expected.totalBatteryDrawKw, 2);
      expect(res.aeroSharePct + res.rollingSharePct + res.hvacSharePct, vec.id).toBe(100);
      expect(res.airDensityKgM3, vec.id).toBeCloseTo(vec.expected.airDensityKgM3, 4);
      expect(res.batteryThermalFactor, vec.id).toBeCloseTo(vec.expected.batteryThermalFactor, 4);
      expect(res.usableBatteryKwh, vec.id).toBeCloseTo(vec.expected.usableBatteryKwh, 1);
    }
  });

  it('matches 0-100 km/h and 0-400m Newtonian drag kinematics vectors', () => {
    expect(golden.dragKinematicsVectors.length).toBeGreaterThanOrEqual(4);
    for (const vec of golden.dragKinematicsVectors) {
      const spec = computeBuildSpec(vec.config);
      const res = simulateLaunchControlRun(spec, vec.launch);

      expect(res.zeroTo100Sec, vec.id).toBeCloseTo(vec.expected.zeroTo100Sec, 2);
      expect(res.zeroTo200Sec, vec.id).toBeCloseTo(vec.expected.zeroTo200Sec, 2);
      expect(res.zeroTo400mSec, vec.id).toBeCloseTo(vec.expected.zeroTo400mSec, 2);
      expect(res.trap400mKmh, vec.id).toBeCloseTo(vec.expected.trap400mKmh, 1);
      expect(res.quarterMileSec, vec.id).toBeCloseTo(vec.expected.quarterMileSec, 2);
      expect(res.quarterMileTrapKmh, vec.id).toBeCloseTo(vec.expected.quarterMileTrapKmh, 1);
      expect(res.peakAccelerationG, vec.id).toBeCloseTo(vec.expected.peakAccelerationG, 2);
      expect(res.peakTorqueNm, vec.id).toBe(vec.expected.peakTorqueNm);
      expect(res.peakPowerKw, vec.id).toBe(vec.expected.peakPowerKw);
      expect(res.peakBatteryDischargeKw, vec.id).toBeCloseTo(vec.expected.peakBatteryDischargeKw, 1);
      expect(res.maxDownforceKg, vec.id).toBe(vec.expected.maxDownforceKg);
    }
  });

  it('matches 5-year EV vs ICE TCO and Corporate CIT Tax-Shield conservation vectors', () => {
    expect(golden.tcoAndTaxShieldVectors.length).toBeGreaterThanOrEqual(3);
    for (const vec of golden.tcoAndTaxShieldVectors) {
      const spec = computeBuildSpec(vec.config);
      expect(spec.buildCode, vec.id).toBe(vec.expectedQuote.buildCode);
      expect(spec.totalPriceVnd, vec.id).toBe(vec.expectedQuote.totalPriceVnd);
      expect(spec.totalPriceUsd, vec.id).toBe(vec.expectedQuote.totalPriceUsd);
      expect(spec.effectiveCd, vec.id).toBeCloseTo(vec.expectedQuote.effectiveCd, 3);
      expect(spec.effectiveWeightKg, vec.id).toBe(vec.expectedQuote.effectiveWeightKg);
      expect(spec.wltpRangeKm, vec.id).toBe(vec.expectedQuote.wltpRangeKm);
      expect(spec.zeroToHundredSec, vec.id).toBeCloseTo(vec.expectedQuote.zeroToHundredSec, 2);

      const tco = computeFiveYearTco(spec.totalPriceVnd, {
        ...vec.tco,
        petrolLPer100Km: spec.model.comparablePetrolLPer100Km,
        comparablePetrolPriceVnd: spec.model.comparablePetrolPriceVnd,
      });
      expect(tco.evUpfrontRegFeeVnd, vec.id).toBe(vec.expectedTco.evUpfrontRegFeeVnd);
      expect(tco.petrolUpfrontRegFeeVnd, vec.id).toBe(vec.expectedTco.petrolUpfrontRegFeeVnd);
      expect(tco.registrationFeeSavedVnd, vec.id).toBe(vec.expectedTco.registrationFeeSavedVnd);
      expect(tco.evEnergy5YrVnd, vec.id).toBe(vec.expectedTco.evEnergy5YrVnd);
      expect(tco.petrolFuel5YrVnd, vec.id).toBe(vec.expectedTco.petrolFuel5YrVnd);
      expect(tco.fuelSaved5YrVnd, vec.id).toBe(vec.expectedTco.fuelSaved5YrVnd);
      expect(tco.evMaintenance5YrVnd, vec.id).toBe(vec.expectedTco.evMaintenance5YrVnd);
      expect(tco.petrolMaintenance5YrVnd, vec.id).toBe(vec.expectedTco.petrolMaintenance5YrVnd);
      expect(tco.evTotal5YrVnd, vec.id).toBe(vec.expectedTco.evTotal5YrVnd);
      expect(tco.petrolTotal5YrVnd, vec.id).toBe(vec.expectedTco.petrolTotal5YrVnd);
      expect(tco.netSavings5YrVnd, vec.id).toBe(vec.expectedTco.netSavings5YrVnd);
      expect(tco.co2AvoidedTonnes, vec.id).toBeCloseTo(vec.expectedTco.co2AvoidedTonnes, 1);

      const shield = computeCorporateTaxShield(spec, {
        fleetSize: vec.shield.fleetSize,
        iceReferencePriceVnd: vec.shield.iceReferencePriceVnd,
        annualKm: vec.tco.annualKm,
        electricityVndPerKwh: vec.tco.electricityVndPerKwh,
        petrolVndPerLiter: vec.tco.petrolVndPerLiter,
        evEnergyKwhPer100Km: vec.tco.evEnergyKwhPer100Km,
        applyVnEvTaxExemption: vec.tco.applyVnEvTaxExemption,
        registrationTaxRatePct: vec.tco.registrationTaxRatePct,
        corporateCitRatePct: vec.shield.corporateCitRatePct,
      });

      expect(shield.volumeDiscountPct, vec.id).toBeCloseTo(vec.expectedShield.volumeDiscountPct, 2);
      expect(shield.discountedUnitPriceVnd, vec.id).toBe(vec.expectedShield.discountedUnitPriceVnd);
      expect(shield.vnEvRegFeeAdvantageVnd, vec.id).toBe(vec.expectedShield.vnEvRegFeeAdvantageVnd);
      expect(shield.corporateCitOption.fiveYearGrossOutflowVnd, vec.id).toBe(
        vec.expectedShield.corporateCitGrossOutflowVnd,
      );
      expect(shield.corporateCitOption.totalCitTaxShieldVnd, vec.id).toBe(
        vec.expectedShield.corporateCitTotalShieldVnd,
      );
      expect(shield.corporateCitOption.estimatedResidualValue5YrVnd, vec.id).toBe(
        vec.expectedShield.corporateCitResidual5YrVnd,
      );
      expect(shield.corporateCitOption.fiveYearNetEffectiveCostVnd, vec.id).toBe(
        vec.expectedShield.corporateCitNetEffective5YrVnd,
      );
      // Strict accounting conservation identity
      expect(
        shield.corporateCitOption.fiveYearGrossOutflowVnd -
          shield.corporateCitOption.totalCitTaxShieldVnd -
          shield.corporateCitOption.estimatedResidualValue5YrVnd,
        vec.id,
      ).toBe(shield.corporateCitOption.fiveYearNetEffectiveCostVnd);
      expect(shield.leaseOption.fiveYearNetEffectiveCostVnd, vec.id).toBe(
        vec.expectedShield.leaseNetEffective5YrVnd,
      );
      expect(shield.recommendedStructure, vec.id).toBe(vec.expectedShield.recommendedStructure);
    }
  });

  it('matches Auto-Loan PMT amortization schedule with exact final-month === 0 residual', () => {
    expect(golden.loanAmortizationVectors.length).toBeGreaterThanOrEqual(3);
    for (const vec of golden.loanAmortizationVectors) {
      const am = computeAutoLoanAmortization(vec.loanInput);
      expect(am.summary.netVehiclePriceVnd, vec.id).toBe(vec.expected.netVehiclePriceVnd);
      expect(am.summary.downPaymentVnd, vec.id).toBe(vec.expected.downPaymentVnd);
      expect(am.summary.principalVnd, vec.id).toBe(vec.expected.principalVnd);
      expect(am.summary.monthlyPaymentVnd, vec.id).toBe(vec.expected.monthlyPaymentVnd);
      expect(am.summary.totalInterestVnd, vec.id).toBe(vec.expected.totalInterestVnd);
      expect(am.summary.totalPayableVnd, vec.id).toBe(vec.expected.totalPayableVnd);
      expect(am.schedule.length, vec.id).toBe(vec.expected.scheduleLength);
      expect(am.totalPrincipalPaidVnd, vec.id).toBe(vec.expected.totalPrincipalPaidVnd);
      expect(am.totalInterestActualVnd, vec.id).toBe(vec.expected.totalInterestActualVnd);
      expect(am.finalMonthResidualVnd, vec.id).toBe(0);
      expect(am.totalPrincipalPaidVnd, vec.id).toBe(am.summary.principalVnd);

      if (am.schedule.length > 0) {
        expect(am.schedule[0].interestVnd, vec.id).toBe(vec.expected.month1InterestVnd);
        expect(am.schedule[0].principalPaidVnd, vec.id).toBe(vec.expected.month1PrincipalVnd);
        const last = am.schedule[am.schedule.length - 1];
        expect(last.paymentVnd, vec.id).toBe(vec.expected.finalMonthPaymentVnd);
        expect(last.endingBalanceVnd, vec.id).toBe(0);
      }
    }
  });
});
