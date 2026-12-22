package com.kodee.lights;

import java.net.URI;

/** Release selection and URL rules; no credentials or arbitrary update sources. */
public final class UpdatePolicy {
    public static final String REPOSITORY="droptopgokart/kodee";
    public static final String REPO_URL="https://github.com/"+REPOSITORY;
    public static final String API_URL="https://api.github.com/repos/"+REPOSITORY+"/releases/latest";
    public static boolean newer(String tag,String installed){
        long[] a=version(tag),b=version(installed);if(a==null||b==null)return false;
        for(int i=0;i<3;i++){if(a[i]>b[i])return true;if(a[i]<b[i])return false;}return false;
    }
    private static long[] version(String value){
        if(value==null||!value.matches("v?[0-9]{1,8}\\.[0-9]{1,8}\\.[0-9]{1,8}"))return null;
        String[] parts=value.replaceFirst("^v","").split("\\.");return new long[]{Long.parseLong(parts[0]),Long.parseLong(parts[1]),Long.parseLong(parts[2])};
    }
    public static boolean releaseAsset(String value){
        try{URI uri=new URI(value);return safe(uri)&&"github.com".equals(uri.getHost())&&uri.getPath().startsWith("/"+REPOSITORY+"/releases/download/")&&uri.getPath().endsWith("/Kodee-Android.apk")&&uri.getQuery()==null;}catch(Exception e){return false;}
    }
    public static boolean downloadHost(String value){
        try{URI uri=new URI(value);String host=uri.getHost();return safe(uri)&&("github.com".equals(host)||"release-assets.githubusercontent.com".equals(host)||"objects.githubusercontent.com".equals(host));}catch(Exception e){return false;}
    }
    private static boolean safe(URI uri){return "https".equals(uri.getScheme())&&uri.getUserInfo()==null&&(uri.getPort()==-1||uri.getPort()==443)&&uri.getFragment()==null;}
    public static void requireIdentity(String installedPackage,long installedCode,String candidatePackage,long candidateCode,boolean sameSigner) throws Exception {
        if(!installedPackage.equals(candidatePackage)||candidateCode<=installedCode||!sameSigner)throw new Exception("This download isn’t a newer Kodee update signed by the same developer. It was not installed.");
    }
}
