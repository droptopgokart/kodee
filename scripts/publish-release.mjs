import {spawnSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const repository='droptopgokart/kodee';
function run(command,args,capture=false){const r=spawnSync(command,args,{encoding:'utf8',stdio:capture?'pipe':'inherit',windowsHide:true});if(r.error)throw r.error;if(r.status!==0)throw Error(`${command} failed${capture?': '+r.stderr:''}`);return r.stdout?.trim();}
const {version}=JSON.parse(await readFile('package.json','utf8')),tag='v'+version;
if(run('git',['status','--porcelain'],true))throw Error('Commit the reviewed source changes before publishing.');
if(run('git',['describe','--tags','--exact-match','HEAD'],true)!==tag)throw Error(`Tag the release commit ${tag} and push it first.`);
run('node',['scripts/test-apk-packaging.mjs']);
run('node',['scripts/verify-release.mjs']);
const apk=await readFile('artifacts/Kodee-Android.apk');await writeFile('artifacts/SHA256SUMS',createHash('sha256').update(apk).digest('hex')+'  Kodee-Android.apk\n');
run('gh',['release','create',tag,'artifacts/Kodee-Android.apk','artifacts/SHA256SUMS','--repo',repository,'--verify-tag','--title','Kodee '+version,'--notes-file','RELEASE_NOTES.md','--latest']);
console.log(`Published https://github.com/${repository}/releases/tag/${tag}`);
