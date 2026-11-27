using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using PrintingShopServices.Models;

namespace PrintingShopServices.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<UsageType> UsageTypes => Set<UsageType>();
    public DbSet<PrintService> Services => Set<PrintService>();
    public DbSet<Printer> Printers => Set<Printer>();
    public DbSet<PrintOrder> Orders => Set<PrintOrder>();
    public DbSet<PrintJob> Jobs => Set<PrintJob>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<ActivityLog> Activities => Set<ActivityLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AppUser>(entity =>
        {
            entity.Property(x => x.FullName).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Email).HasMaxLength(320).IsRequired();
            entity.Property(x => x.NormalizedEmail).HasMaxLength(320).IsRequired();
            entity.Property(x => x.PasswordHash).HasMaxLength(512).IsRequired();
            entity.HasIndex(x => x.NormalizedEmail).IsUnique();
        });

        modelBuilder.Entity<UsageType>(entity =>
        {
            entity.Property(x => x.Name).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(500);
            entity.HasIndex(x => x.Name).IsUnique();
        });

        modelBuilder.Entity<PrintService>(entity =>
        {
            entity.Property(x => x.Name).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(1000);
            entity.HasIndex(x => x.UsageTypeId);
            entity.HasOne(x => x.UsageType)
                .WithMany(x => x.Services)
                .HasForeignKey(x => x.UsageTypeId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.ToTable(table => table.HasCheckConstraint("CK_Service_Price", "BasePriceCents >= 0"));
        });

        modelBuilder.Entity<Printer>(entity =>
        {
            entity.Property(x => x.Name).HasMaxLength(160).IsRequired();
            entity.Property(x => x.Description).HasMaxLength(500);
            entity.HasIndex(x => x.UsageTypeId);
            entity.HasIndex(x => x.Name).IsUnique();
            entity.HasOne(x => x.UsageType)
                .WithMany(x => x.Printers)
                .HasForeignKey(x => x.UsageTypeId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<PrintOrder>(entity =>
        {
            entity.Property(x => x.OrderNumber).HasMaxLength(40).IsRequired();
            entity.Property(x => x.ServiceNameSnapshot).HasMaxLength(160).IsRequired();
            entity.Property(x => x.UsageTypeNameSnapshot).HasMaxLength(120).IsRequired();
            entity.Property(x => x.FileName).HasMaxLength(260).IsRequired();
            entity.Property(x => x.ContentType).HasMaxLength(160).IsRequired();
            entity.Property(x => x.StoredFileName).HasMaxLength(160).IsRequired();
            entity.Property(x => x.FileDetails).HasMaxLength(2000);
            entity.HasIndex(x => x.OrderNumber).IsUnique();
            entity.HasIndex(x => new { x.UserId, x.CreatedAt });
            entity.HasIndex(x => new { x.PrinterId, x.Status });
            entity.HasIndex(x => x.Status);
            entity.HasOne(x => x.User)
                .WithMany(x => x.Orders)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(x => x.PrintService)
                .WithMany(x => x.Orders)
                .HasForeignKey(x => x.PrintServiceId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(x => x.UsageType)
                .WithMany(x => x.Orders)
                .HasForeignKey(x => x.UsageTypeId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(x => x.Printer)
                .WithMany(x => x.Orders)
                .HasForeignKey(x => x.PrinterId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.ToTable(table =>
            {
                table.HasCheckConstraint("CK_Order_Copies", "Copies > 0");
                table.HasCheckConstraint("CK_Order_UnitPrice", "UnitPriceCents >= 0");
                table.HasCheckConstraint("CK_Order_TotalPrice", "TotalPriceCents >= 0");
                table.HasCheckConstraint("CK_Order_FileSize", "FileSizeBytes >= 0");
            });
        });

        modelBuilder.Entity<PrintJob>(entity =>
        {
            entity.HasIndex(x => x.OrderId).IsUnique();
            entity.HasIndex(x => new { x.PrinterId, x.Status });
            entity.HasOne(x => x.Order)
                .WithOne(x => x.Job!)
                .HasForeignKey<PrintJob>(x => x.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(x => x.Printer)
                .WithMany(x => x.Jobs)
                .HasForeignKey(x => x.PrinterId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(x => x.PreviousJob)
                .WithMany()
                .HasForeignKey(x => x.PreviousJobId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(x => x.NextJob)
                .WithMany()
                .HasForeignKey(x => x.NextJobId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Payment>(entity =>
        {
            entity.Property(x => x.Reference).HasMaxLength(120);
            entity.HasIndex(x => new { x.OrderId, x.CreatedAt });
            entity.HasIndex(x => new { x.Status, x.Type });
            entity.HasOne(x => x.Order)
                .WithMany(x => x.Payments)
                .HasForeignKey(x => x.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.ToTable(table => table.HasCheckConstraint("CK_Payment_Amount", "AmountCents > 0"));
        });

        modelBuilder.Entity<ActivityLog>(entity =>
        {
            entity.Property(x => x.Action).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Message).HasMaxLength(500).IsRequired();
            entity.HasIndex(x => x.CreatedAt);
            entity.HasOne(x => x.User)
                .WithMany(x => x.Activities)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        ConfigureUtcDateTimeOffsets(modelBuilder);
    }

    private static void ConfigureUtcDateTimeOffsets(ModelBuilder modelBuilder)
    {
        var requiredConverter = new ValueConverter<DateTimeOffset, DateTime>(
            value => value.UtcDateTime,
            value => new DateTimeOffset(DateTime.SpecifyKind(value, DateTimeKind.Utc)));
        var nullableConverter = new ValueConverter<DateTimeOffset?, DateTime?>(
            value => value.HasValue ? value.Value.UtcDateTime : null,
            value => value.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(value.Value, DateTimeKind.Utc))
                : null);

        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var property in entityType.GetProperties())
            {
                if (property.ClrType == typeof(DateTimeOffset))
                {
                    property.SetValueConverter(requiredConverter);
                }
                else if (property.ClrType == typeof(DateTimeOffset?))
                {
                    property.SetValueConverter(nullableConverter);
                }
            }
        }
    }
}
