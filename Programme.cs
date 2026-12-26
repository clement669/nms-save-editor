using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Editeur;
using NMSE.Data;
using NMSE.IO;
using NMSE.Models;

MiseAJour.Reprendre(); Liaison.Noter();

// --- Préparation -------------------------------------------------------------
string? Option(string n) { int i = Array.IndexOf(args, n); return i >= 0 && i + 1 < args.Length ? args[i + 1] : null; }
static Stream Ressource(string n) => typeof(Partie).Assembly.GetManifestResourceStream(n) ?? throw new FileNotFoundException(n);

var mapper = new JsonNameMapper(); using (var m = Ressource("mapping.json")) mapper.Load(m);
JsonParser.SetDefaultMapper(mapper);

Dictionary<string, Objet> catalogue;
using (var c = Ressource("ui/catalogue.json"))
    catalogue = JsonDocument.Parse(c).RootElement.EnumerateObject().ToDictionary(p => p.Name, p => new Objet(p.Value[3].GetString() switch { "S" => "Substance", "T" => "Technology", _ => "Product" }, p.Value[4].GetInt32(), p.Value[5].GetInt32() == 1));

string copies = Option("--copies") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Éditeur de sauvegarde NMS", "Copies de sécurité");
var dossiers = Option("--dossier") is { } un ? [un] : SaveFileManager.FindDefaultSaveDirectories();
string cle = Option("--cle") ?? (Environment.GetEnvironmentVariable("EDITEUR_CLE") is { Length: >= 20 } k0 ? k0 : null) ?? Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
var verrou = new object();

// Enregistrer avec le jeu ouvert, depuis l'écran titre : le joueur l'autorise (choix gardé dans ce fichier), et la page confirme à chaque écriture qu'elle l'a averti.
string jeuOuvert = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(copies))!, "jeu-ouvert.txt");
bool EcranTitre(JsonElement q) => File.Exists(jeuOuvert) && q.TryGetProperty("ecranTitre", out var v) && v.ValueKind == JsonValueKind.True;

// save.hg et save2.hg = partie 1, save3.hg et save4.hg = partie 2, etc.
static int Numero(string f) { string n = Path.GetFileNameWithoutExtension(f)[4..]; return n == "" ? 1 : int.TryParse(n, out int i) ? i : 0; }
List<string> Fichiers() => [.. dossiers.Where(Directory.Exists).SelectMany(d => Directory.GetFiles(d, "save*.hg")).Where(f => Numero(f) > 0).OrderByDescending(File.GetLastWriteTimeUtc)];
string Fichier(string? id) => Fichiers().Find(f => Id(f) == id) ?? throw new Refus("Cette sauvegarde n'existe plus.");
static string Id(string f) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(f)))[..16];
static bool JeuOuvert() { var l = Process.GetProcessesByName("NMS"); foreach (var p in l) p.Dispose(); return l.Length > 0; }

// --- Petit serveur, joignable depuis ce PC seulement ---------------------------
var b = WebApplication.CreateSlimBuilder(new WebApplicationOptions { Args = [] });
b.Logging.ClearProviders();
b.WebHost.ConfigureKestrel(k => { k.Listen(System.Net.IPAddress.Loopback, int.Parse(Option("--port") ?? "0")); k.Limits.MaxRequestBodySize = 8 << 20; });
var app = b.Build();
DateTime vu = DateTime.UtcNow; int ouvertes = 0; bool propre = false; // propre : l'éditeur a sa propre fenêtre

app.Use(async (x, suite) =>
{
    // Une page web ouverte ailleurs ne doit pas pouvoir parler à l'éditeur : adresse exacte, et clé secrète pour toute donnée.
    var h = x.Request.Host; vu = DateTime.UtcNow;
    if (h.Host != "127.0.0.1" || h.Port != x.Connection.LocalPort) { x.Response.StatusCode = 403; return; }
    if (x.Request.Path.StartsWithSegments("/api") && !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes((string?)x.Request.Headers["X-Cle"] ?? ""), Encoding.UTF8.GetBytes(cle))) { x.Response.StatusCode = 403; return; }
    x.Response.Headers.ContentSecurityPolicy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
    x.Response.Headers.XContentTypeOptions = "nosniff"; x.Response.Headers["Referrer-Policy"] = "no-referrer"; x.Response.Headers.CacheControl = "no-store";
    try { await suite(); }
    catch (Exception e) when (!x.Response.HasStarted)
    {
        x.Response.StatusCode = 409; x.Response.ContentType = "application/json; charset=utf-8";
        string t = e switch { Refus => e.Message, UnauthorizedAccessException or IOException => "Windows a refusé l'accès au fichier : " + e.Message, _ => "Demande incomprise, rien n'a été modifié. (" + e.Message + ")" };
        await x.Response.WriteAsync("{\"erreur\":" + Texte(t) + "}");
    }
});
static string Texte(string s) => "\"" + JsonEncodedText.Encode(s) + "\"";
static IResult Json(string s) => Results.Text(s, "application/json", Encoding.UTF8);

// NMSE: the bridge between the page in ui/ and the C# side, nothing more. If you ever want this interface in NMSE,
// these few routes are all it talks to: list the saves, read one, send the orders back, restore a backup.
app.MapGet("/api/parties", () => Json("{\"jeu\":" + (JeuOuvert() ? "true" : "false") + ",\"libre\":" + (File.Exists(jeuOuvert) ? "true" : "false") + ",\"copies\":" + Texte(copies) + ",\"dossiers\":" + dossiers.Count(Directory.Exists) + ",\"parties\":[" + string.Join(",", Fichiers().Select(f =>
    $"{{\"id\":\"{Id(f)}\",\"fichier\":{Texte(Path.GetFileName(f))},\"numero\":{Numero(f)},\"date\":{new DateTimeOffset(File.GetLastWriteTimeUtc(f)).ToUnixTimeMilliseconds()},\"nom\":{Texte(NomDe(f))}}}")) + "]}"));
static string NomDe(string f) { try { return SaveFileManager.DetectSaveNameFast(f); } catch (Exception) { return ""; } }

app.MapGet("/api/partie/{id}", (string id) =>
{
    string f = Fichier(id), e = Partie.Empreinte(f); var d = Partie.Lire(f);
    if (Partie.Empreinte(f) != e) throw new Refus("Le jeu est en train d'enregistrer. Réessaie dans un instant.");
    // Le moteur garde les accents sous forme d'octets UTF-8 : Latin-1 les restitue tels quels.
    return Results.Bytes(Encoding.Latin1.GetBytes("{\"empreinte\":\"" + e + "\",\"donnees\":" + d.ToDisplayString() + "}"), "application/json; charset=utf-8");
});

app.MapPost("/api/partie/{id}", async (string id, HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body); var j = q.RootElement;
    lock (verrou)
    {
        if (JeuOuvert() && !EcranTitre(j)) throw new Refus("No Man's Sky est ouvert. Ferme le jeu, puis enregistre.");
        string f = Fichier(id), e = j.GetProperty("empreinte").GetString()!;
        if (Partie.Empreinte(f) != e) throw new Refus("Le jeu a modifié cette sauvegarde depuis son ouverture. Rouvre-la avant de la changer.");
        var d = Partie.Lire(f);
        Partie.Appliquer(d, j.GetProperty("changements"), catalogue);
        return Json("{\"copie\":" + Texte(Partie.Enregistrer(f, d, e, copies)) + "}");
    }
});

string? dossierJeu = Option("--jeu");
app.MapGet("/api/repere-corvette", () => { var (n, mod) = Jeu.Corvette(dossierJeu); return Json($"{{\"nombre\":{n},\"mod\":{(mod == null ? "null" : Texte(mod))}}}"); });

app.MapGet("/api/copies", () => Json("[" + string.Join(",", Copies().Select(c => $"{{\"nom\":{Texte(Path.GetFileName(c))},\"fichier\":{Texte(Path.GetFileName(Directory.GetFiles(c, "save*.hg")[0]))}}}")) + "]"));
// Le contenu d'une copie, en lecture seule, pour dire au joueur ce qui la distingue de sa partie.
app.MapGet("/api/copies/{nom}", (string nom) =>
{
    string c = Copies().Find(x => Path.GetFileName(x) == nom) ?? throw new Refus("Cette copie n'existe plus.");
    return Results.Bytes(Encoding.Latin1.GetBytes("{\"donnees\":" + Partie.Lire(Directory.GetFiles(c, "save*.hg")[0]).ToDisplayString() + "}"), "application/json; charset=utf-8");
});
List<string> Copies() => !Directory.Exists(copies) ? [] : [.. Directory.GetDirectories(copies).Where(c => Directory.GetFiles(c, "save*.hg").Length == 1 && File.Exists(Path.Combine(c, "origine.txt"))).OrderByDescending(c => Path.GetFileName(c), StringComparer.Ordinal)];
app.MapPost("/api/copies", async (HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body); string n = q.RootElement.GetProperty("nom").GetString()!;
    lock (verrou)
    {
        if (JeuOuvert() && !EcranTitre(q.RootElement)) throw new Refus("No Man's Sky est ouvert. Ferme le jeu, puis réessaie.");
        string c = Copies().Find(x => Path.GetFileName(x) == n) ?? throw new Refus("Cette copie n'existe plus."), s = Directory.GetFiles(c, "save*.hg")[0], nom = Path.GetFileName(s);
        string dossier = File.ReadAllText(Path.Combine(c, "origine.txt")).Trim();
        if (!dossiers.Any(x => Path.GetFullPath(x) == Path.GetFullPath(dossier)) || !Directory.Exists(dossier)) throw new Refus("Le dossier d'origine de cette copie est introuvable.");
        Partie.Lire(s);
        string cible = Path.Combine(dossier, nom); if (File.Exists(cible)) Partie.Copier(cible, copies);
        foreach (var x in new[] { nom, "mf_" + nom }) if (File.Exists(Path.Combine(c, x))) { File.Copy(Path.Combine(c, x), Path.Combine(dossier, x), true); File.SetLastWriteTimeUtc(Path.Combine(dossier, x), DateTime.UtcNow); }
        return Json("{\"id\":\"" + Id(cible) + "\"}");
    }
});
// Pièces indiquées par le joueur pour l'aperçu d'un vaisseau : rangées à part, jamais dans la sauvegarde.
string vues = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(copies))!, "apercus.json");
Dictionary<string, string[]> Vues()
{
    var l = new Dictionary<string, string[]>();
    try { if (File.Exists(vues)) using (var q = JsonDocument.Parse(File.ReadAllText(vues))) foreach (var x in q.RootElement.EnumerateObject()) l[x.Name] = [.. x.Value.EnumerateArray().Select(y => y.GetString() ?? "")]; }
    catch (Exception e) when (e is System.Text.Json.JsonException or IOException or InvalidOperationException) { l.Clear(); }
    return l;
}
static string EnJson(Dictionary<string, string[]> l) => "{" + string.Join(",", l.Select(x => Texte(x.Key) + ":[" + string.Join(",", x.Value.Select(Texte)) + "]")) + "}";
// NMSE: I haven't found how the game turns a seed into ship parts. If you have, I'd love to know! Until then the player
// can say which parts a ship has, just for the preview. It goes in a small file next to the backups, never in the save.
app.MapGet("/api/apercus", () => Json(EnJson(Vues())));
app.MapPost("/api/apercus", async (HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body); var j = q.RootElement;
    string graine = j.GetProperty("graine").GetString() ?? "", type = j.GetProperty("type").GetString() ?? ""; string[] pieces = [.. j.GetProperty("pieces").EnumerateArray().Select(x => x.GetString() ?? "")];
    if (!System.Text.RegularExpressions.Regex.IsMatch(graine, "^0x[0-9A-Fa-f]{1,16}$") || !Partie.PiecesValides(type, pieces)) throw new Refus("Ces pièces ne vont pas sur ce vaisseau.");
    lock (verrou) { var l = Vues(); l[graine] = pieces; Directory.CreateDirectory(Path.GetDirectoryName(vues)!); File.WriteAllText(vues, EnJson(l)); return Json(EnJson(l)); }
});
// La page garde cette connexion ouverte : quand la fenêtre se ferme, l'éditeur s'arrête.
// Langue choisie par le joueur. Vide : la page prend celle de Windows.
string langue = Path.Combine(Path.GetDirectoryName(vues)!, "langue.txt");
app.MapGet("/api/langue", () => Json("{\"langue\":" + Texte(File.Exists(langue) ? File.ReadAllText(langue).Trim() : "") + "}"));
app.MapPost("/api/langue", async (HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body); string l = q.RootElement.GetProperty("langue").GetString() ?? "";
    if (!System.Text.RegularExpressions.Regex.IsMatch(l, "^[a-z]{2}(-[A-Z0-9]{2,3})?$")) throw new Refus("Langue inconnue.");
    Directory.CreateDirectory(Path.GetDirectoryName(langue)!); File.WriteAllText(langue, l); return Json("{}");
});
// Thème choisi par le joueur. Vide ou « auto » : celui de Windows.
string theme = Path.Combine(Path.GetDirectoryName(vues)!, "theme.txt");
app.MapGet("/api/theme", () => Json("{\"theme\":" + Texte(File.Exists(theme) ? File.ReadAllText(theme).Trim() : "") + "}"));
app.MapPost("/api/theme", async (HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body); string t = q.RootElement.GetProperty("theme").GetString() ?? "";
    if (t is not ("auto" or "clair" or "sombre")) throw new Refus("Thème inconnu.");
    Directory.CreateDirectory(Path.GetDirectoryName(theme)!); File.WriteAllText(theme, t); return Json("{}");
});
// Raccourcis épinglés sur l'accueil. Sans fichier lisible, la page propose les siens. On ne garde que des textes courts, sous des noms connus.
string raccourcis = Path.Combine(Path.GetDirectoryName(vues)!, "raccourcis.json");
static string? Raccourcis(JsonElement liste)
{
    if (liste.ValueKind != JsonValueKind.Array || liste.GetArrayLength() > 300) return null;
    var l = new List<string>();
    foreach (var x in liste.EnumerateArray())
    {
        if (x.ValueKind != JsonValueKind.Object) return null;
        var c = new List<string>();
        foreach (var y in x.EnumerateObject())
        {
            if (y.Name is not ("p" or "l" or "m" or "g" or "s" or "nom" or "ic" or "co") || y.Value.ValueKind != JsonValueKind.String || y.Value.GetString()!.Length > 120) return null;
            c.Add(Texte(y.Name) + ":" + Texte(y.Value.GetString()!));
        }
        l.Add("{" + string.Join(",", c) + "}");
    }
    return "[" + string.Join(",", l) + "]";
}
app.MapGet("/api/raccourcis", () =>
{
    string? l = null;
    try { if (File.Exists(raccourcis)) using (var q = JsonDocument.Parse(File.ReadAllText(raccourcis))) l = Raccourcis(q.RootElement); } catch (Exception e) when (e is System.Text.Json.JsonException or IOException) { }
    return Json("{\"liste\":" + (l ?? "null") + "}");
});
app.MapPost("/api/raccourcis", async (HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body); string l = Raccourcis(q.RootElement.GetProperty("liste")) ?? throw new Refus("Ces raccourcis ne peuvent pas être gardés.");
    lock (verrou) { Directory.CreateDirectory(Path.GetDirectoryName(raccourcis)!); File.WriteAllText(raccourcis, l); }
    return Json("{}");
});
app.MapPost("/api/jeu-ouvert", async (HttpRequest r) =>
{
    using var q = await JsonDocument.ParseAsync(r.Body);
    if (q.RootElement.GetProperty("libre").GetBoolean()) { Directory.CreateDirectory(Path.GetDirectoryName(jeuOuvert)!); File.WriteAllText(jeuOuvert, "oui"); } else File.Delete(jeuOuvert);
    return Json("{}");
});
app.MapGet("/api/version", async () =>
{
    var m = await MiseAJour.Chercher();
    return Json($"{{\"actuelle\":\"{MiseAJour.Version}\",\"derniere\":\"{m.Version}\",\"nouvelle\":{(m.Nouvelle ? "true" : "false")},\"taille\":{m.Taille},\"notes\":{Texte(m.Notes)}}}");
});
app.MapPost("/api/outil-mods", () => { lock (verrou) return Json("{\"etat\":\"" + Liaison.Ouvrir() + "\"}"); });
app.MapGet("/api/ici", () => Json($"{{\"actuelle\":\"{MiseAJour.Version}\"}}"));
app.MapPost("/api/version", async (HttpContext x) =>
{
    await MiseAJour.Installer(); MiseAJour.Relancer(x.Connection.LocalPort, cle, args, propre);
    _ = Task.Run(async () => { await Task.Delay(700); Environment.Exit(0); }); return Json("{}");
});

app.MapGet("/api/presence", async (HttpContext x) => { Interlocked.Increment(ref ouvertes); try { await x.Response.WriteAsync("\n"); await x.Response.Body.FlushAsync(); await Task.Delay(-1, x.RequestAborted); } catch (OperationCanceledException) { } finally { Interlocked.Decrement(ref ouvertes); vu = DateTime.UtcNow; } });

string donnees = Path.Combine(AppContext.BaseDirectory, "donnees");
// Nom de chaque fichier → paquet .zip qui le contient. Chaque lecture rouvre son paquet : plusieurs peuvent avoir lieu en même temps.
var aPart = new Dictionary<string, string>();
if (Directory.Exists(donnees)) foreach (var z in Directory.GetFiles(donnees, "*.zip")) using (var zip = System.IO.Compression.ZipFile.OpenRead(z)) foreach (var x in zip.Entries) aPart[x.FullName] = z;
MemoryStream? Extraire(string nom)
{
    if (!aPart.TryGetValue(nom, out var z) || !File.Exists(z)) return null;
    using var zip = System.IO.Compression.ZipFile.OpenRead(z); using var x = zip.GetEntry(nom)!.Open();
    var m = new MemoryStream(); x.CopyTo(m); m.Position = 0; return m;
}
app.MapGet("/{**p}", (string? p) =>
{
    p = string.IsNullOrEmpty(p) ? "index.html" : p; Stream? s = typeof(Partie).Assembly.GetManifestResourceStream("ui/" + p);
    // Les modèles 3D et les icônes, volumineux, sont rangés à côté de l'application.
    s ??= Extraire(p);
    return s == null ? Results.NotFound() : Results.Stream(s, Path.GetExtension(p) switch { ".html" => "text/html; charset=utf-8", ".js" => "text/javascript; charset=utf-8", ".css" => "text/css; charset=utf-8", ".json" => "application/json", ".webp" => "image/webp", ".ico" => "image/x-icon", ".woff2" => "font/woff2", _ => "application/octet-stream" });
});

app.Start();
string adresse = app.Urls.First() + "/#" + cle;
bool FenetrePropre()
{
#if FENETRE
    if (!args.Contains("--edge")) propre = Fenetre.Ouvrir(adresse, app.Lifetime.StopApplication);
#endif
    return propre;
}
if (args.Contains("--sans-fenetre")) Console.WriteLine(adresse); else if (!FenetrePropre()) FenetreEdge(adresse);
if (!propre && !args.Contains("--rester")) _ = Task.Run(async () => { while (true) { await Task.Delay(2000); if (Volatile.Read(ref ouvertes) == 0 && DateTime.UtcNow - vu > TimeSpan.FromSeconds(20)) app.Lifetime.StopApplication(); } });
app.WaitForShutdown();

// Sans WebView2, on passe par Edge : il est présent sur tout Windows récent et sait ouvrir une page dans une fenêtre simple, sans barre d'adresse.
static void FenetreEdge(string url)
{
    foreach (var d in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles })
    {
        string e = Path.Combine(Environment.GetFolderPath(d), "Microsoft", "Edge", "Application", "msedge.exe");
        if (File.Exists(e)) { Process.Start(new ProcessStartInfo(e) { ArgumentList = { "--app=" + url, "--window-size=1440,960" }, UseShellExecute = false }); return; }
    }
    Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
}
