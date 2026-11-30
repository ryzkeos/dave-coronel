using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Components;
using PrintingShopServices.Data;
using PrintingShopServices.Models;
using PrintingShopServices.Services;

var builder = WebApplication.CreateBuilder(args);

var configuredDatabasePath = builder.Configuration["Database:Path"] ?? "App_Data/printing-shop.db";
var databasePath = Path.IsPathRooted(configuredDatabasePath)
    ? configuredDatabasePath
    : Path.Combine(builder.Environment.ContentRootPath, configuredDatabasePath);
Directory.CreateDirectory(Path.GetDirectoryName(databasePath)!);

var configuredUploadPath = builder.Configuration["Storage:UploadPath"] ?? "App_Data/uploads";
var uploadPath = Path.IsPathRooted(configuredUploadPath)
    ? configuredUploadPath
    : Path.Combine(builder.Environment.ContentRootPath, configuredUploadPath);
Directory.CreateDirectory(uploadPath);

var configuredAvatarPath = builder.Configuration["Storage:AvatarPath"] ?? "App_Data/avatars";
var avatarPath = Path.IsPathRooted(configuredAvatarPath)
    ? configuredAvatarPath
    : Path.Combine(builder.Environment.ContentRootPath, configuredAvatarPath);
Directory.CreateDirectory(avatarPath);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite($"Data Source={databasePath}"));
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection("Storage"));
builder.Services.Configure<SeedOptions>(builder.Configuration.GetSection("Seed"));

builder.Services.AddRazorComponents()
    .AddInteractiveServerComponents();
builder.Services.AddCascadingAuthenticationState();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "PrintingShopServices.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.LoginPath = "/sign-in";
        options.AccessDeniedPath = "/access-denied";
        options.Events.OnRedirectToLogin = context =>
        {
            if (context.Request.Path.StartsWithSegments("/api"))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return Task.CompletedTask;
            }

            var returnUrl = Uri.EscapeDataString(context.Request.Path + context.Request.QueryString);
            context.Response.Redirect($"/sign-in?returnUrl={returnUrl}");
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            if (context.Request.Path.StartsWithSegments("/api"))
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            }

            context.Response.Redirect("/access-denied");
            return Task.CompletedTask;
        };
        options.Events.OnValidatePrincipal = async context =>
        {
            var userIdValue = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdValue, out var userId))
            {
                context.RejectPrincipal();
                return;
            }

            var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var user = await db.Users
                .AsNoTracking()
                .SingleOrDefaultAsync(x => x.Id == userId, context.HttpContext.RequestAborted);
            var claimRole = context.Principal?.FindFirstValue(ClaimTypes.Role);
            if (user is null || !user.IsActive || claimRole != user.Role.ToString())
            {
                context.RejectPrincipal();
            }
        };
    });
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", policy => policy.RequireRole(UserRole.Admin.ToString()));
    options.AddPolicy("StaffOnly", policy => policy.RequireRole(UserRole.Staff.ToString(), UserRole.Admin.ToString()));
});

builder.Services.AddHttpClient();
builder.Services.AddScoped<PasswordService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<CatalogService>();
builder.Services.AddScoped<QueueService>();
builder.Services.AddScoped<OrderService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<FileStorageService>();
builder.Services.AddScoped<AvatarStorageService>();
builder.Services.AddScoped<SeedService>();

var app = builder.Build();

if (args.Any(x => string.Equals(x, "seed", StringComparison.OrdinalIgnoreCase)))
{
    var reset = args.Any(x => string.Equals(x, "--reset", StringComparison.OrdinalIgnoreCase));
    var info = args.Any(x => string.Equals(x, "--info", StringComparison.OrdinalIgnoreCase));

    if (reset)
    {
        foreach (var path in new[] { databasePath, $"{databasePath}-wal", $"{databasePath}-shm", $"{databasePath}-journal" })
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }

        foreach (var directory in new[] { uploadPath, avatarPath })
        {
            foreach (var file in Directory.EnumerateFiles(directory))
            {
                File.Delete(file);
            }
        }

        Console.WriteLine("Printing Shop Services database and uploaded files were wiped.");
        Console.WriteLine("Run npm run seed to create the admin again.");
        return;
    }

    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.EnsureCreatedAsync();
    await DatabaseSchema.EnsureOrderClaimColumnAsync(db);
    var seeder = scope.ServiceProvider.GetRequiredService<SeedService>();
    var seedOptions = scope.ServiceProvider.GetRequiredService<Microsoft.Extensions.Options.IOptions<SeedOptions>>().Value;
    var created = await seeder.SeedAdminAsync();
    Console.WriteLine(created
        ? $"Created admin {seedOptions.AdminEmail} ({seedOptions.AdminName})."
        : $"Admin {seedOptions.AdminEmail} already exists, role confirmed.");

    if (info)
    {
        await seeder.SeedMockupAsync();
        Console.WriteLine($"Mockup information is loaded. Mock accounts use the password {SeedService.MockupPassword}, for example jamie.cruz@local.com.");
    }

    return;
}

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
}

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.EnsureCreatedAsync();
    await DatabaseSchema.EnsureOrderClaimColumnAsync(db);
}

app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.UseAntiforgery();

app.MapRazorComponents<App>()
    .AddInteractiveServerRenderMode();

app.MapGroup("/api/auth").DisableAntiforgery().MapPost("/login", async (
    LoginRequest request,
    AuthService auth,
    HttpContext context) =>
{
    var result = await auth.LoginAsync(request.Email, request.Password, context.RequestAborted);
    if (!result.Succeeded || result.Value is null)
    {
        return Results.BadRequest(new { error = result.Error });
    }

    await SignInAsync(context, result.Value);
    return Results.Ok(new { user = result.Value.FullName, role = result.Value.Role.ToString() });
});

app.MapGroup("/api/auth").DisableAntiforgery().MapPost("/register", async (
    RegisterRequest request,
    AuthService auth,
    HttpContext context) =>
{
    var result = await auth.RegisterAsync(request.FullName, request.Email, request.Password, context.RequestAborted);
    if (!result.Succeeded || result.Value is null)
    {
        return Results.BadRequest(new { error = result.Error });
    }

    await SignInAsync(context, result.Value);
    return Results.Ok(new { user = result.Value.FullName, role = result.Value.Role.ToString() });
});

app.MapPost("/api/auth/logout", async (HttpContext context) =>
{
    await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.Ok();
}).DisableAntiforgery();

app.MapGet("/api/profile/avatar", (HttpContext context, AvatarStorageService avatars) =>
{
    var userIdValue = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
    if (!int.TryParse(userIdValue, out var userId))
    {
        return Results.Unauthorized();
    }

    var avatar = avatars.GetAvatar(userId);
    if (avatar is null)
    {
        return Results.NotFound();
    }

    context.Response.Headers.CacheControl = "no-store";
    return Results.File(avatar.Path, avatar.ContentType);
}).RequireAuthorization();

app.MapGet("/api/orders/{orderId:int}/file", async (
    int orderId,
    HttpContext context,
    AppDbContext db,
    FileStorageService storage) =>
{
    var userIdValue = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
    if (!int.TryParse(userIdValue, out var userId))
    {
        return Results.Unauthorized();
    }

    var order = await db.Orders
        .AsNoTracking()
        .SingleOrDefaultAsync(x => x.Id == orderId, context.RequestAborted);
    if (order is null)
    {
        return Results.NotFound();
    }

    var isStaff = context.User.IsInRole(UserRole.Staff.ToString()) || context.User.IsInRole(UserRole.Admin.ToString());
    if (order.UserId != userId && !isStaff)
    {
        return Results.Forbid();
    }

    try
    {
        var path = storage.GetFilePath(order.StoredFileName);
        return Results.File(path, order.ContentType, order.FileName);
    }
    catch (FileNotFoundException)
    {
        return Results.NotFound();
    }
});

app.Run();

static Task SignInAsync(HttpContext context, AppUser user)
{
    var claims = new List<Claim>
    {
        new(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new(ClaimTypes.Name, user.FullName),
        new(ClaimTypes.Email, user.Email),
        new(ClaimTypes.Role, user.Role.ToString())
    };
    var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
    var principal = new ClaimsPrincipal(identity);
    return context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
}

public partial class Program;
