package music.aloms.player;

import android.app.*;
import android.content.*;
import android.os.*;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.ArrayList;
import java.lang.ref.WeakReference;
import org.json.*;

public final class Player extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ORIGIN = "https://" + HOST;
    private static final String HOME = ORIGIN + "/index.html";
    private static final String VIDEO_COMPANION = "com.deniscerri.ytdl";
    private static final int PICK_AUDIO = 112;
    private static final int SAVE_PLAYLISTS = 113;
    private byte[] exportBytes;
    private WebView web;
    private android.widget.FrameLayout layout;
    private ValueCallback<Uri[]> picker;
    private View videoFullscreen;
    private WebChromeClient.CustomViewCallback videoFullscreenCallback;
    private WebMessagePort port;
    private int pageGeneration;
    private NativeDeck deck;
    private boolean running;
    private String pendingLink;
    private final java.util.concurrent.ConcurrentHashMap<String,Uri> shared = new java.util.concurrent.ConcurrentHashMap<>();
    private final ArrayList<Uri> incoming = new ArrayList<>();
    static WeakReference<Player> current = new WeakReference<>(null);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        current = new WeakReference<>(this);
        int color = 0xff101012;
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        layout=new android.widget.FrameLayout(this);
        if((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 35) {
            layout.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                if(videoFullscreen==null)view.setPadding(edges.left,edges.top,edges.right,edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        layout.addView(web);
        setContentView(layout);
        WebSettings settings = web.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if("catalog.aloms.invalid".equals(uri.getHost()))return catalog(uri);
                if(!HOST.equals(uri.getHost())) return null;
                String name = uri.getPath();
                if(name!=null&&name.startsWith("/shared/")){
                    Uri file = shared.remove(name);
                    if(file==null)return missing();
                    try{
                        ContentResolver resolver=getContentResolver();
                        String type=resolver.getType(file);
                        if(!isMediaType(type))return missing();
                        return new WebResourceResponse(type,null,resolver.openInputStream(file));
                    }catch(IOException|SecurityException ex){return missing();}
                }
                if (name == null || !name.matches("/(audio/)?[a-zA-Z0-9._-]+"))return missing();
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(name));
                if(name.endsWith(".js"))mime="text/javascript";
                if(name.endsWith(".woff2"))mime="font/woff2";
                if(name.endsWith(".mp3"))mime="audio/mpeg";
                if(name.endsWith(".webp"))mime="image/webp";
                try {
                    return new WebResourceResponse(mime,"UTF-8",getAssets().open(name.substring(1)));
                } catch(IOException ex){return missing();}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                if(!req.isForMainFrame())return false;
                Uri uri = req.getUrl();
                if(HOME.equals(uri.toString()))return false;
                String host=uri.getHost();
                if("https".equals(uri.getScheme()) && (isMusic(uri)||isPeerTubeSource(uri)||"www.deezer.com".equals(host)||"open.spotify.com".equals(host)||"accounts.spotify.com".equals(host)||"www.jamendo.com".equals(host)||"commons.wikimedia.org".equals(host)||"creativecommons.org".equals(host)||"audius.co".equals(host)||"www.spotify.com".equals(host))){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}
                    catch(ActivityNotFoundException e){Toast.makeText(Player.this,"No hay navegador disponible",Toast.LENGTH_SHORT).show();}
                }
                return true;
            }
            @Override public void onPageFinished(WebView view,String url){
                if(!HOME.equals(url))return;
                connectPage(view,++pageGeneration,0);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onShowCustomView(View view,CustomViewCallback callback) {
                if(videoFullscreen!=null){callback.onCustomViewHidden();return;}
                videoFullscreen=view;
                videoFullscreenCallback=callback;
                layout.addView(view,new android.widget.FrameLayout.LayoutParams(-1,-1));
                layout.setPadding(0,0,0,0);
                web.setVisibility(View.INVISIBLE);
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            }
            @Override public void onHideCustomView(){hideVideoFullscreen();}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params) {
                if(!HOME.equals(view.getUrl()))return false;
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                Intent select=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                select.addCategory(Intent.CATEGORY_OPENABLE);
                String accept=java.util.Arrays.toString(params.getAcceptTypes());
                boolean csv=accept.contains("csv"), json=accept.contains("json"),
                    lyrics=accept.contains("text/plain")&&!csv&&!json;
                select.setType(csv||json||lyrics?"*/*":accept.contains("video/")?"video/*":"audio/*");
                if(csv)select.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"text/csv","text/plain","application/vnd.ms-excel","text/comma-separated-values","application/octet-stream"});
                if(json)select.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
                select.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,!csv&&!json&&!lyrics);
                try{startActivityForResult(select,PICK_AUDIO);}
                catch(ActivityNotFoundException e){picker=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        deck=new NativeDeck(this, packet -> {if(port!=null)port.postMessage(new WebMessage(packet));});
        receive(getIntent());
        web.loadUrl(HOME);
    }
    private void connectPage(WebView view,int serial,int attempt){
        if(web!=view||serial!=pageGeneration||!HOME.equals(view.getUrl()))return;
        view.evaluateJavascript("window.alomsAcceptPort === true", result -> {
            if(web!=view||serial!=pageGeneration||!HOME.equals(view.getUrl()))return;
            if(!"true".equals(result)){
                if(attempt<30)view.postDelayed(()->connectPage(view,serial,attempt+1),100);
                return;
            }
            if(port!=null)port.close();
            WebMessagePort[] ports=view.createWebMessageChannel();
            port=ports[0];
            port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                @Override public void onMessage(WebMessagePort channel, WebMessage message) {
                    try {
                        String value=message.getData();
                        if(value==null)return;
                        JSONObject info=new JSONObject(value);
                        if(info.has("deck")){deck.handle(info);return;}
                        if(info.has("exportPlaylists")){exportPlaylists(info.getString("exportPlaylists"));return;}
                        if(info.has("openVideoCompanion")){openVideoCompanion(info.getString("openVideoCompanion"));return;}
                        boolean playing=info.getBoolean("playing");
                        Intent intent=new Intent(Player.this,MusicService.class);
                        intent.putExtra("title",info.optString("title")).putExtra("artist",info.optString("artist")).putExtra("playing",playing);
                        if(playing){
                            startForegroundService(intent);
                            running=true;
                        }else if(running)startService(intent);
                    }catch(JSONException|IllegalStateException ignored){}
                }
            });
            view.postWebMessage(new WebMessage("am-ready",new WebMessagePort[]{ports[1]}),Uri.parse(ORIGIN));
            deliver();
        });
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        receive(intent);
    }
    private boolean isPeerTubeSource(Uri uri){
        String path=uri.getPath(), host=uri.getHost();
        if(uri.getPort()!=-1 || uri.getUserInfo()!=null || path==null || !path.startsWith("/videos/watch/"))return false;
        return "video.blender.org".equals(host)||"tilvids.com".equals(host)||"framatube.org".equals(host)||
            "video.hardlimit.com".equals(host)||"tube-sciences-technologies.apps.education.fr".equals(host);
    }
    private boolean isMusic(Uri uri){
        return "https".equals(uri.getScheme()) && ("music.youtube.com".equals(uri.getHost()) ||
            "www.youtube.com".equals(uri.getHost()) || "m.youtube.com".equals(uri.getHost()));
    }
    private static boolean isMediaType(String type){
        return type!=null&&(type.startsWith("audio/")||type.startsWith("video/"));
    }
    private void receive(Intent intent){
        if(isMediaType(intent.getType())){
            if(Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())){
                ArrayList<Uri> files=intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if(files!=null)incoming.addAll(files);
            }else if(Intent.ACTION_SEND.equals(intent.getAction())){
                Uri file=intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if(file!=null)incoming.add(file);
                else if(intent.getClipData()!=null&&intent.getClipData().getItemCount()>0)incoming.add(intent.getClipData().getItemAt(0).getUri());
            }else if(Intent.ACTION_VIEW.equals(intent.getAction())&&intent.getType().startsWith("video/")){
                incoming.add(intent.getData());
            }
            if(port!=null)deliver();
            return;
        }
        if(!Intent.ACTION_SEND.equals(intent.getAction()))return;
        String text=intent.getStringExtra(Intent.EXTRA_TEXT);
        if(text==null)return;
        java.util.regex.Matcher link=java.util.regex.Pattern.compile(
            "https://open\\.spotify\\.com/(?:intl-[a-zA-Z-]+/)?(?:artist|track|playlist|album)/[a-zA-Z0-9]{22}|https://(?:(?:www\\.)?deezer\\.com|audius\\.co|(?:(?:music|www|m)\\.)?youtube\\.com|youtu\\.be)/[^\\s]+").matcher(text);
        if(link.find()){
            pendingLink=link.group();
            if(port!=null)deliver();
        }else Toast.makeText(this,"El enlace compartido no es compatible",Toast.LENGTH_SHORT).show();
    }
    private void deliver(){
        if(!incoming.isEmpty()){
            JSONArray list=new JSONArray();
            for(Uri file:incoming){
                if(file==null||!"content".equals(file.getScheme()))continue;
                String path="/shared/"+java.util.UUID.randomUUID().toString();
                String type;
                try{type=getContentResolver().getType(file);}
                catch(RuntimeException ignored){continue;}
                if(!isMediaType(type))continue;
                String name=file.getLastPathSegment();
                try(android.database.Cursor cursor=getContentResolver().query(file,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){
                    if(cursor!=null&&cursor.moveToFirst())name=cursor.getString(0);
                }catch(RuntimeException ignored){}
                try{
                    JSONObject info=new JSONObject();
                    info.put("path",path);
                    info.put("name",name);
                    info.put("kind",type.startsWith("video/")?"video":"audio");
                    list.put(info);
                    shared.put(path,file);
                }catch(JSONException ignored){}
            }
            incoming.clear();
            if(list.length()>0)port.postMessage(new WebMessage("files:"+list.toString()));
        }
        if(pendingLink==null)return;
        port.postMessage(new WebMessage(pendingLink));
        pendingLink=null;
    }
    static boolean openAudioUri(Uri uri){
        if(!"https".equals(uri.getScheme())||uri.getUserInfo()!=null||uri.getPort()!=-1)return false;
        String host=uri.getHost(), path=uri.getPath();
        if(host==null||path==null)return false;
        if(host.matches("prod-[0-9]+\\.storage\\.jamendo\\.com")){
            String id=uri.getQueryParameter("trackid"),format=uri.getQueryParameter("format");
            return "/".equals(path)&&id!=null&&id.matches("[0-9]+")&&format!=null&&format.matches("mp3[12]");
        }
        return "upload.wikimedia.org".equals(host)&&path.startsWith("/wikipedia/commons/")&&path.matches("(?i).+\\.(ogg|oga|opus|mp3|wav|flac)");
    }

    private WebResourceResponse openAudio(Uri request){
        String address=request.getQueryParameter("file");
        if(address==null || address.length()>4096 || !openAudioUri(Uri.parse(address)))return missing();
        HttpURLConnection conn=null;
        try{
            conn=(HttpURLConnection)new URL(address).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("User-Agent","ALOMSMusic/1.8 (open-licensed audio player)");
            if(conn.getResponseCode()!=200)return missing();
            String mime=conn.getContentType();
            if(mime!=null)mime=mime.split(";",2)[0].trim();
            if(mime==null||!(mime.startsWith("audio/")||"application/ogg".equals(mime)||"application/octet-stream".equals(mime)))return missing();
            final HttpURLConnection streamConnection=conn;
            FilterInputStream source=new FilterInputStream(conn.getInputStream()){
                @Override public void close() throws IOException{try{super.close();}finally{streamConnection.disconnect();}}
            };
            HashMap<String,String> headers=new HashMap<>();
            headers.put("Access-Control-Allow-Origin",ORIGIN);
            headers.put("Cache-Control","no-store");
            conn=null;
            return new WebResourceResponse(mime,null,200,"OK",headers,source);
        }catch(IOException ex){return missing();}
        finally{if(conn!=null)conn.disconnect();}
    }
    private WebResourceResponse catalog(Uri uri){
        String path = uri.getEncodedPath();
        if("/open-audio".equals(path))return openAudio(uri);
        if(path==null || !path.matches("/(search/(track|album|artist|playlist)|artist/[0-9]+/(top|albums)|playlist/[0-9]+/tracks|album/[0-9]+/tracks|(track|artist|album|playlist)/[0-9]+)"))return missing();
        HttpURLConnection conn=null;
        try {
            String query = uri.getEncodedQuery();
            String endpoint="https://api.deezer.com"+path+(query==null?"":"?"+query);
            conn = (HttpURLConnection)new URL(endpoint).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(7000);
            conn.setReadTimeout(12000);
            if(conn.getResponseCode()!=200)return missing();
            ByteArrayOutputStream data=new ByteArrayOutputStream();
            try(InputStream stream=conn.getInputStream()){
                byte[] buffer=new byte[16384];
                int n;
                while((n=stream.read(buffer))!=-1) {
                    if(data.size()+n>8000000)return missing();
                    data.write(buffer,0,n);
                }
            }
            HashMap<String,String> headers=new HashMap<>();
            headers.put("Access-Control-Allow-Origin",ORIGIN);
            headers.put("Cache-Control","no-store");
            return new WebResourceResponse("application/json","UTF-8",200,"OK",headers,new ByteArrayInputStream(data.toByteArray()));
        }catch(IOException ex){return missing();}
        finally{if(conn!=null)conn.disconnect();}
    }
    private WebResourceResponse missing(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));
    }
    private void openVideoCompanion(String value){
        Intent launch=getPackageManager().getLaunchIntentForPackage(VIDEO_COMPANION);
        if(launch==null){
            Toast.makeText(this,"YTDLnis no está disponible en este dispositivo",Toast.LENGTH_SHORT).show();
            return;
        }
        String query=value.trim();
        if(query.length()>500)return;
        try{
            if(!query.isEmpty()){
                ClipboardManager clipboard=getSystemService(ClipboardManager.class);
                if(clipboard==null){
                    Toast.makeText(this,"No se pudo copiar la consulta",Toast.LENGTH_SHORT).show();
                    return;
                }
                ClipData clip=ClipData.newPlainText("Búsqueda de ALOMS MUSIC",query);
                PersistableBundle extras=new PersistableBundle();
                extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE,true);
                clip.getDescription().setExtras(extras);
                clipboard.setPrimaryClip(clip);
            }
            startActivity(launch);
        }catch(ActivityNotFoundException|SecurityException ex){
            Toast.makeText(this,"No se pudo abrir YTDLnis",Toast.LENGTH_SHORT).show();
        }
    }
    private void exportPlaylists(String json){
        byte[] bytes=json.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        if(bytes.length>380000||exportBytes!=null)return;
        exportBytes=bytes;
        Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json");
        save.addCategory(Intent.CATEGORY_OPENABLE);
        save.putExtra(Intent.EXTRA_TITLE,"ALOMS-playlists.json");
        try {startActivityForResult(save,SAVE_PLAYLISTS);}
        catch(ActivityNotFoundException ex){exportBytes=null;Toast.makeText(this,"No hay gestor de archivos",Toast.LENGTH_SHORT).show();}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==SAVE_PLAYLISTS){
            byte[] bytes=exportBytes;
            exportBytes=null;
            Uri file=data==null?null:data.getData();
            if(result==RESULT_OK&&file!=null&&"content".equals(file.getScheme())&&bytes!=null){
                try(OutputStream stream=getContentResolver().openOutputStream(file,"wt")){
                    if(stream==null)throw new IOException();
                    stream.write(bytes);
                    Toast.makeText(this,"Copia de playlists guardada",Toast.LENGTH_SHORT).show();
                }catch(IOException|SecurityException ex){
                    Toast.makeText(this,"No se pudo guardar la copia",Toast.LENGTH_SHORT).show();
                }
            }
            return;
        }
        if(request!=PICK_AUDIO||picker==null)return;
        ArrayList<Uri> uris=new ArrayList<>();
        if(result==RESULT_OK&&data!=null){
            ClipData items=data.getClipData();
            if(items!=null)for(int i=0;i<items.getItemCount();i++)uris.add(items.getItemAt(i).getUri());
            else if(data.getData()!=null)uris.add(data.getData());
        }
        uris.removeIf(uri -> uri==null || !"content".equals(uri.getScheme()));
        picker.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));
        picker=null;
    }
    void control(String action){
        if(web!=null)web.evaluateJavascript("window.amControl && window.amControl("+JSONObject.quote(action)+")",null);
    }
    private void hideVideoFullscreen(){
        if(videoFullscreen==null)return;
        layout.removeView(videoFullscreen);
        videoFullscreen=null;
        WebChromeClient.CustomViewCallback callback=videoFullscreenCallback;
        videoFullscreenCallback=null;
        web.setVisibility(View.VISIBLE);
        getWindow().getDecorView().setSystemUiVisibility(0);
        layout.requestApplyInsets();
        callback.onCustomViewHidden();
    }
    @Override public void onBackPressed(){
        if(videoFullscreen!=null){hideVideoFullscreen();return;}
        web.evaluateJavascript("window.amBack && window.amBack()",value -> {
            if(!"true".equals(value))moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy(){
        if(current.get()==this){
            current.clear();
            stopService(new Intent(this,MusicService.class));
        }
        if(port!=null)port.close();
        if(picker!=null)picker.onReceiveValue(null);
        hideVideoFullscreen();
        deck.close();
        web.destroy();
        web=null;
        super.onDestroy();
    }
}
