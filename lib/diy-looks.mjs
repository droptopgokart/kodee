import {planDiyLook} from '../public/diy-model.mjs';
export async function playDiyLook(state,lookId,cloud,stop){
  if(!cloud.key)throw Error('Connect your Govee API key before playing this DIY effect. Choose Connect / refresh DIYs on its card.');
  const plan=planDiyLook(state,lookId);await stop();const results=[],deadline=Date.now()+90000;
  for(const {light,scene} of plan){try{if(Date.now()>deadline)throw Error('Timed out before sending this light. Try again.');await cloud.applyScene(light,scene);results.push({lightId:light.id,name:light.name,sceneName:scene.name,sent:true});}catch(e){results.push({lightId:light.id,name:light.name,sent:false,error:e.message});}}
  return {results,message:'Govee accepted the DIY commands. Check the lights. Native effects may start at slightly different times; continuous group timing is not guaranteed.'};
}
