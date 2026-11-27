import { describe, expect, it } from 'vitest';
import { DEFAULT_BUILD_CONFIG } from '../../data/veloxCatalog';
import { computeBuildSpec } from '../evPhysics';
import {
  CIRCUIT_LIST,
  CIRCUIT_SPECS,
  DEFAULT_TRACK_SIM_INPUT,
  formatLapTime,
  simulateTrackTelemetry,
} from '../trackPhysicsEngine';

describe('v4.0 Circuit Performance & Track Telemetry Physics Engine', () => {
  it('exposes all 3 flagship circuits: Saigon Street Wet, Dai Nam GP Dry, and Nürburgring Nordschleife', () => {
    expect(CIRCUIT_LIST).toHaveLength(3);
    expect(CIRCUIT_LIST.map((c) => c.id)).toEqual(['saigon-wet', 'dainam-dry', 'nurburgring']);
    expect(CIRCUIT_SPECS['saigon-wet'].surfaceCondition).toBe('wet');
    expect(CIRCUIT_SPECS['dainam-dry'].surfaceCondition).toBe('dry');
    expect(CIRCUIT_SPECS.nurburgring.lengthKm).toBe(20.83);
  });

  it('formats lap times cleanly to M:SS.xx including minute rollover boundaries', () => {
    expect(formatLapTime(94.56)).toBe('1:34.56');
    expect(formatLapTime(428.05)).toBe('7:08.05');
    expect(formatLapTime(59.999)).toBe('1:00.00');
    expect(formatLapTime(0)).toBe('0:00.00');
  });

  it('predicts realistic Nürburgring Nordschleife flagship hypercar lap times for Velox GT-9 in Track mode', () => {
    const gt9Track = computeBuildSpec({
      ...DEFAULT_BUILD_CONFIG,
      modelId: 'gt9',
      rimSize: 21,
    });
    const sim = simulateTrackTelemetry(gt9Track, {
      circuitId: 'nurburgring',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 95,
    });

    expect(sim.lapTimeSec).toBeGreaterThan(390);
    expect(sim.lapTimeSec).toBeLessThan(510);
    expect(sim.lapTimeFormatted).toMatch(/^[678]:\d{2}\.\d{2}$/);
    expect(sim.topSpeedKmh).toBeGreaterThanOrEqual(255);
    expect(sim.peakDownforceKg).toBeGreaterThan(150);
  });

  it('produces strictly higher peak cornering lateral G on dry circuits than Saigon Street Wet', () => {
    const spec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'gt9', rimSize: 21 });
    const wet = simulateTrackTelemetry(spec, {
      circuitId: 'saigon-wet',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });
    const dry = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });
    const ring = simulateTrackTelemetry(spec, {
      circuitId: 'nurburgring',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });

    expect(dry.peakLateralG).toBeGreaterThan(wet.peakLateralG);
    expect(ring.peakLateralG).toBeGreaterThan(wet.peakLateralG);
    expect(wet.peakLateralG).toBeGreaterThan(0.7);
    expect(ring.peakLateralG).toBeLessThanOrEqual(1.85);
  });

  it('orders lap times monotonically across Eco -> Sport -> Track drive modes on Dai Nam GP Dry', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const eco = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'eco',
      attackLaps: 1,
      startingSocPct: 90,
    });
    const sport = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'sport',
      attackLaps: 1,
      startingSocPct: 90,
    });
    const track = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });

    expect(track.lapTimeSec).toBeLessThan(sport.lapTimeSec);
    expect(sport.lapTimeSec).toBeLessThan(eco.lapTimeSec);
    expect(track.topSpeedKmh).toBeGreaterThan(eco.topSpeedKmh);
  });

  it('ranks vehicle chassis performance accurately: GT-9 faster than Cross-X and Urban-S on Nürburgring', () => {
    const gt9 = simulateTrackTelemetry(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'gt9', rimSize: 21 }),
      DEFAULT_TRACK_SIM_INPUT,
    );
    const crossx = simulateTrackTelemetry(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'crossx', rimSize: 21 }),
      DEFAULT_TRACK_SIM_INPUT,
    );
    const urbans = simulateTrackTelemetry(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'urbans', rimSize: 21 }),
      DEFAULT_TRACK_SIM_INPUT,
    );

    expect(gt9.lapTimeSec).toBeLessThan(crossx.lapTimeSec);
    expect(gt9.lapTimeSec).toBeLessThan(urbans.lapTimeSec);
    expect(gt9.peakLateralG).toBeGreaterThan(crossx.peakLateralG);
  });

  it('models 800V thermal battery heat buildup and derating across consecutive attack laps (1 -> 5)', () => {
    const spec = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'gt9' });
    const lap1 = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 92,
    });
    const lap5 = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 5,
      startingSocPct: 92,
    });

    expect(lap5.batteryPeakTempC).toBeGreaterThan(lap1.batteryPeakTempC);
    expect(lap5.thermalDeratingPct).toBeGreaterThan(lap1.thermalDeratingPct);
    expect(lap5.sustainedPowerKw).toBeLessThan(lap1.sustainedPowerKw);
    expect(lap5.lapTimeSec).toBeGreaterThan(lap1.lapTimeSec);
  });

  it('increases thermal derating under hotter ambient track temperature (38C vs 15C)', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const cool = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 3,
      startingSocPct: 90,
      ambientTempOverrideC: 15,
    });
    const hot = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 3,
      startingSocPct: 90,
      ambientTempOverrideC: 38,
    });

    expect(hot.batteryPeakTempC).toBeGreaterThan(cool.batteryPeakTempC);
    expect(hot.thermalDeratingPct).toBeGreaterThan(cool.thermalDeratingPct);
  });

  it('applies low-SOC voltage sag derating when starting below 35% SOC', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const highSoc = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 92,
    });
    const lowSoc = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 22,
    });

    expect(lowSoc.thermalDeratingPct).toBeGreaterThan(highSoc.thermalDeratingPct);
    expect(lowSoc.sustainedPowerKw).toBeLessThan(highSoc.sustainedPowerKw);
  });

  it('computes dynamic 800V e-AWD Front/Rear torque vectoring split for GT-9 vs 0/100 RWD for Urban-S', () => {
    const gt9Dry = simulateTrackTelemetry(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'gt9' }),
      { circuitId: 'dainam-dry', driveMode: 'track', attackLaps: 1, startingSocPct: 90 },
    );
    const gt9Wet = simulateTrackTelemetry(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'gt9' }),
      { circuitId: 'saigon-wet', driveMode: 'track', attackLaps: 1, startingSocPct: 90 },
    );
    const urbanRwd = simulateTrackTelemetry(
      computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, modelId: 'urbans' }),
      { circuitId: 'dainam-dry', driveMode: 'track', attackLaps: 1, startingSocPct: 90 },
    );

    expect(gt9Dry.frontTorquePct + gt9Dry.rearTorquePct).toBe(100);
    expect(gt9Dry.frontTorquePct).toBeGreaterThanOrEqual(30);
    expect(gt9Wet.frontTorquePct).toBeGreaterThan(gt9Dry.frontTorquePct);
    expect(urbanRwd.frontTorquePct).toBe(0);
    expect(urbanRwd.rearTorquePct).toBe(100);
  });

  it('recovers significant regenerative braking energy (kWh) and keeps net energy strictly below gross', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    for (const circuit of CIRCUIT_LIST) {
      const sim = simulateTrackTelemetry(spec, {
        circuitId: circuit.id,
        driveMode: 'track',
        attackLaps: 1,
        startingSocPct: 90,
      });

      expect(sim.grossLapEnergyKwh).toBeGreaterThan(0);
      expect(sim.regenRecoveredKwh).toBeGreaterThan(0);
      expect(sim.netLapEnergyKwh).toBeLessThan(sim.grossLapEnergyKwh);
      expect(sim.regenEfficiencyPct).toBeGreaterThan(5);
      expect(sim.regenEfficiencyPct).toBeLessThanOrEqual(48);
    }
  });

  it('recovers substantially more absolute regen kWh on 20.83 km Nürburgring than 3.42 km Saigon Street', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const saigon = simulateTrackTelemetry(spec, {
      circuitId: 'saigon-wet',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 92,
    });
    const ring = simulateTrackTelemetry(spec, {
      circuitId: 'nurburgring',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 92,
    });

    expect(ring.regenRecoveredKwh).toBeGreaterThan(saigon.regenRecoveredKwh * 3);
    expect(ring.netLapEnergyKwh).toBeGreaterThan(saigon.netLapEnergyKwh * 4);
  });

  it('improves cornering G and lap time with 21-inch Track Forged rims over 19-inch Aero rims', () => {
    const rim19 = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, rimSize: 19 });
    const rim21 = computeBuildSpec({ ...DEFAULT_BUILD_CONFIG, rimSize: 21 });

    const sim19 = simulateTrackTelemetry(rim19, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });
    const sim21 = simulateTrackTelemetry(rim21, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });

    expect(sim21.peakLateralG).toBeGreaterThan(sim19.peakLateralG);
    expect(sim21.lapTimeSec).toBeLessThan(sim19.lapTimeSec);
  });

  it('ensures 3 sector split times sum accurately to the total predicted lap time', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    for (const circuit of CIRCUIT_LIST) {
      const sim = simulateTrackTelemetry(spec, {
        circuitId: circuit.id,
        driveMode: 'sport',
        attackLaps: 2,
        startingSocPct: 88,
      });
      const sumSectors = sim.sectorTimesSec[0] + sim.sectorTimesSec[1] + sim.sectorTimesSec[2];
      expect(Math.abs(sumSectors - sim.lapTimeSec)).toBeLessThanOrEqual(0.05);
    }
  });

  it('depletes ending SOC proportionally with attack laps while clamping safely at >= 5%', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const lap1 = simulateTrackTelemetry(spec, {
      circuitId: 'nurburgring',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 85,
    });
    const lap3 = simulateTrackTelemetry(spec, {
      circuitId: 'nurburgring',
      driveMode: 'track',
      attackLaps: 3,
      startingSocPct: 85,
    });
    const extremeLow = simulateTrackTelemetry(spec, {
      circuitId: 'nurburgring',
      driveMode: 'track',
      attackLaps: 5,
      startingSocPct: 25,
    });

    expect(lap3.endSocPct).toBeLessThan(lap1.endSocPct);
    expect(lap3.socUsedPct).toBeGreaterThan(lap1.socUsedPct);
    expect(extremeLow.endSocPct).toBeGreaterThanOrEqual(5);
  });

  it('generates 37 distance-ordered SVG telemetry samples from 0% to 100% distance across all 3 sectors', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const sim = simulateTrackTelemetry(spec, DEFAULT_TRACK_SIM_INPUT);

    expect(sim.samples).toHaveLength(37);
    expect(sim.samples[0].distancePct).toBe(0);
    expect(sim.samples[sim.samples.length - 1].distancePct).toBe(100);
    expect(sim.samples[sim.samples.length - 1].distanceKm).toBe(sim.circuit.lengthKm);

    const sectorsSeen = new Set(sim.samples.map((s) => s.sector));
    expect(sectorsSeen).toEqual(new Set([1, 2, 3]));

    for (let i = 1; i < sim.samples.length; i += 1) {
      expect(sim.samples[i].distancePct).toBeGreaterThan(sim.samples[i - 1].distancePct);
      expect(sim.samples[i].socPct).toBeLessThanOrEqual(sim.samples[i - 1].socPct + 0.1);
      expect(sim.samples[i].speedKmh).toBeGreaterThan(0);
    }
  });

  it('records active regenerative braking spikes (regenKw > 0) inside circuit braking zones', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const sim = simulateTrackTelemetry(spec, {
      circuitId: 'dainam-dry',
      driveMode: 'track',
      attackLaps: 1,
      startingSocPct: 90,
    });

    const brakingSamples = sim.samples.filter((s) => s.regenKw > 0);
    expect(brakingSamples.length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...brakingSamples.map((s) => s.regenKw))).toBeLessThanOrEqual(
      spec.model.peakChargeKw,
    );
  });

  it('clamps out-of-range attack laps and starting SOC defensively without NaN or Infinity', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const clamped = simulateTrackTelemetry(spec, {
      circuitId: 'saigon-wet',
      driveMode: 'track',
      attackLaps: 99,
      startingSocPct: 150,
    });

    expect(clamped.attackLaps).toBe(5);
    expect(Number.isFinite(clamped.lapTimeSec)).toBe(true);
    expect(clamped.endSocPct).toBeLessThanOrEqual(100);
    expect(clamped.endSocPct).toBeGreaterThanOrEqual(5);
  });

  it('computes average speed consistently from circuit length and predicted lap time', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const sim = simulateTrackTelemetry(spec, DEFAULT_TRACK_SIM_INPUT);
    const expectedAvg = Number(((sim.circuit.lengthKm / sim.lapTimeSec) * 3600).toFixed(1));
    expect(sim.avgSpeedKmh).toBe(expectedAvg);
    expect(sim.topSpeedKmh).toBeGreaterThan(sim.avgSpeedKmh);
  });

  it('produces identical deterministic outputs across repeated invocations with identical inputs', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const a = simulateTrackTelemetry(spec, DEFAULT_TRACK_SIM_INPUT);
    const b = simulateTrackTelemetry(spec, DEFAULT_TRACK_SIM_INPUT);
    expect(a).toEqual(b);
  });
});
