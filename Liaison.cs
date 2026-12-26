using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace Editeur;

// NMSE: this only links the editor to my other tool, the mod settings menu. You can leave this file out.
/// <summary>
/// La liaison avec l'outil de réglage des mods. Au démarrage, chaque outil note où il se trouve dans un petit fichier d'un dossier commun ;
/// l'autre n'a plus qu'à le lire. Les fichiers portent le rôle des outils, pas leur nom ni celui de leur programme, qui peuvent changer.
/// </summary>
static class Liaison
{
    const string Moi = "save-editor.txt", Mods = "mod-settings.txt";
    static DateTime lance;

    /// <summary>Commun aux deux outils : ne pas le renommer. Hors de Windows, seulement pour les essais.</summary>
    static string? Dossier => OperatingSystem.IsWindows() ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NMS Tools") : Environment.GetEnvironmentVariable("EDITEUR_ESSAI_LIAISON");

    public static void Noter()
    {
        if (Dossier is not { Length: > 0 } d || Environment.ProcessPath is not { } moi) return;
        try { Directory.CreateDirectory(d); File.WriteAllText(Path.Combine(d, Moi), moi); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    /// <summary>Le programme de l'autre outil, s'il est toujours là où il l'a noté.</summary>
    static string? Trouver()
    {
        try
        {
            if (Dossier is not { Length: > 0 } d || Path.Combine(d, Mods) is var f && !File.Exists(f)) return null;
            string exe = File.ReadAllText(f, Encoding.UTF8).Trim();
            return Path.IsPathFullyQualified(exe) && exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && File.Exists(exe) ? exe : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }

    /// <summary>Ramène l'outil devant s'il est ouvert, le lance sinon. Rend « devant », « lance » ou « absent ».</summary>
    public static string Ouvrir()
    {
        if (Trouver() is not { } exe) return "absent";
        if (OperatingSystem.IsWindows() && Montrer(exe)) return "devant";
        if (DateTime.UtcNow - lance < TimeSpan.FromSeconds(8)) return "lance"; // il est en train de s'ouvrir
        var p = new ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(exe)! };
        foreach (var k in p.Environment.Keys.Where(k => k.StartsWith("EDITEUR_", StringComparison.OrdinalIgnoreCase)).ToList()) p.Environment.Remove(k); // nos variables de redémarrage ne le regardent pas
        try { Process.Start(p)?.Dispose(); } catch (System.ComponentModel.Win32Exception e) { throw new Refus("Windows n'a pas pu ouvrir l'outil de réglage des mods. (" + e.Message + ")"); }
        lance = DateTime.UtcNow; return "lance";
    }

    static bool Montrer(string exe)
    {
        bool trouve = false;
        foreach (var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(exe)))
            using (p)
                try
                {
                    if (trouve || p.MainWindowHandle is var h && h == 0 || !string.Equals(p.MainModule?.FileName, exe, StringComparison.OrdinalIgnoreCase)) continue;
                    if (IsIconic(h)) ShowWindowAsync(h, 9);
                    SetForegroundWindow(h); trouve = true;
                }
                catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { } // fermé entre-temps
        return trouve;
    }
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
}
