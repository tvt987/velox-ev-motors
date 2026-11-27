namespace Velox.Domain.Catalog;

public sealed record EvModelSpec(
    string Id,
    string Code,
    string Name,
    long BasePriceVnd,
    long ComparablePetrolPriceVnd,
    double ComparablePetrolLPer100Km,
    int PowerKw,
    int Horsepower,
    int TorqueNm,
    double ZeroToHundredSec,
    int TopSpeedKmh,
    double BatteryGrossKwh,
    int WltpRangeKm,
    double DragCoefficientCd,
    double FrontalAreaM2,
    int CurbWeightKg,
    int PeakChargeKw,
    int Charge10To80Min,
    int VoltageArchitecture);

public sealed record PaintOption(string Id, string Name, string Hex, long PriceDeltaVnd);

public sealed record RimOption(
    int Size,
    string Name,
    long PriceDeltaVnd,
    int WltpRangeDeltaKm,
    double ZeroToHundredDeltaSec,
    double RollingResistanceCoeff,
    double AeroCdDelta,
    int WeightDeltaKg);

public sealed record CaliperOption(string Id, string Name, string Hex, long PriceDeltaVnd);

public sealed record InteriorOption(string Id, string Name, long PriceDeltaVnd);

public sealed record ShowroomSpec(string Id, string City, string Name, int SuperchargerBays);

public sealed record CircuitSectorSpec(
    int Sector,
    string Name,
    double LengthKm,
    double StraightShare,
    double CornerRadiusM,
    int BrakingZones,
    double ElevationDeltaM,
    double SpeedCapKmh);

public sealed record CircuitSpec(
    string Id,
    string Code,
    string Name,
    string SurfaceCondition,
    double LengthKm,
    int Turns,
    double ElevationGainM,
    double AmbientTempC,
    double GripMu,
    double RegenCaptureFactor,
    double ThermalStressIndex,
    IReadOnlyList<CircuitSectorSpec> Sectors);

public static class VeloxCatalog
{
    public const double VndPerUsd = 25_400.0;
    public const long AutonomousFsdPriceVnd = 145_000_000;
    public const int AutonomousFsdWeightKg = 18;
    public const double AutonomousFsdCdDelta = 0.004;
    public const int AutonomousFsdWltpDeltaKm = -6;
    public const long PriorityDepositVnd = 20_000_000;

    public static readonly IReadOnlyList<string> TestDriveTimeSlots =
    [
        "09:00",
        "10:30",
        "13:30",
        "15:00",
        "16:30",
        "18:00"
    ];

    public static readonly IReadOnlyDictionary<string, EvModelSpec> Models =
        new Dictionary<string, EvModelSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["gt9"] = new(
                "gt9", "GT-9", "Velox GT-9",
                2_490_000_000, 2_650_000_000, 11.4,
                560, 751, 980, 2.9, 285, 118, 720,
                0.19, 2.24, 2140, 350, 17, 800),
            ["crossx"] = new(
                "crossx", "CX-1", "Velox Cross-X",
                1_890_000_000, 2_050_000_000, 10.6,
                410, 550, 760, 3.8, 240, 98, 610,
                0.245, 2.62, 2290, 320, 19, 800),
            ["urbans"] = new(
                "urbans", "US-7", "Velox Urban-S",
                1_180_000_000, 1_260_000_000, 8.6,
                260, 349, 490, 4.9, 215, 78, 545,
                0.22, 2.18, 1790, 240, 21, 800),
        };

    public static readonly IReadOnlyDictionary<string, PaintOption> Paints =
        new Dictionary<string, PaintOption>(StringComparer.OrdinalIgnoreCase)
        {
            ["glacier"] = new("glacier", "Glacier Titanium", "#cfd6e0", 0),
            ["obsidian"] = new("obsidian", "Obsidian Carbon", "#1c212b", 25_000_000),
            ["cobalt"] = new("cobalt", "Nordic Cobalt", "#1d4ed8", 35_000_000),
            ["lime"] = new("lime", "Kinetic Lime", "#65a30d", 45_000_000),
            ["tungsten"] = new("tungsten", "Tungsten Bronze", "#736558", 35_000_000),
            ["magma"] = new("magma", "Crimson Magma", "#991b1b", 45_000_000),
        };

    public static readonly IReadOnlyDictionary<int, RimOption> Rims =
        new Dictionary<int, RimOption>
        {
            [19] = new(19, "19\" Aero Blade Forged", 0, 0, 0.0, 0.0072, 0.0, 0),
            [20] = new(20, "20\" Turbine Twin-Spoke", 42_000_000, -18, -0.05, 0.0079, 0.005, 10),
            [21] = new(21, "21\" Carbon-Forged Track", 88_000_000, -38, -0.12, 0.0087, 0.011, 18),
        };

    public static readonly IReadOnlyDictionary<string, CaliperOption> Calipers =
        new Dictionary<string, CaliperOption>(StringComparer.OrdinalIgnoreCase)
        {
            ["gold"] = new("gold", "Carbon Gold", "#eab308", 18_000_000),
            ["red"] = new("red", "Track Red", "#ef4444", 12_000_000),
            ["lime"] = new("lime", "Acid Lime", "#84cc16", 15_000_000),
            ["obsidian"] = new("obsidian", "Obsidian Stealth", "#334155", 0),
        };

    public static readonly IReadOnlyDictionary<string, InteriorOption> Interiors =
        new Dictionary<string, InteriorOption>(StringComparer.OrdinalIgnoreCase)
        {
            ["weavetek"] = new("weavetek", "Nordic Slate WeaveTek", 0),
            ["nappa"] = new("nappa", "Obsidian Nappa & Alcantara", 65_000_000),
            ["chalk"] = new("chalk", "Chalk Mineral & Brushed Titanium", 85_000_000),
        };

    public static readonly IReadOnlyDictionary<string, ShowroomSpec> Showrooms =
        new Dictionary<string, ShowroomSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["hcmc"] = new("hcmc", "Ho Chi Minh City", "Velox Thu Thiem Marina Atelier", 12),
            ["hanoi"] = new("hanoi", "Hanoi", "Velox West Lake Diplomatic Space", 10),
            ["danang"] = new("danang", "Da Nang", "Velox Coastal Performance Lounge", 8),
        };

    public static readonly IReadOnlyDictionary<string, CircuitSpec> Circuits =
        new Dictionary<string, CircuitSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["saigon-wet"] = new(
                "saigon-wet", "SGN-WET", "Saigon Street Wet", "wet",
                3.42, 14, 18, 31, 0.84, 0.74, 0.86,
                [
                    new(1, "Marina Riverfront Straight", 1.18, 0.56, 42, 4, 6, 218),
                    new(2, "Ba Son Technical Chicanes", 1.12, 0.34, 31, 4, 8, 168),
                    new(3, "Sala Hairpin & Pit Entry", 1.12, 0.46, 36, 3, 4, 196),
                ]),
            ["dainam-dry"] = new(
                "dainam-dry", "DNM-GP", "Dai Nam GP Dry", "dry",
                4.18, 16, 34, 33, 1.24, 0.88, 1.18,
                [
                    new(1, "Grandstand Velocity Straight", 1.44, 0.58, 64, 4, 12, 262),
                    new(2, "Infield Double-Apex Sweepers", 1.38, 0.38, 49, 5, 14, 212),
                    new(3, "Final Stadium Chicane", 1.36, 0.52, 58, 4, 8, 246),
                ]),
            ["nurburgring"] = new(
                "nurburgring", "NBR-20.8", "Nürburgring Nordschleife", "slicks",
                20.83, 73, 300, 18, 1.32, 0.92, 1.42,
                [
                    new(1, "Flugplatz -> Schwedenkreuz -> Fuchsrohre", 6.95, 0.54, 88, 14, 115, 278),
                    new(2, "Karussell -> Hohe Acht -> Brünnchen", 7.12, 0.42, 72, 18, 135, 248),
                    new(3, "Pflanzgarten -> Döttinger Höhe 2.1km", 6.76, 0.64, 98, 11, 50, 285),
                ]),
        };
}
