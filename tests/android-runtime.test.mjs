import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../public/engine.mjs';
test('Android adapter preserves the API contract, validates settings and exports via the native picker',async()=>{
  let androidClass=false;const requests=[];
  globalThis.document={body:{classList:{add(name){androidClass=name==='android';}}}};
  globalThis.window={KodeeNative:{request(id,route,json){requests.push({id,route,input:JSON.parse(json)});queueMicrotask(()=>window.KodeeAndroidReply(id,JSON.stringify(route==='state'?JSON.parse(json):{ok:true}),null));}}};
  try{
    const runtime=await import('../public/runtime.mjs?native-test');assert.equal(runtime.isAndroid,true);assert.equal(androidClass,true);
    const state=initialState();const stored=await runtime.callApi('state',state);assert.deepEqual(stored,state);assert.equal(stored.lights[0].reversed,true);
    const bad=initialState();bad.lights[0].segments=0;await assert.rejects(()=>runtime.callApi('state',bad),/Segments/);assert.equal(requests.length,1);
    await runtime.callApi('discover',{});assert.equal(requests.at(-1).route,'discover');
    await runtime.exportSetup({config:state,images:[]});assert.equal(requests.at(-1).route,'export');assert.equal(requests.at(-1).input.name,'kodee-setup.json');assert.deepEqual(JSON.parse(requests.at(-1).input.data).config,state);
    window.KodeeNative.request=(id)=>queueMicrotask(()=>window.KodeeAndroidReply(id,null,'Local-network permission denied.'));
    await assert.rejects(()=>runtime.callApi('discover',{}),/permission denied/);
  }finally{delete globalThis.window;delete globalThis.document;}
});
