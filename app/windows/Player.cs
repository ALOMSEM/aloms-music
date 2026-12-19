using System;
using System.IO;
using System.IO.Compression;
using System.Drawing;
using System.Reflection;
using System.Threading;
using System.Net.Http;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("ALOMS MUSIC")]
[assembly: AssemblyCompany("ALOMS")]
[assembly: AssemblyVersion("1.15.0.0")]

static class Launcher {
    internal static readonly string Root = StorageRoot();
    static string StorageRoot() {
        var testPath = Environment.GetEnvironmentVariable("ALOMS_TEST_ROOT");
        if(Environment.GetEnvironmentVariable("ALOMS_TEST_MUTE")=="1" && !String.IsNullOrEmpty(testPath) && Path.IsPathRooted(testPath))
            return Path.GetFullPath(testPath);
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AlomsMusic");
    }
    internal static readonly string Files = Path.Combine(Root, "app", typeof(Launcher).Module.ModuleVersionId.ToString("N"));

    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadLibrary(string path);
    [STAThread]
    static void Main(string[] args) {
        try {
            System.Net.ServicePointManager.SecurityProtocol = System.Net.SecurityProtocolType.Tls12;
            SetProcessDpiAwarenessContext(new IntPtr(-4));
            Directory.CreateDirectory(Files);
            using (var guard = new Mutex(false, "Local\\AlomsMusicInstall")) {
                try { guard.WaitOne(); } catch(AbandonedMutexException) {}
                try {
                    var stamp = Path.Combine(Files, "ready");
                    if (!File.Exists(stamp)) {
                        using(var bytes = Assembly.GetExecutingAssembly().GetManifestResourceStream("assets"))
                        using(var zip = new ZipArchive(bytes, ZipArchiveMode.Read)) {
                            foreach(var entry in zip.Entries) {
                                if(entry.Name.Length == 0) continue;
                                var path = Path.GetFullPath(Path.Combine(Files,entry.FullName));
                                if(!path.StartsWith(Files + Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException();
                                Directory.CreateDirectory(Path.GetDirectoryName(path));
                                entry.ExtractToFile(path,true);
                            }
                        }
                        File.WriteAllText(stamp,"1");
                    }
                } finally { guard.ReleaseMutex(); }
            }
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e) {
                var name = new AssemblyName(e.Name).Name;
                if(name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms")return null;
                return Assembly.LoadFrom(Path.Combine(Files,name+".dll"));
            };
            if(LoadLibrary(Path.Combine(Files,"WebView2Loader.dll")) == IntPtr.Zero) throw new Exception("No se pudo cargar WebView2.");
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Run(Array.IndexOf(args,"--minimized")>=0);
        } catch(Exception ex) {
            MessageBox.Show(ex.Message, "ALOMS MUSIC", MessageBoxButtons.OK,MessageBoxIcon.Error);
        }
    }

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(bool minimized) {Application.Run(new PlayerWindow(minimized));}
}

sealed class PlayerWindow : Form {
    readonly WebView2 browser = new WebView2();
    NativeDeck deck;
    readonly NotifyIcon tray = new NotifyIcon();
    const string StartupKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    const string StartupName = "Aloms Music";
    bool keepInTray, allowExit;
    const string Home = "https://aloms.local/index.html";

    public PlayerWindow(bool minimized) {
        Text = "ALOMS MUSIC";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(850,560);
        var bounds = Screen.PrimaryScreen.WorkingArea;
        using (Graphics canvas = CreateGraphics()) {
            var factor = canvas.DpiX / 96.0;
            Size = new Size(Math.Min(bounds.Width,(int)(1380*factor)),Math.Min(bounds.Height,(int)(870*factor)));
        }
        BackColor = Color.FromArgb(16,16,18);
        browser.DefaultBackgroundColor = BackColor;
        browser.Dock = DockStyle.Fill;
        Controls.Add(browser);
        Shown += Init;
        tray.Text = "ALOMS MUSIC";
        tray.Icon = Icon;
        tray.ContextMenuStrip = new ContextMenuStrip();
        tray.ContextMenuStrip.Items.Add("Abrir ALOMS MUSIC",null,delegate {RestoreWindow();});
        tray.ContextMenuStrip.Items.Add("Salir",null,delegate {allowExit=true;Close();});
        tray.DoubleClick += delegate {RestoreWindow();};
        if(minimized) Shown += delegate {HideInTray();};
        FormClosing += delegate(object sender,FormClosingEventArgs e) {
            if(keepInTray&&!allowExit&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;HideInTray();}
        };
        FormClosed += delegate {tray.Visible=false;tray.ContextMenuStrip.Dispose();tray.Dispose();};
    }
    void HideInTray(){tray.Visible=true;Hide();}
    void RestoreWindow(){Show();WindowState=FormWindowState.Normal;Activate();tray.Visible=false;}

    string StartupStatus(){
        using(var key=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(StartupKey)){
            var command=key==null ? null : key.GetValue(StartupName) as string;
            return command==null ? "off" : command.EndsWith(" --minimized",StringComparison.Ordinal) ? "minimized" : "normal";
        }
    }

    bool WindowCommand(string command,CoreWebView2 view){
        if(!command.StartsWith("window:",StringComparison.Ordinal))return false;
        try{
            if(command=="window:tray:on")keepInTray=true;
            else if(command=="window:tray:off")keepInTray=false;
            else if(command=="window:startup:get") view.PostWebMessageAsString("startup:"+StartupStatus());
            else if(command=="window:startup:off"||command=="window:startup:normal"||command=="window:startup:minimized"){
                if(Environment.GetEnvironmentVariable("ALOMS_TEST_MUTE")=="1")return true;
                using(var key=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(StartupKey)){
                    if(command=="window:startup:off")key.DeleteValue(StartupName,false);
                    else key.SetValue(StartupName,"\""+Application.ExecutablePath+"\""+
                        (command=="window:startup:minimized"?" --minimized":""),Microsoft.Win32.RegistryValueKind.String);
                }
                view.PostWebMessageAsString("startup:"+StartupStatus());
            }
        }catch(UnauthorizedAccessException){view.PostWebMessageAsString("startup:error");}
         catch(IOException){view.PostWebMessageAsString("startup:error");}
         catch(System.Security.SecurityException){view.PostWebMessageAsString("startup:error");}
        return true;
    }

    static void External(string target) {
        Uri uri;
        if(!Uri.TryCreate(target,UriKind.Absolute,out uri) || uri.Scheme!="https") return;
        if(IsMusic(uri) || IsPeerTubeSource(uri) || uri.Host=="www.deezer.com" || uri.Host=="open.spotify.com" || uri.Host=="accounts.spotify.com" || uri.Host=="audius.co" || uri.Host=="www.jamendo.com" || uri.Host=="commons.wikimedia.org" || uri.Host=="creativecommons.org" || uri.Host=="www.spotify.com"){
            try {Process.Start(new ProcessStartInfo(uri.AbsoluteUri){ UseShellExecute=true });} catch {}
        }
    }
    static readonly HttpClient CatalogClient = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) {
        Timeout = TimeSpan.FromSeconds(12), MaxResponseContentBufferSize = 8000000
    };

    internal static bool OpenAudioUri(Uri uri) {
        if(uri.Scheme!="https" || !uri.IsDefaultPort || uri.UserInfo.Length!=0)return false;
        if(Regex.IsMatch(uri.Host,@"^prod-\d+\.storage\.jamendo\.com$")){
            var q=System.Web.HttpUtility.ParseQueryString(uri.Query);
            return uri.AbsolutePath=="/" && Regex.IsMatch(q["trackid"]??"",@"^\d+$") &&
                Regex.IsMatch(q["format"]??"",@"^mp3[12]$");
        }
        return uri.Host=="upload.wikimedia.org" && uri.AbsolutePath.StartsWith("/wikipedia/commons/",StringComparison.Ordinal)
            && Regex.IsMatch(uri.AbsolutePath,@"\.(ogg|oga|opus|mp3|wav|flac)$",RegexOptions.IgnoreCase);
    }
    static readonly HttpClient AudioClient = new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){
        Timeout=TimeSpan.FromSeconds(80),MaxResponseContentBufferSize=83886080
    };

    static async void Catalog(object sender, CoreWebView2WebResourceRequestedEventArgs args) {
        var deferral = args.GetDeferral();
        var view = (CoreWebView2)sender;
        var data = new byte[0];
        int status = 502;
        string mime="application/json; charset=utf-8";
        try {
            var uri = new Uri(args.Request.Uri);
            if (args.Request.Method != "GET" || uri.Host != "catalog.aloms.invalid") {
                status = 403;
            } else if(uri.AbsolutePath=="/open-audio"){
                Uri source;
                var file=System.Web.HttpUtility.ParseQueryString(uri.Query)["file"];
                if(!Uri.TryCreate(file,UriKind.Absolute,out source)||!OpenAudioUri(source))status=403;
                else {
                    using(var response=await AudioClient.GetAsync(source)){
                        var ct=response.Content.Headers.ContentType;
                        if(response.IsSuccessStatusCode && ct!=null && (ct.MediaType.StartsWith("audio/") ||
                            ct.MediaType=="application/ogg" || ct.MediaType=="application/octet-stream")){
                            mime=ct.MediaType;
                            data=await response.Content.ReadAsByteArrayAsync();
                            status=200;
                        }
                    }
                }
            } else if (
                !Regex.IsMatch(uri.AbsolutePath, @"^/(search/(track|album|artist|playlist)|artist/[0-9]+/(top|albums)|playlist/[0-9]+/tracks|album/[0-9]+/tracks|(track|artist|album|playlist)/[0-9]+)$")) {
                status = 403;
            } else {
                using (var response = await CatalogClient.GetAsync("https://api.deezer.com" + uri.PathAndQuery)) {
                    data = await response.Content.ReadAsByteArrayAsync();
                    status = (int)response.StatusCode;
                }
            }
        } catch (HttpRequestException) {
        } catch (System.Threading.Tasks.TaskCanceledException) {
        } finally {
            try {
                args.Response = view.Environment.CreateWebResourceResponse(new MemoryStream(data),status,status==200?"OK":"Unavailable",
                    "Content-Type: "+mime+"\r\nAccess-Control-Allow-Origin: https://aloms.local\r\nCache-Control: no-store");
                deferral.Complete();
            } catch (InvalidOperationException) {}
        }
    }

    static bool IsPeerTubeSource(Uri url) {
        if(!url.IsDefaultPort || url.UserInfo.Length!=0 || !url.AbsolutePath.StartsWith("/videos/watch/",StringComparison.Ordinal))return false;
        return url.Host=="video.blender.org" || url.Host=="tilvids.com" || url.Host=="framatube.org" ||
            url.Host=="video.hardlimit.com" || url.Host=="tube-sciences-technologies.apps.education.fr";
    }
    static bool IsMusic(Uri url) {
        return url.Scheme=="https" && url.IsDefaultPort && (url.Host=="music.youtube.com" ||
            url.Host=="www.youtube.com" || url.Host=="m.youtube.com");
    }
    async void Init(object sender, EventArgs e) {
        try {
            CatalogClient.DefaultRequestHeaders.UserAgent.ParseAdd("ALOMSMusic/1.15");
            AudioClient.DefaultRequestHeaders.UserAgent.ParseAdd("ALOMSMusic/1.15 (open-licensed audio player)");
            var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Launcher.Root,"Profile"),options);
            await browser.EnsureCoreWebView2Async(env);
            var view = browser.CoreWebView2;
            view.Settings.AreDevToolsEnabled = false;
            view.Settings.AreDefaultContextMenusEnabled = false;
            view.Settings.IsStatusBarEnabled = false;
            view.Settings.IsWebMessageEnabled = true;
            view.Settings.AreHostObjectsAllowed = false;
            view.SetVirtualHostNameToFolderMapping("aloms.local",Path.Combine(Launcher.Files,"web"),CoreWebView2HostResourceAccessKind.Deny);
            FormBorderStyle savedBorder = FormBorderStyle;
            FormWindowState savedState = WindowState;
            var savedBounds = Bounds;
            view.ContainsFullScreenElementChanged += delegate {
                if(view.ContainsFullScreenElement){
                    savedBorder=FormBorderStyle;
                    savedState=WindowState;
                    savedBounds=savedState==FormWindowState.Normal?Bounds:RestoreBounds;
                    FormBorderStyle=FormBorderStyle.None;
                    WindowState=FormWindowState.Maximized;
                }else {
                    WindowState=FormWindowState.Normal;
                    FormBorderStyle=savedBorder;
                    Bounds=savedBounds;
                    WindowState=savedState;
                }
            };
            view.NavigationStarting += delegate(object obj, CoreWebView2NavigationStartingEventArgs a){
                if(a.Uri!=Home){a.Cancel=true;External(a.Uri);}
            };
            view.NewWindowRequested += delegate(object obj, CoreWebView2NewWindowRequestedEventArgs a){
                a.Handled=true;
                if(a.IsUserInitiated)External(a.Uri);
            };
            view.AddWebResourceRequestedFilter("https://catalog.aloms.invalid/*", CoreWebView2WebResourceContext.All);
            view.WebResourceRequested += Catalog;
            deck = new NativeDeck(Path.Combine(Launcher.Files,"web"), view.PostWebMessageAsString);
            view.WebMessageReceived += delegate(object obj, CoreWebView2WebMessageReceivedEventArgs message) {
                if(message.Source!=Home)return;
                try {
                    var data=message.TryGetWebMessageAsString();
                    if(!WindowCommand(data,view))deck.Handle(data);
                } catch(ArgumentException) {}
            };
            FormClosed += delegate { deck.Dispose(); };
            view.Navigate(Home);
        } catch(Exception ex) {
            MessageBox.Show("No se pudo iniciar Microsoft Edge WebView2. "+ex.Message,Text);
            Close();
        }
    }
}
