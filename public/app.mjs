import {PATTERNS,PALETTES,renderGroup,sample,validateState} from './engine.mjs';
import {setupSpaces} from './spaces.mjs';
import {callApi,exportSetup,isAndroid,adaptAndroidUI} from './runtime.mjs';
import {setupOnboarding} from './setup.mjs';
import {setupUpdates} from './updates.mjs';
import {setupDiyEffects} from './diy.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h=escapeHTML;
let state,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,previewTime=0,lastTime=performance.now(),toastTimer,saveTimer,saveChain=Promise.resolve(),revision=0,savedRevision=0,runStatus={running:false},dialogSave;
export const api=callApi;
export function toast(message,error=false){const el=$('#toast');el.textContent=message;el.classList.toggle('error',error);el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},error?9000:5000);}
function act(fn){return async e=>{const button=e?.currentTarget;if(button?.tagName==='BUTTON')button.disabled=true;try{await fn(e);}catch(error){toast(error.message,true);}finally{if(button?.isConnected)button.disabled=false;}};}
export function openDialog(content,save){$('#dialogContent').innerHTML=content;dialogSave=save;$('#editDialog').showModal();}
$('#cancelDialog').onclick=()=>$('#editDialog').close();
$('#editForm').onsubmit=act(async e=>{e.preventDefault();await dialogSave(new FormData(e.target));$('#editDialog').close();});
export function markChanged({render=true}={}){revision++;$('#saveStatus').textContent='Saving changes…';$('#saveStatus').classList.add('save-indicator');if(runStatus.running){runStatus.running=false;toast('Settings changed. Playback stopped; play again to use your changes.');}clearTimeout(saveTimer);saveTimer=setTimeout(()=>flushSave().catch(e=>toast(e.message,true)),350);if(render)renderAll();}
export async function flushSave(){
  clearTimeout(saveTimer);const target=revision;
  if(target<=savedRevision)return saveChain;
  const snapshot=structuredClone(state);
  const next=saveChain.catch(()=>{}).then(async()=>{await api('state',snapshot);savedRevision=Math.max(savedRevision,target);if(savedRevision===revision){$('#saveStatus').textContent='All changes saved on this device';$('#saveStatus').classList.remove('save-indicator');}});
  saveChain=next;return next;
}
window.addEventListener('beforeunload',e=>{if(savedRevision<revision){e.preventDefault();e.returnValue='';}});
if(isAndroid){window.KodeeFlush=()=>flushSave().catch(e=>toast(e.message,true));window.KodeeBack=()=>{const dialog=document.querySelector('dialog[open]');if(dialog){dialog.close();return true;}if(!$('#studio').hidden)return false;showTab('studio');return true;};}
function showTab(id){$$('.page').forEach(el=>el.hidden=el.id!==id);$$('.nav').forEach(el=>el.classList.toggle('active',el.dataset.tab===id));$('#pageCrumb').textContent=$(`.nav[data-tab="${id}"]`)?.textContent.trim().replace(/^[^a-z]+/i,'')||'My spaces';if(id==='spaces')spaces.render();window.scrollTo({top:0,behavior:'instant'});}
$$('.nav').forEach(el=>el.onclick=()=>showTab(el.dataset.tab));$('#manageLights').onclick=()=>showTab('lights');
const selectedGroup=()=>state.groups.find(g=>g.id===state.selectedGroup);
const hasBasicLights=()=>selectedGroup()?.members.some(id=>state.lights.find(l=>l.id===id)?.transport==='lan');
function renderStudio(){
  const group=selectedGroup(),lights=group.members.map(id=>state.lights.find(l=>l.id===id));
  $('#groupSelect').innerHTML=state.groups.map(g=>`<option value="${h(g.id)}">${h(g.name)}</option>`).join('');$('#groupSelect').value=group.id;$('#layoutSelect').value=group.layout;$('#previewTitle').textContent=group.name;
  $('#segmentCount').textContent=lights.reduce((n,l)=>n+l.segments,0);
  $('#stripLegend').innerHTML=lights.map(l=>`<div class="legend-item"><span class="legend-mark"></span>${h(l.name)} ${l.reversed?'<span class="reversed-tag">↶ Reversed</span>':'<span class="reversed-tag">Forward</span>'}</div>`).join('')||'<span class="fineprint">Add lights to this group in Lights & groups</span>';
  $('#layoutCaption').textContent={continuous:'Continuous flow across the whole group',outward:'Flow spreads from the center',inward:'Flow converges toward the center',mirror:'Same effect repeated on each strip'}[group.layout];
  $('#outputNote').textContent=lights.every(l=>l.transport==='demo')?'These are sample lights. Guided setup in Connections will help you add your own.':lights.some(l=>l.transport==='lan')?'Your lights are connected for power and color. Custom moving patterns still need support for this model.':'Moving effects are being tested for this model. Check that the lights match the preview.';
  $('#colors').innerHTML=state.effect.colors.map((c,i)=>`<div class="color-swatch"><input type="color" value="${c}" data-color="${i}" aria-label="Palette color ${i+1}">${state.effect.colors.length>1?`<button class="remove-color" data-remove-color="${i}" aria-label="Remove color ${i+1}">×</button>`:''}</div>`).join('');
  $$('[data-color]').forEach(el=>el.oninput=()=>{state.effect.colors[+el.dataset.color]=el.value;$('#paletteSelect').value='';markChanged({render:false});});
  $$('[data-remove-color]').forEach(el=>el.onclick=()=>{state.effect.colors.splice(+el.dataset.removeColor,1);markChanged();});
  for(const key of ['brightness','speed','width']){$('#'+key).value=state.effect[key];$('#'+key+'Value').textContent=state.effect[key]+'%';}
  $('#forward').classList.toggle('selected',state.effect.direction===1);$('#backward').classList.toggle('selected',state.effect.direction===-1);
  $('#paletteSelect').innerHTML='<option value="">Custom palette</option>'+Object.keys(PALETTES).map(name=>`<option>${h(name)}</option>`).join('');
  $('#paletteSelect').value=Object.keys(PALETTES).find(k=>JSON.stringify(PALETTES[k])===JSON.stringify(state.effect.colors))||'';
  renderPatterns();updateStatus();
}
function renderPatterns(){
  const ambient=['twinkle','fire','aurora','pulse','solid','alternating'],category=$('#category').value;
  $('#patterns').innerHTML=PATTERNS.filter(p=>category==='all'||(category==='ambient')===ambient.includes(p.id)).map(p=>{
    const swatches=Array.from({length:15},(_,i)=>{const color=sample({...state.effect,pattern:p.id,brightness:95},i/15,.6);return `<i style="background:rgb(${color});color:rgb(${color})"></i>`;}).join('');
    return `<button class="pattern ${state.effect.pattern===p.id?'selected':''}" data-pattern="${p.id}" aria-pressed="${state.effect.pattern===p.id}" title="${h(p.description)}"><div class="pattern-art">${swatches}</div><div class="pattern-name">${h(p.name)}${state.effect.pattern===p.id?'<span class="checkmark">✓</span>':''}</div></button>`;
  }).join('');$$('[data-pattern]').forEach(el=>el.onclick=()=>{state.effect.pattern=el.dataset.pattern;previewTime=0;markChanged();});
}
$('#category').onchange=renderPatterns;
$('#groupSelect').onchange=e=>{state.selectedGroup=e.target.value;markChanged();};$('#layoutSelect').onchange=e=>{selectedGroup().layout=e.target.value;markChanged();};
for(const key of ['brightness','speed','width'])$('#'+key).oninput=e=>{state.effect[key]=+e.target.value;$('#'+key+'Value').textContent=e.target.value+'%';markChanged({render:false});};
$('#forward').onclick=()=>{state.effect.direction=1;markChanged();};$('#backward').onclick=()=>{state.effect.direction=-1;markChanged();};
$('#addColor').onclick=()=>{if(state.effect.colors.length>=8)return toast('Use up to 8 colors.');state.effect.colors.push('#ffffff');markChanged();};
$('#paletteSelect').onchange=e=>{if(!e.target.value)return;state.effect.colors=[...PALETTES[e.target.value]];markChanged();};
$('#pausePreview').onclick=()=>{paused=!paused;$('#pausePreview').textContent=paused?'Resume preview':'Pause preview';};
$('#apply').onclick=act(async()=>{await flushSave();if(hasBasicLights()){if(state.effect.pattern==='solid'){const response=await api('solid',{groupId:state.selectedGroup,color:state.effect.colors[0]});if(response.results?.some(r=>!r.sent))throw Error('A light didn’t respond. Check that all your lights are powered on and on your home Wi-Fi.');toast('Color sent. Check your lights.');}else{paused=false;previewTime=0;$('#pausePreview').textContent='Pause preview';toast('Showing a preview. This model is connected for power and color; moving effects are not confirmed yet.');}updateStatus();return;}runStatus=await api('play',{groupId:state.selectedGroup});toast(runStatus.mode==='Preview only'?'Preview playing. No physical lights connected.':'Streaming commands are being sent. Check the physical lights.');updateStatus();});
$('#stop').onclick=act(async()=>{runStatus=await api('stop',{});toast('Playback stopped. Lights keep their last color.');updateStatus();});
$('#savePreset').onclick=()=>openDialog('<h2>Save your pattern</h2><label class="field">Pattern name<input name="name" required maxlength="100" placeholder="Evening at home" autofocus></label>',async fd=>{state.presets.push({id:crypto.randomUUID(),name:String(fd.get('name')).trim(),effect:structuredClone(state.effect)});markChanged();await flushSave();toast('Pattern added to your library.');});
function editLight(light){
  const l=light||{id:crypto.randomUUID(),name:'',model:'',ip:'',segments:30,reversed:false,transport:'demo'};
  openDialog(`<h2>${light?'Edit light':'Add a light'}</h2><label class="field">Name<input name="name" value="${h(l.name)}" required maxlength="100" autofocus></label><label class="field">Model number<input name="model" value="${h(l.model)}" placeholder="H70xx" maxlength="100"></label><label class="field">Connection<select name="transport"><option value="demo">Preview only</option><option value="lan">Govee basic LAN</option><option value="dreamview">Experimental DreamView V1</option></select></label><label class="field">Local IP address<input name="ip" value="${h(l.ip)}" placeholder="192.168.1.100"></label><label class="field">Addressable segments<input name="segments" type="number" min="1" max="200" value="${l.segments}" required></label><label class="checkbox-field"><input name="reversed" type="checkbox" ${l.reversed?'checked':''}>Reverse this light for every Studio pattern</label><label class="checkbox-field"><input name="confirmed" type="checkbox" ${l.streamingConfirmed?'checked':''}>I have checked that this model supports DreamView / Razer LAN streaming. I will verify its segment mapping.</label><p class="fineprint">Do not enable streaming just because LAN Control is available. Outdoor models have not been verified with this app.</p>`,async fd=>{
    const next={...l,name:String(fd.get('name')).trim(),model:String(fd.get('model')).trim(),ip:String(fd.get('ip')).trim(),segments:Number(fd.get('segments')),transport:String(fd.get('transport')),reversed:fd.has('reversed'),streamingConfirmed:fd.has('confirmed')};
    const candidate=structuredClone(state),index=candidate.lights.findIndex(x=>x.id===l.id);
    if(index>=0)candidate.lights[index]=next;else{candidate.lights.push(next);candidate.groups.find(g=>g.id===candidate.selectedGroup).members.push(next.id);}
    validateState(candidate);state=candidate;markChanged();await flushSave();
  });$('#editDialog select[name=transport]').value=l.transport;
}
$('#addLight').onclick=()=>editLight();
function renderLights(){
  $('#lightCards').innerHTML=state.lights.map(l=>`<article class="panel light-card"><div class="card-head"><h2>${h(l.name)}</h2><span class="small-chip">${l.transport==='demo'?'PREVIEW':l.transport==='lan'?'BASIC LAN':'EXPERIMENTAL'}</span></div><p>${h(l.model||'Model not set')} · ${l.segments} segments${l.ip?' · '+h(l.ip):''}</p><div class="light-direction">${l.reversed?'↶ Reversed · end to controller':'Forward · controller to end'}</div><p>Direction is saved with this light, across every group.</p><div class="button-row"><button class="button" data-reverse="${h(l.id)}">${l.reversed?'Use forward':'Reverse light'}</button><button class="button" data-edit-light="${h(l.id)}">Edit</button>${l.transport!=='demo'?`<button class="button" data-test="${h(l.id)}">Check connection</button>`:''}<button class="text-button" data-delete-light="${h(l.id)}">Remove</button></div></article>`).join('');
  $$('[data-reverse]').forEach(el=>el.onclick=()=>{const l=state.lights.find(x=>x.id===el.dataset.reverse);l.reversed=!l.reversed;markChanged();});
  $$('[data-edit-light]').forEach(el=>el.onclick=()=>editLight(state.lights.find(x=>x.id===el.dataset.editLight)));
  $$('[data-test]').forEach(el=>el.onclick=act(async()=>{const reply=await api('light/status',{lightId:el.dataset.test});toast(`${reply.message} Power: ${reply.state.onOff?'on':'off'}.`);}));
  $$('[data-delete-light]').forEach(el=>el.onclick=()=>openDialog(`<h2>Remove ${h(state.lights.find(l=>l.id===el.dataset.deleteLight).name)}?</h2><p>Its direction and placements will be removed from this app. The physical light will not be reset.</p>`,async()=>{const id=el.dataset.deleteLight;state.lights=state.lights.filter(l=>l.id!==id);state.groups.forEach(g=>g.members=g.members.filter(x=>x!==id));state.photos.forEach(p=>p.placements=p.placements.filter(x=>x.lightId!==id));state.scenes=state.scenes.filter(s=>s.lightId!==id);markChanged();await flushSave();}));
  $('#groupCards').innerHTML=state.groups.map(g=>`<article class="panel group-card"><div class="card-head"><h2>${h(g.name)}</h2><button class="text-button" data-rename-group="${h(g.id)}">Rename</button></div><p>Physical order, from left to right</p>${g.members.map((id,i)=>{const l=state.lights.find(l=>l.id===id);return `<div class="member-row"><span class="name">${h(l.name)} ${l.reversed?'↶':''}</span><button class="icon-button" data-move="${h(g.id)}" data-index="${i}" data-step="-1" aria-label="Move ${h(l.name)} earlier" ${i===0?'disabled':''}>↑</button><button class="icon-button" data-move="${h(g.id)}" data-index="${i}" data-step="1" aria-label="Move ${h(l.name)} later" ${i===g.members.length-1?'disabled':''}>↓</button><button class="icon-button" data-remove-member="${h(g.id)}" data-member="${h(id)}" aria-label="Remove ${h(l.name)} from group">×</button></div>`;}).join('')}<select class="member-add" data-add-member="${h(g.id)}" aria-label="Add a light to ${h(g.name)}"><option value="">+ Add an existing light</option>${state.lights.filter(l=>!g.members.includes(l.id)).map(l=>`<option value="${h(l.id)}">${h(l.name)}</option>`).join('')}</select>${state.groups.length>1?`<button class="text-button" data-delete-group="${h(g.id)}" style="margin-top:18px">Remove group</button>`:''}</article>`).join('');
  $$('[data-move]').forEach(el=>el.onclick=()=>{const g=state.groups.find(g=>g.id===el.dataset.move),i=+el.dataset.index,j=i+(+el.dataset.step);[g.members[i],g.members[j]]=[g.members[j],g.members[i]];markChanged();});
  $$('[data-remove-member]').forEach(el=>el.onclick=()=>{const g=state.groups.find(g=>g.id===el.dataset.removeMember);g.members=g.members.filter(id=>id!==el.dataset.member);markChanged();});
  $$('[data-add-member]').forEach(el=>el.onchange=()=>{if(!el.value)return;state.groups.find(g=>g.id===el.dataset.addMember).members.push(el.value);markChanged();});
  $$('[data-rename-group]').forEach(el=>el.onclick=()=>{const g=state.groups.find(g=>g.id===el.dataset.renameGroup);nameDialog('Rename group',g.name,async name=>{g.name=name;markChanged();await flushSave();});});
  $$('[data-delete-group]').forEach(el=>el.onclick=()=>{state.groups=state.groups.filter(g=>g.id!==el.dataset.deleteGroup);if(state.selectedGroup===el.dataset.deleteGroup)state.selectedGroup=state.groups[0].id;markChanged();});
}
function nameDialog(title,value,save){openDialog(`<h2>${h(title)}</h2><label class="field">Name<input name="name" value="${h(value)}" required maxlength="100" autofocus></label>`,async fd=>{const value=String(fd.get('name')).trim();if(!value)throw Error('Enter a name.');await save(value);});}
$('#addGroup').onclick=()=>nameDialog('Create a group','',async name=>{state.groups.push({id:crypto.randomUUID(),name,members:[],layout:'continuous'});markChanged();await flushSave();});
function renderLibrary(){
  $('#presets').innerHTML=state.presets.length?state.presets.map(p=>`<article class="panel library-card"><h2>${h(p.name)}</h2><p>${h(PATTERNS.find(x=>x.id===p.effect.pattern).name)} · ${p.effect.colors.length} colors</p><div class="button-row"><button class="button" data-load-preset="${h(p.id)}">Load in studio</button><button class="text-button" data-delete-preset="${h(p.id)}">Remove</button></div></article>`).join(''):'<div class="empty-state">Make a pattern you love, then choose “Save to my library.”</div>';
  $$('[data-load-preset]').forEach(el=>el.onclick=()=>{state.effect=structuredClone(state.presets.find(p=>p.id===el.dataset.loadPreset).effect);markChanged();showTab('studio');});
  $$('[data-delete-preset]').forEach(el=>el.onclick=()=>{state.presets=state.presets.filter(p=>p.id!==el.dataset.deletePreset);markChanged();});
  $('#scenes').innerHTML=state.scenes.length?state.scenes.map(s=>{const l=state.lights.find(l=>l.id===s.lightId);return `<article class="panel library-card"><h2>${h(s.name)}</h2><p>${h(l?.name||'Unknown light')} · ${s.instance==='diyScene'?'DIY':'Govee scene'}</p><p class="fineprint">${l?.reversed?'Saved reversal active: native scene playback blocked.':'Runs on this original light. Native animation cannot be edited.'}</p><button class="button" data-scene="${h(s.id)}" ${l?.reversed?'disabled':''}>Play native scene</button></article>`;}).join(''):'<div class="empty-state">No imported scenes yet. Connect a Govee API key to check what is available.</div>';
  $$('[data-scene]').forEach(el=>el.onclick=act(async()=>{await flushSave();toast((await api('scenes/apply',{sceneId:el.dataset.scene})).message);}));
  diyEffects?.render();
}
$('#export').onclick=act(async()=>{await flushSave();const backup=await api('backup',{});await exportSetup(backup);toast('Setup exported, including photos. No API key included.');});
$('#import').onchange=act(async e=>{const file=e.target.files[0];if(!file)return;if(file.size>36_000_000)throw Error('Setup file is too large (maximum 36 MB).');const backup=JSON.parse(await file.text());validateState(backup.config||backup);openDialog('<h2>Restore this setup?</h2><p>This replaces your current lights, groups, directions, photo placements and pattern library. Your previous settings are kept in config.backup.json.</p>',async()=>{await flushSave();const restored=await api('restore',backup);state=restored;revision=savedRevision=0;renderAll();toast('Setup restored.');});e.target.value='';});
$('#scan').onclick=act(async()=>{await flushSave();$('#discovered').textContent='Looking for lights for 2 seconds…';const {devices}=await api('discover',{});$('#discovered').innerHTML=devices.length?devices.map((d,i)=>`<div class="result-item"><strong>${h(d.model)}</strong><p>${h(d.ip)}</p><button class="button" data-discovered="${i}">Add or update light</button></div>`).join(''):'<p>No replies. Enable LAN Control, check the firewall and try a manual IP address in Lights & groups.</p>';$$('[data-discovered]').forEach(el=>el.onclick=()=>{const d=devices[+el.dataset.discovered],existing=state.lights.find(l=>l.ip===d.ip||(d.device&&l.device===d.device));editLight(existing||{id:crypto.randomUUID(),name:d.model,model:d.model,ip:d.ip,device:d.device,segments:30,reversed:false,transport:'lan'});});});
$('#connectCloud').onclick=act(async()=>{
  await flushSave();const key=$('#apiKey').value.trim();if(key)await api('key',{key});$('#apiKey').value='';
  const {devices}=await api('cloud/devices',{});$('#cloudDevices').innerHTML=devices.filter(d=>!d.type||d.type==='devices.types.light').map((d,i)=>`<div class="result-item" data-cloud-index="${i}"><strong>${h(d.deviceName||d.sku)}</strong><p>${h(d.sku)} · ${h(d.device)}</p><select data-link-choice="${i}" aria-label="Link Govee device to local light"><option value="">Select matching local light</option>${state.lights.map(l=>`<option value="${h(l.id)}" ${l.device===d.device?'selected':''}>${h(l.name)}</option>`).join('')}</select><button class="button" data-link="${i}">Link light</button><button class="button" data-cloud-import="${i}" data-kind="diy">Import DIYs</button><button class="button" data-cloud-import="${i}" data-kind="scene">Import scenes</button></div>`).join('')||'<p>No supported lights returned.</p>';
  const lights=devices.filter(d=>!d.type||d.type==='devices.types.light');
  $$('[data-link]').forEach(el=>el.onclick=act(async()=>{const index=+el.dataset.link,id=$(`[data-link-choice="${index}"]`).value,l=state.lights.find(l=>l.id===id);if(!l)throw Error('Select the matching local light.');l.device=lights[index].device;l.model=lights[index].sku;markChanged();await flushSave();toast('Cloud device linked.');}));
  $$('[data-cloud-import]').forEach(el=>el.onclick=act(async()=>{const index=+el.dataset.cloudImport,id=$(`[data-link-choice="${index}"]`).value,l=state.lights.find(l=>l.id===id);if(!l||l.device!==lights[index].device)throw Error('Link the matching local light first.');await flushSave();const result=await api('scenes/import',{lightId:id,kind:el.dataset.kind});state=result.state;renderAll();toast(`${result.count} scene references imported.`);}));toast('Govee connected for this server session.');
});
$('#clearKey').onclick=act(async()=>{await api('key',{key:''});$('#apiKey').value='';$('#cloudDevices').innerHTML='';toast('API key cleared from server memory.');});
for(const [id,route,input] of [['powerOn','power',{on:true}],['powerOff','power',{on:false}],['applySolid','solid',null]])$('#'+id).onclick=act(async()=>{await flushSave();const result=await api(route,{...(input||{color:$('#solidColor').value}),groupId:state.selectedGroup});const failed=result.results.filter(r=>!r.sent);toast(failed.length?failed.map(r=>`${r.name}: ${r.error}`).join(' '):result.message,!!failed.length);});
function renderAll(){renderStudio();renderLights();renderLibrary();spaces?.render();}
function updateStatus(){
  const live=runStatus.running;$('#connectionBadge').textContent=live?runStatus.mode:'Preview mode';$('#canvasState').textContent=live&&runStatus.mode!=='Preview only'?'Streaming · check lights':'Animated preview';$('#apply').textContent=hasBasicLights()?(state.effect.pattern==='solid'?'Apply color to lights':'Preview this pattern'):(live?'Restart on group':'Play on group');
}
async function poll(){try{const s=await api('status');if(s.error&&s.error!==runStatus.error)toast(s.error,true);runStatus=s;updateStatus();}catch{ $('#connectionBadge').textContent=isAndroid?'Android connection unavailable':'Local server disconnected';}setTimeout(poll,2000);}
function drawRoof(time){
  const canvas=$('#roofCanvas'),rect=canvas.getBoundingClientRect();if(!rect.width)return;
  const dpr=devicePixelRatio||1,w=rect.width,height=rect.height;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(height*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,height);
  const left=w*.09,right=w*.91,top=height*.40,bottom=height*.93,center=w*.5;
  ctx.strokeStyle='#394052';ctx.lineWidth=1;ctx.fillStyle='#1c2230';ctx.beginPath();ctx.moveTo(left-10,top);ctx.lineTo(center,height*.12);ctx.lineTo(right+10,top);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#1b2130';ctx.fillRect(left,top,right-left,bottom-top);ctx.strokeRect(left,top,right-left,bottom-top);
  ctx.fillStyle='#121925';ctx.fillRect(w*.43,top+25,w*.14,bottom-top-25);ctx.strokeRect(w*.43,top+25,w*.14,bottom-top-25);
  for(const x of [w*.15,w*.66]){ctx.fillStyle='#172334';ctx.fillRect(x,top+35,w*.18,55);ctx.strokeStyle='#303a4c';ctx.strokeRect(x,top+35,w*.18,55);ctx.beginPath();ctx.moveTo(x+w*.09,top+35);ctx.lineTo(x+w*.09,top+90);ctx.moveTo(x,top+62);ctx.lineTo(x+w*.18,top+62);ctx.stroke();}
  const frames=renderGroup(state,state.selectedGroup,time),pixels=frames.flatMap(f=>f.physical),n=pixels.length;
  ctx.lineCap='round';pixels.forEach((c,i)=>{const x=left+(right-left)*(i+.5)/Math.max(1,n),color=`rgb(${c})`;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=17;ctx.beginPath();ctx.arc(x,top+1,Math.max(2,Math.min(4,(right-left)/n*.35)),0,Math.PI*2);ctx.fill();});ctx.shadowBlur=0;
  ctx.fillStyle='#75849a';ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillText('LEFT EDGE',left+20,top+120);ctx.fillText('RIGHT EDGE',right-20,top+120);ctx.fillStyle='#9aabc1';ctx.fillRect(center-2,top-4,4,10);ctx.font='9px system-ui';ctx.fillText('CENTER JOIN',center,top-11);
}
function animate(now){const dt=Math.min(.1,(now-lastTime)/1000);lastTime=now;if(!paused)previewTime+=dt;const time=runStatus.running&&runStatus.startedAt?(Date.now()-runStatus.startedAt)/1000:previewTime;if(state){if(!$('#studio').hidden)drawRoof(time);spaces.draw(time);}requestAnimationFrame(animate);}
let spaces,setupGuide,diyEffects;
try{adaptAndroidUI();state=await api('state');spaces=setupSpaces({getState:()=>state,setState:s=>{state=s;},markChanged,flushSave,api,toast,openDialog,showTab,escapeHTML:h});setupGuide=setupOnboarding({getState:()=>state,setState:s=>{state=s;},markChanged,flushSave,api,toast,showTab,renderAll,escapeHTML:h});diyEffects=setupDiyEffects({getState:()=>state,setState:s=>{state=s;},markChanged,flushSave,api,toast,renderAll,openDialog,escapeHTML:h});$('#pausePreview').textContent=paused?'Resume preview':'Pause preview';renderAll();poll();requestAnimationFrame(animate);setupGuide.autoStart().catch(e=>toast(e.message,true));setupUpdates({api,toast,flushSave,showTab});}
catch(e){toast(`Could not load app: ${e.message}`,true);}
