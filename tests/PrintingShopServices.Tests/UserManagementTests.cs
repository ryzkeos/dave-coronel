using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Models;
using PrintingShopServices.Services;
using Xunit;

namespace PrintingShopServices.Tests;

public sealed class UserManagementTests
{
    [Fact]
    public async Task UpdateUserAsyncChangesNameAndEmail()
    {
        await using var app = await TestApp.CreateAsync();
        var catalog = new CatalogService(app.Db);
        var admin = await app.AddUserAsync(name: "Admin User", email: "admin@example.com", role: UserRole.Admin);
        var customer = await app.AddUserAsync(name: "Original Name", email: "original@example.com");

        var result = await catalog.UpdateUserAsync(
            customer.Id,
            "Updated Name",
            "updated@example.com",
            UserRole.Customer,
            true,
            admin.Id);

        Assert.True(result.Succeeded);
        var updated = await app.Db.Users.AsNoTracking().SingleAsync(x => x.Id == customer.Id);
        Assert.Equal("Updated Name", updated.FullName);
        Assert.Equal("updated@example.com", updated.Email);
        Assert.Equal("UPDATED@EXAMPLE.COM", updated.NormalizedEmail);
    }

    [Fact]
    public async Task UpdateUserAsyncRejectsDuplicateEmail()
    {
        await using var app = await TestApp.CreateAsync();
        var catalog = new CatalogService(app.Db);
        var admin = await app.AddUserAsync(name: "Admin User", email: "admin@example.com", role: UserRole.Admin);
        await app.AddUserAsync(name: "First User", email: "first@example.com");
        var second = await app.AddUserAsync(name: "Second User", email: "second@example.com");

        var result = await catalog.UpdateUserAsync(
            second.Id,
            "Second User",
            "first@example.com",
            UserRole.Customer,
            true,
            admin.Id);

        Assert.False(result.Succeeded);
        Assert.Contains("Already Exists", result.Error);
    }
}
