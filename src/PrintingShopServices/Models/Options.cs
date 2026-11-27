namespace PrintingShopServices.Models;

public sealed class StorageOptions
{
    public string UploadPath { get; set; } = "App_Data/uploads";
    public string AvatarPath { get; set; } = "App_Data/avatars";
    public long MaxFileSizeBytes { get; set; } = 26_214_400;
    public long MaxAvatarSizeBytes { get; set; } = 2_097_152;
}
