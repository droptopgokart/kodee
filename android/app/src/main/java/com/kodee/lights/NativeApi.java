package com.kodee.lights;

import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONObject;

final class NativeApi {
    private final MainActivity activity;
    NativeApi(MainActivity a){activity=a;}
    private void stop(){NativeRuntime.player.stop();NativeRuntime.stopForegroundWhenIdle();}
    private void requireLocal(JSONObject light) throws Exception {StateStore.require(java.util.Arrays.asList("lan","dreamview").contains(light.getString("transport")),"This light has no local control connection yet. Use Wi-Fi discovery in Connections.");}
    private JSONObject playDiy(JSONObject state,JSONObject input,GoveeCloud cloud) throws Exception {
        StateStore.require(cloud.connected(),"Connect your Govee API key before playing this DIY effect. Choose Connect / refresh DIYs on its card.");
        JSONArray plan=DiyLooks.plan(state,input.getString("lookId"));stop();JSONArray results=new JSONArray();long deadline=System.nanoTime()+90000000000L;
        for(int i=0;i<plan.length();i++){
            JSONObject item=plan.getJSONObject(i),light=item.getJSONObject("light"),scene=item.getJSONObject("scene"),result=new JSONObject().put("lightId",light.getString("id")).put("name",light.getString("name"));
            try{StateStore.require(System.nanoTime()<=deadline,"Timed out before sending this light. Try again.");cloud.apply(light,scene);result.put("sent",true).put("sceneName",scene.getString("name"));}catch(Exception e){result.put("sent",false).put("error",e.getMessage());}results.put(result);
        }
        return new JSONObject().put("results",results).put("message","Govee accepted the DIY commands. Check the lights. Native effects may start at slightly different times; continuous group timing is not guaranteed.");
    }
    Object call(String route,JSONObject input,boolean read) throws Exception {
        StateStore store=NativeRuntime.store;JSONObject state=store.get();LanController lan=NativeRuntime.lan;NativePlayer player=NativeRuntime.player;GoveeCloud cloud=NativeRuntime.cloud;
        switch(route){
            case "updates/status":return NativeRuntime.updates.status();
            case "updates/check":return NativeRuntime.updates.check(input.optBoolean("manual",true));
            case "updates/settings":StateStore.require(input.get("automatic") instanceof Boolean,"Invalid update setting.");return NativeRuntime.updates.automatic(input.getBoolean("automatic"));
            case "updates/download":return NativeRuntime.updates.download();
            case "state":
                if(read)return state;StateStore.validate(input);
                JSONArray photos=input.getJSONArray("photos"),old=state.getJSONArray("photos");for(int i=0;i<photos.length();i++){JSONObject p=photos.getJSONObject(i);JSONObject original=StateStore.find(old,p.getString("id"));StateStore.require(original.getString("file").equals(p.getString("file")),"Upload or restore the photo first.");}
                stop();return store.save(input);
            case "status":return player.status().put("cloudConnected",cloud.connected());
            case "photos":return store.addPhoto(input);
            case "backup":return store.backup();
            case "restore":stop();return store.restore(input);
            case "key":cloud.setKey(input.getString("key"));return new JSONObject().put("connected",cloud.connected());
            case "cloud/devices":return new JSONObject().put("devices",cloud.devices());
            case "discover":case "connections/refresh":return new JSONObject().put("devices",lan.scan());
            case "discover/bluetooth":return new JSONObject().put("devices",new BluetoothDiscovery(activity).scan());
            case "identify":{
                JSONObject light=StateStore.find(state.getJSONArray("lights"),input.getString("lightId"));requireLocal(light);String ip=light.getString("ip");Object value=lan.status(ip).opt("onOff");StateStore.require(value instanceof Boolean||(value instanceof Number&&(((Number)value).intValue()==0||((Number)value).intValue()==1)),"Could not read this light’s power setting. Try again.");int original=Boolean.TRUE.equals(value)||(value instanceof Number&&((Number)value).intValue()==1)?1:0;
                try{for(int i=0;i<2;i++){lan.send(ip,"turn",new JSONObject().put("value",1-original));Thread.sleep(450);lan.send(ip,"turn",new JSONObject().put("value",original));if(i==0)Thread.sleep(300);}}finally{lan.send(ip,"turn",new JSONObject().put("value",original));}return new JSONObject().put("message","Blink command sent. Check the physical light.");
            }
            case "light/status":{
                JSONObject light=StateStore.find(state.getJSONArray("lights"),input.getString("lightId"));requireLocal(light);return new JSONObject().put("state",lan.status(light.getString("ip"))).put("message","Light replied. This does not verify DreamView segment support.");
            }
            case "play":{
                PatternEngine.Group group=StateStore.controlGroup(state,input);PatternEngine.Effect effect=StateStore.effect(state.getJSONObject("effect"));player.preflight(group);boolean real=false;for(PatternEngine.Light l:group.lights)real|=!"demo".equals(l.transport);
                try{if(real)PlaybackService.launch(activity,group.name);player.start(effect,group);if(!real)NativeRuntime.stopForegroundWhenIdle();return player.status();}catch(Exception e){player.stop();NativeRuntime.stopForegroundWhenIdle();throw e;}
            }
            case "stop":stop();return player.status();
            case "power":case "solid":case "brightness":{
                PatternEngine.Group group=StateStore.controlGroup(state,input);StateStore.require(!group.lights.isEmpty(),"Add lights first.");for(PatternEngine.Light l:group.lights)StateStore.require(java.util.Arrays.asList("lan","dreamview").contains(l.transport),"Every group light needs a local control connection before sending LAN commands.");String color=input.optString("color");if("solid".equals(route))StateStore.require(color.matches("#[a-fA-F0-9]{6}"),"Choose a color.");else if("power".equals(route))StateStore.require(input.get("on") instanceof Boolean,"Invalid power value.");else StateStore.require(input.get("value") instanceof Number&&input.getDouble("value")==input.getInt("value")&&input.getInt("value")>=1&&input.getInt("value")<=100,"Brightness must be between 1 and 100.");for(PatternEngine.Light l:group.lights)try{lan.status(l.ip);}catch(Exception e){throw new Exception(l.name+" did not reply. Check power, home Wi-Fi and LAN Control.");}stop();JSONArray results=new JSONArray();
                for(PatternEngine.Light l:group.lights){JSONObject result=new JSONObject().put("name",l.name);try{if("power".equals(route))lan.send(l.ip,"turn",new JSONObject().put("value",input.getBoolean("on")?1:0));else if("brightness".equals(route))lan.send(l.ip,"brightness",new JSONObject().put("value",input.getInt("value")));else{JSONObject rgb=new JSONObject().put("r",Integer.parseInt(color.substring(1,3),16)).put("g",Integer.parseInt(color.substring(3,5),16)).put("b",Integer.parseInt(color.substring(5,7),16));lan.send(l.ip,"turn",new JSONObject().put("value",1));lan.send(l.ip,"brightness",new JSONObject().put("value",state.getJSONObject("effect").getInt("brightness")));lan.send(l.ip,"colorwc",new JSONObject().put("color",rgb).put("colorTemInKelvin",0));}result.put("sent",true);}catch(Exception e){result.put("sent",false).put("error",e.getMessage());}results.put(result);}
                return new JSONObject().put("results",results).put("message","UDP commands sent; check the physical lights. Delivery is not acknowledged.");
            }
            case "scenes/import":{
                JSONObject light=StateStore.find(state.getJSONArray("lights"),input.getString("lightId"));StateStore.require(!light.optString("device").isEmpty(),"Link the cloud device first.");String kind="diy".equals(input.optString("kind"))?"diy":"scene";JSONArray imported=cloud.scenes(light,kind);state.put("scenes",DiyLooks.merge(state,light,kind,imported));store.save(state);return new JSONObject().put("state",state).put("count",imported.length());
            }
            case "diy/play":return playDiy(state,input,cloud);
            case "scenes/apply":{
                JSONObject scene=StateStore.find(state.getJSONArray("scenes"),input.getString("sceneId")),light=StateStore.find(state.getJSONArray("lights"),scene.getString("lightId"));StateStore.require(!light.getBoolean("reversed"),"This light has a saved reversal. Native Govee scenes cannot be remapped; use a Studio pattern.");StateStore.require(!light.optString("device").isEmpty(),"Link the cloud device first.");stop();cloud.apply(light,scene);return new JSONObject().put("message","Govee accepted the scene command. Physical output unverified.");
            }
            default:throw new Exception("Unknown Android action.");
        }
    }
}
