import {defaultSetup,validateState} from './engine.mjs';
import {deviceKind} from './discovery-model.mjs';
export function isLightingDevice(device){return deviceKind(device)!=='other'&&/^H[A-Z0-9]{4}$/i.test(device.model||device.sku||'');}
export function shouldStartSetup(state){const setup=state.setup||defaultSetup(),hasSaved=state.lights.some(l=>l.transport!=='demo');return !setup.completed&&!setup.dismissed&&(!hasSaved||setup.started&&setup.step>=3&&setup.lightIds.length>0);}
export function addSetupLights(input,devices,selected,idFactory=()=>crypto.randomUUID()){
  const state=validateState(input),chosen=devices.filter(d=>selected.includes(d.ip));
  if(!chosen.length)throw Error('Choose at least one light to add.');
  if(chosen.some(device=>!isLightingDevice(device)))throw Error('This device’s light model isn’t recognized by guided setup yet.');
  const hadReal=state.lights.some(l=>l.transport!=='demo'),ids=[],used=new Set();
  for(const [index,device]of chosen.entries()){
    let light=state.lights.find(l=>device.device&&l.device===device.device)||state.lights.find(l=>l.transport!=='demo'&&l.ip===device.ip);
    if(light){Object.assign(light,{ip:device.ip,model:device.model||light.model,...(device.device?{device:device.device}:{})});}
    else{
      const sample=state.lights.find(l=>l.transport==='demo'&&!used.has(l.id)&&/^demo-(left|right)$/.test(l.id));
      light={...(sample||{}),id:sample?.id||idFactory(),name:sample&&!['Left soffit','Right soffit'].includes(sample.name)?sample.name:`Light ${index+1}`,model:device.model||'Govee light',ip:device.ip,device:device.device||'',segments:sample?.segments||30,reversed:sample?.reversed||false,transport:'lan',streamingConfirmed:false};
      if(sample)state.lights[state.lights.findIndex(l=>l.id===sample.id)]=light;else state.lights.push(light);
    }
    used.add(light.id);ids.push(light.id);
  }
  let group=state.setup.groupId&&state.groups.find(g=>g.id===state.setup.groupId);
  if(!group&&!hadReal)group=state.groups.find(g=>g.id===state.selectedGroup);
  if(!group){group={id:idFactory(),name:'My lights',members:[],layout:'continuous'};state.groups.push(group);}
  group.members=ids;state.selectedGroup=group.id;state.selectedLightId=null;
  state.setup={...state.setup,started:true,dismissed:false,lanEnabled:true,step:3,lightIds:ids,groupId:group.id};
  return validateState(state);
}
export function applyCenterFedSetup(input,swap=false){
  const state=validateState(input),ids=state.setup.lightIds;
  if(ids.length!==2)throw Error('Choose two lights for this layout.');
  if(swap)ids.reverse();
  const left=state.lights.find(l=>l.id===ids[0]),right=state.lights.find(l=>l.id===ids[1]);
  left.name='Left soffit';right.name='Right soffit';left.reversed=true;right.reversed=false;
  const group=state.groups.find(g=>g.id===state.setup.groupId);group.members=[left.id,right.id];group.name='Front soffit';group.layout='continuous';
  return state;
}
