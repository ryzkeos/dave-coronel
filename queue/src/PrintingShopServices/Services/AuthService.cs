using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Data;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class AuthService(AppDbContext db, PasswordService passwords)
{
    public async Task<OperationResult<AppUser>> RegisterAsync(
        string fullName,
        string email,
        string password,
        CancellationToken cancellationToken = default)
    {
        fullName = fullName.Trim();
        email = email.Trim();
        var normalizedEmail = email.ToUpperInvariant();

        if (string.IsNullOrWhiteSpace(fullName))
        {
            return OperationResult<AppUser>.Failure("Full Name Is Required.");
        }

        if (!email.Contains('@') || email.Length > 320)
        {
            return OperationResult<AppUser>.Failure("Enter A Valid Email Address.");
        }

        try
        {
            PasswordService.ValidatePassword(password);
        }
        catch (DomainException exception)
        {
            return OperationResult<AppUser>.Failure(exception.Message);
        }

        if (await db.Users.AnyAsync(x => x.NormalizedEmail == normalizedEmail, cancellationToken))
        {
            return OperationResult<AppUser>.Failure("An Account With This Email Already Exists.");
        }

        var user = new AppUser
        {
            FullName = fullName,
            Email = email,
            NormalizedEmail = normalizedEmail,
            PasswordHash = passwords.Hash(password),
            Role = UserRole.Customer,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow
        };

        db.Users.Add(user);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult<AppUser>.Success(user);
    }

    public async Task<OperationResult<AppUser>> LoginAsync(
        string email,
        string password,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToUpperInvariant();
        var user = await db.Users.SingleOrDefaultAsync(x => x.NormalizedEmail == normalizedEmail, cancellationToken);

        if (user is null || !user.IsActive || !passwords.Verify(user, password))
        {
            return OperationResult<AppUser>.Failure("Email Or Password Is Not Correct.");
        }

        return OperationResult<AppUser>.Success(user);
    }

    public Task<AppUser?> GetUserAsync(int userId, CancellationToken cancellationToken = default)
    {
        return db.Users
            .AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
    }

    public async Task<OperationResult> UpdateProfileAsync(
        int userId,
        string fullName,
        string email,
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

        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
        {
            return OperationResult.Failure("Account Could Not Be Found.");
        }

        if (await db.Users.AnyAsync(
                x => x.Id != userId && x.NormalizedEmail == normalizedEmail,
                cancellationToken))
        {
            return OperationResult.Failure("An Account With This Email Already Exists.");
        }

        user.FullName = fullName;
        user.Email = email;
        user.NormalizedEmail = normalizedEmail;
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult> ChangePasswordAsync(
        int userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken = default)
    {
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, cancellationToken);
        if (user is null)
        {
            return OperationResult.Failure("Account Could Not Be Found.");
        }

        if (!passwords.Verify(user, currentPassword))
        {
            return OperationResult.Failure("Current Password Is Not Correct.");
        }

        try
        {
            PasswordService.ValidatePassword(newPassword);
        }
        catch (DomainException exception)
        {
            return OperationResult.Failure(exception.Message);
        }

        user.PasswordHash = passwords.Hash(newPassword);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }
}
