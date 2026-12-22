import {initialState,PATTERNS,renderGroup} from '../public/engine.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
const tools=JSON.parse(await readFile('.android-tools/toolchain.json','utf8')),out=path.resolve('android/build/parity');await mkdir(out,{recursive:true});
const rows=[];for(const pattern of PATTERNS)for(const layout of ['continuous','outward','inward','mirror'])for(const direction of [1,-1])for(const time of [0,.5,2.375,99.123]){
  const state=initialState();state.lights[0].segments=13;state.lights[1].segments=19;state.effect.pattern=pattern.id;state.effect.direction=direction;state.groups[0].layout=layout;
  const pixels=renderGroup(state,'front',time).flatMap(f=>f.pixels);pixels.forEach((rgb,i)=>rows.push([pattern.id,layout,direction,time,i,rgb.join(',')].join('\t')));
}
const golden=path.join(out,'golden.tsv');await writeFile(golden,rows.join('\n'));
async function run(file,args){await new Promise((resolve,reject)=>{const cp=spawn(file,args,{stdio:'inherit',windowsHide:true});cp.on('error',reject);cp.on('exit',code=>code===0?resolve():reject(Error('Native parity check failed.')));});}
await run(path.join(tools.javaHome,'bin','javac.exe'),['--release','8','-d',out,'android/app/src/main/java/com/kodee/lights/PatternEngine.java','android/tests/PatternParity.java']);
await run(path.join(tools.javaHome,'bin','java.exe'),['-cp',out,'PatternParity',golden]);
