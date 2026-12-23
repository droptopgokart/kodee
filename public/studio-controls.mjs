import {controlPayload,controlView} from './control-model.mjs';
import {refreshSavedConnections} from './discovery-model.mjs';
export function setupStudioControls({getState,setState,markChanged,flushSave,api,renderAll}){
  const $=s=>document.querySelector(s),message=text=>{$('#studioCommandStatus').textContent=text;};let pending=0,refreshing=false;
  const lights=()=>{const view=controlView(getState());return view.groups.find(g=>g.id===view.selectedGroup).members.map(id=>getState().lights.find(l=>l.id===id));};
  const local=()=>lights().length>0&&lights().every(l=>['lan','dreamview'].includes(l.transport));
  async function send(route,data={}){
    const target={...controlPayload(getState()),...data};pending++;sync();message('Sending to the selected light or group…');
    try{await flushSave();const result=await api(route,target),failed=result.results?.filter(r=>!r.sent)||[];message(failed.length?failed.map(r=>`${r.name}: ${r.error}`).join(' '):route==='play'?'Streaming commands sent. Check the physical lights.':'Command sent to your selected light or group. Check the lights.');}
    catch(e){message(e.message);}finally{pending--;sync();}
  }
  async function applyPattern(){
    const state=getState(),chosen=lights();
    if(chosen.length&&chosen.every(l=>l.transport==='demo')){message('Preview only: these are sample lights. Add your lights in Connections.');return;}
    if(state.effect.pattern==='solid'&&local())return send('solid',{color:state.effect.colors[0]});
    if(chosen.length&&chosen.every(l=>l.transport==='dreamview'&&l.streamingConfirmed))return send('play');
    message('Preview only: moving-pattern control is not verified for this selection. Use the power, color and brightness controls above for connected LAN lights.');
  }
  function sync(){
    const chosen=lights(),connected=local();for(const id of ['studioOn','studioOff','studioColor','brightness'])$('#'+id).disabled=!!pending||refreshing||!connected;
    $('#apply').disabled=!!pending||refreshing;
    $('#apply').textContent=getState().effect.pattern==='solid'&&connected?'Apply color to selection':chosen.length&&chosen.every(l=>l.transport==='dreamview'&&l.streamingConfirmed)?'Play on selection':'Preview only';
    $('#studioCapability').textContent=connected?(chosen.some(l=>l.transport==='lan')?'Power, solid color and brightness control are connected. Moving patterns below are previews; they are not being sent to these lights.':'Experimental moving-pattern output is enabled for this selection. Verify the physical result.'):'This selection has no verified local control connection. Add or connect lights in Connections; previews still work.';
  }
  function render(){
    const state=getState();$('#groupSelect').innerHTML='<optgroup label="Individual lights">'+state.lights.map(l=>`<option value="light:${escape(l.id)}">${escape(l.name)}${l.model?' · '+escape(l.model):''}</option>`).join('')+'</optgroup><optgroup label="Groups">'+state.groups.map(g=>`<option value="group:${escape(g.id)}">${escape(g.name)} · group</option>`).join('')+'</optgroup>';
    $('#groupSelect').value=state.selectedLightId?'light:'+state.selectedLightId:'group:'+state.selectedGroup;$('#layoutSelect').disabled=!!state.selectedLightId;$('#studioColor').value=state.effect.colors[0];sync();
  }
  function escape(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  $('#groupSelect').onchange=event=>{const value=event.target.value;if(value.startsWith('light:'))getState().selectedLightId=value.slice(6);else{getState().selectedLightId=null;getState().selectedGroup=value.slice(6);}message('Selection saved. Choose a control to send to it.');markChanged();};
  $('#studioOn').onclick=()=>send('power',{on:true});$('#studioOff').onclick=()=>send('power',{on:false});
  $('#studioColor').onchange=event=>{const color=event.target.value;getState().effect.colors[0]=color;getState().effect.pattern='solid';markChanged();send('solid',{color});};
  $('#brightness').onchange=event=>send('brightness',{value:+event.target.value});
  async function refreshSaved(){
    if(!getState().lights.some(l=>l.transport!=='demo'&&l.device))return;refreshing=true;sync();message('Reconnecting saved lights…');
    try{const result=await api('connections/refresh',{});if(result.skipped){message('Saved lights are ready. Use Connections if local-network permission needs enabling.');return;}const update=refreshSavedConnections(getState(),result.devices||[]);if(update.count){setState(update.state);markChanged();await flushSave();}message('Saved lights loaded. Select a light or group above; there is no need to add them again.');}catch(e){message('Saved lights are still here. Connection refresh: '+e.message);}finally{refreshing=false;sync();}
  }
  $('#apply').onclick=applyPattern;return {render,sync,applyPattern,refreshSaved};
}
