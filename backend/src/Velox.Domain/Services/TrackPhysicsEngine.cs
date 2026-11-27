using Velox.Domain.Catalog;
using Velox.Domain.Models;

namespace Velox.Domain.Services;

public sealed class TrackPhysicsEngine
{
    private const double GravityMs2 = 9.80665;
    private const double InverterDriveEff = 0.915;
    private const double RegenElectricalEff = 0.78;
    private const double UsablePackFraction = 0.95;
    private const double StandardAirPressurePa = 101_325.0;
    private const double SpecificGasConstantAir = 287.05;

    private sealed record ModeParams(
        double PowerScale,
        double CornerCommit,
        double FrontBiasBase,
        double RegenScale,
        double ThermalHeatFactor,
        double TopSpeedFactor);

    private static readonly IReadOnlyDictionary<string, ModeParams> Modes =
        new Dictionary<string, ModeParams>(StringComparer.OrdinalIgnoreCase)
        {
            ["eco"] = new(0.64, 0.84, 0.34, 0.92, 0.52, 0.84),
            ["sport"] = new(0.92, 0.94, 0.41, 1.0, 0.84, 0.96),
            ["track"] = new(1.08, 1.0, 0.44, 1.06, 1.08, 1.0),
        };

    public static string FormatLapTime(double seconds)
    {
        var safeSec = Math.Max(0.0, seconds);
        var mins = (int)Math.Floor(safeSec / 60.0);
        var rem = safeSec - mins * 60.0;
        var wholeSec = (int)Math.Floor(rem);
        var hundredths = (int)Math.Round((rem - wholeSec) * 100.0, MidpointRounding.AwayFromZero);
        if (hundredths == 100)
        {
            wholeSec += 1;
            hundredths = 0;
        }
        if (wholeSec >= 60)
        {
            mins += 1;
            wholeSec -= 60;
        }

        return $"{mins}:{wholeSec:00}.{hundredths:00}";
    }

    public (TrackSimulationResponse? Result, string? ValidationError) Simulate(
        TrackSimulationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.CircuitId) ||
            !VeloxCatalog.Circuits.TryGetValue(request.CircuitId, out var circuit))
        {
            return (null, $"Unsupported circuitId '{request.CircuitId}'. Valid values: saigon-wet, dainam-dry, nurburgring.");
        }

        if (string.IsNullOrWhiteSpace(request.ModelId) ||
            !VeloxCatalog.Models.TryGetValue(request.ModelId, out var model))
        {
            return (null, $"Unsupported modelId '{request.ModelId}'. Valid values: gt9, crossx, urbans.");
        }

        if (!VeloxCatalog.Rims.TryGetValue(request.RimSize, out var rim))
        {
            return (null, $"Unsupported rimSize '{request.RimSize}'. Valid values: 19, 20, 21.");
        }

        var driveModeKey = string.IsNullOrWhiteSpace(request.DriveMode) ? "track" : request.DriveMode.ToLowerInvariant();
        if (!Modes.TryGetValue(driveModeKey, out var mode))
        {
            return (null, $"Unsupported driveMode '{request.DriveMode}'. Valid values: eco, sport, track.");
        }

        var attackLaps = Math.Clamp(request.AttackLaps, 1, 5);
        var startingSocPct = Math.Clamp(request.StartingSocPct, 20, 100);
        var ambientTempC = Math.Clamp(request.AmbientTempOverrideC ?? circuit.AmbientTempC, -5.0, 45.0);

        var effectiveCd = model.DragCoefficientCd + rim.AeroCdDelta +
                          (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdCdDelta : 0.0);
        var effectiveWeightKg = model.CurbWeightKg + rim.WeightDeltaKg +
                                (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdWeightKg : 0);

        var airDensity = ComputeAirDensity(ambientTempC);
        var massKg = effectiveWeightKg + 78.0;
        var isAwd = !string.Equals(model.Id, "urbans", StringComparison.OrdinalIgnoreCase);

        var rimGripFactor = rim.Size == 21 ? 1.06 : rim.Size == 20 ? 1.025 : 0.985;
        var chassisCgFactor = model.Id switch
        {
            "gt9" => 1.05,
            "urbans" => 1.01,
            _ => 0.92
        };
        var awdCornerExitFactor = isAwd ? 1.04 : 0.95;

        var activeWingCl = (model.Id switch
        {
            "gt9" => 0.24,
            "urbans" => 0.16,
            _ => 0.14
        }) + (driveModeKey == "eco" ? 0.18 : 0.48);
        var effectiveTrackCd = effectiveCd + (driveModeKey == "eco" ? 0.008 : 0.018);

        var batteryTempStartC = Math.Round(Math.Max(24.0, ambientTempC + 6.0), 1, MidpointRounding.AwayFromZero);
        var coolingCapacityKw = model.Id == "gt9" ? 24.0 : model.Id == "crossx" ? 21.0 : 18.0;
        var lengthThermalFactor = Math.Min(2.15, Math.Pow(circuit.LengthKm / 4.0, 0.42));
        var powerHeatRatio = (model.PowerKw * mode.PowerScale) / (coolingCapacityKw * 24.0);
        var ambientExcessC = Math.Max(0.0, ambientTempC - 20.0);

        var tempRisePerLapC =
            (2.4 + powerHeatRatio * 2.8) *
            circuit.ThermalStressIndex *
            mode.ThermalHeatFactor *
            lengthThermalFactor *
            (1.0 + ambientExcessC * 0.015);

        var batteryPeakTempC = Math.Round(
            Math.Min(68.5, batteryTempStartC + tempRisePerLapC * Math.Pow(attackLaps, 0.78)),
            1,
            MidpointRounding.AwayFromZero);

        var rawThermalDeratingPct = batteryPeakTempC <= 46.0
            ? 0.0
            : Math.Min(26.0, (batteryPeakTempC - 46.0) * 1.15);
        var lowSocDeratingPct = startingSocPct >= 35
            ? 0.0
            : ((35.0 - startingSocPct) / 15.0) * 9.5;

        var thermalDeratingPct = Math.Round(
            Math.Min(30.0, rawThermalDeratingPct + lowSocDeratingPct),
            1,
            MidpointRounding.AwayFromZero);

        var sustainedPowerKw = (int)Math.Round(
            model.PowerKw * mode.PowerScale * (1.0 - thermalDeratingPct / 100.0),
            MidpointRounding.AwayFromZero);

        var wetStabilityShift = string.Equals(circuit.SurfaceCondition, "wet", StringComparison.OrdinalIgnoreCase)
            ? 0.05
            : 0.0;
        var frontTorquePct = isAwd
            ? (int)Math.Round(Math.Clamp((mode.FrontBiasBase + wetStabilityShift) * 100.0, 26.0, 50.0))
            : 0;
        var rearTorquePct = 100 - frontTorquePct;

        var usablePackKwh = model.BatteryGrossKwh * UsablePackFraction * ComputeBatteryThermalFactor(ambientTempC);

        var sectorTimes = new double[3];
        var totalLapTimeSec = 0.0;
        var topSpeedKmh = 0.0;
        var peakLateralG = 0.0;
        var weightedLatGSum = 0.0;
        var peakDownforceKg = 0;
        var grossLapEnergyKwh = 0.0;
        var regenRecoveredKwh = 0.0;

        var samples = new List<TrackTelemetrySample>(37);
        const int samplesPerSector = 12;
        var cumulativeDistanceKm = 0.0;
        double runningSocPct = startingSocPct;

        for (var sIdx = 0; sIdx < circuit.Sectors.Count; sIdx++)
        {
            var sector = circuit.Sectors[sIdx];
            var sectorLenM = sector.LengthKm * 1000.0;
            var straightLenM = sectorLenM * sector.StraightShare;
            var cornerLenM = sectorLenM - straightLenM;

            var baseCornerMu = circuit.GripMu * rimGripFactor * chassisCgFactor * mode.CornerCommit;
            var apexSpeedMs = Math.Sqrt(baseCornerMu * GravityMs2 * sector.CornerRadiusM);
            for (var iter = 0; iter < 2; iter++)
            {
                var dfN = 0.5 * airDensity * activeWingCl * model.FrontalAreaM2 * apexSpeedMs * apexSpeedMs;
                var effectiveCornerG = baseCornerMu * (1.0 + dfN / (massKg * GravityMs2));
                apexSpeedMs = Math.Sqrt(effectiveCornerG * GravityMs2 * sector.CornerRadiusM);
            }

            var apexSpeedKmh = Math.Min(sector.SpeedCapKmh * 0.82, apexSpeedMs * 3.6);
            var finalApexMs = apexSpeedKmh / 3.6;
            var apexDfN = 0.5 * airDensity * activeWingCl * model.FrontalAreaM2 * finalApexMs * finalApexMs;
            var sectorLateralG = Math.Round(
                Math.Min(1.85, (finalApexMs * finalApexMs) / (sector.CornerRadiusM * GravityMs2)),
                2,
                MidpointRounding.AwayFromZero);

            if (sectorLateralG > peakLateralG) peakLateralG = sectorLateralG;
            weightedLatGSum += sectorLateralG * sector.LengthKm;

            var effectivePowerToMassWPerKg = (sustainedPowerKw * 1000.0) / massKg;
            var meanBurstSpeedMs = Math.Max(26.0, finalApexMs * 1.48);
            var powerLimitedAccelMs2 = (effectivePowerToMassWPerKg * InverterDriveEff) / meanBurstSpeedMs;
            var gripLimitedAccelMs2 = circuit.GripMu * GravityMs2 * 0.72 * awdCornerExitFactor;
            var avgStraightAccelMs2 = Math.Min(gripLimitedAccelMs2, powerLimitedAccelMs2);

            var burstDivisor = Math.Max(1.4, sector.BrakingZones * 0.68);
            var mainBurstLenM = Math.Min(straightLenM * 0.72, (straightLenM / burstDivisor) * 1.45);
            var kinematicTrapMs = Math.Sqrt(finalApexMs * finalApexMs + 2.0 * avgStraightAccelMs2 * mainBurstLenM);
            var aeroVmaxMs = Math.Cbrt(
                (sustainedPowerKw * 1000.0 * InverterDriveEff) /
                Math.Max(0.18, 0.5 * airDensity * effectiveTrackCd * model.FrontalAreaM2));
            var effectiveCapMs = Math.Min(model.TopSpeedKmh * mode.TopSpeedFactor, sector.SpeedCapKmh) / 3.6;
            var sectorTrapMs = Math.Min(effectiveCapMs, Math.Min(aeroVmaxMs, kinematicTrapMs));
            var sectorTrapKmh = sectorTrapMs * 3.6;
            if (sectorTrapKmh > topSpeedKmh) topSpeedKmh = sectorTrapKmh;

            var peakDfN = 0.5 * airDensity * activeWingCl * model.FrontalAreaM2 * sectorTrapMs * sectorTrapMs;
            var sectorPeakDfKg = (int)Math.Round(peakDfN / GravityMs2, MidpointRounding.AwayFromZero);
            if (sectorPeakDfKg > peakDownforceKg) peakDownforceKg = sectorPeakDfKg;

            var thermalPacePenalty = 1.0 + (thermalDeratingPct / 100.0) * 0.16;
            var avgStraightMs = Math.Max(14.0, finalApexMs * 0.44 + sectorTrapMs * 0.56);
            var sectorTime = (cornerLenM / Math.Max(10.0, finalApexMs) + straightLenM / avgStraightMs) * thermalPacePenalty;
            sectorTimes[sIdx] = Math.Round(sectorTime, 2, MidpointRounding.AwayFromZero);
            totalLapTimeSec += sectorTime;

            var meanSectorMs = sectorLenM / sectorTime;
            var aeroEnergyJ = 0.5 * airDensity * effectiveTrackCd * model.FrontalAreaM2 * meanSectorMs * meanSectorMs * sectorLenM;
            var rollEnergyJ = rim.RollingResistanceCoeff * (massKg * GravityMs2 + apexDfN * 0.5) * sectorLenM;
            var climbEnergyJ = Math.Max(0.0, massKg * GravityMs2 * sector.ElevationDeltaM);
            var brakeDeltaKineticJ = 0.5 * massKg * Math.Max(0.0, sectorTrapMs * sectorTrapMs - finalApexMs * finalApexMs);
            var totalBrakingZonesJ = brakeDeltaKineticJ * sector.BrakingZones * 0.56;

            var sectorGrossKwh = (aeroEnergyJ + rollEnergyJ + climbEnergyJ + totalBrakingZonesJ) / (3_600_000.0 * InverterDriveEff);
            var sectorRegenKwh = (totalBrakingZonesJ * circuit.RegenCaptureFactor * RegenElectricalEff * mode.RegenScale) / 3_600_000.0;

            grossLapEnergyKwh += sectorGrossKwh;
            regenRecoveredKwh += sectorRegenKwh;

            var netSectorKwh = Math.Max(0.05, sectorGrossKwh - sectorRegenKwh);
            var sectorSocDrop = (netSectorKwh / usablePackKwh) * 100.0;

            for (var i = 0; i < samplesPerSector; i++)
            {
                var frac = i / (double)samplesPerSector;
                var distKm = cumulativeDistanceKm + frac * sector.LengthKm;
                var distancePct = Math.Round((distKm / circuit.LengthKm) * 100.0, 1, MidpointRounding.AwayFromZero);

                var wavePhase = frac * Math.PI * 2.0;
                var speedMix = frac < 0.55
                    ? Math.Sin((frac / 0.55) * (Math.PI / 2.0))
                    : Math.Max(0.06, Math.Cos(((frac - 0.55) / 0.45) * (Math.PI / 2.0)));
                var speedKmh = Math.Round(apexSpeedKmh + (sectorTrapKmh - apexSpeedKmh) * speedMix, 1, MidpointRounding.AwayFromZero);

                var cornerWeight = Math.Max(0.08, 1.0 - speedMix * 0.88);
                var lateralG = Math.Round(
                    Math.Min(peakLateralG, sectorLateralG * cornerWeight * (0.9 + 0.1 * Math.Abs(Math.Sin(wavePhase)))),
                    2,
                    MidpointRounding.AwayFromZero);

                var isBrakingZone = frac is >= 0.52 and <= 0.74;
                var regenKw = isBrakingZone
                    ? (int)Math.Round(Math.Min(model.PeakChargeKw * 0.92, (sectorRegenKwh * 3600.0) / Math.Max(3.0, sectorTime * 0.22)))
                    : 0;

                var sampleFrontPct = isAwd
                    ? Math.Clamp(frontTorquePct + (isBrakingZone ? -6 : cornerWeight > 0.5 ? 3 : -2), 24, 52)
                    : 0;

                var sampleSocPct = Math.Round(Math.Max(5.0, runningSocPct - sectorSocDrop * frac), 1, MidpointRounding.AwayFromZero);
                var lapProgressFrac = distKm / circuit.LengthKm;
                var sampleTempC = Math.Round(
                    batteryTempStartC + (batteryPeakTempC - batteryTempStartC) * Math.Min(1.0, 0.35 + lapProgressFrac * 0.65),
                    1,
                    MidpointRounding.AwayFromZero);

                samples.Add(new TrackTelemetrySample(
                    DistancePct: distancePct,
                    DistanceKm: Math.Round(distKm, 2, MidpointRounding.AwayFromZero),
                    SpeedKmh: speedKmh,
                    LateralG: lateralG,
                    SocPct: sampleSocPct,
                    BatteryTempC: sampleTempC,
                    FrontTorquePct: sampleFrontPct,
                    RegenKw: regenKw,
                    Sector: sector.Sector));
            }

            cumulativeDistanceKm += sector.LengthKm;
            runningSocPct = Math.Max(5.0, runningSocPct - sectorSocDrop);
        }

        var lastSpeed = samples.Count > 0
            ? Math.Round(Math.Min(topSpeedKmh, samples[^1].SpeedKmh * 1.08), 1, MidpointRounding.AwayFromZero)
            : Math.Round(topSpeedKmh * 0.85, 1, MidpointRounding.AwayFromZero);

        samples.Add(new TrackTelemetrySample(
            DistancePct: 100.0,
            DistanceKm: circuit.LengthKm,
            SpeedKmh: lastSpeed,
            LateralG: 0.18,
            SocPct: Math.Round(runningSocPct, 1, MidpointRounding.AwayFromZero),
            BatteryTempC: batteryPeakTempC,
            FrontTorquePct: frontTorquePct,
            RegenKw: 0,
            Sector: 3));

        var lapTimeSec = Math.Round(totalLapTimeSec, 2, MidpointRounding.AwayFromZero);
        var avgSpeedKmh = Math.Round((circuit.LengthKm / lapTimeSec) * 3600.0, 1, MidpointRounding.AwayFromZero);
        var avgLateralG = Math.Round(weightedLatGSum / circuit.LengthKm, 2, MidpointRounding.AwayFromZero);

        var roundedGrossKwh = Math.Round(grossLapEnergyKwh, 2, MidpointRounding.AwayFromZero);
        var roundedRegenKwh = Math.Round(regenRecoveredKwh, 2, MidpointRounding.AwayFromZero);
        var netLapEnergyKwh = Math.Round(Math.Max(0.2, roundedGrossKwh - roundedRegenKwh), 2, MidpointRounding.AwayFromZero);
        var regenEfficiencyPct = Math.Round(
            Math.Min(48.0, (roundedRegenKwh / Math.Max(0.1, roundedGrossKwh)) * 100.0),
            1,
            MidpointRounding.AwayFromZero);

        var singleLapSocPct = (netLapEnergyKwh / usablePackKwh) * 100.0;
        var totalSocUsedPct = Math.Round(
            Math.Min(startingSocPct - 5.0, singleLapSocPct * attackLaps),
            1,
            MidpointRounding.AwayFromZero);
        var endSocPct = Math.Round(Math.Max(5.0, startingSocPct - totalSocUsedPct), 1, MidpointRounding.AwayFromZero);

        var result = new TrackSimulationResponse(
            CircuitId: circuit.Id,
            CircuitName: circuit.Name,
            SurfaceCondition: circuit.SurfaceCondition,
            CircuitLengthKm: circuit.LengthKm,
            ModelId: model.Id,
            DriveMode: driveModeKey,
            AttackLaps: attackLaps,
            LapTimeSec: lapTimeSec,
            LapTimeFormatted: FormatLapTime(lapTimeSec),
            SectorTimesSec: sectorTimes,
            TopSpeedKmh: (int)Math.Round(topSpeedKmh, MidpointRounding.AwayFromZero),
            AvgSpeedKmh: avgSpeedKmh,
            PeakLateralG: Math.Round(peakLateralG, 2, MidpointRounding.AwayFromZero),
            AvgLateralG: avgLateralG,
            PeakDownforceKg: peakDownforceKg,
            BatteryTempStartC: batteryTempStartC,
            BatteryPeakTempC: batteryPeakTempC,
            ThermalDeratingPct: thermalDeratingPct,
            SustainedPowerKw: sustainedPowerKw,
            FrontTorquePct: frontTorquePct,
            RearTorquePct: rearTorquePct,
            GrossLapEnergyKwh: roundedGrossKwh,
            RegenRecoveredKwh: roundedRegenKwh,
            NetLapEnergyKwh: netLapEnergyKwh,
            RegenEfficiencyPct: regenEfficiencyPct,
            SocUsedPct: totalSocUsedPct,
            EndSocPct: endSocPct,
            Samples: samples);

        return (result, null);
    }

    private static double ComputeAirDensity(double ambientTempC)
    {
        var clamped = Math.Clamp(ambientTempC, -20.0, 55.0);
        var kelvin = clamped + 273.15;
        return Math.Round(StandardAirPressurePa / (SpecificGasConstantAir * kelvin), 4, MidpointRounding.AwayFromZero);
    }

    private static double ComputeBatteryThermalFactor(double ambientTempC)
    {
        if (ambientTempC is >= 18.0 and <= 28.0) return 1.0;
        if (ambientTempC < 18.0)
        {
            return Math.Round(Math.Max(0.76, 1.0 - (18.0 - ambientTempC) * 0.0085), 4, MidpointRounding.AwayFromZero);
        }

        return Math.Round(Math.Max(0.88, 1.0 - (ambientTempC - 28.0) * 0.0045), 4, MidpointRounding.AwayFromZero);
    }
}
