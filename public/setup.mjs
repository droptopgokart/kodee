import {defaultSetup,validateState} from './engine.mjs';
import {shouldStartSetup,addSetupLights,applyCenterFedSetup,isLightingDevice} from './setup-model.mjs';
import {isAndroid} from './runtime.mjs';
import {deviceKind,savedDevice,refreshSavedConnections} from './discovery-model.mjs';

export function setupOnboarding({getState,setState,markChanged,flushSave,api,toast,showTab,renderAll,escapeHTML:h}){
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  const dialog=$('#setupDialog');let found=[],selected=new Set(),busy=false,error='',help=false,scanDone=false,knownCount=0;
  const progress=()=>getState().setup||(getState().setup=defaultSetup());
  const group=()=>getState().groups.find(g=>g.id===progress().groupId);
  function errorText(e){const text=e.message||String(e);if(/permission|nearby|denied/i.test(text))return 'Kodee needs Android’s permission to find lights on your Wi-Fi. Scan again and choose Allow. If Android no longer asks, open Kodee’s app settings and allow nearby devices or local-network access.';if(/Wi-Fi|interface|network/i.test(text))return 'Connect this device to the same home Wi-Fi as your lights, then try again. Avoid a guest Wi-Fi network.';return text;}
  async function save(fn){fn(getState());markChanged({render:false});await flushSave();}
  function action(fn){return async()=>{if(busy)return;busy=true;error='';dialog.setAttribute('aria-busy','true');dialog.querySelectorAll('button').forEach(button=>button.disabled=true);try{await fn();}catch(e){error=errorText(e);}finally{busy=false;dialog.removeAttribute('aria-busy');render();}};}
  async function move(step){await save(s=>{s.setup={...progress(),step,started:true,dismissed:false};});error='';help=false;render();}
  async function open(){
    getState().setup??=defaultSetup();if(progress().completed)getState().setup=defaultSetup();if(progress().step>=3&&(!progress().lightIds.length||!group()))progress().step=2;
    await save(s=>{s.setup={...progress(),started:true,dismissed:false,completed:false};});
    error='';help=false;document.body.classList.add('setup-open');if(!dialog.open)dialog.showModal();render();
  }
  async function defer(){await save(s=>{s.setup={...progress(),dismissed:true,started:false};});dialog.close();renderAll();toast('Setup paused. Choose Guided setup in Connections whenever you’re ready.');}
  async function finish(tab='studio'){
    await save(s=>{s.setup={...progress(),completed:true,dismissed:false,started:false,step:4,lightIds:[],groupId:null};});dialog.close();renderAll();showTab(tab);if(tab==='spaces')toast('Add a photo, then place each light where you see it.');
  }
  async function openScreen(screen){
    await flushSave();if(isAndroid){await api('setup/open',{screen});return;}
    if(screen==='govee'||screen==='store')window.open('https://play.google.com/store/apps/details?id=com.govee.home','_blank','noopener');
    else toast('Open your phone’s Wi-Fi or app-permission settings, then return here.');
  }
  async function scan(){
    if(!progress().lanEnabled){await move(1);return;}
    busy=true;error='';scanDone=false;render();
    try{await flushSave();const result=await api('discover',{});const devices=result.devices||[],refresh=refreshSavedConnections(getState(),devices);if(refresh.count){setState(refresh.state);markChanged({render:false});await flushSave();}knownCount=devices.filter(d=>savedDevice(getState(),d)).length;found=devices.filter(isLightingDevice).filter(d=>!savedDevice(getState(),d));if(devices.length&&!found.length&&!knownCount)error='Govee devices replied, but their light models aren’t recognized by guided setup yet. Check the model number in Govee Home before trying manual setup.';selected=new Set(found.filter(d=>deviceKind(d)==='light').map(d=>d.ip));scanDone=true;}catch(e){error=errorText(e);}finally{busy=false;render();}
  }
  function render(){
    if(!dialog.open)return;const p=progress(),step=p.step;
    $('#setupStep').textContent=`Step ${Math.min(step+1,5)} of 5`;
    $('#setupProgress').style.width=((step+1)/5*100)+'%';
    $('#setupBack').hidden=step===0;$('#setupBack').disabled=busy;$('#setupLater').disabled=busy;
    $('#setupNext').hidden=false;$('#setupNext').disabled=busy;
    let title='',intro='',body='',next='Continue';
    if(step===0){
      title='Let’s get your lights ready.';intro='We’ll walk you through this, one step at a time.';next='My lights are ready';
      body=`<div class="setup-check"><span>1</span><div><strong>Plug in your lights</strong><p>Leave them powered on while we set them up.</p></div></div><div class="setup-check"><span>2</span><div><strong>Connect to your home Wi-Fi</strong><p>Use the home network your lights use. A guest network may keep them separate.</p>${isAndroid?'<button class="text-button" data-open-screen="wifi">Open Wi-Fi settings</button>':''}</div></div><div class="setup-check"><span>3</span><div><strong>Check Govee Home</strong><p>Make sure each light is added there and responds when you change its color. If it’s new, finish Govee Home’s setup first.</p></div></div><button class="button full" data-open-screen="govee">Open Govee Home</button><button class="text-button full setup-store" data-open-screen="store">I need to install Govee Home</button>`;
    }else if(step===1){
      title='Turn on one setting in Govee Home.';intro='It’s called LAN Control. It lets Kodee reach your lights through your home Wi-Fi.';next='I’ve turned it on';
      body=`<button class="button full" data-open-screen="govee">Open Govee Home</button><button class="text-button setup-missing" id="setupMissing">I don’t see LAN Control</button>${help?`<div class="setup-help"><h3>Let’s check the right place</h3><p>Open the settings for the individual light, rather than Govee Home’s general app settings. Make sure that light is connected to Wi-Fi. Close and reopen its settings if the option takes a moment to appear.</p><p>If it’s still missing, check for updates in Govee Home. Some Govee models don’t offer this setting. The model number in the light’s settings or on its control box will help us check compatibility.</p><p>You can try Kodee’s preview without connecting lights.</p><button class="button" id="setupOtherWays">Find lights another way</button><button class="button" id="setupPreview">Try the preview for now</button></div>`:''}<ol class="setup-instructions"><li><strong>Open one of your lights.</strong><p>Tap its device card in Govee Home.</p></li><li><strong>Tap the settings gear ⚙.</strong><p>Look in the top-right corner of that light’s screen.</p></li><li><strong>Find “LAN Control” and turn it on.</strong><div class="lan-example" aria-label="Example of the setting to enable"><span>LAN Control</span><span class="example-switch">On <i></i></span></div></li><li><strong>Repeat for every light you want here.</strong><p>Then return to Kodee. We’ll keep your place.</p></li></ol>`;
    }else if(step===2){
      title='Now let’s find your lights.';intro='Kodee will look on your home Wi-Fi. You won’t need to enter any network addresses.';next=selected.size?'Add my selected lights':knownCount?'Use my saved lights':'Add my selected lights';
      body=`<div class="setup-permission"><strong>If Android asks for permission, choose Allow.</strong><p>This lets Kodee find nearby lights on your Wi-Fi. It doesn’t need your location.</p></div><button id="setupScan" class="button primary full" ${busy?'disabled':''}>${busy?'Looking for your lights…':scanDone?'Look again':'Find my lights'}</button><button id="setupAllDiscovery" class="text-button full">Find account or Bluetooth lights too</button>${busy?'<div class="setup-search" role="status"><span></span> Checking for lights. This takes a few seconds.</div>':''}${knownCount?`<p class="setup-small">${knownCount} saved ${knownCount===1?'light is':'lights are'} already in Kodee. You don’t need to add them again.</p>`:''}${found.length?`<p class="setup-result-count">Found ${found.length} ${found.length===1?'light':'lights'}. Choose the ones you want to add.</p>${found.map((d,i)=>`<label class="setup-found"><input type="checkbox" data-found-ip="${h(d.ip)}" ${selected.has(d.ip)?'checked':''}><span><strong>Govee light ${i+1}</strong><small>${h(d.model||'Govee light')} · We’ll give it a friendly name next.</small></span></label>`).join('')}`:''}${scanDone&&!found.length&&!knownCount?'<div class="setup-help"><h3>No lights found yet</h3><p>Check LAN Control is on for each light, make sure you’re on the same home Wi-Fi, and wait a few seconds before trying again.</p><button class="text-button" id="setupReturnLan">Show me the Govee steps again</button></div>':''}${error&&isAndroid?'<button class="button full" data-open-screen="permissions">Open Kodee’s Android settings</button>':''}`;
      $('#setupNext').disabled=busy||selected.size===0&&!knownCount;
    }else if(step===3){
      title='Give your lights familiar names.';intro='Use names you’ll recognize, such as “Left soffit” or “Living room”.';next='Save my layout';
      const lights=p.lightIds.map(id=>getState().lights.find(l=>l.id===id)).filter(Boolean),g=group();
      body=`<label class="field">Name this group<input id="setupGroupName" value="${h(g?.name||'My lights')}" maxlength="100" required></label>${lights.length===2?'<button class="setup-center-choice" id="setupCenter"><span class="center-diagram">← <i></i> ● <i></i> →</span><strong>My two strips start in the middle</strong><small>Set up the left and right soffit strips as one continuous run.</small></button><button class="text-button setup-swap" id="setupSwap">Swap left and right</button>':''}<p class="setup-small">Use “Blink this light” to see which light you’re naming. It will briefly turn off and on, then return to its previous power setting.</p>${lights.map((l,i)=>`<div class="setup-light"><label class="field">Light ${i+1}<input data-light-name="${h(l.id)}" value="${h(l.name)}" maxlength="100" required></label><button class="button" data-identify-light="${h(l.id)}">Blink this light</button><label class="checkbox-field"><input type="checkbox" data-light-reverse="${h(l.id)}" ${l.reversed?'checked':''}>Remember reversed flow for this light</label></div>`).join('')}<p class="setup-small">You can also place these lights on a photo and change their direction there. Kodee remembers the direction for every Studio pattern.</p>`;
    }else{
      title='Your lights are saved.';intro='Your names, group and directions will be here next time.';next='Finish setup';
      const lights=p.lightIds.map(id=>getState().lights.find(l=>l.id===id)).filter(Boolean);
      body=`<div class="setup-success"><span>✓</span><strong>${h(group()?.name||'My lights')}</strong><p>${lights.length} ${lights.length===1?'light':'lights'} connected for power and color.</p></div><p class="setup-small">Custom moving patterns depend on the light model. We’ll keep your direction settings ready; connecting a light doesn’t automatically confirm those patterns will work.</p><button class="button full" id="setupTryColor">Try a color on my lights</button><button class="button full" id="setupAddPhoto">Add a photo of my space</button>`;
    }
    $('#setupTitle').textContent=title;$('#setupIntro').textContent=intro;$('#setupBody').innerHTML=body;$('#setupNext').textContent=next;$('#setupError').textContent=error;$('#setupError').hidden=!error;
    $$('[data-open-screen]').forEach(button=>button.onclick=action(()=>openScreen(button.dataset.openScreen)));
    $('#setupMissing')?.addEventListener('click',()=>{help=!help;render();});$('#setupPreview')?.addEventListener('click',action(defer));
    for(const id of ['setupOtherWays','setupAllDiscovery'])$('#'+id)?.addEventListener('click',action(async()=>{await defer();showTab('connections');$('#discoveryPanel').scrollIntoView({behavior:'smooth'});}));
    $('#setupReturnLan')?.addEventListener('click',action(()=>move(1)));
    $('#setupScan')?.addEventListener('click',()=>{if(!busy)scan();});
    $$('[data-found-ip]').forEach(input=>input.onchange=()=>{input.checked?selected.add(input.dataset.foundIp):selected.delete(input.dataset.foundIp);$('#setupNext').disabled=!selected.size&&!knownCount;$('#setupNext').textContent=selected.size?'Add my selected lights':knownCount?'Use my saved lights':'Add my selected lights';});
    $('#setupCenter')?.addEventListener('click',action(async()=>{setState(applyCenterFedSetup(getState()));markChanged({render:false});await flushSave();toast('Left and right strips set up as one light. The left strip’s reversal is remembered.');}));
    $('#setupSwap')?.addEventListener('click',action(async()=>{setState(applyCenterFedSetup(getState(),true));markChanged({render:false});await flushSave();toast('Left and right swapped. Blink a light again to check its name.');}));
    $$('[data-identify-light]').forEach(button=>button.onclick=action(async()=>{await flushSave();await api('identify',{lightId:button.dataset.identifyLight});toast('Blink sent. Watch your lights, then give this one a name.');}));
    $('#setupGroupName')?.addEventListener('input',event=>{const value=event.target.value.trim();if(value){group().name=value;markChanged({render:false});}});
    $$('[data-light-name]').forEach(input=>input.oninput=()=>{const name=input.value.trim();if(name){getState().lights.find(l=>l.id===input.dataset.lightName).name=name;markChanged({render:false});}});
    $$('[data-light-reverse]').forEach(input=>input.onchange=()=>{getState().lights.find(l=>l.id===input.dataset.lightReverse).reversed=input.checked;markChanged({render:false});});
    $('#setupTryColor')?.addEventListener('click',action(async()=>{await flushSave();const response=await api('solid',{groupId:progress().groupId,color:'#6cf5b1'});const failed=response.results?.find(r=>!r.sent);if(failed)throw Error('One light didn’t respond. Keep it powered on and connected to your home Wi-Fi, then try again.');toast('Color sent. Check that your lights changed to mint green.');}));
    $('#setupAddPhoto')?.addEventListener('click',action(()=>finish('spaces')));
  }
  $('#setupNext').onclick=action(async()=>{
    const step=progress().step;
    if(step===0)return move(1);
    if(step===1){await save(s=>{s.setup.lanEnabled=true;});return move(2);}
    if(step===2){if(!selected.size&&knownCount)return finish();setState(addSetupLights(getState(),found,[...selected]));markChanged({render:false});await flushSave();renderAll();return;}
    if(step===3){
      const name=$('#setupGroupName').value.trim();if(!name)throw Error('Give this group a name.');
      const names=$$('[data-light-name]').map(input=>({id:input.dataset.lightName,name:input.value.trim()}));if(names.some(l=>!l.name))throw Error('Give each light a name.');
      await save(s=>{const g=s.groups.find(g=>g.id===s.setup.groupId);g.name=name;for(const item of names)s.lights.find(l=>l.id===item.id).name=item.name;for(const input of $$('[data-light-reverse]'))s.lights.find(l=>l.id===input.dataset.lightReverse).reversed=input.checked;s.setup.step=4;});renderAll();return;
    }
    return finish();
  });
  $('#setupBack').onclick=action(()=>move(Math.max(0,progress().step-1)));
  $('#setupLater').onclick=action(defer);
  dialog.addEventListener('cancel',event=>{event.preventDefault();action(defer)();});
  dialog.addEventListener('close',()=>document.body.classList.remove('setup-open'));
  $('#guidedSetup').onclick=action(open);
  return {open,async autoStart(){if(shouldStartSetup(getState()))await open();}};
}
