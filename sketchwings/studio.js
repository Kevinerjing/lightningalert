// One editor, one drawing history. Only the framing changes when the
// chalkboard fills the screen. Coordinates are always stored at 720 × 500.
globalThis.Studio=(()=>{
 'use strict';
 const room=$('#hangar'),pad=$('.pad'),guide=$('#noseGuides'),noseButton=$('#editNose');
 pad.append(guide);
 let part="auto",active=false,scale=1,mx=360,my=250,ratio=1,nose=null;
 const touches=new Map();
 const hints={
   auto:'Draw anywhere. Short strokes are recognized as parts.',
   wing:'Draw a wing from the body out to the tip and back.',
   tail:'Outline the tail from the body and back. Use Body for the upright fin.',
   engine:'Draw each engine where you want it. The exhaust sits at the back.',
   paint:'Pick a chalk color. Draw stripes or close a loop to fill it.',
   gun:'Draw a shared mount. Choose More → Draw missile to change its design.',
   armor:'Draw the shape of an armor plate.',
   rapid:'Draw a rapid fire upgrade on your plane.'
 };
 const extras=$('#extraParts select');
 function selectPart(key,announce=true){
   if(cur||nose)return;
   part=key||'auto';erase=false;reflect();
   $$('[data-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===part));
   extras.value=['armor','rapid','gun'].includes(part)?part:'';
   extras.classList.toggle('selected',!!extras.value);
   if(announce)tip(hints[part])
 }
 $$('[data-part]').forEach(b=>b.onclick=()=>selectPart(b.dataset.part));
 extras.onchange=()=>{
   if(extras.value!=='missile')return selectPart(extras.value);
   extras.value=['armor','rapid','gun'].includes(part)?part:'';
   if(!nose&&!cur)Missiles.open()
 };
 $('#drawMissile').onclick=()=>Missiles.open();
 $('#startBody').onpointerdown=e=>e.stopPropagation();
 $('#startBody').onclick=()=>editProfile(true);
 // Draw the close-up at screen resolution, independent of the stored canvas.
 const inset=document.createElement('canvas'),layer=inset.getContext('2d'),under=document.createElement('canvas');
 inset.id='noseCanvas';inset.setAttribute('aria-hidden','true');pad.insertBefore(inset,guide);
 function prepareInset(w,h){
   const d=Math.min(window.devicePixelRatio||1,2.5,Math.sqrt(3600000/(w*h)));
   inset.width=under.width=Math.ceil(w*d);inset.height=under.height=Math.ceil(h*d);
   const back=under.getContext('2d'),t=[ratio*d,0,0,ratio*d,(w*.5-mx*ratio)*d,(h*.5-my*ratio)*d];
   back.setTransform(...t);
   paintDesign(back,visibleActions());
   layer.setTransform(...t);
   renderInset(nose.action)
 }
 function renderInset(action){
   layer.save();layer.setTransform(1,0,0,1,0,0);layer.clearRect(0,0,inset.width,inset.height);layer.drawImage(under,0,0);layer.restore();
   if(action)traceNose(layer,action.pts,action,false);
   else{
     const [l,r,y]=noseBounds([[nose.left,nose.base],[nose.right,nose.base]]);
     layer.save();layer.globalCompositeOperation='destination-out';layer.fillStyle='#000d';layer.fillRect(l,0,r-l,y);layer.restore()
   }
 }
 let gesture=null,space=false,hand=null;
 const inside=()=>active&&!room.hidden&&!modal.open&&!globalThis.BodyEditor?.active;
 const toXY=e=>{
   const r=area.getBoundingClientRect();
   return [(e.clientX-r.left)/ratio,(e.clientY-r.top)/ratio]
 };
 function layout(){
   if(!active||room.hidden)return;
   const w=pad.clientWidth,h=pad.clientHeight;
   if(!w||!h)return;
   const box=pad.getBoundingClientRect();
   const base=Math.min(w/720,h/500);
   ratio=base*scale;
   if(nose){
     const {base,left,right,cx}=nose;
     ratio=Math.min(h*.68/Math.max(32,base),w*.57/Math.max(45,right-left),9);
     mx=cx;my=base-h*.19/ratio;
   }else{
     const limitX=Math.max(0,360-w/(2*ratio)),limitY=Math.max(0,250-h/(2*ratio));
     mx=clamp(mx,360-limitX,360+limitX);my=clamp(my,250-limitY,250+limitY)
   }
   Object.assign(area.style,{width:720*ratio+'px',height:500*ratio+'px',left:w*.5-mx*ratio+'px',top:h*.5-my*ratio+'px'});
   $('#zoomFit').textContent=Math.round(scale*100)+'%';
   $('#zoomLess').disabled=scale<=1;$('#zoomMore').disabled=scale>=5;
   if(nose){
     prepareInset(w,h);
     const r=area.getBoundingClientRect();
     Object.assign(guide.style,{left:r.left-box.left+nose.left*ratio+'px',top:r.top-box.top+nose.base*ratio-pad.clientTop+'px',width:(nose.right-nose.left)*ratio+'px'})
   }
 }
 function fit(){
   if(nose||cur)return;
   const w=pad.clientWidth,h=pad.clientHeight;
   if(!w||!h)return;
   // Leave space for both wingtips on narrow screens after drawing a body.
   const span=blueprint?Math.max(part==='wing'?590:390,blueprint.x1-blueprint.x0+38):540;
   scale=Math.max(1,Math.min(720/span,h*1.44/w));
   mx=blueprint?(blueprint.x0+blueprint.x1)*.5:360;my=250;layout()
 }
 function open(){
   if(cur||modal.open||room.hidden||nose)return;
   active=true;room.classList.add('designing');$('#cursor').hidden=true;
   fit();refresh()
 }
 function close(){
   if(cur||nose||!active)return;
   selectPart('auto',false);active=false;room.classList.remove('designing','panMode');area.removeAttribute('style');
   space=false;hand=gesture=null;touches.clear();$('#cursor').hidden=true;
   if(['#draw','#body','#build'].includes(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 }
 function refresh(){
   noseButton.disabled=!blueprint||openHull.has(blueprint)||blueprint.y1-blueprint.y0<38||blueprint.x1-blueprint.x0<18;
   if(active&&!nose){
     if(!blueprint||['old','starter','clear'].includes(actions.at(-1)?.t))fit();
     else layout()
   }
 }
 function zoom(factor,x=mx,y=my){
   if(cur)return;
   const old=scale;scale=clamp(scale*factor,1,5);
   mx=x-(x-mx)*old/scale;my=y-(y-my)*old/scale;
   layout()
 }
 $('#openBoard').onclick=open;$('#toHangar').onclick=close;
 $('#myPlanes').onclick=()=>$('#starter').click();
 $('#zoomMore').onclick=()=>{zoom(1.33);tip('Pan with <b>two fingers</b> or hold <b>Space</b> and drag.')};
 $('#zoomLess').onclick=()=>zoom(1/1.33);
 $('#zoomFit').onclick=fit;
 pad.addEventListener('wheel',e=>{
   if(!inside()||nose||cur||e.ctrlKey||e.metaKey)return;
   e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-100,100)*.0024),...toXY(e));$('#cursor').hidden=true
 },{passive:false});
 const midpoint=()=>{
   const [a,b]=[...touches.values()];
   return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))}
 };
 function abandonStroke(){
   if(!cur)return;
   cur=null;pointer=null;cancelAnimationFrame(paintFrame);paintFrame=0;
   preview();$('#blank').hidden=!!blueprint;
   $('#doodles').hidden=!blueprint||visibleActions()[0]?.t!=='starter'
 }
 function intercept(e){e.preventDefault();e.stopImmediatePropagation()}
 pad.addEventListener('pointerdown',e=>{
   if(!inside()||e.target.closest('button'))return;
   if(nose){intercept(e);beginCap(e);return}
   if(space||e.button===1){
     intercept(e);hand={id:e.pointerId,x:e.clientX,y:e.clientY,mx,my};pad.setPointerCapture(e.pointerId);return
   }
   if(e.pointerType!=='touch')return;
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(touches.size>=2){
     intercept(e);abandonStroke();
     for(const id of touches.keys())try{pad.setPointerCapture(id)}catch{}
     const m=midpoint();
     gesture={...m,scale,point:toXY({clientX:m.x,clientY:m.y})}
   }
 },true);
 pad.addEventListener('pointermove',e=>{
   if(!inside())return;
   if(e.target===extras){e.stopImmediatePropagation();return}
   if(nose){intercept(e);moveCap(e);return}
   if(e.pointerId===hand?.id){
     intercept(e);mx=hand.mx-(e.clientX-hand.x)/ratio;my=hand.my-(e.clientY-hand.y)/ratio;layout();return
   }
   if(!touches.has(e.pointerId))return;
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(!gesture)return;
   intercept(e);
   if(touches.size<2)return;
   const m=midpoint(),rect=pad.getBoundingClientRect(),next=clamp(gesture.scale*m.d/gesture.d,1,5),s=ratio*next/scale;
   mx=gesture.point[0]-(m.x-rect.left-rect.width/2)/s;
   my=gesture.point[1]-(m.y-rect.top-rect.height/2)/s;
   scale=next;layout()
 },true);
 function release(e){
   if(e.pointerId===nose?.pointer){intercept(e);endCap(e);return}
   if(e.pointerId===hand?.id){intercept(e);hand=null}
   if(touches.delete(e.pointerId)&&gesture){intercept(e);if(!touches.size)gesture=null}
 }
 for(const type of ['pointerup','pointercancel'])pad.addEventListener(type,release,true);
 // Find the join on the actual drawing. Keep a stable cut line when
 // switching shapes, so repeated nose edits never consume the fuselage.
 function front(){
   const latest=visibleActions().slice(visibleActions().findLastIndex(a=>a.t==='hull')+1).findLast(a=>a.t==='nose');
   let left,right,base;
   const {x0,x1,y0,y1}=blueprint;
   if(latest){
     [left,base]=latest.pts[0];right=latest.pts.at(-1)[0]
   }else{
     const starter=visibleActions()[0];
     base=starter?.jet?88:Math.round(y0+.195*(y1-y0));
     if(starter?.t==='starter'&&!starter.jet)base=94;
     const wide=Math.max(22,Math.round((x1-x0)*.28)),mid=(x0+x1)/2;
     const data=ctx.getImageData(0,(base-1)*2,1440,5).data;
     const xs=[];
     for(let x=Math.max(0,Math.floor(mid-wide));x<Math.min(720,mid+wide);x++){
       let count=0;
       for(let i=0;i<5;i++)count+=+(data[4*(1440*i+x*2)+3]>70);
       if(count>=2)xs.push(x)
     }
     if(xs.length<2||xs.at(-1)-xs[0]<6)return null;
     left=xs[0]+1;right=xs.at(-1)-1;
   }
   const cx=(left+right)/2;
   return {left,right,cx,base,high:Math.max(3,Math.round(Math.min(base-5,y0))),pointer:null,action:null,raw:[]}
 }
 function capAction(path){
   const {left,right,base}=nose;
   const fine=v=>Math.round(v*16)/16;
   const pts=[[left,base],...path.map(([x,y])=>[clamp(fine(x),0,719),clamp(fine(y),1,base)]),[right,base]];
   return {t:'nose',col:visibleActions()[0]?.t==='starter'?starterColor():color,w:3,m:false,pts}
 }
 function showCap(action,style=''){
   renderInset(action);
   $$('#profiles button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cap===style));
   $('#applyNose').disabled=!action
 }
 function preset(style){
   if(!nose||nose.pointer!==null)return;
   const {cx,left,right,base,high}=nose,rx=(right-left)/2;
   const tip=Math.max(3,Math.min(high,Math.round(base*.22)));
   let line;
   if(style==='sharp')line=[[cx,tip]];
   else if(style==='flat'){
     const cut=Math.min(rx*.18,(base-tip)*.14),h=tip+(base-tip)*.25;
     line=[[left,h+cut],[left+cut,h],[right-cut,h],[right,h+cut]]
   }else{
     line=Array.from({length:67},(_,i)=>{
       const a=i/66*Math.PI;
       return [cx-rx*Math.cos(a),base-(base-tip)*.91*Math.sin(a)]
     })
   }
   nose.action=capAction(line);showCap(nose.action,style)
 }
 function beginNose(){
   if(cur||!blueprint||nose||!inside())return;
   nose=front();
   if(!nose){tip('Draw a little more of the front of your plane first.');return}
   room.classList.add('nosing');guide.hidden=false;
   $('#noseHint').textContent='Draw between the gold dots, or draw one side to the center line.';
   layout();showCap(null);SFX.play('tap')
 }
 function capPoint(e){
   const [x,y]=toXY(e),{cx,left,right,base}=nose;
   const dx=(right-left)*.98;
   return [clamp(x,cx-dx,cx+dx),clamp(y,2,base)]
 }
 function beginCap(e){
   if(e.button!==0||nose.pointer!==null)return;
   pad.setPointerCapture(e.pointerId);nose.pointer=e.pointerId;nose.raw=[capPoint(e)];
 }
 function fromPen(raw){
   const {left,right,cx,base}=nose;
   const rad=(right-left)*.5;
   let points=raw.slice();
   let min=Infinity,max=-Infinity,high=base;
   for(const [x,y] of points){min=Math.min(min,x);max=Math.max(max,x);high=Math.min(high,y)}
   if(base-high<Math.max(2,base*.045))return null;
   // Either stroke direction works. A stroke that clearly spans both
   // shoulders keeps the exact freehand asymmetry.
   if(min<cx-rad*.48&&max>cx+rad*.48){
     if(points[0][0]>points.at(-1)[0])points.reverse()
   }else{
     if(Math.abs(points.at(-1)[0]-cx)>Math.abs(points[0][0]-cx))points.reverse();
     const half=points.map(([x,y])=>[cx-Math.abs(x-cx),y]);
     points=[...half,[cx,half.at(-1)[1]],...half.reverse().map(([x,y])=>[2*cx-x,y])]
   }
   const path=[];
   for(let i=0;i<points.length;i++){
     const p=points[i],a=points[i-1]||p,b=points[i+1]||p;
     const v=[(a[0]+p[0]*4+b[0])/6,(a[1]+p[1]*4+b[1])/6];
     if(!path.length||Math.hypot(v[0]-path.at(-1)[0],v[1]-path.at(-1)[1])>.45)path.push(v)
   }
   return capAction(path)
 }
 function moveCap(e){
   if(e.pointerId!==nose.pointer)return;
   const data=e.getCoalescedEvents?.();
   for(const ev of data?.length?data:[e]){
     const v=capPoint(ev),u=nose.raw.at(-1);
     if(Math.hypot(v[0]-u[0],v[1]-u[1])>=.55)nose.raw.push(v);
   }
   if(nose.raw.length>540)nose.raw=nose.raw.filter((_,i)=>i%2===0);
   showCap(fromPen(nose.raw))
 }
 function endCap(e){
   if(e.type==='pointerup')moveCap(e);
   const next=e.type==='pointerup'&&fromPen(nose.raw);
   if(next)nose.action=next;
   nose.pointer=null;nose.raw=[];showCap(nose.action);
   $('#noseHint').textContent=next?'Draw again to adjust the curve, or apply it to your plane.':'Draw above the gold dots or choose a shape.'
 }
 function finishNose(keep){
   if(!nose||nose.pointer!==null||keep&&!nose.action)return;
   const a=nose.action;
   nose=null;room.classList.remove('nosing');guide.hidden=true;
   inset.width=under.width=inset.height=under.height=1;
   if(keep){
     erase=false;commit(a);reflect();tip('New nose applied. <b>3D Preview</b> shows how it looks.')
   }else preview();
   fit();SFX.play(keep?'draw':'tap')
 }
 noseButton.onclick=beginNose;
 function editProfile(blank=false){
   if(!active)open();
   if(cur||nose||!inside())return;
   const p=blank||!blueprint?null:Hull.edit(visibleActions(),color);
   $('#cursor').hidden=true;resetPan();
   BodyEditor.open(p,(shape,fresh)=>{
     erase=false;
     // Applying a new airframe is one history entry, even when starting
     // over from a saved or starter plane. Cancel leaves that plane intact.
     if(fresh){
       commit({t:'old',saved:[{t:'clear'},shape]});
       selectPart('wing')
     }else{
       commit(shape);reflect();
       tip('Body applied. Choose <b>Wings</b>, <b>Tail</b> or <b>Engine</b> to draw more.')
     }
     fit();SFX.play('draw')
   },()=>SFX.play('tap'),color)
 }
 $('#openBody').onclick=$('#editBody').onclick=()=>editProfile();
 $$('#profiles button').forEach(b=>b.onclick=()=>preset(b.dataset.cap));
 $('#applyNose').onclick=()=>finishNose(true);$('#cancelNose').onclick=()=>finishNose(false);
 const resetPan=()=>{
   if(nose&&nose.pointer!==null){nose.pointer=null;nose.raw=[];showCap(nose.action)}
   space=false;room.classList.remove('panMode');hand=gesture=null;touches.clear()
 };
 document.addEventListener('keydown',e=>{
   if(!inside())return;
   if(e.target===extras){e.stopImmediatePropagation();return}
   if(nose){
     if(e.code==='Escape')finishNose(false);
     if(e.code==='Enter'&&!e.repeat&&!e.target.closest('button'))finishNose(true);
     if(e.code==='Tab'||e.code==='Space'&&e.target.closest('button')||e.code==='Enter'&&e.target.closest('button')){e.stopImmediatePropagation();return}
     if(!e.metaKey&&!e.ctrlKey&&!e.altKey)e.preventDefault();
     e.stopImmediatePropagation();return
   }
   if(cur||e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.code==='Escape'&&!room.classList.contains('refitting')){intercept(e);close()}
   if(e.code==='Space'&&!e.target.matches('button:focus-visible')){
     intercept(e);space=true;room.classList.add('panMode');$('#cursor').hidden=true
   }
 },true);
 document.addEventListener('keyup',e=>{if(e.code==='Space'&&space)resetPan()});
 window.addEventListener('blur',resetPan);
 new ResizeObserver(()=>{if(active)layout()}).observe(pad);
 const linked=()=>{
   if(location.hash==='#draw')open();
   if(location.hash==='#build'&&!BodyEditor.active)editProfile(true);
   if(location.hash==='#body'&&!globalThis.BodyEditor?.active)$('#openBody').click()
 };
 window.addEventListener('hashchange',linked);
 linked();
 return {get part(){return active?part:'auto'},selectPart,get active(){return active},get shaping(){return !!nose||!!globalThis.BodyEditor?.active},refresh,open,close,fit}
})();
