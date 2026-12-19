using System;
using System.Collections.Generic;
using System.IO;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Windows.Media;
using System.Text.RegularExpressions;

// Uses Windows MediaPlayer for audio served by ALOMS and the supported catalogues.
sealed class NativeDeck : IDisposable {
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 400000 };
    readonly Action<string> send;
    readonly Timer ticker = new Timer { Interval = 300 };
    MediaPlayer engine, outgoing;
    string outgoingFile;
    readonly Timer fadeTimer = new Timer { Interval = 30 };
    readonly System.Diagnostics.Stopwatch fadeClock = new System.Diagnostics.Stopwatch();
    double fadeLength, outgoingVolume, volume = 1;
    int id;
    bool ended, ready, requested;
    string spool;
    string assetFolder;
    bool testMute = Environment.GetEnvironmentVariable("ALOMS_TEST_MUTE") == "1";

    public NativeDeck(string assetFolder, Action<string> send) {
        this.assetFolder = assetFolder;
        this.send = send;
        ticker.Tick += delegate { if (engine != null && ready) Emit("time"); };
        fadeTimer.Tick += delegate { UpdateFade(); };
    }

    void Emit(string name) {
        send("deck:" + json.Serialize(new { id = id, @event = name, overlap = outgoing != null,
            time = engine == null || !ready ? 0 : engine.Position.TotalSeconds,
            duration = engine == null || !ready || !engine.NaturalDuration.HasTimeSpan
                ? 0 : engine.NaturalDuration.TimeSpan.TotalSeconds }));
    }

    double FadeProgress { get {return outgoing == null ? 1 : Math.Min(1,fadeClock.Elapsed.TotalSeconds/fadeLength); } }

    void FinishFade() {
        fadeTimer.Stop();
        fadeClock.Reset();
        var last=outgoing;
        outgoing=null;
        if(last!=null)last.Close();
        if(outgoingFile!=null){
            try{File.Delete(outgoingFile);}catch(IOException){}
            outgoingFile=null;
        }
        if(engine!=null)engine.Volume=volume;
    }

    void UpdateFade() {
        var mix=FadeProgress;
        if(mix>=1){FinishFade();return;}
        outgoing.Volume=outgoingVolume*(1-mix);
        if(engine!=null)engine.Volume=volume*mix;
    }

    void Retire(double seconds) {
        FinishFade();
        if(engine==null || !ready || !requested || ended){Reset();return;}
        ticker.Stop();
        outgoing=engine;
        outgoingFile=spool;
        outgoingVolume=outgoing.Volume;
        engine=null;spool=null;ready=requested=false;
        fadeLength=Math.Max(.15,Math.Min(12,seconds));
        fadeClock.Restart();
        fadeTimer.Start();
    }

    void Reset() {
        ticker.Stop();
        var last = engine;
        engine = null;
        if(last != null) last.Close();
        ready = requested = ended = false;
        if (spool != null) {
            try { File.Delete(spool); } catch (IOException) {}
            spool = null;
        }
    }

    static T Read<T>(Dictionary<string,object> command, string field, T fallback) {
        object value;
        return command.TryGetValue(field,out value) && value != null
            ? (T)Convert.ChangeType(value, typeof(T), System.Globalization.CultureInfo.InvariantCulture) : fallback;
    }

    void Settings(Dictionary<string,object> command) {
        if (engine == null) return;
        volume = testMute ? 0 : Math.Max(0,Math.Min(1,Read(command,"volume",1.0)));
        engine.Volume = volume * FadeProgress;
        engine.SpeedRatio = Math.Max(0.5,Math.Min(2,Read(command,"rate",1.0)));
    }

    void Prepare(Uri uri, Dictionary<string,object> command) {
        var player = new MediaPlayer();
        engine = player;
        requested = true;
        player.MediaOpened += delegate {
            if (engine != player) return;
            ready = true;
            Emit("ready");
            if (requested) { player.Play(); Emit("playing"); }
        };
        player.MediaEnded += delegate {
            if (engine == player) { ended = true; requested = false; Emit("ended"); }
        };
        player.MediaFailed += delegate {
            if (engine == player) Emit("error");
        };
        Settings(command);
        player.Open(uri);
        ticker.Start();
    }

    public void Handle(string message) {
        int requestId = 0;
        try {
            var command = json.Deserialize<Dictionary<string,object>>(message);
            var action = Read(command,"deck","");
            requestId = Read(command,"id",0);
            if(action == "begin") {
                Reset();
                id = requestId;
                var src = Read(command,"url","");
                if(src == "local") {
                    var format = Read(command,"extension","").ToLowerInvariant();
                    if(!Regex.IsMatch(format,@"^(mp3|wav|flac|ogg|opus|aac|m4a|wma|mp4|webm|aiff)$"))format = "mp3";
                    spool = Path.Combine(Path.GetTempPath(),"aloms-"+Guid.NewGuid().ToString("N")+"."+format);
                    using(File.Create(spool)) {}
                    Emit("chunk");
                } else if(Regex.IsMatch(src,@"^audio/[0-4]\.mp3$")) {
                    Prepare(new Uri(Path.Combine(assetFolder,src.Replace('/','\\'))),command);
                } else {
                    Uri uri;
                    if(!Uri.TryCreate(src,UriKind.Absolute,out uri) || !PlayerWindow.OpenAudioUri(uri))
                        throw new IOException("Fuente de audio no compatible");
                    Prepare(uri,command);
                }
                return;
            }
            if(requestId != id) return;
            switch(action) {
                case "retire": Retire(Read(command,"seconds",0.0));break;
                case "reset": Reset(); FinishFade(); break;
                case "chunk":
                    var encoded=Read(command,"data","");
                    if(spool==null || encoded.Length>262144) throw new IOException("Bloque incorrecto");
                    var data=Convert.FromBase64String(encoded);
                    using(var file=new FileStream(spool,FileMode.Append)) file.Write(data,0,data.Length);
                    Emit("chunk"); break;
                case "commit": if(spool==null)throw new IOException(); Prepare(new Uri(spool),command);break;
                case "pause":
                    FinishFade();
                    requested=false;
                    if(engine!=null)engine.Pause();
                    Emit("pause"); break;
                case "play":
                    if(engine==null)throw new IOException();
                    if(ended){engine.Position=TimeSpan.Zero;ended=false;}
                    requested=true;engine.Play();if(ready)Emit("playing");break;
                case "seek":
                    FinishFade();
                    if (engine!=null && ready) {
                        engine.Position=TimeSpan.FromSeconds(Math.Max(0,Read(command,"at",0.0)));
                        ended=false;
                        Emit("time");
                    }
                    break;
                case "settings": Settings(command); break;
            }
        } catch(ArgumentException) { if(requestId!=0 && requestId==id)Emit("error"); }
          catch(IOException) { if(requestId!=0 && requestId==id)Emit("error"); }
          catch(InvalidOperationException) { if(requestId!=0 && requestId==id)Emit("error"); }
    }

    public void Dispose() { Reset(); FinishFade(); ticker.Dispose(); fadeTimer.Dispose(); }
}
