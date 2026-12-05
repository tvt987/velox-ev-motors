using Velox.Domain.Catalog;

namespace Velox.Domain.Services;

public sealed record RangePhysicsRequest(
    string ModelId,
    int RimSize,
    bool AutonomousFsd = true,
    string AeroPackageId = "gt-standard",
    string WheelStyleId = "aero-blade",
    double SpeedKmh = 100.0,
    double AmbientTempC = 28.0,
    string HvacMode = "standard",
    double HeadwindKmh = 0.0);

public sealed record RangePhysicsResponse(
    int RealWorldRangeKm,
    int WltpRangeKm,
    int DeltaKm,
    double DeltaPct,
    int ConsumptionWhPerKm,
    double ConsumptionKwhPer100Km,
    double AeroPowerKw,
    double RollingPowerKw,
    double HvacAuxPowerKw,
    double TotalMechanicalWheelPowerKw,
    double TotalBatteryDrawKw,
    int AeroSharePct,
    int RollingSharePct,
    int HvacSharePct,
    double AirDensityKgM3,
    double BatteryThermalFactor,
    double UsableBatteryKwh);

public sealed record DragKinematicsRequest(
    string ModelId,
    int RimSize = 20,
    bool AutonomousFsd = true,
    string AeroPackageId = "gt-standard",
    string WheelStyleId = "aero-blade",
    string DriveMode = "track",
    string Surface = "dry",
    double BatterySocPct = 92.0);

public sealed record DragKinematicsResponse(
    string DriveMode,
    string Surface,
    double ZeroTo100Sec,
    double ZeroTo200Sec,
    double ZeroTo400mSec,
    double Trap400mKmh,
    double QuarterMileSec,
    double QuarterMileTrapKmh,
    double PeakAccelerationG,
    int PeakTorqueNm,
    int PeakPowerKw,
    double PeakBatteryDischargeKw,
    int MaxDownforceKg);

public sealed class RangeAndDragPhysicsEngine
{
    private const double GravityMs2 = 9.80665;
    private const double UsableBatteryFraction = 0.95;
    private const double RangeDrivetrainEff = 0.91;
    private const double BaseAuxPowerKw = 0.45;
    private const double StandardAirPressurePa = 101_325.0;
    private const double SpecificGasConstantAir = 287.05;

    private const double FourHundredMeters = 400.0;
    private const double QuarterMileMeters = 402.336;
    private const double LaunchDrivetrainEff = 0.925;
    private const double InverterDischargeEff = 0.905;
    private const double AutoWingThresholdKmh = 120.0;

    public static double ComputeAirDensity(double ambientTempC)
    {
        var clampedTemp = Math.Clamp(ambientTempC, -20.0, 55.0);
        var tempKelvin = clampedTemp + 273.15;
        return Math.Round(
            StandardAirPressurePa / (SpecificGasConstantAir * tempKelvin),
            4,
            MidpointRounding.AwayFromZero);
    }

    public static double ComputeBatteryThermalFactor(double ambientTempC)
    {
        if (ambientTempC is >= 18.0 and <= 28.0)
        {
            return 1.0;
        }

        if (ambientTempC < 18.0)
        {
            var coldDelta = 18.0 - ambientTempC;
            return Math.Round(Math.Max(0.76, 1.0 - coldDelta * 0.0085), 4, MidpointRounding.AwayFromZero);
        }

        var heatDelta = ambientTempC - 28.0;
        return Math.Round(Math.Max(0.88, 1.0 - heatDelta * 0.0045), 4, MidpointRounding.AwayFromZero);
    }

    public static double ComputeHvacPowerKw(double ambientTempC, string hvacMode)
    {
        var mode = (hvacMode ?? "standard").Trim().ToLowerInvariant();
        if (mode == "off")
        {
            return 0.0;
        }

        var modeMultiplier = mode switch
        {
            "eco" => 0.65,
            "max" => 1.48,
            _ => 1.0,
        };

        var tempDiff = Math.Abs(ambientTempC - 22.0);
        var baseLoad = 0.42 + tempDiff * (ambientTempC < 22.0 ? 0.13 : 0.115);
        return Math.Round(baseLoad * modeMultiplier, 2, MidpointRounding.AwayFromZero);
    }

    public (RangePhysicsResponse? Result, string? ValidationError) SimulateRealWorldRange(RangePhysicsRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ModelId) ||
            !VeloxCatalog.Models.TryGetValue(request.ModelId, out var model))
        {
            return (null, $"Unsupported modelId '{request.ModelId}'.");
        }

        if (!VeloxCatalog.Rims.TryGetValue(request.RimSize, out var rim))
        {
            return (null, $"Unsupported rimSize '{request.RimSize}'.");
        }

        var aeroKey = string.IsNullOrWhiteSpace(request.AeroPackageId) ? "gt-standard" : request.AeroPackageId;
        if (!VeloxCatalog.AeroPackages.TryGetValue(aeroKey, out var aeroPackage))
        {
            return (null, $"Unsupported aeroPackageId '{aeroKey}'.");
        }

        var wheelKey = string.IsNullOrWhiteSpace(request.WheelStyleId) ? "aero-blade" : request.WheelStyleId;
        if (!VeloxCatalog.WheelStyles.TryGetValue(wheelKey, out var wheelStyle))
        {
            return (null, $"Unsupported wheelStyleId '{wheelKey}'.");
        }

        var wltpRangeKm = Math.Max(
            250,
            model.WltpRangeKm +
            rim.WltpRangeDeltaKm +
            aeroPackage.WltpRangeDeltaKm +
            wheelStyle.WltpRangeDeltaKm +
            (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdWltpDeltaKm : 0));

        var effectiveCd = Math.Round(
            model.DragCoefficientCd +
            rim.AeroCdDelta +
            aeroPackage.AeroCdDelta +
            wheelStyle.AeroCdDelta +
            (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdCdDelta : 0.0),
            3,
            MidpointRounding.AwayFromZero);

        var effectiveWeightKg =
            model.CurbWeightKg +
            rim.WeightDeltaKg +
            aeroPackage.WeightDeltaKg +
            wheelStyle.WeightDeltaKg +
            (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdWeightKg : 0);

        var speedKmh = Math.Clamp(request.SpeedKmh, 40.0, 180.0);
        var speedMs = speedKmh / 3.6;
        var headwindMs = request.HeadwindKmh / 3.6;
        var relativeAirMs = Math.Max(0.0, speedMs + headwindMs);

        var airDensity = ComputeAirDensity(request.AmbientTempC);
        var batteryThermalFactor = ComputeBatteryThermalFactor(request.AmbientTempC);

        var aeroForceN = 0.5 * airDensity * effectiveCd * model.FrontalAreaM2 * relativeAirMs * relativeAirMs;
        var aeroPowerKw = (aeroForceN * speedMs) / 1000.0;

        var loadedMassKg = effectiveWeightKg + 80.0;
        var rollingForceN = rim.RollingResistanceCoeff * loadedMassKg * GravityMs2;
        var rollingPowerKw = (rollingForceN * speedMs) / 1000.0;

        var totalMechanicalWheelPowerKw = aeroPowerKw + rollingPowerKw;
        var tractionBatteryDrawKw = totalMechanicalWheelPowerKw / RangeDrivetrainEff;

        var hvacPowerKw = ComputeHvacPowerKw(request.AmbientTempC, request.HvacMode);
        var hvacAuxPowerKw = BaseAuxPowerKw + hvacPowerKw;
        var totalBatteryDrawKw = tractionBatteryDrawKw + hvacAuxPowerKw;

        var usableBatteryKwh = model.BatteryGrossKwh * UsableBatteryFraction * batteryThermalFactor;
        var hoursOfDriving = usableBatteryKwh / totalBatteryDrawKw;
        var realWorldRangeKm = (int)Math.Round(speedKmh * hoursOfDriving, MidpointRounding.AwayFromZero);

        var consumptionKwhPer100Km = Math.Round((totalBatteryDrawKw / speedKmh) * 100.0, 1, MidpointRounding.AwayFromZero);
        var consumptionWhPerKm = (int)Math.Round(consumptionKwhPer100Km * 10.0, MidpointRounding.AwayFromZero);

        var deltaKm = realWorldRangeKm - wltpRangeKm;
        var deltaPct = Math.Round((deltaKm / (double)wltpRangeKm) * 100.0, 1, MidpointRounding.AwayFromZero);

        var aeroBatteryKw = aeroPowerKw / RangeDrivetrainEff;
        var rollingBatteryKw = rollingPowerKw / RangeDrivetrainEff;
        var aeroSharePct = (int)Math.Round((aeroBatteryKw / totalBatteryDrawKw) * 100.0, MidpointRounding.AwayFromZero);
        var rollingSharePct = (int)Math.Round((rollingBatteryKw / totalBatteryDrawKw) * 100.0, MidpointRounding.AwayFromZero);
        var hvacSharePct = Math.Max(0, 100 - aeroSharePct - rollingSharePct);

        var res = new RangePhysicsResponse(
            RealWorldRangeKm: realWorldRangeKm,
            WltpRangeKm: wltpRangeKm,
            DeltaKm: deltaKm,
            DeltaPct: deltaPct,
            ConsumptionWhPerKm: consumptionWhPerKm,
            ConsumptionKwhPer100Km: consumptionKwhPer100Km,
            AeroPowerKw: Math.Round(aeroPowerKw, 2, MidpointRounding.AwayFromZero),
            RollingPowerKw: Math.Round(rollingPowerKw, 2, MidpointRounding.AwayFromZero),
            HvacAuxPowerKw: Math.Round(hvacAuxPowerKw, 2, MidpointRounding.AwayFromZero),
            TotalMechanicalWheelPowerKw: Math.Round(totalMechanicalWheelPowerKw, 2, MidpointRounding.AwayFromZero),
            TotalBatteryDrawKw: Math.Round(totalBatteryDrawKw, 2, MidpointRounding.AwayFromZero),
            AeroSharePct: aeroSharePct,
            RollingSharePct: rollingSharePct,
            HvacSharePct: hvacSharePct,
            AirDensityKgM3: airDensity,
            BatteryThermalFactor: batteryThermalFactor,
            UsableBatteryKwh: Math.Round(usableBatteryKwh, 1, MidpointRounding.AwayFromZero));

        return (res, null);
    }

    public (DragKinematicsResponse? Result, string? ValidationError) SimulateDragKinematics(DragKinematicsRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ModelId) ||
            !VeloxCatalog.Models.TryGetValue(request.ModelId, out var model))
        {
            return (null, $"Unsupported modelId '{request.ModelId}'.");
        }

        if (!VeloxCatalog.Rims.TryGetValue(request.RimSize, out var rim))
        {
            return (null, $"Unsupported rimSize '{request.RimSize}'.");
        }

        var aeroKey = string.IsNullOrWhiteSpace(request.AeroPackageId) ? "gt-standard" : request.AeroPackageId;
        if (!VeloxCatalog.AeroPackages.TryGetValue(aeroKey, out var aeroPackage))
        {
            return (null, $"Unsupported aeroPackageId '{aeroKey}'.");
        }

        var wheelKey = string.IsNullOrWhiteSpace(request.WheelStyleId) ? "aero-blade" : request.WheelStyleId;
        if (!VeloxCatalog.WheelStyles.TryGetValue(wheelKey, out var wheelStyle))
        {
            return (null, $"Unsupported wheelStyleId '{wheelKey}'.");
        }

        var driveMode = (request.DriveMode ?? "track").Trim().ToLowerInvariant();
        var (powerMult, torqueMult, overboostRatio) = driveMode switch
        {
            "eco" => (0.56, 0.64, 1.0),
            "sport" => (0.92, 0.96, 1.04),
            "track" => (1.0, 1.0, 1.306),
            _ => (0.0, 0.0, 0.0)
        };
        if (powerMult <= 0.0)
        {
            return (null, $"Unsupported driveMode '{request.DriveMode}'.");
        }

        var surface = (request.Surface ?? "dry").Trim().ToLowerInvariant();
        var baseMu = surface switch
        {
            "slicks" => 1.43,
            "dry" => 1.16,
            "wet" => 0.78,
            _ => 0.0
        };
        if (baseMu <= 0.0)
        {
            return (null, $"Unsupported surface '{request.Surface}'.");
        }

        var effectiveCd = Math.Round(
            model.DragCoefficientCd +
            rim.AeroCdDelta +
            aeroPackage.AeroCdDelta +
            wheelStyle.AeroCdDelta +
            (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdCdDelta : 0.0),
            3,
            MidpointRounding.AwayFromZero);

        var effectiveWeightKg =
            model.CurbWeightKg +
            rim.WeightDeltaKg +
            aeroPackage.WeightDeltaKg +
            wheelStyle.WeightDeltaKg +
            (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdWeightKg : 0);

        var socPct = Math.Clamp(request.BatterySocPct, 15.0, 100.0);
        var socDerate = socPct >= 30.0 ? 1.0 : 0.82 + ((socPct - 15.0) / 15.0) * 0.18;

        var isAwd = !string.Equals(model.Id, "urbans", StringComparison.OrdinalIgnoreCase);
        var massKg = effectiveWeightKg + 75.0;
        var tireRadiusM = string.Equals(model.Id, "crossx", StringComparison.OrdinalIgnoreCase) ? 0.41 : 0.37;
        var gearRatio = model.Id.ToLowerInvariant() switch
        {
            "gt9" => 9.85,
            "crossx" => 9.6,
            _ => 9.1
        };

        var rimGripBonus =
            (rim.Size == 21 ? 1.045 : rim.Size == 20 ? 1.02 : 0.985) *
            wheelStyle.GripMultiplier;

        var overboostPowerRatio = driveMode == "track"
            ? model.Id.ToLowerInvariant() switch
            {
                "gt9" => 1.52,
                "crossx" => 1.24,
                _ => 1.15
            }
            : overboostRatio;

        var peakTorqueNm = (int)Math.Round(model.TorqueNm * torqueMult * overboostRatio * socDerate, MidpointRounding.AwayFromZero);
        var peakPowerKw = (int)Math.Round(model.PowerKw * powerMult * overboostPowerRatio * socDerate, MidpointRounding.AwayFromZero);

        var awdTractionFactor = isAwd ? 1.0 : 0.72;
        var effectiveMu = baseMu * rimGripBonus * awdTractionFactor;
        var airDensity = ComputeAirDensity(24.0);
        var topSpeedMs = model.TopSpeedKmh / 3.6;

        const double dt = 0.02;
        const double maxTimeSec = 13.0;
        var totalSteps = (int)Math.Round(maxTimeSec / dt, MidpointRounding.AwayFromZero);

        var t = 0.0;
        var v = 0.0;
        var dist = 0.0;

        var zeroTo100Sec = 0.0;
        var zeroTo200Sec = 0.0;
        var zeroTo400mSec = 0.0;
        var trap400mKmh = 0.0;
        var quarterMileSec = 0.0;
        var quarterMileTrapKmh = 0.0;
        var peakAccelerationG = 0.0;
        var peakBatteryDischargeKw = 0.0;
        var maxDownforceKg = 0;

        for (var step = 0; step <= totalSteps; step++)
        {
            var speedKmh = v * 3.6;
            var wingActive = speedKmh > AutoWingThresholdKmh || driveMode == "track";
            var cl = (string.Equals(model.Id, "gt9", StringComparison.OrdinalIgnoreCase) ? 0.24 : 0.16) + (wingActive ? 0.42 : 0.0);
            var cd = effectiveCd + (wingActive ? 0.015 : 0.0);

            var downforceN = 0.5 * airDensity * cl * model.FrontalAreaM2 * v * v;
            var downforceKg = (int)Math.Round(downforceN / GravityMs2, MidpointRounding.AwayFromZero);
            if (downforceKg > maxDownforceKg) maxDownforceKg = downforceKg;

            var launchRamp = Math.Min(1.0, t / 0.14);
            var fTorqueLimit = (peakTorqueNm * launchRamp * gearRatio * LaunchDrivetrainEff) / tireRadiusM;
            var fPowerLimit = v > 2.0 ? (peakPowerKw * 1000.0 * LaunchDrivetrainEff) / v : fTorqueLimit;
            var fMotorRequested = Math.Min(fTorqueLimit, fPowerLimit);

            var normalForceN = massKg * GravityMs2 + downforceN;
            var fTractionMax = effectiveMu * normalForceN;
            var fDrive = Math.Min(fMotorRequested, fTractionMax);

            var fAero = 0.5 * airDensity * cd * model.FrontalAreaM2 * v * v;
            var fRoll = rim.RollingResistanceCoeff * normalForceN;

            var netForce = fDrive - fAero - fRoll;
            if (v >= topSpeedMs && netForce > 0.0)
            {
                netForce = 0.0;
            }

            var accelMs2 = Math.Max(0.0, netForce / massKg);
            var accelG = Math.Round(accelMs2 / GravityMs2, 2, MidpointRounding.AwayFromZero);
            if (accelG > peakAccelerationG) peakAccelerationG = accelG;

            var wheelPowerKw = (fDrive * v) / 1000.0;
            var deliveredPowerKw = Math.Round(Math.Min(peakPowerKw, wheelPowerKw / LaunchDrivetrainEff), 1, MidpointRounding.AwayFromZero);
            var batteryDischargeKw = Math.Round(
                Math.Min(peakPowerKw * 1.12, deliveredPowerKw / InverterDischargeEff + 2.4),
                1,
                MidpointRounding.AwayFromZero);
            if (batteryDischargeKw > peakBatteryDischargeKw) peakBatteryDischargeKw = batteryDischargeKw;

            var prevV = v;
            var prevDist = dist;
            v = Math.Min(topSpeedMs, v + accelMs2 * dt);
            dist += ((prevV + v) * 0.5) * dt;
            var nextT = t + dt;

            var prevKmh = prevV * 3.6;
            var nextKmh = v * 3.6;

            if (zeroTo100Sec == 0.0 && nextKmh >= 100.0)
            {
                var frac = (100.0 - prevKmh) / Math.Max(0.0001, nextKmh - prevKmh);
                zeroTo100Sec = Math.Round(t + frac * dt, 2, MidpointRounding.AwayFromZero);
            }

            if (zeroTo200Sec == 0.0 && nextKmh >= 200.0)
            {
                var frac = (200.0 - prevKmh) / Math.Max(0.0001, nextKmh - prevKmh);
                zeroTo200Sec = Math.Round(t + frac * dt, 2, MidpointRounding.AwayFromZero);
            }

            if (zeroTo400mSec == 0.0 && dist >= FourHundredMeters)
            {
                var frac = (FourHundredMeters - prevDist) / Math.Max(0.0001, dist - prevDist);
                zeroTo400mSec = Math.Round(t + frac * dt, 2, MidpointRounding.AwayFromZero);
                trap400mKmh = Math.Round(prevKmh + frac * (nextKmh - prevKmh), 1, MidpointRounding.AwayFromZero);
            }

            if (quarterMileSec == 0.0 && dist >= QuarterMileMeters)
            {
                var frac = (QuarterMileMeters - prevDist) / Math.Max(0.0001, dist - prevDist);
                quarterMileSec = Math.Round(t + frac * dt, 2, MidpointRounding.AwayFromZero);
                quarterMileTrapKmh = Math.Round(prevKmh + frac * (nextKmh - prevKmh), 1, MidpointRounding.AwayFromZero);
            }

            t = nextT;
            if (quarterMileSec > 0.0 && zeroTo200Sec > 0.0 && t >= Math.Max(quarterMileSec, zeroTo200Sec) + 0.8)
            {
                break;
            }
        }

        var fallbackSec = Math.Round(maxTimeSec, 2, MidpointRounding.AwayFromZero);
        var fallbackKmh = Math.Round(v * 3.6, 1, MidpointRounding.AwayFromZero);

        return (new DragKinematicsResponse(
            DriveMode: driveMode,
            Surface: surface,
            ZeroTo100Sec: zeroTo100Sec > 0.0 ? zeroTo100Sec : fallbackSec,
            ZeroTo200Sec: zeroTo200Sec > 0.0 ? zeroTo200Sec : fallbackSec,
            ZeroTo400mSec: zeroTo400mSec > 0.0 ? zeroTo400mSec : fallbackSec,
            Trap400mKmh: trap400mKmh > 0.0 ? trap400mKmh : fallbackKmh,
            QuarterMileSec: quarterMileSec > 0.0 ? quarterMileSec : fallbackSec,
            QuarterMileTrapKmh: quarterMileTrapKmh > 0.0 ? quarterMileTrapKmh : fallbackKmh,
            PeakAccelerationG: Math.Round(peakAccelerationG, 2, MidpointRounding.AwayFromZero),
            PeakTorqueNm: peakTorqueNm,
            PeakPowerKw: peakPowerKw,
            PeakBatteryDischargeKw: Math.Round(peakBatteryDischargeKw, 1, MidpointRounding.AwayFromZero),
            MaxDownforceKg: maxDownforceKg), null);
    }
}
