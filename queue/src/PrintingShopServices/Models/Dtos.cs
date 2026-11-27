namespace PrintingShopServices.Models;

public sealed class DomainException : Exception
{
    public DomainException(string message) : base(message)
    {
    }
}

public class OperationResult
{
    public bool Succeeded { get; protected init; }
    public string? Error { get; protected init; }

    public static OperationResult Success() => new() { Succeeded = true };
    public static OperationResult Failure(string error) => new() { Succeeded = false, Error = error };
}

public sealed class OperationResult<T> : OperationResult
{
    public T? Value { get; private init; }

    public static OperationResult<T> Success(T value) => new() { Succeeded = true, Value = value };
    public new static OperationResult<T> Failure(string error) => new() { Succeeded = false, Error = error };
}

public sealed record RegisterRequest(string FullName, string Email, string Password);
public sealed record LoginRequest(string Email, string Password);
public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public sealed record UploadedFile(
    string FileName,
    long Length,
    string ContentType,
    Stream Content);

public sealed record ServiceCatalogItem(
    int Id,
    int UsageTypeId,
    string UsageTypeName,
    string Name,
    string? Description,
    int BasePriceCents,
    bool IsActive);

public sealed record PrinterCatalogItem(
    int Id,
    int UsageTypeId,
    string UsageTypeName,
    string Name,
    string? Description,
    PrinterStatus Status,
    bool IsActive);

public sealed record UsageTypeCatalogItem(
    int Id,
    string Name,
    string? Description,
    bool IsActive,
    int ServiceCount,
    int PrinterCount);

public sealed record QueueJobView(
    int JobId,
    int OrderId,
    string OrderNumber,
    string ServiceName,
    string CustomerName,
    int Copies,
    int TotalPriceCents,
    DateTimeOffset CreatedAt,
    JobStatus Status,
    int? PreviousJobId,
    int? NextJobId);

public sealed record PrinterQueueView(
    int PrinterId,
    string PrinterName,
    string UsageTypeName,
    PrinterStatus PrinterStatus,
    QueueJobView? ActiveJob,
    IReadOnlyList<QueueJobView> QueuedJobs);

public sealed record AdminDashboardSummary(
    int IncomeCents,
    int OutstandingValueCents,
    int OutstandingOrders,
    int QueuedJobs,
    int PrintingJobs,
    int ReadyOrders,
    int Customers,
    IReadOnlyList<PrinterUsageView> PrinterUsage,
    IReadOnlyList<RecentActivityView> RecentActivity);

public sealed record PrinterUsageView(
    int PrinterId,
    string PrinterName,
    string UsageTypeName,
    int QueuedJobs,
    int CompletedJobs,
    int CompletedValueCents);

public sealed record RecentActivityView(
    long Id,
    string Message,
    string? UserName,
    DateTimeOffset CreatedAt);

public sealed record CustomerDashboardSummary(
    int ActiveOrders,
    int ReadyOrders,
    int CompletedOrders,
    int TotalSpentCents,
    IReadOnlyList<PrintOrder> RecentOrders);

public sealed record UserCatalogItem(
    int Id,
    string FullName,
    string Email,
    UserRole Role,
    bool IsActive,
    DateTimeOffset CreatedAt,
    int OrderCount);
