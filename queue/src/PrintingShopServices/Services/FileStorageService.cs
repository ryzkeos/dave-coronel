using Microsoft.Extensions.Options;
using PrintingShopServices.Models;

namespace PrintingShopServices.Services;

public sealed class FileStorageService
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".tif", ".tiff", ".eps", ".ai", ".psd", ".zip"
    };

    private readonly string _uploadRoot;
    private readonly long _maxFileSizeBytes;

    public FileStorageService(IOptions<StorageOptions> options, IWebHostEnvironment environment)
    {
        _maxFileSizeBytes = options.Value.MaxFileSizeBytes;
        var configuredPath = options.Value.UploadPath;
        _uploadRoot = Path.IsPathRooted(configuredPath)
            ? configuredPath
            : Path.Combine(environment.ContentRootPath, configuredPath);
        Directory.CreateDirectory(_uploadRoot);
    }

    public async Task<string> SaveAsync(UploadedFile file, CancellationToken cancellationToken = default)
    {
        if (file.Length <= 0)
        {
            throw new DomainException("The Selected File Is Empty.");
        }

        if (file.Length > _maxFileSizeBytes)
        {
            throw new DomainException($"The File Must Be Smaller Than {_maxFileSizeBytes / 1_048_576} MB.");
        }

        var safeOriginalName = Path.GetFileName(file.FileName).Trim();
        if (string.IsNullOrWhiteSpace(safeOriginalName))
        {
            throw new DomainException("The Selected File Does Not Have A Valid Name.");
        }

        var extension = Path.GetExtension(safeOriginalName);
        if (!AllowedExtensions.Contains(extension))
        {
            throw new DomainException("This File Type Is Not Supported. Upload A PDF, Image, EPS, AI, PSD, Or ZIP File.");
        }

        var storedFileName = $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var destinationPath = Path.Combine(_uploadRoot, storedFileName);

        try
        {
            await using (var output = new FileStream(
                             destinationPath,
                             FileMode.CreateNew,
                             FileAccess.Write,
                             FileShare.None,
                             131_072,
                             useAsync: true))
            {
                await file.Content.CopyToAsync(output, cancellationToken);
            }

            var actualLength = new FileInfo(destinationPath).Length;
            if (actualLength <= 0 || actualLength > _maxFileSizeBytes)
            {
                throw new DomainException("The Uploaded File Size Is Not Valid.");
            }

            if (!HasValidSignature(destinationPath, extension))
            {
                throw new DomainException("The File Contents Do Not Match The Selected File Type.");
            }

            return storedFileName;
        }
        catch
        {
            TryDelete(destinationPath);
            throw;
        }
    }

    public string GetFilePath(string storedFileName)
    {
        var safeName = Path.GetFileName(storedFileName);
        var path = Path.Combine(_uploadRoot, safeName);
        if (!File.Exists(path))
        {
            throw new FileNotFoundException("The Stored File Could Not Be Found.");
        }

        return path;
    }

    public void Delete(string storedFileName)
    {
        if (string.IsNullOrWhiteSpace(storedFileName))
        {
            return;
        }

        TryDelete(Path.Combine(_uploadRoot, Path.GetFileName(storedFileName)));
    }

    private static bool HasValidSignature(string path, string extension)
    {
        using var stream = File.OpenRead(path);
        Span<byte> header = stackalloc byte[12];
        var count = stream.Read(header);
        var bytes = header[..count];

        return extension.ToLowerInvariant() switch
        {
            ".pdf" => bytes.StartsWith("%PDF"u8),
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
            ".zip" => bytes.Length >= 2 && bytes[0] == 0x50 && bytes[1] == 0x4B,
            ".eps" => bytes.StartsWith("%!PS"u8),
            _ => true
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
}
