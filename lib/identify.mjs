import {setTimeout as delay} from 'node:timers/promises';
export async function identifyLight(lan,ip,wait=delay){
  const status=await lan.status(ip);
  if(![0,1,true,false].includes(status.onOff))throw Error('Could not read this light’s power setting. Try again.');
  const original=status.onOff?1:0;
  try{for(let i=0;i<2;i++){await lan.send(ip,'turn',{value:1-original});await wait(450);await lan.send(ip,'turn',{value:original});if(i===0)await wait(300);}}
  finally{await lan.send(ip,'turn',{value:original});}
}
