import { describe, expect, it } from 'vitest';
import {
  AERO_PACKAGE_LIST,
  AERO_PACKAGE_OPTIONS,
  DEFAULT_BUILD_CONFIG,
  WHEEL_STYLE_LIST,
  WHEEL_STYLE_OPTIONS,
} from '../../data/veloxCatalog';
import { generateBuildMarkdown, generateBuildSpecCsv } from '../bookingEngine';
import {
  computeCorporateTaxShield,
  DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
  ICE_LUXURY_BENCHMARK_PRICE_VND,
} from '../corporateTaxShieldEngine';
import { computeBuildSpec, computeFiveYearTco, simulateRealWorldRange } from '../evPhysics';
import {
  computeFleetLeasingRoi,
  DEFAULT_FLEET_LEASING_INPUT,
  generateSpecQuoteJson,
} from '../fleetLeasingEngine';
import {
  DEFAULT_GHOST_TELEMETRY_INPUT,
  formatTimeDelta,
  GHOST_CIRCUIT_LIST,
  GHOST_COMPETITOR_LIST,
  simulateGhostTelemetry,
  TIRE_COMPOUND_LIST,
} from '../ghostTelemetryEngine';
import { computeAeroTelemetry, simulateLaunchControlRun } from '../launchControl';

describe('v5.0 Aero Package & Forged Wheel Style Atelier Engine', () => {
  it('defines both Grand Touring Standard and Forged Satin Carbon Aero Kit packages', () => {
    expect(AERO_PACKAGE_LIST).toHaveLength(2);
    expect(AERO_PACKAGE_LIST.map((a) => a.nameEn)).toEqual([
      'Grand Touring Standard',
      'Forged Satin Carbon Aero Kit',
    ]);
    expect(AERO_PACKAGE_OPTIONS['gt-standard'].priceDeltaVnd).toBe(0);
    expect(AERO_PACKAGE_OPTIONS['forged-carbon'].priceDeltaVnd).toBe(125_000_000);
    expect(AERO_PACKAGE_OPTIONS['forged-carbon'].weightDeltaKg).toBeLessThan(0);
    expect(AERO_PACKAGE_OPTIONS['forged-carbon'].downforceClBonus).toBeGreaterThan(0.1);
  });

  it('defines both Aero-Blade 21" and Track-Mesh 10-Spoke Forged Mag wheel styles', () => {
    expect(WHEEL_STYLE_LIST).toHaveLength(2);
    expect(WHEEL_STYLE_LIST.map((w) => w.nameEn)).toEqual([
      'Aero-Blade 21"',
      'Track-Mesh 10-Spoke Forged Mag',
    ]);
    expect(WHEEL_STYLE_OPTIONS['aero-blade'].priceDeltaVnd).toBe(0);
    expect(WHEEL_STYLE_OPTIONS['track-mesh'].priceDeltaVnd).toBe(68_000_000);
    expect(WHEEL_STYLE_OPTIONS['track-mesh'].weightDeltaKg).toBe(-12);
    expect(WHEEL_STYLE_OPTIONS['track-mesh'].gripMultiplier).toBeGreaterThan(1.0);
  });

  it('recalculates price, curb weight, Cd, and deterministic build code when equipping Forged Carbon Aero Kit', () => {
    const std = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, aeroPackageId: 'gt-standard' });
    const carbon = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, aeroPackageId: 'forged-carbon' });

    expect(carbon.totalPriceVnd - std.totalPriceVnd).toBe(125_000_000);
    expect(carbon.effectiveWeightKg).toBe(std.effectiveWeightKg - 14);
    expect(carbon.effectiveCd).toBeGreaterThan(std.effectiveCd);
    expect(carbon.buildCode).not.toBe(std.buildCode);
    expect(carbon.buildCode).toMatch(/^VLX-GT9-[A-Z0-9]{4}$/);
  });

  it('recalculates price, unsprung weight, and build code when swapping to Track-Mesh 10-Spoke Forged Mag', () => {
    const blade = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, wheelStyleId: 'aero-blade' });
    const mesh = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, wheelStyleId: 'track-mesh' });

    expect(mesh.totalPriceVnd - blade.totalPriceVnd).toBe(68_000_000);
    expect(mesh.effectiveWeightKg).toBe(blade.effectiveWeightKg - 12);
    expect(mesh.buildCode).not.toBe(blade.buildCode);
  });

  it('boosts aerodynamic downforce significantly at 200 km/h when Forged Satin Carbon Aero Kit is active', () => {
    const stdSpec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, aeroPackageId: 'gt-standard' });
    const carbonSpec = computeBuildSpec({
      ...DEFAULT_BUILD_CONFIG,
      aeroPackageId: 'forged-carbon',
    });

    const stdAero = computeAeroTelemetry(stdSpec, 200, true);
    const carbonAero = computeAeroTelemetry(carbonSpec, 200, true);

    expect(carbonAero.downforceKg).toBeGreaterThan(stdAero.downforceKg + 40);
    expect(carbonAero.effectiveCd).toBeGreaterThan(stdAero.effectiveCd);
  });

  it('improves Launch Control peak acceleration G when equipping Track-Mesh Forged Mag wheels', () => {
    const bladeSpec = computeBuildSpec({
      ...DEFAULT_BUILD_CONFIG,
      rimSize: 21,
      wheelStyleId: 'aero-blade',
    });
    const meshSpec = computeBuildSpec({
      ...DEFAULT_BUILD_CONFIG,
      rimSize: 21,
      wheelStyleId: 'track-mesh',
    });

    const bladeRun = simulateLaunchControlRun(bladeSpec, { driveMode: 'track', surface: 'dry' });
    const meshRun = simulateLaunchControlRun(meshSpec, { driveMode: 'track', surface: 'dry' });

    expect(meshRun.peakAccelerationG).toBeGreaterThanOrEqual(bladeRun.peakAccelerationG);
    expect(meshRun.zeroTo100Sec).toBeLessThanOrEqual(bladeRun.zeroTo100Sec);
  });

  it('embeds Aero Package and Forged Wheel Style inside CSV, Markdown, and JSON quote exports', () => {
    const cfg = {
      ...DEFAULT_BUILD_CONFIG,
      aeroPackageId: 'forged-carbon' as const,
      wheelStyleId: 'track-mesh' as const,
    };
    const spec = computeBuildSpec(cfg);
    const physics = simulateRealWorldRange(cfg, {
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
    const fleet = computeFleetLeasingRoi(
      spec,
      physics.consumptionKwhPer100Km,
      DEFAULT_FLEET_LEASING_INPUT,
    );

    expect(generateBuildSpecCsv(spec, physics, tco)).toContain('Forged Satin Carbon Aero Kit');
    expect(generateBuildMarkdown(spec, physics, tco)).toContain('Track-Mesh 10-Spoke Forged Mag');
    expect(generateSpecQuoteJson(spec, physics, tco, fleet)).toContain(
      'Forged Satin Carbon Aero Kit',
    );
  });
});

describe('v5.0 Head-to-Head Track Ghost Telemetry Overlay Engine', () => {
  const apexSpec = computeBuildSpec({
    ...DEFAULT_BUILD_CONFIG,
    modelId: 'gt9',
    rimSize: 21,
    aeroPackageId: 'forged-carbon',
    wheelStyleId: 'track-mesh',
  });

  it('catalogs all 3 legendary circuits (Nürburgring, Laguna Seca, Suzuka GP) with 12 exact sectors each', () => {
    expect(GHOST_CIRCUIT_LIST).toHaveLength(3);
    expect(GHOST_CIRCUIT_LIST.map((c) => c.id)).toEqual([
      'nurburgring',
      'laguna-seca',
      'suzuka-gp',
    ]);
    GHOST_CIRCUIT_LIST.forEach((circuit) => {
      expect(circuit.sectors).toHaveLength(12);
      const sumLen = circuit.sectors.reduce((acc, s) => acc + s.lengthKm, 0);
      expect(sumLen).toBeCloseTo(circuit.lengthKm, 2);
    });
  });

  it('catalogs Porsche Taycan Turbo GT, Rimac Nevera, Michelin Cup 2R, and Pirelli Trofeo RS', () => {
    expect(GHOST_COMPETITOR_LIST.map((c) => c.name)).toEqual([
      'Porsche Taycan Turbo GT',
      'Rimac Nevera',
    ]);
    expect(TIRE_COMPOUND_LIST.map((t) => t.name)).toEqual([
      'Michelin Pilot Sport Cup 2R',
      'Pirelli P Zero Trofeo RS',
    ]);
  });

  it('computes deterministic 12-sector splits whose cumulative delta matches final lap delta across all 3 circuits', () => {
    GHOST_CIRCUIT_LIST.forEach((circuit) => {
      const res = simulateGhostTelemetry(apexSpec, {
        circuitId: circuit.id,
        competitorId: 'taycan-turbo-gt',
        tireCompoundId: 'cup-2r',
      });

      expect(res.sectors).toHaveLength(12);
      expect(res.sectors[11].cumulativeDistanceKm).toBeCloseTo(circuit.lengthKm, 1);
      expect(res.sectors[11].distancePct).toBeCloseTo(100, 0);

      const sumSectorDeltas = Number(
        res.sectors.reduce((acc, s) => acc + s.sectorDeltaSec, 0).toFixed(2),
      );
      expect(Math.abs(sumSectorDeltas - res.finalDeltaSec)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(res.sectors[11].cumulativeDeltaSec - res.finalDeltaSec)).toBeLessThanOrEqual(
        0.05,
      );
      expect(res.veloxSectorsWon + res.rivalSectorsWon).toBeLessThanOrEqual(12);
    });
  });

  it('produces faster lap times for Rimac Nevera ghost than Porsche Taycan Turbo GT across circuits', () => {
    const vsTaycan = simulateGhostTelemetry(apexSpec, {
      circuitId: 'nurburgring',
      competitorId: 'taycan-turbo-gt',
      tireCompoundId: 'cup-2r',
    });
    const vsNevera = simulateGhostTelemetry(apexSpec, {
      circuitId: 'nurburgring',
      competitorId: 'rimac-nevera',
      tireCompoundId: 'cup-2r',
    });

    expect(vsNevera.rivalLapTimeSec).toBeLessThan(vsTaycan.rivalLapTimeSec);
    expect(vsNevera.rivalTopSpeedKmh).toBeGreaterThan(vsTaycan.rivalTopSpeedKmh);
    expect(vsNevera.finalDeltaSec).toBeGreaterThan(vsTaycan.finalDeltaSec);
  });

  it('produces physically ordered circuit lap times: Laguna Seca < Suzuka GP < Nürburgring', () => {
    const laguna = simulateGhostTelemetry(apexSpec, {
      ...DEFAULT_GHOST_TELEMETRY_INPUT,
      circuitId: 'laguna-seca',
    });
    const suzuka = simulateGhostTelemetry(apexSpec, {
      ...DEFAULT_GHOST_TELEMETRY_INPUT,
      circuitId: 'suzuka-gp',
    });
    const ring = simulateGhostTelemetry(apexSpec, {
      ...DEFAULT_GHOST_TELEMETRY_INPUT,
      circuitId: 'nurburgring',
    });

    expect(laguna.veloxLapTimeSec).toBeLessThan(suzuka.veloxLapTimeSec);
    expect(suzuka.veloxLapTimeSec).toBeLessThan(ring.veloxLapTimeSec);
    expect(laguna.veloxLapTimeSec).toBeGreaterThan(65);
    expect(ring.veloxLapTimeSec).toBeGreaterThan(380);
  });

  it('shows higher peak apex lateral G on Michelin Cup 2R vs Pirelli Trofeo RS', () => {
    const cup2r = simulateGhostTelemetry(apexSpec, {
      circuitId: 'suzuka-gp',
      competitorId: 'taycan-turbo-gt',
      tireCompoundId: 'cup-2r',
    });
    const trofeo = simulateGhostTelemetry(apexSpec, {
      circuitId: 'suzuka-gp',
      competitorId: 'taycan-turbo-gt',
      tireCompoundId: 'trofeo-rs',
    });

    expect(cup2r.veloxPeakApexG).toBeGreaterThan(trofeo.veloxPeakApexG);
    expect(cup2r.veloxLapTimeSec).not.toBe(trofeo.veloxLapTimeSec);
  });

  it('rewards equipping Forged Satin Carbon Aero Kit + Track-Mesh Mag wheels with faster lap time & higher apex G', () => {
    const stdSpec = computeBuildSpec({
      ...DEFAULT_BUILD_CONFIG,
      modelId: 'gt9',
      rimSize: 21,
      aeroPackageId: 'gt-standard',
      wheelStyleId: 'aero-blade',
    });

    const stdGhost = simulateGhostTelemetry(stdSpec, DEFAULT_GHOST_TELEMETRY_INPUT);
    const apexGhost = simulateGhostTelemetry(apexSpec, DEFAULT_GHOST_TELEMETRY_INPUT);

    expect(apexGhost.veloxLapTimeSec).toBeLessThan(stdGhost.veloxLapTimeSec);
    expect(apexGhost.veloxPeakApexG).toBeGreaterThan(stdGhost.veloxPeakApexG);
  });

  it('captures positive braking zone battery regen energy (kWh) and braking G across all 12 sectors', () => {
    const res = simulateGhostTelemetry(apexSpec, {
      circuitId: 'laguna-seca',
      competitorId: 'taycan-turbo-gt',
      tireCompoundId: 'cup-2r',
    });

    expect(res.veloxTotalRegenKwh).toBeGreaterThan(0.5);
    expect(res.rivalTotalRegenKwh).toBeGreaterThan(0.5);
    res.sectors.forEach((s) => {
      expect(s.brakingZoneG).toBeGreaterThan(0.7);
      expect(s.veloxRegenKwh).toBeGreaterThanOrEqual(0);
    });
  });

  it('formats signed delta-time strings accurately with ±0.00s precision', () => {
    expect(formatTimeDelta(-2.456)).toBe('-2.46s');
    expect(formatTimeDelta(1.3)).toBe('+1.30s');
    expect(formatTimeDelta(0.001)).toBe('0.00s');
    expect(formatTimeDelta(-0.001)).toBe('0.00s');
  });
});

describe('v5.0 Corporate Fleet Tax-Shield & Ownership TCO Comparator', () => {
  const gt9Spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);

  it('models 9.8B VND Porsche Panamera luxury ICE benchmark with 10% VN registration tax (980M VND)', () => {
    const res = computeCorporateTaxShield(gt9Spec, DEFAULT_CORPORATE_TAX_SHIELD_INPUT);

    expect(res.iceReferenceUnitPriceVnd).toBe(ICE_LUXURY_BENCHMARK_PRICE_VND);
    expect(res.iceReferenceUnitPriceVnd).toBe(9_800_000_000);
    expect(res.iceRegistrationFee5YrVnd).toBe(980_000_000);
    expect(res.evRegistrationFeeVnd).toBe(0);
    expect(res.vnEvRegFeeAdvantageVnd).toBe(980_000_000);
  });

  it('computes exact 20% Corporate CIT depreciation tax shield lowering net effective cost below Cash purchase', () => {
    const res = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      fleetSize: 1,
      corporateCitRatePct: 20,
    });

    const expectedDeprShield = Math.round(res.discountedUnitPriceVnd * 0.2);
    expect(res.corporateCitOption.citDepreciationTaxShieldVnd).toBe(expectedDeprShield);
    expect(res.corporateCitOption.totalCitTaxShieldVnd).toBeGreaterThan(expectedDeprShield);
    expect(res.cashOption.totalCitTaxShieldVnd).toBe(0);
    expect(res.corporateCitOption.fiveYearNetEffectiveCostVnd).toBeLessThan(
      res.cashOption.fiveYearNetEffectiveCostVnd,
    );
    expect(res.recommendedStructure).toBe('corporate-cit');
  });

  it('computes 5-Year Operating Lease with low upfront cash outflow and 100% OpEx CIT deductibility', () => {
    const res = computeCorporateTaxShield(gt9Spec, DEFAULT_CORPORATE_TAX_SHIELD_INPUT);

    expect(res.leaseOption.upfrontCashOutflowVnd).toBeLessThan(
      res.cashOption.upfrontCashOutflowVnd * 0.15,
    );
    expect(res.leaseOption.totalCitTaxShieldVnd).toBeGreaterThan(0);
    expect(res.leaseOption.fiveYearNetEffectiveCostVnd).toBeLessThan(
      res.leaseOption.fiveYearGrossOutflowVnd,
    );
    expect(res.leaseOption.monthlyNetCashflowVnd).toBe(
      Math.round(res.leaseOption.fiveYearNetEffectiveCostVnd / 60),
    );
  });

  it('delivers multi-billion VND 5-year net effective savings across all 3 EV structures vs 9.8B Panamera', () => {
    const res = computeCorporateTaxShield(gt9Spec, DEFAULT_CORPORATE_TAX_SHIELD_INPUT);

    expect(res.cashOption.savingsVsIceBenchmarkVnd).toBeGreaterThan(4_000_000_000);
    expect(res.leaseOption.savingsVsIceBenchmarkVnd).toBeGreaterThan(3_500_000_000);
    expect(res.corporateCitOption.savingsVsIceBenchmarkVnd).toBeGreaterThan(5_000_000_000);
  });

  it('scales tax shield monotonically with CIT rate (15% < 20% < 25%) while keeping Cash invariant', () => {
    const cit15 = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      corporateCitRatePct: 15,
    });
    const cit20 = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      corporateCitRatePct: 20,
    });
    const cit25 = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      corporateCitRatePct: 25,
    });

    expect(cit25.corporateCitOption.totalCitTaxShieldVnd).toBeGreaterThan(
      cit20.corporateCitOption.totalCitTaxShieldVnd,
    );
    expect(cit20.corporateCitOption.totalCitTaxShieldVnd).toBeGreaterThan(
      cit15.corporateCitOption.totalCitTaxShieldVnd,
    );
    expect(cit25.corporateCitOption.fiveYearNetEffectiveCostVnd).toBeLessThan(
      cit20.corporateCitOption.fiveYearNetEffectiveCostVnd,
    );
    expect(cit25.cashOption.fiveYearNetEffectiveCostVnd).toBe(
      cit15.cashOption.fiveYearNetEffectiveCostVnd,
    );
  });

  it('scales fleet tax shield & applies corporate volume discount across 1 -> 5 -> 10 vehicles', () => {
    const f1 = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      fleetSize: 1,
    });
    const f5 = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      fleetSize: 5,
    });
    const f10 = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      fleetSize: 10,
    });

    expect(f1.volumeDiscountPct).toBe(0);
    expect(f5.volumeDiscountPct).toBe(3.0);
    expect(f10.volumeDiscountPct).toBe(5.5);
    expect(f10.vnEvRegFeeAdvantageVnd).toBe(f1.vnEvRegFeeAdvantageVnd * 10);
    expect(f10.corporateCitOption.totalCitTaxShieldVnd).toBeGreaterThan(
      f5.corporateCitOption.totalCitTaxShieldVnd * 1.9,
    );
  });

  it('reflects Vietnam 0% EV Registration Fee Exemption toggle accurately on EV upfront fee and advantage', () => {
    const exempt = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      applyVnEvTaxExemption: true,
    });
    const taxed = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      applyVnEvTaxExemption: false,
    });

    expect(exempt.evRegistrationFeeVnd).toBe(0);
    expect(taxed.evRegistrationFeeVnd).toBe(Math.round(gt9Spec.totalPriceVnd * 0.1));
    expect(exempt.vnEvRegFeeAdvantageVnd).toBeGreaterThan(taxed.vnEvRegFeeAdvantageVnd);
    expect(exempt.cashOption.fiveYearNetEffectiveCostVnd).toBeLessThan(
      taxed.cashOption.fiveYearNetEffectiveCostVnd,
    );
  });

  it('computes annual straight-line corporate depreciation equal to 20% of depreciable fleet base per year', () => {
    const res = computeCorporateTaxShield(gt9Spec, {
      ...DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
      fleetSize: 4,
    });

    const expectedBase = res.discountedUnitPriceVnd * 4;
    expect(res.annualCorporateDepreciationVnd).toBe(Math.round(expectedBase / 5));
    expect(res.corporateCitOption.fiveYearNetEffectiveCostVnd).toBeLessThan(
      res.iceNetEffectiveCost5YrVnd,
    );
  });
});
