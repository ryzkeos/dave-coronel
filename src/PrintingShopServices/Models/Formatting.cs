using System.Globalization;

namespace PrintingShopServices.Models;

public static class Formatting
{
    public static string Money(int cents) => $"PHP {MoneyAmount(cents)}";

    public static string MoneyAmount(int cents) =>
        (cents / 100m).ToString("0.00", CultureInfo.InvariantCulture);

    public static string FileSize(long bytes)
    {
        if (bytes < 1024)
        {
            return $"{bytes} B";
        }

        if (bytes < 1_048_576)
        {
            return $"{(bytes / 1024d).ToString("0.0", CultureInfo.InvariantCulture)} KB";
        }

        return $"{(bytes / 1_048_576d).ToString("0.0", CultureInfo.InvariantCulture)} MB";
    }
}
