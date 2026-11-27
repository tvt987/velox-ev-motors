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

public sealed record AeroPackageOption(
    string Id,
    string Name,
    long PriceDeltaVnd,
    int WltpRangeDeltaKm,
    double ZeroToHundredDeltaSec,
    double AeroCdDelta,
    double DownforceClBonus,
    int WeightDeltaKg);

public sealed record WheelStyleOption(
    string Id,
    string Name,
    long PriceDeltaVnd,
    int WltpRangeDeltaKm,
    double ZeroToHundredDeltaSec,
    double AeroCdDelta,
    int WeightDeltaKg,
    double GripMultiplier);

public sealed record GhostCompetitorSpec(
    string Id,
    string Name,
    int PowerKw,
    int Horsepower,
    int TorqueNm,
    int CurbWeightKg,
    double DragCd,
    double DownforceCl,
    double FrontalAreaM2,
    double BatteryKwh,
    int TopSpeedKmh);

public sealed record TireCompoundSpec(
    string Id,
    string Name,
    double GripMultiplier,
    double ExitTractionBonus,
    double RollDragFactor,
    double RegenBrakingBonus);

public sealed record GhostSectorSpec(
    int Sector,
    string Name,
    double LengthKm,
    double StraightShare,
    double CornerRadiusM,
    int BrakingIntensityPct,
    double ElevationDeltaM,
    double SpeedCapKmh);

public sealed record GhostCircuitSpec(
    string Id,
    string Code,
    string Name,
    string Country,
    double LengthKm,
    int Turns,
    double ElevationGainM,
    double BaseGripMu,
    double RegenCaptureFactor,
    IReadOnlyList<GhostSectorSpec> Sectors);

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

    public static readonly IReadOnlyDictionary<string, AeroPackageOption> AeroPackages =
        new Dictionary<string, AeroPackageOption>(StringComparer.OrdinalIgnoreCase)
        {
            ["gt-standard"] = new("gt-standard", "Grand Touring Standard", 0, 0, 0.0, 0.0, 0.0, 0),
            ["forged-carbon"] = new("forged-carbon", "Forged Satin Carbon Aero Kit", 125_000_000, -10, -0.04, 0.008, 0.16, -14),
        };

    public static readonly IReadOnlyDictionary<string, WheelStyleOption> WheelStyles =
        new Dictionary<string, WheelStyleOption>(StringComparer.OrdinalIgnoreCase)
        {
            ["aero-blade"] = new("aero-blade", "Aero-Blade 21\"", 0, 0, 0.0, 0.0, 0, 1.0),
            ["track-mesh"] = new("track-mesh", "Track-Mesh 10-Spoke Forged Mag", 68_000_000, -6, -0.03, 0.004, -12, 1.028),
        };

    public static readonly IReadOnlyDictionary<string, GhostCompetitorSpec> GhostCompetitors =
        new Dictionary<string, GhostCompetitorSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["taycan-turbo-gt"] = new("taycan-turbo-gt", "Porsche Taycan Turbo GT", 760, 1019, 1240, 2220, 0.22, 0.56, 2.33, 105, 305),
            ["rimac-nevera"] = new("rimac-nevera", "Rimac Nevera", 1408, 1914, 2360, 2300, 0.30, 0.72, 2.28, 120, 412),
        };

    public static readonly IReadOnlyDictionary<string, TireCompoundSpec> TireCompounds =
        new Dictionary<string, TireCompoundSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["cup-2r"] = new("cup-2r", "Michelin Pilot Sport Cup 2R", 1.045, 1.018, 1.02, 1.04),
            ["trofeo-rs"] = new("trofeo-rs", "Pirelli P Zero Trofeo RS", 1.028, 1.035, 0.96, 1.02),
        };

    public static readonly IReadOnlyDictionary<string, GhostCircuitSpec> GhostCircuits =
        new Dictionary<string, GhostCircuitSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["nurburgring"] = new(
                "nurburgring", "NBR-20.8", "Nürburgring Nordschleife", "Eifel, Germany",
                20.83, 73, 300, 1.32, 0.90,
                [
                    new(1, "Hatzenbach Esses", 1.68, 0.42, 68, 72, -18, 248),
                    new(2, "Flugplatz Crest", 1.62, 0.62, 112, 48, 32, 282),
                    new(3, "Schwedenkreuz", 1.74, 0.68, 138, 86, -24, 298),
                    new(4, "Fuchsröhre Compression", 1.72, 0.64, 122, 78, -36, 288),
                    new(5, "Adenauer Forst", 1.65, 0.36, 54, 92, 28, 224),
                    new(6, "Bergwerk Hairpin", 1.78, 0.46, 62, 88, 42, 242),
                    new(7, "Kesselchen Uphill", 1.92, 0.66, 118, 54, 76, 284),
                    new(8, "Caracciola-Karussell", 1.56, 0.34, 48, 84, 38, 218),
                    new(9, "Hohe Acht Technical", 1.68, 0.38, 58, 82, 44, 232),
                    new(10, "Brünnchen Sweepers", 1.66, 0.44, 74, 74, -22, 252),
                    new(11, "Pflanzgarten Jumps", 1.68, 0.56, 94, 68, -18, 268),
                    new(12, "Döttinger Höhe 2.1km", 2.14, 0.84, 165, 90, 14, 332),
                ]),
            ["laguna-seca"] = new(
                "laguna-seca", "LGS-3.6", "Laguna Seca Raceway", "Monterey, USA",
                3.602, 11, 55, 1.34, 0.88,
                [
                    new(1, "Andretti Hairpin (T2)", 0.32, 0.44, 32, 96, -4, 228),
                    new(2, "Turn 3 Apex Right", 0.28, 0.40, 44, 68, 2, 196),
                    new(3, "Turn 4 Fast Sweeper", 0.31, 0.54, 64, 46, 4, 224),
                    new(4, "Turn 5 Uphill Left", 0.30, 0.42, 46, 78, 12, 210),
                    new(5, "Turn 6 Blind Crest", 0.31, 0.56, 76, 52, 18, 238),
                    new(6, "Rahal Straight Climb", 0.34, 0.78, 120, 92, 19, 256),
                    new(7, "Corkscrew Entry (T8)", 0.24, 0.26, 28, 94, -10, 172),
                    new(8, "Corkscrew Plunge (T8A)", 0.24, 0.36, 38, 62, -22, 186),
                    new(9, "Rainey Curve (T9)", 0.32, 0.52, 72, 56, -14, 228),
                    new(10, "Turn 10 Downhill Sweep", 0.31, 0.50, 68, 74, -8, 222),
                    new(11, "Turn 11 Pit Hairpin", 0.28, 0.34, 26, 98, 0, 204),
                    new(12, "Start/Finish Sprint", 0.352, 0.84, 135, 40, 3, 264),
                ]),
            ["suzuka-gp"] = new(
                "suzuka-gp", "SZK-5.8", "Suzuka GP Circuit", "Mie, Japan",
                5.807, 18, 40, 1.33, 0.89,
                [
                    new(1, "First Curve Double-Apex", 0.48, 0.52, 72, 86, -6, 274),
                    new(2, "S-Curves Rhythm", 0.54, 0.32, 56, 48, 6, 214),
                    new(3, "Dunlop Uphill Left", 0.49, 0.58, 94, 44, 14, 248),
                    new(4, "Degner 1 High-Speed", 0.42, 0.50, 66, 74, 4, 244),
                    new(5, "Degner 2 Heavy Brake", 0.44, 0.44, 40, 90, -8, 216),
                    new(6, "Hairpin Turn 11", 0.46, 0.40, 28, 96, -4, 218),
                    new(7, "200R Flat Sweeper", 0.52, 0.70, 132, 38, 8, 278),
                    new(8, "Spoon Curve Entry", 0.46, 0.38, 54, 82, 6, 232),
                    new(9, "Back Straight Full Power", 0.62, 0.86, 170, 34, -12, 312),
                    new(10, "130R Flat-Out Apex", 0.45, 0.68, 118, 68, -4, 294),
                    new(11, "Casio Triangle Chicane", 0.38, 0.30, 30, 98, 0, 212),
                    new(12, "Main Straight Finish", 0.547, 0.88, 165, 52, 4, 302),
                ]),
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
