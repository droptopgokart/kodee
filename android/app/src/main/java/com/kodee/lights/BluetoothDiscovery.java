package com.kodee.lights;

import android.bluetooth.*;
import android.bluetooth.le.*;
import android.content.Context;
import android.location.LocationManager;
import android.os.Build;
import org.json.*;
import java.util.concurrent.*;
import java.util.*;

final class BluetoothDiscovery {
    private final Context context;
    BluetoothDiscovery(Context c){context=c.getApplicationContext();}
    JSONArray scan() throws Exception {
        BluetoothManager manager=(BluetoothManager)context.getSystemService(Context.BLUETOOTH_SERVICE);BluetoothAdapter adapter=manager==null?null:manager.getAdapter();
        StateStore.require(adapter!=null,"This phone doesn’t have Bluetooth LE. Wi-Fi and account discovery are still available.");StateStore.require(adapter.isEnabled(),"Turn on Bluetooth on this phone, then try again.");
        if(Build.VERSION.SDK_INT<31){LocationManager location=(LocationManager)context.getSystemService(Context.LOCATION_SERVICE);StateStore.require(location!=null&&(location.isProviderEnabled(LocationManager.GPS_PROVIDER)||location.isProviderEnabled(LocationManager.NETWORK_PROVIDER)),"On Android 11 and earlier, turn on Location services for Bluetooth discovery. Kodee doesn’t read or store your location.");}
        BluetoothLeScanner scanner=adapter.getBluetoothLeScanner();StateStore.require(scanner!=null,"Bluetooth scanning is unavailable. Turn Bluetooth off and on, then try again.");
        Map<String,JSONObject> found=new ConcurrentHashMap<>();CountDownLatch done=new CountDownLatch(1);int[] failure={0};
        ScanCallback callback=new ScanCallback(){
            private void accept(ScanResult result){try{ScanRecord record=result.getScanRecord();String name=record==null?null:record.getDeviceName();if(!BluetoothNames.govee(name)||found.size()>=200)return;String address=result.getDevice().getAddress();found.put(address,new JSONObject().put("address",address).put("name",name.substring(0,Math.min(100,name.length()))).put("model",BluetoothNames.model(name)).put("rssi",result.getRssi()));}catch(Exception ignored){}}
            @Override public void onScanResult(int type,ScanResult result){accept(result);}
            @Override public void onBatchScanResults(List<ScanResult> results){for(ScanResult result:results)accept(result);}
            @Override public void onScanFailed(int code){failure[0]=code;done.countDown();}
        };
        try{scanner.startScan(null,new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(),callback);done.await(8,TimeUnit.SECONDS);StateStore.require(failure[0]==0,"Bluetooth scan couldn’t start. Wait a moment and try again.");return new JSONArray(found.values());}
        finally{scanner.stopScan(callback);}
    }
}
