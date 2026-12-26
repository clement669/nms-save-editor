using System.Diagnostics;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Editeur;

/// <summary>Cherche une version plus récente sur GitHub, la contrôle, puis remplace les fichiers de l'application.</summary>
public static partial class MiseAJour
{
    const string Depot = "clement669/nms-save-editor";
    const long Limite = 250L << 20;
    public static string Version { get; } = typeof(MiseAJour).Assembly.GetName().Version!.ToString(3);

    public sealed record Derniere(string Version, string Notes, bool Nouvelle, string Url, string Empreinte, long Taille);

    // Les essais remplacent GitHub par un serveur local. Toute autre adresse est ignorée.
    static readonly string? Essai = Environment.GetEnvironmentVariable("EDITEUR_ESSAI_MAJ") is { } e && e.StartsWith("http://127.0.0.1:") ? e : null;
    static string Api => Essai ?? "https://api.github.com";
    static string Telechargements => (Essai ?? "https://github.com") + "/" + Depot + "/releases/download/";

    [GeneratedRegex(@"^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})$")] private static partial Regex Numero();
    // Le .exe est accepté sous ses deux noms, pour pouvoir le renommer dans une version future.
    // Seuls ces fichiers sont remplacés : l'archive ne peut rien écrire ailleurs.
    [GeneratedRegex(@"^((?:Starwright|EditeurSauvegardeNMS)\.exe|LISEZMOI\.md|LICENSE|donnees/[a-z-]+\.zip)$")] private static partial Regex Permis();
    static Version? Lire(string s) => Numero().IsMatch(s) ? System.Version.Parse(s.TrimStart('v')) : null;

    static HttpClient Client(TimeSpan delai) { var c = new HttpClient { Timeout = delai }; c.DefaultRequestHeaders.UserAgent.ParseAdd("EditeurSauvegardeNMS/" + Version); return c; }

    public static async Task<Derniere> Chercher()
    {
        using var c = Client(TimeSpan.FromSeconds(10)); c.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        try
        {
            using var r = await c.GetAsync($"{Api}/repos/{Depot}/releases/latest");
            if (r.StatusCode == System.Net.HttpStatusCode.NotFound) return new(Version, "", false, "", "", 0); // rien de publié
            if (!r.IsSuccessStatusCode) throw new Refus("GitHub ne répond pas correctement pour l'instant (" + (int)r.StatusCode + "). Réessaie plus tard.");
            using var j = JsonDocument.Parse(await r.Content.ReadAsStringAsync()); var o = j.RootElement;
            string tag = o.GetProperty("tag_name").GetString() ?? ""; var v = Lire(tag) ?? throw new Refus("La dernière version publiée a un numéro illisible.");
            foreach (var a in o.GetProperty("assets").EnumerateArray())
            {
                string url = a.GetProperty("browser_download_url").GetString() ?? "", empreinte = a.TryGetProperty("digest", out var d) ? d.GetString() ?? "" : "";
                if (url.StartsWith(Telechargements) && url.EndsWith(".zip"))
                    return new(v.ToString(3), o.TryGetProperty("body", out var n) ? n.GetString() ?? "" : "", v > System.Version.Parse(Version), url, empreinte, a.GetProperty("size").GetInt64());
            }
            return new(v.ToString(3), "", false, "", "", 0);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException or KeyNotFoundException) { throw new Refus("Impossible de joindre GitHub. Vérifie ta connexion, puis réessaie."); }
    }

    /// <summary>Télécharge et met en place la dernière version. En cas d'échec, les fichiers d'origine reviennent.</summary>
    public static async Task Installer()
    {
        var m = await Chercher();
        if (!m.Nouvelle) throw new Refus("Tu as déjà la dernière version.");
        if (!m.Empreinte.StartsWith("sha256:") || m.Taille is <= 0 or > Limite) throw new Refus("Cette version ne peut pas être contrôlée. Rien n'a été installé.");
        byte[] zip;
        try { using var c = Client(TimeSpan.FromMinutes(15)); c.MaxResponseContentBufferSize = Limite; zip = await c.GetByteArrayAsync(m.Url); }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException) { throw new Refus("Le téléchargement s'est interrompu. Rien n'a été installé."); }
        if (zip.Length != m.Taille || !Convert.ToHexString(SHA256.HashData(zip)).Equals(m.Empreinte[7..], StringComparison.OrdinalIgnoreCase)) throw new Refus("Le fichier reçu est différent de celui publié. Rien n'a été installé.");

        string dossier = AppContext.BaseDirectory, neuf = Path.Combine(dossier, "nouvelle-version"); var faits = new List<(string Cible, bool Avant)>();
        try
        {
            if (Directory.Exists(neuf)) Directory.Delete(neuf, true);
            var noms = new List<string>();
            using (var z = new ZipArchive(new MemoryStream(zip)))
                foreach (var x in z.Entries.Where(x => Permis().IsMatch(x.FullName)))
                {
                    string f = Path.Combine(neuf, x.FullName); Directory.CreateDirectory(Path.GetDirectoryName(f)!); x.ExtractToFile(f); noms.Add(x.FullName);
                }
            if (noms.Count(x => x.EndsWith(".exe")) != 1 || !noms.Any(x => x.StartsWith("donnees/"))) throw new Refus("L'archive publiée est incomplète. Rien n'a été installé.");
            ToutCharger();
            // Windows laisse renommer une application ouverte, mais pas la remplacer.
            foreach (var n in noms)
            {
                string cible = n.EndsWith(".exe") ? Environment.ProcessPath! : Path.Combine(dossier, n); Directory.CreateDirectory(Path.GetDirectoryName(cible)!);
                File.Delete(cible + ".ancien"); bool avant = File.Exists(cible);
                if (avant) File.Move(cible, cible + ".ancien");
                faits.Add((cible, avant)); File.Move(Path.Combine(neuf, n), cible);
                if (n.EndsWith(".exe") && !OperatingSystem.IsWindows()) File.SetUnixFileMode(cible, (UnixFileMode)0b111_101_101);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or InvalidDataException)
        {
            foreach (var (cible, avant) in Enumerable.Reverse(faits)) { File.Delete(cible); if (avant) File.Move(cible + ".ancien", cible); }
            throw new Refus("Windows n'a pas laissé remplacer les fichiers. Rien n'a changé. Déplace l'éditeur dans un dossier à toi, puis réessaie. (" + e.Message + ")");
        }
        finally { try { if (Directory.Exists(neuf)) Directory.Delete(neuf, true); } catch (IOException) { } }
    }

    /// <summary>L'application lit ses bibliothèques dans son propre fichier, au besoin : il faut les avoir toutes avant de le remplacer.</summary>
    static void ToutCharger()
    {
        var vus = new HashSet<string>(); var reste = new Queue<System.Reflection.Assembly>(AppDomain.CurrentDomain.GetAssemblies());
        while (reste.TryDequeue(out var a))
            foreach (var r in a.GetReferencedAssemblies())
                if (vus.Add(r.Name!)) try { reste.Enqueue(System.Reflection.Assembly.Load(r)); } catch (Exception e) when (e is IOException or BadImageFormatException) { } // bibliothèque retirée, car inutile
    }

    /// <summary>Lance la nouvelle version à la même adresse : la fenêtre ouverte n'a plus qu'à se recharger.</summary>
    public static void Relancer(int port, string cle, string[] args, bool propre)
    {
        var p = new ProcessStartInfo(Environment.ProcessPath!) { UseShellExecute = false };
        foreach (var a in args.Where((a, i) => a is not ("--port" or "--cle") && (i == 0 || args[i - 1] is not ("--port" or "--cle")))) p.ArgumentList.Add(a);
        // Notre fenêtre se ferme avec l'ancienne version : la nouvelle ouvre la sienne. Celle d'Edge reste et se recharge.
        if (!propre && !args.Contains("--sans-fenetre")) p.ArgumentList.Add("--sans-fenetre");
        p.ArgumentList.Add("--port"); p.ArgumentList.Add(port.ToString());
        p.Environment["EDITEUR_CLE"] = cle; p.Environment["EDITEUR_ATTENDRE"] = Environment.ProcessId.ToString();
        Process.Start(p)!.Dispose();
    }

    /// <summary>Au démarrage : attend la fin de l'ancienne version, puis efface ses fichiers.</summary>
    public static void Reprendre()
    {
        if (int.TryParse(Environment.GetEnvironmentVariable("EDITEUR_ATTENDRE"), out int id))
            try { using var p = Process.GetProcessById(id); p.WaitForExit(15000); } catch (ArgumentException) { }
        _ = Task.Run(async () =>
        {
            for (int i = 0; i < 10; i++)
            {
                var l = Directory.GetFiles(AppContext.BaseDirectory, "*.ancien").Concat(Directory.Exists(Path.Combine(AppContext.BaseDirectory, "donnees")) ? Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, "donnees"), "*.ancien") : []).ToList();
                foreach (var f in l) try { File.Delete(f); l = [.. l.Where(x => x != f)]; } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
                if (l.Count == 0) return; await Task.Delay(1000);
            }
        });
    }
}
