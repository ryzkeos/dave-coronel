using Microsoft.AspNetCore.Identity;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class PasswordService
{
    private readonly PasswordHasher<AppUser> _hasher = new();

    public string Hash(string password)
    {
        ValidatePassword(password);
        return _hasher.HashPassword(new AppUser(), password);
    }

    public string HashWithoutRules(string password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
        {
            throw new DomainException("Password Must Be At Least 8 Characters Long.");
        }

        return _hasher.HashPassword(new AppUser(), password);
    }

    public bool Verify(AppUser user, string password)
    {
        if (string.IsNullOrEmpty(user.PasswordHash) || string.IsNullOrEmpty(password))
        {
            return false;
        }

        return _hasher.VerifyHashedPassword(user, user.PasswordHash, password) is not PasswordVerificationResult.Failed;
    }

    public static void ValidatePassword(string password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
        {
            throw new DomainException("Password Must Be At Least 8 Characters Long.");
        }

        if (!password.Any(char.IsUpper) || !password.Any(char.IsLower) || !password.Any(char.IsDigit))
        {
            throw new DomainException("Password Must Include An Uppercase Letter, A Lowercase Letter, And A Number.");
        }
    }
}
