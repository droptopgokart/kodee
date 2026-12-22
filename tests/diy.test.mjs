import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {validateState,initialState} from '../public/engine.mjs';
import {mergeImportedScenes,planDiyLook} from '../public/diy-model.mjs';
import {playDiyLook} from '../lib/diy-looks.mjs';
import {Store} from '../lib/store.mjs';
import {createApp} from '../server.mjs';
import {diyFixture,importedDiy} from './diy-fixture.mjs';

test('DIY pairs migrate, persist, and select direction at play time independently for each light',async()=>{
  const old=initialState();delete old.diyLooks;assert.deepEqual(validateState(old).diyLooks,[]);
  const state=diyFixture(),dir=await mkdtemp(path.join(tmpdir(),'kodee-diy-')),store=new Store(dir);await store.save(state);const restored=await new Store(dir).load();assert.deepEqual(restored.diyLooks,state.diyLooks);
  assert.deepEqual(planDiyLook(restored,'holiday').map(p=>p.scene.name),['Holiday counterclockwise','Holiday clockwise']);restored.lights[0].reversed=false;restored.lights[1].reversed=true;
  assert.deepEqual(planDiyLook(restored,'holiday').map(p=>p.scene.name),['Holiday clockwise','Holiday counterclockwise']);assert.equal(restored.diyLooks[0].bindings[0].reverseSceneId,state.diyLooks[0].bindings[0].reverseSceneId);
  const duplicate=structuredClone(state);duplicate.diyLooks[0].bindings.push(duplicate.diyLooks[0].bindings[0]);assert.throws(()=>validateState(duplicate),/assignments|versions/);
});
test('DIY import preserves control identity across renamed and reordered results but never across relinked devices',()=>{
  const state=diyFixture(),light=state.lights[0],previous=state.scenes.filter(s=>s.lightId===light.id),imported=importedDiy(light).reverse();imported[0].name='Changed name';
  state.scenes=mergeImportedScenes(state,light,'diy',imported);assert.equal(planDiyLook(state,'holiday')[0].scene.id,previous[1].id);assert.equal(planDiyLook(state,'holiday')[0].scene.name,'Changed name');
  state.scenes=mergeImportedScenes(state,light,'diy',imported.slice(1));assert.throws(()=>planDiyLook(state,'holiday'),/Import and choose/);
  const swapped=diyFixture();swapped.lights[0].device='OTHER';assert.throws(()=>planDiyLook(swapped,'holiday'),/different light/);
});
test('DIY playback validates the entire group before stopping playback or issuing any command',async()=>{
  for(const mutate of [s=>s.diyLooks[0].bindings.pop(),s=>s.scenes.pop(),s=>s.lights[1].device=s.lights[0].device,s=>s.lights[1].transport='demo',s=>s.scenes[0].instance='lightScene',s=>{s.diyLooks[0].bindings[0].reverseSceneId=s.diyLooks[0].bindings[1].reverseSceneId;},s=>{s.scenes[1].value=s.scenes[0].value;}]){
    const state=diyFixture();mutate(state);let calls=0,stops=0;await assert.rejects(()=>playDiyLook(state,'holiday',{key:'fake',async applyScene(){calls++;}},async()=>stops++));assert.equal(calls,0);assert.equal(stops,0);
  }
  let calls=0;await assert.rejects(()=>playDiyLook(diyFixture(),'holiday',{key:'',async applyScene(){calls++;}},async()=>calls++),/API key/);assert.equal(calls,0);
});
test('DIY results report partial failures without claiming the whole group succeeded',async()=>{
  const sent=[],result=await playDiyLook(diyFixture(),'holiday',{key:'fake',async applyScene(light,scene){sent.push(scene.name);if(light.id==='demo-right')throw Error('Govee rate limit');}},async()=>{});
  assert.deepEqual(sent,['Holiday counterclockwise','Holiday clockwise']);assert.equal(result.results[0].sent,true);assert.equal(result.results[1].sent,false);assert.match(result.results[1].error,/rate limit/);
});
test('HTTP DIY workflow imports per-device versions, retains pairings on refresh, restores backups, and rejects stale mappings',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'kodee-diy-http-')),calls=[],cloud={key:'fixture',async scenes(light){return importedDiy(light);},async applyScene(light,scene){calls.push([light.id,scene.value]);}};
  const app=await createApp({dataDirectory:dir,lan:{close(){}},cloud});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${app.server.address().port}/api/`,post=async(route,data)=>{const response=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:response.status,data:await response.json()};};
  try{
    for(const file of await readdir(new URL('../public/',import.meta.url))){const response=await fetch(base.replace('/api/','/')+file);assert.equal(response.status,200,`Missing app asset: ${file}`);}
    const state=diyFixture();assert.equal((await post('state',state)).status,200);const refreshed=await post('scenes/import',{lightId:'demo-left',kind:'diy'});assert.equal(refreshed.status,200);assert.deepEqual(refreshed.data.state.diyLooks,state.diyLooks);assert.equal((await post('diy/play',{lookId:'holiday'})).status,200);assert.deepEqual(calls,[['demo-left',101],['demo-right',100]]);
    const backup=await post('backup',{});assert.equal((await post('restore',backup.data)).status,200);const stale=refreshed.data.state;stale.scenes=[];await post('state',stale);assert.equal((await post('diy/play',{lookId:'holiday'})).status,400);assert.equal(calls.length,2);
  }finally{await app.close();}
});
