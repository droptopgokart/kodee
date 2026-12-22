package com.kodee.lights;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

public final class PlaybackService extends Service {
    private static final String CHANNEL="kodee-playback";
    private static volatile PlaybackService instance;
    private static volatile CountDownLatch ready=new CountDownLatch(0);
    private PowerManager.WakeLock wakeLock;
    private final CountDownLatch destroyedLatch=new CountDownLatch(1);
    static void end(Context context){
        PlaybackService current=instance;if(current==null)return;context.stopService(new Intent(context,PlaybackService.class));
        if(android.os.Looper.myLooper()!=android.os.Looper.getMainLooper())try{current.destroyedLatch.await(5,TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}
    }
    static void launch(Activity activity,String name) throws Exception {
        if(instance!=null){instance.showNotification(name);return;}
        CountDownLatch latch=new CountDownLatch(1);ready=latch;AtomicReference<Exception> error=new AtomicReference<>();
        activity.runOnUiThread(()->{try{activity.startForegroundService(new Intent(activity,PlaybackService.class).putExtra("group",name));}catch(Exception e){error.set(e);latch.countDown();}});
        if(!latch.await(5,TimeUnit.SECONDS))throw new Exception("Android did not start the playback service. Open Kodee and try again.");if(error.get()!=null)throw error.get();if(instance==null)throw new Exception("Playback service could not start.");
    }
    @Override public void onCreate(){
        super.onCreate();try{NativeRuntime.init(this);NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Light playback",NotificationManager.IMPORTANCE_LOW));showNotification("Preparing lights");wakeLock=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Kodee:LightPlayback");wakeLock.acquire();instance=this;ready.countDown();}catch(Exception e){ready.countDown();stopSelf();}
    }
    private void showNotification(String group){
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,PlaybackService.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification=new Notification.Builder(this,CHANNEL).setSmallIcon(R.drawable.ic_notification).setContentTitle("Kodee light playback").setContentText(group+" · tap Stop to finish").setContentIntent(open).setOngoing(true).addAction(new Notification.Action.Builder(null,"Stop",stop).build()).build();
        if(Build.VERSION.SDK_INT>=29)startForeground(201,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);else startForeground(201,notification);
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent!=null&&"STOP".equals(intent.getAction())){NativeRuntime.worker.execute(()->{NativeRuntime.player.stop();end(this);});return START_NOT_STICKY;}
        if(intent!=null)showNotification(intent.getStringExtra("group")==null?"Streaming lights":intent.getStringExtra("group"));return START_NOT_STICKY;
    }
    @Override public void onDestroy(){instance=null;if(wakeLock!=null&&wakeLock.isHeld())wakeLock.release();NativeRuntime.worker.execute(()->{if(instance==null&&NativeRuntime.player!=null&&NativeRuntime.player.isReal())NativeRuntime.player.stop();});destroyedLatch.countDown();super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
