using Velox.Domain.Models;
using Velox.Domain.Services;
using Xunit;

namespace Velox.DealershipApi.Tests;

public sealed class DomainEngineUnitTests
{
    private readonly VehiclePricingEngine _pricing = new();
    private readonly TrackPhysicsEngine _track = new();
    private readonly GhostTelemetryEngine _ghost = new();
    private readonly CorporateTaxShieldEngine _taxShield = new();

    [Fact]
    public void BuildCodeGenerator_IsDeterministicAndMatchesFrontendFnv1aConvention()
    {
        var codeA = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "gold", "nappa", true);
        var codeB = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "gold", "nappa", true);
        var codeC = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "red", "nappa", true);

        Assert.Equal(codeA, codeB);
        Assert.NotEqual(codeA, codeC);
        Assert.StartsWith("VLX-GT9-", codeA);
        Assert.Equal(12, codeA.Length);
    }

    [Fact]
    public void AutoLoanCalculator_HandlesZeroInterestAndFullTradeInEdgeCases()
    {
        var zeroApr = _pricing.ComputeAutoLoan(
            1_200_000_000L,
            new AutoLoanOptionsRequest(TradeInCreditVnd: 0, DownPaymentPct: 25, TermMonths: 36, AnnualInterestRatePct: 0));
        Assert.Equal(900_000_000L, zeroApr.PrincipalVnd);
        Assert.Equal(25_000_000L, zeroApr.MonthlyPaymentVnd);
        Assert.Equal(0L, zeroApr.TotalInterestVnd);

        var fullyCovered = _pricing.ComputeAutoLoan(
            1_200_000_000L,
            new AutoLoanOptionsRequest(TradeInCreditVnd: 1_500_000_000L, DownPaymentPct: 20, TermMonths: 60, AnnualInterestRatePct: 8.4));
        Assert.Equal(0L, fullyCovered.NetVehiclePriceVnd);
        Assert.Equal(0L, fullyCovered.MonthlyPaymentVnd);
    }

    [Fact]
    public void FiveYearTco_CapturesVietnamEvRegistrationTaxExemptionDelta()
    {
        var (exemptQuote, err1) = _pricing.ComputeQuote(new ConfigurationQuoteRequest(
            "crossx", "glacier", 19, "obsidian", "weavetek", false,
            Tco: new TcoOptionsRequest(ApplyVnEvTaxExemption: true, RegistrationTaxRatePct: 10.0)));
        var (taxedQuote, err2) = _pricing.ComputeQuote(new ConfigurationQuoteRequest(
            "crossx", "glacier", 19, "obsidian", "weavetek", false,
            Tco: new TcoOptionsRequest(ApplyVnEvTaxExemption: false, RegistrationTaxRatePct: 10.0)));

        Assert.Null(err1);
        Assert.Null(err2);
        Assert.NotNull(exemptQuote);
        Assert.NotNull(taxedQuote);
        Assert.Equal(0L, exemptQuote.Tco.EvUpfrontRegFeeVnd);
        Assert.Equal(189_000_000L, taxedQuote.Tco.EvUpfrontRegFeeVnd);
        Assert.Equal(189_000_000L, exemptQuote.Tco.NetSavings5YrVnd - taxedQuote.Tco.NetSavings5YrVnd);
    }

    [Fact]
    public void TrackPhysicsEngine_SplitsTorqueAwdVsRwdAndStabilizesWetCircuits()
    {
        var (gt9Dry, _) = _track.Simulate(new TrackSimulationRequest("dainam-dry", "gt9", 20, true, "track", 1, 90));
        var (gt9Wet, _) = _track.Simulate(new TrackSimulationRequest("saigon-wet", "gt9", 20, true, "track", 1, 90));
        var (urbanRwd, _) = _track.Simulate(new TrackSimulationRequest("dainam-dry", "urbans", 20, true, "track", 1, 90));

        Assert.NotNull(gt9Dry);
        Assert.NotNull(gt9Wet);
        Assert.NotNull(urbanRwd);

        Assert.Equal(100, gt9Dry.FrontTorquePct + gt9Dry.RearTorquePct);
        Assert.True(gt9Wet.FrontTorquePct > gt9Dry.FrontTorquePct);
        Assert.Equal(0, urbanRwd.FrontTorquePct);
        Assert.Equal(100, urbanRwd.RearTorquePct);
    }

    [Fact]
    public void TrackPhysicsEngine_SectorSplitsSumToTotalLapTimeAndNetEnergyIsBelowGross()
    {
        var (sim, err) = _track.Simulate(new TrackSimulationRequest("nurburgring", "gt9", 21, true, "sport", 2, 92));

        Assert.Null(err);
        Assert.NotNull(sim);
        var sectorSum = sim.SectorTimesSec.Sum();
        Assert.InRange(Math.Abs(sectorSum - sim.LapTimeSec), 0.0, 0.05);
        Assert.True(sim.RegenRecoveredKwh > 0);
        Assert.True(sim.NetLapEnergyKwh < sim.GrossLapEnergyKwh);
        Assert.Equal(37, sim.Samples.Count);
        Assert.Equal(0.0, sim.Samples[0].DistancePct);
        Assert.Equal(100.0, sim.Samples[^1].DistancePct);
    }

    [Fact]
    public void TrackPhysicsEngine_OrdersDriveModesMonotonicallyEcoSportTrack()
    {
        var (eco, _) = _track.Simulate(new TrackSimulationRequest("dainam-dry", "gt9", 20, true, "eco", 1, 90));
        var (sport, _) = _track.Simulate(new TrackSimulationRequest("dainam-dry", "gt9", 20, true, "sport", 1, 90));
        var (track, _) = _track.Simulate(new TrackSimulationRequest("dainam-dry", "gt9", 20, true, "track", 1, 90));

        Assert.NotNull(eco);
        Assert.NotNull(sport);
        Assert.NotNull(track);
        Assert.True(track.LapTimeSec < sport.LapTimeSec);
        Assert.True(sport.LapTimeSec < eco.LapTimeSec);
        Assert.True(track.TopSpeedKmh > eco.TopSpeedKmh);
    }

    [Fact]
    public void IdempotentSlotLocker_AllowsDistinctSlotsIndependentlyAndTracksVersions()
    {
        var locker = new IdempotentSlotLocker();

        Assert.Equal(1L, locker.GetSlotVersion("hcmc", "2026-12-22", "09:00"));

        var res1 = locker.Reserve("key-slot-0900", new ReserveTestDriveRequest(
            "hcmc", "2026-12-22", "09:00", "Alice", "alice@velox.vn", "0909123456", "gt9", "VLX-GT9-AAAA", true, ExpectedVersion: 1));
        var res2 = locker.Reserve("key-slot-1030", new ReserveTestDriveRequest(
            "hcmc", "2026-12-22", "10:30", "Bob", "bob@velox.vn", "0909654321", "crossx", "VLX-CX1-BBBB", false, ExpectedVersion: 1));

        Assert.Equal(SlotLockStatus.Created, res1.Status);
        Assert.Equal(SlotLockStatus.Created, res2.Status);
        Assert.Equal(2L, locker.GetSlotVersion("hcmc", "2026-12-22", "09:00"));
        Assert.Equal(2L, locker.GetSlotVersion("hcmc", "2026-12-22", "10:30"));
        Assert.Equal(20_000_000L, res1.Reservation!.DepositAmountVnd);
        Assert.Equal(0L, res2.Reservation!.DepositAmountVnd);
    }

    [Fact]
    public void GhostTelemetryEngine_FormatTimeDeltaHandlesLeadingTrailingAndZeroSplits()
    {
        Assert.Equal("-1.84s", GhostTelemetryEngine.FormatTimeDelta(-1.844));
        Assert.Equal("+0.92s", GhostTelemetryEngine.FormatTimeDelta(0.921));
        Assert.Equal("0.00s", GhostTelemetryEngine.FormatTimeDelta(0.002));
        Assert.Equal("0.00s", GhostTelemetryEngine.FormatTimeDelta(-0.002));
    }

    [Fact]
    public void GhostTelemetryEngine_ForgedCarbonAeroAndCup2RProduceStrongerApexGThanStandardGt()
    {
        var (apex, err1) = _ghost.Compare(new GhostCompareRequest(
            CircuitId: "laguna-seca", CompetitorId: "taycan-turbo-gt", ModelId: "gt9", RimSize: 21,
            AeroPackageId: "forged-carbon", WheelStyleId: "track-mesh", TireCompoundId: "cup-2r"));
        var (std, err2) = _ghost.Compare(new GhostCompareRequest(
            CircuitId: "laguna-seca", CompetitorId: "taycan-turbo-gt", ModelId: "gt9", RimSize: 19,
            AeroPackageId: "gt-standard", WheelStyleId: "aero-blade", TireCompoundId: "trofeo-rs"));

        Assert.Null(err1);
        Assert.Null(err2);
        Assert.NotNull(apex);
        Assert.NotNull(std);
        Assert.True(apex.VeloxPeakApexG > std.VeloxPeakApexG);
        Assert.True(apex.VeloxLapTimeSec < std.VeloxLapTimeSec);
    }

    [Fact]
    public void CorporateTaxShieldEngine_ZeroEvRegFeeToggleAccuratelyImpactsUpfrontAndNetCost()
    {
        var (exempt, err1) = _taxShield.Compute(new CorporateTaxShieldRequest(
            ModelId: "gt9", FleetSize: 2, ApplyVnEvTaxExemption: true, RegistrationTaxRatePct: 10.0));
        var (taxed, err2) = _taxShield.Compute(new CorporateTaxShieldRequest(
            ModelId: "gt9", FleetSize: 2, ApplyVnEvTaxExemption: false, RegistrationTaxRatePct: 10.0));

        Assert.Null(err1);
        Assert.Null(err2);
        Assert.NotNull(exempt);
        Assert.NotNull(taxed);
        Assert.Equal(0L, exempt.EvRegistrationFeeVnd);
        Assert.True(taxed.EvRegistrationFeeVnd > 400_000_000L);
        Assert.True(exempt.VnEvRegFeeAdvantageVnd > taxed.VnEvRegFeeAdvantageVnd);
        Assert.True(exempt.CashOption.FiveYearNetEffectiveCostVnd < taxed.CashOption.FiveYearNetEffectiveCostVnd);
    }

    [Fact]
    public void BuildCodeGenerator_RemainsBackwardCompatibleOnDefaultAeroAndChangesOnCarbonAeroKit()
    {
        var legacyCode = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "gold", "nappa", true);
        var defaultExplicit = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "gold", "nappa", true, "gt-standard", "aero-blade");
        var carbonCode = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "gold", "nappa", true, "forged-carbon", "aero-blade");
        var meshCode = _pricing.GenerateBuildCode("gt9", "cobalt", 20, "gold", "nappa", true, "gt-standard", "track-mesh");

        Assert.Equal(legacyCode, defaultExplicit);
        Assert.NotEqual(legacyCode, carbonCode);
        Assert.NotEqual(legacyCode, meshCode);
        Assert.NotEqual(carbonCode, meshCode);
    }

    [Fact]
    public void VehiclePricingEngine_CompareConfigurations_AeroKitAndWheelStyleDeltasMatchFrontendExactly()
    {
        var baseGt = new ConfigurationQuoteRequest(
            "gt9", "glacier", 20, "obsidian", "weavetek", false,
            AeroPackageId: "gt-standard", WheelStyleId: "aero-blade");
        var trackGt = new ConfigurationQuoteRequest(
            "gt9", "glacier", 20, "obsidian", "weavetek", false,
            AeroPackageId: "forged-carbon", WheelStyleId: "track-mesh");

        var (cmp, err) = _pricing.CompareConfigurations(new ConfigurationCompareRequest(baseGt, trackGt, 200.0, 20.0));

        Assert.Null(err);
        Assert.NotNull(cmp);
        Assert.Equal(193_000_000L, cmp.Deltas.PriceDeltaVnd);
        Assert.Equal(-26, cmp.Deltas.WeightDeltaKg);
        Assert.Equal(-16, cmp.Deltas.WltpRangeDeltaKm);
        Assert.Equal(-0.07, cmp.Deltas.ZeroToHundredDeltaSec);
        Assert.Equal(0.012, cmp.Deltas.EffectiveCdDelta);
        Assert.True(cmp.Deltas.DownforceDeltaKg > 55);
    }

    [Fact]
    public void VehiclePricingEngine_CompareConfigurations_ValidatesInvalidAeroAndWheelStyleIds()
    {
        var valid = new ConfigurationQuoteRequest("gt9", "cobalt", 20, "gold", "nappa", true);
        var badAero = new ConfigurationQuoteRequest("gt9", "cobalt", 20, "gold", "nappa", true, AeroPackageId: "fake-aero");
        var badWheel = new ConfigurationQuoteRequest("gt9", "cobalt", 20, "gold", "nappa", true, WheelStyleId: "fake-wheel");

        var (res1, err1) = _pricing.CompareConfigurations(new ConfigurationCompareRequest(badAero, valid));
        var (res2, err2) = _pricing.CompareConfigurations(new ConfigurationCompareRequest(valid, badWheel));

        Assert.Null(res1);
        Assert.NotNull(err1);
        Assert.Null(res2);
        Assert.NotNull(err2);
    }
}
