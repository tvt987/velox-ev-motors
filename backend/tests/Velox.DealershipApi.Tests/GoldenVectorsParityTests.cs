using System.Text.Json;
using Velox.Domain.Models;
using Velox.Domain.Services;
using Xunit;

namespace Velox.DealershipApi.Tests;

public sealed class GoldenVectorsParityTests
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly VehiclePricingEngine _pricing = new();
    private readonly CorporateTaxShieldEngine _taxShield = new();
    private readonly RangeAndDragPhysicsEngine _rangeDrag = new();

    private static string ResolveGoldenVectorsPath()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return candidate;
            }
            dir = dir.Parent;
        }

        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test base directory.");
    }

    private static JsonDocument LoadGoldenDocument() =>
        JsonDocument.Parse(File.ReadAllText(ResolveGoldenVectorsPath()));

    [Fact]
    public void GoldenVectors_AerodynamicDragRollingResistanceAndThermalRange_MatchFrontendBitForBit()
    {
        using var doc = LoadGoldenDocument();
        var vectors = doc.RootElement.GetProperty("rangeVectors");
        Assert.True(vectors.GetArrayLength() >= 4);

        foreach (var vec in vectors.EnumerateArray())
        {
            var id = vec.GetProperty("id").GetString()!;
            var cfg = vec.GetProperty("config");
            var env = vec.GetProperty("env");
            var exp = vec.GetProperty("expected");

            var (res, err) = _rangeDrag.SimulateRealWorldRange(new RangePhysicsRequest(
                ModelId: cfg.GetProperty("modelId").GetString()!,
                RimSize: cfg.GetProperty("rimSize").GetInt32(),
                AutonomousFsd: cfg.GetProperty("autonomousFsd").GetBoolean(),
                AeroPackageId: cfg.GetProperty("aeroPackageId").GetString()!,
                WheelStyleId: cfg.GetProperty("wheelStyleId").GetString()!,
                SpeedKmh: env.GetProperty("speedKmh").GetDouble(),
                AmbientTempC: env.GetProperty("ambientTempC").GetDouble(),
                HvacMode: env.GetProperty("hvacMode").GetString()!,
                HeadwindKmh: env.TryGetProperty("headwindKmh", out var hw) ? hw.GetDouble() : 0.0));

            Assert.Null(err);
            Assert.NotNull(res);
            Assert.True(res.RealWorldRangeKm == exp.GetProperty("realWorldRangeKm").GetInt32(), id);
            Assert.True(res.WltpRangeKm == exp.GetProperty("wltpRangeKm").GetInt32(), id);
            Assert.True(res.DeltaKm == exp.GetProperty("deltaKm").GetInt32(), id);
            Assert.InRange(Math.Abs(res.DeltaPct - exp.GetProperty("deltaPct").GetDouble()), 0.0, 0.01);
            Assert.True(res.ConsumptionWhPerKm == exp.GetProperty("consumptionWhPerKm").GetInt32(), id);
            Assert.InRange(Math.Abs(res.ConsumptionKwhPer100Km - exp.GetProperty("consumptionKwhPer100Km").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.AeroPowerKw - exp.GetProperty("aeroPowerKw").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.RollingPowerKw - exp.GetProperty("rollingPowerKw").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.HvacAuxPowerKw - exp.GetProperty("hvacAuxPowerKw").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.TotalMechanicalWheelPowerKw - exp.GetProperty("totalMechanicalWheelPowerKw").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.TotalBatteryDrawKw - exp.GetProperty("totalBatteryDrawKw").GetDouble()), 0.0, 0.01);
            Assert.Equal(100, res.AeroSharePct + res.RollingSharePct + res.HvacSharePct);
            Assert.InRange(Math.Abs(res.AirDensityKgM3 - exp.GetProperty("airDensityKgM3").GetDouble()), 0.0, 0.0001);
            Assert.InRange(Math.Abs(res.BatteryThermalFactor - exp.GetProperty("batteryThermalFactor").GetDouble()), 0.0, 0.0001);
            Assert.InRange(Math.Abs(res.UsableBatteryKwh - exp.GetProperty("usableBatteryKwh").GetDouble()), 0.0, 0.01);
        }
    }

    [Fact]
    public void GoldenVectors_ZeroTo100AndZeroTo400mDragKinematics_MatchFrontendExactly()
    {
        using var doc = LoadGoldenDocument();
        var vectors = doc.RootElement.GetProperty("dragKinematicsVectors");
        Assert.True(vectors.GetArrayLength() >= 4);

        foreach (var vec in vectors.EnumerateArray())
        {
            var id = vec.GetProperty("id").GetString()!;
            var cfg = vec.GetProperty("config");
            var launch = vec.GetProperty("launch");
            var exp = vec.GetProperty("expected");

            var (res, err) = _rangeDrag.SimulateDragKinematics(new DragKinematicsRequest(
                ModelId: cfg.GetProperty("modelId").GetString()!,
                RimSize: cfg.GetProperty("rimSize").GetInt32(),
                AutonomousFsd: cfg.GetProperty("autonomousFsd").GetBoolean(),
                AeroPackageId: cfg.GetProperty("aeroPackageId").GetString()!,
                WheelStyleId: cfg.GetProperty("wheelStyleId").GetString()!,
                DriveMode: launch.GetProperty("driveMode").GetString()!,
                Surface: launch.GetProperty("surface").GetString()!,
                BatterySocPct: launch.GetProperty("batterySocPct").GetDouble()));

            Assert.Null(err);
            Assert.NotNull(res);
            Assert.InRange(Math.Abs(res.ZeroTo100Sec - exp.GetProperty("zeroTo100Sec").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.ZeroTo200Sec - exp.GetProperty("zeroTo200Sec").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.ZeroTo400mSec - exp.GetProperty("zeroTo400mSec").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.Trap400mKmh - exp.GetProperty("trap400mKmh").GetDouble()), 0.0, 0.1);
            Assert.InRange(Math.Abs(res.QuarterMileSec - exp.GetProperty("quarterMileSec").GetDouble()), 0.0, 0.01);
            Assert.InRange(Math.Abs(res.QuarterMileTrapKmh - exp.GetProperty("quarterMileTrapKmh").GetDouble()), 0.0, 0.1);
            Assert.InRange(Math.Abs(res.PeakAccelerationG - exp.GetProperty("peakAccelerationG").GetDouble()), 0.0, 0.01);
            Assert.True(res.PeakTorqueNm == exp.GetProperty("peakTorqueNm").GetInt32(), id);
            Assert.True(res.PeakPowerKw == exp.GetProperty("peakPowerKw").GetInt32(), id);
            Assert.InRange(Math.Abs(res.PeakBatteryDischargeKw - exp.GetProperty("peakBatteryDischargeKw").GetDouble()), 0.0, 0.1);
            Assert.True(res.MaxDownforceKg == exp.GetProperty("maxDownforceKg").GetInt32(), id);
        }
    }

    [Fact]
    public void GoldenVectors_FiveYearTcoAndCorporateTaxShieldConservation_MatchFrontendBitForBit()
    {
        using var doc = LoadGoldenDocument();
        var vectors = doc.RootElement.GetProperty("tcoAndTaxShieldVectors");
        Assert.True(vectors.GetArrayLength() >= 3);

        foreach (var vec in vectors.EnumerateArray())
        {
            var id = vec.GetProperty("id").GetString()!;
            var cfg = vec.GetProperty("config");
            var tco = vec.GetProperty("tco");
            var shield = vec.GetProperty("shield");
            var expQuote = vec.GetProperty("expectedQuote");
            var expTco = vec.GetProperty("expectedTco");
            var expShield = vec.GetProperty("expectedShield");

            var (quote, errQ) = _pricing.ComputeQuote(new ConfigurationQuoteRequest(
                ModelId: cfg.GetProperty("modelId").GetString()!,
                PaintId: cfg.GetProperty("paintId").GetString()!,
                RimSize: cfg.GetProperty("rimSize").GetInt32(),
                CaliperId: cfg.GetProperty("caliperId").GetString()!,
                InteriorId: cfg.GetProperty("interiorId").GetString()!,
                AutonomousFsd: cfg.GetProperty("autonomousFsd").GetBoolean(),
                Tco: new TcoOptionsRequest(
                    AnnualKm: tco.GetProperty("annualKm").GetInt32(),
                    ElectricityVndPerKwh: tco.GetProperty("electricityVndPerKwh").GetDouble(),
                    PetrolVndPerLiter: tco.GetProperty("petrolVndPerLiter").GetDouble(),
                    EvEnergyKwhPer100Km: tco.GetProperty("evEnergyKwhPer100Km").GetDouble(),
                    ApplyVnEvTaxExemption: tco.GetProperty("applyVnEvTaxExemption").GetBoolean(),
                    RegistrationTaxRatePct: tco.GetProperty("registrationTaxRatePct").GetDouble()),
                AeroPackageId: cfg.GetProperty("aeroPackageId").GetString()!,
                WheelStyleId: cfg.GetProperty("wheelStyleId").GetString()!));

            Assert.Null(errQ);
            Assert.NotNull(quote);
            Assert.Equal(expQuote.GetProperty("buildCode").GetString(), quote.BuildCode);
            Assert.Equal(expQuote.GetProperty("totalPriceVnd").GetInt64(), quote.TotalPriceVnd);
            Assert.Equal(expQuote.GetProperty("totalPriceUsd").GetInt64(), quote.TotalPriceUsd);
            Assert.InRange(Math.Abs(quote.EffectiveCd - expQuote.GetProperty("effectiveCd").GetDouble()), 0.0, 0.001);
            Assert.Equal(expQuote.GetProperty("effectiveWeightKg").GetInt32(), quote.EffectiveWeightKg);
            Assert.Equal(expQuote.GetProperty("wltpRangeKm").GetInt32(), quote.WltpRangeKm);
            Assert.InRange(Math.Abs(quote.ZeroToHundredSec - expQuote.GetProperty("zeroToHundredSec").GetDouble()), 0.0, 0.001);

            Assert.Equal(expTco.GetProperty("evUpfrontRegFeeVnd").GetInt64(), quote.Tco.EvUpfrontRegFeeVnd);
            Assert.Equal(expTco.GetProperty("petrolUpfrontRegFeeVnd").GetInt64(), quote.Tco.PetrolUpfrontRegFeeVnd);
            Assert.Equal(expTco.GetProperty("registrationFeeSavedVnd").GetInt64(), quote.Tco.RegistrationFeeSavedVnd);
            Assert.Equal(expTco.GetProperty("evEnergy5YrVnd").GetInt64(), quote.Tco.EvEnergy5YrVnd);
            Assert.Equal(expTco.GetProperty("petrolFuel5YrVnd").GetInt64(), quote.Tco.PetrolFuel5YrVnd);
            Assert.Equal(expTco.GetProperty("fuelSaved5YrVnd").GetInt64(), quote.Tco.FuelSaved5YrVnd);
            Assert.Equal(expTco.GetProperty("evMaintenance5YrVnd").GetInt64(), quote.Tco.EvMaintenance5YrVnd);
            Assert.Equal(expTco.GetProperty("petrolMaintenance5YrVnd").GetInt64(), quote.Tco.PetrolMaintenance5YrVnd);
            Assert.Equal(expTco.GetProperty("evTotal5YrVnd").GetInt64(), quote.Tco.EvTotal5YrVnd);
            Assert.Equal(expTco.GetProperty("petrolTotal5YrVnd").GetInt64(), quote.Tco.PetrolTotal5YrVnd);
            Assert.Equal(expTco.GetProperty("netSavings5YrVnd").GetInt64(), quote.Tco.NetSavings5YrVnd);
            Assert.InRange(Math.Abs(quote.Tco.Co2AvoidedTonnes - expTco.GetProperty("co2AvoidedTonnes").GetDouble()), 0.0, 0.01);

            var (shieldRes, errS) = _taxShield.Compute(new CorporateTaxShieldRequest(
                ModelId: quote.ModelId,
                VehiclePriceOverrideVnd: quote.TotalPriceVnd,
                FleetSize: shield.GetProperty("fleetSize").GetInt32(),
                IceReferencePriceVnd: shield.GetProperty("iceReferencePriceVnd").GetInt64(),
                AnnualKm: tco.GetProperty("annualKm").GetInt32(),
                ElectricityVndPerKwh: tco.GetProperty("electricityVndPerKwh").GetDouble(),
                PetrolVndPerLiter: tco.GetProperty("petrolVndPerLiter").GetDouble(),
                EvEnergyKwhPer100Km: tco.GetProperty("evEnergyKwhPer100Km").GetDouble(),
                ApplyVnEvTaxExemption: tco.GetProperty("applyVnEvTaxExemption").GetBoolean(),
                RegistrationTaxRatePct: tco.GetProperty("registrationTaxRatePct").GetDouble(),
                CorporateCitRatePct: shield.GetProperty("corporateCitRatePct").GetDouble()));

            Assert.Null(errS);
            Assert.NotNull(shieldRes);
            Assert.InRange(Math.Abs(shieldRes.VolumeDiscountPct - expShield.GetProperty("volumeDiscountPct").GetDouble()), 0.0, 0.01);
            Assert.Equal(expShield.GetProperty("discountedUnitPriceVnd").GetInt64(), shieldRes.DiscountedUnitPriceVnd);
            Assert.Equal(expShield.GetProperty("vnEvRegFeeAdvantageVnd").GetInt64(), shieldRes.VnEvRegFeeAdvantageVnd);
            Assert.Equal(expShield.GetProperty("corporateCitGrossOutflowVnd").GetInt64(), shieldRes.CorporateCitOption.FiveYearGrossOutflowVnd);
            Assert.Equal(expShield.GetProperty("corporateCitTotalShieldVnd").GetInt64(), shieldRes.CorporateCitOption.TotalCitTaxShieldVnd);
            Assert.Equal(expShield.GetProperty("corporateCitResidual5YrVnd").GetInt64(), shieldRes.CorporateCitOption.EstimatedResidualValue5YrVnd);
            Assert.Equal(expShield.GetProperty("corporateCitNetEffective5YrVnd").GetInt64(), shieldRes.CorporateCitOption.FiveYearNetEffectiveCostVnd);
            Assert.Equal(
                shieldRes.CorporateCitOption.FiveYearNetEffectiveCostVnd,
                shieldRes.CorporateCitOption.FiveYearGrossOutflowVnd
                - shieldRes.CorporateCitOption.TotalCitTaxShieldVnd
                - shieldRes.CorporateCitOption.EstimatedResidualValue5YrVnd);
            Assert.Equal(expShield.GetProperty("leaseNetEffective5YrVnd").GetInt64(), shieldRes.LeaseOption.FiveYearNetEffectiveCostVnd);
            Assert.True(shieldRes.RecommendedStructure == expShield.GetProperty("recommendedStructure").GetString(), id);
        }
    }

    [Fact]
    public void GoldenVectors_AutoLoanPmtAmortization_ZeroResidualFinalMonthAndExactParity()
    {
        using var doc = LoadGoldenDocument();
        var vectors = doc.RootElement.GetProperty("loanAmortizationVectors");
        Assert.True(vectors.GetArrayLength() >= 3);

        foreach (var vec in vectors.EnumerateArray())
        {
            var id = vec.GetProperty("id").GetString()!;
            var inp = vec.GetProperty("loanInput");
            var exp = vec.GetProperty("expected");

            var am = _pricing.ComputeAutoLoanAmortization(
                inp.GetProperty("vehiclePriceVnd").GetInt64(),
                new AutoLoanOptionsRequest(
                    TradeInCreditVnd: inp.GetProperty("tradeInCreditVnd").GetInt64(),
                    DownPaymentPct: inp.GetProperty("downPaymentPct").GetDouble(),
                    TermMonths: inp.GetProperty("termMonths").GetInt32(),
                    AnnualInterestRatePct: inp.GetProperty("annualInterestRatePct").GetDouble()));

            Assert.True(am.Summary.NetVehiclePriceVnd == exp.GetProperty("netVehiclePriceVnd").GetInt64(), id);
            Assert.True(am.Summary.DownPaymentVnd == exp.GetProperty("downPaymentVnd").GetInt64(), id);
            Assert.True(am.Summary.PrincipalVnd == exp.GetProperty("principalVnd").GetInt64(), id);
            Assert.True(am.Summary.MonthlyPaymentVnd == exp.GetProperty("monthlyPaymentVnd").GetInt64(), id);
            Assert.True(am.Summary.TotalInterestVnd == exp.GetProperty("totalInterestVnd").GetInt64(), id);
            Assert.True(am.Summary.TotalPayableVnd == exp.GetProperty("totalPayableVnd").GetInt64(), id);
            Assert.Equal(exp.GetProperty("scheduleLength").GetInt32(), am.Schedule.Count);
            Assert.Equal(exp.GetProperty("totalPrincipalPaidVnd").GetInt64(), am.TotalPrincipalPaidVnd);
            Assert.Equal(exp.GetProperty("totalInterestActualVnd").GetInt64(), am.TotalInterestActualVnd);
            Assert.Equal(0L, am.FinalMonthResidualVnd);
            Assert.Equal(am.Summary.PrincipalVnd, am.TotalPrincipalPaidVnd);

            if (am.Schedule.Count > 0)
            {
                Assert.Equal(exp.GetProperty("month1InterestVnd").GetInt64(), am.Schedule[0].InterestVnd);
                Assert.Equal(exp.GetProperty("month1PrincipalVnd").GetInt64(), am.Schedule[0].PrincipalPaidVnd);
                Assert.Equal(exp.GetProperty("finalMonthPaymentVnd").GetInt64(), am.Schedule[^1].PaymentVnd);
                Assert.Equal(0L, am.Schedule[^1].EndingBalanceVnd);
            }
        }
    }
}
