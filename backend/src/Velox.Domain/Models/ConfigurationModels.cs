namespace Velox.Domain.Models;

public sealed record ConfigurationQuoteRequest(
    string ModelId,
    string PaintId,
    int RimSize,
    string CaliperId,
    string InteriorId,
    bool AutonomousFsd,
    TcoOptionsRequest? Tco = null,
    AutoLoanOptionsRequest? Loan = null,
    string AeroPackageId = "gt-standard",
    string WheelStyleId = "aero-blade");

public sealed record TcoOptionsRequest(
    int AnnualKm = 20_000,
    double ElectricityVndPerKwh = 3_200,
    double PetrolVndPerLiter = 23_500,
    double EvEnergyKwhPer100Km = 18.2,
    bool ApplyVnEvTaxExemption = true,
    double RegistrationTaxRatePct = 10.0);

public sealed record AutoLoanOptionsRequest(
    long TradeInCreditVnd = 0,
    double DownPaymentPct = 20.0,
    int TermMonths = 60,
    double AnnualInterestRatePct = 8.4);

public sealed record TcoSummaryResponse(
    long EvUpfrontRegFeeVnd,
    long PetrolUpfrontRegFeeVnd,
    long RegistrationFeeSavedVnd,
    long EvEnergy5YrVnd,
    long PetrolFuel5YrVnd,
    long FuelSaved5YrVnd,
    long EvMaintenance5YrVnd,
    long PetrolMaintenance5YrVnd,
    long MaintenanceSaved5YrVnd,
    long EvTotal5YrVnd,
    long PetrolTotal5YrVnd,
    long NetSavings5YrVnd,
    long MonthlyEnergySavingsVnd,
    double Co2AvoidedTonnes);

public sealed record AutoLoanSummaryResponse(
    long GrossVehiclePriceVnd,
    long TradeInCreditVnd,
    long NetVehiclePriceVnd,
    long DownPaymentVnd,
    long PrincipalVnd,
    long MonthlyPaymentVnd,
    long TotalInterestVnd,
    long TotalPayableVnd,
    double EffectiveAprPct);

public sealed record ConfigurationQuoteResponse(
    string BuildCode,
    string ModelId,
    string ModelName,
    string PaintName,
    string RimName,
    string CaliperName,
    string InteriorName,
    bool AutonomousFsd,
    long BasePriceVnd,
    long OptionsPriceVnd,
    long TotalPriceVnd,
    long TotalPriceUsd,
    long DepositVnd,
    int WltpRangeKm,
    double ZeroToHundredSec,
    double EffectiveCd,
    int EffectiveWeightKg,
    TcoSummaryResponse Tco,
    AutoLoanSummaryResponse Loan,
    DateTimeOffset QuotedAtUtc,
    string AeroPackageName = "Grand Touring Standard",
    string WheelStyleName = "Aero-Blade 21\"");
