using System.Text;
using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Models;
using PrintingShopServices.Services;
using Xunit;

namespace PrintingShopServices.Tests;

public sealed class OrderAndPricingTests
{
    [Fact]
    public async Task SubmitAsyncCapturesFileMetadataAndSnapshotsPrice()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 12_500);
        var fileBytes = Encoding.UTF8.GetBytes("%PDF-1.4\n% test artwork\n");
        await using var stream = new MemoryStream(fileBytes);

        var result = await app.Orders.SubmitAsync(
            user.Id,
            service.Id,
            3,
            new UploadedFile("final-artwork.pdf", fileBytes.Length, "application/pdf", stream),
            "Use matte paper");

        Assert.True(result.Succeeded);
        var order = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == result.Value!.Id);
        Assert.Equal("final-artwork.pdf", order.FileName);
        Assert.Equal(fileBytes.Length, order.FileSizeBytes);
        Assert.Equal("application/pdf", order.ContentType);
        Assert.Equal(user.Id, order.UserId);
        Assert.Equal(3, order.Copies);
        Assert.Equal(12_500, order.UnitPriceCents);
        Assert.Equal(37_500, order.TotalPriceCents);
        Assert.Equal(printer.Id, order.PrinterId);
        Assert.Equal(OrderStatus.Queued, order.Status);

        service.BasePriceCents = 20_000;
        await app.Db.SaveChangesAsync();
        var unchangedOrder = await app.Db.Orders.AsNoTracking().SingleAsync(x => x.Id == order.Id);
        Assert.Equal(12_500, unchangedOrder.UnitPriceCents);
        Assert.Equal(37_500, unchangedOrder.TotalPriceCents);
    }

    [Fact]
    public async Task SubmitAsyncRejectsUnsupportedFileType()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, _) = await app.AddCatalogAsync();
        await using var stream = new MemoryStream("not executable"u8.ToArray());

        var result = await app.Orders.SubmitAsync(
            user.Id,
            service.Id,
            1,
            new UploadedFile("payload.exe", 13, "application/octet-stream", stream),
            null);

        Assert.False(result.Succeeded);
        Assert.Contains("Not Supported", result.Error);
        Assert.Empty(app.Db.Orders);
    }

    [Fact]
    public async Task RecordPaymentAsyncTracksPartialAndFullPayment()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var (_, service, printer) = await app.AddCatalogAsync(priceCents: 10_000);
        var order = await app.AddOrderAsync(user, service, printer, "PS-6001", copies: 2);

        var partial = await app.Orders.RecordPaymentAsync(order.Id, 10_000, PaymentMethod.Cash, "CASH-1");
        Assert.True(partial.Succeeded);
        Assert.Equal(PaymentStatus.PartiallyPaid, order.PaymentStatus);

        var remaining = await app.Orders.RecordPaymentAsync(order.Id, 10_000, PaymentMethod.Card, "CARD-1");
        Assert.True(remaining.Succeeded);
        Assert.Equal(PaymentStatus.Paid, order.PaymentStatus);
        Assert.Equal(20_000, OrderService.GetPaidAmount(order));
    }
}
