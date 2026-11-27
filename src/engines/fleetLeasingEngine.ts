import { VIETQR_ACCOUNT } from '../data/veloxCatalog';
import { computeFiveYearTco } from './evPhysics';
import type {
  ComputedBuildSpec,
  FleetLeasingInput,
  FleetLeasingResult,
  RangePhysicsResult,
  TcoResult,
} from '../types/velox';

export const DEFAULT_FLEET_LEASING_INPUT: FleetLeasingInput = {
  fleetSize: 5,
  leaseTermMonths: 36,
  annualKmPerVehicle: 25_000,
  electricityVndPerKwh: 3_200,
  petrolVndPerLiter: 23_500,
  applyVnEvTaxExemption: true,
  registrationTaxRatePct: 10,
};

export function getCorporateVolumeDiscountPct(fleetSize: number): number {
  const n = Math.max(1, Math.min(20, Math.round(fleetSize)));
  if (n >= 11) return 8.0;
  if (n >= 6) return 5.5;
  if (n >= 3) return 3.0;
  return 0;
}

/**
 * Corporate Fleet EV Operating Lease & 5-Year Vietnam TCO ROI Calculator (1-20 vehicles).
 * Compares Velox EV fleet vs comparable luxury Petrol Sedan fleet including:
 * - Corporate volume fleet discount tier (0% -> 8%)
 * - Vietnam 0% EV Registration Fee Exemption vs 10-12% Petrol Tax
 * - 5-year electricity vs RON95 fuel savings & EV maintenance savings
 * - Residual-value-adjusted monthly corporate operating lease per vehicle
 */
export function computeFleetLeasingRoi(
  spec: ComputedBuildSpec,
  evEnergyKwhPer100Km: number,
  input: FleetLeasingInput,
): FleetLeasingResult {
  const fleetSize = Math.max(1, Math.min(20, Math.round(input.fleetSize)));
  const leaseTermMonths = input.leaseTermMonths;
  const volumeDiscountPct = getCorporateVolumeDiscountPct(fleetSize);

  const unitMsrpVnd = spec.totalPriceVnd;
  const discountedUnitPriceVnd = Math.round(unitMsrpVnd * (1 - volumeDiscountPct / 100));
  const fleetGrossCapexVnd = discountedUnitPriceVnd * fleetSize;

  // Per-vehicle 5-year Vietnam EV vs Petrol TCO
  const singleTco = computeFiveYearTco(discountedUnitPriceVnd, {
    annualKm: input.annualKmPerVehicle,
    electricityVndPerKwh: input.electricityVndPerKwh,
    petrolVndPerLiter: input.petrolVndPerLiter,
    petrolLPer100Km: spec.model.comparablePetrolLPer100Km,
    comparablePetrolPriceVnd: spec.model.comparablePetrolPriceVnd,
    evEnergyKwhPer100Km,
    applyVnEvTaxExemption: input.applyVnEvTaxExemption,
    registrationTaxRatePct: input.registrationTaxRatePct,
  });

  // Operating lease structure: residual value scales by lease tenure
  const residualPctMap: Record<FleetLeasingInput['leaseTermMonths'], number> = {
    24: 0.62,
    36: 0.52,
    48: 0.43,
    60: 0.35,
  };
  const residualValueVnd = Math.round(discountedUnitPriceVnd * residualPctMap[leaseTermMonths]);

  // Corporate EV green finance rate ~6.8% APR (money factor = APR / 2400)
  const moneyFactor = 6.8 / 2400;
  const monthlyDepreciation = (discountedUnitPriceVnd - residualValueVnd) / leaseTermMonths;
  const monthlyFinanceFee = (discountedUnitPriceVnd + residualValueVnd) * moneyFactor;
  // Corporate service + telematics package (1.8M VND/mo per EV)
  const monthlyFleetService = 1_800_000;

  const monthlyLeasePerVehicleVnd = Math.round(
    monthlyDepreciation + monthlyFinanceFee + monthlyFleetService,
  );
  const totalFleetMonthlyLeaseVnd = monthlyLeasePerVehicleVnd * fleetSize;

  const monthlyOperatingSavingsPerCar = Math.round(
    (singleTco.fuelSaved5YrVnd + singleTco.maintenanceSaved5YrVnd) / 60,
  );
  const effectiveNetMonthlyLeasePerVehicleVnd = Math.max(
    0,
    monthlyLeasePerVehicleVnd - monthlyOperatingSavingsPerCar,
  );

  const fleetRegFeeSavedVnd = singleTco.registrationFeeSavedVnd * fleetSize;
  const fleetFuelSaved5YrVnd = singleTco.fuelSaved5YrVnd * fleetSize;
  const fleetMaintenanceSaved5YrVnd = singleTco.maintenanceSaved5YrVnd * fleetSize;
  const fleetTotal5YrSavingsVnd = singleTco.netSavings5YrVnd * fleetSize;
  const fleetCo2Avoided5YrTonnes = Number((singleTco.co2AvoidedTonnes * fleetSize).toFixed(1));

  return {
    fleetSize,
    leaseTermMonths,
    volumeDiscountPct,
    unitMsrpVnd,
    discountedUnitPriceVnd,
    fleetGrossCapexVnd,
    monthlyLeasePerVehicleVnd,
    totalFleetMonthlyLeaseVnd,
    effectiveNetMonthlyLeasePerVehicleVnd,
    fleetRegFeeSavedVnd,
    fleetFuelSaved5YrVnd,
    fleetMaintenanceSaved5YrVnd,
    fleetTotal5YrSavingsVnd,
    fleetCo2Avoided5YrTonnes,
    ev5YrTotalCostVnd: singleTco.evTotal5YrVnd * fleetSize,
    petrol5YrTotalCostVnd: singleTco.petrolTotal5YrVnd * fleetSize,
  };
}

/**
 * Generates a UTF-8 BOM JSON Spec & Corporate Fleet Quote Sheet for 1-click download.
 */
export function generateSpecQuoteJson(
  spec: ComputedBuildSpec,
  physics: RangePhysicsResult,
  tco: TcoResult,
  fleet: FleetLeasingResult,
): string {
  const payload = {
    schemaVersion: '3.0.0',
    brand: 'VELOX EV MOTORS',
    generatedAtIso: new Date().toISOString(),
    buildCode: spec.buildCode,
    vehicle: {
      model: spec.model.name,
      code: spec.model.code,
      drivetrain: spec.model.drivetrainEn,
      battery: spec.model.batteryChemistryEn,
      powerKw: spec.model.powerKw,
      horsepower: spec.model.horsepower,
      torqueNm: spec.model.torqueNm,
      zeroToHundredSec: spec.zeroToHundredSec,
      wltpRangeKm: spec.wltpRangeKm,
      effectiveCd: spec.effectiveCd,
      effectiveWeightKg: spec.effectiveWeightKg,
    },
    configuration: {
      exteriorPaint: spec.paint.nameEn,
      aeroPackage: spec.aeroPackage.nameEn,
      forgedWheels: spec.rim.nameEn,
      wheelStyle: spec.wheelStyle.nameEn,
      brakeCalipers: spec.caliper.nameEn,
      interiorTrim: spec.interior.nameEn,
      autonomousPilotFsd: spec.autonomousFsd,
      optionsPriceVnd: spec.optionsPriceVnd,
      totalPriceVnd: spec.totalPriceVnd,
      totalPriceUsd: spec.totalPriceUsd,
    },
    realWorldTelemetry: {
      realWorldRangeKm: physics.realWorldRangeKm,
      consumptionWhPerKm: physics.consumptionWhPerKm,
      usableBatteryKwh: physics.usableBatteryKwh,
    },
    ownership5YrSingle: {
      netSavings5YrVnd: tco.netSavings5YrVnd,
      registrationFeeSavedVnd: tco.registrationFeeSavedVnd,
      fuelSaved5YrVnd: tco.fuelSaved5YrVnd,
      maintenanceSaved5YrVnd: tco.maintenanceSaved5YrVnd,
      co2AvoidedTonnes: tco.co2AvoidedTonnes,
    },
    corporateFleetQuote: {
      fleetSize: fleet.fleetSize,
      leaseTermMonths: fleet.leaseTermMonths,
      volumeDiscountPct: fleet.volumeDiscountPct,
      discountedUnitPriceVnd: fleet.discountedUnitPriceVnd,
      fleetGrossCapexVnd: fleet.fleetGrossCapexVnd,
      monthlyLeasePerVehicleVnd: fleet.monthlyLeasePerVehicleVnd,
      totalFleetMonthlyLeaseVnd: fleet.totalFleetMonthlyLeaseVnd,
      effectiveNetMonthlyLeasePerVehicleVnd: fleet.effectiveNetMonthlyLeasePerVehicleVnd,
      fleetRegFeeSavedVnd: fleet.fleetRegFeeSavedVnd,
      fleetFuelSaved5YrVnd: fleet.fleetFuelSaved5YrVnd,
      fleetMaintenanceSaved5YrVnd: fleet.fleetMaintenanceSaved5YrVnd,
      fleetTotal5YrSavingsVnd: fleet.fleetTotal5YrSavingsVnd,
      fleetCo2Avoided5YrTonnes: fleet.fleetCo2Avoided5YrTonnes,
    },
    priorityDepositBeneficiary: {
      bankName: VIETQR_ACCOUNT.bankName,
      bankBin: VIETQR_ACCOUNT.bankBin,
      accountNumber: VIETQR_ACCOUNT.accountNumber,
      accountHolder: VIETQR_ACCOUNT.accountHolder,
      depositPerVehicleVnd: spec.depositVnd,
    },
  };

  return `\uFEFF${JSON.stringify(payload, null, 2)}`;
}

/**
 * Generates a UTF-8 BOM CSV Corporate Fleet & Spec Quote Sheet for Excel / Vietnam accounting.
 */
export function generateFleetQuoteCsv(
  spec: ComputedBuildSpec,
  physics: RangePhysicsResult,
  fleet: FleetLeasingResult,
): string {
  const rows: Array<[string, string]> = [
    ['Build Code', spec.buildCode],
    ['Model', spec.model.name],
    ['Exterior Paint', spec.paint.nameEn],
    ['Forged Wheels', spec.rim.nameEn],
    ['Brake Calipers', spec.caliper.nameEn],
    ['Interior Trim', spec.interior.nameEn],
    ['Autonomous Pilot L3+ FSD', spec.autonomousFsd ? 'Included' : 'Not Selected'],
    ['Unit MSRP (VND)', String(fleet.unitMsrpVnd)],
    ['Fleet Size (Vehicles)', String(fleet.fleetSize)],
    ['Corporate Volume Discount (%)', `${fleet.volumeDiscountPct}%`],
    ['Discounted Unit Price (VND)', String(fleet.discountedUnitPriceVnd)],
    ['Fleet Gross Capex (VND)', String(fleet.fleetGrossCapexVnd)],
    ['Lease Term (Months)', String(fleet.leaseTermMonths)],
    ['Monthly Lease Per Vehicle (VND)', String(fleet.monthlyLeasePerVehicleVnd)],
    ['Total Fleet Monthly Lease (VND)', String(fleet.totalFleetMonthlyLeaseVnd)],
    ['Net Effective Monthly Lease After Fuel Savings (VND)', String(fleet.effectiveNetMonthlyLeasePerVehicleVnd)],
    ['Vietnam 0% EV Registration Fee Saved (VND)', String(fleet.fleetRegFeeSavedVnd)],
    ['5-Year Electricity vs RON95 Savings (VND)', String(fleet.fleetFuelSaved5YrVnd)],
    ['5-Year EV Maintenance Savings (VND)', String(fleet.fleetMaintenanceSaved5YrVnd)],
    ['Total 5-Year Corporate Fleet Savings (VND)', String(fleet.fleetTotal5YrSavingsVnd)],
    ['5-Year Fleet CO2 Avoided (Tonnes)', String(fleet.fleetCo2Avoided5YrTonnes)],
    ['Simulated Real-World Range (km)', String(physics.realWorldRangeKm)],
    ['Deposit Bank Beneficiary', `${VIETQR_ACCOUNT.bankName} (${VIETQR_ACCOUNT.bankBin}) - ${VIETQR_ACCOUNT.accountNumber} - ${VIETQR_ACCOUNT.accountHolder}`],
  ];

  const body = [
    'Fleet Quote Metric,Value',
    ...rows.map(([k, v]) => `"${k.replace(/"/g, '""')}","${v.replace(/"/g, '""')}"`),
  ].join('\r\n');

  return `\uFEFF${body}`;
}
