const meters=[['heart','Health',200,'#ff655a'],['speed','Speed',110,'#54c6fa'],['guns','Gun',7,'#ff9b45'],['rapid','Fire rate',10.2,'#b991fc']];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), read=(k,d)=>{try{return JSON.parse(localStorage.getItem('sw.'+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('sw.'+k,JSON.stringify(v));return true}catch{return false}};
let best=read('teamBest',0),sound=read('sound',true);
function updateBest(n){if(n>best){best=n;if(!globalThis.PilotLog?.signedIn)save('teamBest',best)}$('#best b').textContent=best.toLocaleString()}
function updateSound(){SFX.set(sound);$$('.sound').forEach(e=>{e.innerHTML='<i>'+icon(sound?'sound':'mute')+'</i>';e.setAttribute('aria-label',sound?'Mute sound':'Turn sound on');e.title=e.getAttribute('aria-label')})}
updateBest(0);updateSound();
document.addEventListener('pointerdown',()=>SFX.unlock(),true);
document.addEventListener('keydown',()=>SFX.unlock(),true);
$$('.sound').forEach(b=>b.onclick=()=>{sound=!sound;save('sound',sound);updateSound();if(sound){SFX.unlock();SFX.play('tap')}});
const board=$('#design'),ctx=board.getContext('2d',{willReadFrequently:true}),area=$('#drawing');
ctx.scale(2,2);
const buffer=document.createElement('canvas');buffer.width=board.width;buffer.height=board.height;
const copy=buffer.getContext('2d');
const measure=document.createElement('canvas');measure.width=360;measure.height=250;
const mctx=measure.getContext('2d',{willReadFrequently:true});mctx.scale(.5,.5);
function lastStart(){return actions.findLast(a=>a.t==='starter'||a.t==='clear'||a.t==='old')}
function visibleActions(){
 const current=actions.slice(Math.max(0,actions.lastIndexOf(lastStart())));
 if(current[0]?.t!=='old')return current;
 const orig=current[0].saved;
 return orig.slice(Math.max(0,orig.findLastIndex(a=>a.t==='starter'||a.t==='clear'))).concat(current.slice(1));
}
function starterColor(list=visibleActions()){return list.findLast(a=>a.t==='color'||a.t==='starter')?.c??0}
function currentPlaneName(){
 const named=(lastStart()||actions[0])?.planeName;
 if(typeof named==='string'&&named)return named;
 const list=visibleActions();
 if(list[0]?.t!=='starter')return 'Your jet';
 return !list[0].jet?'Classic':starterColor(list)===2?'Green Comet':'Comet'
}
function rememberSketch(){
 // Guest edits live in a separate slot. Never autosave them over the hangar.
 if(document.getElementById('hangar').classList.contains('pairEdit'))return true;
 // Keep one prior design for Undo, without duplicating a gallery of old snapshots.
 let start=actions.findLastIndex(a=>['starter','clear','old'].includes(a.t));
 const prior=actions.slice(0,Math.max(0,start)).findLastIndex(a=>['starter','clear','old'].includes(a.t));
 const draft=actions.slice(Math.max(0,prior));
 if(save('teams',draft))return true;
 return start>0&&save('teams',actions.slice(start))
}
function commit(a){
 if(['clear','starter','old'].includes(a.t))globalThis.Studio?.selectPart?.('auto',false);
 if(['clear','starter','old'].includes(a.t)&&actions.length>220)actions=actions.slice(Math.max(0,actions.lastIndexOf(lastStart())));
 actions.push(a);future=[];rebuild();
}
$('#undo').onclick=()=>{if(!cur&&actions.length){future.push(actions.pop());syncColor();rebuild();SFX.play('undo')}};
$('#redo').onclick=()=>{if(!cur&&future.length){actions.push(future.pop());syncColor();rebuild();SFX.play('tap')}};
function parts(a){
 if(!a.pts)return [];
 const hasTwin=a.m&&a.pts.some(([x])=>Math.abs(360-x)>Math.max(13,a.w*.75));
 return hasTwin?[a.pts,a.pts.map(([x,y])=>[720-x,y])]:[a.pts];
}
const metalPalette=['#aa3025','#bf8531','#346447','#366590','#61518b','#b1c0c6'];
// The two endpoints are the joins to the existing hull. Replaying the cut
// and cap as one action keeps the rest of the drawing and Undo intact.
function noseBounds(pts){
 const [l,y]=pts[0],r=pts.at(-1)[0],border=Math.max(18,Math.round((r-l)*.68));
 return [l-border,r+border,y]
}
function traceNose(c,pts,a,metal){
 const [l,r,y]=noseBounds(pts),[x]=pts[0],xe=pts.at(-1)[0];
 c.clearRect(l,0,r-l,y);
 const p=new Path2D();p.moveTo(x,y+1);
 for(const [u,v] of pts)p.lineTo(u,v);
 p.lineTo(xe,y+1);p.closePath();
 const col=a.col,base=metal?metalPalette[col]:chalkColors[col];
 c.save();c.lineJoin='round';c.lineCap='round';
 if(metal){
   const grad=c.createLinearGradient(x,0,xe,0);
   for(const [t,color] of [[0,'#16212a'],[.16,base],[.38,base],[.5,base],[.86,base],[1,'#17232d']])grad.addColorStop(t,color);
   c.fillStyle=grad;c.strokeStyle=base;c.lineWidth=2;c.fill(p);c.stroke(p);
   c.clip(p);c.fillStyle='#f5fcea18';c.fillRect(x,0,(xe-x)*.48,y);
   c.fillStyle='#0b1f2c88';c.fillRect(l,y-3,r-l,1);
 }else{
   c.fillStyle=base+'51';c.fill(p);
   c.strokeStyle=base+'73';c.lineWidth=4;c.stroke(p);
   c.strokeStyle=base;c.lineWidth=1.65;c.stroke(p);
   c.clip(p);c.strokeStyle=base+'44';c.lineWidth=1.1;c.beginPath();
   for(let h=0;h<y+(r-l);h+=5){c.moveTo(l,h);c.lineTo(r,h-(r-l)*.39)}c.stroke()
 }
 c.restore()
}
function trace(c,pts,a,mask=false,metal=false){
 if(a.t==='nose')return traceNose(c,pts,a,metal);
 if(a.t==='wing'||a.t==='tail')a={...a,t:'body'};
 const {t,w,col}=a,er=t==='erase',n=pts.length;
 const [x,y]=pts[0],[u,v]=pts[n-1];
 let loop=n>6&&Math.hypot(u-x,v-y)<Math.max(23,w*1.35)&&pts.some(([a,b])=>Math.hypot(x-a,y-b)>32);
 const path=new Path2D();path.moveTo(x,y);
 if(n===1)path.lineTo(x+.1,y);
 for(let i=1;i<n-1;i++){const [bx,by]=pts[i],[cx,cy]=pts[i+1];path.quadraticCurveTo(bx,by,(bx+cx)/2,(by+cy)/2)}
 if(n>1)path.lineTo(u,v);if(loop&&!er)path.closePath();
 c.save();c.lineCap=c.lineJoin='round';
 function draw(size,paint,fill){c.strokeStyle=c.fillStyle=paint;c.lineWidth=size;if(fill&&loop)c.fill(path);c.stroke(path)}
 if(t==='paint'){
   c.globalCompositeOperation='source-atop';
   draw(w,metal?metalPalette[col]:chalkColors[col],true)
 }
 else if(er){c.globalCompositeOperation='destination-out';draw(w+11,ink,false)}
 else if(mask){draw(w+5,'black',false)}
 else if(metal){
   if(t==='body')draw(w+6,metalPalette[col],true);
   else{
     draw(w+6,'#233241',true);draw(w+3,'#9ba9ad',true);draw(w,metalPalette[col],true);
     const [mx,my]=pts.reduce((r,q)=>(t==='engine'?r[1]<q[1]:r[1]>q[1])?q:r);
     const steel=c.createLinearGradient(mx-w*.45,0,mx+w*.45,0);
     for(const [s,tint] of [[0,'#0f1e2b'],[.16,'#61727e'],[.38,'#c4d3d6'],[.49,'#8a98a0'],[.9,'#263541'],[1,'#121e26']])steel.addColorStop(s,tint);
     if(t==='gun'||t==='engine'){
       const len=t==='engine'?w*.9:-w*.85;
       c.fillStyle=steel;c.fillRect(mx-w*.43,my-len*.4,w*.86,len);
       c.fillStyle='#1d262e';c.fillRect(mx-w*.43,my+len*.28,w*.86,len*.09);
     }else{
       c.strokeStyle='#dbcb8e';c.lineWidth=1.8;c.beginPath();c.moveTo(mx-w*.33,my);c.lineTo(mx+w*.33,my);c.stroke();
     }
   }
 }
 else{
   const pigment=chalkColors[col];
   draw(w+4,pigment+'3f',true);draw(w-1,pigment+'70',true);
   draw(w*.61,pigment,false);
   c.save();c.translate(-w*.08,-w*.1);draw(Math.max(1.4,w*.17),'#ffffffe3',false);c.restore();
   for(let i=0;i<pts.length;i++){
     let [x,y]=pts[i];
     for(let j=0;j<7;j++){
       const a=i*13.82+j*2.4, r=w*(.28+.34*((j*1.23+i*.16)%1));
       c.fillStyle=j%2?'#ffffff98':pigment+'99';
       c.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r,1.22,1.22)
     }
   }
   const [tx,ty]=pts.reduce((r,q)=>(t==='engine'?r[1]<q[1]:r[1]>q[1])?q:r);
   c.translate(tx,ty);c.lineWidth=2.8;c.strokeStyle='#fff8dc';
   if(t==='gun')c.stroke(new Path2D('M-5 3V-12H5V3M-6 -8H6'));
   if(t==='engine'){c.strokeStyle='#ffe486';c.stroke(new Path2D('M-8 0Q-4 13 1 18L8 1M-2 1L1 8L3 0'))}
   if(t==='rapid')c.stroke(new Path2D('M1 -10L-6 1H0L-3 10L7 -3H2L6 -10Z'));
   if(t==='armor')c.stroke(new Path2D('M0 -9L-9 -6Q-9 5 0 10Q9 5 9 -6Z'));
 }
 c.restore();
}
function renderStroke(c,a){for(let pts of parts(a))trace(c,pts,a)}
function preview(){
 ctx.clearRect(0,0,720,500);ctx.drawImage(buffer,0,0,720,500);
 if(cur)renderStroke(ctx,cur);
}
// Find outside air on a half-size copy of the sketch. An unclosed
// perimeter can take several strokes. Until it connects, classify its
// segments as airframe, including the short edges near the tail.
const openHull=new WeakSet();
const shellMask=new Uint8Array(360*250),shellQueue=new Int32Array(360*250);
const shell=document.createElement('canvas');shell.width=360;shell.height=250;
const shellCtx=shell.getContext('2d');
function hullCheck(pixels,box,list){
 const width=360,height=250;
 const x0=Math.max(0,(box.x0>>1)-1),x1=Math.min(width-1,(box.x1>>1)+1);
 const y0=Math.max(0,(box.y0>>1)-1),y1=Math.min(height-1,(box.y1>>1)+1);
 const filled=list.some(a=>a.t==='body'&&a.pts?.length>6&&
   Math.hypot(a.pts[0][0]-a.pts.at(-1)[0],a.pts[0][1]-a.pts.at(-1)[1])<Math.max(23,a.w*1.35)&&
   a.pts.some(p=>Math.hypot(p[0]-a.pts[0][0],p[1]-a.pts[0][1])>32));
 if(filled&&!list.some(a=>a.t==='hull'))return;
 const wasConnected=list.some(a=>a.t==='hull'||a.t==='nose'||a.t==='gun'||a.t==='engine'||a.t==='armor'||a.t==='rapid');
 // An opaque perimeter blocks the exterior flood, even at canvas edges.
 let count=0;
 shellMask.fill(1);
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const i=y*width+x;
   if(pixels[i*4+3]>60)continue;
   if(x===x0||x===x1||y===y0||y===y1){shellQueue[count++]=i;continue}
   shellMask[i]=0
 }
 function visit(i){if(shellMask[i]===0){shellMask[i]=1;shellQueue[count++]=i}}
 for(let j=0;j<count;j++){
   const i=shellQueue[j];
   visit(i-1);visit(i+1);visit(i-width);visit(i+width)
 }
 let enclosed=0;
 for(let i=0;i<shellMask.length;i++)if(!shellMask[i])enclosed++;
 if(enclosed<Math.max(70,Math.min(460,(x1-x0)*(y1-y0)*.034))){
   if(!wasConnected)openHull.add(box);return
 }
 // A light wash only on the board shows where the metal skin will go.
 // Eraser openings and the underlying image used for stats stay untouched.
 if(list.some(a=>a.t==='erase'))return;
 const wash=shellCtx.createImageData(width,height),data=wash.data;
 const col=parseInt(chalkColors[list.find(a=>a.t==='body')?.col??2].slice(1),16);
 for(let i=0;i<shellMask.length;i++)if(!shellMask[i]){
   data[4*i]=col>>16;data[4*i+1]=(col>>8)&255;data[4*i+2]=col&255;
   data[4*i+3]=((i%360+3*Math.floor(i/360))%19<4)?43:28
 }
 shellCtx.putImageData(wash,0,0);ctx.save();ctx.globalCompositeOperation='destination-over';
 ctx.drawImage(shell,0,0,720,500);ctx.restore()
}
function analyze(list,started,source=board){
 mctx.clearRect(0,0,720,500);mctx.drawImage(source,0,0,720,500);
 const pixels=mctx.getImageData(0,0,360,250).data;
 let x0=720,y0=500,x1=0,y1=0,amount=0;
 for(let k=3;k<pixels.length;k+=4)if(pixels[k]>80){let x=(k>>2)%360*2,y=Math.floor((k>>2)/360)*2;
  amount++;x0=Math.min(x,x0);x1=Math.max(x+2,x1);y0=Math.min(y,y0);y1=Math.max(y+2,y1)}
 if(!amount)return null;
 const active={gun:[],engine:[],armor:[],rapid:[]};
 mctx.clearRect(0,0,720,500);
 // Replay backwards so only erasing done AFTER a part can remove it.
 let wiped;
 function test(t,pts,custom=false){
  let tip=null;
  for(const [x,y] of pts){
   if(custom&&designCuts.has(source)&&!(pixels[4*((y>>1)*360+(x>>1))+3]>30))continue;
   if(wiped&&wiped[4*(Math.min(249,y>>1)*360+Math.min(359,x>>1))+3]>170)continue;
   if(!tip||(t==='engine'?y>tip[1]:y<tip[1]))tip=[x,y];
  }
  if(tip&&active[t].length<6)active[t].push(tip);
 }
 for(let i=list.length-1;i>=0;i--){
  const a=list[i];
  if(a.t==='nose'){
   const [l,r,y]=noseBounds(a.pts);
   mctx.fillStyle='#000';mctx.fillRect(l,0,r-l,y);
   wiped=mctx.getImageData(0,0,360,250).data
  }else if(a.t==='erase'){
   for(const pts of parts(a))trace(mctx,pts,{t:'body',w:a.w+6},true);
   wiped=mctx.getImageData(0,0,360,250).data;
  }else if(active[a.t]){for(const pts of parts(a))test(a.t,pts,true)}
 }
 if(started&&list[0].jet){
  for(const x of [236,277,443,484]){
   const y=x===236||x===484?225:201;
   test('gun',[[x,y+2],[x,y+13],[x,y+26],[x,y+41]]);
  }
  for(const x of [341,379])test('engine',[[x,458],[x,445],[x,432]]);
 }else if(started){for(const x of [275,445])test('gun',[[x,122],[x,134],[x,147],[x,161]])}
 const {gun:guns,engine,armor,rapid}=active;
 const mass=Math.min(1,amount*4/126000);
 // Scale armor with the airframe too. Keep the original balance at half mass and above.
 const healthScale=.6+.4*Math.min(1,mass*2);
 const hp=clamp(Math.round((64+mass*38+armor.length*17)*healthScale-engine.length*7),26,200);
 const speed=clamp(Math.round(81-mass*19+engine.length*9-armor.length*6-rapid.length*4),23,110);
 const rate=+(5.4-.45*guns.length+.8*rapid.length).toFixed(1);
 const bp={hp,speed,rate,guns,active,x0,y0,x1,y1};
 if(designCuts.has(source))modelCuts.set(bp,designCuts.get(source));
 if(!started&&source===board)hullCheck(pixels,bp,list);
 return bp;
}
function position(e,r=board.getBoundingClientRect()){
 return [clamp(Math.round((e.clientX-r.left)/r.width*720),0,719),clamp(Math.round((e.clientY-r.top)/r.height*500),0,499)];
}
function addPoints(e){
 let all=e.getCoalescedEvents?.();if(!all?.length)all=[e];
 const r=board.getBoundingClientRect();
 for(const ev of all){
 let [x,y]=position(ev,r),[u,v]=cur.pts.at(-1),d=Math.hypot(x-u,y-v);
 if(d<2)continue;
 const steps=Math.ceil(d/6);
 for(let n=1;n<=steps;n++)cur.pts.push([Math.round(u+(x-u)*n/steps),Math.round(v+(y-v)*n/steps)]);
 }
}
const modal=$('#modal');
function showModal(html,close){
 $('.modalContent').innerHTML=html;
 modal.scrollTop=0;
 modal.oncancel=e=>{e.preventDefault();close()};
 if(!modal.open)modal.showModal();
}

const starter={t:'starter',c:2,jet:true},previous=read('v2',[]);
let actions=read('teams',null),future=[],mirror=true,erase=false,cur=null,blueprint=null,pointer=null,color=2;
if(!Array.isArray(actions)||!actions.length)actions=[starter];
const pigments=['Red','Yellow','Green','Blue','Purple','White'];
$('#colors').innerHTML=chalkColors.map((p,i)=>'<button class="chalk" style="--color:'+p+'" title="'+pigments[i]+' chalk" aria-label="'+pigments[i]+' chalk"></button>').join('');
$('#meters').innerHTML=meters.map(([ic,name])=>'<div class="meter"><i>'+icon(ic)+'</i>'+name+'<b></b></div>').join('');
function reflect(){
 $('#eraser').setAttribute('aria-pressed',erase);$('#mirror').setAttribute('aria-pressed',mirror);
 $('#axis').hidden=!mirror;
 $('#blank span').textContent=mirror?'Outline one side from nose to tail, or start with just the body.':'Draw all the way around your plane, nose up.';
 $$('.chalk').forEach((b,i)=>b.setAttribute('aria-pressed',i===color&&!erase));
}
function syncColor(){
 erase=false;
 if(visibleActions()[0]?.t==='starter')color=starterColor();else color=visibleActions().findLast(a=>a.t==='hull'||a.pts&&a.t!=='erase')?.col??2;
 reflect()
}
let draftSaved=true;
function tip(s){$('#tip').innerHTML=draftSaved?s:'<b>Drawing unsaved.</b> Check browser storage.'}
// Work at board resolution so saved designs, thumbnails and the mesh agree.
// Keep the component rooted in the fuselage, including indirect attachments.
const designCuts=new WeakMap(),modelCuts=new WeakMap();
function applyCut(c,mask){
 if(!mask)return;
 c.save();c.globalCompositeOperation='destination-in';
 c.drawImage(mask,0,0,720,500);c.restore()
}
function paintDesign(c,list){
 drawRawDesign(c,list);
 designCuts.delete(c.canvas);
 if(!list.some(a=>a.pts&&a.t!=='paint'))return;
 const mask=document.createElement('canvas');mask.width=720;mask.height=500;
 const g=mask.getContext('2d',{willReadFrequently:true});
 const matrix=c.getTransform();
 if(matrix.e===0&&matrix.f===0&&matrix.a===2&&matrix.d===2)
   g.drawImage(c.canvas,0,0,720,500);
 else drawRawDesign(g,list);
 const image=g.getImageData(0,0,720,500),data=image.data;
 const hull=list.findLast(a=>a.t==='hull');
 const origin=hull?[hull.cx,(hull.top+hull.bottom)/2]:list[0]?.t==='starter'?[360,250]:
   list.find(a=>a.pts&&a.t!=='erase'&&a.t!=='paint')?.pts[0];
 if(!origin)return;
 const n=720*500,seen=new Uint8Array(n),queue=new Int32Array(n);
 let best=Infinity,root=-1,total=0;
 for(let i=0;i<n;i++){
   if(data[4*i+3]<32)continue;
   total++;
   const d=(i%720-origin[0])**2+(Math.floor(i/720)-origin[1])**2;
   if(d<best){best=d;root=i}
 }
 if(root<0)return;
 let end=0;
 function visit(i){
   if(!seen[i]&&data[4*i+3]>=32){seen[i]=1;queue[end++]=i}
 }
 visit(root);
 for(let j=0;j<end;j++){
   const i=queue[j],x=i%720;
   for(let k=i-720;k<=i+720;k+=720){
     if(k<0||k>=n)continue;
     if(x)visit(k-1);
     visit(k);
     if(x<719)visit(k+1)
   }
 }
 if(end===total)return;
 // Preserve anti-aliased edges and the slightly wider metallic outline.
 for(let i=0;i<n;i++){
   const x=i%720;
   data[4*i+3]=(seen[i]||x&&seen[i-1]||x<719&&seen[i+1])?255:0
 }
 for(let i=0;i<n;i++){
   const k=4*i+3;
   seen[i]=data[k]||data[k-2880]||data[k+2880]||0
 }
 for(let i=0;i<n;i++)data[4*i+3]=seen[i];
 g.putImageData(image,0,0);
 designCuts.set(c.canvas,mask);applyCut(c,mask)
}
// Test the whole new stroke, including mirrored copies and crossings.
function touchesAirframe(a){
 mctx.clearRect(0,0,720,500);
 renderStroke(mctx,a);
 mctx.save();mctx.globalCompositeOperation='destination-in';
 mctx.drawImage(buffer,0,0,720,500);mctx.restore();
 const data=mctx.getImageData(0,0,360,250).data;
 for(let i=3;i<data.length;i+=4)if(data[i]>32)return true;
 return false
}
function drawRawDesign(c,list){
 if(list.some(a=>a.t==='hull'))return Hull.paint(c,list);
 if(list[0]?.t==='starter')(list[0].jet?chalkJet:paintStarter)(c,starterColor(list));
 for(const a of list)renderStroke(c,a.t==='nose'&&list[0]?.t==='starter'?{...a,col:starterColor(list)}:a)
}
function rebuild(){
 const list=visibleActions(),started=list[0]?.t==='starter';
 ctx.clearRect(0,0,720,500);
 paintDesign(ctx,list);
 $('#doodles').hidden=!started||list.some(a=>a.pts||a.t==='hull');
 blueprint=analyze(list,started);
 copy.clearRect(0,0,1440,1000);copy.drawImage(board,0,0);
 $('#blank').hidden=!!blueprint;
 $('#applyDraft').disabled=$('#see3d').disabled=$('#fly').disabled=$('#training').disabled=$('#clear').disabled=!blueprint;
 $('#undo').disabled=!actions.length;$('#redo').disabled=!future.length;
 const values=blueprint?[blueprint.hp,blueprint.speed,blueprint.guns.length+1,blueprint.rate]:[0,0,0,0];
 $$('.meter b').forEach((el,i)=>{
   const last=parseFloat(el.textContent),v=values[i];
   el.textContent=v+(i===3?'/s':'');
   if(last&&v&&last!==v&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     el.animate?.([{color:v>last?'#85f2bd':'#ffad98',transform:'scale(1.23)'},{offset:.5,color:v>last?'#85f2bd':'#ffad98',transform:'scale(1.05)'},{color:'#fff',transform:'scale(1)'}],{duration:840})
   }
 });
 $('#nameTag').hidden=!blueprint;
 $('#nameTag').textContent=currentPlaneName();
 draftSaved=rememberSketch();
 tip(!blueprint?'Sketch the outline or tap <b>Body</b> to draw it from two views.':started?'Choose <b>Body</b> to reshape the plane, or draw a new outline.':openHull.has(blueprint)?'Keep drawing the <b>outline</b>. Join the ends to fill the body.':'Choose <b>Body</b> for the side view, cockpit and fins.');
 drawMini();globalThis.Studio?.refresh()
}
$('#roll').onclick=()=>{if(cur)return;reroll();SFX.play('tap')};
$('#eraser').onclick=()=>{if(cur)return;erase=!erase;reflect();SFX.play('tap');tip(erase?'Erase any part. Tap the eraser again to draw.':'Chalk ready. Draw anywhere on your plane.')};
$('#mirror').onclick=()=>{if(cur)return;mirror=!mirror;reflect();SFX.play('tap');tip(mirror?'Mirror on · Draw one side from nose to tail':'Mirror off · Draw each side separately')};
$('#clear').onclick=()=>{if(cur)return;erase=false;commit({t:'clear'});reflect();globalThis.Studio?.open();SFX.play('erase')};
$$('.chalk').forEach((b,j)=>b.onclick=()=>{
 if(cur)return;erase=false;color=j;reflect();SFX.play('tap');
 if((globalThis.Studio?.part??'auto')==='auto'&&visibleActions()[0]?.t==='starter'&&starterColor()!==color)commit({t:'color',c:color})
});
// Named snapshots contain only the visible strokes. The working sketch remains
// independent so edits never overwrite a favorite until the player confirms.
const fleetLimit=6;
function fleetSnapshot(){
 return visibleActions().map(({planeName,...action})=>action)
}
function showFleet(note=''){
 const shelf=read('hangar',[]),saved=Array.isArray(previous)&&previous.length&&previous.at(-1).t!=='clear';
 const fleet=Array.isArray(shelf)?shelf:[];
 const malformed=fleet.some(d=>!d||typeof d.name!=='string'||!Array.isArray(d.list)||!d.list.length);
 const close=()=>modal.close();
 const card='<canvas width="324" height="225" aria-hidden="true"></canvas><span></span>';
 showModal('<section class="fleet">'+
   '<button class="close" aria-label="Close">'+icon('close')+'</button><h2><span>My hangar</span></h2>'+
   '<div class="storeRow"><canvas width="216" height="150" aria-hidden="true"></canvas>'+
    '<form id="storePlane"><label for="callSign">Plane name</label><input id="callSign" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Name your plane" dir="auto"><button class="saveDrawing">Save plane</button></form></div>'+
   '<p class="fleetNote" role="status"></p>'+
   '<h3>Saved planes <small></small></h3><div id="slots" class="planeGrid"></div>'+
   '<h3>Start fresh</h3><div id="defaults" class="planeGrid"></div>'+
   (saved?'<button class="earlier">Earlier drawing</button>':'')+
   '<p class="fleetFoot">Saved in this browser. Undo brings back your last sketch.</p></section>',close);
 $('.fleet .close').onclick=close;
 const field=$('#callSign'),status=$('.fleetNote'),slots=$('#slots');
 const tell=(str,bad=false)=>{status.textContent=str;status.classList.toggle('warn',bad)};
 $('.fleet h3 small').textContent=fleet.length+' / '+fleetLimit;
 $('.storeRow canvas').getContext('2d').drawImage(board,0,0,216,150);
 field.value=blueprint?currentPlaneName():'';
 field.onfocus=()=>field.select();
 field.disabled=$('.saveDrawing').disabled=!blueprint;
 if(!blueprint)field.placeholder='Draw a plane first';
 tell(note||(!blueprint?'Choose a plane or draw one to save it.':''));
 function activate(a){
   close();commit(a);syncColor();globalThis.Studio?.open();SFX.play('undo')
 }
 function tile(parent,label,list,action){
   const b=document.createElement('button');b.className='planeTile';parent.append(b);
   b.innerHTML=list?card:'<i>'+icon('new')+'</i><span></span>';
   b.lastElementChild.textContent=label;b.title=label;
   if(list){
     const c=b.firstChild.getContext('2d');c.scale(.45,.45);paintDesign(c,list);
   }
   b.onclick=()=>activate(action)
 }
 const base=$('#defaults'),classic={t:'starter',jet:false,c:0};
 tile(base,'Green Comet',[starter],starter);tile(base,'Classic',[classic],classic);
 tile(base,'Blank board',null,{t:'clear'});
 if(saved)$('.earlier').onclick=()=>activate({t:'old',saved:previous});
 if(malformed||!Array.isArray(shelf)){
   $('.saveDrawing').disabled=true;
   tell('Saved planes couldn’t be read. Your drawings were left in place.',true);return
 }
 function write(next,msg,name){
   // Avoid clobbering a change made by another tab during a confirmation.
   if(JSON.stringify(read('hangar',[]))!==JSON.stringify(shelf)){
     showFleet('Your hangar changed in another tab. Check your planes and try again.');return
   }
   if(!save('hangar',next)){
     showFleet();tellFailure();return
   }
   if(name){
     const pos=Math.max(0,actions.lastIndexOf(lastStart()));
     actions[pos]={...actions[pos],planeName:name};
     $('#nameTag').textContent=name;draftSaved=rememberSketch();
     tip('Plane saved. <b>Open Planes to fly it again.</b>')
   }
   SFX.play(name?'tap':'erase');showFleet(msg)
 }
 function tellFailure(){
   const error=$('.fleetNote');error.textContent='Couldn’t save changes. Check browser storage and try again.';error.classList.add('warn');
   if(field.value)$('#callSign').value=field.value
 }
 function confirmChange(i,remove=false){
   const d=fleet[i],verb=remove?'Delete':'Replace',cancel=()=>showFleet();
   showModal('<h2><span>'+verb+' plane?</span></h2><div id="planeCheck">'+card+'</div>'+
     '<p>'+(remove?'This removes the saved copy from your hangar. Your drawing board stays the same.':'Your current sketch will replace this saved design. The old version will be lost.')+'</p>'+
     '<div class="fleetConfirm"><button class="secondary cancel">Cancel</button><button class="action accept">'+verb+'</button></div>',cancel);
   $('#planeCheck span').textContent=d.name;
   const c=$('#planeCheck canvas').getContext('2d');c.scale(.45,.45);paintDesign(c,d.list);
   $('.fleetConfirm .cancel').onclick=cancel;$('.fleetConfirm .cancel').focus({preventScroll:true});
   $('.fleetConfirm .accept').onclick=()=>{
     const copy=fleet.slice();
     if(remove){copy.splice(i,1);write(copy,d.name+' removed.')}
     else {copy[i]={name:d.name,list:fleetSnapshot()};write(copy,d.name+' updated.',d.name)}
   }
 }
 if(!fleet.length)slots.textContent='Save your first sketch to fly it again later.';
 fleet.forEach((d,i)=>{
   const cell=document.createElement('div');cell.className='slot';slots.append(cell);
   tile(cell,d.name,d.list,{t:'old',saved:d.list,planeName:d.name});
   const tools=document.createElement('div');tools.className='slotActions';cell.append(tools);
   tools.innerHTML='<button>Replace</button><button><i>'+icon('clear')+'</i></button>';
   tools.firstChild.disabled=!blueprint;
   tools.firstChild.onclick=()=>confirmChange(i);tools.lastChild.onclick=()=>confirmChange(i,true);
   [tools.firstChild,tools.lastChild].forEach((b,j)=>{
     b.title=(j?'Delete ':'Replace ')+d.name;b.setAttribute('aria-label',b.title)
   })
 });
 $('#storePlane').onsubmit=e=>{
   e.preventDefault();if(!blueprint)return;
   const name=field.value.trim().replace(/\s+/g,' ').slice(0,20);
   if(!name){tell('Give this plane a name first.',true);field.focus();return}
   const i=fleet.findIndex(p=>p.name.toLowerCase()===name.toLowerCase());
   if(i>=0){
     if(JSON.stringify(fleet[i].list)===JSON.stringify(fleetSnapshot()))tell(fleet[i].name+' is already saved.');
     else confirmChange(i);
     return
   }
   if(fleet.length>=fleetLimit){tell('Hangar full. Replace a plane or delete a saved copy.',true);return}
   write([{name,list:fleetSnapshot()},...fleet],name+' saved. Tap a plane to load it.',name)
 }
}
$('#starter').onclick=()=>{if(!cur){SFX.play('tap');showFleet()}};
// Identify strokes by scale, shape and position on the current plane.
// Pigment is cosmetic. The same chalk works for every kind of detail.
function recognize(a,bp){
 if(a.t==='erase')return 'erase';
 const pts=a.pts;
 let x0=720,x1=0,y0=500,y1=0,len=0,turns=0,dir=0,pivot=pts[0][0],last=pts[0];
 for(const [x,y] of pts){
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
   len+=Math.hypot(x-last[0],y-last[1]);last=[x,y];
   if(Math.abs(x-pivot)>8){const d=Math.sign(x-pivot);if(dir&&dir!==d)turns++;dir=d;pivot=x}
 }
 if(x0<336&&x1>384)a.m=false;
 if(!bp||openHull.has(bp)||Math.max(bp.x1-bp.x0,bp.y1-bp.y0)<66)return 'body';
 const w=x1-x0,h=y1-y0,mx=(x1+x0)/2,my=(y0+y1)/2;
 const W=Math.max(70,bp.x1-bp.x0),H=Math.max(70,bp.y1-bp.y0),span=Math.max(W,H);
 const x=Math.abs(mx-(bp.x0+bp.x1)/2)/W,tail=(my-bp.y0)/H;
 const extent=Math.max(w,h),closed=Math.hypot(last[0]-pts[0][0],last[1]-pts[0][1])<Math.min(29,Math.max(15,extent*.4))&&len>2*extent&&extent>17;
 if(extent>clamp(span*.31,67,148))return 'body';
 // Protect the front and primary contours while a plane is being sketched
 // in several strokes. Detail detection only applies to an established shape.
 if((y0<bp.y0+.16*H&&x<.27)||y1<bp.y0||y0>bp.y1+18)return 'body';
 if(closed&&x<.19&&tail<.74&&w>h*.42)return 'armor';
 if(!closed&&turns>=2&&len>extent*1.28&&h>16&&w>11)return 'rapid';
 if(tail>.76&&x<.34&&w<Math.max(30,h*1.65))return 'engine';
 if(x>.125&&w<=Math.max(22,h*1.28)&&tail<.89)return 'gun';
 if(closed&&x<.32)return 'armor';
 return 'body'
}
const resultText={
 wing:'<b>Wings</b> · Draw another wing or choose Tail',
 tail:'<b>Tail</b> · For a vertical fin, choose Body → Tail fin',
 paint:'<b>Paint</b> · Draw a line or a closed patch of color',
 body:'<b>Airframe</b> · Small planes get less health from the airframe and armor',
 engine:'<b>Engine</b> · More speed, less health',
 gun:'<b>Gun</b> · More shots, slower fire rate',
 armor:'<b>Armor</b> · More health, less speed',
 rapid:'<b>Rapid fire</b> · Faster shots, less speed',
 erase:'<b>Erased</b> · Undo brings it back'
};
function cursor(e){
 const m=$('#cursor'),r=area.getBoundingClientRect();m.hidden=e.pointerType!=='mouse'||!!cur;
 const w=(erase?43:brushWidth())*r.width/720;
 Object.assign(m.style,{left:e.clientX-r.left+'px',top:e.clientY-r.top+'px',width:w+'px',height:w+'px',background:erase?'#0f292a':chalkColors[color]})
}
function brushWidth(){
 if(!globalThis.Studio?.active)return 13;
 return ({paint:6,wing:7,tail:7,engine:16})[Studio.part]||9
}
area.onpointerdown=e=>{
 if(pointer!==null||e.button!==0)return;
 e.preventDefault();pointer=e.pointerId;area.setPointerCapture(pointer);
 const part=globalThis.Studio?.part||'auto';
 cur={t:erase?'erase':part==='auto'?'body':part,pts:[position(e)],w:erase?32:brushWidth(),m:mirror,col:color};
 $('#doodles').hidden=$('#blank').hidden=true;cursor(e);SFX.play(erase?'erase':'draw');preview()
};
let paintFrame=0;
area.onpointermove=e=>{
 if(!cur){cursor(e);return}if(e.pointerId!==pointer)return;
 addPoints(e);
 if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;if(cur)preview()})
};
area.onpointerleave=()=>$('#cursor').hidden=true;
function lift(e){
 if(!cur||e.pointerId!==pointer)return;
 cancelAnimationFrame(paintFrame);paintFrame=0;
 if(e.type==='pointerup')addPoints(e);
 const a=cur;cur=null;pointer=null;
 if(a.t==='body')a.t=recognize(a,blueprint);
 else if(a.t==='paint'&&!blueprint){
   preview();$('#blank').hidden=false;tip('Draw the plane before painting it.');return
 }else if(a.t==='wing'||a.t==='tail'){
   const p=globalThis.Hull?.last(visibleActions());
   if(p){
     // A near miss on either shoulder should still join the wing root.
     for(const idx of [0,a.pts.length-1]){
       const [x,y]=a.pts[idx],i=(y-p.top)*100/(p.bottom-p.top);
       if(i<0||i>100)continue;
       const s=x<p.cx?-1:1,r=Hull.at(s<0?p.left:p.right,i),d=Math.abs(x-p.cx)-r;
       if(d>0&&d<=20)a.pts[idx]=[Math.round(p.cx+s*Math.max(0,r-2)),y]
     }
   }
 }
 // Snap the ends of a mirrored hull to the centre when the pencil misses
 // the seam by a few pixels. This avoids leaving a slit through the plane.
 if(a.m&&['body','wing','tail'].includes(a.t)&&a.pts.length>5&&a.pts.some(p=>Math.abs(p[0]-360)>24)){
   for(const i of [0,a.pts.length-1]){
     const [x,y]=a.pts[i];
     if(Math.abs(x-360)<=16)a.pts[i]=[360,y]
   }
 }
 // Long central strokes redraw the surface, even inside a wing.
 const reshape=a.t==='body'&&globalThis.Hull?.fromLine(a,visibleActions(),blueprint);
 if(reshape){
   commit(reshape);if(!globalThis.Studio?.active)globalThis.Studio?.open();
   tip('<b>Body reshaped.</b> Tap Body to change the height, cockpit or fin.');return
 }
 const count=blueprint?.active[a.t]?.length,twins=parts(a).length;
 const full=count!=null&&count+twins>6;
 if(full)a.t='body';
 if(blueprint&&!['erase','paint','nose'].includes(a.t)&&!touchesAirframe(a)){
   preview();tip('Touch the <b>body</b> or a connected part to attach your stroke.');return
 }
 commit(a);
 if(!globalThis.Studio?.active)globalThis.Studio?.open();
 if(blueprint&&openHull.has(blueprint))tip('Keep drawing the <b>outline</b>. Join the ends to fill the body.');
 else if(blueprint&&a.t==='body'&&visibleActions()[0]?.t!=='starter')tip('<b>Body connected.</b> Draw wings or tap Body to shape the side.');
 else if(blueprint)tip(full?'Six parts of this type already. Your stroke added bodywork.':resultText[a.t].replace('</b>',(twins>1&&count!=null?' × 2':'')+'</b>'))
}
area.onpointerup=area.onpointercancel=area.onlostpointercapture=lift;
document.addEventListener('keydown',e=>{
 if($('#hangar').hidden||modal.open||cur)return;
 if((e.metaKey||e.ctrlKey)&&['z','y'].includes(e.key.toLowerCase())){
   e.preventDefault();$(e.shiftKey||e.key==='y'?'#redo':'#undo').click()
 }
});
$('#help').onclick=()=>{
 SFX.play('tap');
 showModal('<button class="close" aria-label="Close">'+icon('close')+'</button><h2><span>Chalk flight school</span></h2>'+
 '<div class="lesson">'+pic('body')+'<div><strong>Draw your own plane</strong>Choose Draw body and Start blank. Trace one side from nose to tail. Use Side for the back and belly, Front for the cross section, then draw a cockpit and fin.</div></div>'+
 '<div class="lesson">'+pic('gun')+'<div><strong>Draw the parts</strong>Choose Wings, Tail or Engine to draw each part. Use Paint for markings. Auto guesses the part from your stroke, and More lets you pick upgrades.</div></div>'+
 '<div class="lesson">'+pic('engine')+'<div><strong>Fly for Blue</strong>'+(globalThis.Computer?.enabled?'Use the mouse or WASD to steer. Right-click a rival or press T.':'Drag or use WASD to steer. Tap a red jet or press T.')+' This highlights a rival while you steer. Hold Fire or Space to shoot, or keep the rival centered for Auto fire. Pause to switch or redraw. Reach the goal or lead when time runs out.</div></div>'+
 '<div class="lesson">'+pic('rapid')+'<div><strong>Watch Lite · quick dogfights</strong>Auto flight, auto fire and 45-second rounds for small screens. Touch steering, with tilt where supported. <a href="https://www.kevin-apps.com/sketchwings/watch/" style="color:inherit;text-decoration:underline">Play Watch Lite</a></div></div>'+
 (document.documentElement.hasAttribute('data-portable')?'':'<p><a href="guide/" style="color:inherit;text-decoration:underline">Read the Sketch Wings guide &amp; FAQ</a></p>')+
 '<button class="action" id="trainNow"'+(blueprint?'':' disabled')+'>Training flight</button>'+
 '<button class="secondary done">Back to drawing</button>',()=>modal.close());
 $('#trainNow').onclick=()=>{if(!cur&&blueprint){modal.close();window.startTraining()}};
 $$('.close,.done').forEach(b=>b.onclick=()=>modal.close())
};
syncColor();rebuild();reroll();

