import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.HashSet;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

/** Canonical ZIP entry names are required by Android's AssetManager on every host OS. */
public final class ApkAssets {
    private static byte[] bytes(InputStream input) throws Exception {
        try(InputStream in=input;ByteArrayOutputStream out=new ByteArrayOutputStream()){copy(in,out);return out.toByteArray();}
    }
    private static void copy(InputStream input,OutputStream output) throws Exception {
        byte[] buffer=new byte[16384];int n;while((n=input.read(buffer))!=-1)output.write(buffer,0,n);
    }
    private static String canonical(String name) throws Exception {
        String normalized=name.replace('\\','/');
        if(normalized.startsWith("/")||normalized.contains(":")||Arrays.asList(normalized.split("/")).contains(".."))throw new Exception("Unsafe APK entry: "+name);
        return normalized;
    }
    private static void normalize(Path source,Path destination) throws Exception {
        if(source.toAbsolutePath().normalize().equals(destination.toAbsolutePath().normalize()))throw new Exception("Use a separate normalized output file.");
        try(ZipFile input=new ZipFile(source.toFile());ZipOutputStream output=new ZipOutputStream(Files.newOutputStream(destination))){
            Set<String> names=new HashSet<>();Enumeration<? extends ZipEntry> entries=input.entries();
            while(entries.hasMoreElements()){
                ZipEntry old=entries.nextElement();String name=canonical(old.getName());if(!names.add(name))throw new Exception("Duplicate APK entry after normalization: "+name);
                ZipEntry next=new ZipEntry(name);next.setTime(old.getTime());next.setMethod(old.getMethod());
                if(old.getMethod()==ZipEntry.STORED){next.setSize(old.getSize());next.setCrc(old.getCrc());}
                output.putNextEntry(next);try(InputStream stream=input.getInputStream(old)){copy(stream,output);}output.closeEntry();
            }
        }
        System.out.println("APK archive paths normalized to Android-compatible forward slashes.");
    }
    private static void verify(Path apk,Path webSource) throws Exception {
        try(ZipFile archive=new ZipFile(apk.toFile())){
            Enumeration<? extends ZipEntry> entries=archive.entries();Set<String> names=new HashSet<>();
            while(entries.hasMoreElements()){
                String name=entries.nextElement().getName();if(!name.equals(canonical(name)))throw new Exception("Noncanonical APK entry: "+name);
                if(!names.add(name))throw new Exception("Duplicate APK entry: "+name);
            }
            for(String name:new String[]{"AndroidManifest.xml","classes.dex","resources.arsc","assets/initial-state.json","assets/web/index.html"})if(archive.getEntry(name)==null)throw new Exception("Required Android startup file missing: "+name);
            ZipEntry resources=archive.getEntry("resources.arsc");if(resources.getMethod()!=ZipEntry.STORED)throw new Exception("Android resource table must remain uncompressed.");
            int checked=0;
            try(java.nio.file.DirectoryStream<Path> files=Files.newDirectoryStream(webSource)){
                for(Path source:files){if(!Files.isRegularFile(source))continue;String entryName="assets/web/"+source.getFileName();ZipEntry entry=archive.getEntry(entryName);if(entry==null)throw new Exception("WebView asset missing at its exact runtime path: "+entryName);byte[] actual=bytes(archive.getInputStream(entry));if(!Arrays.equals(Files.readAllBytes(source),actual))throw new Exception("Packaged web asset differs from source: "+entryName);checked++;}
            }
            System.out.println("APK startup verified: "+checked+" web assets open at their exact Android runtime paths and match source bytes.");
        }
    }
    public static void main(String[] args) throws Exception {
        if(args.length!=3)throw new Exception("Usage: ApkAssets normalize input.apk output.apk OR verify app.apk public-directory");
        if("normalize".equals(args[0]))normalize(Paths.get(args[1]),Paths.get(args[2]));else if("verify".equals(args[0]))verify(Paths.get(args[1]),Paths.get(args[2]));else throw new Exception("Unknown command.");
    }
}
