using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Velox.Domain.Models;
using Velox.Domain.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

builder.Services.AddProblemDetails();

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://localhost:4333", "http://localhost:8080"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("VeloxShowroomCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyMethod()
            .AllowAnyHeader()
            .WithExposedHeaders("ETag", "X-Idempotency-Replayed", "X-Velox-Version-Token");
    });
});

// Clean Architecture Domain Services
builder.Services.AddSingleton<VehiclePricingEngine>();
builder.Services.AddSingleton<TrackPhysicsEngine>();
builder.Services.AddSingleton<GhostTelemetryEngine>();
builder.Services.AddSingleton<CorporateTaxShieldEngine>();
builder.Services.AddSingleton<RangeAndDragPhysicsEngine>();
builder.Services.AddSingleton<IdempotentSlotLocker>();

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors("VeloxShowroomCors");

// Strict Security Response Headers
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    await next();
});

// 1. Health Probe
app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "velox-dealership-api",
    version = "6.0.0",
    runtime = Environment.Version.ToString(),
    timestampUtc = DateTimeOffset.UtcNow
}))
.WithName("GetHealth")
.WithTags("Operations");

// 2. Deterministic Server-Verified Configuration Quote, 5-Yr TCO & Bank Auto-Loan PMT
app.MapPost("/api/v1/configurations/quote", (
    [FromBody] ConfigurationQuoteRequest request,
    VehiclePricingEngine pricingEngine) =>
{
    var (quote, validationError) = pricingEngine.ComputeQuote(request);
    if (validationError is not null || quote is null)
    {
        return Results.Problem(
            title: "Invalid vehicle configuration",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_CONFIGURATION" });
    }

    return Results.Ok(quote);
})
.WithName("ComputeConfigurationQuote")
.WithTags("Configurator");

// 2b. Dual-Spec Side-by-Side Build Comparator (Spec A vs Spec B exact deltas)
app.MapPost("/api/v1/configurations/compare", (
    [FromBody] ConfigurationCompareRequest request,
    VehiclePricingEngine pricingEngine) =>
{
    var (comparison, validationError) = pricingEngine.CompareConfigurations(request);
    if (validationError is not null || comparison is null)
    {
        return Results.Problem(
            title: "Invalid vehicle configuration comparison",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_CONFIGURATION_COMPARE" });
    }

    return Results.Ok(comparison);
})
.WithName("CompareVehicleConfigurations")
.WithTags("Configurator");

// 3. Idempotent, Double-Booking-Safe Test-Drive Slot Reservation with Optimistic Concurrency
app.MapPost("/api/v1/test-drives/reserve", (
    HttpContext httpContext,
    [FromBody] ReserveTestDriveRequest request,
    IdempotentSlotLocker slotLocker) =>
{
    if (!httpContext.Request.Headers.TryGetValue("Idempotency-Key", out var keyValues) ||
        string.IsNullOrWhiteSpace(keyValues.ToString()))
    {
        return Results.Problem(
            title: "Missing Idempotency-Key header",
            detail: "A unique Idempotency-Key HTTP header (8-128 chars) is required to safely lock a showroom test-drive slot.",
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "MISSING_IDEMPOTENCY_KEY" });
    }

    var idempotencyKey = keyValues.ToString().Trim();
    var outcome = slotLocker.Reserve(idempotencyKey, request);

    httpContext.Response.Headers["X-Velox-Version-Token"] = outcome.CurrentVersionToken.ToString();

    return outcome.Status switch
    {
        SlotLockStatus.Created when outcome.Reservation is not null =>
            CreateReservationResult(httpContext, outcome.Reservation, StatusCodes.Status201Created, replayed: false),

        SlotLockStatus.IdempotentReplay when outcome.Reservation is not null =>
            CreateReservationResult(httpContext, outcome.Reservation, StatusCodes.Status200OK, replayed: true),

        SlotLockStatus.ConflictSlotLocked =>
            Results.Problem(
                title: "Showroom slot already locked",
                detail: outcome.ErrorMessage,
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?>
                {
                    ["errorCode"] = outcome.ErrorCode,
                    ["currentVersionToken"] = outcome.CurrentVersionToken
                }),

        SlotLockStatus.ConflictVersionMismatch =>
            Results.Problem(
                title: "Optimistic concurrency version conflict",
                detail: outcome.ErrorMessage,
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?>
                {
                    ["errorCode"] = outcome.ErrorCode,
                    ["currentVersionToken"] = outcome.CurrentVersionToken
                }),

        SlotLockStatus.IdempotencyPayloadMismatch =>
            Results.Problem(
                title: "Idempotency key payload mismatch",
                detail: outcome.ErrorMessage,
                statusCode: StatusCodes.Status422UnprocessableEntity,
                extensions: new Dictionary<string, object?>
                {
                    ["errorCode"] = outcome.ErrorCode,
                    ["currentVersionToken"] = outcome.CurrentVersionToken
                }),

        _ =>
            Results.Problem(
                title: "Invalid reservation request",
                detail: outcome.ErrorMessage,
                statusCode: StatusCodes.Status400BadRequest,
                extensions: new Dictionary<string, object?> { ["errorCode"] = outcome.ErrorCode ?? "VALIDATION_FAILED" })
    };
})
.WithName("ReserveTestDriveSlot")
.WithTags("Showroom");

// 4. Circuit Performance & Track Telemetry Simulator
app.MapPost("/api/v1/telemetry/track-sim", (
    [FromBody] TrackSimulationRequest request,
    TrackPhysicsEngine trackPhysicsEngine) =>
{
    var (result, validationError) = trackPhysicsEngine.Simulate(request);
    if (validationError is not null || result is null)
    {
        return Results.Problem(
            title: "Invalid track telemetry simulation request",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_TRACK_SIM_REQUEST" });
    }

    return Results.Ok(result);
})
.WithName("SimulateTrackTelemetry")
.WithTags("Telemetry");

// 5. Head-to-Head Ghost Telemetry Overlay Comparison (Velox Apex-R vs Porsche Taycan Turbo GT / Rimac Nevera)
app.MapPost("/api/v1/telemetry/ghost-compare", (
    [FromBody] GhostCompareRequest request,
    GhostTelemetryEngine ghostEngine) =>
{
    var (result, validationError) = ghostEngine.Compare(request);
    if (validationError is not null || result is null)
    {
        return Results.Problem(
            title: "Invalid ghost telemetry comparison request",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_GHOST_COMPARE_REQUEST" });
    }

    return Results.Ok(result);
})
.WithName("CompareGhostTelemetry")
.WithTags("Telemetry");

// 6. Corporate Fleet Tax-Shield & Ownership TCO Comparator (Cash vs 5-Yr Lease vs Corporate CIT 20% Depreciation)
app.MapPost("/api/v1/finance/tco-shield", (
    [FromBody] CorporateTaxShieldRequest request,
    CorporateTaxShieldEngine taxShieldEngine) =>
{
    var (result, validationError) = taxShieldEngine.Compute(request);
    if (validationError is not null || result is null)
    {
        return Results.Problem(
            title: "Invalid corporate tax-shield request",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_TCO_SHIELD_REQUEST" });
    }

    return Results.Ok(result);
})
.WithName("ComputeCorporateTaxShield")
.WithTags("Finance");

// 7. Real-World Aerodynamic Drag + Rolling Resistance + Thermal Range Solver
app.MapPost("/api/v1/telemetry/range-sim", (
    [FromBody] RangePhysicsRequest request,
    RangeAndDragPhysicsEngine rangeEngine) =>
{
    var (result, validationError) = rangeEngine.SimulateRealWorldRange(request);
    if (validationError is not null || result is null)
    {
        return Results.Problem(
            title: "Invalid range simulation request",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_RANGE_SIM_REQUEST" });
    }

    return Results.Ok(result);
})
.WithName("SimulateRealWorldRange")
.WithTags("Telemetry");

// 8. 0-100 km/h & 0-400m Drag Kinematics Solver
app.MapPost("/api/v1/telemetry/drag-kinematics", (
    [FromBody] DragKinematicsRequest request,
    RangeAndDragPhysicsEngine dragEngine) =>
{
    var (result, validationError) = dragEngine.SimulateDragKinematics(request);
    if (validationError is not null || result is null)
    {
        return Results.Problem(
            title: "Invalid drag kinematics request",
            detail: validationError,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?> { ["errorCode"] = "INVALID_DRAG_KINEMATICS_REQUEST" });
    }

    return Results.Ok(result);
})
.WithName("SimulateDragKinematics")
.WithTags("Telemetry");

app.Run();

static IResult CreateReservationResult(
    HttpContext httpContext,
    TestDriveReservationResponse reservation,
    int statusCode,
    bool replayed)
{
    httpContext.Response.Headers.ETag = $"W/\"{reservation.VersionToken}\"";
    httpContext.Response.Headers["X-Idempotency-Replayed"] = replayed ? "true" : "false";

    if (statusCode == StatusCodes.Status201Created)
    {
        return Results.Created($"/api/v1/test-drives/{reservation.ReservationId}", reservation);
    }

    return Results.Ok(reservation);
}

public partial class Program;
