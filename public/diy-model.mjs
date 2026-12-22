const check=(ok,message)=>{if(!ok)throw Error(message);};
const label=value=>typeof value==='string'&&value.trim().length>0&&value.length<=100;
const types=['devices.capabilities.dynamic_scene','devices.capabilities.diy_color_setting'];
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';return JSON.stringify(value);}
const identity=scene=>canonical([scene.sourceDevice||'',scene.sourceModel||'',scene.type,scene.instance,scene.value]);
export function validateDiyLooks(state){
  state.diyLooks??=[];check(Array.isArray(state.diyLooks)&&state.diyLooks.length<=100,'Use up to 100 paired DIY effects.');const ids=new Set();
  for(const look of state.diyLooks){
    check(label(look.id)&&!ids.has(look.id)&&label(look.name)&&label(look.groupId),'Invalid paired DIY effect.');ids.add(look.id);
    check(Array.isArray(look.bindings)&&look.bindings.length<=50,'Invalid DIY light assignments.');const members=new Set();
    for(const binding of look.bindings){check(label(binding.lightId)&&!members.has(binding.lightId)&&label(binding.forwardSceneId)&&label(binding.reverseSceneId),'Choose two DIY versions for each light.');members.add(binding.lightId);check(binding.forwardSceneId!==binding.reverseSceneId,'Choose different forward and reversed DIY versions.');}
  }
}
export function eligibleDiy(scene,light){return scene?.lightId===light?.id&&scene.instance==='diyScene'&&types.includes(scene.type)&&!!light.device&&scene.sourceDevice===light.device&&scene.sourceModel===light.model;}
export function mergeImportedScenes(state,light,kind,imported){
  const instance=kind==='diy'?'diyScene':'lightScene',previous=state.scenes.filter(s=>s.lightId===light.id&&s.instance===instance),used=new Set();
  const scenes=imported.filter(s=>s.instance===instance&&types.includes(s.type)).map(scene=>{
    const next={...scene,lightId:light.id,sourceDevice:light.device,sourceModel:light.model};const old=previous.find(s=>!used.has(s.id)&&identity(s)===identity(next));if(old){next.id=old.id;used.add(old.id);}return next;
  });
  return [...state.scenes.filter(s=>s.lightId!==light.id||s.instance!==instance),...scenes];
}
export function planDiyLook(state,lookId){
  const look=state.diyLooks?.find(item=>item.id===lookId);check(look,'Paired DIY effect not found.');const group=state.groups.find(g=>g.id===look.groupId);check(group?.members.length,'This DIY effect needs a group with real lights.');const devices=new Set();
  return group.members.map(id=>{
    const light=state.lights.find(l=>l.id===id),binding=look.bindings.find(b=>b.lightId===id);check(light&&light.transport!=='demo'&&light.device,`Connect ${light?.name||'this light'} to Govee before playing this DIY effect.`);
    check(binding,`Choose both DIY versions for ${light.name}.`);const forward=state.scenes.find(s=>s.id===binding.forwardSceneId),reverse=state.scenes.find(s=>s.id===binding.reverseSceneId);
    check(eligibleDiy(forward,light)&&eligibleDiy(reverse,light),`Import and choose both DIY versions for ${light.name}. A saved version may no longer be available or may belong to a different light.`);
    check(forward.id!==reverse.id&&identity(forward)!==identity(reverse),`Choose different forward and reversed DIY versions for ${light.name}.`);
    const device=light.device.toUpperCase();check(!devices.has(device),'The same Govee device appears twice in this group. Check its light assignments.');devices.add(device);
    return {light,scene:light.reversed?reverse:forward};
  });
}
