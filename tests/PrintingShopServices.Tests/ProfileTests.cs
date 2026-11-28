using System.Text;
using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Models;
using PrintingShopServices.Services;
using Xunit;

namespace PrintingShopServices.Tests;

public sealed class ProfileTests
{
    [Fact]
    public async Task UpdateProfileAsyncChangesNameAndEmail()
    {
        await using var app = await TestApp.CreateAsync();
        var auth = new AuthService(app.Db, app.Passwords);
        var user = await app.AddUserAsync(name: "Original Name", email: "original@example.com");

        var result = await auth.UpdateProfileAsync(user.Id, "Updated Name", "updated@example.com");

        Assert.True(result.Succeeded);
        var updated = await app.Db.Users.AsNoTracking().SingleAsync(x => x.Id == user.Id);
        Assert.Equal("Updated Name", updated.FullName);
        Assert.Equal("updated@example.com", updated.Email);
        Assert.Equal("UPDATED@EXAMPLE.COM", updated.NormalizedEmail);
    }

    [Fact]
    public async Task UpdateProfileAsyncRejectsDuplicateEmail()
    {
        await using var app = await TestApp.CreateAsync();
        var auth = new AuthService(app.Db, app.Passwords);
        await app.AddUserAsync(name: "First User", email: "first@example.com");
        var second = await app.AddUserAsync(name: "Second User", email: "second@example.com");

        var result = await auth.UpdateProfileAsync(second.Id, "Second User", "first@example.com");

        Assert.False(result.Succeeded);
        Assert.Contains("Already Exists", result.Error);
    }

    [Fact]
    public async Task AvatarStorageServiceStoresAndReplacesOneImagePerUser()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var imageBytes = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

        await using (var firstStream = new MemoryStream(imageBytes))
        {
            var first = await app.Avatars.SaveAsync(
                user.Id,
                new UploadedFile("avatar.png", imageBytes.Length, "image/png", firstStream));
            Assert.Equal("image/png", first.ContentType);
        }

        await using (var secondStream = new MemoryStream(imageBytes))
        {
            await app.Avatars.SaveAsync(
                user.Id,
                new UploadedFile("replacement.png", imageBytes.Length, "image/png", secondStream));
        }

        var avatar = app.Avatars.GetAvatar(user.Id);
        Assert.NotNull(avatar);
        Assert.Equal($"user-{user.Id}.png", avatar.FileName);
        Assert.Single(Directory.EnumerateFiles(Path.GetDirectoryName(avatar.Path)!));
    }

    [Fact]
    public async Task AvatarStorageServiceRejectsMismatchedImageContents()
    {
        await using var app = await TestApp.CreateAsync();
        var user = await app.AddUserAsync();
        var invalidBytes = Encoding.UTF8.GetBytes("not an image");

        await using var stream = new MemoryStream(invalidBytes);
        var exception = await Assert.ThrowsAsync<DomainException>(() => app.Avatars.SaveAsync(
            user.Id,
            new UploadedFile("avatar.png", invalidBytes.Length, "image/png", stream)));

        Assert.Contains("Do Not Match", exception.Message);
        Assert.False(app.Avatars.HasAvatar(user.Id));
    }
}
