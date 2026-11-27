using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Models;
using Xunit;

namespace PrintingShopServices.Tests;

public sealed class QueueServiceTests
{
    [Fact]
    public async Task EnqueueAsyncBuildsReciprocalFifoLinks()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync();
        var first = await app.AddOrderAsync(user, service, printer, "PS-1001");
        var second = await app.AddOrderAsync(user, service, printer, "PS-1002");
        var third = await app.AddOrderAsync(user, service, printer, "PS-1003");

        await app.Queue.EnqueueAsync(first);
        await app.Queue.EnqueueAsync(second);
        await app.Queue.EnqueueAsync(third);

        var jobs = await app.Db.Jobs.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        Assert.Equal(3, jobs.Count);
        Assert.Equal(jobs[0].Id, jobs[1].PreviousJobId);
        Assert.Equal(jobs[1].Id, jobs[0].NextJobId);
        Assert.Equal(jobs[1].Id, jobs[2].PreviousJobId);
        Assert.Equal(jobs[2].Id, jobs[1].NextJobId);
        Assert.Null(jobs[0].PreviousJobId);
        Assert.Null(jobs[2].NextJobId);
        Assert.Equal(jobs[0].Id, printer.QueueHeadJobId);
        Assert.Equal(jobs[2].Id, printer.QueueTailJobId);
        AssertQueueLinksAreReciprocal(app.Db, jobs);
    }

    [Fact]
    public async Task StartNextAsyncDetachesHeadAndPromotesSecondJob()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync();
        var first = await app.AddOrderAsync(user, service, printer, "PS-2001");
        var second = await app.AddOrderAsync(user, service, printer, "PS-2002");
        await app.Queue.EnqueueAsync(first);
        await app.Queue.EnqueueAsync(second);

        var result = await app.Queue.StartNextAsync(printer.Id);

        Assert.True(result.Succeeded);
        var jobs = await app.Db.Jobs.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        Assert.Equal(JobStatus.Printing, jobs[0].Status);
        Assert.Null(jobs[0].PreviousJobId);
        Assert.Null(jobs[0].NextJobId);
        Assert.Equal(JobStatus.Queued, jobs[1].Status);
        Assert.Null(jobs[1].PreviousJobId);
        Assert.Equal(jobs[1].Id, printer.QueueHeadJobId);
        Assert.Equal(jobs[1].Id, printer.QueueTailJobId);
        Assert.Equal(jobs[0].Id, printer.ActiveJobId);
        Assert.Equal(OrderStatus.Printing, first.Status);
    }

    [Fact]
    public async Task MoveEarlierAsyncKeepsOneValidChain()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync();
        var first = await app.AddOrderAsync(user, service, printer, "PS-3001");
        var second = await app.AddOrderAsync(user, service, printer, "PS-3002");
        var third = await app.AddOrderAsync(user, service, printer, "PS-3003");
        await app.Queue.EnqueueAsync(first);
        await app.Queue.EnqueueAsync(second);
        await app.Queue.EnqueueAsync(third);

        var result = await app.Queue.MoveEarlierAsync(third.Id);

        Assert.True(result.Succeeded);
        var jobs = await app.Db.Jobs.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        Assert.Equal(jobs[0].Id, jobs[2].PreviousJobId);
        Assert.Equal(jobs[2].Id, jobs[0].NextJobId);
        Assert.Equal(jobs[2].Id, jobs[1].PreviousJobId);
        Assert.Equal(jobs[1].Id, jobs[2].NextJobId);
        Assert.Equal(jobs[0].Id, printer.QueueHeadJobId);
        Assert.Equal(jobs[1].Id, printer.QueueTailJobId);
        AssertQueueLinksAreReciprocal(app.Db, jobs);
    }

    [Fact]
    public async Task ReassignAsyncAllowsOnlySameUsageTypePrinter()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, firstPrinter) = await app.AddCatalogAsync();
        var (_, _, secondPrinter) = await app.AddCatalogAsync(
            usageName: "Tarpaulin",
            serviceName: "Second Banner",
            printerName: "Second Banner Printer");
        var (_, _, mugPrinter) = await app.AddCatalogAsync(
            usageName: "Mugs",
            serviceName: "Mug",
            printerName: "Mug Printer");
        var order = await app.AddOrderAsync(user, service, firstPrinter, "PS-4001");
        await app.Queue.EnqueueAsync(order);

        var invalidResult = await app.Queue.ReassignAsync(order.Id, mugPrinter.Id);
        Assert.False(invalidResult.Succeeded);
        Assert.Contains("Same Usage Type", invalidResult.Error);

        var validResult = await app.Queue.ReassignAsync(order.Id, secondPrinter.Id);
        Assert.True(validResult.Succeeded);
        Assert.Equal(secondPrinter.Id, order.PrinterId);
        var reassignedJob = await app.Db.Jobs.AsNoTracking().SingleAsync(x => x.OrderId == order.Id);
        Assert.Equal(reassignedJob.Id, secondPrinter.QueueHeadJobId);
        Assert.Null(firstPrinter.QueueHeadJobId);
        Assert.Null(firstPrinter.QueueTailJobId);
    }

    [Fact]
    public async Task CancelAsyncRemovesJobFromQueueAndClearsLinks()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync();
        var first = await app.AddOrderAsync(user, service, printer, "PS-5001");
        var second = await app.AddOrderAsync(user, service, printer, "PS-5002");
        await app.Queue.EnqueueAsync(first);
        await app.Queue.EnqueueAsync(second);

        var result = await app.Queue.CancelAsync(first.Id);

        Assert.True(result.Succeeded);
        var jobs = await app.Db.Jobs.AsNoTracking().OrderBy(x => x.Id).ToListAsync();
        Assert.Equal(JobStatus.Cancelled, jobs[0].Status);
        Assert.Null(jobs[0].PreviousJobId);
        Assert.Null(jobs[0].NextJobId);
        Assert.Null(jobs[1].PreviousJobId);
        Assert.Equal(jobs[1].Id, printer.QueueHeadJobId);
        Assert.Equal(jobs[1].Id, printer.QueueTailJobId);
        Assert.Equal(OrderStatus.Cancelled, first.Status);
    }

    private static void AssertQueueLinksAreReciprocal(AppDbContext db, IReadOnlyList<PrintJob> jobs)
    {
        foreach (var job in jobs.Where(x => x.Status == JobStatus.Queued))
        {
            if (job.PreviousJobId is int previousId)
            {
                Assert.Equal(job.Id, db.Jobs.AsNoTracking().Single(x => x.Id == previousId).NextJobId);
            }

            if (job.NextJobId is int nextId)
            {
                Assert.Equal(job.Id, db.Jobs.AsNoTracking().Single(x => x.Id == nextId).PreviousJobId);
            }
        }
    }
}
