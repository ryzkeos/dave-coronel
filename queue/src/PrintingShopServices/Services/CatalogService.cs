using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class CatalogService(AppDbContext db)
{
    public async Task<IReadOnlyList<ServiceCatalogItem>> GetServicesAsync(bool includeInactive = false, CancellationToken cancellationToken = default)
    {
        var query = db.Services.AsNoTracking().Include(x => x.UsageType).AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive && x.UsageType.IsActive);
        }

        return await query
            .OrderBy(x => x.UsageType.Name)
            .ThenBy(x => x.Name)
            .Select(x => new ServiceCatalogItem(
                x.Id,
                x.UsageTypeId,
                x.UsageType.Name,
                x.Name,
                x.Description,
                x.BasePriceCents,
                x.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<PrinterCatalogItem>> GetPrintersAsync(bool includeInactive = false, CancellationToken cancellationToken = default)
    {
        var query = db.Printers.AsNoTracking().Include(x => x.UsageType).AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(x => x.Status == PrinterStatus.Active && x.UsageType.IsActive);
        }

        return await query
            .OrderBy(x => x.UsageType.Name)
            .ThenBy(x => x.Name)
            .Select(x => new PrinterCatalogItem(
                x.Id,
                x.UsageTypeId,
                x.UsageType.Name,
                x.Name,
                x.Description,
                x.Status,
                x.Status == PrinterStatus.Active))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<UsageTypeCatalogItem>> GetUsageTypesAsync(CancellationToken cancellationToken = default)
    {
        return await db.UsageTypes
            .AsNoTracking()
            .OrderBy(x => x.Name)
            .Select(x => new UsageTypeCatalogItem(
                x.Id,
                x.Name,
                x.Description,
                x.IsActive,
                x.Services.Count,
                x.Printers.Count))
            .ToListAsync(cancellationToken);
    }

    public async Task<OperationResult<UsageType>> CreateUsageTypeAsync(
        string name,
        string? description,
        CancellationToken cancellationToken = default)
    {
        name = name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return OperationResult<UsageType>.Failure("Usage Type Name Is Required.");
        }

        if (await db.UsageTypes.AnyAsync(x => x.Name == name, cancellationToken))
        {
            return OperationResult<UsageType>.Failure("A Usage Type With This Name Already Exists.");
        }

        var usageType = new UsageType
        {
            Name = name,
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        db.UsageTypes.Add(usageType);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult<UsageType>.Success(usageType);
    }

    public async Task<OperationResult<PrintService>> CreateServiceAsync(
        int usageTypeId,
        string name,
        string? description,
        int basePriceCents,
        CancellationToken cancellationToken = default)
    {
        name = name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return OperationResult<PrintService>.Failure("Service Name Is Required.");
        }

        if (basePriceCents < 0)
        {
            return OperationResult<PrintService>.Failure("Price Cannot Be Negative.");
        }

        if (!await db.UsageTypes.AnyAsync(x => x.Id == usageTypeId && x.IsActive, cancellationToken))
        {
            return OperationResult<PrintService>.Failure("Select An Active Usage Type.");
        }

        var service = new PrintService
        {
            UsageTypeId = usageTypeId,
            Name = name,
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            BasePriceCents = basePriceCents,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        db.Services.Add(service);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult<PrintService>.Success(service);
    }

    public async Task<OperationResult> UpdateServiceAsync(
        int serviceId,
        string name,
        string? description,
        int basePriceCents,
        bool isActive,
        CancellationToken cancellationToken = default)
    {
        var service = await db.Services.SingleOrDefaultAsync(x => x.Id == serviceId, cancellationToken);
        if (service is null)
        {
            return OperationResult.Failure("Service Could Not Be Found.");
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            return OperationResult.Failure("Service Name Is Required.");
        }

        if (basePriceCents < 0)
        {
            return OperationResult.Failure("Price Cannot Be Negative.");
        }

        service.Name = name.Trim();
        service.Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        service.BasePriceCents = basePriceCents;
        service.IsActive = isActive;
        service.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult<Printer>> CreatePrinterAsync(
        int usageTypeId,
        string name,
        string? description,
        CancellationToken cancellationToken = default)
    {
        name = name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return OperationResult<Printer>.Failure("Printer Name Is Required.");
        }

        if (await db.Printers.AnyAsync(x => x.Name == name, cancellationToken))
        {
            return OperationResult<Printer>.Failure("A Printer With This Name Already Exists.");
        }

        if (!await db.UsageTypes.AnyAsync(x => x.Id == usageTypeId && x.IsActive, cancellationToken))
        {
            return OperationResult<Printer>.Failure("Select An Active Usage Type.");
        }

        var printer = new Printer
        {
            UsageTypeId = usageTypeId,
            Name = name,
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            Status = PrinterStatus.Active,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        db.Printers.Add(printer);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult<Printer>.Success(printer);
    }

    public async Task<OperationResult> UpdatePrinterAsync(
        int printerId,
        string name,
        string? description,
        PrinterStatus status,
        CancellationToken cancellationToken = default)
    {
        var printer = await db.Printers.SingleOrDefaultAsync(x => x.Id == printerId, cancellationToken);
        if (printer is null)
        {
            return OperationResult.Failure("Printer Could Not Be Found.");
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            return OperationResult.Failure("Printer Name Is Required.");
        }

        printer.Name = name.Trim();
        printer.Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        printer.Status = status;
        printer.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> SetUsageTypeActiveAsync(
        int usageTypeId,
        bool isActive,
        CancellationToken cancellationToken = default)
    {
        var usageType = await db.UsageTypes.SingleOrDefaultAsync(x => x.Id == usageTypeId, cancellationToken);
        if (usageType is null)
        {
            return OperationResult.Failure("Usage Type Could Not Be Found.");
        }

        usageType.IsActive = isActive;
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<IReadOnlyList<UserCatalogItem>> GetUsersAsync(CancellationToken cancellationToken = default)
    {
        return await db.Users
            .AsNoTracking()
            .OrderByDescending(x => x.Role)
            .ThenBy(x => x.FullName)
            .Select(x => new UserCatalogItem(
                x.Id,
                x.FullName,
                x.Email,
                x.Role,
                x.IsActive,
                x.CreatedAt,
                x.Orders.Count))
            .ToListAsync(cancellationToken);
    }

    public async Task<OperationResult> UpdateUserAsync(
        int userId,
        string fullName,
        string email,
        UserRole role,
        bool isActive,
        int actingUserId,
        CancellationToken cancellationToken = default)
    {
        fullName = fullName.Trim();
        email = email.Trim();
        var normalizedEmail = email.ToUpperInvariant();

        if (string.IsNullOrWhiteSpace(fullName) || fullName.Length > 120)
        {
            return OperationResult.Failure("Enter A Valid Full Name.");
        }

        if (!email.Contains('@') || email.Length > 320)
        {
            return OperationResult.Failure("Enter A Valid Email Address.");
        }

        if (userId == actingUserId && (!isActive || role != UserRole.Admin))
        {
            return OperationResult.Failure("You Cannot Remove Your Own Administrator Access.");
        }

        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
        {
            return OperationResult.Failure("User Could Not Be Found.");
        }

        if (await db.Users.AnyAsync(
                x => x.Id != userId && x.NormalizedEmail == normalizedEmail,
                cancellationToken))
        {
            return OperationResult.Failure("An Account With This Email Already Exists.");
        }

        if (user.Role == UserRole.Admin && (role != UserRole.Admin || !isActive))
        {
            var activeAdminCount = await db.Users.CountAsync(x => x.Role == UserRole.Admin && x.IsActive, cancellationToken);
            if (activeAdminCount <= 1)
            {
                return OperationResult.Failure("At Least One Active Administrator Must Remain.");
            }
        }

        user.FullName = fullName;
        user.Email = email;
        user.NormalizedEmail = normalizedEmail;
        user.Role = role;
        user.IsActive = isActive;
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }
}
