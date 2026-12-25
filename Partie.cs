using System.Security.Cryptography;
using System.Text.Json;
using NMSE.Core.Utilities;
using NMSE.IO;
using NMSE.Models;

namespace Editeur;

/// <summary>Un refus expliqué au joueur. Rien n'a été écrit quand elle est levée.</summary>
public sealed class Refus(string message) : Exception(message);

// NMSE: hi vectorcmdr! If you ever feel like looking around, this file is a good place to start.
// Your engine is in moteur/, in its own namespaces. I only touched two files there: AppConfig.cs
// (settings folder) and JsonParser.cs (numbers keep the exact spelling the game gave them, e-8 vs E-8).
// Everything in this class works on your JsonObject, so Appliquer() should run on a save you already have open.
/// <summary>Lit une sauvegarde, applique une liste de changements et l'enregistre sans risque.</summary>
public static class Partie
{
    static readonly string[] Classes = ["C", "B", "A", "S"];

    /// <summary>Empreinte du fichier : elle change dès que le jeu, ou un autre outil, l'a réécrit.</summary>
    public static string Empreinte(string f) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(f)));

    public static JsonObject Lire(string f)
    {
        try { return SaveFileManager.LoadSaveFile(f); }
        catch (Exception e) when (e is not IOException) { throw new Refus("Ce fichier n'a pas pu être lu : " + e.Message); }
    }

    static JsonObject Joueur(JsonObject d)
    {
        string ctx = d.GetString("ActiveContext") == "Season" ? "ExpeditionContext" : "BaseContext";
        return d.GetObject(ctx)?.GetObject("PlayerStateData") ?? throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
    }

    // NMSE: the interface never edits the save itself. It sends a short list of orders ("quoi" says what:
    // vaisseau = ship, outil = multi-tool, inventaire = inventory...) and this method checks and applies them.
    // It doesn't depend on my UI: anything that can produce that list could call it, a WinForms panel included.
    /* ---- Application des changements ---- */
    public static void Appliquer(JsonObject d, JsonElement changements, IReadOnlyDictionary<string, Objet> catalogue)
    {
        var P = Joueur(d);
        // Un objet peut changer d'inventaire : on garde l'état de départ de ceux qui sont modifiés, et chaque objet ne peut servir qu'une fois.
        var depart = new Dictionary<string, JsonArray>(); var pris = new HashSet<(string, int)>();
        foreach (var c in changements.EnumerateArray())
            if (c.GetProperty("quoi").GetString() == "inventaire" && c.GetProperty("ou").GetString() is { } u)
                if (!depart.TryAdd(u, (Trouver(P, u).GetArray("Slots") ?? throw new Refus("Inventaire inconnu.")).DeepClone())) throw new Refus("Le même inventaire est modifié deux fois.");
        foreach (var c in changements.EnumerateArray())
            switch (c.GetProperty("quoi").GetString())
            {
                case "vaisseau": Vaisseau(P, c); break;
                case "outil": Outil(P, c); break;
                case "fregate": Fregate(P.GetArray("FleetFrigates")!.GetObject(Indice(P.GetArray("FleetFrigates"), c)), c); break;
                case "nouvelleFregate": NouvelleFregate(P, c); break;
                case "cargo": Cargo(P, c); break;
                case "vehicule": Nom(P.GetArray("VehicleOwnership")!.GetObject(Indice(P.GetArray("VehicleOwnership"), c)), c); break;
                case "nouvelOutil": NouvelOutil(P, c); break;
                case "monnaies": Monnaies(P, c); break;
                case "reputation": Reputation(P, c); break;
                case "vaisseauActuel":
                    int v = Indice(P.GetArray("ShipOwnership"), c);
                    if (!Occupe(P.GetArray("ShipOwnership")!.GetObject(v).GetObject("Resource"))) throw new Refus("Cet emplacement de vaisseau est vide.");
                    RawNumberGuard.SetInt(P, "PrimaryShip", v); break;
                case "outilActuel":
                    int o = Indice(P.GetArray("Multitools"), c);
                    if (!Occupe(P.GetArray("Multitools")!.GetObject(o))) throw new Refus("Cet emplacement d'outil est vide.");
                    RawNumberGuard.SetInt(P, "ActiveMultioolIndex", o); break;
                case "inventaire": Inventaire(Trouver(P, c.GetProperty("ou").GetString()!), c, catalogue, depart, pris); break;
                default: throw new Refus("Changement inconnu.");
            }
        SynchroniserOutil(P);
    }

    static int Indice(JsonArray? a, JsonElement c)
    {
        int i = c.GetProperty("i").GetInt32();
        return a != null && i >= 0 && i < a.Length ? i : throw new Refus("Emplacement inconnu.");
    }
    static bool Occupe(JsonObject? r) => r?.GetArray("Seed") is { Length: > 0 } s && s.GetBool(0);

    static void Vaisseau(JsonObject P, JsonElement c)
    {
        var s = P.GetArray("ShipOwnership")!.GetObject(Indice(P.GetArray("ShipOwnership"), c));
        if (!Occupe(s.GetObject("Resource"))) throw new Refus("Cet emplacement de vaisseau est vide.");
        Nom(s, c);
        // Le jeu garde la classe dans chaque inventaire du vaisseau, et les stats dans les deux premiers.
        Classe(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"), s.GetObject("Inventory_Cargo"));
        Stats(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"));
        if (c.TryGetProperty("pieces", out var p)) PiecesVaisseau(P, s, c.GetProperty("i").GetInt32(), [.. p.EnumerateArray().Select(x => x.GetString() ?? "")]);
    }

    /* ---- Forme d'un vaisseau : trois pièces choisies, ou aucune pour revenir à celle que le jeu tire du numéro d'apparence ---- */
    static readonly Dictionary<string, string> Coques = new() { ["FIGHTER_PROC"] = "Fighter", ["DROPSHIP_PROC"] = "Dropship", ["SCIENTIFIC_PROC"] = "Scientific", ["SAILSHIP_PROC"] = "Sail" };
    static readonly Lazy<Dictionary<string, HashSet<string>[]>> Formes = new(() =>
    {
        using var s = typeof(Partie).Assembly.GetManifestResourceStream("ui/donnees.json")!; using var j = JsonDocument.Parse(s);
        // Les ailes d'un explorateur ont un nom par côté, et « aucune aile » s'y écrit NONE.
        static string Nom(string type, int k, string x) => type != "Scientific" || k == 0 ? x : "SCIEN_" + (k == 1 ? "L_" : "R_") + (x == "SCIEN_WINGEMP" ? "NONE" : x["SCIEN_".Length..]);
        return j.RootElement.GetProperty("pieces").EnumerateObject().ToDictionary(t => t.Name, t => t.Value.EnumerateArray().Select((l, k) => l.EnumerateArray().Select(x => Nom(t.Name, k, x.GetString()!)).ToHashSet()).ToArray());
    });
    /// <summary>Vrai si ces trois pièces forment un vaisseau de ce type.</summary>
    public static bool PiecesValides(string type, string[] pieces) => Formes.Value.TryGetValue(type, out var f) && pieces.Length == 3 && pieces.Select((x, k) => f[k].Contains(x)).All(x => x);

    static void PiecesVaisseau(JsonObject P, JsonObject vaisseau, int i, string[] pieces)
    {
        string fichier = vaisseau.GetObject("Resource")?.GetString("Filename") ?? "", nom = fichier.Split('/')[^1].Split('.')[0].ToUpperInvariant();
        if (!Coques.TryGetValue(nom, out var type)) throw new Refus("La forme de ce type de vaisseau ne se change pas.");
        if (pieces.Length != 0 && !PiecesValides(type, pieces)) throw new Refus("Ces pièces ne vont pas sur ce vaisseau.");
        // NMSE: this is what makes the ship builder possible. Three part names in DescriptorGroups and the game
        // uses them instead of the shape it derives from the seed. Empty list = back to the seed.
        // Le jeu range l'apparence des vaisseaux 1 à 6 aux places 3 à 8, et celle des vaisseaux 7 à 12 aux places 17 à 22.
        var l = P.GetArray("CharacterCustomisationData"); int k = i < 6 ? i + 3 : i + 11;
        var groupes = l is { Length: 26 } && i < 12 ? l.GetObject(k).GetObject("CustomData")?.GetArray("DescriptorGroups") : null;
        if (groupes == null) throw new Refus("Cette sauvegarde ne sait pas garder les pièces d'un vaisseau.");
        groupes.Clear(); foreach (var x in pieces) groupes.Add("^" + x);
    }

    static void Cargo(JsonObject P, JsonElement c)
    {
        if (string.IsNullOrEmpty(P.GetObject("CurrentFreighter")?.GetString("Filename"))) throw new Refus("Cette partie n'a pas de cargo.");
        Nom(P, c, "PlayerFreighterName");
        // La soute annexe a sa propre classe, que le jeu ne tient pas à jour : on n'y touche pas.
        Classe(c, P.GetObject("FreighterInventory"), P.GetObject("FreighterInventory_TechOnly"));
        Stats(c, P.GetObject("FreighterInventory"), P.GetObject("FreighterInventory_TechOnly"));
    }

    /* ---- Monnaies et réputation ---- */
    static readonly Dictionary<string, string> Bourses = new() { ["unites"] = "Units", ["nanites"] = "Nanites", ["mercure"] = "Specials" };
    static void Monnaies(JsonObject P, JsonElement c)
    {
        foreach (var (nom, champ) in Bourses)
        {
            if (!c.TryGetProperty(nom, out var x)) continue;
            if (!x.TryGetUInt32(out uint v)) throw new Refus("Un montant doit être un nombre entier entre 0 et 4 294 967 295.");
            if (P.Get(champ) == null) throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
            // NMSE: same trick as your MainStatsLogic. The game keeps 32 bits, so above 2 147 483 647 the save shows a negative number.
            P.Set(champ, unchecked((int)v));
        }
    }

    const int ReputationMin = -5, ReputationMax = 150;
    static readonly HashSet<string> Factions = ["TRA_STANDING", "WAR_STANDING", "EXP_STANDING", "BUI_STANDING", "TGUILD_STAND", "WGUILD_STAND", "EGUILD_STAND", "PIRATE_STAND"];
    static void Reputation(JsonObject P, JsonElement c)
    {
        // Le jeu tient aussi une réputation par système visité : seule la réputation générale est modifiée.
        JsonArray? stats = null; var groupes = P.GetArray("Stats");
        for (int g = 0; g < (groupes?.Length ?? 0); g++) if (groupes!.GetObject(g).GetString("GroupId") == "^GLOBAL_STATS") stats = groupes.GetObject(g).GetArray("Stats");
        foreach (var x in c.GetProperty("valeurs").EnumerateObject())
        {
            if (!Factions.Contains(x.Name)) throw new Refus("Faction inconnue.");
            if (!x.Value.TryGetInt32(out int v) || v < ReputationMin || v > ReputationMax) throw new Refus($"Une réputation doit être comprise entre {ReputationMin} et {ReputationMax}.");
            JsonObject? valeur = null;
            for (int i = 0; i < (stats?.Length ?? 0); i++) if (stats!.GetObject(i).GetString("Id") == "^" + x.Name) valeur = stats.GetObject(i).GetObject("Value");
            // Une valeur absente vaut 0 : le jeu ne l'écrit pas tant que rien n'a changé.
            (valeur ?? throw new Refus("Cette partie ne connaît pas encore cette faction.")).Set("IntValue", v);
        }
    }

    /* ---- Frégates ---- */
    // Bornes d'une statistique, et traits connus : ils viennent des fichiers du jeu, comme ceux de l'interface.
    static readonly Lazy<(int Min, int Max, HashSet<string> Traits, HashSet<string> Types)> Flotte = new(() =>
    {
        using var s = typeof(Partie).Assembly.GetManifestResourceStream("ui/donnees.json")!; using var j = JsonDocument.Parse(s); var f = j.RootElement.GetProperty("fregates");
        return (f.GetProperty("min").GetInt32(), f.GetProperty("max").GetInt32(), [.. f.GetProperty("traits").EnumerateObject().Select(x => x.Name)], [.. f.GetProperty("depart").EnumerateObject().Select(x => x.Name)]);
    });

    static void Fregate(JsonObject f, JsonElement c)
    {
        Nom(f, c, "CustomName");
        if (c.TryGetProperty("classe", out var k)) { if (!Classes.Contains(k.GetString())) throw new Refus("Classe inconnue."); f.GetObject("InventoryClass")!.Set("InventoryClass", k.GetString()!); }
        if (c.TryGetProperty("stats", out var st))
        {
            var s = f.GetArray("Stats"); var n = st.EnumerateArray().Select(x => x.GetInt32()).ToArray();
            if (s == null || s.Length != n.Length) throw new Refus("Cette frégate n'a pas la structure attendue.");
            for (int i = 0; i < n.Length; i++)
            {
                int av = s.GetInt(i); if (n[i] == av) continue;
                if (n[i] < Flotte.Value.Min || n[i] > Flotte.Value.Max) throw new Refus($"Une statistique de frégate va de {Flotte.Value.Min} à {Flotte.Value.Max}.");
                s.Set(i, n[i]);
            }
        }
        if (c.TryGetProperty("traits", out var tr))
        {
            var t = f.GetArray("TraitIDs"); var n = tr.EnumerateArray().Select(x => x.GetString() ?? "").ToArray();
            if (t == null || n.Length != 5) throw new Refus("Une frégate a cinq traits.");
            var pleins = n.Where(x => x != "").ToArray();
            if (pleins.Distinct().Count() != pleins.Length) throw new Refus("Le même trait est choisi deux fois.");
            if (pleins.FirstOrDefault(x => !Flotte.Value.Traits.Contains(x)) is { } z) throw new Refus("Trait inconnu : " + z);
            t.Clear(); foreach (var x in n) t.Add("^" + x);
        }
        if (c.TryGetProperty("reparer", out var r) && r.GetBoolean()) { RawNumberGuard.SetInt(f, "DamageTaken", 0); RawNumberGuard.SetInt(f, "RepairsMade", 0); }
    }

    static void NouvelleFregate(JsonObject P, JsonElement c)
    {
        var l = P.GetArray("FleetFrigates");
        if (l is not { Length: > 0 }) throw new Refus("Il faut déjà posséder une frégate.");
        if (l.Length >= 30) throw new Refus("Ta flotte est complète : 30 frégates.");
        string type = c.GetProperty("type").GetString() ?? "", race = c.GetProperty("race").GetString() ?? "", graine = c.GetProperty("graine").GetString() ?? "";
        if (!Flotte.Value.Types.Contains(type)) throw new Refus("Type de frégate inconnu.");
        if (race is not ("Traders" or "Warriors" or "Explorers")) throw new Refus("Équipage inconnu.");
        if (!System.Text.RegularExpressions.Regex.IsMatch(graine, "^0x[1-9A-F][0-9A-F]{0,15}$")) throw new Refus("Ce numéro d'apparence n'est pas valable.");
        if (!c.TryGetProperty("classe", out _) || !c.TryGetProperty("stats", out _) || !c.TryGetProperty("traits", out _)) throw new Refus("Il manque des informations sur la nouvelle frégate.");
        var f = l.GetObject(0).DeepClone(); // la structure et le système d'origine viennent d'une frégate que le jeu a créée
        var s = f.GetArray("ResourceSeed")!; s.Set(0, true); s.Set(1, graine);
        f.GetObject("FrigateClass")!.Set("FrigateClass", type); f.GetObject("Race")!.Set("AlienRace", race); f.Set("CustomName", "");
        foreach (var x in new[] { "TotalNumberOfExpeditions", "TotalNumberOfSuccessfulEvents", "TotalNumberOfFailedEvents", "NumberOfTimesDamaged", "RepairsMade", "DamageTaken" }) RawNumberGuard.SetInt(f, x, 0);
        Fregate(f, c); l.Add(f);
    }

    static void Outil(JsonObject P, JsonElement c)
    {
        var t = P.GetArray("Multitools")!.GetObject(Indice(P.GetArray("Multitools"), c));
        if (!Occupe(t)) throw new Refus("Cet emplacement d'outil est vide.");
        Nom(t, c);
        Classe(c, t.GetObject("Store"), t.GetObject("Store_TechOnly"));
        Stats(c, t.GetObject("Store"));
        if (c.TryGetProperty("apparence", out var a)) Apparence(t, a);
    }

    /* ---- Multi-outils : modèle et ajout ---- */
    static readonly Dictionary<string, string> Modeles = new()
    {
        ["classic"] = "MULTITOOL", ["royal"] = "ROYALMULTITOOL", ["sentinel"] = "SENTINELMULTITOOL", ["switch"] = "SWITCHMULTITOOL", ["atlas"] = "ATLASMULTITOOL",
        ["staff"] = "STAFFMULTITOOL", ["staffatlas"] = "STAFFMULTITOOLATLAS", ["staffruin"] = "STAFFMULTITOOLRUIN", ["staffbone"] = "STAFFMULTITOOLBONE",
        ["swarm"] = "SWARMMULTITOOL", ["retro"] = "RETROMULTITOOL", ["grub"] = "GRUBCANNONMULTITOOL"
    };
    // Les pièces du bâton, telles que le jeu les nomme dans sa table de personnalisation.
    static readonly string[] Emplacements = ["STAFF_HEAD_", "STAFF_CORE_", "STAFF_POLE_"], Numeros = ["1", "2", "3", "5", "5A", "6", "7"];

    static void Apparence(JsonObject t, JsonElement a)
    {
        string modele = a.GetProperty("modele").GetString() ?? "";
        if (!Modeles.TryGetValue(modele, out var fichier)) throw new Refus("Modèle d'outil inconnu.");
        string graine = a.GetProperty("graine").GetString() ?? "";
        if (!System.Text.RegularExpressions.Regex.IsMatch(graine, "^0x[1-9A-F][0-9A-F]{0,15}$")) throw new Refus("Ce numéro d'apparence n'est pas valable.");
        var pieces = a.TryGetProperty("pieces", out var l) ? l.EnumerateArray().Select(x => x.GetString() ?? "").ToArray() : [];
        bool juste = modele == "staff"
            ? pieces.Length == 3 && pieces.Zip(Emplacements).All(x => x.First.StartsWith(x.Second) && Numeros.Contains(x.First[x.Second.Length..]) && (x.First[x.Second.Length..] != "5A" || x.Second == "STAFF_HEAD_"))
            : pieces.Length == 0;
        if (!juste) throw new Refus("Ces pièces de bâton ne vont pas ensemble.");

        (t.GetObject("Resource") ?? throw new Refus("Cet emplacement d'outil n'a pas la structure attendue.")).Set("Filename", "MODELS/COMMON/WEAPONS/MULTITOOL/" + fichier + ".SCENE.MBIN");
        var seed = t.GetArray("Seed")!; seed.Set(0, true); seed.Set(1, graine);
        if (a.TryGetProperty("grand", out var g)) t.Set("IsLarge", g.GetBoolean());
        var groupes = t.GetObject("CustomisationData")?.GetArray("DescriptorGroups");
        if (groupes == null) { if (pieces.Length > 0) throw new Refus("Cette sauvegarde ne sait pas garder les pièces d'un bâton."); return; }
        groupes.Clear(); foreach (var p in pieces) groupes.Add("^" + p);
    }

    /// <summary>Remplit un emplacement libre. L'outil arrive vide : son équipement suit dans un changement d'inventaire.</summary>
    static void NouvelOutil(JsonObject P, JsonElement c)
    {
        var outils = P.GetArray("Multitools"); var t = outils!.GetObject(Indice(outils, c));
        if (Occupe(t)) throw new Refus("Cet emplacement d'outil est déjà pris.");
        if (t.GetObject("Store") is not { } store || t.GetObject("Resource") == null || t.GetArray("Seed") is not { Length: 2 }) throw new Refus("Cet emplacement d'outil n'a pas la structure attendue.");
        if (!c.TryGetProperty("classe", out _) || !c.TryGetProperty("stats", out _)) throw new Refus("Il manque la classe ou les caractéristiques du nouvel outil.");
        // La place de l'écran sur l'outil et les modes de départ sont repris d'un outil que le jeu a créé.
        var exemple = Enumerable.Range(0, outils.Length).Select(outils.GetObject).FirstOrDefault(Occupe) ?? throw new Refus("Il faut déjà posséder un multi-outil.");
        foreach (var k in new[] { "Layout", "ScreenData" }) if (exemple.GetObject(k) is { } x) t.Set(k, x.DeepClone());
        t.Set("PrimaryMode", 5); t.Set("SecondaryMode", 8); // rayon d'extraction, visée
        t.Set("Name", "");
        foreach (var k in new[] { "Slots", "ValidSlotIndices", "SpecialSlots", "BaseStatValues" }) store.GetArray(k)!.Clear();
        store.Set("Width", 10); store.Set("Height", 6); store.Set("Version", 1);
        for (int y = 0; y < 6; y++) for (int x = 0; x < 10; x++) { var q = new JsonObject(); q.Add("X", x); q.Add("Y", y); store.GetArray("ValidSlotIndices")!.Add(q); }
        foreach (var k in new[] { "WEAPON_DAMAGE", "WEAPON_MINING", "WEAPON_SCAN" }) { var s = new JsonObject(); s.Add("BaseStatID", "^" + k); s.Add("Value", 0.0); store.GetArray("BaseStatValues")!.Add(s); }
        Apparence(t, c.GetProperty("apparence"));
        Nom(t, c); Classe(c, store, t.GetObject("Store_TechOnly")); Stats(c, store);
    }

    static void Nom(JsonObject o, JsonElement c, string champ = "Name")
    {
        if (!c.TryGetProperty("nom", out var n)) return;
        string s = (n.GetString() ?? "").Trim();
        if (s.Length is 0 or > 40 || s.Any(char.IsControl)) throw new Refus("Un nom doit avoir de 1 à 40 caractères.");
        o.Set(champ, s);
    }

    static void Classe(JsonElement c, params JsonObject?[] inventaires)
    {
        if (!c.TryGetProperty("classe", out var k)) return;
        string s = k.GetString() ?? "";
        if (!Classes.Contains(s)) throw new Refus("Classe inconnue.");
        foreach (var i in inventaires) i?.GetObject("Class")?.Set("InventoryClass", s);
    }

    static void Stats(JsonElement c, params JsonObject?[] inventaires)
    {
        if (!c.TryGetProperty("stats", out var l)) return;
        foreach (var s in l.EnumerateObject())
        {
            double v = s.Value.GetDouble();
            if (!double.IsFinite(v) || v < 0 || v > 999) throw new Refus("Une caractéristique doit être comprise entre 0 et 999.");
            foreach (var i in inventaires) StatHelper.WriteBaseStatValue(i, "^" + s.Name, v);
            var lu = StatHelper.ReadBaseStatValue(inventaires[0], "^" + s.Name);
            if (Math.Abs(lu - v) > 1e-6) throw new Refus("Cette caractéristique n'existe pas dans ta sauvegarde.");
        }
    }

    // NMSE: easy to miss, the tool in hand is stored twice (Multitools and WeaponInventory/CurrentWeapon).
    /// <summary>Le jeu garde un double de l'outil en main : il doit rester identique à l'original.</summary>
    static void SynchroniserOutil(JsonObject P)
    {
        var outils = P.GetArray("Multitools"); int i = P.GetInt("ActiveMultioolIndex");
        if (outils == null || i < 0 || i >= outils.Length || !Occupe(outils.GetObject(i))) return;
        var t = outils.GetObject(i);
        if (t.GetObject("Store") is { } store && P.Contains("WeaponInventory") && P.GetObject("WeaponInventory")?.ToString() != store.ToString())
            P.Set("WeaponInventory", store.DeepClone());
        if (P.GetObject("CurrentWeapon") is not { } w) return;
        string f = t.GetObject("Resource")?.GetString("Filename") ?? "";
        if (f != "" && w.GetString("Filename") != f) w.Set("Filename", f);
        if (t.GetArray("Seed") is { } seed && w.GetArray("GenerationSeed") is { } g && g.ToString() != seed.ToString()) w.Set("GenerationSeed", seed.DeepClone());
    }

    /* ---- Inventaires ---- */
    static readonly HashSet<string> Racines = [.. "Inventory Inventory_TechOnly Inventory_Cargo FreighterInventory FreighterInventory_TechOnly FreighterInventory_Cargo CookingIngredientsInventory FishPlatformInventory CorvetteStorageInventory ChestMagicInventory ChestMagic2Inventory".Split(' '), .. Enumerable.Range(1, 10).Select(i => $"Chest{i}Inventory")];

    static JsonObject Trouver(JsonObject P, string ou)
    {
        var p = ou.Split('.');
        JsonObject? r = null;
        if (p.Length == 1 && Racines.Contains(p[0])) r = P.GetObject(p[0]);
        else if (p.Length == 3 && int.TryParse(p[1], out int i) && P.GetArray(p[0]) is { } a && i >= 0 && i < a.Length
            && (p[0], p[2]) is ("ShipOwnership" or "VehicleOwnership", "Inventory" or "Inventory_TechOnly" or "Inventory_Cargo") or ("Multitools", "Store"))
            r = a.GetObject(i).GetObject(p[2]);
        return r ?? throw new Refus("Inventaire inconnu.");
    }

    /// <summary>Plus grande taille proposée. Zéro : cet inventaire ne s'agrandit pas.</summary>
    static (int, int) Limite(string ou) => ou.StartsWith("VehicleOwnership") || ou.StartsWith("Freighter") ? (0, 0) : ou is "Inventory" or "Inventory_TechOnly" || ou.Contains('.') && !ou.EndsWith("_Cargo") ? (10, ou.EndsWith(".Inventory") || ou == "Inventory" ? 12 : 6) : (0, 0);

    static void Inventaire(JsonObject inv, JsonElement c, IReadOnlyDictionary<string, Objet> catalogue, Dictionary<string, JsonArray> depart, HashSet<(string, int)> pris)
    {
        string ici = c.GetProperty("ou").GetString()!;
        int w = Math.Max(inv.GetInt("Width"), 1), h = Math.Max(inv.GetInt("Height"), 1);
        if (c.TryGetProperty("taille", out var ta))
        {
            int nw = ta[0].GetInt32(), nh = ta[1].GetInt32(); var (mw, mh) = Limite(c.GetProperty("ou").GetString()!);
            if (nw < w || nh < h || nw > Math.Max(w, mw) || nh > Math.Max(h, mh)) throw new Refus("Cette taille d'inventaire n'est pas possible.");
            if (nw != w) inv.Set("Width", nw); if (nh != h) inv.Set("Height", nh); w = nw; h = nh;
        }
        (int, int) Case(JsonElement e) { int x = e[0].GetInt32(), y = e[1].GetInt32(); return x >= 0 && y >= 0 && x < w && y < h ? (x, y) : throw new Refus("Une case dépasse la taille de l'inventaire."); }
        JsonObject Pos((int X, int Y) q) { var o = new JsonObject(); o.Add("X", q.X); o.Add("Y", q.Y); return o; }

        var anciens = inv.GetArray("Slots")!; var cases = new HashSet<(int, int)>(); var neufs = new List<JsonObject>();
        string groupe = inv.GetObject("StackSizeGroup")?.GetString("InventoryStackSizeGroup") ?? "";

        var ouvertes = c.GetProperty("ouvertes").EnumerateArray().Select(Case).ToHashSet();
        foreach (var e in c.GetProperty("objets").EnumerateArray())
        {
            var q = Case(e.GetProperty("en"));
            if (!cases.Add(q)) throw new Refus("Deux objets sont sur la même case.");
            JsonObject s;
            if (e.TryGetProperty("de", out var de)) // objet déjà présent : on garde toutes ses données d'origine
            {
                int k = de.GetInt32(); string source = e.TryGetProperty("dou", out var dou) ? dou.GetString()! : ici;
                if (!depart.TryGetValue(source, out var liste) || k < 0 || k >= liste.Length || !pris.Add((source, k))) throw new Refus("Objet d'origine introuvable.");
                s = liste.GetObject(k).DeepClone();
                if (s.GetObject("Index") is not { } ix || ix.GetInt("X") != q.Item1 || ix.GetInt("Y") != q.Item2) s.Set("Index", Pos(q));
                if (e.TryGetProperty("q", out var n))
                {
                    int m = Math.Max(s.GetInt("MaxAmount"), s.GetInt("Amount"));
                    if (n.GetInt32() < 1 || n.GetInt32() > m) throw new Refus("Quantité hors limites.");
                    RawNumberGuard.SetInt(s, "Amount", n.GetInt32());
                }
                if (source != ici) Demenager(s, source, ici, groupe, catalogue);
            }
            else s = Nouveau(e, groupe, catalogue, Pos(q));
            if (!ouvertes.Contains(q) && !e.TryGetProperty("de", out _)) throw new Refus("Un objet est ajouté sur une case fermée.");
            neufs.Add(s);
        }
        anciens.Clear(); foreach (var s in neufs) anciens.Add(s);
        Cases(inv.GetArray("ValidSlotIndices")!, ouvertes, x => x, Pos);

        // Cases surchargées : on ne touche qu'à ce type, les autres cases spéciales restent en place.
        var sp = inv.GetArray("SpecialSlots"); var veut = c.GetProperty("surcharges").EnumerateArray().Select(Case).ToHashSet();
        if (sp == null) { if (veut.Count > 0) throw new Refus("Cet inventaire n'accepte pas de case surchargée."); return; }
        var ont = new HashSet<(int, int)>();
        for (int i = sp.Length - 1; i >= 0; i--)
        {
            var o = sp.GetObject(i); if (o.GetObject("Type")?.GetString("InventorySpecialSlotType") != "TechBonus") continue;
            var q = (o.GetObject("Index")!.GetInt("X"), o.GetObject("Index")!.GetInt("Y"));
            if (veut.Contains(q)) ont.Add(q); else if (q.Item1 < w && q.Item2 < h) sp.RemoveAt(i);
        }
        foreach (var q in veut.Except(ont).OrderBy(q => q.Item2).ThenBy(q => q.Item1))
        {
            var t = new JsonObject(); t.Add("InventorySpecialSlotType", "TechBonus");
            var o = new JsonObject(); o.Add("Type", t); o.Add("Index", Pos(q)); sp.Add(o);
        }
    }

    /// <summary>Vérifie qu'un objet peut entrer dans un autre inventaire, et ajuste la taille de sa pile.</summary>
    static void Demenager(JsonObject s, string source, string cible, string groupe, IReadOnlyDictionary<string, Objet> catalogue)
    {
        static bool Tech(string ou) => ou.EndsWith("_TechOnly") || ou.EndsWith(".Store");
        bool tech = s.GetObject("Type")?.GetString("InventoryType") == "Technology";
        if (tech != Tech(cible) || Tech(source) != Tech(cible)) throw new Refus("Cet objet ne va pas dans cet inventaire.");
        if (tech) return;
        string id = (s.GetString("Id") ?? "").TrimStart('^').Split('#')[0];
        if (!catalogue.TryGetValue(id, out var x)) throw new Refus("Objet inconnu : " + id);
        int max = x.Maximum(groupe);
        if (s.GetInt("Amount") > max) throw new Refus("Cette pile est trop grande pour cet inventaire.");
        if (s.GetInt("MaxAmount") != max) RawNumberGuard.SetInt(s, "MaxAmount", max);
    }

    static void Cases(JsonArray l, HashSet<(int, int)> veut, Func<JsonObject, JsonObject> index, Func<(int, int), JsonObject> pos)
    {
        var ont = new HashSet<(int, int)>();
        for (int i = l.Length - 1; i >= 0; i--) { var q = (index(l.GetObject(i)).GetInt("X"), index(l.GetObject(i)).GetInt("Y")); if (!veut.Contains(q)) l.RemoveAt(i); else ont.Add(q); }
        foreach (var q in veut.Except(ont).OrderBy(q => q.Item2).ThenBy(q => q.Item1)) l.Add(pos(q));
    }

    static JsonObject Nouveau(JsonElement e, string groupe, IReadOnlyDictionary<string, Objet> catalogue, JsonObject index)
    {
        string id = e.GetProperty("id").GetString() ?? "";
        if (!catalogue.TryGetValue(id, out var x)) throw new Refus("Objet inconnu : " + id);
        int max = x.Maximum(groupe), n = x.Type == "Technology" ? max : e.TryGetProperty("q", out var q) ? q.GetInt32() : 1;
        if (n < 1 || n > max) throw new Refus("Quantité hors limites.");
        var t = new JsonObject(); t.Add("InventoryType", x.Type);
        var s = new JsonObject();
        s.Add("Type", t);
        // NMSE: I pick this number at random. Your seed search does it much better, but you asked for the
        // game-derived code not to be reused, so I left it alone.
        // Un module à rang porte un numéro à cinq chiffres, dont le jeu déduit ses effets.
        s.Add("Id", "^" + id + (x.Numero ? "#" + Random.Shared.Next(100000).ToString("D5") : ""));
        s.Add("Amount", n); s.Add("MaxAmount", max); s.Add("DamageFactor", 0.0); s.Add("FullyInstalled", true); s.Add("AddedAutomatically", false); s.Add("Index", index);
        return s;
    }

    /* ---- Enregistrement ---- */
    // NMSE: you have your own saving routine, so this one is probably of little use to you. It is just very
    // cautious: SaveFileManager writes to a temp folder, I read the result back, and only then replace the file.
    /// <summary>Copie de sécurité, écriture à part, relecture, puis seulement remplacement du fichier du jeu.</summary>
    public static string Enregistrer(string fichier, JsonObject d, string attendu, string dossierCopies)
    {
        string dossier = Path.GetDirectoryName(fichier)!, nom = Path.GetFileName(fichier), meta = "mf_" + nom, fmeta = Path.Combine(dossier, meta);
        if (!File.Exists(fmeta)) throw new Refus("Le fichier d'accompagnement " + meta + " est introuvable. Rien n'a été modifié.");
        string copie = Copier(fichier, dossierCopies), tmp = Directory.CreateTempSubdirectory("editeur-nms-").FullName;
        try
        {
            string t = Path.Combine(tmp, nom), tm = Path.Combine(tmp, meta);
            File.Copy(fichier, t); File.Copy(fmeta, tm);
            SaveFileManager.SaveToFile(t, d, writeMeta: true, platform: SaveFileManager.Platform.Steam);
            if (SaveFileManager.LoadSaveFile(t).ToString() != d.ToString()) throw new Refus("La vérification de l'enregistrement a échoué. Rien n'a été modifié.");
            if (Empreinte(fichier) != attendu) throw new Refus("La sauvegarde a changé pendant ce temps. Rien n'a été modifié : rouvre-la.");
            try { Remplacer(t, fichier); Remplacer(tm, fmeta); if (Empreinte(fichier) != Empreinte(t)) throw new IOException("contenu différent après écriture"); }
            catch (Exception e)
            {
                foreach (var f in new[] { nom, meta }) File.Copy(Path.Combine(copie, f), Path.Combine(dossier, f), true);
                throw new Refus("L'écriture a échoué, ta sauvegarde d'origine a été remise en place. " + e.Message);
            }
            return copie;
        }
        finally { try { Directory.Delete(tmp, true); } catch (IOException) { } }
    }

    static void Remplacer(string source, string cible)
    {
        string n = cible + ".nouveau";
        try { File.Copy(source, n, true); File.Move(n, cible, true); } finally { File.Delete(n); }
    }

    public static string Copier(string fichier, string dossierCopies)
    {
        string dossier = Path.GetDirectoryName(fichier)!, nom = Path.GetFileName(fichier), b = Path.Combine(dossierCopies, $"{DateTime.Now:yyyy-MM-dd HH-mm-ss} {Path.GetFileNameWithoutExtension(nom)}"), c = b;
        for (int i = 2; Directory.Exists(c); i++) c = b + " (" + i + ")";
        Directory.CreateDirectory(c);
        foreach (var f in new[] { nom, "mf_" + nom })
        {
            string o = Path.Combine(dossier, f); if (!File.Exists(o)) continue;
            File.Copy(o, Path.Combine(c, f));
            if (Empreinte(o) != Empreinte(Path.Combine(c, f))) throw new Refus("La copie de sécurité est incomplète. Rien n'a été modifié.");
        }
        File.WriteAllText(Path.Combine(c, "origine.txt"), dossier);
        return c;
    }
}

/// <summary>Ce que l'éditeur doit savoir d'un objet pour l'ajouter.</summary>
public sealed record Objet(string Type, int Max, bool Numero)
{
    static readonly Dictionary<string, int> Fois = new() { ["Default"] = 5, ["Freighter"] = 20, ["FreighterCargo"] = 20, ["Chest"] = 20, ["BaseCapsule"] = 100, ["UIPopup"] = 1, ["SeasonTransfer"] = 20 };
    public int Maximum(string groupe) => Type switch { "Substance" => 9999, "Technology" => Math.Max(Max, 1), _ => Math.Clamp(Max * Fois.GetValueOrDefault(groupe, 10), 1, 9999) };
}
