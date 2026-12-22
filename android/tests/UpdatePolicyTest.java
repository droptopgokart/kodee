import com.kodee.lights.UpdatePolicy;

public final class UpdatePolicyTest {
    private static int checks;
    private static void check(boolean value){if(!value)throw new AssertionError("Update policy check "+checks+" failed");checks++;}
    private static void rejects(String name,long code,boolean signer) throws Exception{try{UpdatePolicy.requireIdentity("com.kodee.lights",4,name,code,signer);throw new AssertionError("Unsafe APK accepted");}catch(AssertionError e){throw e;}catch(Exception expected){checks++;}}
    public static void main(String[] args) throws Exception {
        check(UpdatePolicy.newer("v0.2.4","0.2.3"));check(UpdatePolicy.newer("v0.10.0","0.9.9"));check(!UpdatePolicy.newer("v0.2.3","0.2.3"));check(!UpdatePolicy.newer("v0.2.2","0.2.3"));check(!UpdatePolicy.newer("v0.2.4-beta","0.2.3"));check(!UpdatePolicy.newer("v999999999999.0.0","0.2.3"));
        String asset="https://github.com/droptopgokart/kodee/releases/download/v0.2.4/Kodee-Android.apk";check(UpdatePolicy.releaseAsset(asset));check(!UpdatePolicy.releaseAsset(asset.replace("droptopgokart","someone")));check(!UpdatePolicy.releaseAsset(asset.replace("https:","http:")));check(!UpdatePolicy.releaseAsset(asset+"?redirect=elsewhere"));check(!UpdatePolicy.releaseAsset(asset.replace("github.com","github.com.evil.example")));check(!UpdatePolicy.releaseAsset(asset.replace("github.com","user@github.com")));
        check(UpdatePolicy.downloadHost("https://release-assets.githubusercontent.com/file?token=example"));check(!UpdatePolicy.downloadHost("https://example.com/update.apk"));check(!UpdatePolicy.downloadHost("http://release-assets.githubusercontent.com/update.apk"));check(!UpdatePolicy.downloadHost("https://github.com:8443/file"));
        UpdatePolicy.requireIdentity("com.kodee.lights",4,"com.kodee.lights",5,true);checks++;rejects("com.other.app",5,true);rejects("com.kodee.lights",4,true);rejects("com.kodee.lights",3,true);rejects("com.kodee.lights",5,false);
        System.out.println("Update policy passed "+checks+" checks: release versions, source URLs, package identity, monotonic code and signer match.");
    }
}
