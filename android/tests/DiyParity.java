import com.kodee.lights.DiyLooks;
import org.json.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;

public final class DiyParity {
    public static void main(String[] args) throws Exception{
        JSONObject fixture=new JSONObject(new String(Files.readAllBytes(Paths.get(args[0])),StandardCharsets.UTF_8));JSONArray cases=fixture.getJSONArray("plans");int checks=0;
        for(int i=0;i<cases.length();i++){JSONObject test=cases.getJSONObject(i),state=test.getJSONObject("state");boolean accepted=true;JSONArray actual=null;try{DiyLooks.validate(state);actual=DiyLooks.plan(state,"holiday");}catch(Exception e){accepted=false;}if(accepted!=test.getBoolean("valid"))throw new AssertionError("Native DIY preflight differs in case "+i);if(accepted){JSONArray wanted=test.getJSONArray("selected");if(actual.length()!=wanted.length())throw new AssertionError("Wrong plan size");for(int j=0;j<actual.length();j++){JSONObject item=actual.getJSONObject(j);String selected=item.getJSONObject("light").getString("id")+":"+item.getJSONObject("scene").getString("id");if(!selected.equals(wanted.getString(j)))throw new AssertionError("Wrong scene selection in case "+i);}}checks++;}
        JSONArray merges=fixture.getJSONArray("merges");for(int i=0;i<merges.length();i++){JSONObject test=merges.getJSONObject(i);JSONArray actual=DiyLooks.merge(test.getJSONObject("state"),test.getJSONObject("light"),"diy",test.getJSONArray("imported")),expected=test.getJSONArray("expected");if(!actual.similar(expected))throw new AssertionError("Native scene refresh differs in case "+i);checks++;}
        JSONObject old=new JSONObject();DiyLooks.validate(old);if(old.getJSONArray("diyLooks").length()!=0)throw new AssertionError("Migration failed");checks++;
        System.out.println("Native DIY parity passed "+checks+" cases: orientation, grouping, preflight rejection, stable IDs, source binding and migration.");
    }
}
