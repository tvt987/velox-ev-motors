using Velox.Domain.Catalog;
using Velox.Domain.Models;

namespace Velox.Domain.Services;

public sealed class GhostTelemetryEngine
{
    private const double GravityMs2 = 9.80665;
    private const double AirDensityStandard = 1.215;
    private const double DrivetrainEff = 0.92;
    private const double RegenElectricalEff = 0.81;

    private sealed record VehiclePhysicsProfile(
        int PowerKw,
        double MassKg,
        double DragCd,
        double DownforceCl,
        double FrontalAreaM2,
        int TopSpeedKmh,
        double GripFactor,
        double ExitTractionFactor,
        double RegenBonus,
        double RollCoeff);

    private sealed record SectorSolution(
        double SectorTimeSec,
        double SpeedTraceKmh,
        double ApexG,
        double RegenKwh,
        double BrakingG);

    public static string FormatTimeDelta(double deltaSec)
    {
        var rounded = Math.Round(deltaSec, 2, MidpointRounding.AwayFromZero);
        if (Math.Abs(rounded) < 0.005) return "0.00s";
        return rounded > 0 ? $"+{rounded:0.00}s" : $"{rounded:0.00}s";
    }

    public (GhostCompareResponse? Result, string? ValidationError) Compare(GhostCompareRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.CircuitId) ||
            !VeloxCatalog.GhostCircuits.TryGetValue(request.CircuitId, out var circuit))
        {
            return (null, $"Unsupported circuitId '{request.CircuitId}'. Valid values: nurburgring, laguna-seca, suzuka-gp.");
        }

        if (string.IsNullOrWhiteSpace(request.CompetitorId) ||
            !VeloxCatalog.GhostCompetitors.TryGetValue(request.CompetitorId, out var competitor))
        {
            return (null, $"Unsupported competitorId '{request.CompetitorId}'. Valid values: taycan-turbo-gt, rimac-nevera.");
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

        var aeroKey = string.IsNullOrWhiteSpace(request.AeroPackageId) ? "gt-standard" : request.AeroPackageId;
        if (!VeloxCatalog.AeroPackages.TryGetValue(aeroKey, out var aeroPackage))
        {
            return (null, $"Unsupported aeroPackageId '{aeroKey}'. Valid values: gt-standard, forged-carbon.");
        }

        var wheelKey = string.IsNullOrWhiteSpace(request.WheelStyleId) ? "aero-blade" : request.WheelStyleId;
        if (!VeloxCatalog.WheelStyles.TryGetValue(wheelKey, out var wheelStyle))
        {
            return (null, $"Unsupported wheelStyleId '{wheelKey}'. Valid values: aero-blade, track-mesh.");
        }

        var tireKey = string.IsNullOrWhiteSpace(request.TireCompoundId) ? "cup-2r" : request.TireCompoundId;
        if (!VeloxCatalog.TireCompounds.TryGetValue(tireKey, out var tire))
        {
            return (null, $"Unsupported tireCompoundId '{tireKey}'. Valid values: cup-2r, trofeo-rs.");
        }

        var effectiveCd = model.DragCoefficientCd +
                          rim.AeroCdDelta +
                          aeroPackage.AeroCdDelta +
                          wheelStyle.AeroCdDelta +
                          (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdCdDelta : 0.0);
        var effectiveWeightKg = model.CurbWeightKg +
                                rim.WeightDeltaKg +
                                aeroPackage.WeightDeltaKg +
                                wheelStyle.WeightDeltaKg +
                                (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdWeightKg : 0);

        var apexPowerBoost = model.Id switch
        {
            "gt9" => 1.52,
            "crossx" => 1.32,
            _ => 1.24
        };
        var veloxTrackPowerKw = (int)Math.Round(model.PowerKw * apexPowerBoost, MidpointRounding.AwayFromZero);
        var veloxBaseCl = (model.Id switch
        {
            "gt9" => 0.62,
            "urbans" => 0.44,
            _ => 0.38
        }) + aeroPackage.DownforceClBonus;
        var rimGrip = rim.Size == 21 ? 1.04 : rim.Size == 20 ? 1.015 : 0.985;
        var awdFactor = string.Equals(model.Id, "urbans", StringComparison.OrdinalIgnoreCase) ? 0.94 : 1.03;

        var veloxProfile = new VehiclePhysicsProfile(
            PowerKw: veloxTrackPowerKw,
            MassKg: effectiveWeightKg + 75.0,
            DragCd: effectiveCd + 0.015,
            DownforceCl: veloxBaseCl,
            FrontalAreaM2: model.FrontalAreaM2,
            TopSpeedKmh: Math.Max(model.TopSpeedKmh, model.Id == "gt9" ? 320 : model.TopSpeedKmh + 10),
            GripFactor: rimGrip * wheelStyle.GripMultiplier * tire.GripMultiplier * (model.Id == "gt9" ? 1.04 : 0.96),
            ExitTractionFactor: awdFactor * tire.ExitTractionBonus,
            RegenBonus: tire.RegenBrakingBonus * 1.06,
            RollCoeff: rim.RollingResistanceCoeff * tire.RollDragFactor);

        var rivalProfile = new VehiclePhysicsProfile(
            PowerKw: competitor.PowerKw,
            MassKg: competitor.CurbWeightKg + 75.0,
            DragCd: competitor.DragCd,
            DownforceCl: competitor.DownforceCl,
            FrontalAreaM2: competitor.FrontalAreaM2,
            TopSpeedKmh: competitor.TopSpeedKmh,
            GripFactor: competitor.Id == "rimac-nevera" ? 1.065 : 1.052,
            ExitTractionFactor: competitor.Id == "rimac-nevera" ? 1.08 : 1.03,
            RegenBonus: competitor.Id == "rimac-nevera" ? 1.02 : 1.0,
            RollCoeff: 0.0085);

        var sectors = new List<GhostSectorSplitResponse>(circuit.Sectors.Count);
        var cumulativeDistanceKm = 0.0;
        var veloxTotalTime = 0.0;
        var rivalTotalTime = 0.0;
        var cumulativeDelta = 0.0;
        var veloxTopSpeed = 0.0;
        var rivalTopSpeed = 0.0;
        var veloxPeakApexG = 0.0;
        var rivalPeakApexG = 0.0;
        var veloxTotalRegen = 0.0;
        var rivalTotalRegen = 0.0;
        var veloxSectorsWon = 0;
        var rivalSectorsWon = 0;

        foreach (var sec in circuit.Sectors)
        {
            var vSol = SolveSector(sec, circuit, veloxProfile);
            var rSol = SolveSector(sec, circuit, rivalProfile);

            cumulativeDistanceKm += sec.LengthKm;
            veloxTotalTime += vSol.SectorTimeSec;
            rivalTotalTime += rSol.SectorTimeSec;

            var sectorDelta = Math.Round(vSol.SectorTimeSec - rSol.SectorTimeSec, 2, MidpointRounding.AwayFromZero);
            cumulativeDelta = Math.Round(cumulativeDelta + sectorDelta, 2, MidpointRounding.AwayFromZero);

            if (vSol.SpeedTraceKmh > veloxTopSpeed) veloxTopSpeed = vSol.SpeedTraceKmh;
            if (rSol.SpeedTraceKmh > rivalTopSpeed) rivalTopSpeed = rSol.SpeedTraceKmh;
            if (vSol.ApexG > veloxPeakApexG) veloxPeakApexG = vSol.ApexG;
            if (rSol.ApexG > rivalPeakApexG) rivalPeakApexG = rSol.ApexG;

            veloxTotalRegen += vSol.RegenKwh;
            rivalTotalRegen += rSol.RegenKwh;

            if (sectorDelta < -0.005) veloxSectorsWon += 1;
            else if (sectorDelta > 0.005) rivalSectorsWon += 1;

            sectors.Add(new GhostSectorSplitResponse(
                Sector: sec.Sector,
                SectorName: sec.Name,
                SectorLengthKm: sec.LengthKm,
                CumulativeDistanceKm: Math.Round(cumulativeDistanceKm, 2, MidpointRounding.AwayFromZero),
                DistancePct: Math.Round((cumulativeDistanceKm / circuit.LengthKm) * 100.0, 1, MidpointRounding.AwayFromZero),
                VeloxSpeedKmh: vSol.SpeedTraceKmh,
                RivalSpeedKmh: rSol.SpeedTraceKmh,
                VeloxApexG: vSol.ApexG,
                RivalApexG: rSol.ApexG,
                BrakingZoneIntensityPct: sec.BrakingIntensityPct,
                BrakingZoneG: vSol.BrakingG,
                VeloxRegenKwh: vSol.RegenKwh,
                RivalRegenKwh: rSol.RegenKwh,
                VeloxSectorTimeSec: vSol.SectorTimeSec,
                RivalSectorTimeSec: rSol.SectorTimeSec,
                SectorDeltaSec: sectorDelta,
                CumulativeDeltaSec: cumulativeDelta));
        }

        var veloxLapTimeSec = Math.Round(veloxTotalTime, 2, MidpointRounding.AwayFromZero);
        var rivalLapTimeSec = Math.Round(rivalTotalTime, 2, MidpointRounding.AwayFromZero);
        var finalDeltaSec = Math.Round(veloxLapTimeSec - rivalLapTimeSec, 2, MidpointRounding.AwayFromZero);
        var winner = finalDeltaSec < -0.01 ? "velox" : finalDeltaSec > 0.01 ? "rival" : "tie";
        var veloxLabel = model.Id == "gt9" ? "Velox Apex-R (GT-9)" : $"Velox Apex-R ({model.Code})";

        var result = new GhostCompareResponse(
            CircuitId: circuit.Id,
            CircuitCode: circuit.Code,
            CircuitName: circuit.Name,
            CircuitLengthKm: circuit.LengthKm,
            CompetitorId: competitor.Id,
            CompetitorName: competitor.Name,
            TireCompoundId: tire.Id,
            TireCompoundName: tire.Name,
            VeloxLabel: veloxLabel,
            AeroPackageName: aeroPackage.Name,
            WheelStyleName: wheelStyle.Name,
            VeloxLapTimeSec: veloxLapTimeSec,
            VeloxLapTimeFormatted: TrackPhysicsEngine.FormatLapTime(veloxLapTimeSec),
            RivalLapTimeSec: rivalLapTimeSec,
            RivalLapTimeFormatted: TrackPhysicsEngine.FormatLapTime(rivalLapTimeSec),
            FinalDeltaSec: finalDeltaSec,
            FinalDeltaFormatted: FormatTimeDelta(finalDeltaSec),
            Winner: winner,
            VeloxTopSpeedKmh: (int)Math.Round(veloxTopSpeed, MidpointRounding.AwayFromZero),
            RivalTopSpeedKmh: (int)Math.Round(rivalTopSpeed, MidpointRounding.AwayFromZero),
            VeloxPeakApexG: Math.Round(veloxPeakApexG, 2, MidpointRounding.AwayFromZero),
            RivalPeakApexG: Math.Round(rivalPeakApexG, 2, MidpointRounding.AwayFromZero),
            VeloxTotalRegenKwh: Math.Round(veloxTotalRegen, 2, MidpointRounding.AwayFromZero),
            RivalTotalRegenKwh: Math.Round(rivalTotalRegen, 2, MidpointRounding.AwayFromZero),
            VeloxSectorsWon: veloxSectorsWon,
            RivalSectorsWon: rivalSectorsWon,
            Sectors: sectors);

        return (result, null);
    }

    private static SectorSolution SolveSector(
        GhostSectorSpec sector,
        GhostCircuitSpec circuit,
        VehiclePhysicsProfile vehicle)
    {
        var sectorLenM = sector.LengthKm * 1000.0;
        var straightLenM = sectorLenM * sector.StraightShare;
        var cornerLenM = sectorLenM - straightLenM;

        var baseMu = circuit.BaseGripMu * vehicle.GripFactor;
        var apexMs = Math.Sqrt(baseMu * GravityMs2 * sector.CornerRadiusM);
        for (var i = 0; i < 3; i++)
        {
            var dfN = 0.5 * AirDensityStandard * vehicle.DownforceCl * vehicle.FrontalAreaM2 * apexMs * apexMs;
            var effMu = baseMu * (1.0 + dfN / (vehicle.MassKg * GravityMs2));
            apexMs = Math.Sqrt(effMu * GravityMs2 * sector.CornerRadiusM);
        }

        var maxApexKmh = Math.Min(sector.SpeedCapKmh * 0.86, vehicle.TopSpeedKmh * 0.92);
        var apexKmh = Math.Min(maxApexKmh, apexMs * 3.6);
        var finalApexMs = apexKmh / 3.6;

        var apexG = Math.Round(
            Math.Min(2.15, (finalApexMs * finalApexMs) / (sector.CornerRadiusM * GravityMs2)),
            2,
            MidpointRounding.AwayFromZero);

        var powerWPerKg = (vehicle.PowerKw * 1000.0 * DrivetrainEff) / vehicle.MassKg;
        var meanBurstMs = Math.Max(28.0, finalApexMs * 1.42);
        var powerAccel = powerWPerKg / meanBurstMs;
        var gripAccel = baseMu * GravityMs2 * 0.78 * vehicle.ExitTractionFactor;
        var straightAccel = Math.Min(gripAccel, powerAccel);

        var climbPenalty = sector.ElevationDeltaM > 0
            ? Math.Max(0.88, 1.0 - sector.ElevationDeltaM * 0.0012)
            : 1.02;
        var burstDistM = Math.Max(60.0, straightLenM * 0.68);
        var kinematicTrapMs = Math.Sqrt(
            finalApexMs * finalApexMs + 2.0 * straightAccel * climbPenalty * burstDistM);
        var aeroVmaxMs = Math.Cbrt(
            (vehicle.PowerKw * 1000.0 * DrivetrainEff) /
            Math.Max(0.16, 0.5 * AirDensityStandard * vehicle.DragCd * vehicle.FrontalAreaM2));
        var capMs = Math.Min(vehicle.TopSpeedKmh, sector.SpeedCapKmh) / 3.6;
        var trapMs = Math.Min(capMs, Math.Min(aeroVmaxMs, kinematicTrapMs));
        var trapKmh = trapMs * 3.6;

        var avgStraightMs = Math.Max(18.0, finalApexMs * 0.4 + trapMs * 0.6);
        var rollTimeFactor = 1.0 + (vehicle.RollCoeff - 0.008) * 1.6;
        var sectorTimeSec = Math.Round(
            (cornerLenM / Math.Max(12.0, finalApexMs) + straightLenM / avgStraightMs) * rollTimeFactor,
            2,
            MidpointRounding.AwayFromZero);

        var brakeIntensity = sector.BrakingIntensityPct / 100.0;
        var deltaKineticJ = Math.Max(
            0.0,
            0.5 * vehicle.MassKg * (trapMs * trapMs - finalApexMs * finalApexMs) * (0.45 + brakeIntensity * 0.55));
        var regenKwh = Math.Round(
            (deltaKineticJ * circuit.RegenCaptureFactor * RegenElectricalEff * vehicle.RegenBonus) / 3_600_000.0,
            3,
            MidpointRounding.AwayFromZero);
        var brakingG = Math.Round(
            Math.Min(1.95, (0.75 + brakeIntensity * 0.92) * vehicle.GripFactor),
            2,
            MidpointRounding.AwayFromZero);

        var speedTraceKmh = Math.Round(
            apexKmh * (1.0 - sector.StraightShare * 0.65) + trapKmh * (sector.StraightShare * 0.65),
            1,
            MidpointRounding.AwayFromZero);

        return new SectorSolution(sectorTimeSec, speedTraceKmh, apexG, regenKwh, brakingG);
    }
}
