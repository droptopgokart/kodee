import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {diyFixture,importedDiy} from '../tests/diy-fixture.mjs';
import {planDiyLook,mergeImportedScenes} from '../public/diy-model.mjs';
const jar='.android-tools/json-20250517.jar',digest='3ea61b2a06e31edf1c91134fe9106b0ebb16628be169f3db75bc7a2b06b45796';
await mkdir('.android-tools',{recursive:true});let bytes;try{bytes=await readFile(jar);}catch{const response=await fetch('https://repo.maven.apache.org/maven2/org/json/json/20250517/json-20250517.jar');if(!response.ok)throw Error('Could not fetch JSON-java test dependency.');bytes=Buffer.from(await response.arrayBuffer());}
if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('JSON-java test dependency checksum differs from the pinned version.');await writeFile(jar,bytes);
let javaHome=process.env.JAVA_HOME;try{javaHome=JSON.parse(await readFile('.android-tools/toolchain.json','utf8')).javaHome;}catch{}
const output=path.resolve('android/build/diy-tests');await mkdir(output,{recursive:true});const plans=[],merges=[];
for(const left of [false,true])for(const right of [false,true])for(const reverseOrder of [false,true]){const state=diyFixture();state.lights[0].reversed=left;state.lights[1].reversed=right;if(reverseOrder)state.groups[0].members.reverse();plans.push({state,valid:true,selected:planDiyLook(state,'holiday').map(p=>p.light.id+':'+p.scene.id)});}
for(const mutate of [s=>s.diyLooks[0].bindings.pop(),s=>s.scenes.pop(),s=>s.lights[1].device=s.lights[0].device,s=>s.lights[1].transport='demo',s=>s.scenes[0].instance='lightScene',s=>{s.diyLooks[0].bindings[0].reverseSceneId=s.diyLooks[0].bindings[1].reverseSceneId;},s=>{s.scenes[1].value=s.scenes[0].value;},s=>s.lights[0].device='CHANGED',s=>s.groups[0].members=[]]){const state=diyFixture();mutate(state);let valid=true;try{planDiyLook(state,'holiday');}catch{valid=false;}plans.push({state,valid});}
for(const changeDevice of [false,true]){const state=diyFixture(),light=structuredClone(state.lights[0]);if(changeDevice)light.device='NEW';const imported=importedDiy(light).reverse();imported[0].name='Renamed DIY';merges.push({state,light,imported,expected:mergeImportedScenes(state,light,'diy',imported)});}
const objectState=diyFixture(),light=objectState.lights[0];objectState.scenes[0].value={id:1,paramId:2};const imported=importedDiy(light);imported[0].value={paramId:2,id:1};merges.push({state:objectState,light,imported,expected:mergeImportedScenes(objectState,light,'diy',imported)});
const fixture=path.join(output,'cases.json');await writeFile(fixture,JSON.stringify({plans,merges}));
function run(name,args){const executable=javaHome?path.join(javaHome,'bin',name+(process.platform==='win32'?'.exe':'')):name,result=spawnSync(executable,args,{stdio:'inherit',windowsHide:true});if(result.error)throw result.error;if(result.status!==0)throw Error('Native DIY parity failed.');}
run('javac',['--release','8','-cp',jar,'-d',output,'android/app/src/main/java/com/kodee/lights/DiyLooks.java','android/tests/DiyParity.java']);run('java',['-cp',output+path.delimiter+jar,'DiyParity',fixture]);
