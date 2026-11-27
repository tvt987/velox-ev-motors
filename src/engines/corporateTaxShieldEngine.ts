import { getCorporateVolumeDiscountPct } from './fleetLeasingEngine';
import type {
  ComputedBuildSpec,
  CorporateTaxShieldInput,
  CorporateTaxShieldResult,
  OwnershipOptionBreakdown,
  OwnershipStructureId,
} from '../types/velox';

export const ICE_LUXURY_BENCHMARK_NAME = 'Porsche Panamera (ICE Luxury)';
export const ICE_LUXURY_BENCHMARK_PRICE_VND = 9_800_000_000;
const ICE_LUXURY_FUEL_L_PER_100KM = 12.8;
const YEARS = 5;
const MONTHS = 60;

export const DEFAULT_CORPORATE_TAX_SHIELD_INPUT: CorporateTaxShieldInput = {
  fleetSize: 1,
  iceReferencePriceVnd: ICE_LUXURY_BENCHMARK_PRICE_VND,
  annualKm: 20_000,
  electricityVndPerKwh: 3_200,
  petrolVndPerLiter: 23_500,
  evEnergyKwhPer100Km: 18.5,
  applyVnEvTaxExemption: true,
  registrationTaxRatePct: 10,
  corporateCitRatePct: 20,
};

/**
 * Corporate Fleet Tax-Shield & Ownership TCO Comparator:
 * Compares Cash Purchase vs 5-Year Operating Lease vs Corporate CIT 20% Depreciation Purchase
 * alongside Vietnam 0% EV Registration Fee advantage vs 9.8B VND Porsche Panamera ICE equivalent.
 */
export function computeCorporateTaxShield(
  spec: ComputedBuildSpec,
  input: CorporateTaxShieldInput,
): CorporateTaxShieldResult {
  const fleetSize = Math.max(1, Math.min(20, Math.round(input.fleetSize)));
  const annualKm = Math.max(5_000, Math.min(120_000, Math.round(input.annualKm)));
  const regRate = Math.max(0, Math.min(20, input.registrationTaxRatePct)) / 100;
  const citRate = Math.max(0, Math.min(35, input.corporateCitRatePct)) / 100;
  const iceUnitPrice = Math.max(1_000_000_000, Math.round(input.iceReferencePriceVnd));

  const volumeDiscountPct = getCorporateVolumeDiscountPct(fleetSize);
  const unitMsrpVnd = spec.totalPriceVnd;
  const discountedUnitPriceVnd = Math.round(unitMsrpVnd * (1 - volumeDiscountPct / 100));

  // Fleet Capex & Registration Fees (Vietnam 0% BEV vs 10% ICE Luxury Registration Fee)
  const evFleetCapexVnd = discountedUnitPriceVnd * fleetSize;
  const evRegistrationFeeVnd = input.applyVnEvTaxExemption
    ? 0
    : Math.round(evFleetCapexVnd * regRate);

  const iceFleetCapexVnd = iceUnitPrice * fleetSize;
  const iceRegistrationFee5YrVnd = Math.round(iceFleetCapexVnd * regRate);
  const vnEvRegFeeAdvantageVnd = iceRegistrationFee5YrVnd - evRegistrationFeeVnd;

  // 5-Year Energy / Fuel & Scheduled Maintenance
  const annualEvKwhPerCar = (annualKm / 100) * Math.max(10, input.evEnergyKwhPer100Km) * 1.08;
  const evEnergy5YrVnd = Math.round(annualEvKwhPerCar * input.electricityVndPerKwh) * YEARS * fleetSize;
  const evMaint5YrVnd =
    Math.round(3_600_000 + (annualKm / 20_000) * 1_400_000) * YEARS * fleetSize;
  const evOperating5YrVnd = evEnergy5YrVnd + evMaint5YrVnd;

  const annualIceLitersPerCar = (annualKm / 100) * ICE_LUXURY_FUEL_L_PER_100KM;
  const iceFuel5YrVnd = Math.round(annualIceLitersPerCar * input.petrolVndPerLiter) * YEARS * fleetSize;
  // Luxury European ICE maintenance (Porsche Panamera 5-yr oil/PDK/brakes/tires)
  const iceMaint5YrVnd =
    Math.round(36_000_000 + (annualKm / 20_000) * 14_000_000) * YEARS * fleetSize;
  const iceOperating5YrVnd = iceFuel5YrVnd + iceMaint5YrVnd;

  // 5-Year Residual Values (800V Solid-State EV 48% vs Luxury ICE 42%)
  const evResidual5YrVnd = Math.round(evFleetCapexVnd * 0.48);
  const iceResidual5YrVnd = Math.round(iceFleetCapexVnd * 0.42);

  // ICE Luxury Benchmark (Porsche Panamera 9.8B VND x Fleet)
  const iceTotalGross5YrVnd = iceFleetCapexVnd + iceRegistrationFee5YrVnd + iceOperating5YrVnd;
  const iceNetEffectiveCost5YrVnd = iceTotalGross5YrVnd - iceResidual5YrVnd;
  const iceMonthlyNetCashflowVnd = Math.round(iceNetEffectiveCost5YrVnd / MONTHS);

  // Option 1: Cash Purchase (Personal / Non-CIT Shielded)
  const cashUpfront = evFleetCapexVnd + evRegistrationFeeVnd;
  const cashGross5Yr = cashUpfront + evOperating5YrVnd;
  const cashNetEffective5Yr = cashGross5Yr - evResidual5YrVnd;
  const cashOption: OwnershipOptionBreakdown = {
    structureId: 'cash',
    upfrontCashOutflowVnd: cashUpfront,
    fiveYearGrossOutflowVnd: cashGross5Yr,
    vnEvRegFeeSavedVnd: vnEvRegFeeAdvantageVnd,
    citDepreciationTaxShieldVnd: 0,
    citOperatingTaxShieldVnd: 0,
    totalCitTaxShieldVnd: 0,
    estimatedResidualValue5YrVnd: evResidual5YrVnd,
    fiveYearNetEffectiveCostVnd: cashNetEffective5Yr,
    monthlyNetCashflowVnd: Math.round(cashNetEffective5Yr / MONTHS),
    savingsVsIceBenchmarkVnd: iceNetEffectiveCost5YrVnd - cashNetEffective5Yr,
  };

  // Option 2: 5-Year Corporate Operating Lease (60m @ 6.8% EV Green Finance, 35% Residual, 100% OpEx CIT Deductible)
  const leaseResidualPerCar = Math.round(discountedUnitPriceVnd * 0.35);
  const moneyFactor = 6.8 / 2400;
  const monthlyDepr = (discountedUnitPriceVnd - leaseResidualPerCar) / MONTHS;
  const monthlyFinance = (discountedUnitPriceVnd + leaseResidualPerCar) * moneyFactor;
  const monthlyFleetTelematics = 1_800_000;
  const monthlyLeasePerCar = Math.round(monthlyDepr + monthlyFinance + monthlyFleetTelematics);
  const totalLeasePayments5Yr = monthlyLeasePerCar * MONTHS * fleetSize;
  const leaseUpfrontDeposit = monthlyLeasePerCar * 2 * fleetSize; // 2-month security/first rental deposit
  const leaseGross5Yr = totalLeasePayments5Yr + evOperating5YrVnd;
  // Operating lease rentals + operating energy/service are fully tax-deductible under CIT 20%
  const leaseRentalTaxShield = Math.round(totalLeasePayments5Yr * citRate);
  const leaseOpTaxShield = Math.round(evOperating5YrVnd * citRate);
  const leaseTotalTaxShield = leaseRentalTaxShield + leaseOpTaxShield;
  const leaseNetEffective5Yr = leaseGross5Yr - leaseTotalTaxShield;

  const leaseOption: OwnershipOptionBreakdown = {
    structureId: 'lease-5yr',
    upfrontCashOutflowVnd: leaseUpfrontDeposit,
    fiveYearGrossOutflowVnd: leaseGross5Yr,
    vnEvRegFeeSavedVnd: vnEvRegFeeAdvantageVnd,
    citDepreciationTaxShieldVnd: leaseRentalTaxShield,
    citOperatingTaxShieldVnd: leaseOpTaxShield,
    totalCitTaxShieldVnd: leaseTotalTaxShield,
    estimatedResidualValue5YrVnd: 0, // Returned to lessor at end of 60-month operating lease
    fiveYearNetEffectiveCostVnd: leaseNetEffective5Yr,
    monthlyNetCashflowVnd: Math.round(leaseNetEffective5Yr / MONTHS),
    savingsVsIceBenchmarkVnd: iceNetEffectiveCost5YrVnd - leaseNetEffective5Yr,
  };

  // Option 3: Corporate CIT 20% Straight-Line 5-Year Asset Depreciation Purchase
  const depreciableAssetBase = evFleetCapexVnd + evRegistrationFeeVnd;
  const annualCorporateDepreciationVnd = Math.round(depreciableAssetBase / YEARS);
  const citDepreciationTaxShieldVnd = Math.round(depreciableAssetBase * citRate);
  const citOperatingTaxShieldVnd = Math.round(evOperating5YrVnd * citRate);
  const totalCorporateCitShield = citDepreciationTaxShieldVnd + citOperatingTaxShieldVnd;
  const corporateNetEffective5Yr =
    depreciableAssetBase + evOperating5YrVnd - totalCorporateCitShield - evResidual5YrVnd;

  const corporateCitOption: OwnershipOptionBreakdown = {
    structureId: 'corporate-cit',
    upfrontCashOutflowVnd: depreciableAssetBase,
    fiveYearGrossOutflowVnd: depreciableAssetBase + evOperating5YrVnd,
    vnEvRegFeeSavedVnd: vnEvRegFeeAdvantageVnd,
    citDepreciationTaxShieldVnd,
    citOperatingTaxShieldVnd,
    totalCitTaxShieldVnd: totalCorporateCitShield,
    estimatedResidualValue5YrVnd: evResidual5YrVnd,
    fiveYearNetEffectiveCostVnd: corporateNetEffective5Yr,
    monthlyNetCashflowVnd: Math.round(corporateNetEffective5Yr / MONTHS),
    savingsVsIceBenchmarkVnd: iceNetEffectiveCost5YrVnd - corporateNetEffective5Yr,
  };

  const candidates: OwnershipOptionBreakdown[] = [cashOption, leaseOption, corporateCitOption];
  candidates.sort((a, b) => a.fiveYearNetEffectiveCostVnd - b.fiveYearNetEffectiveCostVnd);
  const recommendedStructure: OwnershipStructureId = candidates[0].structureId;

  return {
    fleetSize,
    volumeDiscountPct,
    unitMsrpVnd,
    discountedUnitPriceVnd,
    iceReferenceName: ICE_LUXURY_BENCHMARK_NAME,
    iceReferenceUnitPriceVnd: iceUnitPrice,
    iceTotalGross5YrVnd,
    iceRegistrationFee5YrVnd,
    iceNetEffectiveCost5YrVnd,
    iceMonthlyNetCashflowVnd,
    evRegistrationFeeVnd,
    vnEvRegFeeAdvantageVnd,
    annualCorporateDepreciationVnd,
    cashOption,
    leaseOption,
    corporateCitOption,
    recommendedStructure,
  };
}
