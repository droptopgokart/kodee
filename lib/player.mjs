import {renderGroup} from '../public/engine.mjs';
export class Player{
  constructor(lan){this.lan=lan;this.active=null;this.timer=null;this.lastError=null;this.busy=null;this.lastFrames=[];this.startedAt=null;this.framesSent=0;}
  status(){return {running:!!this.active,groupId:this.active?.groupId??null,startedAt:this.startedAt,framesSent:this.framesSent,error:this.lastError,mode:this.active?.real.length?'LAN streaming · physical output unverified':'Preview only',frames:this.lastFrames};}
  async start(state,groupId){
    const group=state.groups.find(g=>g.id===groupId);if(!group?.members.length)throw Error('Add lights to this group first.');
    const lights=group.members.map(id=>state.lights.find(l=>l.id===id)),real=lights.filter(l=>l.transport!=='demo');
    const unsupported=real.filter(l=>l.transport!=='dreamview'||!l.streamingConfirmed);
    if(unsupported.length)throw Error(`${unsupported.map(l=>l.name).join(', ')}: basic LAN supports solid color and power only. Moving patterns need compatible DreamView streaming; model support must be verified in Connections.`);
    // Preflight the entire group before changing any physical light.
    for(const l of real)await this.lan.status(l.ip);
    await this.stop();const opened=[];
    try{for(const l of real){opened.push(l);await this.lan.streamOn(l.ip);}}
    catch(e){await Promise.allSettled(opened.map(l=>this.lan.streamOff(l.ip)));throw e;}
    this.active={state:structuredClone(state),groupId,real};this.startedAt=Date.now();this.framesSent=0;this.lastError=null;
    this.timer=setInterval(()=>{if(this.busy)return;this.busy=this.tick().catch(async e=>{this.lastError=e.message;clearInterval(this.timer);const real=this.active?.real||[];this.active=null;await Promise.allSettled(real.map(l=>this.lan.streamOff(l.ip)));}).finally(()=>{this.busy=null;});},50);
    return this.status();
  }
  async tick(){
    const a=this.active;if(!a)return;
    const frames=renderGroup(a.state,a.groupId,(Date.now()-this.startedAt)/1000);this.lastFrames=frames;
    await Promise.all(a.real.map(l=>this.lan.frame(l.ip,frames.find(f=>f.lightId===l.id).pixels)));this.framesSent++;
  }
  async stop(){
    clearInterval(this.timer);this.timer=null;const active=this.active;this.active=null;
    if(this.busy)await this.busy;
    if(active){const results=await Promise.allSettled(active.real.map(l=>this.lan.streamOff(l.ip)));const failed=results.find(r=>r.status==='rejected');if(failed)this.lastError=`Could not release streaming mode: ${failed.reason.message}`;}
    this.startedAt=null;return this.status();
  }
}
