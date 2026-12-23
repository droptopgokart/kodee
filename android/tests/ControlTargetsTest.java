package com.kodee.lights;
import org.json.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
public final class ControlTargetsTest {
    public static void main(String[] args) throws Exception{JSONArray cases=new JSONArray(new String(Files.readAllBytes(Paths.get(args[0])),StandardCharsets.UTF_8));for(int i=0;i<cases.length();i++){JSONObject c=cases.getJSONObject(i),s=c.getJSONObject("state");StateStore.validate(s);PatternEngine.Group group=null;boolean valid=true;try{group=StateStore.controlGroup(s,c.getJSONObject("input"));}catch(Exception e){valid=false;}if(valid!=c.getBoolean("valid"))throw new AssertionError("Native target mismatch "+i);if(valid){JSONArray expected=c.getJSONArray("members");if(group.lights.size()!=expected.length())throw new AssertionError("Wrong target size");for(int j=0;j<expected.length();j++)if(!group.lights.get(j).id.equals(expected.getString(j)))throw new AssertionError("Wrong target member "+i);}}System.out.println("Native control target selection passed "+cases.length()+" cases.");}
}
