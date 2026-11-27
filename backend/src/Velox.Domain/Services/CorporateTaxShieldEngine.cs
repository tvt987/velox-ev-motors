using Velox.Domain.Catalog;
using Velox.Domain.Models;

namespace Velox.Domain.Services;

public sealed class CorporateTaxShieldEngine
{
    public const string IceLuxuryBenchmarkName = "Porsche Panamera (ICE Luxury)";
    private const double IceLuxuryFuelLPer100Km = 12.8;
    private const int Years = 5;
    private const int Months = 60;

    public static double GetCorporateVolumeDiscountPct(int fleetSize)
    {
        var n = Math.Clamp(fleetSize, 1, 20);
        if (n >= 11) return 8.0;
        if (n >= 6) return 5.5;
        if (n >= 3) return 3.0;
        return 0.0;
    }

    public (CorporateTaxShieldResponse? Result, string? ValidationError) Compute(
        CorporateTaxShieldRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ModelId) ||
            !VeloxCatalog.Models.TryGetValue(request.ModelId, out var model))
        {
            return (null, $"Unsupported modelId '{request.ModelId}'. Valid values: gt9, crossx, urbans.");
        }

        if (request.FleetSize is < 1 or > 20)
        {
            return (null, "FleetSize must be between 1 and 20 vehicles.");
        }

        if (request.CorporateCitRatePct is < 0 or > 35)
        {
            return (null, "CorporateCitRatePct must be between 0 and 35.");
        }

        if (request.IceReferencePriceVnd < 1_000_000_000L)
        {
            return (null, "IceReferencePriceVnd must be at least 1,000,000,000 VND.");
        }

        if (request.VehiclePriceOverrideVnd.HasValue && request.VehiclePriceOverrideVnd.Value <= 0)
        {
            return (null, "VehiclePriceOverrideVnd must be positive when provided.");
        }

        var fleetSize = request.FleetSize;
        var annualKm = Math.Clamp(request.AnnualKm, 5_000, 120_000);
        var regRate = Math.Clamp(request.RegistrationTaxRatePct, 0.0, 20.0) / 100.0;
        var citRate = request.CorporateCitRatePct / 100.0;
        var iceUnitPrice = request.IceReferencePriceVnd;

        var volumeDiscountPct = GetCorporateVolumeDiscountPct(fleetSize);
        var unitMsrpVnd = request.VehiclePriceOverrideVnd ?? model.BasePriceVnd;
        var discountedUnitPriceVnd = (long)Math.Round(
            unitMsrpVnd * (1.0 - volumeDiscountPct / 100.0),
            MidpointRounding.AwayFromZero);

        var evFleetCapexVnd = discountedUnitPriceVnd * fleetSize;
        var evRegistrationFeeVnd = request.ApplyVnEvTaxExemption
            ? 0L
            : (long)Math.Round(evFleetCapexVnd * regRate, MidpointRounding.AwayFromZero);

        var iceFleetCapexVnd = iceUnitPrice * fleetSize;
        var iceRegistrationFee5YrVnd = (long)Math.Round(iceFleetCapexVnd * regRate, MidpointRounding.AwayFromZero);
        var vnEvRegFeeAdvantageVnd = iceRegistrationFee5YrVnd - evRegistrationFeeVnd;

        var annualEvKwhPerCar = (annualKm / 100.0) * Math.Max(10.0, request.EvEnergyKwhPer100Km) * 1.08;
        var evEnergy5YrVnd = (long)Math.Round(annualEvKwhPerCar * Math.Max(500.0, request.ElectricityVndPerKwh), MidpointRounding.AwayFromZero) * Years * fleetSize;
        var evMaint5YrVnd = (long)Math.Round(3_600_000.0 + (annualKm / 20_000.0) * 1_400_000.0, MidpointRounding.AwayFromZero) * Years * fleetSize;
        var evOperating5YrVnd = evEnergy5YrVnd + evMaint5YrVnd;

        var annualIceLitersPerCar = (annualKm / 100.0) * IceLuxuryFuelLPer100Km;
        var iceFuel5YrVnd = (long)Math.Round(annualIceLitersPerCar * Math.Max(5_000.0, request.PetrolVndPerLiter), MidpointRounding.AwayFromZero) * Years * fleetSize;
        var iceMaint5YrVnd = (long)Math.Round(36_000_000.0 + (annualKm / 20_000.0) * 14_000_000.0, MidpointRounding.AwayFromZero) * Years * fleetSize;
        var iceOperating5YrVnd = iceFuel5YrVnd + iceMaint5YrVnd;

        var evResidual5YrVnd = (long)Math.Round(evFleetCapexVnd * 0.48, MidpointRounding.AwayFromZero);
        var iceResidual5YrVnd = (long)Math.Round(iceFleetCapexVnd * 0.42, MidpointRounding.AwayFromZero);

        var iceTotalGross5YrVnd = iceFleetCapexVnd + iceRegistrationFee5YrVnd + iceOperating5YrVnd;
        var iceNetEffectiveCost5YrVnd = iceTotalGross5YrVnd - iceResidual5YrVnd;
        var iceMonthlyNetCashflowVnd = (long)Math.Round(iceNetEffectiveCost5YrVnd / (double)Months, MidpointRounding.AwayFromZero);

        // 1) Cash Purchase
        var cashUpfront = evFleetCapexVnd + evRegistrationFeeVnd;
        var cashGross5Yr = cashUpfront + evOperating5YrVnd;
        var cashNetEffective5Yr = cashGross5Yr - evResidual5YrVnd;
        var cashOption = new OwnershipStructureBreakdownResponse(
            StructureId: "cash",
            UpfrontCashOutflowVnd: cashUpfront,
            FiveYearGrossOutflowVnd: cashGross5Yr,
            VnEvRegFeeSavedVnd: vnEvRegFeeAdvantageVnd,
            CitDepreciationTaxShieldVnd: 0L,
            CitOperatingTaxShieldVnd: 0L,
            TotalCitTaxShieldVnd: 0L,
            EstimatedResidualValue5YrVnd: evResidual5YrVnd,
            FiveYearNetEffectiveCostVnd: cashNetEffective5Yr,
            MonthlyNetCashflowVnd: (long)Math.Round(cashNetEffective5Yr / (double)Months, MidpointRounding.AwayFromZero),
            SavingsVsIceBenchmarkVnd: iceNetEffectiveCost5YrVnd - cashNetEffective5Yr);

        // 2) 5-Year Corporate Operating Lease
        var leaseResidualPerCar = (long)Math.Round(discountedUnitPriceVnd * 0.35, MidpointRounding.AwayFromZero);
        const double moneyFactor = 6.8 / 2400.0;
        var monthlyDepr = (discountedUnitPriceVnd - leaseResidualPerCar) / (double)Months;
        var monthlyFinance = (discountedUnitPriceVnd + leaseResidualPerCar) * moneyFactor;
        const double monthlyFleetTelematics = 1_800_000.0;
        var monthlyLeasePerCar = (long)Math.Round(monthlyDepr + monthlyFinance + monthlyFleetTelematics, MidpointRounding.AwayFromZero);
        var totalLeasePayments5Yr = monthlyLeasePerCar * Months * fleetSize;
        var leaseUpfrontDeposit = monthlyLeasePerCar * 2 * fleetSize;
        var leaseGross5Yr = totalLeasePayments5Yr + evOperating5YrVnd;
        var leaseRentalTaxShield = (long)Math.Round(totalLeasePayments5Yr * citRate, MidpointRounding.AwayFromZero);
        var leaseOpTaxShield = (long)Math.Round(evOperating5YrVnd * citRate, MidpointRounding.AwayFromZero);
        var leaseTotalTaxShield = leaseRentalTaxShield + leaseOpTaxShield;
        var leaseNetEffective5Yr = leaseGross5Yr - leaseTotalTaxShield;

        var leaseOption = new OwnershipStructureBreakdownResponse(
            StructureId: "lease-5yr",
            UpfrontCashOutflowVnd: leaseUpfrontDeposit,
            FiveYearGrossOutflowVnd: leaseGross5Yr,
            VnEvRegFeeSavedVnd: vnEvRegFeeAdvantageVnd,
            CitDepreciationTaxShieldVnd: leaseRentalTaxShield,
            CitOperatingTaxShieldVnd: leaseOpTaxShield,
            TotalCitTaxShieldVnd: leaseTotalTaxShield,
            EstimatedResidualValue5YrVnd: 0L,
            FiveYearNetEffectiveCostVnd: leaseNetEffective5Yr,
            MonthlyNetCashflowVnd: (long)Math.Round(leaseNetEffective5Yr / (double)Months, MidpointRounding.AwayFromZero),
            SavingsVsIceBenchmarkVnd: iceNetEffectiveCost5YrVnd - leaseNetEffective5Yr);

        // 3) Corporate CIT 20% Depreciation Purchase
        var depreciableBase = evFleetCapexVnd + evRegistrationFeeVnd;
        var annualCorporateDepreciationVnd = (long)Math.Round(depreciableBase / (double)Years, MidpointRounding.AwayFromZero);
        var citDepreciationShield = (long)Math.Round(depreciableBase * citRate, MidpointRounding.AwayFromZero);
        var citOperatingShield = (long)Math.Round(evOperating5YrVnd * citRate, MidpointRounding.AwayFromZero);
        var totalCorporateCitShield = citDepreciationShield + citOperatingShield;
        var corporateNetEffective5Yr = depreciableBase + evOperating5YrVnd - totalCorporateCitShield - evResidual5YrVnd;

        var corporateCitOption = new OwnershipStructureBreakdownResponse(
            StructureId: "corporate-cit",
            UpfrontCashOutflowVnd: depreciableBase,
            FiveYearGrossOutflowVnd: depreciableBase + evOperating5YrVnd,
            VnEvRegFeeSavedVnd: vnEvRegFeeAdvantageVnd,
            CitDepreciationTaxShieldVnd: citDepreciationShield,
            CitOperatingTaxShieldVnd: citOperatingShield,
            TotalCitTaxShieldVnd: totalCorporateCitShield,
            EstimatedResidualValue5YrVnd: evResidual5YrVnd,
            FiveYearNetEffectiveCostVnd: corporateNetEffective5Yr,
            MonthlyNetCashflowVnd: (long)Math.Round(corporateNetEffective5Yr / (double)Months, MidpointRounding.AwayFromZero),
            SavingsVsIceBenchmarkVnd: iceNetEffectiveCost5YrVnd - corporateNetEffective5Yr);

        var recommended = new[] { cashOption, leaseOption, corporateCitOption }
            .OrderBy(o => o.FiveYearNetEffectiveCostVnd)
            .First()
            .StructureId;

        var response = new CorporateTaxShieldResponse(
            ModelId: model.Id,
            ModelName: model.Name,
            FleetSize: fleetSize,
            VolumeDiscountPct: volumeDiscountPct,
            UnitMsrpVnd: unitMsrpVnd,
            DiscountedUnitPriceVnd: discountedUnitPriceVnd,
            IceReferenceName: IceLuxuryBenchmarkName,
            IceReferenceUnitPriceVnd: iceUnitPrice,
            IceTotalGross5YrVnd: iceTotalGross5YrVnd,
            IceRegistrationFee5YrVnd: iceRegistrationFee5YrVnd,
            IceNetEffectiveCost5YrVnd: iceNetEffectiveCost5YrVnd,
            IceMonthlyNetCashflowVnd: iceMonthlyNetCashflowVnd,
            EvRegistrationFeeVnd: evRegistrationFeeVnd,
            VnEvRegFeeAdvantageVnd: vnEvRegFeeAdvantageVnd,
            AnnualCorporateDepreciationVnd: annualCorporateDepreciationVnd,
            CashOption: cashOption,
            LeaseOption: leaseOption,
            CorporateCitOption: corporateCitOption,
            RecommendedStructure: recommended);

        return (response, null);
    }
}
