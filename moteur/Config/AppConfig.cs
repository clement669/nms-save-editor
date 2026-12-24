namespace NMSE.Config;

/// <summary>Remplace la configuration de NMSE : l'éditeur gère lui-même ses copies de sécurité.</summary>
public sealed class AppConfig
{
    public static AppConfig Instance { get; } = new();
    public string? BackupDirectory => null;
}
