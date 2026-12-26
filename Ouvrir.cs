using System.Diagnostics;
using System.Text.RegularExpressions;

namespace Editeur;

/// <summary>Ouvre une adresse dans le navigateur du joueur, ou dans Steam. La page ne donne qu'un nom : les adresses sont toutes ici.</summary>
static partial class Ouvrir
{
    const string Steam = "275850"; // No Man's Sky, sur Steam
    static readonly Dictionary<string, string> Adresses = new()
    {
        ["nexus"] = "https://www.nexusmods.com/nomanssky",
        ["wiki"] = "https://nomanssky.fandom.com/wiki/",
        ["steam"] = "https://store.steampowered.com/app/" + Steam + "/",
        ["nouveautes"] = "https://www.nomanssky.com/release-log/",
        ["coordonnees"] = "https://www.reddit.com/r/NMSCoordinateExchange/",
        ["assistant"] = "https://app.nmsassistant.com/",
    };

    public static string Lien(string nom, string page)
    {
        if (!Adresses.TryGetValue(nom, out var a) || page != "" && (nom != "wiki" || !Page().IsMatch(page))) throw new Refus("Lien inconnu.");
        if (nom == "steam" && SteamInstalle()) a = "steam://store/" + Steam;
        return Aller(a + page);
    }

    public static string Partir()
    {
        if (OperatingSystem.IsWindows() && !SteamInstalle()) throw new Refus("Steam est introuvable sur ce PC. Lance le jeu comme d'habitude.");
        return Aller("steam://rungameid/" + Steam);
    }

    static bool SteamInstalle()
    {
        if (!OperatingSystem.IsWindows()) return false;
        using var k = Microsoft.Win32.Registry.ClassesRoot.OpenSubKey(@"steam\shell\open\command"); return k != null;
    }

    static string Aller(string a)
    {
        if (OperatingSystem.IsWindows())
            try { Process.Start(new ProcessStartInfo(a) { UseShellExecute = true })?.Dispose(); }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { throw new Refus("Windows n'a pas pu ouvrir ce lien."); }
        return a;
    }

    [GeneratedRegex("^[A-Za-z_-]{1,60}$")] private static partial Regex Page();
}
