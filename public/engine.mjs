import {validateDiyLooks} from './diy-model.mjs';
export const PATTERNS = [
  ['chase', 'Color chase', 'A ribbon of color in motion'],
  ['rainbow', 'Rainbow flow', 'The full spectrum, edge to edge'],
  ['comet', 'Comet', 'A bright head and a soft trailing glow'],
  ['wave', 'Ocean wave', 'Slow waves through your palette'],
  ['gradient', 'Gradient drift', 'Soft colors that melt together'],
  ['theater', 'Theater chase', 'Dancing dots with a classic rhythm'],
  ['candy', 'Candy cane', 'Bold alternating holiday bands'],
  ['twinkle', 'Starlight', 'Gentle, scattered points of light'],
  ['fire', 'Firelight', 'Warm, flickering embers'],
  ['aurora', 'Aurora', 'Layers of luminous color'],
  ['meteor', 'Meteor shower', 'Multiple trails sweeping past'],
  ['pulse', 'Breathe', 'The whole roofline takes a breath'],
  ['solid', 'Solid color', 'One quiet, continuous color'],
  ['alternating', 'Color steps', 'Your palette in repeating blocks'],
  ['sparkle', 'Sparkle chase', 'A flowing ribbon with bright accents'],
  ['scanner', 'Scanner', 'A beam that sweeps back and forth']
].map(([id,name,description])=>({id,name,description}));
export const PALETTES = {
  'Northern lights':['#6cf5b1','#21bfff','#9664ff'],
  'Christmas':['#ef3340','#f9f2db','#1cb96b'],
  'Candy shop':['#ff648e','#ffc862','#ad88ff'],
  'Ocean':['#0655b9','#19bde3','#83f5d0'],
  'Sunset':['#ff513d','#ffad55','#ad4bca'],
  'Halloween':['#ff7800','#8a31df','#b7f82d'],
  'Warm white':['#ffdba3','#fff3d6'],
  'Patriotic':['#e93441','#ffffff','#2978e8']
};
export const DEFAULT_EFFECT = {pattern:'chase',colors:PALETTES['Northern lights'],brightness:70,speed:35,width:18,direction:1};
export function defaultSetup(){return {version:1,step:0,started:false,completed:false,dismissed:false,lanEnabled:false,lightIds:[],groupId:null};}
export function initialState(){return {version:1,lights:[
  {id:'demo-left',name:'Left soffit',model:'Not connected',ip:'',segments:30,reversed:true,transport:'demo'},
  {id:'demo-right',name:'Right soffit',model:'Not connected',ip:'',segments:30,reversed:false,transport:'demo'}
],groups:[{id:'front',name:'Front soffit',members:['demo-left','demo-right'],layout:'continuous'}],selectedGroup:'front',selectedLightId:null,effect:structuredClone(DEFAULT_EFFECT),presets:[],scenes:[],diyLooks:[],photos:[],activePhoto:null,setup:defaultSetup()};}
export function validateState(input){
  const s=structuredClone(input);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=100;
  check(s?.version===1,'Unsupported file version.');
  check(Array.isArray(s.lights)&&s.lights.length<=50,'Use up to 50 lights.');
  check(Array.isArray(s.groups)&&s.groups.length>0&&s.groups.length<=30,'Keep between 1 and 30 groups.');
  const ids=new Set();
  for(const l of s.lights){
    check(label(l.id)&&!ids.has(l.id),'Every light needs a unique ID.');ids.add(l.id);
    check(label(l.name)&&typeof l.model==='string'&&l.model.length<=100,'Give each light a name and model.');
    check(Number.isInteger(l.segments)&&l.segments>=1&&l.segments<=200,'Segments must be between 1 and 200.');
    check(typeof l.reversed==='boolean','Light direction must be true or false.');
    check(['demo','lan','dreamview','catalog'].includes(l.transport),'Unknown light connection.');
    check(typeof l.ip==='string','IP address must be text.');
    if(['lan','dreamview'].includes(l.transport))check(isPrivateIP(l.ip),'Use a private IPv4 address on your local network.');
    if(l.transport==='dreamview')check(l.streamingConfirmed===true,'Confirm DreamView support before enabling streaming.');
  }
  const real=s.lights.filter(l=>['lan','dreamview'].includes(l.transport));
  check(new Set(real.map(l=>l.ip)).size===real.length,'The same physical light cannot have two entries.');
  const groups=new Set();
  for(const g of s.groups){
    check(label(g.id)&&!groups.has(g.id)&&label(g.name),'Each group needs a unique ID and a name.');groups.add(g.id);
    check(['continuous','outward','inward','mirror'].includes(g.layout),'Unknown group layout.');
    check(Array.isArray(g.members)&&g.members.length<=50&&g.members.every(id=>ids.has(id))&&new Set(g.members).size===g.members.length,'Group members must refer to unique, existing lights.');
  }
  check(groups.has(s.selectedGroup),'Select an existing group.');
  s.selectedLightId??=null;check(s.selectedLightId===null||typeof s.selectedLightId==='string','Invalid selected light.');if(!ids.has(s.selectedLightId))s.selectedLightId=null;
  s.effect=validateEffect(s.effect);
  check(Array.isArray(s.presets)&&s.presets.length<=100,'Use up to 100 saved patterns.');
  for(const p of s.presets){check(label(p.id)&&label(p.name),'Invalid preset.');p.effect=validateEffect(p.effect);}
  check(Array.isArray(s.scenes)&&s.scenes.length<=3000,'Invalid scene library.');
  for(const scene of s.scenes)check(label(scene.id)&&label(scene.name)&&label(scene.lightId)&&typeof scene.type==='string'&&['lightScene','diyScene'].includes(scene.instance)&&scene.value!==undefined,'Invalid Govee scene.');
  validateDiyLooks(s);
  s.photos??=[];s.activePhoto??=null;
  check(Array.isArray(s.photos)&&s.photos.length<=12,'Use up to 12 photo spaces.');
  const photoIds=new Set();
  for(const photo of s.photos){
    check(/^[a-f0-9-]{36}$/.test(photo.id)&&!photoIds.has(photo.id)&&label(photo.name),'Each photo needs a name and a unique ID.');photoIds.add(photo.id);
    check(new RegExp('^'+photo.id+'\\.(jpg|png|webp)$').test(photo.file),'Invalid photo file.');
    check(Array.isArray(photo.placements)&&photo.placements.length<=50,'Invalid photo placements.');
    const placed=new Set();
    for(const p of photo.placements){
      check(ids.has(p.lightId)&&!placed.has(p.lightId),'Each light can have one path in each photo.');placed.add(p.lightId);
      check(Array.isArray(p.points)&&p.points.length>=2&&p.points.length<=40&&p.points.every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>=0&&n<=1)),'Light paths need 2–40 points inside the photo.');
    }
  }
  check(s.activePhoto===null||photoIds.has(s.activePhoto),'Select an existing photo.');
  s.setup??=defaultSetup();
  check(s.setup.version===1&&Number.isInteger(s.setup.step)&&s.setup.step>=0&&s.setup.step<=4,'Invalid setup progress.');
  for(const key of ['started','completed','dismissed','lanEnabled'])check(typeof s.setup[key]==='boolean','Invalid setup progress.');
  check(Array.isArray(s.setup.lightIds)&&s.setup.lightIds.length<=50&&s.setup.lightIds.every(id=>typeof id==='string'),'Invalid setup light list.');
  s.setup.lightIds=[...new Set(s.setup.lightIds)].filter(id=>ids.has(id));
  check(s.setup.groupId===null||typeof s.setup.groupId==='string','Invalid setup group.');
  if(!groups.has(s.setup.groupId))s.setup.groupId=null;
  return s;
}
export function validateEffect(e){
  if(!e||!PATTERNS.some(p=>p.id===e.pattern))throw Error('Choose an available pattern.');
  if(!Array.isArray(e.colors)||e.colors.length<1||e.colors.length>8||!e.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c)))throw Error('Use 1–8 hex colors.');
  for(const key of ['brightness','speed','width'])if(!Number.isFinite(e[key])||e[key]<1||e[key]>100)throw Error(`${key} must be between 1 and 100.`);
  if(![1,-1].includes(e.direction))throw Error('Invalid effect direction.');
  return structuredClone(e);
}
export function isPrivateIP(ip){
  const a=ip.split('.');if(a.length!==4||a.some(x=>!/^\d{1,3}$/.test(x)||+x>255))return false;
  const [a0,b,,d]=a.map(Number);return d!==255&&d!==0&&(a0===10||(a0===172&&b>=16&&b<=31)||(a0===192&&b===168));
}
const mod=(a,b=1)=>((a%b)+b)%b;
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const hsv=h=>{let k=n=>mod(n+h*6,6);return [5,3,1].map(n=>255*(1-Math.max(0,Math.min(k(n),4-k(n),1))));};
function palette(colors,x,blend=true){const q=mod(x)*colors.length,i=Math.floor(q);return blend?mix(colors[i],colors[(i+1)%colors.length],q-i):colors[i];}
export function sample(effect,x,time){
  const colors=effect.colors.map(rgb),phase=time*(0.025+effect.speed/110)*effect.direction;
  const w=0.015+effect.width/180,travel=mod(x-phase),ribbon=mod(x/w-phase),c=palette(colors,ribbon,false);
  let color=c,level=1;
  switch(effect.pattern){
    case 'solid':color=colors[0];break;
    case 'rainbow':color=hsv(mod(x-phase));break;
    case 'gradient':color=palette(colors,x-phase);break;
    case 'chase':color=palette(colors,ribbon,false);break;
    case 'alternating':color=palette(colors,x/w,false);break;
    case 'candy':color=palette(colors,ribbon,false);break;
    case 'wave':color=palette(colors,x*1.5-phase);level=0.25+0.75*(0.5+0.5*Math.sin((x/w-phase)*Math.PI*2));break;
    case 'comet':color=palette(colors,phase/2);level=travel<w?Math.pow(1-travel/w,2):0.025;break;
    case 'meteor':color=palette(colors,x*3-phase);level=Math.pow(Math.max(0,1-mod(x*3-phase)/Math.min(.9,w*3)),2)+.02;break;
    case 'theater':level=mod(x/w-phase)<.3?1:.025;break;
    case 'twinkle':color=palette(colors,x*2);level=.04+.96*Math.pow(Math.max(0,Math.sin(x*239.13+phase*3)*Math.cos(x*127.33-phase)),8);break;
    case 'fire':color=mix([255,35,0],[255,192,38],.5+.5*Math.sin(x*19+phase*3));level=.2+.8*(.5+.5*Math.sin(x*75-phase*11)*Math.cos(x*27+phase*4));break;
    case 'aurora':color=palette(colors,x*.7-phase*.3+Math.sin(x*9+phase)*.12);level=.3+.7*(.5+.5*Math.sin(x*11-phase*2));break;
    case 'pulse':color=palette(colors,phase*.15);level=.12+.88*(.5+.5*Math.sin(phase*Math.PI*2));break;
    case 'sparkle':color=palette(colors,x-phase);if(Math.sin(x*133+phase*11)>.97)color=[255,255,255];break;
    case 'scanner':color=colors[0];level=Math.max(.025,1-Math.abs(x-(.5+.5*Math.sin(phase*2)))/w);break;
  }
  return color.map(v=>Math.round(Math.min(255,Math.max(0,v*level*effect.brightness/100))));
}
// Group membership is physical left-to-right. Orientation is always applied LAST,
// so every renderer (including future effects) inherits the same device mapping.
export function renderGroup(state,groupId,time){
  const group=state.groups.find(g=>g.id===groupId);if(!group)throw Error('Group not found.');
  const lights=group.members.map(id=>state.lights.find(l=>l.id===id));
  const total=lights.reduce((n,l)=>n+l.segments,0);let offset=0;
  return lights.map(light=>{
    const positions=Array.from({length:light.segments},(_,i)=>(offset+i)/Math.max(1,total-1));
    const physical=positions.map((x,i)=>{
      if(group.layout==='mirror')x=i/Math.max(1,light.segments-1);
      if(group.layout==='outward')x=Math.abs(2*x-1);
      if(group.layout==='inward')x=1-Math.abs(2*x-1);
      return sample(state.effect,x,time);
    });
    offset+=light.segments;
    return {lightId:light.id,physical,pixels:light.reversed?[...physical].reverse():[...physical]};
  });
}
