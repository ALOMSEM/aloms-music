package music.aloms.player;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import org.json.JSONObject;
import org.json.JSONException;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.DefaultAudioSink;
import org.json.JSONArray;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.PlaybackParameters;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Commands arrive from the app's origin-bound message port on the main thread. */
final class NativeDeck {
    interface Sink { void send(String packet); }
    private final Context context;
    private final Sink sink;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService disk = Executors.newSingleThreadExecutor();
    private ExoPlayer engine, outgoing;
    private File outgoingFile;
    private long fadeStart, fadeDuration;
    private float volume=1, outgoingVolume;
    private final AudioAttributes musicAttributes=new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA)
        .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build();
    private File spool;
    private EqualizerProcessor eq;
    private boolean eqReported;
    private int generation;
    private boolean closed;
    NativeDeck(Context context, Sink sink) {
        this.context = context;
        this.sink = sink;
        disk.execute(()->{
            File[] stale=context.getCacheDir().listFiles((dir,name)->name.startsWith("aloms-track-") && name.endsWith(".media"));
            if(stale!=null)for(File entry:stale)if(entry.lastModified()<System.currentTimeMillis()-86400000L)entry.delete();
        });
    }
    private final Runnable tick = new Runnable() {
        public void run() {
            if (engine == null) return;
            if(eq!=null && eq.processing && !eqReported){eqReported=true;emit("format");}
            emit("time");
            main.postDelayed(this, 500);
        }
    };
    private void emit(String event) {
        try {
            JSONObject packet = new JSONObject().put("id",generation).put("event",event)
                .put("overlap",outgoing!=null && outgoing.isPlaying());
            if(engine != null) packet.put("time",engine.getCurrentPosition()/1000.0)
                .put("duration",Math.max(0,engine.getDuration())/1000.0);
            if(engine!=null && ("ready".equals(event)||"playing".equals(event)||"format".equals(event))) {
                Format f=engine.getAudioFormat();
                if(f!=null) packet.put("format",new JSONObject().put("codec",f.sampleMimeType)
                    .put("hz",Math.max(0,f.sampleRate)).put("channels",Math.max(0,f.channelCount))
                    .put("kbps",Math.max(0,Math.round(f.bitrate/1000f))));
                packet.put("eq",eq!=null && eq.processing);
            }
            sink.send("deck:"+packet.toString());
        } catch(JSONException ignored) {}
    }
    private float fadeProgress(){
        return outgoing==null?1:Math.min(1,(float)(android.os.SystemClock.elapsedRealtime()-fadeStart)/fadeDuration);
    }
    private void finishFade(){
        main.removeCallbacks(blend);
        ExoPlayer last=outgoing;
        outgoing=null;
        if(last!=null)last.release();
        File file=outgoingFile;
        outgoingFile=null;
        if(file!=null)disk.execute(file::delete);
        if(engine!=null){
            engine.setVolume(volume);
            engine.setAudioAttributes(musicAttributes,true);
        }
    }
    private final Runnable blend = new Runnable(){
        public void run(){
            float mix=fadeProgress();
            if(mix>=1){finishFade();return;}
            outgoing.setVolume(outgoingVolume*(1-mix));
            if(engine!=null)engine.setVolume(volume*mix);
            main.postDelayed(this,30);
        }
    };
    private void retire(double seconds){
        finishFade();
        if(engine==null||!engine.isPlaying()){reset();return;}
        main.removeCallbacks(tick);
        outgoing=engine;
        outgoingVolume=outgoing.getVolume();
        outgoingFile=spool;
        engine=null;spool=null;
        fadeStart=android.os.SystemClock.elapsedRealtime();
        fadeDuration=(long)(1000*Math.max(.15,Math.min(12,seconds)));
        main.post(blend);
    }
    private void reset() {
        generation = 0;
        eq=null;
        eqReported=false;
        main.removeCallbacks(tick);
        if(engine != null) { ExoPlayer old=engine; engine=null; old.release(); }
        File old=spool; spool=null;
        if(old!=null) disk.execute(old::delete);
    }
    private void prepare(Uri source, JSONObject command) {
        ExoPlayer.Builder builder=new ExoPlayer.Builder(context);
        if(command.optBoolean("equalizer")){
            final EqualizerProcessor processor=new EqualizerProcessor();
            eq=processor;
            builder=new ExoPlayer.Builder(context,new DefaultRenderersFactory(context){
                @Override protected AudioSink buildAudioSink(Context ctx,boolean useFloat,boolean outputSpeed){
                    return new DefaultAudioSink.Builder(ctx).setAudioProcessors(new AudioProcessor[]{processor}).build();
                }
            });
        }
        final ExoPlayer player=builder.build();
        engine=player;
        player.setAudioAttributes(musicAttributes,outgoing==null);
        player.setHandleAudioBecomingNoisy(true);
        player.addListener(new Player.Listener(){
            @Override public void onPlaybackStateChanged(int state){
                if(engine!=player)return;
                if(state==Player.STATE_ENDED)emit("ended");
                if(state==Player.STATE_READY)emit("ready");
                if(state==Player.STATE_BUFFERING)emit("waiting");
            }
            @Override public void onIsPlayingChanged(boolean playing){
                if(engine==player && playing)emit("playing");
            }
            @Override public void onPlayWhenReadyChanged(boolean ready,int reason){
                if(engine==player && !ready)emit("pause");
            }
            @Override public void onTracksChanged(androidx.media3.common.Tracks tracks){if(engine==player)emit("format");}
            @Override public void onPlayerError(PlaybackException ex){if(engine==player)emit("error");}
        });
        settings(command);
        player.setMediaItem(MediaItem.fromUri(source));
        player.prepare();
        player.play();
        main.post(tick);
    }
    private void settings(JSONObject command){
        if(engine==null)return;
        float rate=(float)Math.max(.25,Math.min(3,command.optDouble("rate",1)));
        engine.setPlaybackParameters(new PlaybackParameters(rate,command.optBoolean("pitch",true)?1:rate));
        if(eq!=null){
            double[] levels=new double[6];
            JSONArray bands=command.optJSONArray("eqBands");
            if(command.optBoolean("equalizer") && bands!=null)for(int i=0;i<levels.length;i++) levels[i]=bands.optDouble(i,0);
            eq.levels(levels);
        }
        engine.setSkipSilenceEnabled(command.optBoolean("skipSilence",false));
        volume=(float)Math.max(0,Math.min(1,command.optDouble("volume",1)));
        engine.setVolume(volume*fadeProgress());
    }
    void handle(JSONObject command){
        if(closed)return;
        String action=command.optString("deck");
        int id=command.optInt("id");
        try {
            if("begin".equals(action)){
                reset(); generation=id;
                String src=command.optString("url");
                if("local".equals(src)){
                    spool=File.createTempFile("aloms-track-", ".media",context.getCacheDir());
                    emit("chunk");
                }else if(src.matches("audio/[0-9]+\\.mp3")){
                    prepare(Uri.parse("asset:///"+src),command);
                }else{
                    Uri uri=Uri.parse(src);
                    if(!music.aloms.player.Player.openAudioUri(uri))
                        throw new IOException("Fuente desconocida");
                    prepare(uri,command);
                }
                return;
            }
            if(id!=generation)return;
            switch(action){
                case "retire": retire(command.optDouble("seconds",0)); break;
                case "reset": reset(); finishFade(); break;
                case "chunk":
                    final File file=spool;
                    final String encoded=command.getString("data");
                    if(file==null || encoded.length()>262144)throw new IOException("Bloque incorrecto");
                    disk.execute(()->{
                        boolean ok=true;
                        try(FileOutputStream output=new FileOutputStream(file,true)){
                            output.write(Base64.decode(encoded,Base64.DEFAULT));
                        }catch(IOException|IllegalArgumentException ex){ok=false;}
                        final boolean wrote=ok;
                        main.post(()->{if(!closed && id==generation)emit(wrote?"chunk":"error");});
                    });break;
                case "commit": if(spool==null)throw new IOException();prepare(Uri.fromFile(spool),command);break;
                case "pause": finishFade(); if(engine!=null)engine.pause();break;
                case "play":
                    if(engine!=null){
                        if(engine.getPlaybackState()==Player.STATE_ENDED)engine.seekTo(0);
                        engine.play();
                    }break;
                case "seek": finishFade(); if(engine!=null)engine.seekTo(Math.max(0,(long)(command.getDouble("at")*1000)));break;
                case "settings": settings(command);break;
            }
        } catch(Exception ex){ emit("error"); }
    }
    void close(){closed=true;reset();finishFade();disk.shutdown();}
}
