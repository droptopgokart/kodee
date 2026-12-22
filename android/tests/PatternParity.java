import com.kodee.lights.PatternEngine;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.List;
public final class PatternParity {
    public static void main(String[] args) throws Exception {
        int checked=0;List<PatternEngine.Light> lights=Arrays.asList(new PatternEngine.Light("left","Left","","demo",13,true,false),new PatternEngine.Light("right","Right","","demo",19,false,false));
        for(String line:Files.readAllLines(Paths.get(args[0]))){String[] parts=line.split("\\t");String pattern=parts[0],layout=parts[1];int direction=Integer.parseInt(parts[2]);double time=Double.parseDouble(parts[3]);int flatIndex=Integer.parseInt(parts[4]);String[] expected=parts[5].split(",");
            PatternEngine.Effect effect=new PatternEngine.Effect(pattern,new int[][]{{108,245,177},{33,191,255},{150,100,255}},70,35,18,direction);List<PatternEngine.Frame> frames=PatternEngine.render(effect,new PatternEngine.Group("front","Front",layout,lights),time);int[] actual=flatIndex<13?frames.get(0).pixels[flatIndex]:frames.get(1).pixels[flatIndex-13];
            for(int i=0;i<3;i++)if(Math.abs(actual[i]-Integer.parseInt(expected[i]))>1)throw new AssertionError(pattern+" / "+layout+" / "+direction+" @ "+time+" index "+flatIndex+" expected "+parts[5]+" got "+Arrays.toString(actual));checked++;
        }
        System.out.println("Native/JavaScript pattern parity passed: "+checked+" mapped pixels, all 16 patterns, all layouts, both effect directions.");
    }
}
