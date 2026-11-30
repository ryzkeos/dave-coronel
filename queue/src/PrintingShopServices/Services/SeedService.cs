using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PrintingShopServices.Data;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class SeedService(
    AppDbContext db,
    PasswordService passwords,
    FileStorageService storage,
    QueueService queue,
    IOptions<SeedOptions> seedOptions)
{
    public async Task<bool> SeedAdminAsync(CancellationToken cancellationToken = default)
    {
        var options = seedOptions.Value;
        if (string.IsNullOrWhiteSpace(options.AdminEmail) ||
            string.IsNullOrWhiteSpace(options.AdminPassword) ||
            string.IsNullOrWhiteSpace(options.AdminName))
        {
            throw new InvalidOperationException("Set Seed:AdminEmail, Seed:AdminPassword and Seed:AdminName in appsettings.json.");
        }

        var email = options.AdminEmail.Trim().ToLowerInvariant();
        var normalizedEmail = email.ToUpperInvariant();
        var existing = await db.Users.SingleOrDefaultAsync(x => x.NormalizedEmail == normalizedEmail, cancellationToken);
        if (existing is not null)
        {
            existing.Role = UserRole.Admin;
            existing.IsActive = true;
            await db.SaveChangesAsync(cancellationToken);
            return false;
        }

        db.Users.Add(new AppUser
        {
            FullName = options.AdminName.Trim(),
            Email = email,
            NormalizedEmail = normalizedEmail,
            PasswordHash = passwords.HashWithoutRules(options.AdminPassword),
            Role = UserRole.Admin,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task SeedMockupAsync(CancellationToken cancellationToken = default)
    {
        await SeedAdminAsync(cancellationToken);
        await SeedUsersAsync(cancellationToken);
        var usageTypes = await SeedUsageTypesAsync(cancellationToken);
        var services = await SeedServicesAsync(usageTypes, cancellationToken);
        var printers = await SeedPrintersAsync(usageTypes, cancellationToken);

        if (await db.Orders.AnyAsync(cancellationToken))
        {
            return;
        }

        await SeedOrdersAsync(usageTypes, services, printers, cancellationToken);
    }

    private async Task SeedUsersAsync(CancellationToken cancellationToken)
    {
        var users = new[]
        {
            new SeedUser("sam.staff@local.com", "Sam Staff", UserRole.Staff),
            new SeedUser("jamie.cruz@local.com", "Jamie Customer", UserRole.Customer),
            new SeedUser("maria.santos@local.com", "Maria Santos", UserRole.Customer),
            new SeedUser("noah.reyes@local.com", "Noah Reyes", UserRole.Customer)
        };

        foreach (var seedUser in users)
        {
            var normalizedEmail = seedUser.Email.ToUpperInvariant();
            if (await db.Users.AnyAsync(x => x.NormalizedEmail == normalizedEmail, cancellationToken))
            {
                continue;
            }

            db.Users.Add(new AppUser
            {
                FullName = seedUser.FullName,
                Email = seedUser.Email,
                NormalizedEmail = normalizedEmail,
                PasswordHash = passwords.HashWithoutRules(MockupPassword),
                Role = seedUser.Role,
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow.AddDays(-45)
            });
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<Dictionary<string, UsageType>> SeedUsageTypesAsync(CancellationToken cancellationToken)
    {
        var definitions = new[]
        {
            new SeedUsageType("Tarpaulin & Banner", "Large outdoor and event banners."),
            new SeedUsageType("Mug Printing", "Ceramic and photo mugs."),
            new SeedUsageType("Sticker & Label", "Cut stickers, labels, and vinyl sheets."),
            new SeedUsageType("Document Printing", "Paper documents, booklets, and office printing.")
        };

        var result = new Dictionary<string, UsageType>(StringComparer.OrdinalIgnoreCase);
        foreach (var definition in definitions)
        {
            var usageType = await db.UsageTypes.SingleOrDefaultAsync(x => x.Name == definition.Name, cancellationToken);
            if (usageType is null)
            {
                usageType = new UsageType
                {
                    Name = definition.Name,
                    Description = definition.Description,
                    IsActive = true,
                    CreatedAt = DateTimeOffset.UtcNow.AddDays(-40)
                };
                db.UsageTypes.Add(usageType);
            }

            result[definition.Name] = usageType;
        }

        await db.SaveChangesAsync(cancellationToken);
        return result;
    }

    private async Task<Dictionary<string, PrintService>> SeedServicesAsync(
        Dictionary<string, UsageType> usageTypes,
        CancellationToken cancellationToken)
    {
        var definitions = new[]
        {
            new SeedServiceDefinition("Tarpaulin & Banner", "Outdoor Tarpaulin", "Weather-resistant outdoor tarpaulin printing.", 45_000),
            new SeedServiceDefinition("Tarpaulin & Banner", "Event Backdrop", "Large event backdrop with reinforced hems.", 85_000),
            new SeedServiceDefinition("Mug Printing", "Ceramic Mug", "Full-wrap print on a 325 ml ceramic mug.", 850),
            new SeedServiceDefinition("Mug Printing", "Photo Mug", "Photo mug with a personalized wrap.", 1_200),
            new SeedServiceDefinition("Sticker & Label", "Vinyl Sticker Sheet", "Weatherproof cut vinyl sticker sheet.", 1_200),
            new SeedServiceDefinition("Sticker & Label", "Logo Label Roll", "Printed logo labels on a practical roll.", 2_500),
            new SeedServiceDefinition("Document Printing", "A4 Document", "Single-sided A4 document printing.", 25),
            new SeedServiceDefinition("Document Printing", "A5 Booklet", "Booklet print with folding and stapling.", 1_200)
        };

        var result = new Dictionary<string, PrintService>(StringComparer.OrdinalIgnoreCase);
        foreach (var definition in definitions)
        {
            var usageType = usageTypes[definition.UsageTypeName];
            var service = await db.Services
                .SingleOrDefaultAsync(x => x.Name == definition.Name && x.UsageTypeId == usageType.Id, cancellationToken);
            if (service is null)
            {
                service = new PrintService
                {
                    UsageTypeId = usageType.Id,
                    UsageType = usageType,
                    Name = definition.Name,
                    Description = definition.Description,
                    BasePriceCents = definition.PriceCents,
                    IsActive = true,
                    CreatedAt = DateTimeOffset.UtcNow.AddDays(-35),
                    UpdatedAt = DateTimeOffset.UtcNow.AddDays(-35)
                };
                db.Services.Add(service);
            }

            result[definition.Name] = service;
        }

        await db.SaveChangesAsync(cancellationToken);
        return result;
    }

    private async Task<Dictionary<string, Printer>> SeedPrintersAsync(
        Dictionary<string, UsageType> usageTypes,
        CancellationToken cancellationToken)
    {
        var definitions = new[]
        {
            new SeedPrinterDefinition("Tarpaulin & Banner", "Wide-Format Printer 01", PrinterStatus.Active),
            new SeedPrinterDefinition("Tarpaulin & Banner", "Inkjet Banner Printer 02", PrinterStatus.Active),
            new SeedPrinterDefinition("Mug Printing", "Mug Press 01", PrinterStatus.Active),
            new SeedPrinterDefinition("Mug Printing", "Mug Press 02", PrinterStatus.Maintenance),
            new SeedPrinterDefinition("Sticker & Label", "Vinyl Cutter 01", PrinterStatus.Active),
            new SeedPrinterDefinition("Document Printing", "Office Laser 01", PrinterStatus.Active)
        };

        var result = new Dictionary<string, Printer>(StringComparer.OrdinalIgnoreCase);
        foreach (var definition in definitions)
        {
            var usageType = usageTypes[definition.UsageTypeName];
            var printer = await db.Printers.SingleOrDefaultAsync(x => x.Name == definition.Name, cancellationToken);
            if (printer is null)
            {
                printer = new Printer
                {
                    UsageTypeId = usageType.Id,
                    Name = definition.Name,
                    Description = $"{definition.Name} dedicated to {definition.UsageTypeName}.",
                    Status = definition.Status,
                    CreatedAt = DateTimeOffset.UtcNow.AddDays(-30),
                    UpdatedAt = DateTimeOffset.UtcNow.AddDays(-30)
                };
                db.Printers.Add(printer);
            }

            result[definition.Name] = printer;
        }

        await db.SaveChangesAsync(cancellationToken);
        return result;
    }

    private async Task SeedOrdersAsync(
        Dictionary<string, UsageType> usageTypes,
        Dictionary<string, PrintService> services,
        Dictionary<string, Printer> printers,
        CancellationToken cancellationToken)
    {
        var admin = await db.Users.OrderBy(x => x.Id).FirstAsync(x => x.Role == UserRole.Admin, cancellationToken);
        var customer = await db.Users.SingleAsync(x => x.NormalizedEmail == "JAMIE.CRUZ@LOCAL.COM", cancellationToken);
        var maria = await db.Users.SingleAsync(x => x.NormalizedEmail == "MARIA.SANTOS@LOCAL.COM", cancellationToken);
        var noah = await db.Users.SingleAsync(x => x.NormalizedEmail == "NOAH.REYES@LOCAL.COM", cancellationToken);

        await CreateHistoricalOrderAsync(admin, customer, services["Outdoor Tarpaulin"], printers["Wide-Format Printer 01"], 2, OrderStatus.Completed, PaymentStatus.Paid, 24, "PS-DEMO-1001", "Completed banner order for the spring event.", claimed: true);
        await CreateHistoricalOrderAsync(admin, maria, services["Ceramic Mug"], printers["Mug Press 01"], 4, OrderStatus.Completed, PaymentStatus.Paid, 18, "PS-DEMO-1002", "Gift mugs with a blue wrap.");
        await CreateHistoricalOrderAsync(admin, customer, services["Vinyl Sticker Sheet"], printers["Vinyl Cutter 01"], 3, OrderStatus.Completed, PaymentStatus.Paid, 12, "PS-DEMO-1003", "Logo stickers for packaging samples.");
        await CreateHistoricalOrderAsync(admin, maria, services["A4 Document"], printers["Office Laser 01"], 10, OrderStatus.Completed, PaymentStatus.Pending, 9, "PS-DEMO-1004", "Course handout marked ready for collection.");
        await CreateHistoricalOrderAsync(admin, noah, services["A5 Booklet"], printers["Office Laser 01"], 1, OrderStatus.Completed, PaymentStatus.Paid, 7, "PS-DEMO-1005", "Small event programme booklet.");

        await CreateReadyOrderAsync(admin, customer, services["Ceramic Mug"], printers["Mug Press 01"], 2, "PS-DEMO-2001", "Mugs are finished and waiting at the counter.", PaymentStatus.Paid);
        await CreateReadyOrderAsync(admin, maria, services["Outdoor Tarpaulin"], printers["Wide-Format Printer 01"], 1, "PS-DEMO-2002", "The tarpaulin has passed the final check.");

        await CreateQueuedOrderAsync(admin, customer, services["Outdoor Tarpaulin"], printers["Wide-Format Printer 01"], 1, "PS-DEMO-3001", "Community event banner.");
        await CreateQueuedOrderAsync(admin, maria, services["Outdoor Tarpaulin"], printers["Wide-Format Printer 01"], 1, "PS-DEMO-3002", "Storefront promotion banner.");
        await CreateQueuedOrderAsync(admin, customer, services["Ceramic Mug"], printers["Mug Press 01"], 3, "PS-DEMO-3003", "Office mug order with mixed artwork.");
        await CreateQueuedOrderAsync(admin, noah, services["Vinyl Sticker Sheet"], printers["Vinyl Cutter 01"], 2, "PS-DEMO-3004", "Small product label run.");
        await CreateQueuedOrderAsync(admin, customer, services["A4 Document"], printers["Office Laser 01"], 40, "PS-DEMO-3005", "Workshop handouts.");
        await CreateQueuedOrderAsync(admin, maria, services["A5 Booklet"], printers["Office Laser 01"], 1, "PS-DEMO-3006", "Training booklet.");

        await CreatePrintingOrderAsync(admin, noah, services["Photo Mug"], printers["Mug Press 01"], 1, "PS-DEMO-4001", "Photo mug currently on the press.");

        db.Activities.AddRange(
            new ActivityLog
            {
                UserId = admin.Id,
                Action = "Seed Completed",
                Message = "Demo Catalog, Accounts, Orders, And Printer Queues Were Created.",
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-5)
            },
            new ActivityLog
            {
                UserId = customer.Id,
                Action = "Order Submitted",
                Message = "PS-DEMO-3001 Was Submitted For Outdoor Tarpaulin.",
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-2)
            });

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task CreateHistoricalOrderAsync(
        AppUser actor,
        AppUser customer,
        PrintService service,
        Printer printer,
        int copies,
        OrderStatus status,
        PaymentStatus paymentStatus,
        int daysAgo,
        string orderNumber,
        string details,
        bool claimed = false)
    {
        var order = await CreateOrderRecordAsync(customer, service, printer, copies, orderNumber, details, daysAgo);
        var job = new PrintJob
        {
            OrderId = order.Id,
            PrinterId = printer.Id,
            Status = status == OrderStatus.Completed ? JobStatus.Completed : JobStatus.Cancelled,
            CreatedAt = order.CreatedAt,
            StartedAt = order.CreatedAt.AddMinutes(15),
            CompletedAt = status == OrderStatus.Completed ? order.CreatedAt.AddHours(2) : null
        };
        db.Jobs.Add(job);
        order.Status = status;
        order.PaymentStatus = paymentStatus;
        order.CompletedAt = status == OrderStatus.Completed ? order.CreatedAt.AddHours(2) : null;
        order.ClaimedAt = claimed ? order.CreatedAt.AddHours(3) : null;

        if (paymentStatus == PaymentStatus.Paid)
        {
            db.Payments.Add(new Payment
            {
                OrderId = order.Id,
                Type = PaymentType.Charge,
                Status = PaymentStatus.Paid,
                Method = PaymentMethod.Card,
                AmountCents = order.TotalPriceCents,
                Reference = $"SEED-{order.Id:D4}",
                CreatedAt = order.CreatedAt.AddHours(2),
                PaidAt = order.CreatedAt.AddHours(2)
            });
        }

        db.Activities.Add(new ActivityLog
        {
            UserId = actor.Id,
            OrderId = order.Id,
            Action = "Seed Order Created",
            Message = $"{order.OrderNumber} Was Created As Demo Data.",
            CreatedAt = order.CreatedAt
        });
        await db.SaveChangesAsync(CancellationToken.None);
    }

    private async Task CreateReadyOrderAsync(
        AppUser actor,
        AppUser customer,
        PrintService service,
        Printer printer,
        int copies,
        string orderNumber,
        string details,
        PaymentStatus paymentStatus = PaymentStatus.Pending)
    {
        var order = await CreateOrderRecordAsync(customer, service, printer, copies, orderNumber, details, 2);
        var job = new PrintJob
        {
            OrderId = order.Id,
            PrinterId = printer.Id,
            Status = JobStatus.Ready,
            CreatedAt = order.CreatedAt,
            StartedAt = order.CreatedAt.AddMinutes(30),
            ReadyAt = order.CreatedAt.AddHours(2)
        };
        db.Jobs.Add(job);
        order.Status = OrderStatus.Ready;
        order.PaymentStatus = paymentStatus;
        order.ReadyAt = job.ReadyAt;
        if (paymentStatus == PaymentStatus.Paid)
        {
            db.Payments.Add(new Payment
            {
                OrderId = order.Id,
                Type = PaymentType.Charge,
                Status = PaymentStatus.Paid,
                Method = PaymentMethod.Card,
                AmountCents = order.TotalPriceCents,
                Reference = $"SEED-{order.Id:D4}-COLLECTION",
                CreatedAt = job.ReadyAt ?? order.CreatedAt.AddHours(2),
                PaidAt = job.ReadyAt ?? order.CreatedAt.AddHours(2)
            });
        }

        db.Activities.Add(new ActivityLog
        {
            UserId = actor.Id,
            OrderId = order.Id,
            Action = "Seed Order Created",
            Message = $"{order.OrderNumber} Was Created As Demo Data.",
            CreatedAt = order.CreatedAt
        });
        await db.SaveChangesAsync(CancellationToken.None);
    }

    private async Task CreatePrintingOrderAsync(
        AppUser actor,
        AppUser customer,
        PrintService service,
        Printer printer,
        int copies,
        string orderNumber,
        string details)
    {
        var order = await CreateOrderRecordAsync(customer, service, printer, copies, orderNumber, details, 0);
        var job = new PrintJob
        {
            OrderId = order.Id,
            PrinterId = printer.Id,
            Status = JobStatus.Printing,
            CreatedAt = order.CreatedAt,
            StartedAt = DateTimeOffset.UtcNow.AddMinutes(-12)
        };
        db.Jobs.Add(job);
        await db.SaveChangesAsync(CancellationToken.None);
        printer.ActiveJobId = job.Id;
        order.Status = OrderStatus.Printing;
        db.Activities.Add(new ActivityLog
        {
            UserId = actor.Id,
            OrderId = order.Id,
            Action = "Seed Order Created",
            Message = $"{order.OrderNumber} Was Created As Demo Data.",
            CreatedAt = order.CreatedAt
        });
        await db.SaveChangesAsync(CancellationToken.None);
    }

    private async Task CreateQueuedOrderAsync(
        AppUser actor,
        AppUser customer,
        PrintService service,
        Printer printer,
        int copies,
        string orderNumber,
        string details)
    {
        var order = await CreateOrderRecordAsync(customer, service, printer, copies, orderNumber, details, 0);
        await queue.EnqueueAsync(order, CancellationToken.None);
        db.Activities.Add(new ActivityLog
        {
            UserId = actor.Id,
            OrderId = order.Id,
            Action = "Seed Order Created",
            Message = $"{order.OrderNumber} Was Added To {printer.Name}.",
            CreatedAt = order.CreatedAt
        });
        await db.SaveChangesAsync(CancellationToken.None);
    }

    private async Task<PrintOrder> CreateOrderRecordAsync(
        AppUser customer,
        PrintService service,
        Printer printer,
        int copies,
        string orderNumber,
        string details,
        int daysAgo)
    {
        var createdAt = DateTimeOffset.UtcNow.AddDays(-daysAgo).AddHours(-2);
        var fileName = $"{service.Name.ToLowerInvariant().Replace(' ', '-')}-demo.pdf";
        var fileBytes = Encoding.UTF8.GetBytes($"%PDF-1.4\n% Printing Shop Services demo file\n% {details}\n");
        await using var fileStream = new MemoryStream(fileBytes);
        var storedFileName = await storage.SaveAsync(new UploadedFile(
            fileName,
            fileBytes.Length,
            "application/pdf",
            fileStream), CancellationToken.None);

        var order = new PrintOrder
        {
            OrderNumber = orderNumber,
            UserId = customer.Id,
            PrintServiceId = service.Id,
            UsageTypeId = service.UsageTypeId,
            PrinterId = printer.Id,
            ServiceNameSnapshot = service.Name,
            UsageTypeNameSnapshot = service.UsageType.Name,
            UnitPriceCents = service.BasePriceCents,
            TotalPriceCents = service.BasePriceCents * copies,
            FileName = fileName,
            FileSizeBytes = fileBytes.Length,
            ContentType = "application/pdf",
            StoredFileName = storedFileName,
            FileDetails = details,
            Copies = copies,
            Status = OrderStatus.Queued,
            PaymentStatus = PaymentStatus.Pending,
            CreatedAt = createdAt,
            UpdatedAt = createdAt
        };

        db.Orders.Add(order);
        await db.SaveChangesAsync(CancellationToken.None);
        return order;
    }

    public const string MockupPassword = "mockup777";

    private sealed record SeedUser(string Email, string FullName, UserRole Role);
    private sealed record SeedUsageType(string Name, string Description);
    private sealed record SeedServiceDefinition(string UsageTypeName, string Name, string Description, int PriceCents);
    private sealed record SeedPrinterDefinition(string UsageTypeName, string Name, PrinterStatus Status);
}
