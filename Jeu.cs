using System.Buffers.Binary;
using System.Text.RegularExpressions;

namespace Editeur;

/// <summary>Ce que l'éditeur lit dans le dossier du jeu installé, sans jamais y écrire.</summary>
static partial class Jeu
{
    /// <summary>Nombre de pièces à partir duquel le jeu met en garde, dans ses propres fichiers (version 7.16).</summary>
    const int Repere = 100;
    const string Reglages = "GCBUILDABLESHIPGLOBALS";
    // Début du fichier d'origine : s'il change, la place du nombre a pu changer aussi, et on ne le lit pas.
    static readonly byte[] Entete = Convert.FromHexString("cccccccccccccccce40c0000f1b324ca2ead31af2405ca78");
    const int Place = 1160;

    /// <summary>Le repère du jeu, ou celui du mod actif qui le change, avec le nom de ce mod.</summary>
    // NMSE: mods are loose files under GAMEDATA/MODS, so there's no need to open the game's .pak archives for this.
    public static (int Nombre, string? Mod) Corvette(string? dossier)
    {
        try
        {
            if ((dossier ?? Trouver()) is not { } jeu || Path.Combine(jeu, "GAMEDATA", "MODS") is var mods && !Directory.Exists(mods)) return (Repere, null);
            string f = Path.Combine(jeu, "Binaries", "SETTINGS", "GCMODSETTINGS.MXML"), etat = File.Exists(f) ? File.ReadAllText(f) : "";
            if (etat.Contains("name=\"DisableAllMods\" value=\"true\"", StringComparison.OrdinalIgnoreCase)) return (Repere, null);
            var coupes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (Match m in Mod().Matches(etat)) if (m.Groups[2].Value.Equals("false", StringComparison.OrdinalIgnoreCase)) coupes.Add(m.Groups[1].Value);
            foreach (var d in Directory.GetDirectories(mods).Where(d => !coupes.Contains(Path.GetFileName(d))).Order(StringComparer.OrdinalIgnoreCase))
                foreach (var x in Directory.EnumerateFiles(d, Reglages + "*", new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true, MatchCasing = MatchCasing.CaseInsensitive }))
                    if (Lire(x) is { } n) return (n, Path.GetFileName(d));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
        return (Repere, null);
    }

    static int? Lire(string f)
    {
        if (new FileInfo(f).Length > 4 << 20) return null;
        int n = 0;
        if (f.EndsWith(".MBIN", StringComparison.OrdinalIgnoreCase))
        {
            var o = File.ReadAllBytes(f);
            if (o.Length >= Place + 4 && o.AsSpan(0, Entete.Length).SequenceEqual(Entete)) n = BinaryPrimitives.ReadInt32LittleEndian(o.AsSpan(Place));
        }
        else if (Nombre().Match(File.ReadAllText(f)) is { Success: true } m) int.TryParse(m.Groups[1].Value, out n);
        return n is > 0 and < 100000 ? n : null;
    }

    /// <summary>Le dossier du jeu, dans l'une des bibliothèques Steam.</summary>
    static string? Trouver()
    {
        if (!OperatingSystem.IsWindows()) return null;
        var l = new List<string>();
        foreach (var s in new[] { Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam", "SteamPath", null) as string, @"C:\Program Files (x86)\Steam" })
        {
            if (string.IsNullOrEmpty(s)) continue;
            l.Add(s); string v = Path.Combine(s, "steamapps", "libraryfolders.vdf");
            if (File.Exists(v)) foreach (Match m in Bibliotheque().Matches(File.ReadAllText(v))) l.Add(m.Groups[1].Value.Replace(@"\\", @"\"));
        }
        return l.Select(x => Path.Combine(x, "steamapps", "common", "No Man's Sky")).FirstOrDefault(x => Directory.Exists(Path.Combine(x, "GAMEDATA")));
    }

    [GeneratedRegex("name=\"ComplexityLimitWarning\"\\s+value=\"(\\d+)\"", RegexOptions.IgnoreCase)] private static partial Regex Nombre();
    [GeneratedRegex("<Property name=\"Data\" value=\"GcModSettingsInfo\".*?<Property name=\"Name\" value=\"([^\"]*)\".*?<Property name=\"Enabled\" value=\"(\\w+)\"", RegexOptions.Singleline)] private static partial Regex Mod();
    [GeneratedRegex("\"path\"\\s+\"([^\"]+)\"")] private static partial Regex Bibliotheque();
}
