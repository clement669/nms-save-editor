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
        // Un vaisseau ou un outil supprimé peut encore donner ce qu'il contenait à un autre inventaire.
        foreach (var c in changements.EnumerateArray())
            foreach (var u in c.GetProperty("quoi").GetString() switch { "supprimerVaisseau" => new[] { "Inventory", "Inventory_TechOnly", "Inventory_Cargo" }.Select(x => $"ShipOwnership.{Indice(P.GetArray("ShipOwnership"), c)}.{x}"), "supprimerOutil" => [$"Multitools.{Indice(P.GetArray("Multitools"), c)}.Store"], _ => [] })
                if (!depart.TryAdd(u, (Trouver(P, u).GetArray("Slots") ?? throw new Refus("Inventaire inconnu.")).DeepClone())) throw new Refus("Un élément est à la fois modifié et supprimé.");
        var fregatesParties = new SortedSet<int>(); var destinationsParties = new SortedSet<int>();
        foreach (var c in changements.EnumerateArray())
            switch (c.GetProperty("quoi").GetString())
            {
                case "vaisseau": Vaisseau(P, c); break;
                case "outil": Outil(P, c); break;
                case "fregate": Fregate(P.GetArray("FleetFrigates")!.GetObject(Indice(P.GetArray("FleetFrigates"), c)), c); break;
                case "nouvelleFregate": NouvelleFregate(P, c); break;
                case "supprimerFregate": fregatesParties.Add(Indice(P.GetArray("FleetFrigates"), c)); break;
                case "supprimerVaisseau": SupprimerVaisseau(P, Indice(P.GetArray("ShipOwnership"), c)); break;
                case "supprimerOutil": SupprimerOutil(P, Indice(P.GetArray("Multitools"), c)); break;
                case "pilote": Pilote(P, c); break;
                case "cargo": Cargo(P, c); break;
                case "vehicule": Nom(P.GetArray("VehicleOwnership")!.GetObject(Indice(P.GetArray("VehicleOwnership"), c)), c); break;
                case "nouvelOutil": NouvelOutil(P, c); break;
                case "monnaies": Monnaies(P, c); break;
                case "reputation": Reputation(P, c); break;
                case "reputationSysteme": ReputationSysteme(P, c); break;
                case "connaissances": Connaissances(P, c); break;
                case "mission": Mission(P, c); break;
                case "etapes": Etapes(P, c); break;
                case "recompenses": Recompenses(P, c); break;
                case "apparence": Personnage(P, c); break;
                case "titre": Titre(P, c); break;
                case "placesCompagnons": PlacesCompagnons(P, c); break;
                case "compagnon": Compagnon(P, c); break;
                case "supprimerCompagnon": SupprimerCompagnon(P, c); break;
                case "colonie": Colonie(d, P, c); break;
                case "base": Base(P, c); break;
                case "teleporteur": Destination(P, c).Set("IsFavourite", c.GetProperty("favori").GetBoolean()); break;
                case "supprimerTeleporteur":
                    if (Destination(P, c).GetString("TeleporterType")?.StartsWith("Spacestation") != true) throw new Refus("Seule une station spatiale se retire des destinations.");
                    destinationsParties.Add(c.GetProperty("i").GetInt32()); break;
                case "voyage": Voyage(d, P, c); break;
                case "combat": P.Set("TimeLastSpaceBattle", 0); P.Set("WarpsLastSpaceBattle", 0); break;
                case "nouveauVaisseau": NouveauVaisseau(P, c); break;
                case "nouvelleCorvette": NouvelleCorvette(P, c); break;
                case "corvette": Corvette(P, c, catalogue); break;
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
        foreach (int i in destinationsParties.Reverse()) P.GetArray("TeleportEndpoints")!.RemoveAt(i);
        foreach (int i in fregatesParties.Reverse()) SupprimerFregate(P, i); // en dernier, et de la fin vers le début : les rangs reçus restent justes
        foreach (var (liste, actuel) in new[] { ("ShipOwnership", "PrimaryShip"), ("Multitools", "ActiveMultioolIndex") })
            if (changements.EnumerateArray().Any(c => c.GetProperty("quoi").GetString() == (liste == "Multitools" ? "supprimerOutil" : "supprimerVaisseau")))
            {
                int i = P.GetInt(actuel); var l = P.GetArray(liste)!;
                if (i < 0 || i >= l.Length || !Occupe(liste == "Multitools" ? l.GetObject(i) : l.GetObject(i).GetObject("Resource"))) throw new Refus("Il faut garder au moins un vaisseau et un multi-outil, et en choisir un comme actuel.");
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
        if (c.TryGetProperty("modele", out var m)) ModeleVaisseau(P, s, c.GetProperty("i").GetInt32(), m.GetString() ?? "");
        if (c.TryGetProperty("graine", out var g)) { var n = s.GetObject("Resource")!.GetArray("Seed")!; n.Set(0, true); n.Set(1, Graine(g)); }
        // Le jeu garde la classe dans chaque inventaire du vaisseau, et les stats dans les deux premiers.
        Classe(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"), s.GetObject("Inventory_Cargo"));
        Stats(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"));
        if (c.TryGetProperty("pieces", out var p)) PiecesVaisseau(P, s, c.GetProperty("i").GetInt32(), [.. p.EnumerateArray().Select(x => x.GetString() ?? "")]);
    }

    static string Graine(JsonElement g) => g.GetString() is { } s && System.Text.RegularExpressions.Regex.IsMatch(s, "^0x[1-9A-F][0-9A-F]{0,15}$") ? s : throw new Refus("Ce numéro d'apparence n'est pas valable.");

    /* ---- Type d'un vaisseau, et suppression ---- */
    // Seulement les types qui partagent les mêmes technologies. Vaisseau vivant, intercepteur et corvette ont les leurs, et une corvette est aussi une base.
    static readonly Dictionary<string, string> TypesVaisseau = new()
    {
        ["Fighter"] = "FIGHTERS/FIGHTER_PROC", ["Dropship"] = "DROPSHIPS/DROPSHIP_PROC", ["Scientific"] = "SCIENTIFIC/SCIENTIFIC_PROC",
        ["Sail"] = "SAILSHIP/SAILSHIP_PROC", ["Shuttle"] = "SHUTTLE/SHUTTLE_PROC", ["Royal"] = "S-CLASS/S-CLASS_PROC"
    };
    static string FichierVaisseau(string type) => TypesVaisseau.TryGetValue(type, out var f) ? "MODELS/COMMON/SPACECRAFT/" + f + ".SCENE.MBIN" : throw new Refus("Type de vaisseau inconnu.");
    static bool Particulier(string fichier) => new[] { "BIOPARTS", "SENTINELSHIP", "BIGGS" }.Any(x => fichier.Contains(x, StringComparison.OrdinalIgnoreCase));

    static void ModeleVaisseau(JsonObject P, JsonObject s, int i, string type)
    {
        var r = s.GetObject("Resource")!;
        if (Particulier(r.GetString("Filename") ?? "")) throw new Refus("Le type de ce vaisseau ne se change pas.");
        r.Set("Filename", FichierVaisseau(type)); EffacerPersonnalisation(P, i);
    }

    // NMSE: this and the two deletions below follow your StarshipLogic, MultitoolLogic and FrigateLogic step by step.
    static void EffacerPersonnalisation(JsonObject P, int i)
    {
        var l = P.GetArray("CharacterCustomisationData"); int k = i < 6 ? i + 3 : i + 11;
        if (l is not { Length: 26 } || i > 11) return;
        l.GetObject(k).Set("SelectedPreset", "^");
        if (l.GetObject(k).GetObject("CustomData") is not { } d) return;
        foreach (var x in new[] { "DescriptorGroups", "Colours", "TextureOptions", "BoneScales" }) d.GetArray(x)?.Clear();
        d.Set("PaletteID", "^"); d.Set("Scale", 1.0);
    }
    static void Vider(JsonObject? inv) { foreach (var x in new[] { "Slots", "ValidSlotIndices", "BaseStatValues", "SpecialSlots" }) inv?.GetArray(x)?.Clear(); }
    static void Liberer(JsonArray? graine) { if (graine is { Length: 2 }) { graine.Set(0, false); graine.Set(1, "0x0"); } }

    static void SupprimerVaisseau(JsonObject P, int i)
    {
        var s = P.GetArray("ShipOwnership")!.GetObject(i); var r = s.GetObject("Resource");
        if (!Occupe(r)) throw new Refus("Cet emplacement de vaisseau est vide.");
        if ((r!.GetString("Filename") ?? "").Contains("BIGGS", StringComparison.OrdinalIgnoreCase)) throw new Refus("Une corvette est aussi une base : elle ne se supprime que dans le jeu.");
        r.Set("Filename", ""); Liberer(r.GetArray("Seed")); s.Set("Name", "");
        foreach (var x in new[] { "Inventory", "Inventory_TechOnly", "Inventory_Cargo" }) Vider(s.GetObject(x));
        EffacerPersonnalisation(P, i);
        if (P.GetArray("ShipUsesLegacyColours") is { } c && i < c.Length) c.Set(i, false);
    }

    static void SupprimerOutil(JsonObject P, int i)
    {
        var t = P.GetArray("Multitools")!.GetObject(i);
        if (!Occupe(t)) throw new Refus("Cet emplacement d'outil est vide.");
        Liberer(t.GetArray("Seed")); t.Set("Name", "");
        if (t.GetObject("Resource") is { } r) { r.Set("Filename", ""); Liberer(r.GetArray("Seed")); r.Set("AltId", ""); r.GetObject("ProceduralTexture")?.GetArray("Samplers")?.Clear(); }
        Vider(t.GetObject("Store")); Vider(t.GetObject("Store_TechOnly"));
    }

    static void SupprimerFregate(JsonObject P, int i)
    {
        var l = P.GetArray("FleetFrigates")!; var exp = P.GetArray("FleetExpeditions");
        if (l.Length < 2) throw new Refus("Il faut garder au moins une frégate.");
        bool En(JsonObject e, string k) => e.GetArray(k) is { } a && Enumerable.Range(0, a.Length).Any(x => a.GetInt(x) == i);
        void Decaler(JsonArray? a) { for (int x = 0; x < (a?.Length ?? 0); x++) if (a!.GetInt(x) > i) a.Set(x, a.GetInt(x) - 1); }
        for (int n = 0; n < (exp?.Length ?? 0); n++)
        {
            var e = exp!.GetObject(n);
            if (En(e, "AllFrigateIndices")) throw new Refus("Une frégate partie en expédition ne se supprime pas.");
            foreach (var k in new[] { "AllFrigateIndices", "ActiveFrigateIndices", "DamagedFrigateIndices", "DestroyedFrigateIndices" }) Decaler(e.GetArray(k));
            var ev = e.GetArray("Events");
            for (int m = 0; m < (ev?.Length ?? 0); m++) foreach (var k in new[] { "AffectedFrigateIndices", "RepairingFrigateIndices" }) Decaler(ev!.GetObject(m).GetArray(k));
        }
        l.RemoveAt(i);
    }

    /* ---- Escadron ---- */
    static readonly Dictionary<string, string> Pnj = new() { ["Traders"] = "NPCGEK", ["Warriors"] = "NPCVYKEEN", ["Explorers"] = "NPCKORVAX" };
    static string FichierPnj(string race) => Pnj.TryGetValue(race, out var f) ? "MODELS/COMMON/PLAYER/PLAYERCHARACTER/" + f + ".SCENE.MBIN" : throw new Refus("Équipage inconnu.");
    static void Pilote(JsonObject P, JsonElement c)
    {
        var l = P.GetArray("SquadronPilots"); int i = Indice(l, c); var p = l!.GetObject(i);
        var n = p.GetObject("NPCResource"); var v = p.GetObject("ShipResource");
        if (n?.GetArray("Seed") is not { Length: 2 } gn || v?.GetArray("Seed") is not { Length: 2 } gv) throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
        if (c.TryGetProperty("ouvrir", out var o) && o.GetBoolean()) { var u = P.GetArray("SquadronUnlockedPilotSlots"); if (u == null || i >= u.Length) throw new Refus("Emplacement inconnu."); u.Set(i, true); }
        if (c.TryGetProperty("vide", out var z) && z.GetBoolean()) { n.Set("Filename", ""); v.Set("Filename", ""); Liberer(gn); Liberer(gv); p.Set("PilotRank", 0); return; }
        if (c.TryGetProperty("race", out var r)) n.Set("Filename", FichierPnj(r.GetString() ?? ""));
        if (c.TryGetProperty("type", out var t)) v.Set("Filename", FichierVaisseau(t.GetString() ?? ""));
        if (c.TryGetProperty("graineP", out var a)) { gn.Set(0, true); gn.Set(1, Graine(a)); }
        if (c.TryGetProperty("graineV", out var b)) { gv.Set(0, true); gv.Set(1, Graine(b)); }
        if (c.TryGetProperty("rang", out var k)) { int x = Array.IndexOf(Classes, k.GetString()); if (x < 0) throw new Refus("Classe inconnue."); RawNumberGuard.SetInt(p, "PilotRank", x); }
        if (c.TryGetProperty("traits", out var s)) { long x = s.GetInt64(); if (x is < 1 or > 9007199254740991) throw new Refus("Numéro de traits inconnu."); p.Set("TraitsSeed", x); }
        bool regle = new[] { "race", "type", "graineP", "graineV", "rang", "traits" }.Any(x => c.TryGetProperty(x, out _));
        if (Occupe(n) != Occupe(v) || regle && !Occupe(n) || Occupe(n) && ((n.GetString("Filename") ?? "") == "" || (v.GetString("Filename") ?? "") == "")) throw new Refus("Il manque des informations sur ce pilote.");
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

    static readonly Dictionary<string, string> TypesCargo = new() { ["Tiny"] = "FREIGHTERTINY_PROC", ["Small"] = "FREIGHTERSMALL_PROC", ["Normal"] = "FREIGHTER_PROC", ["Capital"] = "CAPITALFREIGHTER_PROC", ["Pirate"] = "PIRATEFREIGHTER" };
    static void Cargo(JsonObject P, JsonElement c)
    {
        if (string.IsNullOrEmpty(P.GetObject("CurrentFreighter")?.GetString("Filename"))) throw new Refus("Cette partie n'a pas de cargo.");
        Nom(P, c, "PlayerFreighterName");
        // Le nom du cargo est aussi inscrit dans la liste des téléporteurs.
        if (c.TryGetProperty("nom", out _) && P.GetArray("TeleportEndpoints") is { } tp)
            for (int i = 0; i < tp.Length; i++) if (tp.GetObject(i).GetString("TeleporterType") == "Freighter") tp.GetObject(i).Set("Name", P.GetString("PlayerFreighterName") ?? "");
        var f = P.GetObject("CurrentFreighter")!;
        if (c.TryGetProperty("modele", out var m)) f.Set("Filename", TypesCargo.TryGetValue(m.GetString() ?? "", out var x) ? "MODELS/COMMON/SPACECRAFT/INDUSTRIAL/" + x + ".SCENE.MBIN" : throw new Refus("Type de cargo inconnu."));
        if (c.TryGetProperty("graine", out var g)) { var n = f.GetArray("Seed")!; n.Set(0, true); n.Set(1, Graine(g)); }
        if (c.TryGetProperty("race", out var r)) (P.GetObject("CurrentFreighterNPC") ?? throw new Refus("Cette sauvegarde n'a pas la structure attendue.")).Set("Filename", FichierPnj(r.GetString() ?? ""));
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
        JsonArray? stats = null; var groupes = P.GetArray("Stats");
        for (int g = 0; g < (groupes?.Length ?? 0); g++) if (groupes!.GetObject(g).GetString("GroupId") == "^GLOBAL_STATS") stats = groupes.GetObject(g).GetArray("Stats");
        EcrireReputation(stats, Factions, c);
    }
    // NMSE: each visited system has its own ^SYSTEM_STATS group, keyed by the system address. Station directorship reads that one.
    // SP_POI_MISSIONS counts the salvage and delivery contracts done in that system.
    static readonly HashSet<string> Locales = ["TRA_STANDING", "WAR_STANDING", "EXP_STANDING", "TGUILD_STAND", "WGUILD_STAND", "EGUILD_STAND", "SP_POI_MISSIONS"];
    static void ReputationSysteme(JsonObject P, JsonElement c)
    {
        var g = P.GetArray("Stats")!.GetObject(Indice(P.GetArray("Stats"), c));
        if (g.GetString("GroupId") != "^SYSTEM_STATS") throw new Refus("Système inconnu.");
        EcrireReputation(g.GetArray("Stats"), Locales, c);
    }
    static void EcrireReputation(JsonArray? stats, HashSet<string> connues, JsonElement c)
    {
        foreach (var x in c.GetProperty("valeurs").EnumerateObject())
        {
            if (!connues.Contains(x.Name)) throw new Refus("Faction inconnue.");
            if (!x.Value.TryGetInt32(out int v) || v < ReputationMin || v > ReputationMax) throw new Refus($"Une réputation doit être comprise entre {ReputationMin} et {ReputationMax}.");
            JsonObject? valeur = null;
            for (int i = 0; i < (stats?.Length ?? 0); i++) if (stats!.GetObject(i).GetString("Id") == "^" + x.Name) valeur = stats.GetObject(i).GetObject("Value");
            // Une valeur absente vaut 0 : le jeu ne l'écrit pas tant que rien n'a changé.
            (valeur ?? throw new Refus("Cette partie ne connaît pas encore cette faction.")).Set("IntValue", v);
        }
    }

    /* ---- Connaissances ---- */
    // NMSE: these lists come from your Catalogue Pack, Recipes and Words files. Anything we don't list is left alone in the save.
    static readonly Lazy<(Dictionary<string, HashSet<string>> Listes, HashSet<string> Boutique, Dictionary<string, int> Mots)> Savoirs = new(() =>
    {
        using var s = typeof(Partie).Assembly.GetManifestResourceStream("ui/savoirs.json")!; using var j = JsonDocument.Parse(s); var r = j.RootElement;
        IEnumerable<string> L(string k) => r.GetProperty(k).EnumerateArray().Select(x => x.ValueKind == JsonValueKind.Array ? x[0].GetString()! : x.GetString()!);
        return (new() { ["t"] = [.. L("t")], ["p"] = [.. L("c"), .. L("f")], ["r"] = [.. L("r")] }, [.. L("s")], r.GetProperty("m").EnumerateObject().ToDictionary(x => x.Name, x => x.Value[0].GetInt32()));
    });

    static void Connaissances(JsonObject P, JsonElement c)
    {
        foreach (var (k, champ) in new[] { ("t", "KnownTech"), ("p", "KnownProducts"), ("r", "KnownRefinerRecipes") })
        {
            if (!c.TryGetProperty(k, out var e)) continue;
            var (plus, moins) = (Ids(e, "plus"), Ids(e, "moins"));
            if (plus.Concat(moins).Any(x => !Savoirs.Value.Listes[k].Contains(x))) throw new Refus("Connaissance inconnue.");
            Inscrire(P, champ, plus, moins);
            // Un élément de base de la boutique vif-argent est inscrit dans deux listes.
            if (k == "p") Inscrire(P, "KnownSpecials", plus.Where(Savoirs.Value.Boutique.Contains), moins.Where(Savoirs.Value.Boutique.Contains));
        }
        if (c.TryGetProperty("m", out var m))
        {
            var l = P.GetArray("KnownWordGroups") ?? throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
            var rangs = new Dictionary<string, JsonObject>(); for (int i = 0; i < l.Length; i++) rangs.TryAdd(l.GetObject(i).GetString("Group") ?? "", l.GetObject(i));
            var vides = new HashSet<JsonObject>();
            foreach (var (id, oui) in Ids(m, "plus").Select(x => (x, true)).Concat(Ids(m, "moins").Select(x => (x, false))))
            {
                if (!Savoirs.Value.Mots.TryGetValue(id, out int race)) throw new Refus("Connaissance inconnue.");
                if (!rangs.TryGetValue("^" + id, out var g)) { if (!oui) continue; g = new JsonObject(); g.Set("Group", "^" + id); g.Set("Races", new JsonArray()); l.Add(g); rangs["^" + id] = g; }
                var r = g.GetArray("Races")!; while (r.Length < 9) r.Add(false);
                if (oui) r.Set(race, true); else for (int i = 0; i < r.Length; i++) r.Set(i, false);
                if (!oui) vides.Add(g);
            }
            for (int i = l.Length - 1; i >= 0 && vides.Count > 0; i--) if (vides.Remove(l.GetObject(i))) l.RemoveAt(i);
        }
        if (c.TryGetProperty("glyphes", out var q))
        {
            if (!q.TryGetInt32(out int v) || v < 0 || v > 65535) throw new Refus("Glyphe inconnu.");
            RawNumberGuard.SetInt(P, "KnownPortalRunes", v);
        }
    }
    static List<string> Ids(JsonElement e, string k) => e.TryGetProperty(k, out var l) ? [.. l.EnumerateArray().Select(x => x.GetString() ?? "").Distinct()] : [];
    static void Inscrire(JsonObject P, string champ, IEnumerable<string> plus, IEnumerable<string> moins)
    {
        var l = P.GetArray(champ) ?? throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
        var non = moins.Select(x => "^" + x).ToHashSet();
        if (non.Count > 0) for (int i = l.Length - 1; i >= 0; i--) if (non.Contains(l.Get(i)?.ToString() ?? "")) l.RemoveAt(i);
        var la = new HashSet<string>(); for (int i = 0; i < l.Length; i++) la.Add(l.Get(i)?.ToString() ?? "");
        foreach (var x in plus) if (la.Add("^" + x)) l.Add("^" + x);
    }

    /* ---- Missions en cours ---- */
    // NMSE: Progress is the index of the active step, with nested groups flattened, exactly as the game's mission tables number them.
    // Data is where a counting step keeps its starting value (words already known, for example), so it goes back to 0 with the step.
    // missions.json comes from those tables. Its last number says how many steps can be skipped from there: 0 for anything that
    // gives an item, starts an event or closes a group that does.
    static readonly Lazy<(int Version, Dictionary<string, (int Debut, List<(int Combien, int Saut)> Etapes)> Missions)> Quetes = new(() =>
    {
        using var s = typeof(Partie).Assembly.GetManifestResourceStream("ui/missions.json")!; using var j = JsonDocument.Parse(s); var r = j.RootElement;
        return (r.GetProperty("version").GetInt32(), r.GetProperty("m").EnumerateObject().ToDictionary(x => x.Name, x => (x.Value[2].GetInt32(), x.Value[3].EnumerateArray().Select(e => (e[0].GetInt32(), e[2].GetInt32())).ToList())));
    });
    static int Saut(string id, int p)
    {
        if (!Quetes.Value.Missions.TryGetValue(id, out var m) || (p -= m.Debut) < 0) return 0;
        foreach (var (n, saut) in m.Etapes) { if (p < n) return saut; p -= n; }
        return 0;
    }
    static void Mission(JsonObject P, JsonElement c)
    {
        if (P.GetInt("MissionVersion") != Quetes.Value.Version) throw new Refus("Le jeu a changé ses missions depuis cette version de l'éditeur.");
        var m = P.GetArray("MissionProgress")!.GetObject(Indice(P.GetArray("MissionProgress"), c));
        string id = c.GetProperty("id").GetString() ?? ""; int p = c.GetProperty("de").GetInt32(), but = c.GetProperty("a").GetInt32();
        if (m.GetString("Mission") != "^" + id || m.GetInt("Progress") != p) throw new Refus("Cette mission a avancé depuis.");
        if (but <= p) throw new Refus("Une mission ne revient pas en arrière.");
        while (p < but) { int saut = Saut(id, p); if (saut == 0) throw new Refus("Cette étape se joue dans le jeu."); p += saut; }
        if (p != but) throw new Refus("Cette étape se joue dans le jeu.");
        RawNumberGuard.SetInt(m, "Progress", p); RawNumberGuard.SetInt(m, "Data", 0);
    }

    /* ---- Étapes du voyage, récompenses et apparence ---- */
    // NMSE: counters and their names come from your MilestoneCatalog, rewards from your Rewards file. Level values, character parts,
    // patterns and titles come straight from the game tables (leveledstatstable, charactercustomisation*, playertitledata).
    sealed record Parcours(HashSet<string> Stats, HashSet<string> Decimales, Dictionary<string, Dictionary<string, (string Produit, bool Plan)>> Recompenses, HashSet<string> Peuples, Dictionary<string, string> Pieces, Dictionary<string, HashSet<string>> Motifs, Dictionary<string, string> Titres);
    static readonly Lazy<Parcours> Voyageur = new(() =>
    {
        using var s = typeof(Partie).Assembly.GetManifestResourceStream("ui/parcours.json")!; using var j = JsonDocument.Parse(s); var r = j.RootElement;
        static string T(JsonElement x) => x.ValueKind == JsonValueKind.String ? x.GetString()! : "";
        var pieces = new Dictionary<string, string>();
        // Une pièce peut n'exister que dans une tenue du jeu, sans être proposée seule.
        foreach (var look in r.GetProperty("looks").EnumerateObject().SelectMany(x => x.Value.EnumerateArray())) foreach (var g in look.GetProperty("g").EnumerateArray()) pieces[T(g)] = "";
        foreach (var zone in r.GetProperty("races").EnumerateArray().SelectMany(x => x[1].EnumerateArray()).Concat(r.GetProperty("communs").EnumerateArray())) foreach (var p in zone[2].EnumerateArray()) pieces[T(p[0])] = T(p[2]);
        var motifs = r.GetProperty("tex").EnumerateObject().ToDictionary(x => x.Name, x => x.Value.EnumerateArray().Select(o => T(o[0])).ToHashSet());
        foreach (var look in r.GetProperty("looks").EnumerateObject().SelectMany(x => x.Value.EnumerateArray())) foreach (var m in look.GetProperty("t").EnumerateObject()) { if (!motifs.TryGetValue(m.Name, out var l)) motifs[m.Name] = l = []; l.Add(T(m.Value)); }
        return new([.. r.GetProperty("stats").EnumerateArray().Select(x => T(x[0]))], [.. r.GetProperty("flottants").EnumerateArray().Select(T)],
            r.GetProperty("rec").EnumerateObject().ToDictionary(x => x.Name, x => x.Value.EnumerateArray().ToDictionary(y => T(y[0]), y => (T(y[1]), y[2].GetInt32() == 1))),
            [.. r.GetProperty("races").EnumerateArray().Select(x => T(x[0]))], pieces, motifs, r.GetProperty("titres").EnumerateArray().ToDictionary(x => T(x[0]), x => T(x[2])));
    });

    static void Etapes(JsonObject P, JsonElement c)
    {
        var stats = new Dictionary<string, JsonObject>(); var groupes = P.GetArray("Stats");
        for (int g = 0; g < (groupes?.Length ?? 0); g++)
        {
            if (groupes!.GetObject(g).GetString("GroupId") != "^GLOBAL_STATS") continue;
            var l = groupes.GetObject(g).GetArray("Stats")!; for (int i = 0; i < l.Length; i++) stats.TryAdd(l.GetObject(i).GetString("Id") ?? "", l.GetObject(i));
        }
        foreach (var x in c.GetProperty("valeurs").EnumerateObject())
        {
            if (!Voyageur.Value.Stats.Contains(x.Name)) throw new Refus("Compteur inconnu.");
            if (!x.Value.TryGetInt32(out int v) || v < 0) throw new Refus("Un compteur doit être un nombre entier entre 0 et 2 147 483 647.");
            var valeur = stats.GetValueOrDefault("^" + x.Name)?.GetObject("Value") ?? throw new Refus("Cette partie ne connaît pas encore ce compteur.");
            // NMSE: the game writes IntValue or FloatValue, never both, so only the one this counter uses is written.
            if (Voyageur.Value.Decimales.Contains(x.Name)) valeur.Set("FloatValue", (double)v); else valeur.Set("IntValue", v);
        }
    }

    static void Recompenses(JsonObject P, JsonElement c)
    {
        foreach (var (k, champ) in new[] { ("s", "RedeemedSeasonRewards"), ("t", "RedeemedTwitchRewards"), ("q", ""), ("a", "") })
        {
            if (!c.TryGetProperty(k, out var e)) continue;
            var ids = e.EnumerateArray().Select(x => x.GetString() ?? "").ToList(); var liste = Voyageur.Value.Recompenses[k];
            if (ids.Any(x => !liste.ContainsKey(x))) throw new Refus("Récompense inconnue.");
            if (champ != "") Inscrire(P, champ, ids, []);
            Inscrire(P, "KnownSpecials", ids.Select(x => liste[x].Produit), []);
            // Un élément à construire est aussi inscrit parmi les plans connus.
            Inscrire(P, "KnownProducts", ids.Where(x => liste[x].Plan).Select(x => liste[x].Produit), []);
        }
    }

    static void Personnage(JsonObject P, JsonElement c)
    {
        var perso = P.GetArray("CharacterCustomisationData") is { Length: > 0 } l ? l.GetObject(0) : null;
        var d = perso?.GetObject("CustomData") ?? throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
        JsonArray Liste(string k) { var a = d.GetArray(k); if (a == null) d.Set(k, a = new JsonArray()); return a; }
        static JsonObject? Chercher(JsonArray a, Func<JsonObject, bool> f) { for (int i = 0; i < a.Length; i++) if (f(a.GetObject(i))) return a.GetObject(i); return null; }
        if (c.TryGetProperty("pieces", out var g))
        {
            var ids = g.EnumerateArray().Select(x => x.GetString() ?? "").ToList(); var avant = new HashSet<string>(); var la = Liste("DescriptorGroups");
            for (int i = 0; i < la.Length; i++) avant.Add(la.Get(i)?.ToString() ?? "");
            if (ids.Count(Voyageur.Value.Peuples.Contains) != 1 || ids.Distinct().Count() != ids.Count || ids.Any(x => !Voyageur.Value.Peuples.Contains(x) && !Voyageur.Value.Pieces.ContainsKey(x) && !avant.Contains("^" + x))) throw new Refus("Pièce d'apparence inconnue.");
            var a = new JsonArray(); foreach (var x in ids) a.Add("^" + x); d.Set("DescriptorGroups", a);
            Inscrire(P, "KnownSpecials", ids.Select(x => Voyageur.Value.Pieces.GetValueOrDefault(x, "")).Where(x => x != ""), []);
        }
        if (c.TryGetProperty("motifs", out var m))
        {
            var a = new JsonArray();
            foreach (var x in m.EnumerateObject())
            {
                if (!Voyageur.Value.Motifs.TryGetValue(x.Name, out var o) || !o.Contains(x.Value.GetString() ?? "")) throw new Refus("Motif inconnu.");
                var t = new JsonObject(); t.Add("TextureOptionGroupName", "^" + x.Name); t.Add("TextureOptionName", "^" + x.Value.GetString()); a.Add(t);
            }
            d.Set("TextureOptions", a);
        }
        foreach (var x in c.GetProperty("couleurs").EnumerateObject())
        {
            var n = x.Name.Split(' '); if (n.Length != 2 || !(n[0].StartsWith("Custom_") || n[0] == "SailShip_Sails") || n[1] is not ("Primary" or "Alternative1" or "Alternative2") || x.Value.GetArrayLength() != 3) throw new Refus("Couleur inconnue.");
            var a = Liste("Colours"); var t = Chercher(a, o => o.GetObject("Palette")?.GetString("Palette") == n[0] && o.GetObject("Palette")?.GetString("ColourAlt") == n[1]);
            if (t == null) { t = new JsonObject(); var p = new JsonObject(); p.Add("Palette", n[0]); p.Add("ColourAlt", n[1]); p.Add("Index", -1); t.Add("Palette", p); a.Add(t); }
            var rgb = new JsonArray(); foreach (var v in x.Value.EnumerateArray()) rgb.Add(Entre(v, 0, 1)); rgb.Add(1.0); t.Set("Colour", rgb);
        }
        foreach (var x in c.GetProperty("formes").EnumerateObject())
        {
            if (x.Name is not ("BODYSHAPE" or "HEADPOSE" or "GEKBODY")) throw new Refus("Forme inconnue.");
            var a = Liste("BoneScales"); var t = Chercher(a, o => o.GetString("BoneName") == "^" + x.Name);
            if (t == null) { t = new JsonObject(); t.Add("BoneName", "^" + x.Name); a.Add(t); }
            t.Set("Scale", Entre(x.Value, 0, 1));
        }
        d.Set("Scale", Entre(c.GetProperty("taille"), 0.5, 1.5));
        // « ^ » signifie que l'apparence ne vient plus d'un modèle tout prêt.
        perso!.Set("SelectedPreset", "^");
    }

    static void Titre(JsonObject P, JsonElement c)
    {
        string id = c.GetProperty("id").GetString() ?? "";
        if (!Voyageur.Value.Titres.TryGetValue(id, out var produit)) throw new Refus("Titre inconnu.");
        P.Set("BannerTitleId", "^" + id); if (produit != "") Inscrire(P, "KnownSpecials", [produit], []);
    }

    /* ---- Compagnons et œufs ---- */
    static void PlacesCompagnons(JsonObject P, JsonElement c)
    {
        var l = P.GetArray("UnlockedPetSlots"); int n = c.GetProperty("n").GetInt32();
        if (l == null || n < 0 || n > l.Length) throw new Refus("Emplacement inconnu.");
        // On ne verrouille jamais une place déjà ouverte.
        int la = 0; for (int i = 0; i < l.Length; i++) if (l.GetBool(i)) la++;
        for (int i = 0; i < l.Length && la < n; i++) if (!l.GetBool(i)) { l.Set(i, true); la++; }
    }

    static (JsonArray Liste, int I) Creature(JsonObject P, JsonElement c)
    {
        string k = c.GetProperty("liste").GetString() ?? ""; if (k is not ("Pets" or "Eggs")) throw new Refus("Emplacement inconnu.");
        var l = P.GetArray(k); int i = Indice(l, c);
        return CreatureLa(l!.GetObject(i)) ? (l, i) : throw new Refus("Cet emplacement de compagnon est vide.");
    }
    static bool CreatureLa(JsonObject x) => x.GetArray("CreatureSeed") is { Length: > 0 } s && s.GetBool(0);

    // NMSE: trait and mood limits read from creaturepetbehaviourtable (TraitRanges): -1 to 1 for traits, 0 to 1 for moods and trust.
    static void Compagnon(JsonObject P, JsonElement c)
    {
        var (l, i) = Creature(P, c); var x = l.GetObject(i);
        Nom(x, c, "CustomName");
        if (c.TryGetProperty("confiance", out var f)) x.Set("Trust", Entre(f, 0, 1));
        foreach (var (k, champ, min) in new[] { ("traits", "Traits", -1), ("humeurs", "Moods", 0) })
        {
            if (!c.TryGetProperty(k, out var v)) continue;
            var a = x.GetArray(champ); if (a == null || v.GetArrayLength() != a.Length) throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
            for (int j = 0; j < a.Length; j++) if (v[j].ValueKind != JsonValueKind.Null) a.Set(j, Entre(v[j], min, 1));
        }
        if (c.TryGetProperty("taille", out var t)) x.Set("Scale", Entre(t, 0.2, 5));
        if (c.TryGetProperty("couleur", out var g)) { var s = x.GetArray("ColourBaseSeed")!; s.Set(1, Graine(g)); s.Set(0, true); }
        // Un œuf éclot un jour après sa ponte : on recule sa date.
        if (c.TryGetProperty("eclore", out var e) && e.GetBoolean()) x.Set("BirthTime", Math.Min(x.GetLong("BirthTime"), DateTimeOffset.UtcNow.ToUnixTimeSeconds() - 86400));
    }
    static double Entre(JsonElement v, double min, double max) => v.TryGetDouble(out double d) && d >= min && d <= max ? d : throw new Refus("Une valeur dépasse les limites du jeu.");

    static void SupprimerCompagnon(JsonObject P, JsonElement c)
    {
        var (l, i) = Creature(P, c); string k = c.GetProperty("liste").GetString()!;
        // L'emplacement reprend le contenu exact d'un emplacement vide écrit par le jeu.
        int vide = -1; for (int j = 0; j < l.Length && vide < 0; j++) if (!CreatureLa(l.GetObject(j))) vide = j;
        if (vide < 0) throw new Refus("Il n'y a aucun emplacement libre pour servir de modèle.");
        var neuf = l.GetObject(vide).DeepClone(); l.Set(i, neuf);
        if (k != "Pets") return;
        if (P.GetArray("PetAccessoryCustomisation") is { } a && i < a.Length && vide < a.Length) a.Set(i, a.GetObject(vide).DeepClone());
        var eq = P.GetObject("PetBattleTeam")?.GetArray("TeamMembers");
        for (int j = 0; j < (eq?.Length ?? 0); j++) if (eq!.GetObject(j).GetInt("PetIndex") == i) eq.GetObject(j).Set("PetIndex", -1);
    }

    /* ---- Colonies ---- */
    // Limites de gcsettlementglobals (StatsMinValues, StatsMaxValues), dans l'ordre de la liste Stats.
    static readonly (int Min, int Max)[] StatsColonie = [(0, 175), (-30, 180), (0, 1500000), (0, 1000000), (0, 100), (0, 10000000)];
    static readonly Lazy<HashSet<string>> Atouts = new(() =>
    {
        using var s = typeof(Partie).Assembly.GetManifestResourceStream("ui/donnees.json")!; using var j = JsonDocument.Parse(s);
        return [.. j.RootElement.GetProperty("perks").EnumerateObject().Where(x => x.Value[3].GetInt32() == 0).Select(x => x.Name)];
    });

    static void Colonie(JsonObject d, JsonObject P, JsonElement c)
    {
        var l = P.GetArray("SettlementStatesV2"); var x = l!.GetObject(Indice(l, c));
        // La partie garde aussi des colonies d'autres joueurs : on ne touche qu'à celles du joueur.
        var p = x.GetObject("Owner"); var moi = d.GetObject("CommonStateData")?.GetArray("UsedDiscoveryOwnersV2"); bool aMoi = false;
        for (int i = 0; i < (moi?.Length ?? 0); i++) foreach (var k in new[] { "LID", "UID", "USN" }) if (p?.GetString(k) is { Length: > 0 } v && v == moi!.GetObject(i).GetString(k)) aMoi = true;
        if (!aMoi) throw new Refus("Cette colonie n'est pas à toi.");
        Nom(x, c);
        if (c.TryGetProperty("population", out var n))
        {
            if (!n.TryGetInt32(out int v) || v < 0 || v > StatsColonie[0].Max || !x.Contains("Population")) throw new Refus("Une valeur dépasse les limites du jeu.");
            RawNumberGuard.SetInt(x, "Population", v);
        }
        if (c.TryGetProperty("stats", out var st))
            foreach (var e in st.EnumerateObject())
            {
                if (!int.TryParse(e.Name, out int k) || k < 0 || k >= StatsColonie.Length || !e.Value.TryGetInt32(out int v) || v < StatsColonie[k].Min || v > StatsColonie[k].Max) throw new Refus("Une valeur dépasse les limites du jeu.");
                RawNumberGuard.SetInt(x.GetArray("Stats"), k, v);
            }
        if (c.TryGetProperty("atouts", out var at))
        {
            var a = x.GetArray("Perks") ?? throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
            var la = new HashSet<string>(); for (int i = 0; i < a.Length; i++) la.Add(a.GetString(i));
            var L = at.EnumerateArray().Select(e => "^" + e.GetString()).ToList();
            if (L.Count > Math.Max(18, a.Length) || L.Distinct().Count() != L.Count || L.Any(e => !la.Contains(e) && !Atouts.Value.Contains(e[1..]))) throw new Refus("Particularité inconnue.");
            a.Clear(); foreach (var e in L) a.Add(e);
        }
    }

    /* ---- Bases et voyages ---- */
    static JsonObject Destination(JsonObject P, JsonElement c) => P.GetArray("TeleportEndpoints")!.GetObject(Indice(P.GetArray("TeleportEndpoints"), c));

    /// <summary>Remplit un emplacement libre : modèle, numéro d'apparence, cases ouvertes et caractéristiques à zéro.</summary>
    static void Preparer(JsonObject P, JsonObject s, int n, string fichier, string numero, int largeurCargaison)
    {
        var r = s.GetObject("Resource")!; var graine = r.GetArray("Seed")!;
        r.Set("Filename", "MODELS/COMMON/SPACECRAFT/" + fichier + ".SCENE.MBIN"); graine.Set(0, true); graine.Set(1, numero);
        s.Set("Name", ""); EffacerPersonnalisation(P, n);
        if (P.GetArray("ShipUsesLegacyColours") is { } anciennes && n < anciennes.Length) anciennes.Set(n, false);
        // La table des inventaires du jeu marque un vaisseau vivant par une caractéristique de plus, ALIEN_SHIP, qui vaut toujours 1.
        string[] stats = fichier.Contains("BIOPARTS") ? ["SHIP_DAMAGE", "SHIP_SHIELD", "SHIP_HYPERDRIVE", "ALIEN_SHIP", "SHIP_AGILE"] : ["SHIP_DAMAGE", "SHIP_SHIELD", "SHIP_HYPERDRIVE", "SHIP_AGILE"];
        foreach (var (nom, groupe, w, h, ouvertes) in new[] { ("Inventory", "Ship", 10, 12, 120), ("Inventory_TechOnly", "Default", 10, 6, 60), ("Inventory_Cargo", "ShipCargo", largeurCargaison, 5, 0) })
        {
            var v = s.GetObject(nom) ?? throw new Refus("Cet emplacement de vaisseau n'a pas la structure attendue.");
            Vider(v); v.Set("Width", w); v.Set("Height", h); v.Set("Version", 1); v.GetObject("StackSizeGroup")!.Set("InventoryStackSizeGroup", groupe);
            for (int i = 0; i < ouvertes; i++) { var q = new JsonObject(); q.Add("X", i % w); q.Add("Y", i / w); v.GetArray("ValidSlotIndices")!.Add(q); }
            foreach (var k in stats) { var t = new JsonObject(); t.Add("BaseStatID", "^" + k); t.Add("Value", k == "ALIEN_SHIP" ? 1.0 : 0.0); v.GetArray("BaseStatValues")!.Add(t); }
        }
    }

    // NMSE: living ships need the extra ALIEN_SHIP base stat, as in the game's inventorytable.
    /* Types qui n'existent pas en pièces détachées : on ne peut que les ajouter à la collection. */
    static readonly Dictionary<string, string> VaisseauxVivants = new() { ["Alien"] = "S-CLASS/BIOPARTS/BIOSHIP_PROC", ["Spectre"] = "S-CLASS/BIOPARTS/BIOFIGHTER" };
    /// <summary>Ajoute un vaisseau à la collection. Son équipement suit dans un ordre « inventaire ».</summary>
    static void NouveauVaisseau(JsonObject P, JsonElement c)
    {
        int n = Indice(P.GetArray("ShipOwnership"), c); var s = P.GetArray("ShipOwnership")!.GetObject(n); var r = s.GetObject("Resource");
        if (Occupe(r)) throw new Refus("Cet emplacement de vaisseau est déjà pris.");
        if (r?.GetArray("Seed") is not { Length: 2 }) throw new Refus("Cet emplacement de vaisseau n'a pas la structure attendue.");
        string type = c.GetProperty("modele").GetString() ?? "";
        if (!VaisseauxVivants.TryGetValue(type, out var fichier) && !TypesVaisseau.TryGetValue(type, out fichier)) throw new Refus("Type de vaisseau inconnu.");
        Preparer(P, s, n, fichier, Graine(c.GetProperty("graine")), 7);
        if (c.TryGetProperty("pieces", out var p)) PiecesVaisseau(P, s, n, [.. p.EnumerateArray().Select(x => x.GetString() ?? "")]);
        Nom(s, c); Classe(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"), s.GetObject("Inventory_Cargo")); Stats(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"));
    }

    // NMSE: same fields as your CreatePlayerShipBase. The rest follows the ready-made corvettes found in the game's own files.
    /// <summary>Crée une corvette sans pièce : un vaisseau vide et la base qui portera ses pièces. L'ordre « corvette » les pose ensuite.</summary>
    static void NouvelleCorvette(JsonObject P, JsonElement c)
    {
        int n = Indice(P.GetArray("ShipOwnership"), c); var s = P.GetArray("ShipOwnership")!.GetObject(n);
        var r = s.GetObject("Resource"); var bases = P.GetArray("PersistentPlayerBases");
        if (Occupe(r)) throw new Refus("Cet emplacement de vaisseau est déjà pris.");
        if (r?.GetArray("Seed") is not { Length: 2 } || bases == null) throw new Refus("Cet emplacement de vaisseau n'a pas la structure attendue.");
        long date = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        Preparer(P, s, n, "BIGGS/BIGGS", "0x" + date.ToString("X"), 8);
        // Une base restée d'une ancienne corvette à cet emplacement laisserait deux jeux de pièces pour le même vaisseau.
        for (int i = bases.Length - 1; i >= 0; i--) if (bases.GetObject(i) is { } x && x.GetObject("BaseType")?.GetString("PersistentBaseTypes") == "PlayerShipBase" && x.GetLong("UserData") == n) bases.RemoveAt(i);
        bases.Add(BaseCorvette(P, n, date));
        Nom(s, c); Classe(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"), s.GetObject("Inventory_Cargo")); Stats(c, s.GetObject("Inventory"), s.GetObject("Inventory_TechOnly"));
    }

    static JsonObject BaseCorvette(JsonObject P, int n, long date)
    {
        static JsonObject O(params (string, object?)[] l) { var o = new JsonObject(); foreach (var (k, v) in l) o.Add(k, v); return o; }
        static JsonArray V(double x, double y, double z) { var a = new JsonArray(); a.Add(x); a.Add(y); a.Add(z); return a; }
        // Le propriétaire est recopié d'une base du joueur, quand il en a une.
        var bases = P.GetArray("PersistentPlayerBases")!; JsonObject? moi = null;
        for (int i = 0; i < bases.Length && moi == null; i++) if (bases.GetObject(i).GetObject("BaseType")?.GetString("PersistentBaseTypes") is "HomePlanetBase" or "FreighterBase" or "PlayerShipBase") moi = bases.GetObject(i).GetObject("Owner")?.DeepClone();
        moi ??= O(("LID", ""), ("UID", ""), ("USN", ""), ("PTK", ""), ("TS", 0));
        var u = P.GetObject("UniverseAddress"); var g = u?.GetObject("GalacticAddress");
        var pieces = new JsonArray();
        pieces.Add(O(("Timestamp", date), ("ObjectID", "^U_PARAGON"), ("UserData", 4294967296000000L), ("Position", V(0, 0, 0)), ("Up", V(0, 1, 0)), ("At", V(0, 0, 1))));
        return O(("BaseVersion", 8), ("OriginalBaseVersion", 8), ("GalacticAddress", g == null ? 0L : Adresse(u!, g)), ("Position", V(0, 0, 0)), ("Forward", V(0, 0, 1)), ("UserData", n), ("LastUpdateTimestamp", date),
            ("Objects", pieces), ("RID", ""), ("Owner", moi), ("Name", "Default"), ("BaseType", O(("PersistentBaseTypes", "PlayerShipBase"))), ("LastEditedById", ""), ("LastEditedByUsername", ""), ("ScreenshotAt", V(0, 0, 0)), ("ScreenshotPos", V(0, 0, 0)),
            ("GameMode", O(("PresetGameMode", "Normal"))), ("Difficulty", O(("DifficultyPreset", O(("DifficultyPresetType", "Normal"))), ("PersistentBaseDifficultyFlags", 0))), ("PlatformToken", ""), ("IsReported", false), ("IsFeatured", false), ("AutoPowerSetting", O(("BaseAutoPowerSetting", "UseDefault"))));
    }

    /// <summary>L'adresse d'un lieu en un seul nombre, comme le jeu l'écrit dans les bases.</summary>
    static long Adresse(JsonObject u, JsonObject g) => (long)(g.GetInt("PlanetIndex") & 0xF) << 52 | (long)(g.GetInt("SolarSystemIndex") & 0xFFF) << 40 | (long)(u.GetInt("RealityIndex") & 0xFF) << 32
        | (long)(g.GetInt("VoxelY") & 0xFF) << 24 | (long)(g.GetInt("VoxelZ") & 0xFFF) << 12 | (long)(g.GetInt("VoxelX") & 0xFFF);

    // NMSE: a corvette is a ship plus a PlayerShipBase whose UserData is the ship's index; its parts are that base's Objects.
    // The interface sends the whole list: "de" points at an existing part (kept with all its data), the others are new.
    /// <summary>Remplace les pièces d'une corvette. L'ordre compte : le jeu installe les modules des trois premières pièces de chaque famille.</summary>
    static void Corvette(JsonObject P, JsonElement c, IReadOnlyDictionary<string, Objet> catalogue)
    {
        int n = Indice(P.GetArray("ShipOwnership"), c);
        var r = P.GetArray("ShipOwnership")!.GetObject(n).GetObject("Resource");
        if (!Occupe(r) || !(r!.GetString("Filename") ?? "").Contains("BIGGS", StringComparison.OrdinalIgnoreCase)) throw new Refus("Ce vaisseau n'est pas une corvette.");
        var bases = P.GetArray("PersistentPlayerBases"); var b = new List<JsonObject>();
        for (int i = 0; i < (bases?.Length ?? 0); i++) if (bases!.GetObject(i) is { } x && x.GetObject("BaseType")?.GetString("PersistentBaseTypes") == "PlayerShipBase" && x.GetLong("UserData") == n) b.Add(x);
        if (b.Count != 1 || b[0].GetArray("Objects") is not { } avant) throw new Refus("Les pièces de cette corvette n'ont pas été retrouvées.");
        var liste = c.GetProperty("pieces"); if (liste.GetArrayLength() is 0 or > 600) throw new Refus("Cette corvette a trop, ou trop peu, de pièces.");
        long date = DateTimeOffset.UtcNow.ToUnixTimeSeconds(); var pris = new HashSet<int>(); var apres = new List<JsonObject>();
        JsonArray Trois(JsonElement e, string k, double max)
        {
            var t = new JsonArray(); if (e.GetProperty(k).GetArrayLength() != 3) throw new Refus("Une pièce est mal placée.");
            foreach (var v in e.GetProperty(k).EnumerateArray()) { double d = v.GetDouble(); if (!double.IsFinite(d) || Math.Abs(d) > max) throw new Refus("Une pièce est mal placée."); t.Add(d); }
            return t;
        }
        void Placer(JsonObject o, JsonElement e) { o.Set("Position", Trois(e, "p", 200)); o.Set("Up", Trois(e, "u", 1.01)); o.Set("At", Trois(e, "a", 1.01)); o.Set("Timestamp", date); }
        // Teinte dans l'octet du bas, finition dans les bits 24 et 25.
        long Teinte(JsonElement e) { long v = e.GetProperty("c").GetInt64(); return (v & 0xFF) <= 150 && v >> 24 is >= 0 and <= 3 && (v & 0xFFFF00) == 0 ? v : throw new Refus("Couleur inconnue."); }
        foreach (var e in liste.EnumerateArray())
            if (e.TryGetProperty("de", out var de))
            {
                int k = de.GetInt32(); if (k < 0 || k >= avant.Length || !pris.Add(k)) throw new Refus("Une pièce est utilisée deux fois.");
                var o = avant.GetObject(k);
                if (e.TryGetProperty("p", out _)) Placer(o, e);
                if (e.TryGetProperty("c", out _)) o.Set("UserData", Teinte(e));
                apres.Add(o);
            }
            else
            {
                string id = e.GetProperty("id").GetString() ?? "";
                if (!id.StartsWith("B_") || !catalogue.ContainsKey(id)) throw new Refus("Pièce inconnue : " + id);
                var o = new JsonObject(); o.Add("Timestamp", date); o.Add("ObjectID", "^" + id); o.Add("UserData", Teinte(e)); o.Add("Position", null); o.Add("Up", null); o.Add("At", null);
                Placer(o, e); apres.Add(o);
            }
        for (int i = 0; i < avant.Length; i++) if (!pris.Contains(i) && avant.GetObject(i).GetString("ObjectID") == "^U_PARAGON") throw new Refus("Le repère central d'une corvette ne se retire pas.");
        if (!apres.Any(o => o.GetString("ObjectID")!.StartsWith("^B_COK_"))) throw new Refus("Il faut un cockpit.");
        avant.Clear(); foreach (var o in apres) avant.Add(o);
        b[0].Set("LastUpdateTimestamp", date);
    }

    static void Base(JsonObject P, JsonElement c)
    {
        var l = P.GetArray("PersistentPlayerBases"); var b = l!.GetObject(Indice(l, c));
        if (b.GetObject("BaseType")?.GetString("PersistentBaseTypes") != "HomePlanetBase") throw new Refus("Cette base ne se renomme pas ici.");
        string avant = b.GetString("Name") ?? ""; Nom(b, c);
        // Le téléporteur garde sa propre copie du nom : même adresse, même ancien nom.
        // Le jeu écrit cette adresse en hexadécimal ou en nombre, selon les bases.
        long ad = b.GetString("GalacticAddress") is { } h ? h.StartsWith("0x", StringComparison.OrdinalIgnoreCase) ? Convert.ToInt64(h[2..], 16) : -1 : b.GetLong("GalacticAddress");
        var t = P.GetArray("TeleportEndpoints");
        for (int i = 0; i < (t?.Length ?? 0); i++)
        {
            var x = t!.GetObject(i); if (x.GetString("TeleporterType") != "Base" || x.GetString("Name") != avant) continue;
            var u = x.GetObject("UniverseAddress"); var g = u?.GetObject("GalacticAddress"); if (g == null) continue;
            if (Adresse(u!, g) == ad) x.Set("Name", b.GetString("Name")!);
        }
    }

    // NMSE: same steps as your "Travel to system": address, planet 0, and the player in the ship.
    static void Voyage(JsonObject d, JsonObject P, JsonElement c)
    {
        int V(string k, int min, int max) => c.GetProperty(k).TryGetInt32(out int v) && v >= min && v <= max ? v : throw new Refus("Cette adresse n'existe pas.");
        var (g, x, y, z, s) = (V("galaxie", 0, 255), V("x", -2048, 2047), V("y", -128, 127), V("z", -2048, 2047), V("systeme", 0, 4095));
        var u = P.GetObject("UniverseAddress"); var a = u?.GetObject("GalacticAddress");
        var spawn = d.GetObject(d.GetString("ActiveContext") == "Season" ? "ExpeditionContext" : "BaseContext")?.GetObject("SpawnStateData");
        if (a == null || spawn == null) throw new Refus("Cette sauvegarde n'a pas la structure attendue.");
        RawNumberGuard.SetInt(u, "RealityIndex", g);
        foreach (var (k, v) in new[] { ("VoxelX", x), ("VoxelY", y), ("VoxelZ", z), ("SolarSystemIndex", s), ("PlanetIndex", 0) }) RawNumberGuard.SetInt(a, k, v);
        spawn.Set("LastKnownPlayerState", "InShip");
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
        if (c.TryGetProperty("type", out var ty)) { if (!Flotte.Value.Types.Contains(ty.GetString() ?? "")) throw new Refus("Type de frégate inconnu."); f.GetObject("FrigateClass")!.Set("FrigateClass", ty.GetString()!); }
        if (c.TryGetProperty("race", out var ra)) { if (!Pnj.ContainsKey(ra.GetString() ?? "")) throw new Refus("Équipage inconnu."); f.GetObject("Race")!.Set("AlienRace", ra.GetString()!); }
        if (c.TryGetProperty("graine", out var gr)) { var n0 = f.GetArray("ResourceSeed")!; n0.Set(0, true); n0.Set(1, Graine(gr)); }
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

        var anciens = inv.GetArray("Slots")!; var cases = new HashSet<(int, int)>(); var neufs = new List<JsonObject>(); bool repare = false;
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
                    // Venu d'ailleurs, l'objet suit la limite de son nouvel inventaire, que Demenager vérifie ensuite.
                    if (source != ici && catalogue.TryGetValue((s.GetString("Id") ?? "").TrimStart('^').Split('#')[0], out var fiche) && fiche.Max >= 0) m = Math.Max(m, fiche.Maximum(groupe));
                    if (n.GetInt32() < 1 || n.GetInt32() > m) throw new Refus("Quantité hors limites.");
                    RawNumberGuard.SetInt(s, "Amount", n.GetInt32());
                }
                if (source != ici) Demenager(s, source, ici, groupe, catalogue);
                if (e.TryGetProperty("reparer", out var rep) && rep.GetBoolean()) { s.Set("DamageFactor", 0.0); s.Set("FullyInstalled", true); repare = true; }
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
            if (repare && sp.GetObject(i).GetObject("Type")?.GetString("InventorySpecialSlotType") == "BlockedByBrokenTech") { sp.RemoveAt(i); continue; }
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
        if (x.Max < 0) return; // objet tiré au sort : on garde sa taille de pile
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
        if (x.Max < 0) throw new Refus("Cet objet ne peut pas être créé, seulement déplacé.");
        int max = x.Maximum(groupe), n = x.Type == "Technology" ? max : e.TryGetProperty("q", out var q) ? q.GetInt32() : 1;
        if (n < 1 || n > max) throw new Refus("Quantité hors limites.");
        var t = new JsonObject(); t.Add("InventoryType", x.Type);
        var s = new JsonObject();
        s.Add("Type", t);
        // NMSE: I pick this number at random. Your seed search does it much better, but you asked for the
        // game-derived code not to be reused, so I left it alone.
        // Un module à rang porte un numéro à cinq chiffres, dont le jeu déduit ses effets. Une copie garde celui du module copié.
        s.Add("Id", "^" + id + (x.Numero ? "#" + (e.TryGetProperty("num", out var u) && u.GetString() is { Length: 5 } nu && nu.All(char.IsAsciiDigit) ? nu : Random.Shared.Next(100000).ToString("D5")) : ""));
        s.Add("Amount", n); s.Add("MaxAmount", max); s.Add("DamageFactor", 0.0); s.Add("FullyInstalled", true); s.Add("AddedAutomatically", e.TryGetProperty("auto", out var a) && a.GetBoolean()); s.Add("Index", index);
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
