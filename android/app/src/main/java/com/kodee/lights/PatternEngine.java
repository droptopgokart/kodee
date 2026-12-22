package com.kodee.lights;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Native counterpart of public/engine.mjs. No Android dependencies; JVM parity tested. */
public final class PatternEngine {
    public static final List<String> PATTERNS = Arrays.asList("chase","rainbow","comet","wave","gradient","theater","candy","twinkle","fire","aurora","meteor","pulse","solid","alternating","sparkle","scanner");
    public static final class Effect {
        public String pattern; public int[][] colors; public double brightness, speed, width; public int direction;
        public Effect(String p,int[][] c,double b,double s,double w,int d){pattern=p;colors=c;brightness=b;speed=s;width=w;direction=d;}
    }
    public static final class Light {
        public String id,name,ip,transport; public int segments; public boolean reversed,confirmed;
        public Light(String i,String n,String a,String t,int s,boolean r,boolean c){id=i;name=n;ip=a;transport=t;segments=s;reversed=r;confirmed=c;}
    }
    public static final class Group {
        public String id,name,layout; public List<Light> lights;
        public Group(String i,String n,String l,List<Light> a){id=i;name=n;layout=l;lights=a;}
    }
    public static final class Frame {
        public String lightId; public int[][] physical,pixels;
        Frame(String i,int[][] p,int[][] d){lightId=i;physical=p;pixels=d;}
    }
    private static double mod(double a){return ((a%1)+1)%1;}
    private static double mod(double a,double b){return ((a%b)+b)%b;}
    private static double[] mix(double[] a,double[] b,double t){return new double[]{a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t};}
    private static double[] hsv(double h){double[] rgb=new double[3];int[] ns={5,3,1};for(int i=0;i<3;i++){double k=mod(ns[i]+h*6,6);rgb[i]=255*(1-Math.max(0,Math.min(Math.min(k,4-k),1)));}return rgb;}
    private static double[] palette(int[][] colors,double x,boolean blend){double q=mod(x)*colors.length;int i=(int)Math.floor(q);double[] a={colors[i][0],colors[i][1],colors[i][2]};if(!blend)return a;int[] bc=colors[(i+1)%colors.length];return mix(a,new double[]{bc[0],bc[1],bc[2]},q-i);}
    public static int[] sample(Effect e,double x,double time){
        double phase=time*(.025+e.speed/110)*e.direction,w=.015+e.width/180,travel=mod(x-phase),ribbon=mod(x/w-phase),level=1;
        double[] color=palette(e.colors,ribbon,false);
        switch(e.pattern){
            case "solid":color=new double[]{e.colors[0][0],e.colors[0][1],e.colors[0][2]};break;
            case "rainbow":color=hsv(mod(x-phase));break;
            case "gradient":color=palette(e.colors,x-phase,true);break;
            case "alternating":color=palette(e.colors,x/w,false);break;
            case "wave":color=palette(e.colors,x*1.5-phase,true);level=.25+.75*(.5+.5*Math.sin((x/w-phase)*Math.PI*2));break;
            case "comet":color=palette(e.colors,phase/2,true);level=travel<w?Math.pow(1-travel/w,2):.025;break;
            case "meteor":color=palette(e.colors,x*3-phase,true);level=Math.pow(Math.max(0,1-mod(x*3-phase)/Math.min(.9,w*3)),2)+.02;break;
            case "theater":level=mod(x/w-phase)<.3?1:.025;break;
            case "twinkle":color=palette(e.colors,x*2,true);level=.04+.96*Math.pow(Math.max(0,Math.sin(x*239.13+phase*3)*Math.cos(x*127.33-phase)),8);break;
            case "fire":color=mix(new double[]{255,35,0},new double[]{255,192,38},.5+.5*Math.sin(x*19+phase*3));level=.2+.8*(.5+.5*Math.sin(x*75-phase*11)*Math.cos(x*27+phase*4));break;
            case "aurora":color=palette(e.colors,x*.7-phase*.3+Math.sin(x*9+phase)*.12,true);level=.3+.7*(.5+.5*Math.sin(x*11-phase*2));break;
            case "pulse":color=palette(e.colors,phase*.15,true);level=.12+.88*(.5+.5*Math.sin(phase*Math.PI*2));break;
            case "sparkle":color=palette(e.colors,x-phase,true);if(Math.sin(x*133+phase*11)>.97)color=new double[]{255,255,255};break;
            case "scanner":color=new double[]{e.colors[0][0],e.colors[0][1],e.colors[0][2]};level=Math.max(.025,1-Math.abs(x-(.5+.5*Math.sin(phase*2)))/w);break;
        }
        int[] result=new int[3];for(int i=0;i<3;i++)result[i]=(int)Math.round(Math.min(255,Math.max(0,color[i]*level*e.brightness/100)));return result;
    }
    public static List<Frame> render(Effect effect,Group group,double time){
        int total=0,offset=0;for(Light light:group.lights)total+=light.segments;List<Frame> result=new ArrayList<>();
        for(Light light:group.lights){int[][] physical=new int[light.segments][],pixels=new int[light.segments][];
            for(int i=0;i<light.segments;i++){double x=(offset+i)/(double)Math.max(1,total-1);if("mirror".equals(group.layout))x=i/(double)Math.max(1,light.segments-1);if("outward".equals(group.layout))x=Math.abs(2*x-1);if("inward".equals(group.layout))x=1-Math.abs(2*x-1);physical[i]=sample(effect,x,time);}
            for(int i=0;i<light.segments;i++)pixels[i]=physical[light.reversed?light.segments-1-i:i];
            result.add(new Frame(light.id,physical,pixels));offset+=light.segments;
        }return result;
    }
}
