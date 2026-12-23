export function controlPayload(state){return state.selectedLightId?{lightId:state.selectedLightId}:{groupId:state.selectedGroup};}
export function controlView(state,input=controlPayload(state)){
  if(!input.lightId&&!input.groupId)input=controlPayload(state);
  if(input.lightId&&input.groupId)throw Error('Choose one light or one group.');
  if(!input.lightId)return {...state,selectedGroup:input.groupId||state.selectedGroup};
  const light=state.lights.find(l=>l.id===input.lightId);if(!light)throw Error('Selected light no longer exists.');
  let id='@selected-light';while(state.groups.some(g=>g.id===id))id+=':';
  return {...state,selectedGroup:id,groups:[...state.groups,{id,name:light.name,layout:'continuous',members:[light.id]}]};
}
