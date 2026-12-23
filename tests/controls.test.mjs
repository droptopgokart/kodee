import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createApp} from '../server.mjs';
import {initialState,validateState,renderGroup} from '../public/engine.mjs';
import {controlPayload,controlView} from '../public/control-model.mjs';
import {savedDevice,refreshSavedConnections} from '../public/discovery-model.mjs';
test('individual selection has an independent preview without adding fake saved groups, and survives migration',()=>{
  const state=initialState();state.selectedLightId='demo-right';const view=controlView(state);assert.deepEqual(controlPayload(state),{lightId:'demo-right'});assert.equal(state.groups.length,1);assert.deepEqual(renderGroup(view,view.selectedGroup,1).map(f=>f.lightId),['demo-right']);
  const old=initialState();delete old.selectedLightId;assert.equal(validateState(old).selectedLightId,null);old.selectedLightId='removed';assert.equal(validateState(old).selectedLightId,null);assert.throws(()=>controlView(state,{lightId:'demo-right',groupId:'front'}),/one light/);
});
test('saved device refresh changes addresses only, keeps direction/names, and recognizes the device as already added',()=>{
  const state=initialState();Object.assign(state.lights[0],{transport:'lan',ip:'10.0.0.20',device:'AA:BB:01',name:'My left lamp'});const result=refreshSavedConnections(state,[{device:'aa-bb-01',ip:'10.0.0.88',model:'H6056'}]);assert.equal(result.count,1);assert.equal(result.state.lights[0].ip,'10.0.0.88');assert.equal(result.state.lights[0].name,'My left lamp');assert.equal(result.state.lights[0].reversed,true);assert.equal(savedDevice(result.state,{device:'AA:BB:01'}).id,'demo-left');assert.equal(result.state.lights.length,2);
});
test('Studio on/off, color and brightness target exactly the selected light or group, with validation before writes',async()=>{
  const directory=await mkdtemp(path.join(tmpdir(),'kodee-controls-')),calls=[],lan={async status(){return {onOff:1};},async send(ip,cmd,data){calls.push({ip,cmd,data});},async scan(){return [{device:'AA:01',model:'H6056',ip:'10.0.0.20'}];},close(){}},app=await createApp({dataDirectory:directory,lan});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${app.server.address().port}/api/`,post=(route,data)=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  try{const state=initialState();state.lights.forEach((l,i)=>Object.assign(l,{transport:'lan',ip:`10.0.0.${20+i}`,device:`AA:0${i+1}`}));state.selectedLightId='demo-right';assert.equal((await post('state',state)).status,200);assert.equal((await post('power',{lightId:'demo-right',on:true})).status,200);assert.deepEqual(calls.map(c=>c.ip),['10.0.0.21']);calls.length=0;
    assert.equal((await post('solid',{lightId:'demo-left',color:'#123456'})).status,200);assert.ok(calls.every(c=>c.ip==='10.0.0.20'));assert.deepEqual(calls.find(c=>c.cmd==='colorwc').data.color,{r:18,g:52,b:86});calls.length=0;
    assert.equal((await post('brightness',{value:42})).status,200);assert.deepEqual(calls,[{ip:'10.0.0.21',cmd:'brightness',data:{value:42}}]);calls.length=0;
    assert.equal((await post('brightness',{groupId:'front',value:80})).status,200);assert.deepEqual(calls.map(c=>c.ip),['10.0.0.20','10.0.0.21']);calls.length=0;
    for(const [route,data] of [['power',{lightId:'missing',on:true}],['solid',{lightId:'demo-right',groupId:'front',color:'#ffffff'}],['brightness',{lightId:'demo-right',value:0}],['brightness',{lightId:'demo-right',value:22.5}]])assert.equal((await post(route,data)).status,400);assert.equal(calls.length,0);
    lan.status=async ip=>{if(ip.endsWith('.21'))throw Error('offline');return {onOff:1};};assert.equal((await post('power',{groupId:'front',on:true})).status,400);assert.equal(calls.length,0,'an offline member must block writes to the whole group');
    const refreshed=await (await post('connections/refresh',{})).json();assert.equal(refreshed.devices.length,1);const stored=await (await fetch(base+'state')).json();assert.equal(stored.selectedLightId,'demo-right');
  }finally{await app.close();}
});
