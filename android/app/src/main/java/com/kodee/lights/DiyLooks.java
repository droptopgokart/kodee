package com.kodee.lights;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.*;

/** Native counterpart to diy-model.mjs. Resolves all assignments before any command. */
public final class DiyLooks {
    private static void require(boolean ok,String message) throws Exception{if(!ok)throw new Exception(message);}
    private static String label(JSONObject item,String key) throws Exception{Object value=item.get(key);require(value instanceof String&&!((String)value).trim().isEmpty()&&((String)value).length()<=100,"Invalid paired DIY effect.");return (String)value;}
    private static boolean type(String value){return "devices.capabilities.dynamic_scene".equals(value)||"devices.capabilities.diy_color_setting".equals(value);}
    private static JSONObject find(JSONArray array,String id) throws Exception{for(int i=0;i<array.length();i++){JSONObject item=array.getJSONObject(i);if(id.equals(item.optString("id")))return item;}return null;}
    public static void validate(JSONObject state) throws Exception{
        if(!state.has("diyLooks")||state.isNull("diyLooks"))state.put("diyLooks",new JSONArray());JSONArray looks=state.getJSONArray("diyLooks");require(looks.length()<=100,"Use up to 100 paired DIY effects.");Set<String> ids=new HashSet<>();
        for(int i=0;i<looks.length();i++){JSONObject look=looks.getJSONObject(i);require(ids.add(label(look,"id")),"Duplicate DIY effect ID.");label(look,"name");label(look,"groupId");JSONArray bindings=look.getJSONArray("bindings");require(bindings.length()<=50,"Invalid DIY light assignments.");Set<String> members=new HashSet<>();for(int j=0;j<bindings.length();j++){JSONObject binding=bindings.getJSONObject(j);require(members.add(label(binding,"lightId")),"Duplicate DIY light assignment.");require(!label(binding,"forwardSceneId").equals(label(binding,"reverseSceneId")),"Choose different forward and reversed DIY versions.");}}
    }
    private static String canonical(Object value) throws Exception{
        if(value==null||value==JSONObject.NULL)return "null";
        if(value instanceof JSONObject){JSONObject object=(JSONObject)value;List<String> keys=new ArrayList<>();Iterator<String> it=object.keys();while(it.hasNext())keys.add(it.next());Collections.sort(keys);List<String> parts=new ArrayList<>();for(String key:keys)parts.add(JSONObject.quote(key)+":"+canonical(object.get(key)));return "{"+String.join(",",parts)+"}";}
        if(value instanceof JSONArray){JSONArray array=(JSONArray)value;List<String> parts=new ArrayList<>();for(int i=0;i<array.length();i++)parts.add(canonical(array.get(i)));return "["+String.join(",",parts)+"]";}
        return value instanceof String?JSONObject.quote((String)value):value.toString();
    }
    private static String identity(JSONObject scene) throws Exception{return canonical(new JSONArray().put(scene.optString("sourceDevice")).put(scene.optString("sourceModel")).put(scene.getString("type")).put(scene.getString("instance")).put(scene.get("value")));}
    private static boolean eligible(JSONObject scene,JSONObject light){return scene!=null&&light.optString("id").equals(scene.optString("lightId"))&&"diyScene".equals(scene.optString("instance"))&&type(scene.optString("type"))&&!light.optString("device").isEmpty()&&light.optString("device").equals(scene.optString("sourceDevice"))&&light.optString("model").equals(scene.optString("sourceModel"));}
    public static JSONArray merge(JSONObject state,JSONObject light,String kind,JSONArray imported) throws Exception{
        String instance="diy".equals(kind)?"diyScene":"lightScene",lightId=light.getString("id");JSONArray previous=state.getJSONArray("scenes"),result=new JSONArray(),old=new JSONArray();Set<String> used=new HashSet<>();
        for(int i=0;i<previous.length();i++){JSONObject scene=previous.getJSONObject(i);if(lightId.equals(scene.getString("lightId"))&&instance.equals(scene.getString("instance")))old.put(scene);else result.put(scene);}
        for(int i=0;i<imported.length();i++){JSONObject next=new JSONObject(imported.getJSONObject(i).toString());if(!instance.equals(next.optString("instance"))||!type(next.optString("type")))continue;next.put("lightId",lightId).put("sourceDevice",light.getString("device")).put("sourceModel",light.getString("model"));for(int j=0;j<old.length();j++){JSONObject scene=old.getJSONObject(j);if(!used.contains(scene.getString("id"))&&identity(scene).equals(identity(next))){next.put("id",scene.getString("id"));used.add(scene.getString("id"));break;}}result.put(next);}
        return result;
    }
    public static JSONArray plan(JSONObject state,String id) throws Exception{
        JSONObject look=find(state.getJSONArray("diyLooks"),id);require(look!=null,"Paired DIY effect not found.");JSONObject group=find(state.getJSONArray("groups"),look.getString("groupId"));require(group!=null&&group.getJSONArray("members").length()>0,"This DIY effect needs a group with real lights.");JSONArray result=new JSONArray(),members=group.getJSONArray("members"),bindings=look.getJSONArray("bindings"),scenes=state.getJSONArray("scenes");Set<String> devices=new HashSet<>();
        for(int i=0;i<members.length();i++){String lightId=members.getString(i);JSONObject light=find(state.getJSONArray("lights"),lightId);require(light!=null&&!"demo".equals(light.optString("transport"))&&!light.optString("device").isEmpty(),"Connect every light to Govee before playing this DIY effect.");JSONObject binding=null;for(int j=0;j<bindings.length();j++)if(lightId.equals(bindings.getJSONObject(j).getString("lightId")))binding=bindings.getJSONObject(j);require(binding!=null,"Choose both DIY versions for "+light.getString("name")+".");JSONObject forward=find(scenes,binding.getString("forwardSceneId")),reverse=find(scenes,binding.getString("reverseSceneId"));require(eligible(forward,light)&&eligible(reverse,light),"Import and choose both DIY versions for "+light.getString("name")+". A saved version may no longer be available or may belong to a different light.");require(!forward.getString("id").equals(reverse.getString("id"))&&!identity(forward).equals(identity(reverse)),"Choose different forward and reversed DIY versions for "+light.getString("name")+".");require(devices.add(light.getString("device").toUpperCase(Locale.ROOT)),"The same Govee device appears twice in this group. Check its light assignments.");result.put(new JSONObject().put("light",light).put("scene",light.getBoolean("reversed")?reverse:forward));}
        return result;
    }
}
