import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {initialState,validateState} from '../public/engine.mjs';
import {isLightingDevice,addSetupLights} from '../public/setup-model.mjs';
import {deviceKind,discoveryInventory,addDiscoveredLight} from '../public/discovery-model.mjs';
import {Store} from '../lib/store.mjs';
import {createApp} from '../server.mjs';

test('discovery includes newer light families and unknown future SKUs without hiding non-LAN lights',()=>{
  for(const model of ['H6176','H8050','H3010','H1630','H1A44','H9999'])assert.equal(isLightingDevice({model}),true,model);
  assert.equal(deviceKind({model:'H9999'}),'unknown');assert.equal(deviceKind({model:'H7130'}),'other');assert.equal(deviceKind({model:'H7130',type:'devices.types.light'}),'light');
  const state=addSetupLights(initialState(),[{model:'H3010',ip:'10.0.0.20',device:'AA'}],['10.0.0.20']);assert.equal(state.lights[0].model,'H3010');
  const rows=discoveryInventory({cloud:[{device:'new',sku:'NEW_MODEL',type:'devices.types.light',deviceName:'New floor lamp'},{device:'heater',sku:'H7130',type:'devices.types.heater'}],ble:[{address:'AA:BB',name:'Govee_H6005_AABB',model:'H6005'}]});assert.equal(rows.length,3);assert.equal(rows[0].kind,'light');assert.equal(rows[0].ip,'');assert.equal(rows[1].kind,'other');assert.equal(rows[2].kind,'light');
});
test('LAN/account exact device identities merge, while matching names and Bluetooth suffixes never merge unrelated devices',()=>{
  const rows=discoveryInventory({lan:[{device:'AA:BB:01',ip:'10.0.0.20',model:'H6176'}],cloud:[{device:'aa-bb-01',sku:'H6176',deviceName:'Front soffit',type:'devices.types.light'},{device:'different',sku:'H6176',deviceName:'Front soffit',type:'devices.types.light'}],ble:[{address:'00:AA:BB:01',name:'Govee_H6176_BB01',model:'H6176'}]});
  assert.equal(rows.length,3);assert.deepEqual(rows[0].sources,['lan','cloud']);assert.equal(rows[0].name,'Front soffit');assert.equal(rows[0].ip,'10.0.0.20');
});
test('account/Bluetooth sightings persist for photos without fabricated LAN addresses, and upgrade without losing orientation or identity',async()=>{
  const row=discoveryInventory({cloud:[{device:'aa-bb-01',sku:'H8050',deviceName:'Porch lights',type:'devices.types.light'}]})[0],initial=initialState();let state=addDiscoveredLight(initial,row);const id=state.lights[0].id;
  assert.equal(state.lights[0].transport,'catalog');assert.equal(state.lights[0].ip,'');assert.equal(state.lights[0].reversed,true);assert.equal(state.lights[0].name,'Porch lights');assert.deepEqual(state.groups[0].members,[id]);
  const photoId='11111111-1111-4111-8111-111111111111';state.photos=[{id:photoId,file:photoId+'.jpg',name:'Outside',placements:[{lightId:id,points:[[0,.5],[1,.5]]}]}];state.activePhoto=photoId;
  const dir=await mkdtemp(path.join(tmpdir(),'kodee-discovery-')),store=new Store(dir);await store.save(state);state=await new Store(dir).load();const upgraded=addDiscoveredLight(state,discoveryInventory({lan:[{device:'AA:BB:01',model:'H8050',ip:'10.0.0.33'}]})[0]);assert.equal(upgraded.lights[0].id,id);assert.equal(upgraded.lights[0].reversed,true);assert.equal(upgraded.lights[0].name,'Porch lights');assert.equal(upgraded.lights[0].transport,'lan');assert.equal(upgraded.photos[0].placements[0].lightId,id);
  const bt=addDiscoveredLight(initialState(),discoveryInventory({ble:[{name:'Govee_H6005_1234',model:'H6005',address:'AA:BB:CC:DD:EE:FF'}]})[0]);assert.equal(bt.lights[0].transport,'catalog');assert.equal(bt.lights[0].bluetoothAddress,'AA:BB:CC:DD:EE:FF');assert.throws(()=>addDiscoveredLight(initialState(),{...row,kind:'other'}),/not a light/);
  const invalid=structuredClone(bt);invalid.lights[0].transport='lan';assert.throws(()=>validateState(invalid),/IPv4/);
});
test('catalog-only lights cannot cause partial LAN power/color/identify commands in mixed groups',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'kodee-catalog-')),calls=[],lan={async send(){calls.push('send');},async status(){calls.push('status');return {onOff:1};},close(){}},app=await createApp({dataDirectory:dir,lan});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${app.server.address().port}/api/`,post=(route,data)=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  try{const state=initialState();Object.assign(state.lights[0],{transport:'lan',ip:'10.0.0.20'});Object.assign(state.lights[1],{transport:'catalog',device:'cloud'});assert.equal((await post('state',state)).status,200);for(const [route,data] of [['power',{groupId:'front',on:true}],['solid',{groupId:'front',color:'#ffffff'}],['identify',{lightId:'demo-right'}],['light/status',{lightId:'demo-right'}],['play',{groupId:'front'}]])assert.equal((await post(route,data)).status,400,route);assert.deepEqual(calls,[]);}finally{await app.close();}
});
