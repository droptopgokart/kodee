package com.kodee.lights;

import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

final class NativePlayer {
    private final LanController lan;
    private final ScheduledExecutorService scheduler=Executors.newSingleThreadScheduledExecutor();
    private ScheduledFuture<?> timer;
    private PatternEngine.Effect effect;
    private PatternEngine.Group group;
    private List<PatternEngine.Light> real=new ArrayList<>();
    private long startedAt,framesSent;
    private String lastError;
    NativePlayer(LanController l){lan=l;}
    synchronized void preflight(PatternEngine.Group next) throws Exception {
        if(next.lights.isEmpty())throw new Exception("Add lights to this group first.");
        for(PatternEngine.Light l:next.lights)if(!"demo".equals(l.transport)&&(!"dreamview".equals(l.transport)||!l.confirmed))throw new Exception(l.name+": basic LAN supports solid color and power only. Moving patterns need model-verified DreamView streaming.");
        for(PatternEngine.Light l:next.lights)if(!"demo".equals(l.transport))lan.status(l.ip);
    }
    synchronized void start(PatternEngine.Effect e,PatternEngine.Group g) throws Exception {
        stop();List<PatternEngine.Light> opened=new ArrayList<>();
        try{for(PatternEngine.Light l:g.lights)if(!"demo".equals(l.transport)){opened.add(l);lan.streamOn(l.ip);}}
        catch(Exception error){for(PatternEngine.Light l:opened)try{lan.streamOff(l.ip);}catch(Exception ignored){}throw error;}
        effect=e;group=g;real=opened;startedAt=System.currentTimeMillis();framesSent=0;lastError=null;
        timer=scheduler.scheduleAtFixedRate(()->{try{tick();}catch(Exception error){synchronized(this){lastError=error.getMessage();stop();}NativeRuntime.stopForegroundWhenIdle();}},0,50,TimeUnit.MILLISECONDS);
    }
    private synchronized void tick() throws Exception {
        if(group==null)return;List<PatternEngine.Frame> frames=PatternEngine.render(effect,group,(System.currentTimeMillis()-startedAt)/1000.0);
        for(PatternEngine.Light light:real)for(PatternEngine.Frame frame:frames)if(frame.lightId.equals(light.id)){lan.frame(light.ip,frame.pixels);break;}framesSent++;
    }
    synchronized void stop(){
        if(timer!=null)timer.cancel(false);timer=null;group=null;
        for(PatternEngine.Light l:real)try{lan.streamOff(l.ip);}catch(Exception e){lastError="Could not release streaming mode: "+e.getMessage();}
        real=new ArrayList<>();startedAt=0;
    }
    synchronized boolean isReal(){return group!=null&&!real.isEmpty();}
    synchronized JSONObject status() throws Exception {
        return new JSONObject().put("running",group!=null).put("groupId",group==null?JSONObject.NULL:group.id).put("startedAt",startedAt==0?JSONObject.NULL:startedAt).put("framesSent",framesSent).put("error",lastError==null?JSONObject.NULL:lastError).put("mode",real.isEmpty()?"Preview only":"LAN streaming · physical output unverified");
    }
}
