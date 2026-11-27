import { VND_PER_USD } from '../data/veloxCatalog';
import {
  computeCorporateTaxShield,
  DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
} from './corporateTaxShieldEngine';
import { computeBuildSpec } from './evPhysics';
import { computeAeroTelemetry } from './launchControl';
import type {
  BuildComparePresetId,
  BuildCompareSnapshot,
  BuildComparisonResult,
  BuildConfig,
  CompareWinner,
} from '../types/velox';

export interface BuildComparePresetSpec {
  id: BuildComparePresetId;
  nameEn: string;
  nameVi: string;
  config: BuildConfig;
}

export const BUILD_COMPARE_PRESETS: Record<BuildComparePresetId, BuildComparePresetSpec> = {
  'gt-cobalt': {
    id: 'gt-cobalt',
    nameEn: 'Grand Touring Nordic Cobalt',
    nameVi: 'Grand Touring Xanh Cobalt Bắc Âu',
    config: {
      modelId: 'gt9',
      paintId: 'cobalt',
      rimSize: 20,
      aeroPackageId: 'gt-standard',
      wheelStyleId: 'aero-blade',
      caliperId: 'gold',
      interiorId: 'nappa',
      autonomousFsd: true,
    },
  },
  'apex-carbon': {
    id: 'apex-carbon',
    nameEn: 'Track-Ready Forged Carbon Apex-R',
    nameVi: 'Đường Đua Forged Carbon Apex-R',
    config: {
      modelId: 'gt9',
      paintId: 'magma',
      rimSize: 21,
      aeroPackageId: 'forged-carbon',
      wheelStyleId: 'track-mesh',
      caliperId: 'red',
      interiorId: 'nappa',
      autonomousFsd: false,
    },
  },
  'crossx-exec': {
    id: 'crossx-exec',
    nameEn: 'Cross-X Alpine Executive',
    nameVi: 'Cross-X Doanh Nhân Alpine',
    config: {
      modelId: 'crossx',
      paintId: 'glacier',
      rimSize: 20,
      aeroPackageId: 'gt-standard',
      wheelStyleId: 'aero-blade',
      caliperId: 'obsidian',
      interiorId: 'chalk',
      autonomousFsd: true,
    },
  },
  'urban-kinetic': {
    id: 'urban-kinetic',
    nameEn: 'Urban-S Kinetic Sprint',
    nameVi: 'Urban-S Đô Thị Kinetic',
    config: {
      modelId: 'urbans',
      paintId: 'lime',
      rimSize: 19,
      aeroPackageId: 'gt-standard',
      wheelStyleId: 'aero-blade',
      caliperId: 'lime',
      interiorId: 'weavetek',
      autonomousFsd: false,
    },
  },
};

export const BUILD_COMPARE_PRESET_LIST: BuildComparePresetSpec[] = [
  BUILD_COMPARE_PRESETS['gt-cobalt'],
  BUILD_COMPARE_PRESETS['apex-carbon'],
  BUILD_COMPARE_PRESETS['crossx-exec'],
  BUILD_COMPARE_PRESETS['urban-kinetic'],
];

function computeMonthlyLease5YrVnd(priceVnd: number): number {
  const months = 60;
  const residualVnd = Math.round(priceVnd * 0.35);
  const moneyFactor = 6.8 / 2400;
  const monthlyDepr = (priceVnd - residualVnd) / months;
  const monthlyFinance = (priceVnd + residualVnd) * moneyFactor;
  const monthlyFleetTelematics = 1_800_000;
  return Math.round(monthlyDepr + monthlyFinance + monthlyFleetTelematics);
}

function buildSnapshot(
  config: BuildConfig,
  label: string,
  referenceSpeedKmh: number,
  corporateCitRatePct: number,
): BuildCompareSnapshot {
  const spec = computeBuildSpec(config);
  const aero = computeAeroTelemetry(spec, referenceSpeedKmh, true, 26);
  const monthlyLease5YrVnd = computeMonthlyLease5YrVnd(spec.totalPriceVnd);
  const monthlyLease5YrUsd = Math.round(monthlyLease5YrVnd / VND_PER_USD);

  const taxShield = computeCorporateTaxShield(spec, {
    ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
    fleetSize: 1,
    corporateCitRatePct,
  });

  const corporateCitNet5YrVnd = taxShield.corporateCitOption.fiveYearNetEffectiveCostVnd;
  const corporateCitNet5YrUsd = Math.round(corporateCitNet5YrVnd / VND_PER_USD);

  return {
    label,
    config: { ...config },
    spec,
    downforceAt200Kg: aero.downforceKg,
    monthlyLease5YrVnd,
    monthlyLease5YrUsd,
    corporateCitNet5YrVnd,
    corporateCitNet5YrUsd,
    corporateCitTaxShieldVnd: taxShield.corporateCitOption.totalCitTaxShieldVnd,
  };
}

function pickLowerWinner(a: number, b: number, epsilon = 0): CompareWinner {
  if (Math.abs(a - b) <= epsilon) return 'tie';
  return a < b ? 'A' : 'B';
}

function pickHigherWinner(a: number, b: number, epsilon = 0): CompareWinner {
  if (Math.abs(a - b) <= epsilon) return 'tie';
  return a > b ? 'A' : 'B';
}

/**
 * Deterministic Dual-Spec Side-by-Side Vehicle Build Comparator.
 * Computes exact deltas (Spec B minus Spec A) across configured price, curb weight,
 * active aero downforce @ 200 km/h, WLTP range, 0-100 sprint, drag coefficient,
 * 5-year monthly green lease, and Corporate CIT 20% 5-year net effective cost.
 */
export function compareVehicleBuilds(
  configA: BuildConfig,
  configB: BuildConfig,
  options?: {
    labelA?: string;
    labelB?: string;
    referenceSpeedKmh?: number;
    corporateCitRatePct?: number;
  },
): BuildComparisonResult {
  const referenceSpeedKmh = Math.max(80, Math.min(285, options?.referenceSpeedKmh ?? 200));
  const corporateCitRatePct = Math.max(0, Math.min(35, options?.corporateCitRatePct ?? 20));

  const specA = buildSnapshot(
    configA,
    options?.labelA ?? 'Spec A',
    referenceSpeedKmh,
    corporateCitRatePct,
  );
  const specB = buildSnapshot(
    configB,
    options?.labelB ?? 'Spec B',
    referenceSpeedKmh,
    corporateCitRatePct,
  );

  const deltas = {
    priceDeltaVnd: specB.spec.totalPriceVnd - specA.spec.totalPriceVnd,
    priceDeltaUsd: specB.spec.totalPriceUsd - specA.spec.totalPriceUsd,
    weightDeltaKg: specB.spec.effectiveWeightKg - specA.spec.effectiveWeightKg,
    downforceDeltaKg: specB.downforceAt200Kg - specA.downforceAt200Kg,
    effectiveCdDelta: Number((specB.spec.effectiveCd - specA.spec.effectiveCd).toFixed(3)),
    wltpRangeDeltaKm: specB.spec.wltpRangeKm - specA.spec.wltpRangeKm,
    zeroToHundredDeltaSec: Number(
      (specB.spec.zeroToHundredSec - specA.spec.zeroToHundredSec).toFixed(2),
    ),
    monthlyLeaseDeltaVnd: specB.monthlyLease5YrVnd - specA.monthlyLease5YrVnd,
    corporateCitNetDeltaVnd: specB.corporateCitNet5YrVnd - specA.corporateCitNet5YrVnd,
  };

  const priceWinner = pickLowerWinner(specA.spec.totalPriceVnd, specB.spec.totalPriceVnd);
  const weightWinner = pickLowerWinner(
    specA.spec.effectiveWeightKg,
    specB.spec.effectiveWeightKg,
  );
  const downforceWinner = pickHigherWinner(specA.downforceAt200Kg, specB.downforceAt200Kg);
  const rangeWinner = pickHigherWinner(specA.spec.wltpRangeKm, specB.spec.wltpRangeKm);
  const sprintWinner = pickLowerWinner(
    specA.spec.zeroToHundredSec,
    specB.spec.zeroToHundredSec,
    0.005,
  );
  const leaseWinner = pickLowerWinner(specA.monthlyLease5YrVnd, specB.monthlyLease5YrVnd);
  const corporateCitWinner = pickLowerWinner(
    specA.corporateCitNet5YrVnd,
    specB.corporateCitNet5YrVnd,
  );

  const allWinners: CompareWinner[] = [
    priceWinner,
    weightWinner,
    downforceWinner,
    rangeWinner,
    sprintWinner,
    leaseWinner,
    corporateCitWinner,
  ];

  const aAdvantageCount = allWinners.filter((w) => w === 'A').length;
  const bAdvantageCount = allWinners.filter((w) => w === 'B').length;
  const tieCount = allWinners.filter((w) => w === 'tie').length;

  return {
    specA,
    specB,
    deltas,
    winners: {
      priceWinner,
      weightWinner,
      downforceWinner,
      rangeWinner,
      sprintWinner,
      leaseWinner,
      corporateCitWinner,
      aAdvantageCount,
      bAdvantageCount,
      tieCount,
    },
    referenceSpeedKmh,
    corporateCitRatePct,
  };
}
