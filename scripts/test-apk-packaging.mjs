import {readFile,mkdir,copyFile,access,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),tools=JSON.parse(await readFile('.android-tools/toolchain.json','utf8'));
const java=path.join(tools.javaHome,'bin','java.exe'),javac=path.join(tools.javaHome,'bin','javac.exe'),helpers=path.join(root,'android/build/asset-tests');
await mkdir(helpers,{recursive:true});await mkdir('artifacts/regressions',{recursive:true});
const compile=spawnSync(javac,['--release','8','-d',helpers,'scripts/ApkAssets.java'],{encoding:'utf8',windowsHide:true});assert.equal(compile.status,0,compile.stderr);
const apk=path.join(root,'artifacts/Kodee-Android.apk'),broken=path.join(root,'artifacts/regressions/Kodee-v0.2.0-broken.apk');
if(process.argv.includes('--capture-broken'))await copyFile(apk,broken);
const report={timestamp:new Date().toISOString(),brokenRejected:false};
try{
  await access(broken);const old=spawnSync(java,['-cp',helpers,'ApkAssets','verify',broken,path.join(root,'public')],{encoding:'utf8',windowsHide:true});
  assert.notEqual(old.status,0,'The known-broken APK should be rejected.');assert.match(old.stderr,/Noncanonical APK entry: assets\/web\\/);report.brokenRejected=true;report.brokenReason=old.stderr.split('\n')[0];console.log('Regression reproduced: old APK cannot open its screen files at Android runtime paths.');
}catch(error){if(error.code!=='ENOENT')throw error;}
if(!process.argv.includes('--capture-broken')){
  const fixed=spawnSync(java,['-cp',helpers,'ApkAssets','verify',apk,path.join(root,'public')],{encoding:'utf8',windowsHide:true});assert.equal(fixed.status,0,fixed.stderr);report.fixedVerified=true;report.result=fixed.stdout.trim();console.log(report.result);
  if(report.brokenRejected){
    const signer=path.join(tools.buildTools,'lib','apksigner.jar');
    const certificate=file=>{const result=spawnSync(java,['-jar',signer,'verify','--print-certs',file],{encoding:'utf8',windowsHide:true});assert.equal(result.status,0,result.stderr);const digest=result.stdout.match(/Signer #1 certificate SHA-256 digest: ([a-f0-9]+)/i)?.[1];assert.ok(digest,'Signing certificate digest missing.');return digest;};
    assert.equal(certificate(broken),certificate(apk),'The update must preserve the existing signing identity.');report.sameSigningIdentity=true;console.log('Signing identity matches the installed v0.2.0 build; an in-place update can retain app data.');
  }
}
await writeFile('artifacts/apk-startup-verification.json',JSON.stringify(report,null,2));
