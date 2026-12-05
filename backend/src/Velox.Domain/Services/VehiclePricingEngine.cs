using Velox.Domain.Catalog;
using Velox.Domain.Models;

namespace Velox.Domain.Services;

public sealed class VehiclePricingEngine
{
    private const double GravityMs2 = 9.80665;
    private const double AutoWingThresholdKmh = 120.0;
    private static readonly CorporateTaxShieldEngine TaxShieldEngine = new();

    public string GenerateBuildCode(
        string modelId,
        string paintId,
        int rimSize,
        string caliperId,
        string interiorId,
        bool autonomousFsd,
        string aeroPackageId = "gt-standard",
        string wheelStyleId = "aero-blade")
    {
        var model = VeloxCatalog.Models[modelId];
        var normAero = string.IsNullOrWhiteSpace(aeroPackageId) ? "gt-standard" : aeroPackageId.ToLowerInvariant();
        var normWheel = string.IsNullOrWhiteSpace(wheelStyleId) ? "aero-blade" : wheelStyleId.ToLowerInvariant();
        var baseRaw =
            $"{modelId.ToLowerInvariant()}|{paintId.ToLowerInvariant()}|{rimSize}|{caliperId.ToLowerInvariant()}|{interiorId.ToLowerInvariant()}|{(autonomousFsd ? "FSD" : "STD")}";
        var raw = normAero == "gt-standard" && normWheel == "aero-blade"
            ? baseRaw
            : $"{baseRaw}|{normAero}|{normWheel}";

        unchecked
        {
            uint hash = 2166136261u;
            foreach (var ch in raw)
            {
                hash ^= ch;
                hash *= 16777619u;
            }

            var suffix = ToBase36(hash).PadLeft(4, '0')[..4];
            return $"VLX-{model.Code.Replace("-", string.Empty)}-{suffix}";
        }
    }

    public (ConfigurationQuoteResponse? Quote, string? ValidationError) ComputeQuote(
        ConfigurationQuoteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ModelId) ||
            !VeloxCatalog.Models.TryGetValue(request.ModelId, out var model))
        {
            return (null, $"Unsupported modelId '{request.ModelId}'. Valid values: gt9, crossx, urbans.");
        }

        if (string.IsNullOrWhiteSpace(request.PaintId) ||
            !VeloxCatalog.Paints.TryGetValue(request.PaintId, out var paint))
        {
            return (null, $"Unsupported paintId '{request.PaintId}'.");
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

        var wheelStyleKey = string.IsNullOrWhiteSpace(request.WheelStyleId) ? "aero-blade" : request.WheelStyleId;
        if (!VeloxCatalog.WheelStyles.TryGetValue(wheelStyleKey, out var wheelStyle))
        {
            return (null, $"Unsupported wheelStyleId '{wheelStyleKey}'. Valid values: aero-blade, track-mesh.");
        }

        var caliperKey = string.IsNullOrWhiteSpace(request.CaliperId) ? "obsidian" : request.CaliperId;
        if (!VeloxCatalog.Calipers.TryGetValue(caliperKey, out var caliper))
        {
            return (null, $"Unsupported caliperId '{caliperKey}'. Valid values: gold, red, lime, obsidian.");
        }

        if (string.IsNullOrWhiteSpace(request.InteriorId) ||
            !VeloxCatalog.Interiors.TryGetValue(request.InteriorId, out var interior))
        {
            return (null, $"Unsupported interiorId '{request.InteriorId}'. Valid values: weavetek, nappa, chalk.");
        }

        var fsdPrice = request.AutonomousFsd ? VeloxCatalog.AutonomousFsdPriceVnd : 0;
        var optionsPriceVnd =
            paint.PriceDeltaVnd +
            rim.PriceDeltaVnd +
            aeroPackage.PriceDeltaVnd +
            wheelStyle.PriceDeltaVnd +
            caliper.PriceDeltaVnd +
            interior.PriceDeltaVnd +
            fsdPrice;

        var totalPriceVnd = model.BasePriceVnd + optionsPriceVnd;
        var totalPriceUsd = (long)Math.Round(totalPriceVnd / VeloxCatalog.VndPerUsd, MidpointRounding.AwayFromZero);

        var wltpRangeKm = Math.Max(
            250,
            model.WltpRangeKm +
            rim.WltpRangeDeltaKm +
            aeroPackage.WltpRangeDeltaKm +
            wheelStyle.WltpRangeDeltaKm +
            (request.AutonomousFsd ? VeloxCatalog.AutonomousFsdWltpDeltaKm : 0));

        var zeroToHundredSec = Math.Round(
            Math.Max(2.1, model.ZeroToHundredSec + rim.ZeroToHundredDeltaSec + aeroPackage.ZeroToHundredDeltaSec + wheelStyle.ZeroToHundredDeltaSec),
            2,
            MidpointRounding.AwayFromZero);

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

        var tcoOpts = request.Tco ?? new TcoOptionsRequest();
        var tco = ComputeFiveYearTco(totalPriceVnd, model, tcoOpts);

        var loanOpts = request.Loan ?? new AutoLoanOptionsRequest();
        var loan = ComputeAutoLoan(totalPriceVnd, loanOpts);

        var buildCode = GenerateBuildCode(
            model.Id,
            paint.Id,
            rim.Size,
            caliper.Id,
            interior.Id,
            request.AutonomousFsd,
            aeroPackage.Id,
            wheelStyle.Id);

        var quote = new ConfigurationQuoteResponse(
            BuildCode: buildCode,
            ModelId: model.Id,
            ModelName: model.Name,
            PaintName: paint.Name,
            RimName: rim.Name,
            CaliperName: caliper.Name,
            InteriorName: interior.Name,
            AutonomousFsd: request.AutonomousFsd,
            BasePriceVnd: model.BasePriceVnd,
            OptionsPriceVnd: optionsPriceVnd,
            TotalPriceVnd: totalPriceVnd,
            TotalPriceUsd: totalPriceUsd,
            DepositVnd: VeloxCatalog.PriorityDepositVnd,
            WltpRangeKm: wltpRangeKm,
            ZeroToHundredSec: zeroToHundredSec,
            EffectiveCd: effectiveCd,
            EffectiveWeightKg: effectiveWeightKg,
            Tco: tco,
            Loan: loan,
            QuotedAtUtc: DateTimeOffset.UtcNow,
            AeroPackageName: aeroPackage.Name,
            WheelStyleName: wheelStyle.Name);

        return (quote, null);
    }

    public TcoSummaryResponse ComputeFiveYearTco(
        long evPriceVnd,
        EvModelSpec model,
        TcoOptionsRequest input)
    {
        const int years = 5;
        var annualKm = Math.Clamp(input.AnnualKm, 3_000, 120_000);
        var regRate = Math.Max(0.0, input.RegistrationTaxRatePct) / 100.0;

        var evUpfrontRegFeeVnd = input.ApplyVnEvTaxExemption
            ? 0L
            : (long)Math.Round(evPriceVnd * regRate, MidpointRounding.AwayFromZero);
        var petrolUpfrontRegFeeVnd = (long)Math.Round(
            model.ComparablePetrolPriceVnd * regRate,
            MidpointRounding.AwayFromZero);
        var registrationFeeSavedVnd = petrolUpfrontRegFeeVnd - evUpfrontRegFeeVnd;

        var annualEvKwh = (annualKm / 100.0) * Math.Max(10.0, input.EvEnergyKwhPer100Km) * 1.08;
        var annualEvEnergyVnd = (long)Math.Round(
            annualEvKwh * Math.Max(500.0, input.ElectricityVndPerKwh),
            MidpointRounding.AwayFromZero);

        var annualPetrolLiters = (annualKm / 100.0) * model.ComparablePetrolLPer100Km;
        var annualPetrolFuelVnd = (long)Math.Round(
            annualPetrolLiters * Math.Max(5_000.0, input.PetrolVndPerLiter),
            MidpointRounding.AwayFromZero);

        var annualEvMaintVnd = (long)Math.Round(
            3_600_000.0 + (annualKm / 20_000.0) * 1_400_000.0,
            MidpointRounding.AwayFromZero);
        var annualPetrolMaintVnd = (long)Math.Round(
            16_500_000.0 + (annualKm / 20_000.0) * 6_200_000.0,
            MidpointRounding.AwayFromZero);

        var evEnergy5YrVnd = annualEvEnergyVnd * years;
        var petrolFuel5YrVnd = annualPetrolFuelVnd * years;
        var fuelSaved5YrVnd = petrolFuel5YrVnd - evEnergy5YrVnd;

        var evMaintenance5YrVnd = annualEvMaintVnd * years;
        var petrolMaintenance5YrVnd = annualPetrolMaintVnd * years;
        var maintenanceSaved5YrVnd = petrolMaintenance5YrVnd - evMaintenance5YrVnd;

        var evTotal5YrVnd = evUpfrontRegFeeVnd + evEnergy5YrVnd + evMaintenance5YrVnd;
        var petrolTotal5YrVnd = petrolUpfrontRegFeeVnd + petrolFuel5YrVnd + petrolMaintenance5YrVnd;
        var netSavings5YrVnd = petrolTotal5YrVnd - evTotal5YrVnd;
        var monthlyEnergySavingsVnd = (long)Math.Round(
            fuelSaved5YrVnd / (years * 12.0),
            MidpointRounding.AwayFromZero);

        var petrolCo2Kg = annualPetrolLiters * years * 2.31;
        var evGridCo2Kg = annualEvKwh * years * 0.42;
        var co2AvoidedTonnes = Math.Round(
            Math.Max(0.0, (petrolCo2Kg - evGridCo2Kg) / 1000.0),
            1,
            MidpointRounding.AwayFromZero);

        return new TcoSummaryResponse(
            EvUpfrontRegFeeVnd: evUpfrontRegFeeVnd,
            PetrolUpfrontRegFeeVnd: petrolUpfrontRegFeeVnd,
            RegistrationFeeSavedVnd: registrationFeeSavedVnd,
            EvEnergy5YrVnd: evEnergy5YrVnd,
            PetrolFuel5YrVnd: petrolFuel5YrVnd,
            FuelSaved5YrVnd: fuelSaved5YrVnd,
            EvMaintenance5YrVnd: evMaintenance5YrVnd,
            PetrolMaintenance5YrVnd: petrolMaintenance5YrVnd,
            MaintenanceSaved5YrVnd: maintenanceSaved5YrVnd,
            EvTotal5YrVnd: evTotal5YrVnd,
            PetrolTotal5YrVnd: petrolTotal5YrVnd,
            NetSavings5YrVnd: netSavings5YrVnd,
            MonthlyEnergySavingsVnd: monthlyEnergySavingsVnd,
            Co2AvoidedTonnes: co2AvoidedTonnes);
    }

    public AutoLoanSummaryResponse ComputeAutoLoan(
        long grossVehiclePriceVnd,
        AutoLoanOptionsRequest input)
    {
        var safeGross = Math.Max(0L, grossVehiclePriceVnd);
        var tradeInCredit = Math.Clamp(input.TradeInCreditVnd, 0L, safeGross);
        var netVehiclePrice = Math.Max(0L, safeGross - tradeInCredit);

        var downPct = Math.Clamp(input.DownPaymentPct, 0.0, 90.0);
        var termMonths = Math.Clamp(input.TermMonths, 6, 120);
        var aprPct = Math.Clamp(input.AnnualInterestRatePct, 0.0, 30.0);

        var downPaymentVnd = (long)Math.Round(
            netVehiclePrice * (downPct / 100.0),
            MidpointRounding.AwayFromZero);
        var principalVnd = Math.Max(0L, netVehiclePrice - downPaymentVnd);

        if (principalVnd == 0)
        {
            return new AutoLoanSummaryResponse(
                GrossVehiclePriceVnd: safeGross,
                TradeInCreditVnd: tradeInCredit,
                NetVehiclePriceVnd: netVehiclePrice,
                DownPaymentVnd: downPaymentVnd,
                PrincipalVnd: 0,
                MonthlyPaymentVnd: 0,
                TotalInterestVnd: 0,
                TotalPayableVnd: downPaymentVnd,
                EffectiveAprPct: aprPct);
        }

        var monthlyRate = aprPct / 100.0 / 12.0;
        long monthlyPaymentVnd;
        if (monthlyRate == 0.0)
        {
            monthlyPaymentVnd = (long)Math.Round(
                principalVnd / (double)termMonths,
                MidpointRounding.AwayFromZero);
        }
        else
        {
            var factor = Math.Pow(1.0 + monthlyRate, termMonths);
            monthlyPaymentVnd = (long)Math.Round(
                (principalVnd * (monthlyRate * factor)) / (factor - 1.0),
                MidpointRounding.AwayFromZero);
        }

        var totalFinancedOutflow = monthlyPaymentVnd * termMonths;
        var totalInterestVnd = Math.Max(0L, totalFinancedOutflow - principalVnd);
        var totalPayableVnd = downPaymentVnd + totalFinancedOutflow;

        return new AutoLoanSummaryResponse(
            GrossVehiclePriceVnd: safeGross,
            TradeInCreditVnd: tradeInCredit,
            NetVehiclePriceVnd: netVehiclePrice,
            DownPaymentVnd: downPaymentVnd,
            PrincipalVnd: principalVnd,
            MonthlyPaymentVnd: monthlyPaymentVnd,
            TotalInterestVnd: totalInterestVnd,
            TotalPayableVnd: totalPayableVnd,
            EffectiveAprPct: aprPct);
    }

    public AutoLoanAmortizationResponse ComputeAutoLoanAmortization(
        long grossVehiclePriceVnd,
        AutoLoanOptionsRequest input)
    {
        var summary = ComputeAutoLoan(grossVehiclePriceVnd, input);
        var termMonths = Math.Clamp(input.TermMonths, 6, 120);
        var monthlyRate = summary.EffectiveAprPct / 100.0 / 12.0;

        if (summary.PrincipalVnd == 0)
        {
            return new AutoLoanAmortizationResponse(
                Summary: summary,
                Schedule: [],
                TotalPrincipalPaidVnd: 0L,
                TotalInterestActualVnd: 0L,
                FinalMonthResidualVnd: 0L);
        }

        var schedule = new List<AmortizationInstallmentResponse>(termMonths);
        var balance = summary.PrincipalVnd;
        var totalPrincipalPaidVnd = 0L;
        var totalInterestActualVnd = 0L;

        for (var month = 1; month <= termMonths; month++)
        {
            var openingBalanceVnd = balance;
            var interestVnd = monthlyRate == 0.0
                ? 0L
                : (long)Math.Round(openingBalanceVnd * monthlyRate, MidpointRounding.AwayFromZero);

            long principalPaidVnd;
            long paymentVnd;
            long endingBalanceVnd;

            if (month < termMonths)
            {
                principalPaidVnd = Math.Min(
                    openingBalanceVnd,
                    Math.Max(0L, summary.MonthlyPaymentVnd - interestVnd));
                paymentVnd = principalPaidVnd + interestVnd;
                endingBalanceVnd = openingBalanceVnd - principalPaidVnd;
            }
            else
            {
                principalPaidVnd = openingBalanceVnd;
                paymentVnd = principalPaidVnd + interestVnd;
                endingBalanceVnd = 0L;
            }

            balance = endingBalanceVnd;
            totalPrincipalPaidVnd += principalPaidVnd;
            totalInterestActualVnd += interestVnd;

            schedule.Add(new AmortizationInstallmentResponse(
                Month: month,
                OpeningBalanceVnd: openingBalanceVnd,
                PaymentVnd: paymentVnd,
                InterestVnd: interestVnd,
                PrincipalPaidVnd: principalPaidVnd,
                EndingBalanceVnd: endingBalanceVnd));
        }

        return new AutoLoanAmortizationResponse(
            Summary: summary,
            Schedule: schedule,
            TotalPrincipalPaidVnd: totalPrincipalPaidVnd,
            TotalInterestActualVnd: totalInterestActualVnd,
            FinalMonthResidualVnd: balance);
    }

    public (ConfigurationCompareResponse? Comparison, string? ValidationError) CompareConfigurations(
        ConfigurationCompareRequest request)
    {
        if (request.SpecA is null || request.SpecB is null)
        {
            return (null, "Both SpecA and SpecB vehicle configurations are required.");
        }

        if (request.ReferenceSpeedKmh is < 80.0 or > 285.0)
        {
            return (null, "ReferenceSpeedKmh must be between 80 and 285 km/h.");
        }

        if (request.CorporateCitRatePct is < 0.0 or > 35.0)
        {
            return (null, "CorporateCitRatePct must be between 0 and 35.");
        }

        var (quoteA, errA) = ComputeQuote(request.SpecA);
        if (errA is not null || quoteA is null)
        {
            return (null, $"SpecA validation failed: {errA}");
        }

        var (quoteB, errB) = ComputeQuote(request.SpecB);
        if (errB is not null || quoteB is null)
        {
            return (null, $"SpecB validation failed: {errB}");
        }

        var snapA = BuildComparisonSnapshot(
            request.SpecA,
            quoteA,
            request.ReferenceSpeedKmh,
            request.CorporateCitRatePct);
        var snapB = BuildComparisonSnapshot(
            request.SpecB,
            quoteB,
            request.ReferenceSpeedKmh,
            request.CorporateCitRatePct);

        var deltas = new ConfigurationComparisonDeltas(
            PriceDeltaVnd: snapB.TotalPriceVnd - snapA.TotalPriceVnd,
            PriceDeltaUsd: snapB.TotalPriceUsd - snapA.TotalPriceUsd,
            WeightDeltaKg: snapB.EffectiveWeightKg - snapA.EffectiveWeightKg,
            DownforceDeltaKg: snapB.DownforceAtRefSpeedKg - snapA.DownforceAtRefSpeedKg,
            EffectiveCdDelta: Math.Round(snapB.EffectiveCd - snapA.EffectiveCd, 3, MidpointRounding.AwayFromZero),
            WltpRangeDeltaKm: snapB.WltpRangeKm - snapA.WltpRangeKm,
            ZeroToHundredDeltaSec: Math.Round(snapB.ZeroToHundredSec - snapA.ZeroToHundredSec, 2, MidpointRounding.AwayFromZero),
            MonthlyLease5YrDeltaVnd: snapB.MonthlyLease5YrVnd - snapA.MonthlyLease5YrVnd,
            CorporateCitNet5YrDeltaVnd: snapB.CorporateCitNet5YrVnd - snapA.CorporateCitNet5YrVnd);

        var priceWinner = PickLowerWinner(snapA.TotalPriceVnd, snapB.TotalPriceVnd);
        var weightWinner = PickLowerWinner(snapA.EffectiveWeightKg, snapB.EffectiveWeightKg);
        var downforceWinner = PickHigherWinner(snapA.DownforceAtRefSpeedKg, snapB.DownforceAtRefSpeedKg);
        var rangeWinner = PickHigherWinner(snapA.WltpRangeKm, snapB.WltpRangeKm);
        var sprintWinner = PickLowerWinner(snapA.ZeroToHundredSec, snapB.ZeroToHundredSec, 0.005);
        var leaseWinner = PickLowerWinner(snapA.MonthlyLease5YrVnd, snapB.MonthlyLease5YrVnd);
        var citWinner = PickLowerWinner(snapA.CorporateCitNet5YrVnd, snapB.CorporateCitNet5YrVnd);

        var allWinners = new[]
        {
            priceWinner,
            weightWinner,
            downforceWinner,
            rangeWinner,
            sprintWinner,
            leaseWinner,
            citWinner
        };

        var winners = new ConfigurationComparisonWinners(
            PriceWinner: priceWinner,
            WeightWinner: weightWinner,
            DownforceWinner: downforceWinner,
            RangeWinner: rangeWinner,
            SprintWinner: sprintWinner,
            LeaseWinner: leaseWinner,
            CorporateCitWinner: citWinner,
            AAdvantageCount: allWinners.Count(w => w == "A"),
            BAdvantageCount: allWinners.Count(w => w == "B"),
            TieCount: allWinners.Count(w => w == "tie"));

        var result = new ConfigurationCompareResponse(
            SpecA: snapA,
            SpecB: snapB,
            Deltas: deltas,
            Winners: winners,
            ReferenceSpeedKmh: request.ReferenceSpeedKmh,
            CorporateCitRatePct: request.CorporateCitRatePct,
            ComparedAtUtc: DateTimeOffset.UtcNow);

        return (result, null);
    }

    public static int ComputeDownforceAtSpeedKg(
        EvModelSpec model,
        AeroPackageOption aeroPackage,
        double speedKmh,
        bool manualWingDeployed = true,
        double ambientTempC = 26.0)
    {
        var clampedSpeed = Math.Clamp(speedKmh, 0.0, model.TopSpeedKmh);
        var speedMs = clampedSpeed / 3.6;
        var airDensity = Math.Round(101_325.0 / (287.05 * (ambientTempC + 273.15)), 4, MidpointRounding.AwayFromZero);

        var wingAuto = clampedSpeed > AutoWingThresholdKmh;
        var wingActive = manualWingDeployed || wingAuto;
        var wingAngleDeg = !wingActive
            ? 0.0
            : clampedSpeed <= AutoWingThresholdKmh
                ? 14.0
                : Math.Round(Math.Min(26.0, 14.0 + ((clampedSpeed - AutoWingThresholdKmh) / 140.0) * 12.0), 1, MidpointRounding.AwayFromZero);

        var baseCl = (model.Id.Equals("gt9", StringComparison.OrdinalIgnoreCase)
            ? 0.24
            : model.Id.Equals("urbans", StringComparison.OrdinalIgnoreCase)
                ? 0.16
                : 0.14) + aeroPackage.DownforceClBonus;
        var wingCl = wingActive ? 0.22 + (wingAngleDeg / 26.0) * 0.28 : 0.0;
        var downforceN = 0.5 * airDensity * (baseCl + wingCl) * model.FrontalAreaM2 * speedMs * speedMs;
        return (int)Math.Round(downforceN / GravityMs2, MidpointRounding.AwayFromZero);
    }

    private static ConfigurationComparisonSnapshot BuildComparisonSnapshot(
        ConfigurationQuoteRequest request,
        ConfigurationQuoteResponse quote,
        double referenceSpeedKmh,
        double corporateCitRatePct)
    {
        var model = VeloxCatalog.Models[quote.ModelId];
        var aeroKey = string.IsNullOrWhiteSpace(request.AeroPackageId) ? "gt-standard" : request.AeroPackageId;
        var aero = VeloxCatalog.AeroPackages[aeroKey];

        var downforceKg = ComputeDownforceAtSpeedKg(model, aero, referenceSpeedKmh, manualWingDeployed: true, ambientTempC: 26.0);

        const int months = 60;
        var leaseResidual = (long)Math.Round(quote.TotalPriceVnd * 0.35, MidpointRounding.AwayFromZero);
        const double moneyFactor = 6.8 / 2400.0;
        var monthlyDepr = (quote.TotalPriceVnd - leaseResidual) / (double)months;
        var monthlyFinance = (quote.TotalPriceVnd + leaseResidual) * moneyFactor;
        var monthlyLeaseVnd = (long)Math.Round(monthlyDepr + monthlyFinance + 1_800_000.0, MidpointRounding.AwayFromZero);
        var monthlyLeaseUsd = (long)Math.Round(monthlyLeaseVnd / VeloxCatalog.VndPerUsd, MidpointRounding.AwayFromZero);

        var (shield, _) = TaxShieldEngine.Compute(new CorporateTaxShieldRequest(
            ModelId: quote.ModelId,
            VehiclePriceOverrideVnd: quote.TotalPriceVnd,
            FleetSize: 1,
            CorporateCitRatePct: corporateCitRatePct));

        var citNet5YrVnd = shield?.CorporateCitOption.FiveYearNetEffectiveCostVnd ?? quote.TotalPriceVnd;
        var citNet5YrUsd = (long)Math.Round(citNet5YrVnd / VeloxCatalog.VndPerUsd, MidpointRounding.AwayFromZero);

        return new ConfigurationComparisonSnapshot(
            BuildCode: quote.BuildCode,
            ModelId: quote.ModelId,
            ModelName: quote.ModelName,
            PaintName: quote.PaintName,
            AeroPackageName: quote.AeroPackageName,
            RimName: quote.RimName,
            WheelStyleName: quote.WheelStyleName,
            CaliperName: quote.CaliperName,
            InteriorName: quote.InteriorName,
            AutonomousFsd: quote.AutonomousFsd,
            TotalPriceVnd: quote.TotalPriceVnd,
            TotalPriceUsd: quote.TotalPriceUsd,
            EffectiveWeightKg: quote.EffectiveWeightKg,
            DownforceAtRefSpeedKg: downforceKg,
            EffectiveCd: quote.EffectiveCd,
            WltpRangeKm: quote.WltpRangeKm,
            ZeroToHundredSec: quote.ZeroToHundredSec,
            MonthlyLease5YrVnd: monthlyLeaseVnd,
            MonthlyLease5YrUsd: monthlyLeaseUsd,
            CorporateCitNet5YrVnd: citNet5YrVnd,
            CorporateCitNet5YrUsd: citNet5YrUsd);
    }

    private static string PickLowerWinner(double a, double b, double epsilon = 0.0)
    {
        if (Math.Abs(a - b) <= epsilon) return "tie";
        return a < b ? "A" : "B";
    }

    private static string PickHigherWinner(double a, double b, double epsilon = 0.0)
    {
        if (Math.Abs(a - b) <= epsilon) return "tie";
        return a > b ? "A" : "B";
    }

    private static string ToBase36(uint value)
    {
        const string alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        if (value == 0) return "0";
        Span<char> buffer = stackalloc char[8];
        var idx = buffer.Length;
        while (value > 0)
        {
            buffer[--idx] = alphabet[(int)(value % 36u)];
            value /= 36u;
        }

        return new string(buffer[idx..]);
    }
}
