import {validateState} from './engine.mjs';
export const deviceIdentity=value=>String(value||'').toUpperCase().replace(/[:-]/g,'');
export function deviceKind(device){
  if(device.type)return device.type==='devices.types.light'?'light':'other';
  const model=String(device.model||device.sku||'').toUpperCase();
  if(['H5080','H7130','H5075'].includes(model))return 'other';
  if(/^H(?:6.|70|30|80|16|1A|1B)/.test(model))return 'light';
  if(device.capabilities?.some(c=>/color_setting|segment_color_setting/.test(c.type||'')))return 'light';
  return 'unknown';
}
export function discoveryInventory(sources){
  const found=new Map();
  for(const source of ['lan','cloud','ble'])for(const raw of sources[source]||[]){
    const device=raw.device||'',model=raw.model||raw.sku||'',key=device?'device:'+deviceIdentity(device):source==='lan'?'lan:'+raw.ip:'ble:'+deviceIdentity(raw.address);
    if(source==='cloud'&&!device)continue;
    if(!device&&source==='lan'&&!raw.ip||!device&&source==='ble'&&!raw.address)continue;
    const previous=found.get(key)||{key,sources:[],ip:'',device,model,name:'',capabilities:[]};
    previous.sources.push(source);if(source==='lan')previous.ip=raw.ip;if(model)previous.model=model;if(raw.type)previous.type=raw.type;
    if(raw.deviceName||raw.name)previous.name=String(raw.deviceName||raw.name).slice(0,100);
    if(source==='ble')previous.bluetoothAddress=raw.address;if(Array.isArray(raw.capabilities))previous.capabilities=raw.capabilities;
    previous.kind=deviceKind(previous);found.set(key,previous);
  }
  return [...found.values()];
}
export function savedDevice(state,row){return state.lights.find(l=>l.transport!=='demo'&&(row.device&&deviceIdentity(l.device)===deviceIdentity(row.device)||row.ip&&l.ip===row.ip||row.bluetoothAddress&&l.bluetoothAddress===row.bluetoothAddress));}
export function refreshSavedConnections(input,devices){
  const state=validateState(input);let count=0;
  for(const row of devices){const light=savedDevice(state,row);if(!light||!row.ip||!row.device||!light.device||deviceIdentity(light.device)!==deviceIdentity(row.device))continue;if(light.ip!==row.ip||light.transport==='catalog'){light.ip=row.ip;if(light.transport==='catalog')light.transport='lan';count++;}}
  return {state:validateState(state),count};
}
export function addDiscoveredLight(input,row,idFactory=()=>crypto.randomUUID()){
  if(row.kind==='other')throw Error('This Govee device is listed as an appliance or sensor, not a light.');
  const state=validateState(input);let light=state.lights.find(l=>row.device&&deviceIdentity(l.device)===deviceIdentity(row.device))||state.lights.find(l=>row.ip&&l.transport!=='demo'&&l.ip===row.ip);
  if(!light){
    const sample=state.lights.find(l=>l.transport==='demo'&&/^demo-(left|right)$/.test(l.id));light={id:sample?.id||idFactory(),name:row.name||row.model||'Govee light',model:row.model||'Unknown Govee model',ip:'',segments:sample?.segments||30,reversed:sample?.reversed||false,transport:'catalog',streamingConfirmed:false};
    if(sample)state.lights[state.lights.findIndex(l=>l.id===sample.id)]=light;else state.lights.push(light);
  }
  if(row.device)light.device=row.device;if(row.model)light.model=row.model;if(row.ip){light.ip=row.ip;if(light.transport!=='dreamview')light.transport='lan';}
  if(row.bluetoothAddress)light.bluetoothAddress=row.bluetoothAddress;
  light.discoverySources=[...new Set([...(light.discoverySources||[]),...row.sources])];
  const group=state.groups.find(g=>g.id===state.selectedGroup);group.members=group.members.filter(id=>state.lights.find(l=>l.id===id)?.transport!=='demo');if(!group.members.includes(light.id))group.members.push(light.id);
  return validateState(state);
}
