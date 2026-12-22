package com.kodee.lights;

import android.content.Context;
import android.content.Intent;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class NativeRuntime {
    static Context context;
    static StateStore store;
    static LanController lan;
    static NativePlayer player;
    static GoveeCloud cloud;
    static AppUpdates updates;
    static final ExecutorService updateWorker=Executors.newSingleThreadExecutor();
    static final ExecutorService worker=Executors.newSingleThreadExecutor();
    static synchronized void init(Context c) throws Exception {
        if(context!=null)return;Context app=c.getApplicationContext();StateStore nextStore=new StateStore(app);LanController nextLan=new LanController(app);store=nextStore;lan=nextLan;player=new NativePlayer(lan);cloud=new GoveeCloud();updates=new AppUpdates(app);context=app;
    }
    static void stopForegroundWhenIdle(){worker.execute(()->{if(context!=null&&!player.isReal())PlaybackService.end(context);});}
}
