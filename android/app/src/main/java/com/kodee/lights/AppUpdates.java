package com.kodee.lights;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import javax.net.ssl.HttpsURLConnection;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;

final class AppUpdates {
    private final Context context;
    private final SharedPreferences prefs;
    private JSONObject release;
    private static final long MAX_APK=40*1024*1024;
    AppUpdates(Context c){context=c.getApplicationContext();prefs=context.getSharedPreferences("updates",0);}
    private PackageInfo installed() throws Exception{return context.getPackageManager().getPackageInfo(context.getPackageName(),0);}
    private static long code(PackageInfo info){return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;}
    File file(){return new File(context.getCacheDir(),"kodee-update.apk");}
    synchronized JSONObject status() throws Exception {
        JSONObject result=new JSONObject().put("installed",installed().versionName).put("repository",UpdatePolicy.REPO_URL).put("automatic",prefs.getBoolean("automatic",true)).put("lastChecked",prefs.getLong("lastChecked",0));
        JSONObject current=release;
        if(current==null){try{current=new JSONObject(prefs.getString("release","{}"));}catch(Exception ignored){current=new JSONObject();}}
        boolean available=current.has("tag")&&UpdatePolicy.newer(current.optString("tag"),installed().versionName);
        return result.put("available",available).put("version",available?current.optString("tag"):JSONObject.NULL).put("notes",available?current.optString("notes"):"").put("ready",available&&file().isFile()&&current.optString("tag").equals(prefs.getString("downloadedTag","")));
    }
    synchronized JSONObject automatic(boolean value) throws Exception{prefs.edit().putBoolean("automatic",value).apply();return status();}
    synchronized JSONObject check(boolean manual) throws Exception {
        long now=System.currentTimeMillis();if(!manual&&(!prefs.getBoolean("automatic",true)||now-prefs.getLong("lastAttempt",0)<86400000L))return status();
        prefs.edit().putLong("lastAttempt",now).apply();HttpsURLConnection connection=open(UpdatePolicy.API_URL,false);
        try{
            int response=connection.getResponseCode();if(response==404){release=new JSONObject();}
            else{
                if(response==403||response==429)throw new Exception("GitHub is busy. Try checking for updates again later.");
                if(response!=200)throw new Exception("Couldn’t check GitHub for updates. Try again when you’re online.");
                JSONObject data=new JSONObject(new String(readLimited(connection.getInputStream(),1024*1024),StandardCharsets.UTF_8));
                release=new JSONObject();
                if(!data.optBoolean("draft")&&!data.optBoolean("prerelease")&&UpdatePolicy.newer(data.optString("tag_name"),installed().versionName)){
                    JSONArray assets=data.getJSONArray("assets");for(int i=0;i<assets.length();i++){JSONObject asset=assets.getJSONObject(i);String url=asset.optString("browser_download_url"),digest=asset.optString("digest");long size=asset.optLong("size");
                        if("Kodee-Android.apk".equals(asset.optString("name"))&&UpdatePolicy.releaseAsset(url)&&digest.matches("sha256:[a-fA-F0-9]{64}")&&size>0&&size<=MAX_APK){release.put("tag",data.getString("tag_name")).put("url",url).put("digest",digest.substring(7).toLowerCase(java.util.Locale.ROOT)).put("size",size).put("notes",data.optString("body").substring(0,Math.min(4000,data.optString("body").length())));break;}
                    }
                    if(!release.has("tag"))throw new Exception("The new release’s Android download isn’t ready yet. Try again shortly.");
                }
            }
            prefs.edit().putString("release",release.toString()).putLong("lastChecked",now).apply();return status();
        }finally{connection.disconnect();}
    }
    synchronized JSONObject download() throws Exception {
        check(true);StateStore.require(release!=null&&release.has("tag"),"There isn’t a newer update to download.");
        File temp=new File(context.getCacheDir(),"kodee-update.part");String current=release.getString("url");HttpsURLConnection connection=null;
        try{
            for(int redirects=0;redirects<=5;redirects++){
                StateStore.require(UpdatePolicy.downloadHost(current),"The update download address wasn’t recognized.");connection=open(current,false);int response=connection.getResponseCode();
                if(response==301||response==302||response==303||response==307||response==308){String next=connection.getHeaderField("Location");connection.disconnect();StateStore.require(next!=null&&redirects<5,"Too many update download redirects.");current=new URL(new URL(current),next).toString();continue;}
                StateStore.require(response==200,"Couldn’t download the update. Please try again.");break;
            }
            MessageDigest digest=MessageDigest.getInstance("SHA-256");long total=0;
            try(InputStream input=connection.getInputStream();OutputStream out=new FileOutputStream(temp)){byte[] buffer=new byte[16384];int count;while((count=input.read(buffer))!=-1){total+=count;StateStore.require(total<=MAX_APK,"The update download was too large.");digest.update(buffer,0,count);out.write(buffer,0,count);}}
            StringBuilder hex=new StringBuilder();for(byte b:digest.digest())hex.append(String.format("%02x",b&255));
            StateStore.require(total==release.getLong("size")&&hex.toString().equals(release.getString("digest")),"The download was incomplete or changed. Please try again.");
            verify(temp);StateStore.require(!file().exists()||file().delete(),"Couldn’t replace the previous update download.");StateStore.require(temp.renameTo(file()),"Couldn’t save the update download.");prefs.edit().putString("downloadedTag",release.getString("tag")).apply();return status();
        }finally{if(connection!=null)connection.disconnect();if(temp.exists())temp.delete();}
    }
    void verify(File apk) throws Exception {
        PackageManager manager=context.getPackageManager();int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo own=manager.getPackageInfo(context.getPackageName(),flags),candidate=manager.getPackageArchiveInfo(apk.getAbsolutePath(),flags);StateStore.require(candidate!=null,"Android couldn’t read this update. Please download it again.");
        Signature[] a=Build.VERSION.SDK_INT>=28?own.signingInfo.getApkContentsSigners():own.signatures,b=Build.VERSION.SDK_INT>=28&&candidate.signingInfo!=null?candidate.signingInfo.getApkContentsSigners():candidate.signatures;
        UpdatePolicy.requireIdentity(own.packageName,code(own),candidate.packageName,code(candidate),a!=null&&b!=null&&a.length==1&&b.length==1&&Arrays.equals(a[0].toByteArray(),b[0].toByteArray()));
    }
    private static HttpsURLConnection open(String url,boolean redirects) throws Exception {
        HttpsURLConnection connection=(HttpsURLConnection)new URL(url).openConnection();connection.setConnectTimeout(15000);connection.setReadTimeout(30000);connection.setInstanceFollowRedirects(redirects);connection.setRequestProperty("User-Agent","Kodee-Android");connection.setRequestProperty("Accept",url.startsWith("https://api.github.com/")?"application/vnd.github+json":"application/octet-stream");return connection;
    }
    private static byte[] readLimited(InputStream input,int max) throws Exception{try(InputStream stream=input;ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buffer=new byte[8192];int count;while((count=stream.read(buffer))!=-1){StateStore.require(out.size()+count<=max,"GitHub returned too much update information.");out.write(buffer,0,count);}return out.toByteArray();}}
}
