import {renderGroup} from './engine.mjs';
// Points are normalized so placements survive window resizing and export/import.
export function pointAlong(points,t){
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
  const total=lengths.reduce((n,l)=>n+l,0);let distance=Math.max(0,Math.min(1,t))*total;
  for(let i=0;i<lengths.length;i++){if(distance<=lengths[i]||i===lengths.length-1){const f=lengths[i]?distance/lengths[i]:0;return [points[i][0]+(points[i+1][0]-points[i][0])*f,points[i][1]+(points[i+1][1]-points[i][1])*f];}distance-=lengths[i];}
  return points[0]||[0,0];
}
export function setupSpaces({getState,setState,markChanged,flushSave,api,toast,openDialog,showTab,escapeHTML:h}){
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  let image=null,imageId=null,drawing=null,points=[],hover=null,selectedLight=null,drag=null,errorImage=null;
  const photo=()=>getState().photos.find(p=>p.id===getState().activePhoto);
  const action=fn=>async e=>{try{await fn(e);}catch(error){toast(error.message,true);}};
  const nameDialog=(title,name,save)=>openDialog(`<h2>${h(title)}</h2><label class="field">Space name<input name="name" required maxlength="100" value="${h(name)}" autofocus></label>`,async fd=>{const value=String(fd.get('name')).trim();if(!value)throw Error('Enter a name.');await save(value);});
  async function upload(file){
    if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP photo.');if(file.size>25_000_000)throw Error('Choose a photo smaller than 25 MB.');
    if(getState().photos.length>=12)throw Error('Use up to 12 photo spaces.');
    const bitmap=await createImageBitmap(file);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    // Re-encoding strips photo metadata such as GPS tags before saving locally.
    const data=canvas.toDataURL('image/jpeg',.82),suggested=file.name.replace(/\.[^.]+$/,'').slice(0,100)||'My space';
    nameDialog('Name this photo space',suggested,async name=>{await flushSave();setState(await api('photos',{name,data}));render();toast('Photo added. Choose a light and draw its path.');});
  }
  for(const id of ['photoUpload','photoUploadEmpty'])$('#'+id).onchange=action(async e=>{const file=e.target.files[0];e.target.value='';await upload(file);});
  $$('.upload-label').forEach(label=>label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();label.querySelector('input').click();}});
  $('#photoSelect').onchange=e=>{getState().activePhoto=e.target.value;cancelDrawing();markChanged();};
  $('#spaceGroup').onchange=e=>{getState().selectedGroup=e.target.value;getState().selectedLightId=null;markChanged();};
  $('#spaceToStudio').onclick=()=>showTab('studio');
  $('#renameSpace').onclick=()=>nameDialog('Rename photo space',photo().name,async name=>{photo().name=name;markChanged();await flushSave();});
  $('#removeSpace').onclick=()=>{const p=photo();openDialog(`<h2>Remove ${h(p.name)}?</h2><p>This removes the photo and its placements from your workspace. Your lights, their saved directions and groups stay available.</p>`,async()=>{const s=getState();s.photos=s.photos.filter(x=>x.id!==p.id);s.activePhoto=s.photos[0]?.id||null;cancelDrawing();markChanged();await flushSave();});};
  $('#placementLight').onchange=e=>{selectedLight=e.target.value;};
  $('#startPath').onclick=()=>{if(!getState().lights.length)return toast('Add a light in Lights & groups first.',true);drawing=$('#placementLight').value;selectedLight=drawing;points=[];hover=null;updateDrawing();};
  function cancelDrawing(){drawing=null;points=[];hover=null;updateDrawing();}
  $('#cancelPath').onclick=cancelDrawing;
  $('#undoPoint').onclick=()=>{points.pop();updateDrawing();};
  $('#finishPath').onclick=()=>{
    if(points.length<2)return toast('Add at least two points: controller connection and far end.',true);
    const p=photo();p.placements=p.placements.filter(x=>x.lightId!==drawing);p.placements.push({lightId:drawing,points:structuredClone(points)});cancelDrawing();markChanged();toast('Light path saved. Set its flow direction beside the photo.');
  };
  $('#groupFromPhoto').onclick=()=>{const p=photo();if(!p?.placements.length)return toast('Place at least one light first.',true);nameDialog('Group the lights in this photo',p.name,async name=>{const s=getState(),members=[...p.placements].sort((a,b)=>Math.min(...a.points.map(v=>v[0]))-Math.min(...b.points.map(v=>v[0]))).map(p=>p.lightId),id=crypto.randomUUID();s.groups.push({id,name,members,layout:'continuous'});s.selectedGroup=id;s.selectedLightId=null;markChanged();await flushSave();toast('Group created. Check its left-to-right order in Lights & groups.');});};
  function updateDrawing(){
    $('#finishPath').hidden=!drawing;$('#undoPoint').hidden=!drawing;$('#cancelPath').hidden=!drawing;
    $('#finishPath').disabled=points.length<2;$('#undoPoint').disabled=!points.length;
    $('#photoHelp').textContent=drawing?`${getState().lights.find(l=>l.id===drawing)?.name}: ${points.length===0?'click the controller connection':points.length===1?'click the far end, or add points at corners':`${points.length} points · add more corners or save the path`}.`:'Click a path to select its light. Drag a numbered endpoint to adjust placement.';
    $('#photoCanvas').style.cursor=drawing?'crosshair':'default';
  }
  function render(){
    const s=getState(),p=photo();$('#spaceEmpty').hidden=!!p;$('#spaceEditor').hidden=!p;if(!p)return;
    $('#photoSelect').innerHTML=s.photos.map(x=>`<option value="${h(x.id)}">${h(x.name)}</option>`).join('');$('#photoSelect').value=p.id;
    $('#placementLight').innerHTML=s.lights.map(l=>`<option value="${h(l.id)}">${h(l.name)}</option>`).join('');if(s.lights.some(l=>l.id===selectedLight))$('#placementLight').value=selectedLight;else selectedLight=s.lights[0]?.id;
    $('#spaceGroup').innerHTML=s.groups.map(g=>`<option value="${h(g.id)}">${h(g.name)}</option>`).join('');$('#spaceGroup').value=s.selectedGroup;
    $('#placedLights').innerHTML=p.placements.length?p.placements.map((x,i)=>{const l=s.lights.find(l=>l.id===x.lightId);return `<div class="placement-row"><strong>${i+1}. ${h(l.name)}</strong><p>${l.reversed?'↶ Flow from far end':'Flow from controller'} · ${l.segments} segments</p><button class="button full" data-photo-reverse="${h(l.id)}">${l.reversed?'Use forward direction':'Reverse flow'}</button><button class="text-button" data-photo-select="${h(l.id)}">Select path</button><button class="text-button" data-photo-remove="${h(l.id)}">Remove path</button></div>`;}).join(''):'<p>No lights placed yet.</p>';
    $$('[data-photo-reverse]').forEach(el=>el.onclick=()=>{const l=s.lights.find(l=>l.id===el.dataset.photoReverse);l.reversed=!l.reversed;markChanged();toast(`${l.name}: direction saved for all Studio patterns.`);});
    $$('[data-photo-select]').forEach(el=>el.onclick=()=>{selectedLight=el.dataset.photoSelect;$('#placementLight').value=selectedLight;});
    $$('[data-photo-remove]').forEach(el=>el.onclick=()=>{p.placements=p.placements.filter(x=>x.lightId!==el.dataset.photoRemove);markChanged();});
    if(imageId!==p.id){imageId=p.id;image=null;errorImage=null;const requested=p.id,img=new Image();img.onload=()=>{if(imageId===requested){image=img;}};img.onerror=()=>{if(imageId===requested){errorImage='Photo could not be loaded. Restore it from a full setup export.';toast(errorImage,true);}};img.src='/photos/'+p.id;}
    updateDrawing();
  }
  function position(e){const r=$('#photoCanvas').getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
  $('#photoCanvas').onpointerdown=e=>{
    if(!image)return;const pos=position(e);
    if(drawing){if(points.length>=40)return toast('Use up to 40 points per path.');points.push(pos);updateDrawing();return;}
    const p=photo(),r=e.currentTarget.getBoundingClientRect(),distance=(a,b)=>Math.hypot((a[0]-b[0])*r.width,(a[1]-b[1])*r.height);
    let closest=null,best=22;
    for(const placement of p.placements){for(let i=0;i<placement.points.length;i++){const d=distance(pos,placement.points[i]);if(d<best){best=d;closest={placement,index:i};}}}
    if(closest){drag=closest;selectedLight=closest.placement.lightId;$('#placementLight').value=selectedLight;e.currentTarget.setPointerCapture(e.pointerId);return;}
    for(const placement of p.placements){for(let i=0;i<60;i++){if(distance(pos,pointAlong(placement.points,i/59))<12){selectedLight=placement.lightId;$('#placementLight').value=selectedLight;return;}}}
  };
  $('#photoCanvas').onpointermove=e=>{hover=position(e);if(drag)drag.placement.points[drag.index]=hover;};
  $('#photoCanvas').onpointerup=()=>{if(drag){drag=null;markChanged();}};
  $('#photoCanvas').onpointercancel=()=>{if(drag){drag=null;markChanged();}};
  $('#photoCanvas').onpointerleave=()=>{hover=null;};
  function draw(time){
    if($('#spaces').hidden||!photo())return;const canvas=$('#photoCanvas'),rect=canvas.getBoundingClientRect(),w=rect.width;if(!w)return;
    const height=image?w*image.height/image.width:330,dpr=devicePixelRatio||1;
    canvas.style.height=height+'px';if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(height*dpr);}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,height);
    if(!image){ctx.fillStyle='#9ca9ba';ctx.font='14px system-ui';ctx.fillText(errorImage||'Loading your photo…',22,50);return;}
    ctx.drawImage(image,0,0,w,height);ctx.fillStyle='#06101c55';ctx.fillRect(0,0,w,height);
    const s=getState(),frames=renderGroup(s,s.selectedGroup,time);
    const line=pts=>{ctx.beginPath();pts.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p[0]*w,p[1]*height));};
    for(const [index,placement]of photo().placements.entries()){
      const light=s.lights.find(l=>l.id===placement.lightId),frame=frames.find(f=>f.lightId===light.id),active=selectedLight===light.id;
      line(placement.points);ctx.strokeStyle=active?'#ffffff99':'#0009';ctx.lineWidth=active?10:8;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
      const pixels=frame?.pixels||Array.from({length:light.segments},()=>[75,84,102]);
      for(let i=0;i<pixels.length;i++){const pos=pointAlong(placement.points,i/Math.max(1,pixels.length-1)),color=`rgb(${pixels[i]})`;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(pos[0]*w,pos[1]*height,active?3.5:3,0,Math.PI*2);ctx.fill();}ctx.shadowBlur=0;
      const t=(time*.2)%1,flowT=light.reversed?1-t:t,pos=pointAlong(placement.points,flowT),near=pointAlong(placement.points,Math.max(0,Math.min(1,flowT+(light.reversed?-.015:.015)))),angle=Math.atan2((near[1]-pos[1])*height,(near[0]-pos[0])*w);
      ctx.save();ctx.translate(pos[0]*w,pos[1]*height);ctx.rotate(angle);ctx.fillStyle='#fff';ctx.strokeStyle='#13222c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(-6,-5);ctx.lineTo(-6,5);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
      placement.points.forEach((point,i)=>{if(!active&&i>0)return;ctx.beginPath();ctx.arc(point[0]*w,point[1]*height,i===0?10:5,0,Math.PI*2);ctx.fillStyle=i===0?'#152b2e':'#e5f9ef';ctx.fill();ctx.strokeStyle='#b1f4d3';ctx.lineWidth=2;ctx.stroke();if(i===0){ctx.fillStyle='#e0fff0';ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillText(String(index+1),point[0]*w,point[1]*height+4);}});
      const start=placement.points[0],end=placement.points.at(-1);ctx.font='12px system-ui';ctx.textAlign='left';ctx.fillStyle='#0b1321dc';const text=`${index+1}. ${light.name}`+(light.reversed?' · reversed':''),tw=ctx.measureText(text).width,x=Math.max(8,Math.min(w-tw-12,start[0]*w+(end[0]<start[0]?-tw-18:18))),y=Math.max(20,start[1]*height-18-(Math.floor(index/2)%3)*24);ctx.fillRect(x-6,y-15,tw+12,23);ctx.fillStyle='#e7f8f2';ctx.fillText(text,x,y);
    }
    if(drawing&&points.length){const path=hover?[...points,hover]:points;line(path);ctx.strokeStyle='#9ce8c3';ctx.lineWidth=3;ctx.setLineDash([7,5]);ctx.stroke();ctx.setLineDash([]);points.forEach((p,i)=>{ctx.beginPath();ctx.arc(p[0]*w,p[1]*height,5,0,Math.PI*2);ctx.fillStyle=i===0?'#ffffff':'#9ce8c3';ctx.fill();});}
  }
  return {render,draw};
}
