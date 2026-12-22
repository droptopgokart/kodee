import {mkdir,readFile,writeFile,readdir,copyFile,stat} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {initialState} from '../public/engine.mjs';
const root=process.cwd(),toolchain=JSON.parse(await readFile('.android-tools/toolchain.json','utf8'));
const build=path.join(root,'android/build'),source=path.join(root,'android/app/src/main'),assets=path.join(build,'assets');
await mkdir(build,{recursive:true});await mkdir(path.join(assets,'web'),{recursive:true});await mkdir(path.join(build,'classes'),{recursive:true});await mkdir(path.join(build,'dex'),{recursive:true});await mkdir('artifacts',{recursive:true});
const java=path.join(toolchain.javaHome,'bin','java.exe'),javac=path.join(toolchain.javaHome,'bin','javac.exe'),jar=path.join(toolchain.javaHome,'bin','jar.exe'),keytool=path.join(toolchain.javaHome,'bin','keytool.exe'),tools=toolchain.buildTools;
async function run(file,args,options={}){console.log(path.basename(file)+' '+args.slice(0,3).join(' '));await new Promise((resolve,reject)=>{const cp=spawn(file,args,{stdio:'inherit',windowsHide:true,...options});cp.on('error',reject);cp.on('exit',code=>code===0?resolve():reject(Error(path.basename(file)+' exited '+code)));});}
for(const file of await readdir('public'))await copyFile(path.join('public',file),path.join(assets,'web',file));
await writeFile(path.join(assets,'initial-state.json'),JSON.stringify(initialState()));
await run(path.join(tools,'aapt2.exe'),['compile','--dir',path.join(source,'res'),'-o',path.join(build,'resources.zip')]);
await mkdir(path.join(build,'generated'),{recursive:true});
await run(path.join(tools,'aapt2.exe'),['link','-o',path.join(build,'base.apk'),'-I',toolchain.androidJar,'--manifest',path.join(source,'AndroidManifest.xml'),'--java',path.join(build,'generated'),'--min-sdk-version','26','--target-sdk-version','37','-A',assets,path.join(build,'resources.zip')]);
async function allJava(directory){const found=[];for(const ent of await readdir(directory,{withFileTypes:true})){const p=path.join(directory,ent.name);if(ent.isDirectory())found.push(...await allJava(p));else if(ent.name.endsWith('.java'))found.push(p);}return found;}
const javaSources=[...await allJava(path.join(source,'java')),...await allJava(path.join(build,'generated'))];
const javacArgs=['-encoding','UTF-8','--release','8','-classpath',toolchain.androidJar,'-d',path.join(build,'classes'),...javaSources];
// --release 8 exposes Java SE APIs; android.jar supplies the Android APIs.
await run(javac,javacArgs);
await run(jar,['--create','--file',path.join(build,'classes.jar'),'-C',path.join(build,'classes'),'.']);
await run(java,['-cp',path.join(tools,'lib','d8.jar'),'com.android.tools.r8.D8','--release','--min-api','26','--lib',toolchain.androidJar,'--output',path.join(build,'dex'),path.join(build,'classes.jar')]);
await copyFile(path.join(build,'base.apk'),path.join(build,'unsigned.apk'));
await run(jar,['--update','--file',path.join(build,'unsigned.apk'),'-C',path.join(build,'dex'),'classes.dex']);
// Windows aapt2 can retain backslashes inside nested asset ZIP names. Android's
// AssetManager requires literal forward slashes; normalize BEFORE alignment/signing.
const helpers=path.join(build,'helpers');await mkdir(helpers,{recursive:true});
await run(javac,['--release','8','-d',helpers,'scripts/ApkAssets.java']);
await run(java,['-cp',helpers,'ApkAssets','normalize',path.join(build,'unsigned.apk'),path.join(build,'normalized.apk')]);
await run(java,['-cp',helpers,'ApkAssets','verify',path.join(build,'normalized.apk'),path.join(root,'public')]);
await run(path.join(tools,'zipalign.exe'),['-f','-p','4',path.join(build,'normalized.apk'),path.join(build,'aligned.apk')]);
const keystore=path.join(root,'.android-tools','kodee-development.keystore');
try{await stat(keystore);}catch{await run(keytool,['-genkeypair','-keystore',keystore,'-storepass','android','-keypass','android','-alias','kodee-development','-keyalg','RSA','-keysize','3072','-validity','3650','-dname','CN=Kodee Development, O=Kodee, C=US','-storetype','JKS']);}
const apk=path.join(root,'artifacts','Kodee-Android.apk');
await run(java,['-jar',path.join(tools,'lib','apksigner.jar'),'sign','--ks',keystore,'--ks-key-alias','kodee-development','--ks-pass','pass:android','--key-pass','pass:android','--out',apk,path.join(build,'aligned.apk')]);
await run(java,['-jar',path.join(tools,'lib','apksigner.jar'),'verify','--verbose',apk]);
await run(java,['-cp',helpers,'ApkAssets','verify',apk,path.join(root,'public')]);
await run(path.join(tools,'aapt2.exe'),['dump','badging',apk]);
const manifest=await readFile(path.join(source,'AndroidManifest.xml'),'utf8'),version=manifest.match(/android:versionName="([0-9.]+)"/)[1];
await copyFile(apk,path.join(root,'artifacts',`Kodee-Android-v${version}.apk`));
console.log('Installable development-signed APK: '+apk+' ('+(await stat(apk)).size+' bytes)');
