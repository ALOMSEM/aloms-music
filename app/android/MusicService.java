package music.aloms.player;

import android.app.*;
import android.content.*;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.IBinder;

public final class MusicService extends Service {
    private static final String CHANNEL="aloms_playback";
    private MediaSession session;
    private static final int NOTICE=8;

    private void send(String command){
        Player player=Player.current.get();
        if(player!=null)player.control(command);
        else stopSelf();
    }
    @Override public void onCreate(){
        super.onCreate();
        NotificationChannel channel=new NotificationChannel(CHANNEL,"Música",NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        session=new MediaSession(this,"ALOMS MUSIC");
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){send("play");}
            @Override public void onPause(){send("pause");}
            @Override public void onSkipToPrevious(){send("prev");}
            @Override public void onSkipToNext(){send("next");}
            @Override public void onStop(){send("pause");stopSelf();}
        });
        session.setActive(true);
    }
    private Notification.Action action(int icon,String text,String command){
        Intent intent=new Intent(this,MusicService.class).setAction(command);
        PendingIntent tap=PendingIntent.getService(this,0,intent,PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(icon,text,tap).build();
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){
        if(intent==null)return START_NOT_STICKY;
        if(intent.getAction()!=null){
            send(intent.getAction());
            return START_NOT_STICKY;
        }
        boolean playing=intent.getBooleanExtra("playing",false);
        String title=intent.getStringExtra("title");
        String artist=intent.getStringExtra("artist");
        session.setMetadata(new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE,title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST,artist).build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_PLAY_PAUSE)
            .setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,PlaybackState.PLAYBACK_POSITION_UNKNOWN,playing?1f:0f).build());
        PendingIntent tap=PendingIntent.getActivity(this,1,new Intent(this,Player.class),PendingIntent.FLAG_IMMUTABLE);
        Notification notification=new Notification.Builder(this,CHANNEL)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(title).setContentText(artist)
            .setContentIntent(tap).setOnlyAlertOnce(true).setOngoing(playing)
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2))
            .addAction(action(android.R.drawable.ic_media_previous,"Anterior","prev"))
            .addAction(playing?action(android.R.drawable.ic_media_pause,"Pausar","pause"):action(android.R.drawable.ic_media_play,"Reproducir","play"))
            .addAction(action(android.R.drawable.ic_media_next,"Siguiente","next")).build();
        if(playing)startForeground(NOTICE,notification);
        else{
            stopForeground(STOP_FOREGROUND_DETACH);
            getSystemService(NotificationManager.class).notify(NOTICE,notification);
        }
        return START_NOT_STICKY;
    }
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public void onTaskRemoved(Intent intent){stopSelf();}
    @Override public void onDestroy(){
        session.release();
        getSystemService(NotificationManager.class).cancel(NOTICE);
        super.onDestroy();
    }
}
