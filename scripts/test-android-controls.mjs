import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {initialState} from '../public/engine.mjs';
import {controlView} from '../public/control-model.mjs';
const tools=JSON.parse(await readFile('.android-tools/toolchain.json','utf8')),out=path.resolve('android/build/control-tests');await mkdir(out,{recursive:true});const cases=[];
for(const selected of [null,'demo-left','demo-right'])for(const input of [{},{lightId:'demo-left'},{lightId:'demo-right'},{groupId:'front'},{lightId:'missing'},{lightId:'demo-left',groupId:'front'}]){const state=initialState();state.selectedLightId=selected;let valid=true,members;try{const view=controlView(state,input);members=view.groups.find(g=>g.id===view.selectedGroup).members;}catch{valid=false;}cases.push({state,input,valid,members});}
const fixture=path.join(out,'cases.json');await writeFile(fixture,JSON.stringify(cases));const cp=[out,path.resolve('android/build/classes'),path.resolve('.android-tools/json-20250517.jar'),tools.androidJar].join(path.delimiter);
for(const [name,args] of [['javac',['--release','8','-cp',cp,'-d',out,'android/tests/ControlTargetsTest.java']],['java',['-cp',cp,'com.kodee.lights.ControlTargetsTest',fixture]]]){const result=spawnSync(path.join(tools.javaHome,'bin',name+'.exe'),args,{stdio:'inherit',windowsHide:true});if(result.error)throw result.error;if(result.status!==0)throw Error('Native control target check failed.');}
