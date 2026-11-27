namespace Velox.Domain.Models;

public sealed record TrackSimulationRequest(
    string CircuitId,
    string ModelId = "gt9",
    int RimSize = 20,
    bool AutonomousFsd = true,
    string DriveMode = "track",
    int AttackLaps = 2,
    int StartingSocPct = 92,
    double? AmbientTempOverrideC = null);

public sealed record TrackTelemetrySample(
    double DistancePct,
    double DistanceKm,
    double SpeedKmh,
    double LateralG,
    double SocPct,
    double BatteryTempC,
    int FrontTorquePct,
    int RegenKw,
    int Sector);

public sealed record TrackSimulationResponse(
    string CircuitId,
    string CircuitName,
    string SurfaceCondition,
    double CircuitLengthKm,
    string ModelId,
    string DriveMode,
    int AttackLaps,
    double LapTimeSec,
    string LapTimeFormatted,
    IReadOnlyList<double> SectorTimesSec,
    int TopSpeedKmh,
    double AvgSpeedKmh,
    double PeakLateralG,
    double AvgLateralG,
    int PeakDownforceKg,
    double BatteryTempStartC,
    double BatteryPeakTempC,
    double ThermalDeratingPct,
    int SustainedPowerKw,
    int FrontTorquePct,
    int RearTorquePct,
    double GrossLapEnergyKwh,
    double RegenRecoveredKwh,
    double NetLapEnergyKwh,
    double RegenEfficiencyPct,
    double SocUsedPct,
    double EndSocPct,
    IReadOnlyList<TrackTelemetrySample> Samples);
