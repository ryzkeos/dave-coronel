using Microsoft.AspNetCore.Hosting;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;
using PrintingShopServices.Data;
using PrintingShopServices.Models;
using PrintingShopServices.Services;

namespace PrintingShopServices.Tests;

internal sealed class TestApp : IAsyncDisposable
{
    private readonly SqliteConnection _connection;
    private readonly string _temporaryDirectory;

    private TestApp(
        SqliteConnection connection,
        string temporaryDirectory,
        AppDbContext db,
        PasswordService passwords,
        FileStorageService storage,
        AvatarStorageService avatars,
        QueueService queue,
        OrderService orders,
        DashboardService dashboard,
        SeedService seed)
    {
        _connection = connection;
        _temporaryDirectory = temporaryDirectory;
        Db = db;
        Passwords = passwords;
        Storage = storage;
        Avatars = avatars;
        Queue = queue;
        Orders = orders;
        Dashboard = dashboard;
        Seed = seed;
    }

    public AppDbContext Db { get; }
    public PasswordService Passwords { get; }
    public FileStorageService Storage { get; }
    public AvatarStorageService Avatars { get; }
    public QueueService Queue { get; }
    public OrderService Orders { get; }
    public DashboardService Dashboard { get; }
    public SeedService Seed { get; }

    public static async Task<TestApp> CreateAsync()
    {
        var temporaryDirectory = Path.Combine(Path.GetTempPath(), $"printing-shop-tests-{Guid.NewGuid():N}");
        Directory.CreateDirectory(temporaryDirectory);
        var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(connection)
            .Options;
        var db = new AppDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var passwords = new PasswordService();
        var environment = new TestWebHostEnvironment(temporaryDirectory);
        var storageOptions = Options.Create(new StorageOptions
        {
            UploadPath = Path.Combine(temporaryDirectory, "uploads"),
            AvatarPath = Path.Combine(temporaryDirectory, "avatars"),
            MaxFileSizeBytes = 26_214_400,
            MaxAvatarSizeBytes = 2_097_152
        });
        var storage = new FileStorageService(storageOptions, environment);
        var avatars = new AvatarStorageService(storageOptions, environment);
        var queue = new QueueService(db);
        var orders = new OrderService(db, queue, storage);
        var dashboard = new DashboardService(db);
        var seed = new SeedService(db, passwords, storage, queue, Options.Create(new SeedOptions
        {
            AdminEmail = "admin@local.com",
            AdminPassword = "admin777",
            AdminName = "John Ruenz"
        }));

        return new TestApp(
            connection,
            temporaryDirectory,
            db,
            passwords,
            storage,
            avatars,
            queue,
            orders,
            dashboard,
            seed);
    }

    public async Task<AppUser> AddUserAsync(
        string name = "Test Customer",
        string email = "customer@example.com",
        UserRole role = UserRole.Customer)
    {
        var user = new AppUser
        {
            FullName = name,
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            PasswordHash = Passwords.Hash("Password1"),
            Role = role,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };
        Db.Users.Add(user);
        await Db.SaveChangesAsync();
        return user;
    }

    public async Task<(UsageType Usage, PrintService Service, Printer Printer)> AddCatalogAsync(
        string usageName = "Tarpaulin",
        string serviceName = "Banner",
        string printerName = "Banner Printer",
        int priceCents = 10_000)
    {
        var usage = await Db.UsageTypes.SingleOrDefaultAsync(x => x.Name == usageName);
        if (usage is null)
        {
            usage = new UsageType
            {
                Name = usageName,
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            };
            Db.UsageTypes.Add(usage);
        }

        var service = new PrintService
        {
            UsageType = usage,
            UsageTypeId = usage.Id,
            Name = serviceName,
            BasePriceCents = priceCents,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        var printer = new Printer
        {
            UsageType = usage,
            UsageTypeId = usage.Id,
            Name = printerName,
            Status = PrinterStatus.Active,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        Db.Services.Add(service);
        Db.Printers.Add(printer);
        await Db.SaveChangesAsync();
        return (usage, service, printer);
    }

    public async Task<PrintOrder> AddOrderAsync(
        AppUser user,
        PrintService service,
        Printer printer,
        string orderNumber,
        int copies = 1)
    {
        var order = new PrintOrder
        {
            OrderNumber = orderNumber,
            UserId = user.Id,
            PrintServiceId = service.Id,
            UsageTypeId = service.UsageTypeId,
            PrinterId = printer.Id,
            ServiceNameSnapshot = service.Name,
            UsageTypeNameSnapshot = service.UsageType.Name,
            UnitPriceCents = service.BasePriceCents,
            TotalPriceCents = service.BasePriceCents * copies,
            FileName = "artwork.pdf",
            FileSizeBytes = 100,
            ContentType = "application/pdf",
            StoredFileName = $"{Guid.NewGuid():N}.pdf",
            Copies = copies,
            Status = OrderStatus.Queued,
            PaymentStatus = PaymentStatus.Pending,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        Db.Orders.Add(order);
        await Db.SaveChangesAsync();
        return order;
    }

    public async Task<PrintOrder> AddOrderAndEnqueueAsync(
        AppUser user,
        PrintService service,
        Printer printer,
        string orderNumber,
        int copies = 1)
    {
        var order = await AddOrderAsync(user, service, printer, orderNumber, copies);
        await Queue.EnqueueAsync(order);
        return order;
    }

    public async ValueTask DisposeAsync()
    {
        await Db.DisposeAsync();
        await _connection.DisposeAsync();
        try
        {
            Directory.Delete(_temporaryDirectory, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    private sealed class TestWebHostEnvironment : IWebHostEnvironment
    {
        public TestWebHostEnvironment(string root)
        {
            ContentRootPath = root;
            WebRootPath = Path.Combine(root, "wwwroot");
            Directory.CreateDirectory(WebRootPath);
            ContentRootFileProvider = new PhysicalFileProvider(root);
            WebRootFileProvider = new PhysicalFileProvider(WebRootPath);
        }

        public string WebRootPath { get; set; }
        public IFileProvider WebRootFileProvider { get; set; }
        public string ApplicationName { get; set; } = "PrintingShopServices.Tests";
        public IFileProvider ContentRootFileProvider { get; set; }
        public string ContentRootPath { get; set; }
        public string EnvironmentName { get; set; } = "Test";
    }
}
