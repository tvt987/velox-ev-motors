import type {
  TradeInCondition,
  TradeInInput,
  TradeInValuationResult,
  TradeInVehicleId,
  TradeInVehicleSpec,
} from '../types/velox';

export const TRADE_IN_REFERENCE_YEAR = 2026;
export const TRADE_IN_YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019] as const;
export const VELOX_TRADE_IN_LOYALTY_BONUS_VND = 30_000_000;

export const TRADE_IN_VEHICLES: TradeInVehicleSpec[] = [
  {
    id: 'merc-c300',
    name: 'Mercedes C300 AMG',
    brand: 'Mercedes-Benz',
    segmentEn: 'Luxury Sport Sedan',
    segmentVi: 'Sedan Thể Thao Hạng Sang',
    referenceMsrpVnd: 2_099_000_000,
    year1Retention: 0.84,
    annualDecay: 0.082,
  },
  {
    id: 'bmw-320i',
    name: 'BMW 320i M-Sport',
    brand: 'BMW',
    segmentEn: 'Executive Sport Sedan',
    segmentVi: 'Sedan Hạng Sang Thể Thao',
    referenceMsrpVnd: 1_789_000_000,
    year1Retention: 0.83,
    annualDecay: 0.085,
  },
  {
    id: 'vf8-plus',
    name: 'VinFast VF8 Plus',
    brand: 'VinFast',
    segmentEn: 'Mid-Size Electric SUV',
    segmentVi: 'SUV Điện Cỡ Trung',
    referenceMsrpVnd: 1_359_000_000,
    year1Retention: 0.80,
    annualDecay: 0.088,
  },
  {
    id: 'camry-25q',
    name: 'Toyota Camry 2.5Q',
    brand: 'Toyota',
    segmentEn: 'Flagship D-Segment Sedan',
    segmentVi: 'Sedan Hạng D Đầu Bảng',
    referenceMsrpVnd: 1_460_000_000,
    year1Retention: 0.89,
    annualDecay: 0.058,
  },
  {
    id: 'cx5-sig',
    name: 'Mazda CX-5 Signature',
    brand: 'Mazda',
    segmentEn: 'Compact Touring Crossover',
    segmentVi: 'Crossover Đô Thị Cao Cấp',
    referenceMsrpVnd: 979_000_000,
    year1Retention: 0.87,
    annualDecay: 0.068,
  },
  {
    id: 'crv-hybrid',
    name: 'Honda CR-V Hybrid',
    brand: 'Honda',
    segmentEn: 'Hybrid Family SUV',
    segmentVi: 'SUV Gia Đình Hybrid e:HEV',
    referenceMsrpVnd: 1_259_000_000,
    year1Retention: 0.88,
    annualDecay: 0.062,
  },
];

export const DEFAULT_TRADE_IN_INPUT: TradeInInput = {
  enabled: true,
  vehicleId: 'merc-c300',
  modelYear: 2023,
  odometerKm: 28_000,
  condition: 'good',
};

const CONDITION_DELTA_FACTOR: Record<TradeInCondition, number> = {
  excellent: 0.06,
  good: 0.0,
  fair: -0.12,
};

export function getTradeInVehicle(vehicleId: TradeInVehicleId): TradeInVehicleSpec {
  return (
    TRADE_IN_VEHICLES.find((v) => v.id === vehicleId) ?? TRADE_IN_VEHICLES[0]
  );
}

/**
 * Transparent Vietnam market trade-in valuation engine with instant deduction against Velox price.
 */
export function evaluateTradeIn(
  input: TradeInInput,
  veloxConfiguredPriceVnd: number,
): TradeInValuationResult {
  const vehicle = getTradeInVehicle(input.vehicleId);
  const clampedYear = Math.max(2019, Math.min(2025, Math.round(input.modelYear)));
  const clampedOdo = Math.max(1_000, Math.min(250_000, Math.round(input.odometerKm)));

  const ageYears = Math.max(1, TRADE_IN_REFERENCE_YEAR - clampedYear);
  const expectedOdometerKm = ageYears * 12_000;

  // Multiplicative age retention curve grounded in Vietnam pre-owned luxury resale indices
  const retentionMultiplier = Math.max(
    0.34,
    vehicle.year1Retention * Math.pow(1 - vehicle.annualDecay, ageYears - 1),
  );
  const baseMarketValueVnd =
    Math.round((vehicle.referenceMsrpVnd * retentionMultiplier) / 1_000_000) * 1_000_000;

  // Odometer adjustment vs expected 12,000 km/yr baseline (capped -22% to +5%)
  const kmDelta = expectedOdometerKm - clampedOdo;
  const rawMileageFactor = (kmDelta / 10_000) * 0.016;
  const clampedMileageFactor = Math.max(-0.22, Math.min(0.05, rawMileageFactor));
  const mileageAdjustmentVnd =
    Math.round((baseMarketValueVnd * clampedMileageFactor) / 1_000_000) * 1_000_000;

  // Condition adjustment relative to base market value
  const condFactor = CONDITION_DELTA_FACTOR[input.condition];
  const conditionAdjustmentVnd =
    Math.round((baseMarketValueVnd * condFactor) / 1_000_000) * 1_000_000;

  const veloxUpgradeBonusVnd = VELOX_TRADE_IN_LOYALTY_BONUS_VND;

  const rawEstimate =
    baseMarketValueVnd + mileageAdjustmentVnd + conditionAdjustmentVnd + veloxUpgradeBonusVnd;

  const floorVnd = Math.round((vehicle.referenceMsrpVnd * 0.25) / 1_000_000) * 1_000_000;
  const ceilingVnd = Math.round((vehicle.referenceMsrpVnd * 0.92) / 1_000_000) * 1_000_000;
  const estimatedTradeInValueVnd = Math.max(floorVnd, Math.min(ceilingVnd, rawEstimate));

  const appliedTradeInCreditVnd = input.enabled
    ? Math.min(veloxConfiguredPriceVnd, estimatedTradeInValueVnd)
    : 0;

  const netVeloxPayableVnd = Math.max(0, veloxConfiguredPriceVnd - appliedTradeInCreditVnd);
  const equityCoversPct =
    veloxConfiguredPriceVnd > 0
      ? Number(((appliedTradeInCreditVnd / veloxConfiguredPriceVnd) * 100).toFixed(1))
      : 0;
  const retentionPct = Number(
    ((estimatedTradeInValueVnd / vehicle.referenceMsrpVnd) * 100).toFixed(1),
  );

  return {
    vehicle,
    enabled: input.enabled,
    ageYears,
    expectedOdometerKm,
    baseMarketValueVnd,
    mileageAdjustmentVnd,
    conditionAdjustmentVnd,
    veloxUpgradeBonusVnd,
    estimatedTradeInValueVnd,
    appliedTradeInCreditVnd,
    netVeloxPayableVnd,
    equityCoversPct,
    retentionPct,
  };
}
