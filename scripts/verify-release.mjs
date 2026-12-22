import {readFile,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const tools=JSON.parse(await readFile('.android-tools/toolchain.json','utf8'));
function run(name,args){const result=spawnSync(name,args,{encoding:'utf8',windowsHide:true});if(result.error)throw result.error;if(result.status!==0)throw Error(result.stderr||'APK verification failed.');return result.stdout;}
const output=run(path.join(tools.javaHome,'bin','java.exe'),['-jar',path.join(tools.buildTools,'lib','apksigner.jar'),'verify','--print-certs','artifacts/Kodee-Android.apk']);
const digest=output.match(/Signer #1 certificate SHA-256 digest: ([a-f0-9]+)/i)?.[1];if(!digest)throw Error('APK signing certificate missing.');
const pin='android/signing-certificate.sha256';
if(process.argv.includes('--record'))await writeFile(pin,digest+'\n',{flag:'wx'});
const expected=(await readFile(pin,'utf8')).trim();if(digest!==expected)throw Error('APK signer differs from the original Kodee release. Restore the original private keystore before publishing.');
const {version}=JSON.parse(await readFile('package.json','utf8')),manifest=await readFile('android/app/src/main/AndroidManifest.xml','utf8'),code=manifest.match(/android:versionCode="([0-9]+)"/)[1];
const badging=run(path.join(tools.buildTools,'aapt2.exe'),['dump','badging','artifacts/Kodee-Android.apk']);
if(!badging.includes("name='com.kodee.lights' versionCode='"+code+"' versionName='"+version+"'"))throw Error('APK package/version differs from the current source release.');
console.log('Release APK matches the pinned public signing certificate, package and current version '+version+'.');
