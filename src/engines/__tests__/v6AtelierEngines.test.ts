import { describe, expect, it } from 'vitest';
import { DEFAULT_BUILD_CONFIG } from '../../data/veloxCatalog';
import {
  BUILD_COMPARE_PRESET_LIST,
  BUILD_COMPARE_PRESETS,
  compareVehicleBuilds,
} from '../buildCompareEngine';
import {
  buildPosterVerificationPayload,
  buildSpecPosterMetadata,
  POSTER_HEIGHT,
  POSTER_WIDTH,
} from '../buildPosterEngine';
import { computeBuildSpec } from '../evPhysics';
import {
  createCantrailArchGeometry,
  createCurvedSplitterGeometry,
  createLoftedCanopyGeometry,
  createLoftedMonocoqueGeometry,
  getCockpitInteriorLayout,
  getHypercarSculptMetrics,
  sampleBodyPlanProfile,
  sampleCanopyProfile,
  sampleFlushHeaderOpticalPose,
} from '../../scene/hypercarSculpt';

describe('Velox v6.0 Dual-Spec Side-by-Side Build Comparator (buildCompareEngine)', () => {
  it('compares Grand Touring Nordic Cobalt vs Track-Ready Forged Carbon Apex-R with exact deltas', () => {
    const gtCobalt = BUILD_COMPARE_PRESETS['gt-cobalt'].config;
    const apexCarbon = BUILD_COMPARE_PRESETS['apex-carbon'].config;

    const result = compareVehicleBuilds(gtCobalt, apexCarbon);

    // Price diff: Magma (+45 vs +35 = +10M), 21" (+88 vs +42 = +46M), Carbon Aero (+125M),
    // Track-Mesh (+68M), Red Caliper (+12 vs +18 = -6M), No FSD (-145M) => +98M VND
    expect(result.deltas.priceDeltaVnd).toBe(98_000_000);
    expect(result.deltas.priceDeltaUsd).toBeGreaterThan(3_800);

    // Weight diff: 21" vs 20" (+8 kg), Carbon Aero (-14 kg), Track-Mesh (-12 kg), No FSD (-18 kg) => -36 kg
    expect(result.deltas.weightDeltaKg).toBe(-36);
    expect(result.winners.weightWinner).toBe('B');

    // Aero downforce at 200 km/h must be substantially higher for Forged Carbon Apex-R
    expect(result.specB.downforceAt200Kg).toBeGreaterThan(result.specA.downforceAt200Kg);
    expect(result.deltas.downforceDeltaKg).toBeGreaterThan(50);
    expect(result.winners.downforceWinner).toBe('B');

    // Sprint: Apex-R is quicker 0-100 km/h
    expect(result.deltas.zeroToHundredDeltaSec).toBeLessThan(0);
    expect(result.winners.sprintWinner).toBe('B');

    // WLTP range: GT Cobalt has longer touring range
    expect(result.deltas.wltpRangeDeltaKm).toBeLessThan(0);
    expect(result.winners.rangeWinner).toBe('A');

    // Price, lease, and CIT net cost favor GT Cobalt (lower configured price)
    expect(result.winners.priceWinner).toBe('A');
    expect(result.winners.leaseWinner).toBe('A');
    expect(result.winners.corporateCitWinner).toBe('A');
  });

  it('produces exact zero deltas and tie winners when comparing identical builds', () => {
    const res = compareVehicleBuilds(DEFAULT_BUILD_CONFIG, { ...DEFAULT_BUILD_CONFIG });

    expect(res.deltas.priceDeltaVnd).toBe(0);
    expect(res.deltas.priceDeltaUsd).toBe(0);
    expect(res.deltas.weightDeltaKg).toBe(0);
    expect(res.deltas.downforceDeltaKg).toBe(0);
    expect(res.deltas.effectiveCdDelta).toBe(0);
    expect(res.deltas.wltpRangeDeltaKm).toBe(0);
    expect(res.deltas.zeroToHundredDeltaSec).toBe(0);
    expect(res.deltas.monthlyLeaseDeltaVnd).toBe(0);
    expect(res.deltas.corporateCitNetDeltaVnd).toBe(0);
    expect(res.winners.tieCount).toBe(7);
    expect(res.winners.aAdvantageCount).toBe(0);
    expect(res.winners.bAdvantageCount).toBe(0);
  });

  it('satisfies exact antisymmetry when swapping Spec A and Spec B', () => {
    const a = BUILD_COMPARE_PRESETS['gt-cobalt'].config;
    const b = BUILD_COMPARE_PRESETS['apex-carbon'].config;

    const ab = compareVehicleBuilds(a, b);
    const ba = compareVehicleBuilds(b, a);

    expect(ba.deltas.priceDeltaVnd).toBe(-ab.deltas.priceDeltaVnd);
    expect(ba.deltas.weightDeltaKg).toBe(-ab.deltas.weightDeltaKg);
    expect(ba.deltas.downforceDeltaKg).toBe(-ab.deltas.downforceDeltaKg);
    expect(ba.deltas.wltpRangeDeltaKm).toBe(-ab.deltas.wltpRangeDeltaKm);
    expect(ba.deltas.zeroToHundredDeltaSec).toBeCloseTo(-ab.deltas.zeroToHundredDeltaSec, 2);
    expect(ba.deltas.monthlyLeaseDeltaVnd).toBe(-ab.deltas.monthlyLeaseDeltaVnd);
    expect(ba.deltas.corporateCitNetDeltaVnd).toBe(-ab.deltas.corporateCitNetDeltaVnd);
    expect(ba.winners.aAdvantageCount).toBe(ab.winners.bAdvantageCount);
    expect(ba.winners.bAdvantageCount).toBe(ab.winners.aAdvantageCount);
  });

  it('compares cross-model GT-9 vs Urban-S Kinetic Sprint cleanly across all categories', () => {
    const gt9 = BUILD_COMPARE_PRESETS['gt-cobalt'].config;
    const urban = BUILD_COMPARE_PRESETS['urban-kinetic'].config;

    const res = compareVehicleBuilds(gt9, urban);

    expect(res.deltas.priceDeltaVnd).toBeLessThan(-1_000_000_000);
    expect(res.deltas.weightDeltaKg).toBeLessThan(-300);
    expect(res.deltas.wltpRangeDeltaKm).toBeLessThan(-100);
    expect(res.deltas.zeroToHundredDeltaSec).toBeGreaterThan(1.5);
    expect(res.winners.priceWinner).toBe('B');
    expect(res.winners.weightWinner).toBe('B');
    expect(res.winners.rangeWinner).toBe('A');
    expect(res.winners.sprintWinner).toBe('A');
  });

  it('scales aero downforce quadratically with reference speed', () => {
    const a = BUILD_COMPARE_PRESETS['gt-cobalt'].config;
    const b = BUILD_COMPARE_PRESETS['apex-carbon'].config;

    const at140 = compareVehicleBuilds(a, b, { referenceSpeedKmh: 140 });
    const at240 = compareVehicleBuilds(a, b, { referenceSpeedKmh: 240 });

    expect(at240.specA.downforceAt200Kg).toBeGreaterThan(at140.specA.downforceAt200Kg * 2.5);
    expect(at240.specB.downforceAt200Kg).toBeGreaterThan(at140.specB.downforceAt200Kg * 2.5);
    expect(at240.deltas.downforceDeltaKg).toBeGreaterThan(at140.deltas.downforceDeltaKg * 2.5);
  });

  it('reflects Corporate CIT rate sensitivity on 5-year net effective cost', () => {
    const a = BUILD_COMPARE_PRESETS['gt-cobalt'].config;
    const b = BUILD_COMPARE_PRESETS['crossx-exec'].config;

    const cit0 = compareVehicleBuilds(a, b, { corporateCitRatePct: 0 });
    const cit20 = compareVehicleBuilds(a, b, { corporateCitRatePct: 20 });

    expect(cit20.specA.corporateCitNet5YrVnd).toBeLessThan(cit0.specA.corporateCitNet5YrVnd);
    expect(cit20.specB.corporateCitNet5YrVnd).toBeLessThan(cit0.specB.corporateCitNet5YrVnd);
    expect(cit20.specA.corporateCitTaxShieldVnd).toBeGreaterThan(500_000_000);
    expect(cit0.specA.corporateCitTaxShieldVnd).toBe(0);
  });

  it('exposes 4 distinct showcase presets with unique build codes', () => {
    expect(BUILD_COMPARE_PRESET_LIST).toHaveLength(4);
    const codes = new Set(BUILD_COMPARE_PRESET_LIST.map((p) => computeBuildSpec(p.config).buildCode));
    expect(codes.size).toBe(4);
  });
});

describe('Velox v6.0 Studio Spec Poster Exporter (buildPosterEngine)', () => {
  it('generates exact 1600x900 poster metadata with Build ID, VND/USD pricing & QR verification', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const meta = buildSpecPosterMetadata(spec, {
      lang: 'en',
      lightingEnv: 'pavilion',
      dateIso: '2026-11-28T06:00:00Z',
    });

    expect(meta.width).toBe(POSTER_WIDTH);
    expect(meta.height).toBe(POSTER_HEIGHT);
    expect(meta.width).toBe(1600);
    expect(meta.height).toBe(900);
    expect(meta.buildCode).toBe(spec.buildCode);
    expect(meta.filename).toBe(`${spec.buildCode}-velox-studio-poster.png`);
    expect(meta.studioEnvLabel).toBe('ARCHITECTURAL DAYLIGHT PAVILION');
    expect(meta.generatedDateIso).toBe('2026-11-28');
    expect(meta.priceVndFormatted).toContain('₫');
    expect(meta.priceUsdFormatted).toContain('$');
    expect(meta.telemetryCards).toHaveLength(5);
    expect(meta.qrMatrixSize).toBeGreaterThanOrEqual(25);
  });

  it('builds deterministic QR verification payload encoding all key bespoke options', () => {
    const apexSpec = computeBuildSpec(BUILD_COMPARE_PRESETS['apex-carbon'].config);
    const payloadA = buildPosterVerificationPayload(apexSpec);
    const payloadB = buildPosterVerificationPayload(apexSpec);

    expect(payloadA).toBe(payloadB);
    expect(payloadA).toContain('VELOX-SPEC|v6.0|');
    expect(payloadA).toContain(apexSpec.buildCode);
    expect(payloadA).toContain('forged-carbon');
    expect(payloadA).toContain('track-mesh');
    expect(payloadA).toContain('21IN');
    expect(payloadA).toContain(`${apexSpec.totalPriceVnd}VND`);
  });

  it('supports Vietnamese localization across all 4 studio environments', () => {
    const spec = computeBuildSpec(BUILD_COMPARE_PRESETS['gt-cobalt'].config);
    const envs = ['obsidian', 'tunnel', 'alpine', 'pavilion'] as const;

    envs.forEach((env) => {
      const meta = buildSpecPosterMetadata(spec, { lang: 'vi', lightingEnv: env });
      expect(meta.paintName).toBe(spec.paint.nameVi);
      expect(meta.aeroPackageName).toBe(spec.aeroPackage.nameVi);
      expect(meta.studioEnvLabel.length).toBeGreaterThan(6);
      expect(meta.fsdLabel).toContain('Velox Pilot L3+');
    });
  });

  it('produces distinct QR payloads when paint, aero kit, or wheel style changes', () => {
    const base = computeBuildSpec(BUILD_COMPARE_PRESETS['gt-cobalt'].config);
    const carbon = computeBuildSpec({
      ...BUILD_COMPARE_PRESETS['gt-cobalt'].config,
      aeroPackageId: 'forged-carbon',
    });

    expect(buildPosterVerificationPayload(base)).not.toBe(
      buildPosterVerificationPayload(carbon),
    );
  });
});

describe('Velox v6.0 Pininfarina/Rimac 3D Hypercar Monocoque Sculpt Geometry (hypercarSculpt)', () => {
  it('enforces sleek hypercar nose height (~0.34m) and flush windshield-header optical slit position', () => {
    const gt9 = getHypercarSculptMetrics('gt9');

    expect(gt9.noseTipY).toBeGreaterThanOrEqual(0.31);
    expect(gt9.noseTipY).toBeLessThanOrEqual(0.36);
    expect(gt9.rearHaunchHalfWidth).toBeGreaterThan(gt9.waistHalfWidth);
    expect(gt9.rearHaunchHalfWidth).toBeGreaterThan(gt9.frontHalfWidth);
    // Flush optical header sits inside windshield slope, well below roof crown peak
    expect(gt9.lidarHeaderY).toBeLessThan(gt9.canopyPeakY);
  });

  it('sculpts plunging hood valley lower than raised front fender crests on GT-9', () => {
    const gt9 = getHypercarSculptMetrics('gt9');
    const hoodSample = sampleBodyPlanProfile(-1.55, gt9);

    expect(hoodSample.yFenderCrest).toBeGreaterThan(hoodSample.yTopCenter);
    expect(hoodSample.shoulderZ).toBeGreaterThan(0.8);
  });

  it('creates coke-bottle recessed side air-curtain channel and widebody rear haunch swell', () => {
    const gt9 = getHypercarSculptMetrics('gt9');
    const waistSample = sampleBodyPlanProfile(-0.05, gt9);
    const haunchSample = sampleBodyPlanProfile(1.38, gt9);

    expect(waistSample.flankScoopZ).toBeLessThan(waistSample.shoulderZ - 0.08);
    expect(haunchSample.shoulderZ).toBeGreaterThan(waistSample.shoulderZ + 0.08);
  });

  it('creates a tapered nose prow approaching zero width at the nose apex', () => {
    const gt9 = getHypercarSculptMetrics('gt9');
    const tip = sampleBodyPlanProfile(-gt9.halfLen, gt9);
    const midNose = sampleBodyPlanProfile(-gt9.halfLen + 0.35, gt9);

    expect(tip.shoulderZ).toBeCloseTo(0, 4);
    expect(midNose.shoulderZ).toBeGreaterThan(0.5);
  });

  it('lofts a valid watertight continuous monocoque BufferGeometry with finite normals for all 3 models', () => {
    const models = ['gt9', 'crossx', 'urbans'] as const;

    models.forEach((modelId) => {
      const geo = createLoftedMonocoqueGeometry(modelId);
      const pos = geo.getAttribute('position');
      const norm = geo.getAttribute('normal');
      const index = geo.getIndex();

      expect(pos.count).toBeGreaterThan(3000);
      expect(norm.count).toBe(pos.count);
      expect(index).not.toBeNull();
      expect(index!.count).toBeGreaterThan(18000);

      for (let i = 0; i < pos.count; i += 47) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
        expect(Number.isFinite(norm.getY(i))).toBe(true);
      }

      geo.dispose();
    });
  });

  it('lofts a continuous teardrop wraparound glass canopy with realistic tumblehome taper', () => {
    const gt9 = getHypercarSculptMetrics('gt9');
    const midCanopy = sampleCanopyProfile(0.42, gt9);
    const rearCanopy = sampleCanopyProfile(0.92, gt9);

    // Tumblehome: crown is narrower than beltline base
    expect(midCanopy.zCrown).toBeLessThan(midCanopy.zBase);
    // Teardrop fastback taper: rear glasshouse narrows toward tail
    expect(rearCanopy.zBase).toBeLessThan(midCanopy.zBase);

    const canopyGeo = createLoftedCanopyGeometry('gt9');
    expect(canopyGeo.getAttribute('position').count).toBeGreaterThan(1000);
    canopyGeo.dispose();
  });

  it('builds symmetric left and right curved A-to-C pillar cantrail arches', () => {
    const left = createCantrailArchGeometry('gt9', -1);
    const right = createCantrailArchGeometry('gt9', 1);

    expect(left.getAttribute('position').count).toBe(right.getAttribute('position').count);
    expect(left.getAttribute('position').count).toBeGreaterThan(300);

    left.dispose();
    right.dispose();
  });

  it('generates wider curved front aero splitter for Forged Carbon Aero Kit than GT Standard', () => {
    const stdSplitter = createCurvedSplitterGeometry('gt9', false);
    const carbonSplitter = createCurvedSplitterGeometry('gt9', true);

    stdSplitter.computeBoundingBox();
    carbonSplitter.computeBoundingBox();

    const stdSpan = stdSplitter.boundingBox!.max.z - stdSplitter.boundingBox!.min.z;
    const carbonSpan = carbonSplitter.boundingBox!.max.z - carbonSplitter.boundingBox!.min.z;

    expect(carbonSpan).toBeGreaterThan(stdSpan + 0.15);
    // Forged Carbon splitter protrudes further forward (-X)
    expect(carbonSplitter.boundingBox!.min.x).toBeLessThan(stdSplitter.boundingBox!.min.x - 0.1);

    stdSplitter.dispose();
    carbonSplitter.dispose();
  });

  it('embeds flush windshield-header optical LiDAR slit strictly inside the glasshouse dome slope across all 3 models', () => {
    const models = ['gt9', 'crossx', 'urbans'] as const;
    models.forEach((modelId) => {
      const m = getHypercarSculptMetrics(modelId);
      const pose = sampleFlushHeaderOpticalPose(modelId);
      const canopyMid = sampleCanopyProfile(0.31, m);
      expect(Math.abs(pose.y - canopyMid.yCrown)).toBeLessThan(0.02);
      expect(pose.y).toBeLessThan(m.canopyPeakY);
      expect(pose.tiltZ).toBeGreaterThan(0.15);
    });
  });

  it('keeps the recessed dashboard wing and panoramic OLED screen strictly inside the sloped canopy glass across all 3 models', () => {
    const models = ['gt9', 'crossx', 'urbans'] as const;
    models.forEach((modelId) => {
      const layout = getCockpitInteriorLayout(modelId);
      const canopyGeo = createLoftedCanopyGeometry(modelId);
      const pos = canopyGeo.getAttribute('position');

      const getLocalDomeY = (x: number, z: number): number => {
        let best = -Infinity;
        for (let i = 0; i < pos.count; i += 1) {
          if (Math.abs(pos.getX(i) - x) < 0.055 && Math.abs(Math.abs(pos.getZ(i)) - Math.abs(z)) < 0.055) {
            if (pos.getY(i) > best) best = pos.getY(i);
          }
        }
        return best;
      };

      // Check 3.66:1 OLED canvas aspect ratio
      const aspect = layout.oledBezel.displayWidth / layout.oledBezel.displayHeight;
      expect(Math.abs(aspect - 1024 / 280)).toBeLessThan(0.02);

      // OLED top corners (center, driver edge, passenger edge) must clear canopy dome by >= 6cm
      const oledTopY = layout.oledBezel.y + layout.oledBezel.heightY * 0.5;
      const oledHalfZ = layout.oledBezel.widthZ * 0.5;
      [layout.oledBezel.z, layout.oledBezel.z + oledHalfZ, layout.oledBezel.z - oledHalfZ].forEach((zPt) => {
        const domeY = getLocalDomeY(layout.oledBezel.x, zPt);
        expect(domeY - oledTopY).toBeGreaterThan(0.06);
      });

      // Dashboard wing front corners must clear front windshield slope by >= 6cm
      const wingFrontX = layout.dashWing.x - layout.dashWing.sizeX * 0.5;
      const wingTopY = layout.dashWing.y + layout.dashWing.sizeY * 0.5;
      const wingHalfZ = layout.dashWing.sizeZ * 0.5;
      [0, wingHalfZ].forEach((zPt) => {
        const domeY = getLocalDomeY(wingFrontX, zPt);
        expect(domeY - wingTopY).toBeGreaterThan(0.06);
      });

      canopyGeo.dispose();
    });
  });
});
