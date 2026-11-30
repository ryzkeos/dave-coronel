using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Models;
using PrintingShopServices.Services;
using Xunit;

namespace PrintingShopServices.Tests;

public sealed class OrderClaimTests
{
    [Fact]
    public async Task CustomerCanClaimReadyPaidOrder()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var customer = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM");
        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001");

        Assert.Equal(OrderStatus.Ready, readyOrder.Status);
        Assert.Equal(PaymentStatus.Paid, readyOrder.PaymentStatus);

        var result = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, customer.Id);
        Assert.True(result.Succeeded);

        var claimed = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Job)
            .SingleAsync(x => x.Id == readyOrder.Id);
        Assert.NotNull(claimed.ClaimedAt);
        Assert.Equal(OrderStatus.Completed, claimed.Status);
        Assert.Equal(JobStatus.Completed, claimed.Job!.Status);

        var activities = await app.Db.Activities
            .AsNoTracking()
            .Where(x => x.OrderId == readyOrder.Id && x.Action == "Printed File Claimed")
            .ToListAsync();
        Assert.Single(activities);
    }

    [Fact]
    public async Task CustomerCanClaimCompletedPaidOrder()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var customer = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM");
        var completedOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-1001");

        Assert.Equal(OrderStatus.Completed, completedOrder.Status);
        Assert.Equal(PaymentStatus.Paid, completedOrder.PaymentStatus);

        var result = await app.Queue.ClaimPrintedFileAsync(completedOrder.Id, customer.Id);
        Assert.True(result.Succeeded);

        var claimed = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == completedOrder.Id);
        Assert.NotNull(claimed.ClaimedAt);
        Assert.Equal(OrderStatus.Completed, claimed.Status);
    }

    [Fact]
    public async Task PendingPaymentRejectsClaim()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var maria = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "MARIA.SANTOS@LOCAL.COM");
        var pendingOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-1004");

        Assert.Equal(OrderStatus.Completed, pendingOrder.Status);
        Assert.Equal(PaymentStatus.Pending, pendingOrder.PaymentStatus);

        var result = await app.Queue.ClaimPrintedFileAsync(pendingOrder.Id, maria.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Paid", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == pendingOrder.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task PartiallyPaidRejectsClaim()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 20_000);
        var order = await app.AddOrderAndEnqueueAsync(user, service, printer, "PS-CLAIM-1", copies: 2);
        var startResult = await app.Queue.StartNextAsync(printer.Id, user.Id);
        Assert.True(startResult.Succeeded);
        var readyResult = await app.Queue.MarkReadyAsync(order.Id, user.Id);
        Assert.True(readyResult.Succeeded);

        var updatedOrder = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Equal(OrderStatus.Ready, updatedOrder.Status);

        var jobDirect = await app.Db.Jobs
            .Include(x => x.Order)
            .ThenInclude(x => x.Payments)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == order.Id);
        Assert.NotNull(jobDirect);
        Assert.Equal(JobStatus.Ready, jobDirect.Status);

        var claimBeforePayment = await app.Queue.ClaimPrintedFileAsync(order.Id, user.Id);
        Assert.False(claimBeforePayment.Succeeded);
        Assert.Contains("Paid", claimBeforePayment.Error);

        await app.Orders.RecordPaymentAsync(order.Id, 10_000, PaymentMethod.Cash, "PARTIAL-1");
        Assert.Equal(PaymentStatus.PartiallyPaid, order.PaymentStatus);

        var result = await app.Queue.ClaimPrintedFileAsync(order.Id, user.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Paid", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task QueuedOrderRejectsClaim()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 10_000);
        var order = await app.AddOrderAndEnqueueAsync(user, service, printer, "PS-CLAIM-2");

        var result = await app.Queue.ClaimPrintedFileAsync(order.Id, user.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Ready", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task PrintingOrderRejectsClaim()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 10_000);
        var order = await app.AddOrderAndEnqueueAsync(user, service, printer, "PS-CLAIM-3");
        await app.Queue.StartNextAsync(printer.Id);

        var result = await app.Queue.ClaimPrintedFileAsync(order.Id, user.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Ready", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task CancelledOrderRejectsClaim()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 10_000);
        var order = await app.AddOrderAndEnqueueAsync(user, service, printer, "PS-CLAIM-4");
        await app.Queue.CancelAsync(order.Id);

        var result = await app.Queue.ClaimPrintedFileAsync(order.Id, user.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Ready", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task AnotherCustomerCannotClaimOrder()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var customer = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM");
        var other = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "MARIA.SANTOS@LOCAL.COM");
        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001" && x.UserId == customer.Id);

        var result = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, other.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Could Not Be Found", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == readyOrder.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task StaffCanClaimAnyOrder()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var staff = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "SAM.STAFF@LOCAL.COM");
        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001");

        var result = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, staff.Id);
        Assert.True(result.Succeeded);

        var claimed = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == readyOrder.Id);
        Assert.NotNull(claimed.ClaimedAt);
    }

    [Fact]
    public async Task AdminCanClaimAnyOrder()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var admin = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "ADMIN@LOCAL.COM");
        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001");

        var result = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, admin.Id);
        Assert.True(result.Succeeded);

        var claimed = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == readyOrder.Id);
        Assert.NotNull(claimed.ClaimedAt);
    }

    [Fact]
    public async Task InactiveActorIsRejected()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var inactive = await app.Db.Users.SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM");
        inactive.IsActive = false;
        await app.Db.SaveChangesAsync();

        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001");

        var result = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, inactive.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Could Not Be Found", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == readyOrder.Id);
        Assert.Null(unchanged.ClaimedAt);
    }

    [Fact]
    public async Task SecondClaimIsIdempotent()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var customer = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM");
        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001");

        var first = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, customer.Id);
        var second = await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, customer.Id);

        Assert.True(first.Succeeded);
        Assert.True(second.Succeeded);

        var claimed = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == readyOrder.Id);
        var firstClaimedAt = claimed.ClaimedAt;
        Assert.NotNull(firstClaimedAt);

        var activities = await app.Db.Activities
            .AsNoTracking()
            .Where(x => x.OrderId == readyOrder.Id && x.Action == "Printed File Claimed")
            .ToListAsync();
        Assert.Single(activities);
    }

    [Fact]
    public async Task ClaimDoesNotMutateOrderStatusOrPayments()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var customer = await app.Db.Users.AsNoTracking().SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM");
        var readyOrder = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.OrderNumber == "PS-DEMO-2001");

        var originalStatus = readyOrder.Status;
        var originalPaymentStatus = readyOrder.PaymentStatus;
        var originalPaymentCount = readyOrder.Payments.Count;

        await app.Queue.ClaimPrintedFileAsync(readyOrder.Id, customer.Id);

        var claimed = await app.Db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Include(x => x.Job)
            .SingleAsync(x => x.Id == readyOrder.Id);

        Assert.Equal(OrderStatus.Completed, claimed.Status);
        Assert.Equal(originalPaymentStatus, claimed.PaymentStatus);
        Assert.Equal(originalPaymentCount, claimed.Payments.Count);
        Assert.Equal(JobStatus.Completed, claimed.Job!.Status);
    }

    [Fact]
    public async Task LedgerInconsistencyRejectsClaim()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 10_000);
        var order = await app.AddOrderAndEnqueueAsync(user, service, printer, "PS-CLAIM-5");
        await app.Queue.StartNextAsync(printer.Id, user.Id);
        await app.Queue.MarkReadyAsync(order.Id, user.Id);
        await app.Orders.RecordPaymentAsync(order.Id, 10_000, PaymentMethod.Cash, "FULL-1");
        Assert.Equal(PaymentStatus.Paid, order.PaymentStatus);

        var refund = new Payment
        {
            OrderId = order.Id,
            Type = PaymentType.Refund,
            Status = PaymentStatus.Paid,
            Method = PaymentMethod.Cash,
            AmountCents = 10_000,
            Reference = "REFUND-1",
            CreatedAt = DateTimeOffset.UtcNow,
            PaidAt = DateTimeOffset.UtcNow
        };
        app.Db.Payments.Add(refund);
        await app.Db.SaveChangesAsync();

        var result = await app.Queue.ClaimPrintedFileAsync(order.Id, user.Id);
        Assert.False(result.Succeeded);
        Assert.Contains("Paid", result.Error);

        var unchanged = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Null(unchanged.ClaimedAt);
    }
}