using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class OrderService(
    AppDbContext db,
    QueueService queue,
    FileStorageService storage)
{
    public async Task<OperationResult<PrintOrder>> SubmitAsync(
        int userId,
        int serviceId,
        int copies,
        UploadedFile file,
        string? fileDetails,
        CancellationToken cancellationToken = default)
    {
        if (copies is < 1 or > 1000)
        {
            return OperationResult<PrintOrder>.Failure("Copies Must Be Between 1 And 1000.");
        }

        var service = await db.Services
            .Include(x => x.UsageType)
            .SingleOrDefaultAsync(x => x.Id == serviceId && x.IsActive, cancellationToken);
        if (service is null || !service.UsageType.IsActive)
        {
            return OperationResult<PrintOrder>.Failure("The Selected Service Is Not Available.");
        }

        var printer = await db.Printers
            .Where(x => x.UsageTypeId == service.UsageTypeId && x.Status == PrinterStatus.Active)
            .OrderBy(x => x.Id)
            .FirstOrDefaultAsync(cancellationToken);
        if (printer is null)
        {
            return OperationResult<PrintOrder>.Failure("No Active Printer Is Available For This Service.");
        }

        long totalPrice;
        try
        {
            totalPrice = checked((long)service.BasePriceCents * copies);
        }
        catch (OverflowException)
        {
            return OperationResult<PrintOrder>.Failure("The Order Price Is Outside The Supported Range.");
        }

        if (totalPrice > int.MaxValue)
        {
            return OperationResult<PrintOrder>.Failure("The Order Price Is Outside The Supported Range.");
        }

        string storedFileName;
        try
        {
            storedFileName = await storage.SaveAsync(file, cancellationToken);
        }
        catch (DomainException exception)
        {
            return OperationResult<PrintOrder>.Failure(exception.Message);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var now = DateTimeOffset.UtcNow;
            var order = new PrintOrder
            {
                OrderNumber = $"PS-{now:yyyyMMddHHmmssfff}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                UserId = userId,
                PrintServiceId = service.Id,
                UsageTypeId = service.UsageTypeId,
                PrinterId = printer.Id,
                ServiceNameSnapshot = service.Name,
                UsageTypeNameSnapshot = service.UsageType.Name,
                UnitPriceCents = service.BasePriceCents,
                TotalPriceCents = (int)totalPrice,
                FileName = Path.GetFileName(file.FileName),
                FileSizeBytes = file.Length,
                ContentType = file.ContentType,
                StoredFileName = storedFileName,
                FileDetails = string.IsNullOrWhiteSpace(fileDetails) ? null : fileDetails.Trim(),
                Copies = copies,
                Status = OrderStatus.Queued,
                PaymentStatus = PaymentStatus.Pending,
                CreatedAt = now,
                UpdatedAt = now
            };

            db.Orders.Add(order);
            await db.SaveChangesAsync(cancellationToken);
            await queue.EnqueueAsync(order, cancellationToken);
            db.Activities.Add(new ActivityLog
            {
                UserId = userId,
                OrderId = order.Id,
                Action = "Order Submitted",
                Message = $"{order.OrderNumber} Was Submitted For {order.ServiceNameSnapshot}.",
                CreatedAt = now
            });
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return OperationResult<PrintOrder>.Success(order);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            storage.Delete(storedFileName);
            throw;
        }
    }

    public async Task<PrintOrder?> GetOrderAsync(
        int orderId,
        int? customerId = null,
        CancellationToken cancellationToken = default)
    {
        var query = db.Orders
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Printer)
            .Include(x => x.UsageType)
            .Include(x => x.Job)
            .Include(x => x.Payments)
            .AsQueryable();

        if (customerId is int ownerId)
        {
            query = query.Where(x => x.UserId == ownerId);
        }

        return await query.SingleOrDefaultAsync(x => x.Id == orderId, cancellationToken);
    }

    public async Task<IReadOnlyList<PrintOrder>> GetCustomerOrdersAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        return await db.Orders
            .AsNoTracking()
            .Include(x => x.Printer)
            .Include(x => x.UsageType)
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<PrintOrder>> GetAllOrdersAsync(
        string? statusFilter = null,
        CancellationToken cancellationToken = default)
    {
        var query = db.Orders
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Printer)
            .Include(x => x.UsageType)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(statusFilter) && Enum.TryParse<OrderStatus>(statusFilter, true, out var status))
        {
            query = query.Where(x => x.Status == status);
        }

        return await query
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<OperationResult> RecordPaymentAsync(
        int orderId,
        int amountCents,
        PaymentMethod method,
        string? reference,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        if (amountCents <= 0)
        {
            return OperationResult.Failure("Payment Amount Must Be Greater Than Zero.");
        }

        var order = await db.Orders
            .Include(x => x.Payments)
            .SingleOrDefaultAsync(x => x.Id == orderId, cancellationToken);
        if (order is null)
        {
            return OperationResult.Failure("Order Could Not Be Found.");
        }

        if (order.Status == OrderStatus.Cancelled)
        {
            return OperationResult.Failure("A Cancelled Order Cannot Receive A Payment.");
        }

        var paidAmount = GetPaidAmount(order);
        var outstanding = order.TotalPriceCents - paidAmount;
        if (amountCents > outstanding)
        {
            return OperationResult.Failure("Payment Amount Exceeds The Outstanding Balance.");
        }

        var now = DateTimeOffset.UtcNow;
        db.Payments.Add(new Payment
        {
            OrderId = order.Id,
            Type = PaymentType.Charge,
            Status = PaymentStatus.Paid,
            Method = method,
            AmountCents = amountCents,
            Reference = string.IsNullOrWhiteSpace(reference) ? null : reference.Trim(),
            CreatedAt = now,
            PaidAt = now
        });
        order.PaymentStatus = amountCents == outstanding ? PaymentStatus.Paid : PaymentStatus.PartiallyPaid;
        order.UpdatedAt = now;
        db.Activities.Add(new ActivityLog
        {
            UserId = actorUserId,
            OrderId = order.Id,
            Action = "Payment Recorded",
            Message = $"A Payment Of {amountCents / 100m:0.00} Was Recorded For {order.OrderNumber}.",
            CreatedAt = now
        });
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public static int GetPaidAmount(PrintOrder order)
    {
        var charges = order.Payments
            .Where(x => x.Type == PaymentType.Charge && x.Status == PaymentStatus.Paid)
            .Sum(x => x.AmountCents);
        var refunds = order.Payments
            .Where(x => x.Type == PaymentType.Refund && x.Status == PaymentStatus.Paid)
            .Sum(x => x.AmountCents);
        return charges - refunds;
    }
}
