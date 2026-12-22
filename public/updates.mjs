import {isAndroid} from './runtime.mjs';

export function setupUpdates({api,toast,flushSave,showTab}){
  const $=s=>document.querySelector(s);let state,busy=false;
  const message=text=>{$('#updateStatus').textContent=text;};
  function render(){
    if(!state)return;
    $('#installedVersion').textContent=`Installed version ${state.installed}`;
    $('#automaticUpdates').checked=state.automatic;
    $('#updateAvailable').hidden=!state.available;
    $('#updateVersion').textContent=state.available?`Kodee ${state.version} is available`:'Updates';
    $('#updateNotes').textContent=state.notes||'Improvements and fixes for Kodee.';
    $('#downloadUpdate').hidden=!!state.ready;$('#installUpdate').hidden=!state.ready;
    $('#updateNotice').hidden=!state.available;
    if(!busy)message(state.ready?'Your update is downloaded. Tap Install update to continue.':state.available?'An update is ready to download. Your saved lights and photos will stay in place.':state.lastChecked?'You have the latest published version.':'Check for the latest version on GitHub.');
  }
  async function action(text,fn){if(busy)return;busy=true;message(text);$('#updatesPanel').setAttribute('aria-busy','true');$('#updatesPanel').querySelectorAll('button,input').forEach(el=>el.disabled=true);try{await fn();busy=false;render();}catch(e){message(e.message||'Couldn’t reach GitHub. Check your internet connection and try again.');}finally{busy=false;$('#updatesPanel').removeAttribute('aria-busy');$('#updatesPanel').querySelectorAll('button,input').forEach(el=>el.disabled=false);}}
  $('#updateNotice').onclick=()=>{showTab('connections');$('#updatesPanel').scrollIntoView({behavior:'smooth',block:'start'});};
  $('#updateRepository').onclick=()=>{if(isAndroid)api('updates/open',{}).catch(e=>toast(e.message,true));else window.open('https://github.com/droptopgokart/kodee/releases/latest','_blank','noopener');};
  if(!isAndroid){$('#androidUpdateControls').hidden=true;message('Install the Android app from GitHub Releases. The Android app can check for future updates here.');return;}
  $('#checkUpdates').onclick=()=>action('Checking GitHub for updates…',async()=>{state=await api('updates/check',{manual:true});});
  $('#automaticUpdates').onchange=()=>{const automatic=$('#automaticUpdates').checked;action('Saving your update preference…',async()=>{state=await api('updates/settings',{automatic});});};
  $('#downloadUpdate').onclick=()=>action('Downloading your update… Keep Kodee open until it’s ready.',async()=>{state=await api('updates/download',{});});
  $('#installUpdate').onclick=()=>action('Opening Android’s update installer…',async()=>{await flushSave();await api('updates/install',{});});
  (async()=>{state=await api('updates/status');render();state=await api('updates/check',{manual:false});render();})().catch(()=>{if(!state)message('Update checks are unavailable right now. Your lights still work.');});
}
