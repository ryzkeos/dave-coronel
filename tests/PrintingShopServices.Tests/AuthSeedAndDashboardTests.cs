using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Services;
using PrintingShopServices.Models;
using Xunit;

namespace PrintingShopServices.Tests;

public sealed class AuthSeedAndDashboardTests
{
    [Fact]
    public async Task RegisterAsyncCreatesCustomerAndRejectsDuplicateEmail()
    {
        await using var app = await TestApp.CreateAsync();
        var auth = new AuthService(app.Db, app.Passwords);

        var first = await auth.RegisterAsync("Jamie Customer", "jamie@example.com", "Password1");
        Assert.True(first.Succeeded);
        Assert.Equal(UserRole.Customer, first.Value!.Role);

        var duplicate = await auth.RegisterAsync("Jamie Again", "jamie@example.com", "Password1");
        Assert.False(duplicate.Succeeded);
        Assert.Contains("Already Exists", duplicate.Error);
        Assert.Single(app.Db.Users);
    }

    [Fact]
    public async Task ChangePasswordAsyncRequiresCurrentPassword()
    {
        await using var app = await TestApp.CreateAsync();
        var auth = new AuthService(app.Db, app.Passwords);
        var registration = await auth.RegisterAsync("Jamie Customer", "jamie@example.com", "Password1");

        var invalid = await auth.ChangePasswordAsync(registration.Value!.Id, "WrongPassword1", "NewPassword1");
        Assert.False(invalid.Succeeded);

        var valid = await auth.ChangePasswordAsync(registration.Value.Id, "Password1", "NewPassword1");
        Assert.True(valid.Succeeded);
        var login = await auth.LoginAsync("jamie@example.com", "NewPassword1");
        Assert.True(login.Succeeded);
    }

    [Fact]
    public async Task SeedAdminAsyncCreatesDefaultAdminOnce()
    {
        await using var app = await TestApp.CreateAsync();

        var first = await app.Seed.SeedAdminAsync();
        var second = await app.Seed.SeedAdminAsync();

        Assert.True(first);
        Assert.False(second);
        var admin = await app.Db.Users.AsNoTracking().SingleAsync();
        Assert.Equal("admin@local.com", admin.Email);
        Assert.Equal("John Ruenz", admin.FullName);
        Assert.Equal(UserRole.Admin, admin.Role);
        var login = await new AuthService(app.Db, app.Passwords).LoginAsync("admin@local.com", "admin777");
        Assert.True(login.Succeeded);
    }

    [Fact]
    public async Task SeedMockupAsyncIsIdempotentAndBuildsValidQueues()
    {
        await using var app = await TestApp.CreateAsync();

        await app.Seed.SeedMockupAsync();
        var firstCounts = await GetCountsAsync(app.Db);
        await app.Seed.SeedMockupAsync();
        var secondCounts = await GetCountsAsync(app.Db);

        Assert.Equal(firstCounts.Users, secondCounts.Users);
        Assert.Equal(firstCounts.Orders, secondCounts.Orders);
        Assert.Equal(firstCounts.Jobs, secondCounts.Jobs);
        Assert.Equal(firstCounts.Payments, secondCounts.Payments);
        Assert.Equal(5, firstCounts.Users);
        Assert.Equal(14, firstCounts.Orders);
        Assert.Equal(14, firstCounts.Jobs);
        Assert.Equal(5, firstCounts.Payments);
        Assert.Equal(1, await app.Db.Orders.CountAsync(x => x.ClaimedAt != null));

        var queuedJobs = await app.Db.Jobs.AsNoTracking().Where(x => x.Status == JobStatus.Queued).ToListAsync();
        foreach (var job in queuedJobs)
        {
            if (job.PreviousJobId is int previousId)
            {
                Assert.Equal(job.Id, (await app.Db.Jobs.AsNoTracking().SingleAsync(x => x.Id == previousId)).NextJobId);
            }

            if (job.NextJobId is int nextId)
            {
                Assert.Equal(job.Id, (await app.Db.Jobs.AsNoTracking().SingleAsync(x => x.Id == nextId)).PreviousJobId);
            }
        }
    }

    [Fact]
    public async Task DashboardUsesPaymentLedgerAndQueueState()
    {
        await using var app = await TestApp.CreateAsync();
        await app.Seed.SeedMockupAsync();

        var summary = await app.Dashboard.GetAdminSummaryAsync();

        Assert.Equal(99_900, summary.IncomeCents);
        Assert.Equal(6, summary.QueuedJobs);
        Assert.Equal(1, summary.PrintingJobs);
        Assert.Equal(2, summary.ReadyOrders);
        Assert.Equal(3, summary.Customers);
        Assert.True(summary.OutstandingOrders > 0);
        Assert.True(summary.PrinterUsage.Count >= 5);
    }

    private static async Task<(int Users, int Orders, int Jobs, int Payments)> GetCountsAsync(AppDbContext db)
    {
        return (
            await db.Users.CountAsync(),
            await db.Orders.CountAsync(),
            await db.Jobs.CountAsync(),
            await db.Payments.CountAsync());
    }
}
