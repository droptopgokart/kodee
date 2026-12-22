package com.kodee.lights;

import org.json.JSONArray;
import org.json.JSONObject;
import javax.net.ssl.HttpsURLConnection;
import java.net.URL;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

final class GoveeCloud {
    private String key="";
    private long waitUntil;
    private long nextControlAt;
    private final java.util.Map<String,Long> deviceControlAt=new java.util.HashMap<>();
    void setKey(String k) throws Exception {StateStore.require(k.length()<=256,"Invalid API key.");key=k.trim();}
    boolean connected(){return !key.isEmpty();}
    private JSONObject call(String path,JSONObject payload) throws Exception {
        if(key.isEmpty())throw new Exception("Enter your own Govee API key in Connections first.");if(System.currentTimeMillis()<waitUntil)throw new Exception("Govee asked us to wait. Try again shortly.");
        HttpsURLConnection conn=(HttpsURLConnection)new URL("https://openapi.api.govee.com/router/api/v1/"+path).openConnection();conn.setConnectTimeout(12000);conn.setReadTimeout(12000);conn.setInstanceFollowRedirects(false);conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Govee-API-Key",key);
        try{
            if(payload!=null){conn.setRequestMethod("POST");conn.setDoOutput(true);byte[] body=new JSONObject().put("requestId",UUID.randomUUID().toString()).put("payload",payload).toString().getBytes(StandardCharsets.UTF_8);try(java.io.OutputStream out=conn.getOutputStream()){out.write(body);}}
            int status=conn.getResponseCode();if(status==429){long seconds=60;try{seconds=Math.max(1,Long.parseLong(conn.getHeaderField("Retry-After")));}catch(Exception ignored){}waitUntil=System.currentTimeMillis()+seconds*1000;throw new Exception("Govee rate limit reached. Waiting before more cloud commands.");}
            if(status!=200)throw new Exception("Govee returned HTTP "+status+". Check the API key and connection.");JSONObject response;try(InputStream in=conn.getInputStream()){response=new JSONObject(StateStore.readText(in,4000000));}if(response.optInt("code")!=200)throw new Exception("Govee declined the command (code "+response.optInt("code")+").");return response;
        }finally{conn.disconnect();}
    }
    JSONArray devices() throws Exception {JSONArray result=call("user/devices",null).optJSONArray("data");return result==null?new JSONArray():result;}
    JSONArray scenes(JSONObject light,String kind) throws Exception {
        JSONObject response=call("device/"+("diy".equals(kind)?"diy-scenes":"scenes"),new JSONObject().put("sku",light.getString("model")).put("device",light.getString("device")));JSONArray result=new JSONArray(),capabilities=response.getJSONObject("payload").optJSONArray("capabilities");if(capabilities==null)return result;
        for(int i=0;i<capabilities.length();i++){JSONObject capability=capabilities.getJSONObject(i);JSONArray options=capability.getJSONObject("parameters").optJSONArray("options");if(options==null)continue;for(int j=0;j<options.length();j++){JSONObject o=options.getJSONObject(j);result.put(new JSONObject().put("id",UUID.randomUUID().toString()).put("lightId",light.getString("id")).put("name",o.getString("name")).put("type",capability.getString("type")).put("instance",capability.getString("instance")).put("value",o.get("value")));}}return result;
    }
    synchronized void apply(JSONObject light,JSONObject scene) throws Exception {String device=light.getString("device");long wait=Math.max(nextControlAt,deviceControlAt.containsKey(device)?deviceControlAt.get(device):0)-System.currentTimeMillis();if(wait>0)Thread.sleep(wait);long now=System.currentTimeMillis();nextControlAt=now+110;deviceControlAt.put(device,now+550);call("device/control",new JSONObject().put("sku",light.getString("model")).put("device",device).put("capability",new JSONObject().put("type",scene.getString("type")).put("instance",scene.getString("instance")).put("value",scene.get("value"))));}
}
