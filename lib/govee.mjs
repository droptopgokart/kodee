import dgram from 'node:dgram';
import {EventEmitter} from 'node:events';
import {networkInterfaces} from 'node:os';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {isPrivateIP} from '../public/engine.mjs';

// Experimental DreamView V1 wire format. Protocol reference: LedFx's Govee
// device implementation (see REFERENCES.md). No model is enabled by discovery.
export function dreamviewFrame(pixels){
  if(!Array.isArray(pixels)||pixels.length<1||pixels.length>200)throw Error('DreamView needs 1–200 segments.');
  const packet=Buffer.from([0xbb,0x00,0xfa,0xb0,0x00,pixels.length,...pixels.flat(),0]);
  packet[packet.length-1]=packet.subarray(0,-1).reduce((n,b)=>n^b,0);
  return {msg:{cmd:'razer',data:{pt:packet.toString('base64')}}};
}
export class GoveeLan extends EventEmitter{
  socket=null; opening=null; found=new Map();
  async open(){
    if(this.opening)return this.opening;
    this.opening=new Promise((resolve,reject)=>{
      const socket=dgram.createSocket({type:'udp4',reuseAddr:true});this.socket=socket;
      const fail=e=>{socket.close();this.socket=null;this.opening=null;reject(Error(`Cannot listen on UDP 4002: ${e.message}. Close other Govee controllers and try again.`));};
      socket.once('error',fail);
      socket.on('message',(bytes,remote)=>{
        try{
          if(!isPrivateIP(remote.address))return;
          const {msg}=JSON.parse(bytes.toString());if(!msg?.data)return;
          if(msg.cmd==='scan')this.found.set(remote.address,{ip:remote.address,device:msg.data.device,model:msg.data.sku||'Unknown',lastSeen:Date.now()});
          this.emit('reply',{ip:remote.address,cmd:msg.cmd,data:msg.data});
        }catch{/* Ignore unrelated or malformed multicast messages. */}
      });
      socket.bind(4002,'0.0.0.0',()=>{
        socket.removeListener('error',fail);
        socket.on('error',e=>this.emit('transportError',e));
        socket.setMulticastTTL(1);resolve();
      });
    });
    return this.opening;
  }
  async send(ip,cmd,data={},port=4003){
    if(ip!=='239.255.255.250'&&!isPrivateIP(ip))throw Error('Use a private LAN IPv4 address.');
    await this.open();const bytes=Buffer.from(JSON.stringify({msg:{cmd,data}}));
    await new Promise((resolve,reject)=>this.socket.send(bytes,port,ip,e=>e?reject(e):resolve()));
  }
  async scan(){
    await this.open();this.found.clear();
    const interfaces=Object.values(networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal&&isPrivateIP(n.address));
    const errors=[];
    for(const net of interfaces){try{this.socket.setMulticastInterface(net.address);await this.send('239.255.255.250','scan',{account_topic:'reserve'},4001);}catch(e){errors.push(e.message);}}
    if(!interfaces.length)throw Error('No local network interface found. Connect to the same Wi-Fi as the lights.');
    if(errors.length===interfaces.length)throw Error(errors.join(' '));
    await delay(2000);return [...this.found.values()];
  }
  async status(ip){
    await this.open();
    return new Promise((resolve,reject)=>{
      const cleanup=()=>{clearTimeout(timeout);this.off('reply',listener);};
      const listener=reply=>{if(reply.ip===ip&&reply.cmd==='devStatus'){cleanup();resolve(reply.data);}};
      const timeout=setTimeout(()=>{cleanup();reject(Error(`No status reply from ${ip}. Check LAN Control, Wi-Fi and the firewall.`));},1800);
      this.on('reply',listener);this.send(ip,'devStatus').catch(e=>{cleanup();reject(e);});
    });
  }
  async streamOn(ip){await this.send(ip,'turn',{value:1});await delay(100);await this.send(ip,'brightness',{value:100});await delay(100);await this.send(ip,'razer',{pt:'uwABsQEK'});}
  async frame(ip,pixels){const packet=dreamviewFrame(pixels);await this.send(ip,packet.msg.cmd,packet.msg.data);}
  async streamOff(ip){await this.send(ip,'razer',{pt:'uwABsQAL'});}
  close(){this.socket?.close();this.socket=null;this.opening=null;}
}
export class GoveeCloud{
  constructor(key='',request=fetch){this.key=key;this.request=request;this.waitUntil=0;this.controlChain=Promise.resolve();this.nextControlAt=0;this.deviceControlAt=new Map();}
  async call(path,payload){
    if(!this.key)throw Error('Enter your neighbor’s Govee API key in Connections first.');
    if(Date.now()<this.waitUntil)throw Error(`Govee asked us to wait. Try again in ${Math.ceil((this.waitUntil-Date.now())/1000)} seconds.`);
    const response=await this.request(`https://openapi.api.govee.com/router/api/v1/${path}`,{
      method:payload?'POST':'GET',headers:{'Content-Type':'application/json','Govee-API-Key':this.key},
      ...(payload?{body:JSON.stringify({requestId:randomUUID(),payload})}:{}),signal:AbortSignal.timeout(12000)
    });
    if(response.status===429){const seconds=Number(response.headers.get('retry-after'));this.waitUntil=Date.now()+(Number.isFinite(seconds)&&seconds>0?seconds:60)*1000;throw Error('Govee rate limit reached. Waiting before accepting more cloud commands.');}
    if(!response.ok)throw Error(`Govee returned HTTP ${response.status}. Check the API key and try again.`);
    const data=await response.json();if(data.code!==200)throw Error(`Govee declined the request (code ${data.code??'unknown'}).`);
    return data;
  }
  async devices(){return (await this.call('user/devices')).data||[];}
  async scenes(light,kind){
    const data=await this.call(`device/${kind==='diy'?'diy-scenes':'scenes'}`,{sku:light.model,device:light.device});
    return (data.payload?.capabilities||[]).flatMap(c=>(c.parameters?.options||[]).map(o=>({id:randomUUID(),lightId:light.id,name:o.name,type:c.type,instance:c.instance,value:o.value})));
  }
  async applyScene(light,scene){
    const next=this.controlChain.catch(()=>{}).then(async()=>{const wait=Math.max(this.nextControlAt,this.deviceControlAt.get(light.device)||0)-Date.now();if(wait>0)await delay(wait);const now=Date.now();this.nextControlAt=now+110;this.deviceControlAt.set(light.device,now+550);return this.call('device/control',{sku:light.model,device:light.device,capability:{type:scene.type,instance:scene.instance,value:scene.value}});});this.controlChain=next;return next;
  }
}
