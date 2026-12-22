import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {EventEmitter} from 'node:events';
import {initialState,renderGroup,PATTERNS,validateState,sample} from '../public/engine.mjs';
import {Store} from '../lib/store.mjs';
import {Player} from '../lib/player.mjs';
import {GoveeCloud,dreamviewFrame} from '../lib/govee.mjs';
import {createApp} from '../server.mjs';
import {decodePhoto} from '../lib/photos.mjs';
import {pointAlong} from '../public/spaces.mjs';

test('each pattern maps one shared canvas then reverses only the configured device',()=>{
  for(const pattern of PATTERNS){
    const s=initialState();s.effect.pattern=pattern.id;s.lights[0].segments=13;s.lights[1].segments=19;
    const frames=renderGroup(s,'front',2.375);
    const expected=Array.from({length:32},(_,i)=>sample(s.effect,i/31,2.375));
    assert.deepEqual(frames[0].pixels,expected.slice(0,13).reverse(),pattern.id);
    assert.deepEqual(frames[1].pixels,expected.slice(13),pattern.id);
    const original=structuredClone(frames);s.lights[0].reversed=false;
    const forward=renderGroup(s,'front',2.375);
    assert.deepEqual(forward[0].pixels,[...original[0].pixels].reverse());
    assert.deepEqual(forward[1].pixels,original[1].pixels);
  }
});
test('group reordering, layouts and effect direction preserve device orientation',()=>{
  const s=initialState();s.groups[0].members.reverse();s.effect.direction=-1;
  for(const layout of ['continuous','outward','inward','mirror']){
    s.groups[0].layout=layout;const frames=renderGroup(s,'front',3.4);
    assert.equal(frames[0].lightId,'demo-right');assert.deepEqual(frames[1].pixels,[...frames[1].physical].reverse());
    if(layout==='outward'||layout==='inward')assert.deepEqual(frames[0].physical,[...frames[1].physical].reverse());
    if(layout==='mirror')assert.deepEqual(frames[0].physical,frames[1].physical);
  }
});
test('single segment, zero lights, and every pattern remain valid RGB frames',()=>{
  const s=initialState();s.lights[0].segments=1;s.lights[1].segments=1;
  for(const p of PATTERNS){s.effect.pattern=p.id;for(const t of [0,.5,100000])for(const f of renderGroup(s,'front',t))for(const px of f.pixels)assert.ok(px.every(c=>Number.isInteger(c)&&c>=0&&c<=255));}
  s.groups[0].members=[];assert.deepEqual(renderGroup(s,'front',0),[]);
});
test('orientation and multiple photo placements survive a store restart',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'soffit-store-')),a=new Store(dir);const s=await a.load();
  s.photos=[{id:'11111111-1111-4111-8111-111111111111',file:'11111111-1111-4111-8111-111111111111.jpg',name:'Outside',placements:[{lightId:'demo-left',points:[[.1,.5],[.5,.5],[.6,.7]]}]},{id:'22222222-2222-4222-8222-222222222222',file:'22222222-2222-4222-8222-222222222222.png',name:'Living room',placements:[]}];s.activePhoto=s.photos[0].id;
  await a.save(s);const b=new Store(dir);assert.deepEqual(await b.load(),s);assert.equal(b.state.lights[0].reversed,true);
  await writeFile(b.file,'broken settings');await assert.rejects(()=>new Store(dir).load(),/kept/);assert.equal(await readFile(b.file,'utf8'),'broken settings');
});
test('rejects unsafe or inconsistent imported state',()=>{
  for(const mutate of [s=>s.lights[0].segments=0,s=>s.lights[0].segments=201,s=>s.groups[0].members.push('missing'),s=>s.effect.colors=['not-a-color'],s=>s.lights[0].transport='dreamview',s=>{s.lights[0].transport='lan';s.lights[0].ip='8.8.8.8';},s=>s.lights.push({...s.lights[0]})]){const s=initialState();mutate(s);assert.throws(()=>validateState(s));}
});
test('DreamView wire frame preserves pixel order and has a valid checksum',()=>{
  const bytes=Buffer.from(dreamviewFrame([[255,0,0],[0,0,255]]).msg.data.pt,'base64');
  assert.deepEqual([...bytes.subarray(0,6)],[0xbb,0,0xfa,0xb0,0,2]);assert.deepEqual([...bytes.subarray(6,-1)],[255,0,0,0,0,255]);assert.equal(bytes.reduce((n,b)=>n^b,0),0);assert.throws(()=>dreamviewFrame([]));
});
class FakeLan extends EventEmitter{
  calls=[];async status(ip){this.calls.push(['status',ip]);if(ip==='10.0.0.99')throw Error('offline');return {onOff:1};}
  async streamOn(ip){this.calls.push(['on',ip]);}async streamOff(ip){this.calls.push(['off',ip]);}async frame(ip,pixels){this.calls.push(['frame',ip,pixels]);}
  async send(...args){this.calls.push(['send',...args]);}async scan(){return [];}close(){}
}
test('player rejects unsupported or offline groups before any physical write',async()=>{
  const lan=new FakeLan(),player=new Player(lan),s=initialState();s.lights.forEach((l,i)=>Object.assign(l,{transport:'lan',ip:`10.0.0.${i+1}`}));
  await assert.rejects(()=>player.start(s,'front'),/basic LAN/);assert.equal(lan.calls.length,0);
  s.lights.forEach(l=>Object.assign(l,{transport:'dreamview',streamingConfirmed:true}));s.lights[1].ip='10.0.0.99';
  await assert.rejects(()=>player.start(s,'front'),/offline/);assert.equal(lan.calls.some(c=>c[0]==='on'),false);
});
test('player sends mapped device frames and releases streaming on stop',async()=>{
  const lan=new FakeLan(),player=new Player(lan),s=initialState();s.lights.forEach((l,i)=>Object.assign(l,{transport:'dreamview',ip:`10.0.0.${i+1}`,streamingConfirmed:true}));
  try{await player.start(s,'front');await player.tick();const sent=lan.calls.find(c=>c[0]==='frame');assert.deepEqual(sent[2],player.lastFrames[0].pixels);assert.equal(player.status().running,true);}finally{await player.stop();}
  assert.equal(lan.calls.filter(c=>c[0]==='off').length,2);assert.equal(player.status().running,false);
});
test('cloud scene import retains opaque control values and handles rate limiting',async()=>{
  let request,fetches=0;const value={paramId:4280,id:3853};
  const cloud=new GoveeCloud('secret',async(url,options)=>{fetches++;request={url,options};return new Response(JSON.stringify({code:200,payload:{capabilities:[{type:'devices.capabilities.dynamic_scene',instance:'lightScene',parameters:{options:[{name:'Sunrise',value}]}}]}}),{status:200});});
  const light={id:'a',model:'H618E',device:'aa'},scenes=await cloud.scenes(light,'scene');assert.deepEqual(scenes[0].value,value);await cloud.applyScene(light,scenes[0]);assert.deepEqual(JSON.parse(request.options.body).payload.capability.value,value);
  cloud.request=async()=>{fetches++;return new Response('{}',{status:429,headers:{'Retry-After':'5'}});};await assert.rejects(()=>cloud.devices(),/rate limit/);const before=fetches;await assert.rejects(()=>cloud.devices(),/wait/);assert.equal(fetches,before);
});
test('normalized photo paths follow corners and handle overlapping points',()=>{
  assert.deepEqual(pointAlong([[0,0],[1,0],[1,1]],.75),[1,.5]);assert.deepEqual(pointAlong([[.2,.3],[.2,.3]],.5),[.2,.3]);
  assert.throws(()=>decodePhoto('data:image/svg+xml;base64,PHN2Zz4='));assert.throws(()=>decodePhoto('data:image/png;base64,aGVsbG8='));
});
test('HTTP app persists settings, restores photos, blocks foreign origins and refuses native scene reversal',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'soffit-api-')),lan=new FakeLan(),app=await createApp({dataDirectory:dir,lan});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${app.server.address().port}`;
  const post=(route,data,headers={})=>fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  try{
    assert.equal((await fetch(base)).status,200);assert.equal((await fetch(base+'/spaces.mjs')).status,200);
    const s=await (await fetch(base+'/api/state')).json();s.lights[0].name='Neighbor left';assert.equal((await post('state',s)).status,200);
    assert.equal((await post('state',s,{Origin:'https://untrusted.example'})).status,403);
    const foreignHost=await new Promise((resolve,reject)=>{const req=http.get(base,{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);});assert.equal(foreignHost,403);
    const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lL8AAAAASUVORK5CYII=';
    let uploaded=await (await post('photos',{name:'Front yard',data:png})).json();assert.equal(uploaded.photos.length,1);const photo=uploaded.photos[0];assert.equal((await fetch(base+'/photos/'+photo.id)).status,200);
    uploaded.photos[0].placements=[{lightId:'demo-left',points:[[.1,.3],[.9,.3]]}];assert.equal((await post('state',uploaded)).status,200);
    const backup=await (await post('backup',{})).json();assert.equal(backup.images.length,1);assert.equal((await post('restore',backup)).status,200);
    backup.images=[];assert.equal((await post('restore',backup)).status,400);
    uploaded.lights[0].device='aa';uploaded.scenes=[{id:'scene',name:'DIY',lightId:'demo-left',type:'devices.capabilities.diy_color_setting',instance:'diyScene',value:1}];await post('state',uploaded);const blocked=await post('scenes/apply',{sceneId:'scene'});assert.equal(blocked.status,400);assert.match((await blocked.json()).error,/reversal/);
    assert.equal(lan.calls.length,0,'No network traffic during demo, photo or persistence work');
  }finally{await app.close();}
});
