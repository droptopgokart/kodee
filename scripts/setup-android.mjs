import {mkdir,readFile,writeFile,readdir,stat,rename,open} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import path from 'node:path';
const root=path.resolve('.android-tools');await mkdir(root,{recursive:true});
async function download(url,file){
  try{const size=(await stat(file)).size;if(size>1000){if(!file.endsWith('.zip'))return;const h=await open(file,'r');const tail=Buffer.alloc(Math.min(size,65557));await h.read(tail,0,tail.length,size-tail.length);await h.close();if(tail.includes(Buffer.from([80,75,5,6])))return;await rename(file,file+'.part');}}catch{}
  console.log('Downloading '+new URL(url).hostname+' / '+path.basename(file));
  await new Promise((resolve,reject)=>{const cp=spawn('curl.exe',['--fail','--location','--silent','--show-error','--retry','5','--retry-all-errors','--continue-at','-','--max-time','600','--output',file+'.part',url],{stdio:'inherit',windowsHide:true});cp.on('error',reject);cp.on('exit',code=>code===0?resolve():reject(Error('Download failed: '+url)));});
  await rename(file+'.part',file);
}
async function extract(file,to){
  await mkdir(to,{recursive:true});const quote=s=>"'"+s.replaceAll("'","''")+"'";
  await new Promise((resolve,reject)=>{const cp=spawn('powershell.exe',['-NoProfile','-Command',`$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath ${quote(file)} -DestinationPath ${quote(to)} -Force`],{stdio:'inherit',windowsHide:true});cp.on('error',reject);cp.on('exit',code=>code===0?resolve():reject(Error('Archive extraction failed.')));});
}
const xmlFile=path.join(root,'repository.xml');
await download('https://dl.google.com/android/repository/repository2-3.xml',xmlFile);
const xml=await readFile(xmlFile,'utf8');
function pkg(name){const block=[...xml.matchAll(/<remotePackage\s+path="([^"]+)"[^>]*>([\s\S]*?)<\/remotePackage>/g)].find(m=>m[1]===name)?.[2];if(!block)return null;
  const archives=[...block.matchAll(/<archive>([\s\S]*?)<\/archive>/g)].map(m=>m[1]);const a=archives.find(a=>a.includes('<host-os>windows</host-os>'))||archives.find(a=>!a.includes('<host-os>'));if(!a)return null;
  return {url:'https://dl.google.com/android/repository/'+a.match(/<url>([^<]+)<\/url>/)[1],checksum:a.match(/<checksum[^>]*>([^<]+)<\/checksum>/)?.[1]};
}
const sdkName=pkg('platforms;android-37')?'platforms;android-37':'platforms;android-36';
const sdk=pkg(sdkName),tools=pkg('build-tools;36.0.0');if(!sdk||!tools)throw Error('Required official Android packages not found.');
const jdkZip=path.join(root,'microsoft-jdk21.zip'),sdkZip=path.join(root,'platform.zip'),toolsZip=path.join(root,'build-tools.zip');
await Promise.all([
  download('https://aka.ms/download-jdk/microsoft-jdk-21-windows-aarch64.zip',jdkZip),
  download(sdk.url,sdkZip),download(tools.url,toolsZip)
]);
for(const [file,p]of [[sdkZip,sdk],[toolsZip,tools]]){if(p.checksum){const digest=createHash(p.checksum.length===40?'sha1':'sha256').update(await readFile(file)).digest('hex');if(digest.toLowerCase()!==p.checksum.toLowerCase())throw Error('SDK archive checksum mismatch: '+file);}}
console.log('Official Android archive checksums verified.');
await extract(jdkZip,path.join(root,'jdk'));await extract(sdkZip,path.join(root,'platform'));await extract(toolsZip,path.join(root,'build-tools'));
async function find(dir,name,depth=4){for(const ent of await readdir(dir,{withFileTypes:true})){const p=path.join(dir,ent.name);if(ent.name===name)return p;if(ent.isDirectory()&&depth){const match=await find(p,name,depth-1);if(match)return match;}}return null;}
const java=await find(path.join(root,'jdk'),'java.exe'),androidJar=await find(path.join(root,'platform'),'android.jar'),aapt=await find(path.join(root,'build-tools'),'aapt2.exe');
if(!java||!androidJar||!aapt)throw Error('Toolchain archive layout was not recognized.');
await writeFile(path.join(root,'toolchain.json'),JSON.stringify({javaHome:path.dirname(path.dirname(java)),androidJar,buildTools:path.dirname(aapt),compileSdk:sdkName.endsWith('37')?37:36,targetSdk:37},null,2));
console.log('Portable Android toolchain ready in '+root+'. No machine-wide installation or environment changes.');
