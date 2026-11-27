namespace Velox.Domain.Models;

public sealed record CorporateTaxShieldRequest(
    string ModelId = "gt9",
    long? VehiclePriceOverrideVnd = null,
    int FleetSize = 1,
    long IceReferencePriceVnd = 9_800_000_000L,
    int AnnualKm = 20_000,
    double ElectricityVndPerKwh = 3_200,
    double PetrolVndPerLiter = 23_500,
    double EvEnergyKwhPer100Km = 18.5,
    bool ApplyVnEvTaxExemption = true,
    double RegistrationTaxRatePct = 10.0,
    double CorporateCitRatePct = 20.0);

public sealed record OwnershipStructureBreakdownResponse(
    string StructureId,
    long UpfrontCashOutflowVnd,
    long FiveYearGrossOutflowVnd,
    long VnEvRegFeeSavedVnd,
    long CitDepreciationTaxShieldVnd,
    long CitOperatingTaxShieldVnd,
    long TotalCitTaxShieldVnd,
    long EstimatedResidualValue5YrVnd,
    long FiveYearNetEffectiveCostVnd,
    long MonthlyNetCashflowVnd,
    long SavingsVsIceBenchmarkVnd);

public sealed record CorporateTaxShieldResponse(
    string ModelId,
    string ModelName,
    int FleetSize,
    double VolumeDiscountPct,
    long UnitMsrpVnd,
    long DiscountedUnitPriceVnd,
    string IceReferenceName,
    long IceReferenceUnitPriceVnd,
    long IceTotalGross5YrVnd,
    long IceRegistrationFee5YrVnd,
    long IceNetEffectiveCost5YrVnd,
    long IceMonthlyNetCashflowVnd,
    long EvRegistrationFeeVnd,
    long VnEvRegFeeAdvantageVnd,
    long AnnualCorporateDepreciationVnd,
    OwnershipStructureBreakdownResponse CashOption,
    OwnershipStructureBreakdownResponse LeaseOption,
    OwnershipStructureBreakdownResponse CorporateCitOption,
    string RecommendedStructure);
