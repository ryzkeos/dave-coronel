using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class QueueService(AppDbContext db)
{
    public async Task EnqueueAsync(PrintOrder order, CancellationToken cancellationToken = default)
    {
        var printer = await db.Printers.SingleAsync(x => x.Id == order.PrinterId, cancellationToken);
        var job = new PrintJob
        {
            OrderId = order.Id,
            PrinterId = order.PrinterId,
            Status = JobStatus.Queued,
            CreatedAt = DateTimeOffset.UtcNow
        };

        db.Jobs.Add(job);
        await db.SaveChangesAsync(cancellationToken);
        await AppendToQueueAsync(printer, job, cancellationToken);
    }

    public async Task<IReadOnlyList<PrinterQueueView>> GetBoardAsync(CancellationToken cancellationToken = default)
    {
        var printers = await db.Printers
            .AsNoTracking()
            .Include(x => x.UsageType)
            .OrderBy(x => x.UsageType.Name)
            .ThenBy(x => x.Name)
            .ToListAsync(cancellationToken);

        var board = new List<PrinterQueueView>(printers.Count);
        foreach (var printer in printers)
        {
            QueueJobView? activeJob = null;
            if (printer.ActiveJobId is int activeJobId)
            {
                var active = await db.Jobs
                    .AsNoTracking()
                    .Include(x => x.Order)
                    .ThenInclude(x => x.User)
                    .SingleOrDefaultAsync(x => x.Id == activeJobId, cancellationToken);
                if (active is not null)
                {
                    activeJob = MapJob(active);
                }
            }

            var queuedJobs = new List<QueueJobView>();
            var visited = new HashSet<int>();
            var currentId = printer.QueueHeadJobId;
            while (currentId is int jobId && visited.Add(jobId))
            {
                var job = await db.Jobs
                    .AsNoTracking()
                    .Include(x => x.Order)
                    .ThenInclude(x => x.User)
                    .SingleOrDefaultAsync(x => x.Id == jobId, cancellationToken);
                if (job is null)
                {
                    break;
                }

                queuedJobs.Add(MapJob(job));
                currentId = job.NextJobId;
            }

            board.Add(new PrinterQueueView(
                printer.Id,
                printer.Name,
                printer.UsageType.Name,
                printer.Status,
                activeJob,
                queuedJobs));
        }

        return board;
    }

    public async Task<OperationResult> StartNextAsync(
        int printerId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var printer = await db.Printers.SingleOrDefaultAsync(x => x.Id == printerId, cancellationToken);
        if (printer is null)
        {
            return OperationResult.Failure("Printer Could Not Be Found.");
        }

        if (printer.Status != PrinterStatus.Active)
        {
            return OperationResult.Failure("This Printer Is Not Active.");
        }

        if (printer.ActiveJobId is not null)
        {
            return OperationResult.Failure("This Printer Already Has A Current Job.");
        }

        if (printer.QueueHeadJobId is not int headJobId)
        {
            return OperationResult.Failure("This Printer Queue Is Empty.");
        }

        var job = await db.Jobs.SingleOrDefaultAsync(x => x.Id == headJobId, cancellationToken);
        if (job is null || job.Status != JobStatus.Queued)
        {
            return OperationResult.Failure("The Next Job Is Not Ready To Start.");
        }

        var order = await db.Orders.SingleAsync(x => x.Id == job.OrderId, cancellationToken);
        await DetachFromQueueAsync(printer, job, cancellationToken);
        job.Status = JobStatus.Printing;
        job.StartedAt = DateTimeOffset.UtcNow;
        printer.ActiveJobId = job.Id;
        order.Status = OrderStatus.Printing;
        order.UpdatedAt = DateTimeOffset.UtcNow;
        AddActivity(actorUserId, order.Id, "Job Started", $"{order.OrderNumber} Started On {printer.Name}.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> MarkReadyAsync(
        int orderId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var job = await db.Jobs
            .Include(x => x.Order)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == orderId, cancellationToken);
        if (job is null)
        {
            return OperationResult.Failure("Print Job Could Not Be Found.");
        }

        if (job.Status != JobStatus.Printing)
        {
            return OperationResult.Failure("Only A Printing Job Can Be Marked Ready.");
        }

        var now = DateTimeOffset.UtcNow;
        job.Status = JobStatus.Ready;
        job.ReadyAt = now;
        job.Order.Status = OrderStatus.Ready;
        job.Order.ReadyAt = now;
        job.Order.UpdatedAt = now;
        if (job.Printer.ActiveJobId == job.Id)
        {
            job.Printer.ActiveJobId = null;
        }

        AddActivity(actorUserId, orderId, "Job Ready", $"{job.Order.OrderNumber} Is Ready For Collection.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> CompleteAsync(
        int orderId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var job = await db.Jobs
            .Include(x => x.Order)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == orderId, cancellationToken);
        if (job is null)
        {
            return OperationResult.Failure("Print Job Could Not Be Found.");
        }

        if (job.Status != JobStatus.Ready)
        {
            return OperationResult.Failure("The Job Must Be Ready Before It Can Be Completed.");
        }

        var now = DateTimeOffset.UtcNow;
        job.Status = JobStatus.Completed;
        job.CompletedAt = now;
        job.Order.Status = OrderStatus.Completed;
        job.Order.CompletedAt = now;
        job.Order.UpdatedAt = now;
        if (job.Printer.ActiveJobId == job.Id)
        {
            job.Printer.ActiveJobId = null;
        }

        AddActivity(actorUserId, orderId, "Order Completed", $"{job.Order.OrderNumber} Was Completed.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> ClaimPrintedFileAsync(
        int orderId,
        int actorUserId,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var actor = await db.Users
            .AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == actorUserId, cancellationToken);
        if (actor is null || !actor.IsActive)
        {
            return OperationResult.Failure("Account Could Not Be Found.");
        }

        var job = await db.Jobs
            .Include(x => x.Order)
            .ThenInclude(x => x.Payments)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == orderId, cancellationToken);
        if (job is null)
        {
            return OperationResult.Failure("Print Job Could Not Be Found.");
        }

        var canManage = actor.Role is UserRole.Staff or UserRole.Admin;
        if (!canManage && actor.Id != job.Order.UserId)
        {
            return OperationResult.Failure("Order Could Not Be Found.");
        }

        if (job.Order.ClaimedAt is not null)
        {
            return OperationResult.Success();
        }

        static bool IsOrderFulfillmentStatus(OrderStatus status) => status == OrderStatus.Ready || status == OrderStatus.Completed;
        static bool IsJobFulfillmentStatus(JobStatus status) => status == JobStatus.Ready || status == JobStatus.Completed;

        if (!IsOrderFulfillmentStatus(job.Order.Status) || !IsJobFulfillmentStatus(job.Status))
        {
            return OperationResult.Failure("The Printed File Must Be Ready Or Completed Before It Can Be Claimed.");
        }

        if (job.Order.PaymentStatus != PaymentStatus.Paid ||
            OrderService.GetPaidAmount(job.Order) < job.Order.TotalPriceCents)
        {
            return OperationResult.Failure("The Order Must Be Paid Before The Printed File Can Be Claimed.");
        }

        var now = DateTimeOffset.UtcNow;
        job.Status = JobStatus.Completed;
        job.CompletedAt = now;
        job.Order.Status = OrderStatus.Completed;
        job.Order.CompletedAt = now;
        job.Order.ClaimedAt = now;
        job.Order.UpdatedAt = now;
        if (job.Printer.ActiveJobId == job.Id)
        {
            job.Printer.ActiveJobId = null;
        }

        AddActivity(actorUserId, orderId, "Printed File Claimed", $"{job.Order.OrderNumber} Printed File Was Claimed.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> CancelAsync(
        int orderId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var job = await db.Jobs
            .Include(x => x.Order)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == orderId, cancellationToken);
        if (job is null)
        {
            return OperationResult.Failure("Print Job Could Not Be Found.");
        }

        if (job.Status != JobStatus.Queued)
        {
            return OperationResult.Failure("Only A Queued Job Can Be Cancelled.");
        }

        await DetachFromQueueAsync(job.Printer, job, cancellationToken);
        job.Status = JobStatus.Cancelled;
        job.Order.Status = OrderStatus.Cancelled;
        job.Order.UpdatedAt = DateTimeOffset.UtcNow;
        AddActivity(actorUserId, orderId, "Order Cancelled", $"{job.Order.OrderNumber} Was Cancelled.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> ReassignAsync(
        int orderId,
        int newPrinterId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var job = await db.Jobs
            .Include(x => x.Order)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == orderId, cancellationToken);
        if (job is null)
        {
            return OperationResult.Failure("Print Job Could Not Be Found.");
        }

        if (job.Status != JobStatus.Queued)
        {
            return OperationResult.Failure("Only A Queued Job Can Be Reassigned.");
        }

        var newPrinter = await db.Printers
            .Include(x => x.UsageType)
            .SingleOrDefaultAsync(x => x.Id == newPrinterId, cancellationToken);
        if (newPrinter is null)
        {
            return OperationResult.Failure("New Printer Could Not Be Found.");
        }

        if (newPrinter.Status != PrinterStatus.Active)
        {
            return OperationResult.Failure("The New Printer Is Not Active.");
        }

        if (newPrinter.UsageTypeId != job.Printer.UsageTypeId)
        {
            return OperationResult.Failure("The Printer Must Support The Same Usage Type.");
        }

        var oldPrinter = job.Printer;
        await DetachFromQueueAsync(oldPrinter, job, cancellationToken);
        job.PrinterId = newPrinter.Id;
        job.Order.PrinterId = newPrinter.Id;
        job.Order.UpdatedAt = DateTimeOffset.UtcNow;
        await AppendToQueueAsync(newPrinter, job, cancellationToken);
        AddActivity(actorUserId, orderId, "Job Reassigned", $"{job.Order.OrderNumber} Was Reassigned To {newPrinter.Name}.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> MoveEarlierAsync(
        int orderId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        return await MoveAsync(orderId, true, actorUserId, cancellationToken);
    }

    public async Task<OperationResult> MoveLaterAsync(
        int orderId,
        int? actorUserId = null,
        CancellationToken cancellationToken = default)
    {
        return await MoveAsync(orderId, false, actorUserId, cancellationToken);
    }

    private async Task<OperationResult> MoveAsync(
        int orderId,
        bool earlier,
        int? actorUserId,
        CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var job = await db.Jobs
            .Include(x => x.Order)
            .Include(x => x.Printer)
            .SingleOrDefaultAsync(x => x.OrderId == orderId, cancellationToken);
        if (job is null)
        {
            return OperationResult.Failure("Print Job Could Not Be Found.");
        }

        if (job.Status != JobStatus.Queued)
        {
            return OperationResult.Failure("Only A Queued Job Can Be Moved.");
        }

        var targetJobId = earlier ? job.PreviousJobId : job.NextJobId;
        if (targetJobId is not int targetId)
        {
            return OperationResult.Failure(earlier ? "This Job Is Already First In The Queue." : "This Job Is Already Last In The Queue.");
        }

        await DetachFromQueueAsync(job.Printer, job, cancellationToken);
        var target = await db.Jobs.SingleAsync(x => x.Id == targetId, cancellationToken);
        if (earlier)
        {
            await InsertBeforeAsync(job.Printer, job, target, cancellationToken);
        }
        else
        {
            await InsertAfterAsync(job.Printer, job, target, cancellationToken);
        }

        AddActivity(
            actorUserId,
            orderId,
            earlier ? "Job Moved Earlier" : "Job Moved Later",
            $"{job.Order.OrderNumber} Was Moved {(earlier ? "Earlier" : "Later")} In The Queue.");
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return OperationResult.Success();
    }

    private async Task AppendToQueueAsync(Printer printer, PrintJob job, CancellationToken cancellationToken)
    {
        if (printer.QueueTailJobId is int tailJobId)
        {
            var tail = await db.Jobs.SingleAsync(x => x.Id == tailJobId, cancellationToken);
            if (tail.PrinterId != printer.Id || tail.Status != JobStatus.Queued)
            {
                throw new DomainException("The Printer Queue Tail Is Invalid.");
            }

            tail.NextJobId = job.Id;
            job.PreviousJobId = tail.Id;
        }
        else
        {
            printer.QueueHeadJobId = job.Id;
        }

        printer.QueueTailJobId = job.Id;
        job.NextJobId = null;
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task DetachFromQueueAsync(Printer printer, PrintJob job, CancellationToken cancellationToken)
    {
        var previousJobId = job.PreviousJobId;
        var nextJobId = job.NextJobId;

        if (previousJobId is int previousId)
        {
            var previous = await db.Jobs.SingleAsync(x => x.Id == previousId, cancellationToken);
            previous.NextJobId = nextJobId;
        }

        if (nextJobId is int nextId)
        {
            var next = await db.Jobs.SingleAsync(x => x.Id == nextId, cancellationToken);
            next.PreviousJobId = previousJobId;
        }

        if (printer.QueueHeadJobId == job.Id)
        {
            printer.QueueHeadJobId = nextJobId;
        }

        if (printer.QueueTailJobId == job.Id)
        {
            printer.QueueTailJobId = previousJobId;
        }

        job.PreviousJobId = null;
        job.NextJobId = null;
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task InsertBeforeAsync(Printer printer, PrintJob job, PrintJob target, CancellationToken cancellationToken)
    {
        var previousJobId = target.PreviousJobId;
        target.PreviousJobId = job.Id;
        job.PreviousJobId = previousJobId;
        job.NextJobId = target.Id;

        if (previousJobId is int previousId)
        {
            var previous = await db.Jobs.SingleAsync(x => x.Id == previousId, cancellationToken);
            previous.NextJobId = job.Id;
        }
        else
        {
            printer.QueueHeadJobId = job.Id;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task InsertAfterAsync(Printer printer, PrintJob job, PrintJob target, CancellationToken cancellationToken)
    {
        var nextJobId = target.NextJobId;
        target.NextJobId = job.Id;
        job.PreviousJobId = target.Id;
        job.NextJobId = nextJobId;

        if (nextJobId is int nextId)
        {
            var next = await db.Jobs.SingleAsync(x => x.Id == nextId, cancellationToken);
            next.PreviousJobId = job.Id;
        }
        else
        {
            printer.QueueTailJobId = job.Id;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private void AddActivity(int? actorUserId, int? orderId, string action, string message)
    {
        db.Activities.Add(new ActivityLog
        {
            UserId = actorUserId,
            OrderId = orderId,
            Action = action,
            Message = message,
            CreatedAt = DateTimeOffset.UtcNow
        });
    }

    private static QueueJobView MapJob(PrintJob job) => new(
        job.Id,
        job.OrderId,
        job.Order.OrderNumber,
        job.Order.ServiceNameSnapshot,
        job.Order.User.FullName,
        job.Order.Copies,
        job.Order.TotalPriceCents,
        job.Order.CreatedAt,
        job.Status,
        job.PreviousJobId,
        job.NextJobId);
}
