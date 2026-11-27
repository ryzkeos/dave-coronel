using Microsoft.Extensions.Options;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class AvatarStorageService
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png", ".jpg", ".jpeg", ".webp"
    };

    private readonly string _avatarRoot;
    private readonly long _maxFileSizeBytes;

    public AvatarStorageService(IOptions<StorageOptions> options, IWebHostEnvironment environment)
    {
        _maxFileSizeBytes = options.Value.MaxAvatarSizeBytes;
        var configuredPath = options.Value.AvatarPath;
        _avatarRoot = Path.IsPathRooted(configuredPath)
            ? configuredPath
            : Path.Combine(environment.ContentRootPath, configuredPath);
        Directory.CreateDirectory(_avatarRoot);
    }

    public async Task<AvatarFile> SaveAsync(
        int userId,
        UploadedFile file,
        CancellationToken cancellationToken = default)
    {
        if (file.Length <= 0)
        {
            throw new DomainException("The Selected Avatar Is Empty.");
        }

        if (file.Length > _maxFileSizeBytes)
        {
            throw new DomainException($"The Avatar Must Be Smaller Than {_maxFileSizeBytes / 1_048_576} MB.");
        }

        var extension = Path.GetExtension(Path.GetFileName(file.FileName)).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension))
        {
            throw new DomainException("The Avatar Must Be A PNG, JPG, JPEG, Or WebP Image.");
        }

        var expectedContentType = GetContentType(extension);
        if (!string.Equals(file.ContentType, expectedContentType, StringComparison.OrdinalIgnoreCase))
        {
            throw new DomainException("The Avatar Content Type Does Not Match The Selected File.");
        }

        var temporaryPath = Path.Combine(_avatarRoot, $"user-{userId}.{Guid.NewGuid():N}.tmp");
        var finalPath = Path.Combine(_avatarRoot, $"user-{userId}{extension}");

        try
        {
            await using (var output = new FileStream(
                             temporaryPath,
                             FileMode.CreateNew,
                             FileAccess.Write,
                             FileShare.None,
                             131_072,
                             useAsync: true))
            {
                await file.Content.CopyToAsync(output, cancellationToken);
            }

            var actualLength = new FileInfo(temporaryPath).Length;
            if (actualLength <= 0 || actualLength > _maxFileSizeBytes)
            {
                throw new DomainException("The Avatar File Size Is Not Valid.");
            }

            if (!HasValidSignature(temporaryPath, extension))
            {
                throw new DomainException("The Avatar Contents Do Not Match The Selected File Type.");
            }

            foreach (var existingPath in EnumerateAvatarPaths(userId))
            {
                if (!string.Equals(existingPath, finalPath, StringComparison.OrdinalIgnoreCase))
                {
                    File.Delete(existingPath);
                }
            }

            File.Move(temporaryPath, finalPath, overwrite: true);
            return new AvatarFile(Path.GetFileName(finalPath), expectedContentType, finalPath);
        }
        catch
        {
            TryDelete(temporaryPath);
            throw;
        }
    }

    public AvatarFile? GetAvatar(int userId)
    {
        var path = EnumerateAvatarPaths(userId)
            .OrderByDescending(File.GetLastWriteTimeUtc)
            .FirstOrDefault();
        if (path is null)
        {
            return null;
        }

        var extension = Path.GetExtension(path).ToLowerInvariant();
        return new AvatarFile(Path.GetFileName(path), GetContentType(extension), path);
    }

    public bool HasAvatar(int userId) => EnumerateAvatarPaths(userId).Any();

    public void DeleteAvatar(int userId)
    {
        foreach (var path in EnumerateAvatarPaths(userId))
        {
            TryDelete(path);
        }
    }

    private IEnumerable<string> EnumerateAvatarPaths(int userId)
    {
        var prefix = $"user-{userId}.";
        return Directory.EnumerateFiles(_avatarRoot, $"{prefix}*")
            .Where(path =>
            {
                var extension = Path.GetExtension(path).ToLowerInvariant();
                return AllowedExtensions.Contains(extension);
            });
    }

    private static string GetContentType(string extension) => extension switch
    {
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".webp" => "image/webp",
        _ => "application/octet-stream"
    };

    private static bool HasValidSignature(string path, string extension)
    {
        using var stream = File.OpenRead(path);
        Span<byte> header = stackalloc byte[12];
        var count = stream.Read(header);
        var bytes = header[..count];

        return extension switch
        {
            ".png" => bytes.Length >= 8
                      && bytes[0] == 0x89
                      && bytes[1] == 0x50
                      && bytes[2] == 0x4E
                      && bytes[3] == 0x47
                      && bytes[4] == 0x0D
                      && bytes[5] == 0x0A
                      && bytes[6] == 0x1A
                      && bytes[7] == 0x0A,
            ".jpg" or ".jpeg" => bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
            ".webp" => bytes.Length >= 12 && bytes[..4].SequenceEqual("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8),
            _ => false
        };
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
        catch
        {
            // The original operation should retain its actionable error.
        }
    }

    public sealed record AvatarFile(string FileName, string ContentType, string Path);
}
