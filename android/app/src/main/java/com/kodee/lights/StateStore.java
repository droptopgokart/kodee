package com.kodee.lights;

import android.content.Context;
import android.util.AtomicFile;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

final class StateStore {
    private final Context context;
    private final AtomicFile configFile;
    private final File photoDirectory;
    private JSONObject state;
    StateStore(Context c) throws Exception {
        context=c.getApplicationContext();configFile=new AtomicFile(new File(c.getFilesDir(),"config.json"));photoDirectory=new File(c.getFilesDir(),"photos");
        if(configFile.getBaseFile().exists()||new File(configFile.getBaseFile().getPath()+".bak").exists()){try(InputStream in=configFile.openRead()){state=new JSONObject(readText(in,2000000));validate(state);}}
        else{try(InputStream in=c.getAssets().open("initial-state.json")){state=new JSONObject(readText(in,2000000));}save(state);}
    }
    static String readText(InputStream input,int limit) throws Exception {
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] buffer=new byte[8192];int n;while((n=input.read(buffer))!=-1){bytes.write(buffer,0,n);if(bytes.size()>limit)throw new Exception("File is too large.");}return new String(bytes.toByteArray(),StandardCharsets.UTF_8);
    }
    synchronized JSONObject get() throws Exception {return new JSONObject(state.toString());}
    synchronized JSONObject save(JSONObject next) throws Exception {
        validate(next);byte[] bytes=next.toString().getBytes(StandardCharsets.UTF_8);if(bytes.length>2000000)throw new Exception("Settings exceed the 2 MB limit.");
        FileOutputStream stream=null;try{stream=configFile.startWrite();stream.write(bytes);configFile.finishWrite(stream);}catch(Exception e){if(stream!=null)configFile.failWrite(stream);throw e;}
        state=new JSONObject(next.toString());return get();
    }
    static void require(boolean condition,String message) throws Exception {if(!condition)throw new Exception(message);}
    static String label(JSONObject item,String key) throws Exception {String value=item.getString(key);require(!value.trim().isEmpty()&&value.length()<=100,"Invalid "+key+".");return value;}
    static void validate(JSONObject s) throws Exception {
        require(s.getInt("version")==1,"Unsupported setup version.");JSONArray lights=s.getJSONArray("lights"),groups=s.getJSONArray("groups");require(lights.length()<=50&&groups.length()>0&&groups.length()<=30,"Invalid light or group count.");
        Set<String> ids=new HashSet<>(),ips=new HashSet<>(),groupIds=new HashSet<>();
        for(int i=0;i<lights.length();i++){JSONObject light=lights.getJSONObject(i);String id=label(light,"id");require(ids.add(id),"Duplicate light ID.");label(light,"name");require(light.getString("model").length()<=100,"Invalid model.");int count=light.getInt("segments");require(count>=1&&count<=200&&light.getDouble("segments")==count,"Use 1-200 segments.");require(light.get("reversed") instanceof Boolean,"Invalid light direction.");String transport=light.getString("transport");require(Arrays.asList("demo","lan","dreamview","catalog").contains(transport),"Invalid transport.");require(light.get("ip") instanceof String,"Invalid IP field.");if("lan".equals(transport)||"dreamview".equals(transport)){String ip=light.getString("ip");require(LanController.privateIp(ip)&&ips.add(ip),"Invalid or duplicate LAN IP address.");}if("dreamview".equals(transport))require(light.optBoolean("streamingConfirmed"),"Confirm streaming support first.");}
        for(int i=0;i<groups.length();i++){JSONObject group=groups.getJSONObject(i);require(groupIds.add(label(group,"id")),"Duplicate group ID.");label(group,"name");require(Arrays.asList("continuous","outward","inward","mirror").contains(group.getString("layout")),"Invalid layout.");JSONArray members=group.getJSONArray("members");require(members.length()<=50,"Too many group members.");Set<String> unique=new HashSet<>();for(int j=0;j<members.length();j++)require(ids.contains(members.getString(j))&&unique.add(members.getString(j)),"Invalid group member.");}
        require(groupIds.contains(s.getString("selectedGroup")),"Select an existing group.");effect(s.getJSONObject("effect"));
        if(!s.has("selectedLightId"))s.put("selectedLightId",JSONObject.NULL);if(!s.isNull("selectedLightId")){require(s.get("selectedLightId") instanceof String,"Invalid selected light.");if(!ids.contains(s.getString("selectedLightId")))s.put("selectedLightId",JSONObject.NULL);}
        JSONArray presets=s.getJSONArray("presets");require(presets.length()<=100,"Too many presets.");for(int i=0;i<presets.length();i++){JSONObject p=presets.getJSONObject(i);label(p,"id");label(p,"name");effect(p.getJSONObject("effect"));}
        JSONArray scenes=s.getJSONArray("scenes");require(scenes.length()<=3000,"Too many scenes.");for(int i=0;i<scenes.length();i++){JSONObject scene=scenes.getJSONObject(i);label(scene,"id");label(scene,"name");require(ids.contains(scene.getString("lightId")),"Unknown scene light.");require(Arrays.asList("lightScene","diyScene").contains(scene.getString("instance")),"Invalid scene instance.");require(Arrays.asList("devices.capabilities.dynamic_scene","devices.capabilities.diy_color_setting").contains(scene.getString("type")),"Invalid scene capability.");require(scene.has("value"),"Scene value missing.");}
        DiyLooks.validate(s);
        if(!s.has("photos"))s.put("photos",new JSONArray());if(!s.has("activePhoto"))s.put("activePhoto",JSONObject.NULL);JSONArray photos=s.getJSONArray("photos");require(photos.length()<=12,"Use up to 12 photos.");Set<String> photoIds=new HashSet<>();
        for(int i=0;i<photos.length();i++){JSONObject p=photos.getJSONObject(i);String id=p.getString("id");require(id.matches("[a-f0-9-]{36}")&&photoIds.add(id),"Invalid photo ID.");label(p,"name");require(p.getString("file").matches(id+"\\.(jpg|png|webp)"),"Invalid photo filename.");JSONArray placements=p.getJSONArray("placements");require(placements.length()<=50,"Too many placements.");Set<String> placed=new HashSet<>();for(int j=0;j<placements.length();j++){JSONObject placement=placements.getJSONObject(j);String lightId=placement.getString("lightId");require(ids.contains(lightId)&&placed.add(lightId),"Invalid placed light.");JSONArray points=placement.getJSONArray("points");require(points.length()>=2&&points.length()<=40,"Use 2-40 path points.");for(int k=0;k<points.length();k++){JSONArray point=points.getJSONArray(k);require(point.length()==2,"Invalid point.");for(int q=0;q<2;q++){double n=point.getDouble(q);require(Double.isFinite(n)&&n>=0&&n<=1,"Point outside photo.");}}}}
        require(s.isNull("activePhoto")||photoIds.contains(s.getString("activePhoto")),"Unknown active photo.");
        if(!s.has("setup")||s.isNull("setup"))s.put("setup",new JSONObject().put("version",1).put("step",0).put("started",false).put("completed",false).put("dismissed",false).put("lanEnabled",false).put("lightIds",new JSONArray()).put("groupId",JSONObject.NULL));
        JSONObject setup=s.getJSONObject("setup");require(setup.getInt("version")==1&&setup.getInt("step")>=0&&setup.getInt("step")<=4,"Invalid setup progress.");
        for(String flag:new String[]{"started","completed","dismissed","lanEnabled"})require(setup.get(flag) instanceof Boolean,"Invalid setup progress.");
        JSONArray setupIds=setup.getJSONArray("lightIds"),kept=new JSONArray();Set<String> setupUnique=new HashSet<>();require(setupIds.length()<=50,"Too many setup lights.");for(int i=0;i<setupIds.length();i++){String id=setupIds.getString(i);if(ids.contains(id)&&setupUnique.add(id))kept.put(id);}setup.put("lightIds",kept);if(!setup.isNull("groupId")&&!groupIds.contains(setup.getString("groupId")))setup.put("groupId",JSONObject.NULL);
    }
    static PatternEngine.Effect effect(JSONObject e) throws Exception {
        String pattern=e.getString("pattern");require(PatternEngine.PATTERNS.contains(pattern),"Choose an available pattern.");JSONArray colors=e.getJSONArray("colors");require(colors.length()>=1&&colors.length()<=8,"Use 1-8 colors.");int[][] rgb=new int[colors.length()][3];for(int i=0;i<colors.length();i++){String c=colors.getString(i);require(c.matches("#[a-fA-F0-9]{6}"),"Invalid color.");for(int j=0;j<3;j++)rgb[i][j]=Integer.parseInt(c.substring(1+j*2,3+j*2),16);}
        for(String key:new String[]{"brightness","speed","width"})require(Double.isFinite(e.getDouble(key))&&e.getDouble(key)>=1&&e.getDouble(key)<=100,"Invalid "+key+".");int direction=e.getInt("direction");require(direction==1||direction==-1,"Invalid direction.");return new PatternEngine.Effect(pattern,rgb,e.getDouble("brightness"),e.getDouble("speed"),e.getDouble("width"),direction);
    }
    static JSONObject find(JSONArray array,String id) throws Exception {for(int i=0;i<array.length();i++){JSONObject item=array.getJSONObject(i);if(id.equals(item.optString("id")))return item;}throw new Exception("Item not found.");}
    static PatternEngine.Group controlGroup(JSONObject s,JSONObject input) throws Exception {
        String lightId=input.optString("lightId"),groupId=input.optString("groupId");require(lightId.isEmpty()||groupId.isEmpty(),"Choose one light or one group.");if(lightId.isEmpty()&&groupId.isEmpty()&&!s.isNull("selectedLightId"))lightId=s.getString("selectedLightId");
        if(lightId.isEmpty())return group(s,groupId.isEmpty()?s.getString("selectedGroup"):groupId);
        JSONObject light=find(s.getJSONArray("lights"),lightId),copy=new JSONObject(s.toString());String id="@selected-light";while(true){boolean exists=false;JSONArray groups=copy.getJSONArray("groups");for(int i=0;i<groups.length();i++)exists|=id.equals(groups.getJSONObject(i).getString("id"));if(!exists)break;id+=":";}copy.getJSONArray("groups").put(new JSONObject().put("id",id).put("name",light.getString("name")).put("layout","continuous").put("members",new JSONArray().put(lightId)));return group(copy,id);
    }
    static PatternEngine.Group group(JSONObject s,String id) throws Exception {
        JSONObject g=find(s.getJSONArray("groups"),id);List<PatternEngine.Light> lights=new ArrayList<>();JSONArray members=g.getJSONArray("members");for(int i=0;i<members.length();i++){JSONObject l=find(s.getJSONArray("lights"),members.getString(i));lights.add(new PatternEngine.Light(l.getString("id"),l.getString("name"),l.optString("ip"),l.getString("transport"),l.getInt("segments"),l.getBoolean("reversed"),l.optBoolean("streamingConfirmed")));}return new PatternEngine.Group(id,g.getString("name"),g.getString("layout"),lights);
    }
    private static final class ImageData {String ext;byte[] bytes;ImageData(String e,byte[] b){ext=e;bytes=b;}}
    private static ImageData decode(String data) throws Exception {
        require(data!=null&&data.length()<2800000&&data.matches("data:image/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+"),"Use a JPEG, PNG or WebP photo under 2 MB.");int comma=data.indexOf(',');String mime=data.substring(11,data.indexOf(';'));byte[] bytes=Base64.decode(data.substring(comma+1),Base64.NO_WRAP);require(bytes.length>=12&&bytes.length<=2000000,"Invalid photo size.");
        boolean valid="jpeg".equals(mime)?(bytes[0]&255)==255&&(bytes[1]&255)==216&&(bytes[2]&255)==255:"png".equals(mime)?Arrays.equals(Arrays.copyOf(bytes,8),new byte[]{(byte)137,80,78,71,13,10,26,10}):new String(bytes,0,4,StandardCharsets.US_ASCII).equals("RIFF")&&new String(bytes,8,4,StandardCharsets.US_ASCII).equals("WEBP");require(valid,"Invalid image content.");return new ImageData("jpeg".equals(mime)?"jpg":mime,bytes);
    }
    private void saveImage(String id,ImageData image) throws Exception {require(id.matches("[a-f0-9-]{36}"),"Invalid photo ID.");if(!photoDirectory.exists())require(photoDirectory.mkdirs(),"Cannot create photo storage.");AtomicFile target=new AtomicFile(new File(photoDirectory,id+"."+image.ext));FileOutputStream out=null;try{out=target.startWrite();out.write(image.bytes);target.finishWrite(out);}catch(Exception e){if(out!=null)target.failWrite(out);throw e;}}
    synchronized JSONObject addPhoto(JSONObject input) throws Exception {
        JSONObject next=get();JSONArray photos=next.getJSONArray("photos");require(photos.length()<12,"Use up to 12 photo spaces.");String name=label(input,"name"),id=UUID.randomUUID().toString();ImageData image=decode(input.getString("data"));saveImage(id,image);photos.put(new JSONObject().put("id",id).put("name",name).put("file",id+"."+image.ext).put("placements",new JSONArray()));next.put("activePhoto",id);return save(next);
    }
    synchronized File photo(String id) throws Exception {JSONObject p=find(state.getJSONArray("photos"),id);return new File(photoDirectory,p.getString("file"));}
    synchronized JSONObject backup() throws Exception {
        JSONArray images=new JSONArray(),photos=state.getJSONArray("photos");for(int i=0;i<photos.length();i++){JSONObject p=photos.getJSONObject(i);String file=p.getString("file"),ext=file.substring(file.lastIndexOf('.')+1);byte[] bytes=Files.readAllBytes(new File(photoDirectory,file).toPath());images.put(new JSONObject().put("id",p.getString("id")).put("data","data:image/"+("jpg".equals(ext)?"jpeg":ext)+";base64,"+Base64.encodeToString(bytes,Base64.NO_WRAP)));}return new JSONObject().put("config",get()).put("images",images);
    }
    synchronized JSONObject restore(JSONObject input) throws Exception {
        JSONObject next=input.has("config")?input.getJSONObject("config"):input;validate(next);JSONArray photos=next.getJSONArray("photos"),images=input.optJSONArray("images");Map<String,ImageData> decoded=new HashMap<>();
        for(int i=0;i<photos.length();i++){JSONObject p=photos.getJSONObject(i);require(images!=null,"Photo files missing from backup.");JSONObject raw=find(images,p.getString("id"));ImageData image=decode(raw.getString("data"));require(p.getString("file").equals(p.getString("id")+"."+image.ext),"Photo format mismatch.");decoded.put(p.getString("id"),image);}
        for(Map.Entry<String,ImageData> entry:decoded.entrySet())saveImage(entry.getKey(),entry.getValue());return save(next);
    }
}
