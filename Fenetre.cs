#if FENETRE
using System.Collections.Concurrent;
using System.Drawing;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;

namespace Editeur;

// NMSE: a bare Win32 window around WebView2, only there to get rid of the Windows title bar. You already have WinForms,
// so you won't need this file: a WebView2 control pointed at the same page does the job.
/// <summary>La fenêtre de l'éditeur : sans bandeau Windows, l'interface dessine le sien. Elle repose sur WebView2, présent sur tout Windows récent.</summary>
[System.Runtime.Versioning.SupportedOSPlatform("windows")]
static class Fenetre
{
    /// <summary>Vrai si l'éditeur a sa propre fenêtre, faux s'il s'affiche dans Edge.</summary>
    public static bool Propre { get; private set; }
    const int MinL = 860, MinH = 560;
    const uint Fermeture = 0x0010, Reveil = 0x8001, Clavier = 0x8002;
    static readonly string Dossier = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "EditeurSauvegardeNMS");
    static readonly Color Fond = Color.FromArgb(0x12, 0x3b, 0x40);

    static IntPtr h; static CoreWebView2Controller? vue; static bool montree; static int essaisClavier; static bool? agrandie; static string adresse = "";
    static readonly Procedure procedure = Message; // gardé ici : Windows l'appelle tant que la fenêtre existe

    /// <summary>Ouvre la fenêtre sur son propre fil. Rend faux si WebView2 manque : il faut alors passer par Edge.</summary>
    public static bool Ouvrir(string url, Action fermee)
    {
        try { if (string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString())) return false; }
        catch (Exception e) when (e is WebView2RuntimeNotFoundException or DllNotFoundException or COMException) { return false; }
        adresse = url; Propre = true;
        var fil = new Thread(() => { try { Boucle(); } catch (Exception e) { Noter(e); } fermee(); }) { Name = "Fenêtre" };
        fil.SetApartmentState(ApartmentState.STA); fil.Start();
        return true;
    }
    static void Noter(Exception e) { try { Directory.CreateDirectory(Dossier); File.WriteAllText(Path.Combine(Dossier, "erreur.txt"), e.ToString()); } catch (IOException) { } }

    // --- Tâches à exécuter sur le fil de la fenêtre --------------------------------
    sealed class Suite : SynchronizationContext
    {
        public readonly ConcurrentQueue<(SendOrPostCallback, object?)> File = new();
        public override void Post(SendOrPostCallback f, object? x) { File.Enqueue((f, x)); PostMessageW(h, Reveil, 0, 0); }
        public override SynchronizationContext CreateCopy() => this;
    }
    static readonly Suite suite = new();

    static void Boucle()
    {
        SynchronizationContext.SetSynchronizationContext(suite);
        IntPtr instance = GetModuleHandleW(null), icone = LoadIconW(instance, 32512);
        var classe = new Classe { Taille = (uint)Marshal.SizeOf<Classe>(), Style = 3, Procedure = Marshal.GetFunctionPointerForDelegate(procedure), Instance = instance, Icone = icone, Petite = icone, Curseur = LoadCursorW(0, 32512), Fond = CreateSolidBrush((uint)(Fond.R | Fond.G << 8 | Fond.B << 16)), Nom = "EditeurSauvegardeNMS" };
        if (RegisterClassExW(ref classe) == 0) throw new InvalidOperationException("RegisterClassExW " + Marshal.GetLastWin32Error());

        var travail = new Cadre(); SystemParametersInfoW(0x30, 0, ref travail, 0);
        double e = Math.Max(1, GetDpiForSystem() / 96.0); var (l0, h0, max) = Place();
        int l = Math.Min((int)(l0 * e), travail.D - travail.G), t = Math.Min((int)(h0 * e), travail.B - travail.H);
        h = CreateWindowExW(0, "EditeurSauvegardeNMS", "NMS Save Editor", 0x00CF0000, travail.G + (travail.D - travail.G - l) / 2, travail.H + (travail.B - travail.H - t) / 2, l, t, 0, 0, instance, 0);
        if (h == 0) throw new InvalidOperationException("CreateWindowExW " + Marshal.GetLastWin32Error());
        agrandirAuDepart = max;
        int coins = 2; DwmSetWindowAttribute(h, 33, ref coins, 4); // angles arrondis (Windows 11)
        SetWindowPos(h, 0, 0, 0, 0, 0, 0x37); // recalcule le cadre
        SetTimer(h, 1, 8000, 0); // la page tarde : mieux vaut une fenêtre vide que rien
        _ = Charger();
        while (GetMessageW(out var m, 0, 0, 0) > 0) { TranslateMessage(ref m); DispatchMessageW(ref m); }
    }
    static bool agrandirAuDepart;

    static async Task Charger()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Dossier, "Affichage"));
            var c = await env.CreateCoreWebView2ControllerAsync(h); vue = c;
            c.DefaultBackgroundColor = Fond; Ajuster();
            var w = c.CoreWebView2; w.Settings.IsStatusBarEnabled = false; w.Settings.AreDevToolsEnabled = false; w.Settings.AreDefaultContextMenusEnabled = false; w.Settings.IsPasswordAutosaveEnabled = false; w.Settings.IsZoomControlEnabled = true;
            string racine = adresse[..(adresse.IndexOf("/#", StringComparison.Ordinal) + 1)];
            w.NavigationStarting += (_, a) => a.Cancel = !a.Uri.StartsWith(racine, StringComparison.Ordinal);
            w.NewWindowRequested += (_, a) =>
            {
                a.Handled = true;
                // Les liens de la page « À propos » s'ouvrent dans le navigateur du joueur. Rien d'autre ne sort de la fenêtre.
                if (a.Uri.StartsWith("https://github.com/", StringComparison.Ordinal)) try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(a.Uri) { UseShellExecute = true })?.Dispose(); } catch { }
            };
            w.WebMessageReceived += (_, a) => { if (a.Source.StartsWith(racine, StringComparison.Ordinal)) Ordre(a.TryGetWebMessageAsString()); };
            w.NavigationCompleted += (_, _) => { Montrer(); Taille(true); };
            w.Navigate(adresse);
        }
        catch (Exception e) { Noter(e); DestroyWindow(h); }
    }

    static void Montrer()
    {
        if (montree) return; montree = true; KillTimer(h, 1);
        ShowWindow(h, agrandirAuDepart ? 3 : 1); SetForegroundWindow(h);
        if (vue == null) return; vue.IsVisible = true; Ajuster(); PostMessageW(h, Clavier, 0, 0);
    }
    static void Ajuster() { if (vue != null && GetClientRect(h, out var r)) vue.Bounds = new Rectangle(0, 0, r.D, r.B); }
    static void Taille(bool toujours) { bool z = IsZoomed(h); if (vue == null || !toujours && z == agrandie) return; agrandie = z; vue.CoreWebView2.PostWebMessageAsString(z ? "agrandie" : "normale"); }

    // --- Demandes de la page --------------------------------------------------------
    static void Ordre(string? o)
    {
        switch (o)
        {
            case "glisser": Saisir(2); break;
            case "haut": Saisir(12); break;
            case "reduire": ShowWindow(h, 6); break;
            case "agrandir": ShowWindow(h, IsZoomed(h) ? 9 : 3); break;
            case "plein": PleinEcran(true); break;
            case "fenetre": PleinEcran(false); break;
            case "fermer": PostMessageW(h, Fermeture, 0, 0); break;
            case "recu": KillTimer(h, 2); break;
            case "fin": KillTimer(h, 2); Retenir(); DestroyWindow(h); break;
        }
    }
    // Plein écran : la même fenêtre, sans bord, à la taille exacte de l'écran où elle se trouve. Sa place d'avant est rendue en sortant.
    static bool plein; static Emplacement avant;
    static void PleinEcran(bool oui)
    {
        if (oui == plein) return;
        if (oui)
        {
            avant = new Emplacement { Taille = (uint)Marshal.SizeOf<Emplacement>() }; var e = new Ecran { Taille = (uint)Marshal.SizeOf<Ecran>() };
            if (!GetWindowPlacement(h, ref avant) || !GetMonitorInfoW(MonitorFromWindow(h, 2), ref e)) return;
            plein = true; SetWindowLongW(h, -16, GetWindowLongW(h, -16) & ~0x01CF0000);
            SetWindowPos(h, 0, e.Tout.G, e.Tout.H, e.Tout.D - e.Tout.G, e.Tout.B - e.Tout.H, 0x0220);
        }
        else
        {
            plein = false; SetWindowLongW(h, -16, GetWindowLongW(h, -16) | 0x00CF0000);
            SetWindowPlacement(h, ref avant); SetWindowPos(h, 0, 0, 0, 0, 0, 0x0237);
        }
        Ajuster(); Taille(true);
    }
    static void Saisir(int zone) { GetCursorPos(out var p); ReleaseCapture(); PostMessageW(h, 0x00A1, zone, (p.Y & 0xffff) << 16 | p.X & 0xffff); }

    static IntPtr Message(IntPtr f, uint m, IntPtr w, IntPtr l)
    {
        try
        {
            switch (m)
            {
                case Reveil: while (suite.File.TryDequeue(out var x)) x.Item1(x.Item2); return 0;
                case 0x0083 when plein: return 0; // plein écran : ni bord ni bandeau
                case 0x0083 when w != 0: // cadre : on garde les bords (redimensionnement, ombre, angles) et on rend le bandeau à l'interface
                    int haut = Marshal.PtrToStructure<Cadre>(l).H; var d = DefWindowProcW(f, m, w, l); if (d != 0) return d;
                    var r = Marshal.PtrToStructure<Cadre>(l); r.H = haut;
                    if (IsZoomed(f)) { uint p = GetDpiForWindow(f); r.H += GetSystemMetricsForDpi(33, p) + GetSystemMetricsForDpi(92, p); }
                    Marshal.StructureToPtr(r, l, false); return 0;
                case 0x0024: // taille minimale
                    double e = Math.Max(96, GetDpiForWindow(f)) / 96.0; Marshal.WriteInt32(l, 24, (int)(MinL * e)); Marshal.WriteInt32(l, 28, (int)(MinH * e)); return 0;
                case 0x0005: if (w != 1) { Ajuster(); Taille(false); } return 0;
                case 0x0003: vue?.NotifyParentWindowPositionChanged(); return 0;
                case 0x0007: PostMessageW(f, Clavier, 0, 0); return 0;
                case Clavier: // le clavier va à la page, une fois que Windows a fini d'activer la fenêtre
                    if (GetFocus() != f) SetFocus(f); // défaut provoqué : jamais de demande à la page ici
                    File.AppendAllText(Path.Combine(Path.GetTempPath(), "clavier.txt"), $"[demande premier-plan={GetForegroundWindow() == f} cadre={GetFocus() == f} montree={montree}] "); essaisClavier = 0; SetTimer(f, 3, 250, 0); return 0;
                case 0x0113 when w == 3: // au premier démarrage, il revient parfois sur le cadre : on le rend à la page, pendant 10 s
                    if (++essaisClavier > (Environment.GetEnvironmentVariable("N") is "1" or "2" ? 0 : 40)) KillTimer(f, 3);
                    else if (montree && GetFocus() == f && GetForegroundWindow() == f) { File.AppendAllText(Path.Combine(Path.GetTempPath(), "clavier.txt"), $"[REPRISE {essaisClavier} "); vue?.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); File.AppendAllText(Path.Combine(Path.GetTempPath(), "clavier.txt"), $"apres={GetFocus() == f}] "); }
                    return 0;
                case 0x02E0: var n = Marshal.PtrToStructure<Cadre>(l); SetWindowPos(f, 0, n.G, n.H, n.D - n.G, n.B - n.H, 0x14); return 0;
                case 0x0113: KillTimer(f, w); if (w == 1) Montrer(); else { Retenir(); DestroyWindow(f); } return 0;
                case Fermeture: // la page peut avoir des changements à enregistrer : elle décide. Sans réponse, on ferme.
                    if (vue == null || !montree) DestroyWindow(f); else { SetTimer(f, 2, 2500, 0); vue.CoreWebView2.PostWebMessageAsString("fermer"); }
                    return 0;
                case 0x0002: try { vue?.Close(); } catch (COMException) { } PostQuitMessage(0); return 0;
            }
        }
        catch (Exception e) when (m != 0x0083) { Noter(e); if (m == Fermeture) DestroyWindow(f); }
        return DefWindowProcW(f, m, w, l);
    }

    // --- Taille retenue d'une fois sur l'autre --------------------------------------
    static (int, int, bool) Place()
    {
        try { var t = File.ReadAllText(Path.Combine(Dossier, "fenetre.txt")).Split(' '); int l = int.Parse(t[0]), n = int.Parse(t[1]); if (l >= MinL && n >= MinH) return (l, n, t[2] == "1"); }
        catch (Exception e) when (e is IOException or FormatException or IndexOutOfRangeException or OverflowException or UnauthorizedAccessException) { }
        return (1440, 940, false);
    }
    static void Retenir()
    {
        var p = new Emplacement { Taille = (uint)Marshal.SizeOf<Emplacement>() }; if (!montree || !GetWindowPlacement(h, ref p)) return;
        if (plein) p = avant;
        double e = Math.Max(96, GetDpiForWindow(h)) / 96.0; var r = p.Normal;
        try { Directory.CreateDirectory(Dossier); File.WriteAllText(Path.Combine(Dossier, "fenetre.txt"), $"{(int)Math.Round((r.D - r.G) / e)} {(int)Math.Round((r.B - r.H) / e)} {(plein ? avant.Affichage == 3 ? 1 : 0 : IsZoomed(h) ? 1 : 0)}"); }
        catch (Exception x) when (x is IOException or UnauthorizedAccessException) { }
    }

    // --- Windows ---------------------------------------------------------------------
    delegate IntPtr Procedure(IntPtr h, uint m, IntPtr w, IntPtr l);
    [StructLayout(LayoutKind.Sequential)] struct Cadre { public int G, H, D, B; }
    [StructLayout(LayoutKind.Sequential)] struct Coin { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct Msg { public IntPtr H; public uint M; public IntPtr W, L; public uint Temps; public Coin P; public uint Prive; }
    [StructLayout(LayoutKind.Sequential)] struct Emplacement { public uint Taille, Options, Affichage; public Coin Min, Max; public Cadre Normal; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Classe { public uint Taille, Style; public IntPtr Procedure; public int A, B; public IntPtr Instance, Icone, Curseur, Fond; public string? Menu; public string Nom; public IntPtr Petite; }
    [StructLayout(LayoutKind.Sequential)] struct Ecran { public uint Taille; public Cadre Tout, Utile; public uint Options; }
    const string U = "user32.dll";
    [DllImport(U, CharSet = CharSet.Unicode, SetLastError = true)] static extern ushort RegisterClassExW(ref Classe c);
    [DllImport(U, CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateWindowExW(uint x, string c, string t, uint s, int a, int b, int l, int h, IntPtr p, IntPtr m, IntPtr i, IntPtr z);
    [DllImport(U)] static extern IntPtr DefWindowProcW(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport(U)] static extern bool DestroyWindow(IntPtr h);
    [DllImport(U)] static extern bool ShowWindow(IntPtr h, int c);
    [DllImport(U)] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport(U)] static extern bool IsZoomed(IntPtr h);
    [DllImport(U)] static extern bool GetClientRect(IntPtr h, out Cadre r);
    [DllImport(U)] static extern bool GetWindowPlacement(IntPtr h, ref Emplacement p);
    [DllImport(U)] static extern bool SetWindowPlacement(IntPtr h, ref Emplacement p);
    [DllImport(U)] static extern IntPtr MonitorFromWindow(IntPtr h, uint o);
    [DllImport(U)] static extern bool GetMonitorInfoW(IntPtr e, ref Ecran i);
    [DllImport(U)] static extern int GetWindowLongW(IntPtr h, int i);
    [DllImport(U)] static extern int SetWindowLongW(IntPtr h, int i, int v);
    [DllImport(U)] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int l, int t, uint o);
    [DllImport(U)] static extern uint GetDpiForWindow(IntPtr h);
    [DllImport(U)] static extern uint GetDpiForSystem();
    [DllImport(U)] static extern int GetSystemMetricsForDpi(int i, uint d);
    [DllImport(U)] static extern bool SystemParametersInfoW(uint a, uint b, ref Cadre r, uint c);
    [DllImport(U)] static extern IntPtr LoadIconW(IntPtr i, IntPtr n);
    [DllImport(U)] static extern IntPtr LoadCursorW(IntPtr i, IntPtr n);
    [DllImport(U)] static extern IntPtr SetTimer(IntPtr h, IntPtr i, uint t, IntPtr f);
    [DllImport(U)] static extern bool KillTimer(IntPtr h, IntPtr i);
    [DllImport(U)] static extern IntPtr GetForegroundWindow();
    [DllImport(U)] static extern IntPtr GetFocus();
    [DllImport(U)] static extern IntPtr SetFocus(IntPtr h);
    [DllImport(U)] static extern bool PostMessageW(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport(U)] static extern void PostQuitMessage(int c);
    [DllImport(U)] static extern int GetMessageW(out Msg m, IntPtr h, uint a, uint b);
    [DllImport(U)] static extern bool TranslateMessage(ref Msg m);
    [DllImport(U)] static extern IntPtr DispatchMessageW(ref Msg m);
    [DllImport(U)] static extern bool GetCursorPos(out Coin p);
    [DllImport(U)] static extern bool ReleaseCapture();
    [DllImport("gdi32.dll")] static extern IntPtr CreateSolidBrush(uint c);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandleW(string? n);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int t);
}
#endif
