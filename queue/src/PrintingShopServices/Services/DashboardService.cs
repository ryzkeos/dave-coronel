using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class DashboardService(AppDbContext db)
{
    public async Task<AdminDashboardSummary> GetAdminSummaryAsync(CancellationToken cancellationToken = default)
    {
        var payments = await db.Payments
            .AsNoTracking()
            .Where(x => x.Status == PaymentStatus.Paid)
            .Select(x => new { x.Type, x.AmountCents })
            .ToListAsync(cancellationToken);
        var income = payments.Sum(x => x.Type == PaymentType.Charge ? x.AmountCents : -x.AmountCents);

        var openOrders = await db.Orders
            .AsNoTracking()
            .Include(x => x.Payments)
            .Where(x => x.Status != OrderStatus.Completed && x.Status != OrderStatus.Cancelled)
            .ToListAsync(cancellationToken);
        var outstandingOrders = openOrders.Count;
        var outstandingValue = openOrders.Sum(x =>
            Math.Max(0, x.TotalPriceCents - OrderService.GetPaidAmount(x)));

        var queuedJobs = await db.Jobs.CountAsync(x => x.Status == JobStatus.Queued, cancellationToken);
        var printingJobs = await db.Jobs.CountAsync(x => x.Status == JobStatus.Printing, cancellationToken);
        var readyOrders = await db.Orders.CountAsync(x => x.Status == OrderStatus.Ready, cancellationToken);
        var customers = await db.Users.CountAsync(x => x.Role == UserRole.Customer, cancellationToken);

        var printers = await db.Printers
            .AsNoTracking()
            .Include(x => x.UsageType)
            .OrderBy(x => x.UsageType.Name)
            .ThenBy(x => x.Name)
            .ToListAsync(cancellationToken);
        var usage = new List<PrinterUsageView>(printers.Count);
        foreach (var printer in printers)
        {
            var queued = await db.Jobs.CountAsync(x => x.PrinterId == printer.Id && x.Status == JobStatus.Queued, cancellationToken);
            var completed = await db.Jobs.CountAsync(x => x.PrinterId == printer.Id && x.Status == JobStatus.Completed, cancellationToken);
            var value = await db.Orders
                .Where(x => x.PrinterId == printer.Id && x.Status == OrderStatus.Completed)
                .SumAsync(x => (int?)x.TotalPriceCents, cancellationToken) ?? 0;
            usage.Add(new PrinterUsageView(
                printer.Id,
                printer.Name,
                printer.UsageType.Name,
                queued,
                completed,
                value));
        }

        var activities = await db.Activities
            .AsNoTracking()
            .Include(x => x.User)
            .OrderByDescending(x => x.CreatedAt)
            .Take(8)
            .Select(x => new RecentActivityView(
                x.Id,
                x.Message,
                x.User == null ? null : x.User.FullName,
                x.CreatedAt))
            .ToListAsync(cancellationToken);

        return new AdminDashboardSummary(
            income,
            outstandingValue,
            outstandingOrders,
            queuedJobs,
            printingJobs,
            readyOrders,
            customers,
            usage,
            activities);
    }

    public async Task<CustomerDashboardSummary> GetCustomerSummaryAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        var orders = await db.Orders
            .AsNoTracking()
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

        var payments = await db.Payments
            .AsNoTracking()
            .Where(x => x.Order.UserId == userId && x.Status == PaymentStatus.Paid)
            .Select(x => new { x.Type, x.AmountCents })
            .ToListAsync(cancellationToken);
        var totalSpent = payments.Sum(x => x.Type == PaymentType.Charge ? x.AmountCents : -x.AmountCents);

        return new CustomerDashboardSummary(
            orders.Count(x => x.Status is OrderStatus.Queued or OrderStatus.Printing),
            orders.Count(x => x.Status == OrderStatus.Ready),
            orders.Count(x => x.Status == OrderStatus.Completed),
            totalSpent,
            orders.Take(6).ToList());
    }
}
