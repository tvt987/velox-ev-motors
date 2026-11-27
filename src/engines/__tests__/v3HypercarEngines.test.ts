import { describe, expect, it } from 'vitest';
import {
  CALIPER_LIST,
  CALIPER_OPTIONS,
  DEFAULT_BUILD_CONFIG,
  EV_MODELS,
  VIETQR_ACCOUNT,
} from '../../data/veloxCatalog';
import { generateBuildMarkdown, generateBuildSpecCsv } from '../bookingEngine';
import { EvHarmonicSynth } from '../evHarmonicSynth';
import { computeBuildSpec, computeFiveYearTco, simulateRealWorldRange } from '../evPhysics';
import {
  computeFleetLeasingRoi,
  DEFAULT_FLEET_LEASING_INPUT,
  generateFleetQuoteCsv,
  generateSpecQuoteJson,
  getCorporateVolumeDiscountPct,
} from '../fleetLeasingEngine';
import { computeAeroTelemetry, simulateLaunchControlRun } from '../launchControl';

describe('v3.0 Forged Brake Caliper Customizer & Pricing Engine', () => {
  it('provides all 4 exact forged brake caliper options with distinct finishes', () => {
    expect(CALIPER_LIST).toHaveLength(4);
    expect(CALIPER_LIST.map((c) => c.nameEn)).toEqual([
      'Carbon Gold',
      'Track Red',
      'Acid Lime',
      'Obsidian Stealth',
    ]);
    expect(CALIPER_OPTIONS.obsidian.priceDeltaVnd).toBe(0);
    expect(CALIPER_OPTIONS.gold.priceDeltaVnd).toBeGreaterThan(0);
  });

  it('recalculates total vehicle price and unique build code when switching brake calipers', () => {
    const obsidianSpec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, caliperId: 'obsidian' });
    const goldSpec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, caliperId: 'gold' });
    const redSpec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, caliperId: 'red' });
    const limeSpec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, caliperId: 'lime' });

    expect(goldSpec.totalPriceVnd - obsidianSpec.totalPriceVnd).toBe(
      CALIPER_OPTIONS.gold.priceDeltaVnd,
    );
    expect(redSpec.totalPriceVnd - obsidianSpec.totalPriceVnd).toBe(
      CALIPER_OPTIONS.red.priceDeltaVnd,
    );
    expect(limeSpec.totalPriceVnd - obsidianSpec.totalPriceVnd).toBe(
      CALIPER_OPTIONS.lime.priceDeltaVnd,
    );
    expect(new Set([obsidianSpec.buildCode, goldSpec.buildCode, redSpec.buildCode, limeSpec.buildCode]).size).toBe(4);
  });

  it('includes selected forged caliper name in exported CSV & Markdown spec sheets', () => {
    const spec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, caliperId: 'gold' });
    const physics = simulateRealWorldRange(DEFAULT_BUILD_CONFIG, {
      speedKmh: 100,
      ambientTempC: 26,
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
    const md = generateBuildMarkdown(spec, physics, tco);
    expect(csv).toContain('Carbon Gold');
    expect(md).toContain('Carbon Gold');
  });
});

describe('v3.0 Wind-Tunnel Aerodynamics (Cd 0.19) & Rolling Road Engine', () => {
  it('rates base Velox GT-9 chassis at flagship Cd 0.19', () => {
    expect(EV_MODELS.gt9.dragCoefficientCd).toBe(0.19);
    const baseGt9 = computeBuildSpec({
      modelId: 'gt9',
      paintId: 'glacier',
      rimSize: 19,
      caliperId: 'obsidian',
      interiorId: 'weavetek',
      autonomousFsd: false,
    });
    expect(baseGt9.effectiveCd).toBe(0.19);
  });

  it('returns zero aero drag & zero downforce at 0 km/h standstill', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const aero = computeAeroTelemetry(spec, 0, false);
    expect(aero.speedKmh).toBe(0);
    expect(aero.downforceKg).toBe(0);
    expect(aero.aeroDragPowerKw).toBe(0);
    expect(aero.wingAutoDeployed).toBe(false);
    expect(aero.estimatedRangeKm).toBe(spec.wltpRangeKm);
  });

  it('auto-deploys the active rear aero wing strictly above 120 km/h', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const at115 = computeAeroTelemetry(spec, 115, false);
    const at120 = computeAeroTelemetry(spec, 120, false);
    const at130 = computeAeroTelemetry(spec, 130, false);
    const at250 = computeAeroTelemetry(spec, 250, false);

    expect(at115.wingAutoDeployed).toBe(false);
    expect(at120.wingAutoDeployed).toBe(false);
    expect(at130.wingAutoDeployed).toBe(true);
    expect(at130.wingAngleDeg).toBeGreaterThan(0);
    expect(at250.wingAngleDeg).toBeGreaterThan(at130.wingAngleDeg);
  });

  it('increases downforce and drag power sharply with manual wing deployment at 110 km/h', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const stowed = computeAeroTelemetry(spec, 110, false);
    const deployed = computeAeroTelemetry(spec, 110, true);

    expect(deployed.downforceKg).toBeGreaterThan(stowed.downforceKg * 2);
    expect(deployed.effectiveCd).toBeGreaterThan(stowed.effectiveCd);
    expect(deployed.aeroDragPowerKw).toBeGreaterThan(stowed.aeroDragPowerKw);
  });

  it('scales aerodynamic drag cubically (v^3) and degrades range at 240 km/h vs 100 km/h', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const cruise = computeAeroTelemetry(spec, 100, false);
    const vmax = computeAeroTelemetry(spec, 240, false);

    expect(vmax.aeroDragPowerKw).toBeGreaterThan(cruise.aeroDragPowerKw * 12);
    expect(vmax.downforceKg).toBeGreaterThan(cruise.downforceKg * 8);
    expect(vmax.estimatedRangeKm).toBeLessThan(cruise.estimatedRangeKm * 0.55);
    expect(vmax.rangeImpactPct).toBeLessThan(0);
  });
});

describe('v3.0 0-100 km/h (2.1s) Launch Control Physics & Web Audio Harmonic Synth', () => {
  it('achieves flagship hypercar 0-100 (~2.1s), quarter-mile (~9.1s), 1.42G & 1,280 Nm on GT-9 Track Slicks', () => {
    const gt9TrackSpec = computeBuildSpec({
      ...DEFAULT_BUILD_CONFIG,
      modelId: 'gt9',
      rimSize: 21,
    });
    const run = simulateLaunchControlRun(gt9TrackSpec, {
      driveMode: 'track',
      surface: 'slicks',
      batterySocPct: 95,
    });

    expect(run.zeroTo100Sec).toBeGreaterThanOrEqual(1.95);
    expect(run.zeroTo100Sec).toBeLessThanOrEqual(2.25);
    expect(run.quarterMileSec).toBeGreaterThanOrEqual(8.7);
    expect(run.quarterMileSec).toBeLessThanOrEqual(9.5);
    expect(run.peakAccelerationG).toBeGreaterThanOrEqual(1.36);
    expect(run.peakAccelerationG).toBeLessThanOrEqual(1.52);
    expect(run.peakTorqueNm).toBeGreaterThanOrEqual(1260);
    expect(run.zeroTo200Sec).toBeGreaterThan(run.zeroTo100Sec);
    expect(run.quarterMileTrapKmh).toBeGreaterThan(230);
  });

  it('orders acceleration performance monotonically across Eco -> Sport -> Ludicrous Track', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const eco = simulateLaunchControlRun(spec, { driveMode: 'eco', surface: 'dry' });
    const sport = simulateLaunchControlRun(spec, { driveMode: 'sport', surface: 'dry' });
    const track = simulateLaunchControlRun(spec, { driveMode: 'track', surface: 'dry' });

    expect(track.zeroTo100Sec).toBeLessThan(sport.zeroTo100Sec);
    expect(sport.zeroTo100Sec).toBeLessThan(eco.zeroTo100Sec);
    expect(track.peakTorqueNm).toBeGreaterThan(sport.peakTorqueNm);
    expect(sport.peakTorqueNm).toBeGreaterThan(eco.peakTorqueNm);
    expect(track.peakPowerKw).toBeGreaterThan(sport.peakPowerKw);
  });

  it('models tire surface grip physics accurately across Track Slicks > Dry Asphalt > Wet Rain', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const slicks = simulateLaunchControlRun(spec, { driveMode: 'track', surface: 'slicks' });
    const dry = simulateLaunchControlRun(spec, { driveMode: 'track', surface: 'dry' });
    const wet = simulateLaunchControlRun(spec, { driveMode: 'track', surface: 'wet' });

    expect(slicks.peakAccelerationG).toBeGreaterThan(dry.peakAccelerationG);
    expect(dry.peakAccelerationG).toBeGreaterThan(wet.peakAccelerationG);
    expect(slicks.zeroTo100Sec).toBeLessThan(dry.zeroTo100Sec);
    expect(dry.zeroTo100Sec).toBeLessThan(wet.zeroTo100Sec);
  });

  it('splits torque across Front & Rear motors for e-AWD GT-9 but 100% Rear for RWD Urban-S', () => {
    const gt9Run = simulateLaunchControlRun(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'gt9' }),
      { driveMode: 'track', surface: 'dry' },
    );
    const urbanRun = simulateLaunchControlRun(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'urbans' }),
      { driveMode: 'track', surface: 'dry' },
    );

    const gt9Mid = gt9Run.samples.find((s) => s.timeSec >= 1.0)!;
    const urbanMid = urbanRun.samples.find((s) => s.timeSec >= 1.0)!;

    expect(gt9Mid.frontTorqueNm).toBeGreaterThan(0);
    expect(gt9Mid.rearTorqueNm).toBeGreaterThan(0);
    expect(gt9Mid.frontTorqueNm + gt9Mid.rearTorqueNm).toBe(gt9Mid.torqueNm);

    expect(urbanMid.frontTorqueNm).toBe(0);
    expect(urbanMid.rearTorqueNm).toBe(urbanMid.torqueNm);
  });

  it('derates peak inverter discharge power when battery SOC is low (18% vs 92%)', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const fullSoc = simulateLaunchControlRun(spec, {
      driveMode: 'track',
      surface: 'slicks',
      batterySocPct: 92,
    });
    const lowSoc = simulateLaunchControlRun(spec, {
      driveMode: 'track',
      surface: 'slicks',
      batterySocPct: 18,
    });

    expect(lowSoc.peakPowerKw).toBeLessThan(fullSoc.peakPowerKw);
    expect(lowSoc.zeroTo100Sec).toBeGreaterThan(fullSoc.zeroTo100Sec);
  });

  it('outputs chronologically ordered telemetry samples with monotonically rising distance', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const run = simulateLaunchControlRun(spec, { driveMode: 'sport', surface: 'dry' });

    expect(run.samples.length).toBeGreaterThanOrEqual(25);
    expect(run.samples[0].timeSec).toBe(0);
    for (let i = 1; i < run.samples.length; i += 1) {
      expect(run.samples[i].timeSec).toBeGreaterThan(run.samples[i - 1].timeSec);
      expect(run.samples[i].distanceM).toBeGreaterThanOrEqual(run.samples[i - 1].distanceM);
    }
  });

  it('handles Web Audio EvHarmonicSynth cleanly as a safe no-op in headless/Node environments', () => {
    const synth = new EvHarmonicSynth();
    expect(synth.isSupported()).toBe(false);
    expect(() => synth.start()).not.toThrow();
    expect(() => synth.updateTelemetry(180, 1.35)).not.toThrow();
    expect(() => synth.setMuted(true)).not.toThrow();
    expect(synth.isMuted()).toBe(true);
    expect(() => synth.stop()).not.toThrow();
    expect(() => synth.dispose()).not.toThrow();
  });
});

describe('v3.0 Corporate Fleet EV Leasing ROI & UTF-8 BOM Quote Export Engine', () => {
  it('applies exact Vietnam corporate fleet volume discount tiers from 1 to 20 vehicles', () => {
    expect(getCorporateVolumeDiscountPct(1)).toBe(0);
    expect(getCorporateVolumeDiscountPct(2)).toBe(0);
    expect(getCorporateVolumeDiscountPct(3)).toBe(3.0);
    expect(getCorporateVolumeDiscountPct(5)).toBe(3.0);
    expect(getCorporateVolumeDiscountPct(6)).toBe(5.5);
    expect(getCorporateVolumeDiscountPct(10)).toBe(5.5);
    expect(getCorporateVolumeDiscountPct(11)).toBe(8.0);
    expect(getCorporateVolumeDiscountPct(20)).toBe(8.0);
  });

  it('scales fleet monthly lease, 0% VN reg fee savings, fuel savings & CO2 cleanly across 1 -> 20 cars', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const fleet1 = computeFleetLeasingRoi(spec, 18.2, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      fleetSize: 1,
    });
    const fleet10 = computeFleetLeasingRoi(spec, 18.2, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      fleetSize: 10,
    });
    const fleet20 = computeFleetLeasingRoi(spec, 18.2, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      fleetSize: 20,
    });

    expect(fleet10.discountedUnitPriceVnd).toBeLessThan(fleet1.discountedUnitPriceVnd);
    expect(fleet20.discountedUnitPriceVnd).toBeLessThan(fleet10.discountedUnitPriceVnd);
    expect(fleet10.fleetRegFeeSavedVnd).toBe(fleet1.fleetRegFeeSavedVnd * 10);
    expect(fleet20.fleetTotal5YrSavingsVnd).toBeGreaterThan(fleet10.fleetTotal5YrSavingsVnd * 1.9);
    expect(fleet20.fleetCo2Avoided5YrTonnes).toBeGreaterThan(fleet1.fleetCo2Avoided5YrTonnes * 18);
  });

  it('lowers monthly operating lease per vehicle over longer tenures (60m < 36m < 24m)', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const lease24 = computeFleetLeasingRoi(spec, 18.5, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      leaseTermMonths: 24,
    });
    const lease36 = computeFleetLeasingRoi(spec, 18.5, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      leaseTermMonths: 36,
    });
    const lease60 = computeFleetLeasingRoi(spec, 18.5, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      leaseTermMonths: 60,
    });

    expect(lease60.monthlyLeasePerVehicleVnd).toBeLessThan(lease36.monthlyLeasePerVehicleVnd);
    expect(lease36.monthlyLeasePerVehicleVnd).toBeLessThan(lease24.monthlyLeasePerVehicleVnd);
    expect(lease36.effectiveNetMonthlyLeasePerVehicleVnd).toBeLessThan(
      lease36.monthlyLeasePerVehicleVnd,
    );
  });

  it('captures massive Vietnam 0% BEV registration exemption savings across corporate fleets', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const withExemption = computeFleetLeasingRoi(spec, 18.5, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      fleetSize: 8,
      applyVnEvTaxExemption: true,
    });
    const withoutExemption = computeFleetLeasingRoi(spec, 18.5, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      fleetSize: 8,
      applyVnEvTaxExemption: false,
    });

    expect(withExemption.fleetRegFeeSavedVnd).toBeGreaterThan(2_000_000_000);
    expect(withExemption.fleetTotal5YrSavingsVnd).toBeGreaterThan(
      withoutExemption.fleetTotal5YrSavingsVnd,
    );
  });

  it('exports valid UTF-8 BOM JSON & CSV corporate quote sheets with MBBank VietQR beneficiary', () => {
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
    const fleet = computeFleetLeasingRoi(spec, physics.consumptionKwhPer100Km, {
      ...DEFAULT_FLEET_LEASING_INPUT,
      fleetSize: 12,
    });

    const jsonStr = generateSpecQuoteJson(spec, physics, tco, fleet);
    expect(jsonStr.startsWith('\uFEFF')).toBe(true);
    const parsed = JSON.parse(jsonStr.slice(1)) as Record<string, unknown>;
    expect(parsed.schemaVersion).toBe('3.0.0');
    expect(parsed.buildCode).toBe(spec.buildCode);
    expect(jsonStr).toContain(VIETQR_ACCOUNT.bankBin);
    expect(jsonStr).toContain(VIETQR_ACCOUNT.accountNumber);
    expect(jsonStr).toContain(VIETQR_ACCOUNT.accountHolder);

    const csvStr = generateFleetQuoteCsv(spec, physics, fleet);
    expect(csvStr.startsWith('\uFEFF')).toBe(true);
    expect(csvStr).toContain(spec.buildCode);
    expect(csvStr).toContain('8%');
    expect(csvStr).toContain('970422');
    expect(csvStr).toContain('0325456574');
    expect(csvStr).toContain('TRUONG VAN TINH');
  });
});
