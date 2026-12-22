import {validateState} from './engine.mjs';
export const isAndroid=typeof window!=='undefined'&&typeof window.KodeeNative?.request==='function';
const pending=new Map();let nextRequest=0;
if(isAndroid){
  document.body.classList.add('android');
  window.KodeeAndroidReply=(id,json,error)=>{const entry=pending.get(id);if(!entry)return;pending.delete(id);clearTimeout(entry.timeout);if(error)entry.reject(Error(error));else{try{entry.resolve(JSON.parse(json));}catch{entry.reject(Error('Android returned an invalid response.'));}}};
}
export async function callApi(route,input){
  if(isAndroid){
    if(route==='state'&&input!==undefined)input=validateState(input);
    if(route==='restore'){input=structuredClone(input);if(input.config)input.config=validateState(input.config);else input=validateState(input);}
    return new Promise((resolve,reject)=>{const id=++nextRequest,timeout=setTimeout(()=>{pending.delete(id);reject(Error('The Android action timed out. Try again.'));},route==='export'||route==='updates/download'?300000:route==='diy/play'?180000:45000);pending.set(id,{resolve,reject,timeout});try{window.KodeeNative.request(id,route,JSON.stringify(input??null));}catch(e){pending.delete(id);clearTimeout(timeout);reject(e);}});
  }
  const res=await fetch('/api/'+route,input===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  const value=await res.json();if(!res.ok)throw Error(value.error||'Request failed.');return value;
}
export async function exportSetup(backup){
  const name='kodee-setup.json',data=JSON.stringify(backup,null,2);
  if(isAndroid)return callApi('export',{name,data});
  const blob=new Blob([data],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function adaptAndroidUI(){
  if(!isAndroid)return;
  document.querySelector('#connectionIntro').textContent='Enable LAN Control in each light’s Govee Home settings. Connect this phone to the same Wi-Fi as the lights, then scan. Android may ask for local-network permission.';
  document.querySelector('#cloudKeyNote').textContent='Kept in app memory for this session only. It is excluded from setup exports and saved settings.';
  document.querySelector('#connectionBadge').textContent='Android · preview';
  document.querySelector('#saveStatus').textContent='Settings saved on this phone';
  document.querySelector('#connectionSubtitle').textContent='Direct Wi-Fi control from this phone. No computer or hub needed.';
}
