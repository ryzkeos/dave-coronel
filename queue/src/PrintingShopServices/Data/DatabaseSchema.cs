using Microsoft.EntityFrameworkCore;
using PrintingShopServices.Models;

namespace PrintingShopServices.Data;

public static class DatabaseSchema
{
    public static async Task EnsureOrderClaimColumnAsync(
        AppDbContext db,
        CancellationToken cancellationToken = default)
    {
        try
        {
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Orders ADD COLUMN ClaimedAt TEXT NULL;", cancellationToken);
        }
        catch (Microsoft.Data.Sqlite.SqliteException ex) when (ex.SqliteErrorCode == 1)
        {
            // Column already exists (SQLite error code 1 = SQLITE_ERROR for duplicate column)
        }
    }
}
