import http from 'node:http';
import path from 'node:path';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {Store} from './lib/store.mjs';
import {GoveeLan,GoveeCloud} from './lib/govee.mjs';
import {Player} from './lib/player.mjs';
import {savePhoto,photoData,decodePhoto} from './lib/photos.mjs';
import {validateState} from './public/engine.mjs';
import {identifyLight} from './lib/identify.mjs';
import {mergeImportedScenes} from './public/diy-model.mjs';
import {playDiyLook} from './lib/diy-looks.mjs';
import {controlView} from './public/control-model.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
async function body(req){
  let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>36_000_000)throw Error('File is too large (maximum 36 MB).');}
  try{return JSON.parse(text||'{}');}catch{throw Error('Invalid JSON.');}
}
export async function createApp({dataDirectory=process.env.FLOW_DATA_DIR||path.join(root,'data'),lan=new GoveeLan(),cloud=new GoveeCloud(process.env.GOVEE_API_KEY||'')}={}){
  const store=new Store(dataDirectory);await store.load();const player=new Player(lan);let queue=Promise.resolve();
  const allowed=new Map((await readdir(path.join(root,'public'))).filter(name=>/^[a-z0-9.-]+\.(html|mjs|css|svg)$/.test(name)).map(name=>['/'+name,name]));allowed.set('/','index.html');
  lan.on?.('transportError',e=>{player.lastError=`LAN socket error: ${e.message}`;player.stop().catch(()=>{});});
  const exclusive=fn=>{const result=queue.then(fn);queue=result.catch(()=>{});return result;};
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    const json=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    try{
      const expected=`127.0.0.1:${server.address()?.port}`;
      if(![expected,`localhost:${server.address()?.port}`].includes(req.headers.host)){json({error:'This app accepts localhost requests only.'},403);return;}
      if(req.headers.origin&&!['http://'+expected,`http://localhost:${server.address()?.port}`].includes(req.headers.origin)){json({error:'Untrusted request origin.'},403);return;}
      const url=new URL(req.url,'http://'+expected),route=url.pathname;
      if(route.startsWith('/api/')){
        if(req.method==='GET'){
          if(route==='/api/state')return json(store.state);
          if(route==='/api/status')return json({...player.status(),cloudConnected:!!cloud.key});
          return json({error:'Unknown endpoint.'},404);
        }
        if(req.method!=='POST')return json({error:'Method not allowed.'},405);
        if(!String(req.headers['content-type']).startsWith('application/json'))return json({error:'Send application/json.'},415);
        const input=await body(req);
        const result=await exclusive(async()=>{
          const state=store.state;
          if(route==='/api/state'){
            const next=validateState(input);
            if(next.photos.some(p=>!state.photos.some(old=>old.id===p.id&&old.file===p.file)))throw Error('Add photos through the upload action or restore a complete backup.');
            await player.stop();return store.save(next);
          }
          if(route==='/api/photos'){
            if(state.photos.length>=12)throw Error('Use up to 12 photo spaces.');
            if(typeof input.name!=='string'||!input.name.trim()||input.name.length>100)throw Error('Give this space a name.');
            const id=randomUUID(),file=await savePhoto(store.directory,id,input.data),next=structuredClone(state);
            next.photos.push({id,file,name:input.name.trim(),placements:[]});next.activePhoto=id;await store.save(next);return next;
          }
          if(route==='/api/backup')return {config:state,images:await Promise.all(state.photos.map(async p=>({id:p.id,data:await photoData(store.directory,p)})))};
          if(route==='/api/restore'){
            const next=validateState(input.config||input),images=input.images||[];
            for(const p of next.photos){const image=images.find(i=>i.id===p.id);if(!image)throw Error(`Photo missing from backup: ${p.name}.`);const decoded=decodePhoto(image.data);if(p.file!==`${p.id}.${decoded.ext}`)throw Error('Photo format does not match backup.');}
            await player.stop();for(const p of next.photos)await savePhoto(store.directory,p.id,images.find(i=>i.id===p.id).data);
            return store.save(next);
          }
          if(route==='/api/play'){const target=controlView(state,input);return player.start(target,target.selectedGroup);}
          if(route==='/api/stop')return player.stop();
          if(route==='/api/discover')return {devices:await lan.scan()};
          if(route==='/api/connections/refresh')return {devices:await lan.scan()};
          if(route==='/api/key'){if(typeof input.key!=='string'||input.key.length>256)throw Error('Invalid API key.');cloud.key=input.key.trim();return {connected:!!cloud.key};}
          if(route==='/api/cloud/devices')return {devices:await cloud.devices()};
          if(route==='/api/diy/play')return playDiyLook(state,input.lookId,cloud,()=>player.stop());
          const light=state.lights.find(l=>l.id===input.lightId);
          if(route==='/api/identify'){
            if(!light||!['lan','dreamview'].includes(light.transport))throw Error('This light needs a local control connection before it can blink. Use Wi-Fi discovery in Connections.');
            await identifyLight(lan,light.ip);return {message:'Blink command sent. Check the physical light.'};
          }
          if(route==='/api/scenes/import'){
            if(!light?.device)throw Error('Link this light to a cloud device first.');
            const kind=input.kind==='diy'?'diy':'scene',scenes=await cloud.scenes(light,kind),next=structuredClone(state);
            next.scenes=mergeImportedScenes(state,light,kind,scenes);
            await store.save(next);return {state:next,count:scenes.length};
          }
          if(route==='/api/scenes/apply'){
            const scene=state.scenes.find(s=>s.id===input.sceneId),target=state.lights.find(l=>l.id===scene?.lightId);
            if(!scene||!target?.device)throw Error('Scene or linked light not found.');
            if(target.reversed)throw Error('This light has a saved reversal. Govee scene IDs cannot be remapped, so this scene was not sent. Use a Studio pattern for corrected direction.');
            await player.stop();await cloud.applyScene(target,scene);return {message:'Govee accepted the scene command. Physical output unverified.'};
          }
          if(route==='/api/light/status'){
            if(!light||!['lan','dreamview'].includes(light.transport))throw Error('This light has no local control connection yet.');
            return {state:await lan.status(light.ip),message:'Light replied. This does not verify DreamView segment support.'};
          }
          if(route==='/api/power'||route==='/api/solid'||route==='/api/brightness'){
            const target=controlView(state,input),group=target.groups.find(g=>g.id===target.selectedGroup);if(!group?.members.length)throw Error('Add lights first.');
            const lights=group.members.map(id=>state.lights.find(l=>l.id===id));
            if(lights.some(l=>!['lan','dreamview'].includes(l.transport)))throw Error('Every group light needs a local control connection before sending LAN commands.');
            if(route==='/api/power'&&typeof input.on!=='boolean')throw Error('Power must be true or false.');
            if(route==='/api/solid'&&!/^#[a-f0-9]{6}$/i.test(input.color))throw Error('Choose a color.');
            if(route==='/api/brightness'&&(!Number.isInteger(input.value)||input.value<1||input.value>100))throw Error('Brightness must be between 1 and 100.');
            for(const l of lights)try{await lan.status(l.ip);}catch{throw Error(`${l.name} did not reply. Check that it is powered on, on the same Wi-Fi, and has LAN Control enabled.`);}
            await player.stop();const results=[];
            for(const l of lights){try{
              if(route==='/api/power')await lan.send(l.ip,'turn',{value:input.on?1:0});
              else if(route==='/api/brightness')await lan.send(l.ip,'brightness',{value:input.value});
              else{const color=Object.fromEntries(['r','g','b'].map((key,i)=>[key,parseInt(input.color.slice(1+i*2,3+i*2),16)]));await lan.send(l.ip,'turn',{value:1});await lan.send(l.ip,'brightness',{value:state.effect.brightness});await lan.send(l.ip,'colorwc',{color,colorTemInKelvin:0});}
              results.push({name:l.name,sent:true});
            }catch(e){results.push({name:l.name,sent:false,error:e.message});}}
            return {results,message:'UDP commands sent; check the physical lights. Delivery is not acknowledged.'};
          }
          throw Error('Unknown action.');
        });return json(result);
      }
      if(req.method!=='GET')return json({error:'Method not allowed.'},405);
      if(route.startsWith('/photos/')){
        const photo=store.state.photos.find(p=>p.id===route.slice(8));if(!photo)return json({error:'Photo not found.'},404);
        const bytes=await readFile(path.join(store.directory,'photos',photo.file));res.writeHead(200,{'Content-Type':'image/'+(photo.file.endsWith('.jpg')?'jpeg':path.extname(photo.file).slice(1))});return res.end(bytes);
      }
      const file=allowed.get(route);if(!file)return json({error:'Not found.'},404);
      const bytes=await readFile(path.join(root,'public',file));res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(bytes);
    }catch(e){json({error:e.message},400);}
  });
  return {server,store,player,async close(){await queue;await player.stop();lan.close();await new Promise(resolve=>server.close(resolve));}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{
    const app=await createApp(),port=Number(process.env.PORT||3210);
    app.server.listen(port,'127.0.0.1',()=>console.log(`Kodee is ready: http://127.0.0.1:${port}\nSettings stay in ${app.store.directory}\nPreview mode sends no light commands. Press Ctrl+C to stop.`));
    app.server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. Try a different PORT.`:e.message);process.exitCode=1;});
    let closing=false;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{if(closing)return;closing=true;await app.close();process.exit(0);});
  }catch(e){console.error(e.message);process.exitCode=1;}
}
