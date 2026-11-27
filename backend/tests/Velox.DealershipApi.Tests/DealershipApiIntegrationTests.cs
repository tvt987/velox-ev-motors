using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Velox.Domain.Models;
using Xunit;

namespace Velox.DealershipApi.Tests;

public sealed class DealershipApiIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);
    private readonly WebApplicationFactory<Program> _factory;

    public DealershipApiIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task HealthEndpoint_ReturnsHealthyWithStrictSecurityHeaders()
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("strict-origin-when-cross-origin", response.Headers.GetValues("Referrer-Policy").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());

        using var payload = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.Equal("healthy", payload.RootElement.GetProperty("status").GetString());
        Assert.Equal("4.0.0", payload.RootElement.GetProperty("version").GetString());
    }

    [Fact]
    public async Task ConfigurationQuote_ComputesExactServerVerifiedPricingTcoAndLoanPmt()
    {
        using var client = _factory.CreateClient();
        var request = new ConfigurationQuoteRequest(
            ModelId: "gt9",
            PaintId: "cobalt",
            RimSize: 20,
            CaliperId: "gold",
            InteriorId: "nappa",
            AutonomousFsd: true,
            Tco: new TcoOptionsRequest(
                AnnualKm: 20_000,
                ElectricityVndPerKwh: 3_200,
                PetrolVndPerLiter: 23_500,
                EvEnergyKwhPer100Km: 18.2,
                ApplyVnEvTaxExemption: true,
                RegistrationTaxRatePct: 10.0),
            Loan: new AutoLoanOptionsRequest(
                TradeInCreditVnd: 500_000_000,
                DownPaymentPct: 20.0,
                TermMonths: 60,
                AnnualInterestRatePct: 8.4));

        var response = await client.PostAsJsonAsync("/api/v1/configurations/quote", request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var quote = await response.Content.ReadFromJsonAsync<ConfigurationQuoteResponse>(JsonOpts);
        Assert.NotNull(quote);

        // Base 2.49B + Cobalt 35M + 20" 42M + Gold Caliper 18M + Nappa 65M + FSD 145M = 2,795,000,000 VND
        Assert.Equal(2_490_000_000L, quote.BasePriceVnd);
        Assert.Equal(305_000_000L, quote.OptionsPriceVnd);
        Assert.Equal(2_795_000_000L, quote.TotalPriceVnd);
        Assert.StartsWith("VLX-GT9-", quote.BuildCode);
        Assert.Equal(0.199, quote.EffectiveCd);
        Assert.Equal(696, quote.WltpRangeKm);
        Assert.Equal(0L, quote.Tco.EvUpfrontRegFeeVnd);
        Assert.Equal(265_000_000L, quote.Tco.RegistrationFeeSavedVnd);
        Assert.True(quote.Tco.NetSavings5YrVnd > 400_000_000L);

        // Loan check after 500M trade-in -> net 2.295B, 20% down = 459M, principal = 1.836B
        Assert.Equal(2_295_000_000L, quote.Loan.NetVehiclePriceVnd);
        Assert.Equal(459_000_000L, quote.Loan.DownPaymentVnd);
        Assert.Equal(1_836_000_000L, quote.Loan.PrincipalVnd);
        Assert.InRange(quote.Loan.MonthlyPaymentVnd, 37_000_000L, 38_000_000L);
    }

    [Fact]
    public async Task ConfigurationQuote_RejectsInvalidModelWithBadRequestProblemDetails()
    {
        using var client = _factory.CreateClient();
        var request = new ConfigurationQuoteRequest(
            ModelId: "invalid-model",
            PaintId: "cobalt",
            RimSize: 20,
            CaliperId: "gold",
            InteriorId: "nappa",
            AutonomousFsd: false);

        var response = await client.PostAsJsonAsync("/api/v1/configurations/quote", request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ReserveTestDrive_RequiresIdempotencyKeyHeader()
    {
        using var client = _factory.CreateClient();
        var request = BuildReserveRequest("hcmc", "2026-12-10", "09:00", "Nguyen Minh");

        var response = await client.PostAsJsonAsync("/api/v1/test-drives/reserve", request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("MISSING_IDEMPOTENCY_KEY", body);
    }

    [Fact]
    public async Task ReserveTestDrive_CreatesSlotAndReplaysIdenticalIdempotentRetryWith200Ok()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var key = $"idem-replay-{Guid.NewGuid():N}";
        var request = BuildReserveRequest("hcmc", "2026-12-11", "10:30", "Tran Gia Huy");

        // 1st attempt -> 201 Created
        using var firstMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(request)
        };
        firstMsg.Headers.Add("Idempotency-Key", key);
        var firstResp = await client.SendAsync(firstMsg);

        Assert.Equal(HttpStatusCode.Created, firstResp.StatusCode);
        Assert.Equal("false", firstResp.Headers.GetValues("X-Idempotency-Replayed").Single());
        var firstReservation = await firstResp.Content.ReadFromJsonAsync<TestDriveReservationResponse>(JsonOpts);
        Assert.NotNull(firstReservation);
        Assert.False(firstReservation.IdempotentReplay);
        Assert.Equal(2L, firstReservation.VersionToken);

        // 2nd attempt (network retry with exact same Idempotency-Key & payload) -> cached 200 OK
        using var retryMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(request)
        };
        retryMsg.Headers.Add("Idempotency-Key", key);
        var retryResp = await client.SendAsync(retryMsg);

        Assert.Equal(HttpStatusCode.OK, retryResp.StatusCode);
        Assert.Equal("true", retryResp.Headers.GetValues("X-Idempotency-Replayed").Single());
        var replayed = await retryResp.Content.ReadFromJsonAsync<TestDriveReservationResponse>(JsonOpts);
        Assert.NotNull(replayed);
        Assert.True(replayed.IdempotentReplay);
        Assert.Equal(firstReservation.ReservationId, replayed.ReservationId);
        Assert.Equal(firstReservation.VersionToken, replayed.VersionToken);
    }

    [Fact]
    public async Task ReserveTestDrive_Returns422WhenIdempotencyKeyReusedWithDifferentPayload()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var key = $"idem-mismatch-{Guid.NewGuid():N}";

        using var firstMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(BuildReserveRequest("hanoi", "2026-12-12", "13:30", "Le Quoc Bao"))
        };
        firstMsg.Headers.Add("Idempotency-Key", key);
        var firstResp = await client.SendAsync(firstMsg);
        Assert.Equal(HttpStatusCode.Created, firstResp.StatusCode);

        using var alteredMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(BuildReserveRequest("hanoi", "2026-12-12", "15:00", "Le Quoc Bao"))
        };
        alteredMsg.Headers.Add("Idempotency-Key", key);
        var alteredResp = await client.SendAsync(alteredMsg);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, alteredResp.StatusCode);
        var body = await alteredResp.Content.ReadAsStringAsync();
        Assert.Contains("IDEMPOTENCY_KEY_PAYLOAD_MISMATCH", body);
    }

    [Fact]
    public async Task ReserveTestDrive_RejectsDoubleBookingOfLockedSlotWith409Conflict()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        using var customerA = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(BuildReserveRequest("danang", "2026-12-14", "15:00", "Customer A"))
        };
        customerA.Headers.Add("Idempotency-Key", $"cust-a-{Guid.NewGuid():N}");
        var respA = await client.SendAsync(customerA);
        Assert.Equal(HttpStatusCode.Created, respA.StatusCode);

        using var customerB = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(BuildReserveRequest("danang", "2026-12-14", "15:00", "Customer B"))
        };
        customerB.Headers.Add("Idempotency-Key", $"cust-b-{Guid.NewGuid():N}");
        var respB = await client.SendAsync(customerB);

        Assert.Equal(HttpStatusCode.Conflict, respB.StatusCode);
        var body = await respB.Content.ReadAsStringAsync();
        Assert.Contains("SLOT_ALREADY_LOCKED", body);
    }

    [Fact]
    public async Task ReserveTestDrive_EnforcesOptimisticConcurrencyExpectedVersionToken()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        var staleRequest = BuildReserveRequest("hcmc", "2026-12-15", "16:30", "Stale Client", expectedVersion: 99);

        using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
        {
            Content = JsonContent.Create(staleRequest)
        };
        msg.Headers.Add("Idempotency-Key", $"stale-ver-{Guid.NewGuid():N}");
        var response = await client.SendAsync(msg);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("CONCURRENCY_VERSION_MISMATCH", body);
    }

    [Fact]
    public async Task ReserveTestDrive_Under12WayParallelConcurrencyRace_AllowsExactlyOne201AndEleven409s()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        const int contenders = 12;
        var tasks = Enumerable.Range(0, contenders).Select(async i =>
        {
            using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/test-drives/reserve")
            {
                Content = JsonContent.Create(
                    BuildReserveRequest("hcmc", "2026-12-20", "18:00", $"Driver {i}", expectedVersion: 1))
            };
            msg.Headers.Add("Idempotency-Key", $"race-{i:D2}-{Guid.NewGuid():N}");
            var resp = await client.SendAsync(msg);
            return resp.StatusCode;
        });

        var statuses = await Task.WhenAll(tasks);

        Assert.Equal(1, statuses.Count(s => s == HttpStatusCode.Created));
        Assert.Equal(contenders - 1, statuses.Count(s => s == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task TrackSimEndpoint_SimulatesAllThreeCircuitsWithAccuratePhysicsHierarchy()
    {
        using var client = _factory.CreateClient();

        var wetResp = await client.PostAsJsonAsync("/api/v1/telemetry/track-sim", new TrackSimulationRequest(
            CircuitId: "saigon-wet", ModelId: "gt9", RimSize: 21, DriveMode: "track", AttackLaps: 1));
        var dryResp = await client.PostAsJsonAsync("/api/v1/telemetry/track-sim", new TrackSimulationRequest(
            CircuitId: "dainam-dry", ModelId: "gt9", RimSize: 21, DriveMode: "track", AttackLaps: 1));
        var ringResp = await client.PostAsJsonAsync("/api/v1/telemetry/track-sim", new TrackSimulationRequest(
            CircuitId: "nurburgring", ModelId: "gt9", RimSize: 21, DriveMode: "track", AttackLaps: 1));

        Assert.Equal(HttpStatusCode.OK, wetResp.StatusCode);
        Assert.Equal(HttpStatusCode.OK, dryResp.StatusCode);
        Assert.Equal(HttpStatusCode.OK, ringResp.StatusCode);

        var wet = await wetResp.Content.ReadFromJsonAsync<TrackSimulationResponse>(JsonOpts);
        var dry = await dryResp.Content.ReadFromJsonAsync<TrackSimulationResponse>(JsonOpts);
        var ring = await ringResp.Content.ReadFromJsonAsync<TrackSimulationResponse>(JsonOpts);

        Assert.NotNull(wet);
        Assert.NotNull(dry);
        Assert.NotNull(ring);

        Assert.Equal(37, ring.Samples.Count);
        Assert.True(dry.PeakLateralG > wet.PeakLateralG);
        Assert.True(ring.PeakLateralG > wet.PeakLateralG);
        Assert.True(ring.RegenRecoveredKwh > wet.RegenRecoveredKwh * 3);
        Assert.InRange(ring.LapTimeSec, 390, 510);
    }

    [Fact]
    public async Task TrackSimEndpoint_ModelsMultiLapThermalDeratingAndRejectsUnknownCircuit()
    {
        using var client = _factory.CreateClient();

        var lap1Resp = await client.PostAsJsonAsync("/api/v1/telemetry/track-sim", new TrackSimulationRequest(
            CircuitId: "dainam-dry", ModelId: "gt9", RimSize: 20, DriveMode: "track", AttackLaps: 1));
        var lap5Resp = await client.PostAsJsonAsync("/api/v1/telemetry/track-sim", new TrackSimulationRequest(
            CircuitId: "dainam-dry", ModelId: "gt9", RimSize: 20, DriveMode: "track", AttackLaps: 5));
        var badResp = await client.PostAsJsonAsync("/api/v1/telemetry/track-sim", new TrackSimulationRequest(
            CircuitId: "monaco-unknown", ModelId: "gt9"));

        var lap1 = await lap1Resp.Content.ReadFromJsonAsync<TrackSimulationResponse>(JsonOpts);
        var lap5 = await lap5Resp.Content.ReadFromJsonAsync<TrackSimulationResponse>(JsonOpts);

        Assert.NotNull(lap1);
        Assert.NotNull(lap5);
        Assert.True(lap5.BatteryPeakTempC > lap1.BatteryPeakTempC);
        Assert.True(lap5.ThermalDeratingPct > lap1.ThermalDeratingPct);
        Assert.True(lap5.LapTimeSec > lap1.LapTimeSec);
        Assert.Equal(HttpStatusCode.BadRequest, badResp.StatusCode);
    }

    private static ReserveTestDriveRequest BuildReserveRequest(
        string showroomId,
        string date,
        string timeSlot,
        string customerName,
        long? expectedVersion = null) =>
        new(
            ShowroomId: showroomId,
            Date: date,
            TimeSlot: timeSlot,
            CustomerName: customerName,
            CustomerEmail: "driver@velox-ev.vn",
            CustomerPhone: "+84931467024",
            ModelId: "gt9",
            BuildCode: "VLX-GT9-884A",
            DepositRequested: true,
            ExpectedVersion: expectedVersion);
}
