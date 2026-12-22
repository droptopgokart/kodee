package com.kodee.lights;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.DatagramPacket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.MulticastSocket;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

final class LanController {
    private final Context context;
    private MulticastSocket socket;
    private Network wifiNetwork;
    private NetworkInterface networkInterface;
    private long networkCheckedAt;
    private final ConcurrentHashMap<String,JSONObject> discovered=new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String,BlockingQueue<JSONObject>> waiters=new ConcurrentHashMap<>();
    LanController(Context c){context=c.getApplicationContext();}
    static boolean privateIp(String ip){
        try{if(!ip.matches("\\d{1,3}(\\.\\d{1,3}){3}"))return false;String[] p=ip.split("\\.");int a=Integer.parseInt(p[0]),b=Integer.parseInt(p[1]),d=Integer.parseInt(p[3]);for(String s:p)if(Integer.parseInt(s)>255)return false;return d!=0&&d!=255&&(a==10||(a==172&&b>=16&&b<=31)||(a==192&&b==168));}catch(Exception e){return false;}
    }
    private synchronized void open() throws Exception {
        long now=android.os.SystemClock.elapsedRealtime();if(socket!=null&&!socket.isClosed()&&now-networkCheckedAt<1500)return;
        ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
        Network selected=null;NetworkInterface selectedInterface=null;
        for(Network n:cm.getAllNetworks()){NetworkCapabilities cap=cm.getNetworkCapabilities(n);if(cap!=null&&cap.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)){LinkProperties lp=cm.getLinkProperties(n);if(lp!=null&&lp.getInterfaceName()!=null){selected=n;selectedInterface=NetworkInterface.getByName(lp.getInterfaceName());break;}}}
        networkCheckedAt=now;if(socket!=null&&!socket.isClosed()&&selected!=null&&selected.equals(wifiNetwork))return;
        if(socket!=null)socket.close();socket=null;wifiNetwork=selected;networkInterface=selectedInterface;
        if(wifiNetwork==null||networkInterface==null)throw new Exception("Connect this phone to the same Wi-Fi as the Govee lights.");
        MulticastSocket s=new MulticastSocket(null);
        try{s.setReuseAddress(true);s.bind(new InetSocketAddress(4002));wifiNetwork.bindSocket(s);s.setNetworkInterface(networkInterface);s.setTimeToLive(1);s.setSoTimeout(1500);socket=s;}
        catch(Exception e){s.close();wifiNetwork=null;networkInterface=null;throw new Exception("Cannot open Govee UDP port 4002. Close other Govee controllers and check local-network permission.");}
        Thread receiver=new Thread(()->receive(s),"Kodee-LAN-replies");receiver.setDaemon(true);receiver.start();
    }
    private void receive(MulticastSocket source){
        byte[] bytes=new byte[8192];while(!source.isClosed()){
            try{DatagramPacket packet=new DatagramPacket(bytes,bytes.length);source.receive(packet);String ip=packet.getAddress().getHostAddress();if(!privateIp(ip))continue;
                JSONObject message=new JSONObject(new String(packet.getData(),packet.getOffset(),packet.getLength(),StandardCharsets.UTF_8)).getJSONObject("msg"),data=message.getJSONObject("data");String cmd=message.getString("cmd");
                if("scan".equals(cmd)){JSONObject device=new JSONObject();device.put("ip",ip);device.put("model",data.optString("sku","Unknown"));device.put("device",data.optString("device",""));device.put("lastSeen",System.currentTimeMillis());discovered.put(ip,device);}
                BlockingQueue<JSONObject> waiter=waiters.get(ip+"/"+cmd);if(waiter!=null)waiter.offer(data);
            }catch(java.net.SocketTimeoutException ignored){}catch(Exception ignored){if(source.isClosed())break;}
        }
    }
    void send(String ip,String cmd,JSONObject data) throws Exception {send(ip,cmd,data,4003);}
    private void send(String ip,String cmd,JSONObject data,int port) throws Exception {
        if(!"239.255.255.250".equals(ip)&&!privateIp(ip))throw new Exception("Use a private LAN IPv4 address.");open();
        byte[] bytes=new JSONObject().put("msg",new JSONObject().put("cmd",cmd).put("data",data)).toString().getBytes(StandardCharsets.UTF_8);
        socket.send(new DatagramPacket(bytes,bytes.length,InetAddress.getByName(ip),port));
    }
    JSONArray scan() throws Exception {
        open();discovered.clear();WifiManager wm=(WifiManager)context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);WifiManager.MulticastLock lock=wm.createMulticastLock("Kodee discovery");lock.setReferenceCounted(false);lock.acquire();
        try{send("239.255.255.250","scan",new JSONObject().put("account_topic","reserve"),4001);Thread.sleep(2200);return new JSONArray(discovered.values());}
        finally{if(lock.isHeld())lock.release();}
    }
    JSONObject status(String ip) throws Exception {
        open();BlockingQueue<JSONObject> waiter=new LinkedBlockingQueue<>(3);String key=ip+"/devStatus";waiters.put(key,waiter);
        try{for(int i=0;i<3;i++){send(ip,"devStatus",new JSONObject());JSONObject data=waiter.poll(650,TimeUnit.MILLISECONDS);if(data!=null)return data;}throw new Exception("No status reply from "+ip+". Check Wi-Fi, LAN Control and local-network permission.");}
        finally{waiters.remove(key,waiter);}
    }
    void streamOn(String ip) throws Exception {send(ip,"turn",new JSONObject().put("value",1));Thread.sleep(100);send(ip,"brightness",new JSONObject().put("value",100));Thread.sleep(100);send(ip,"razer",new JSONObject().put("pt","uwABsQEK"));}
    void streamOff(String ip) throws Exception {send(ip,"razer",new JSONObject().put("pt","uwABsQAL"));}
    void frame(String ip,int[][] pixels) throws Exception {
        if(pixels.length<1||pixels.length>200)throw new Exception("DreamView needs 1-200 segments.");
        byte[] bytes=new byte[7+pixels.length*3];bytes[0]=(byte)0xbb;bytes[2]=(byte)0xfa;bytes[3]=(byte)0xb0;bytes[5]=(byte)pixels.length;int index=6;
        for(int[] pixel:pixels)for(int color:pixel)bytes[index++]=(byte)color;byte xor=0;for(int i=0;i<bytes.length-1;i++)xor^=bytes[i];bytes[bytes.length-1]=xor;
        send(ip,"razer",new JSONObject().put("pt",Base64.encodeToString(bytes,Base64.NO_WRAP)));
    }
    synchronized void close(){if(socket!=null)socket.close();socket=null;wifiNetwork=null;networkInterface=null;}
}
