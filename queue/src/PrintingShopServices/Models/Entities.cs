using System.ComponentModel.DataAnnotations.Schema;

namespace PrintingShopServices.Models;

public enum UserRole
{
    Customer = 0,
    Staff = 1,
    Admin = 2
}

public enum PrinterStatus
{
    Active = 0,
    Maintenance = 1,
    Offline = 2
}

public enum OrderStatus
{
    Queued = 0,
    Printing = 1,
    Ready = 2,
    Completed = 3,
    Cancelled = 4
}

public enum JobStatus
{
    Queued = 0,
    Printing = 1,
    Ready = 2,
    Completed = 3,
    Cancelled = 4
}

public enum PaymentStatus
{
    Pending = 0,
    PartiallyPaid = 1,
    Paid = 2,
    Failed = 3,
    Refunded = 4
}

public enum PaymentType
{
    Charge = 0,
    Refund = 1
}

public enum PaymentMethod
{
    Cash = 0,
    Card = 1,
    BankTransfer = 2
}

public sealed class AppUser
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string NormalizedEmail { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Customer;
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }

    public ICollection<PrintOrder> Orders { get; set; } = new List<PrintOrder>();
    public ICollection<ActivityLog> Activities { get; set; } = new List<ActivityLog>();
}

public sealed class UsageType
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }

    public ICollection<PrintService> Services { get; set; } = new List<PrintService>();
    public ICollection<Printer> Printers { get; set; } = new List<Printer>();
    public ICollection<PrintOrder> Orders { get; set; } = new List<PrintOrder>();
}

public sealed class PrintService
{
    public int Id { get; set; }
    public int UsageTypeId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int BasePriceCents { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public UsageType UsageType { get; set; } = null!;
    public ICollection<PrintOrder> Orders { get; set; } = new List<PrintOrder>();
}

public sealed class Printer
{
    public int Id { get; set; }
    public int UsageTypeId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public PrinterStatus Status { get; set; } = PrinterStatus.Active;

    // Queue pointers are intentionally scalar rather than foreign keys. The linked
    // PrintJob graph is authoritative; these values make head/tail lookup cheap.
    public int? QueueHeadJobId { get; set; }
    public int? QueueTailJobId { get; set; }
    public int? ActiveJobId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public UsageType UsageType { get; set; } = null!;
    public ICollection<PrintOrder> Orders { get; set; } = new List<PrintOrder>();
    public ICollection<PrintJob> Jobs { get; set; } = new List<PrintJob>();
}

public sealed class PrintOrder
{
    public int Id { get; set; }
    public string OrderNumber { get; set; } = string.Empty;
    public int UserId { get; set; }
    public int PrintServiceId { get; set; }
    public int UsageTypeId { get; set; }
    public int PrinterId { get; set; }

    public string ServiceNameSnapshot { get; set; } = string.Empty;
    public string UsageTypeNameSnapshot { get; set; } = string.Empty;
    public int UnitPriceCents { get; set; }
    public int TotalPriceCents { get; set; }

    public string FileName { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string ContentType { get; set; } = string.Empty;
    public string StoredFileName { get; set; } = string.Empty;
    public string? FileDetails { get; set; }
    public int Copies { get; set; } = 1;

    public OrderStatus Status { get; set; } = OrderStatus.Queued;
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Pending;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? ReadyAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public DateTimeOffset? ClaimedAt { get; set; }

    [NotMapped]
    public bool IsClaimed => ClaimedAt.HasValue;

    public AppUser User { get; set; } = null!;
    public PrintService PrintService { get; set; } = null!;
    public UsageType UsageType { get; set; } = null!;
    public Printer Printer { get; set; } = null!;
    public PrintJob? Job { get; set; }
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}

public sealed class PrintJob
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int PrinterId { get; set; }

    // Only queued jobs participate in the doubly linked FIFO chain.
    public int? PreviousJobId { get; set; }
    public int? NextJobId { get; set; }

    public JobStatus Status { get; set; } = JobStatus.Queued;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? ReadyAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }

    public PrintOrder Order { get; set; } = null!;
    public Printer Printer { get; set; } = null!;
    public PrintJob? PreviousJob { get; set; }
    public PrintJob? NextJob { get; set; }
}

public sealed class Payment
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public PaymentType Type { get; set; } = PaymentType.Charge;
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public PaymentMethod Method { get; set; } = PaymentMethod.Cash;
    public int AmountCents { get; set; }
    public string? Reference { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? PaidAt { get; set; }

    public PrintOrder Order { get; set; } = null!;
}

public sealed class ActivityLog
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public int? OrderId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public AppUser? User { get; set; }
}
