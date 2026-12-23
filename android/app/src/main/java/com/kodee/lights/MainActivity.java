package com.kodee.lights;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final String LOCAL_PERMISSION="android.permission.ACCESS_LOCAL_NETWORK";
    private static final int FILE_PICK=801,EXPORT_PICK=802,PERMISSIONS=803;
    private WebView webView;
    private NativeApi api;
    private ValueCallback<Uri[]> fileCallback;
    private Request permissionRequest;
    private Request exportRequest;
    private String exportData;
    private boolean destroyed;
    private boolean installAfterPermission;
    private List<String> assets;
    private static final class Request {int id;String route,json;Request(int i,String r,String j){id=i;route=r;json=j;}}
    @Override public void onCreate(Bundle savedInstanceState){
        super.onCreate(savedInstanceState);
        try{NativeRuntime.init(this);api=new NativeApi(this);assets=Arrays.asList(getAssets().list("web"));StateStore.require(assets.contains("index.html"),"This version is missing its startup screen. Install the latest Kodee update.");}catch(Exception e){Toast.makeText(this,"Kodee could not open: "+e.getMessage(),Toast.LENGTH_LONG).show();finish();return;}
        getWindow().setStatusBarColor(Color.rgb(20,25,33));getWindow().setNavigationBarColor(Color.rgb(20,25,33));
        FrameLayout root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(16,20,28));
        root.setOnApplyWindowInsetsListener((view,insets)->{if(Build.VERSION.SDK_INT>=30){android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()),ime=insets.getInsets(WindowInsets.Type.ime());view.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,ime.bottom));return WindowInsets.CONSUMED;}else{view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets.consumeSystemWindowInsets();}});
        webView=new WebView(this);webView.setBackgroundColor(Color.rgb(16,20,28));root.addView(webView,new FrameLayout.LayoutParams(-1,-1));setContentView(root);root.requestApplyInsets();
        WebSettings settings=webView.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setMediaPlaybackRequiresUserGesture(true);WebView.setWebContentsDebuggingEnabled(false);
        webView.addJavascriptInterface(new Bridge(),"KodeeNative");
        webView.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){Uri uri=request.getUrl();if(ORIGIN.equals(origin(uri)))return false;if(request.isForMainFrame()&&"https".equals(uri.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception ignored){}}return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){return resource(request.getUrl());}
        });
        webView.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);intent.setType("*/*");List<String> mimes=new ArrayList<>();for(String accept:params.getAcceptTypes())if(accept!=null)for(String s:accept.split(","))if(s.contains("/"))mimes.add(s.trim());if(!mimes.isEmpty())intent.putExtra(Intent.EXTRA_MIME_TYPES,mimes.toArray(new String[0]));
                try{startActivityForResult(intent,FILE_PICK);return true;}catch(Exception e){fileCallback=null;callback.onReceiveValue(null);return false;}
            }
            @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean gesture,android.os.Message result){return false;}
        });
        webView.loadUrl(ORIGIN+"/");
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::handleBack);
    }
    private static String origin(Uri uri){return uri.getScheme()+"://"+uri.getAuthority();}
    private WebResourceResponse resource(Uri uri){
        try{
            if(!ORIGIN.equals(origin(uri)))return response("text/plain",403,new ByteArrayInputStream(new byte[0]));
            String path=uri.getPath();if(path==null)path="/";
            if(path.startsWith("/photos/")){File file=NativeRuntime.store.photo(path.substring(8));String name=file.getName();String mime=name.endsWith(".jpg")?"image/jpeg":name.endsWith(".png")?"image/png":"image/webp";return response(mime,200,new FileInputStream(file));}
            String name="/".equals(path)?"index.html":path.substring(1);if(!assets.contains(name))return response("text/plain",404,new ByteArrayInputStream(new byte[0]));
            String mime=name.endsWith(".mjs")?"text/javascript":name.endsWith(".css")?"text/css":name.endsWith(".svg")?"image/svg+xml":"text/html";return response(mime,200,getAssets().open("web/"+name));
        }catch(Exception e){return response("text/plain",404,new ByteArrayInputStream(new byte[0]));}
    }
    private static WebResourceResponse response(String mime,int status,InputStream input){
        Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; frame-ancestors 'none'");headers.put("Referrer-Policy","no-referrer");
        return new WebResourceResponse(mime,"UTF-8",status,status==200?"OK":"Blocked",headers,input);
    }
    private final class Bridge {
        @JavascriptInterface public void request(int id,String route,String json){
            if(id<0||route==null||route.length()>50||json==null||json.length()>36000000){reply(id,null,"Invalid Android request.");return;}
            runOnUiThread(()->{if(destroyed||webView.getUrl()==null||!webView.getUrl().startsWith(ORIGIN+"/")){reply(id,null,"Untrusted app origin.");return;}prepare(new Request(id,route,json));});
        }
    }
    private void prepare(Request request){
        try{
            if("updates/install".equals(request.route)){beginInstall();reply(request.id,new JSONObject().put("opened",true),null);return;}
            if("updates/open".equals(request.route)){startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(UpdatePolicy.REPO_URL+"/releases/latest")));reply(request.id,new JSONObject().put("opened",true),null);return;}
            if("export".equals(request.route)){beginExport(request);return;}
            if("setup/open".equals(request.route)){
                String screen=new JSONObject(request.json).getString("screen");Intent intent;
                if("govee".equals(screen)){intent=getPackageManager().getLaunchIntentForPackage("com.govee.home");if(intent==null)throw new Exception("Govee Home isn’t installed yet. Tap ‘I need to install Govee Home’, then return to Kodee.");}
                else if("store".equals(screen))intent=new Intent(Intent.ACTION_VIEW,Uri.parse("https://play.google.com/store/apps/details?id=com.govee.home"));
                else if("apiHelp".equals(screen))intent=new Intent(Intent.ACTION_VIEW,Uri.parse("https://developer.govee.com/reference/apply-you-govee-api-key"));
                else if("wifi".equals(screen))intent=new Intent(android.provider.Settings.ACTION_WIFI_SETTINGS);
                else if("permissions".equals(screen))intent=new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.fromParts("package",getPackageName(),null));
                else throw new Exception("Unknown setup screen.");startActivity(intent);reply(request.id,new JSONObject().put("opened",true),null);return;
            }
            if("connections/refresh".equals(request.route)&&Build.VERSION.SDK_INT>=37&&checkSelfPermission(LOCAL_PERMISSION)!=PackageManager.PERMISSION_GRANTED){reply(request.id,new JSONObject().put("skipped",true),null);return;}
            boolean local=Arrays.asList("discover","connections/refresh","light/status","power","solid","brightness","identify").contains(request.route),playReal=false;
            if("play".equals(request.route)){JSONObject state=NativeRuntime.store.get(),input=new JSONObject(request.json);PatternEngine.Group group=StateStore.controlGroup(state,input);for(PatternEngine.Light light:group.lights)playReal|=!"demo".equals(light.transport);local=playReal;}
            List<String> permissions=new ArrayList<>();if(local&&Build.VERSION.SDK_INT>=37&&checkSelfPermission(LOCAL_PERMISSION)!=PackageManager.PERMISSION_GRANTED)permissions.add(LOCAL_PERMISSION);
            if("discover/bluetooth".equals(request.route)){
                String[] needed=Build.VERSION.SDK_INT>=31?new String[]{"android.permission.BLUETOOTH_SCAN","android.permission.BLUETOOTH_CONNECT"}:new String[]{"android.permission.ACCESS_FINE_LOCATION"};
                for(String permission:needed)if(checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED)permissions.add(permission);
            }
            if(playReal&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED&&!getPreferences(MODE_PRIVATE).getBoolean("askedNotifications",false)){permissions.add("android.permission.POST_NOTIFICATIONS");getPreferences(MODE_PRIVATE).edit().putBoolean("askedNotifications",true).apply();}
            if(!permissions.isEmpty()){if(permissionRequest!=null)throw new Exception("Finish the current Android permission prompt first.");permissionRequest=request;requestPermissions(permissions.toArray(new String[0]),PERMISSIONS);return;}
            dispatch(request);
        }catch(Exception e){reply(request.id,null,e.getMessage());}
    }
    private void dispatch(Request request){
        (request.route.startsWith("updates/")?NativeRuntime.updateWorker:NativeRuntime.worker).execute(()->{try{boolean read="null".equals(request.json);JSONObject input=read?new JSONObject():new JSONObject(request.json);Object result=api.call(request.route,input,read);reply(request.id,result,null);}catch(Exception e){reply(request.id,null,e.getMessage()==null?e.getClass().getSimpleName():e.getMessage());}});
    }
    private void reply(int id,Object result,String error){
        String json=result==null?"null":result.toString(),script="window.KodeeAndroidReply&&window.KodeeAndroidReply("+id+","+JSONObject.quote(json)+","+(error==null?"null":JSONObject.quote(error))+");";
        runOnUiThread(()->{if(!destroyed&&webView!=null)webView.evaluateJavascript(script,null);});
    }
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){
        super.onRequestPermissionsResult(requestCode,permissions,results);if(requestCode!=PERMISSIONS||permissionRequest==null)return;Request request=permissionRequest;permissionRequest=null;
        for(int i=0;i<permissions.length;i++)if((LOCAL_PERMISSION.equals(permissions[i])||"discover/bluetooth".equals(request.route))&&(i>=results.length||results[i]!=PackageManager.PERMISSION_GRANTED)){reply(request.id,null,"discover/bluetooth".equals(request.route)?"Bluetooth discovery permission wasn’t allowed. You can still use Wi-Fi and account discovery, or enable the requested permission in Android Settings > Apps > Kodee.":"Local-network permission is needed to find and control lights. You can allow it in Android Settings > Apps > Kodee > Permissions.");return;}dispatch(request);
    }
    private void beginExport(Request request) throws Exception {
        if(exportRequest!=null)throw new Exception("Finish the current export first.");JSONObject input=new JSONObject(request.json);String data=input.getString("data");StateStore.require(data.length()<=36000000,"Backup is too large.");exportRequest=request;exportData=data;
        try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,"kodee-setup.json"),EXPORT_PICK);}catch(Exception e){exportRequest=null;exportData=null;throw e;}
    }
    @Override public void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode==FILE_PICK&&fileCallback!=null){fileCallback.onReceiveValue(resultCode==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);fileCallback=null;}
        if(requestCode==EXPORT_PICK&&exportRequest!=null){Request request=exportRequest;String contents=exportData;exportRequest=null;exportData=null;if(resultCode!=RESULT_OK||data==null||data.getData()==null){reply(request.id,null,"Export canceled.");return;}Uri uri=data.getData();NativeRuntime.worker.execute(()->{try(OutputStream output=getContentResolver().openOutputStream(uri,"wt")){if(output==null)throw new Exception("Could not open the selected backup file.");output.write(contents.getBytes(StandardCharsets.UTF_8));reply(request.id,new JSONObject().put("saved",true),null);}catch(Exception e){reply(request.id,null,e.getMessage());}});}
    }
    @Override protected void onPause(){if(webView!=null)webView.evaluateJavascript("window.KodeeFlush&&window.KodeeFlush();",null);super.onPause();}
    private void beginInstall() throws Exception {
        NativeRuntime.updates.verify(NativeRuntime.updates.file());
        if(!getPackageManager().canRequestPackageInstalls()){installAfterPermission=true;startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));return;}
        installAfterPermission=false;Uri apk=Uri.parse("content://com.kodee.lights.updates/update.apk");startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(apk,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }
    @Override protected void onResume(){super.onResume();if(installAfterPermission){installAfterPermission=false;if(getPackageManager().canRequestPackageInstalls())try{beginInstall();}catch(Exception e){Toast.makeText(this,e.getMessage(),Toast.LENGTH_LONG).show();}}}
    private void handleBack(){if(webView==null){finish();return;}webView.evaluateJavascript("window.KodeeBack?window.KodeeBack():false",value->{if(!"true".equals(value))finish();});}
    @Override public void onBackPressed(){handleBack();}
    @Override protected void onDestroy(){destroyed=true;if(fileCallback!=null)fileCallback.onReceiveValue(null);if(webView!=null){webView.removeJavascriptInterface("KodeeNative");webView.destroy();}super.onDestroy();}
}
