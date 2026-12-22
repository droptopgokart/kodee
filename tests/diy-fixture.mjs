import {randomUUID} from 'node:crypto';
import {initialState} from '../public/engine.mjs';
import {mergeImportedScenes} from '../public/diy-model.mjs';
export function importedDiy(light){return ['clockwise','counterclockwise'].map((direction,index)=>({id:randomUUID(),lightId:light.id,name:`Holiday ${direction}`,type:'devices.capabilities.diy_color_setting',instance:'diyScene',value:100+index}));}
export function diyFixture(){
  const state=initialState();state.setup.completed=true;state.lights.forEach((light,index)=>{Object.assign(light,{transport:'lan',ip:`10.0.0.${20+index}`,device:`AA:0${index+1}`,model:'H6176'});state.scenes=mergeImportedScenes(state,light,'diy',importedDiy(light));});
  state.diyLooks=[{id:'holiday',name:'Holiday flow',groupId:'front',bindings:state.lights.map(light=>{const scenes=state.scenes.filter(s=>s.lightId===light.id);return {lightId:light.id,forwardSceneId:scenes[0].id,reverseSceneId:scenes[1].id};})}];return state;
}
