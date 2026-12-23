import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,validateState,defaultSetup} from '../public/engine.mjs';
import {shouldStartSetup,addSetupLights,applyCenterFedSetup,isLightingDevice} from '../public/setup-model.mjs';
import {identifyLight} from '../lib/identify.mjs';
const devices=[{ip:'10.0.0.20',model:'H6173',device:'AA:BB:01'},{ip:'10.0.0.21',model:'H6173',device:'AA:BB:02'}];
test('first launch opens guidance, older setups migrate, and configured users can opt in',()=>{
  const state=initialState();assert.equal(shouldStartSetup(state),true);delete state.setup;assert.deepEqual(validateState(state).setup,defaultSetup());
  state.lights[0].transport='lan';state.lights[0].ip='10.0.0.20';assert.equal(shouldStartSetup(state),false);
  state.setup={...defaultSetup(),started:true,step:1};assert.equal(shouldStartSetup(state),false,'saved lights must not reopen discovery');
  state.setup.dismissed=true;assert.equal(shouldStartSetup(state),false);state.setup.dismissed=false;state.setup.completed=true;assert.equal(shouldStartSetup(state),false);
});
test('discovered lights connect without typed addresses and preserve photo mappings and device orientation',()=>{
  const state=initialState(),photoId='11111111-1111-4111-8111-111111111111';state.photos=[{id:photoId,file:photoId+'.jpg',name:'Outside',placements:[{lightId:'demo-left',points:[[.5,.5],[.1,.5]]}]}];state.activePhoto=photoId;
  const connected=addSetupLights(state,devices,devices.map(d=>d.ip));
  assert.equal(state.lights[0].transport,'demo','input state is not mutated');
  assert.equal(connected.lights[0].ip,'10.0.0.20');assert.equal(connected.lights[0].reversed,true);assert.equal(connected.lights[0].transport,'lan');
  assert.equal(connected.setup.step,3);assert.equal(connected.setup.lanEnabled,true);assert.equal(connected.photos[0].placements[0].lightId,connected.setup.lightIds[0]);
  assert.ok(connected.groups.find(g=>g.id===connected.setup.groupId).members.every(id=>connected.lights.find(l=>l.id===id).transport==='lan'));
  const resumed=validateState(JSON.parse(JSON.stringify(connected)));assert.equal(resumed.setup.step,3);assert.equal(shouldStartSetup(resumed),true);
});
test('selection, rediscovery and center-fed layout do not duplicate physical lights or lose directions',()=>{
  const one=addSetupLights(initialState(),devices,[devices[0].ip]);assert.equal(one.setup.lightIds.length,1);assert.equal(one.groups[0].members.length,1);
  assert.throws(()=>addSetupLights(initialState(),devices,[]),/at least one/);
  let two=addSetupLights(initialState(),devices,devices.map(d=>d.ip));two=applyCenterFedSetup(two);
  const originalIds=[...two.setup.lightIds];assert.equal(two.lights.find(l=>l.id===originalIds[0]).reversed,true);assert.equal(two.lights.find(l=>l.id===originalIds[1]).reversed,false);
  const swapped=applyCenterFedSetup(two,true);assert.deepEqual(swapped.setup.lightIds,[...originalIds].reverse());assert.equal(swapped.lights.find(l=>l.id===originalIds[1]).reversed,true);assert.equal(swapped.lights.find(l=>l.id===originalIds[0]).reversed,false);
  const changedIp=addSetupLights(swapped,[{...devices[0],ip:'10.0.0.33'}],['10.0.0.33']);assert.equal(changedIp.lights.length,2);assert.equal(changedIp.lights.find(l=>l.device===devices[0].device).reversed,false);
});
test('guided setup filters non-light families and rejects invalid saved progress',()=>{
  assert.equal(isLightingDevice({model:'H6173'}),true);assert.equal(isLightingDevice({model:'H705A'}),true);assert.equal(isLightingDevice({model:'H5080'}),false);assert.equal(isLightingDevice({model:'H7130'}),false);
  assert.throws(()=>addSetupLights(initialState(),[{model:'H7130',ip:'10.0.0.30'}],['10.0.0.30']),/recognized/);
  const state=initialState();state.setup.step=99;assert.throws(()=>validateState(state),/setup progress/);
});
test('identify blinks only power and restores the previous setting, including after failure',async()=>{
  for(const onOff of [0,1,true,false]){const calls=[],lan={status:async()=>({onOff}),send:async(ip,cmd,data)=>calls.push({ip,cmd,...data})};await identifyLight(lan,'10.0.0.20',async()=>{});assert.equal(calls.at(-1).value,onOff?1:0);assert.ok(calls.every(c=>c.cmd==='turn'));}
  const calls=[];let n=0;const failed={status:async()=>({onOff:1}),send:async(ip,cmd,data)=>{calls.push(data.value);if(++n===2)throw Error('temporary failure');}};await assert.rejects(()=>identifyLight(failed,'10.0.0.20',async()=>{}),/temporary/);assert.equal(calls.at(-1),1);
  const unreadable={status:async()=>({}),send:async()=>{throw Error('must not send');}};await assert.rejects(()=>identifyLight(unreadable,'10.0.0.20',async()=>{}),/power setting/);
});
