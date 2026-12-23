import {readFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
let javaHome=process.env.JAVA_HOME;
try{javaHome=JSON.parse(await readFile('.android-tools/toolchain.json','utf8')).javaHome;}catch{}
const output=path.resolve('android/build/update-tests');await mkdir(output,{recursive:true});
function run(name,args){const executable=javaHome?path.join(javaHome,'bin',name+(process.platform==='win32'?'.exe':'')):name,result=spawnSync(executable,args,{stdio:'inherit',windowsHide:true});if(result.error)throw result.error;if(result.status!==0)throw Error('Update policy test failed.');}
run('javac',['--release','8','-d',output,'android/app/src/main/java/com/kodee/lights/UpdatePolicy.java','android/tests/UpdatePolicyTest.java']);run('java',['-cp',output,'UpdatePolicyTest']);
run('javac',['--release','8','-d',output,'android/app/src/main/java/com/kodee/lights/BluetoothNames.java','android/tests/BluetoothNamesTest.java']);run('java',['-cp',output,'BluetoothNamesTest']);
