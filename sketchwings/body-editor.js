// Draw longitudinal sections on a separate slate. Applying the entire session
// adds one stroke to the hangar history, and cancelling leaves the draft alone.
globalThis.BodyEditor=(()=>{
 'use strict';
 const clamp=(n,low,high)=>Math.max(low,Math.min(high,n));
 const clone=profile=>JSON.parse(JSON.stringify(profile));
 const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="'+d+'"/></svg>';
 const views=[
  ['top','Top','M12 2Q7 7 8 14L9 22H15L16 14Q17 7 12 2ZM12 6V18M5 9H1M19 9H23'],
  ['side','Side','M2 13Q5 9 9 9L22 11V15L9 16Q5 16 2 13ZM9 6V2M9 19V22'],
  ['front','Front','M2 12Q2 5 12 5T22 12Q22 19 12 19T2 12ZM2 12H22M12 3V21'],
  ['glass','Cockpit','M2 16L5 14Q10 3 16 12L22 14M5 14Q10 11 16 12M11 9L13 12M4 18H21'],
  ['fin','Tail fin','M2 16L9 15L17 5H21L19 15H22M18 8L15 13M3 19H21']
 ];
 const hints={
  top:'Draw either edge to change the width. Drag a gold dot to change the length.',
  front:'Trace the top or bottom curve. This cross section runs the length of the body.',
  side:'Draw above the center line to shape the back, or below it for the belly.',
  glass:'Draw an arc above the body wherever you want the cockpit.',
  fin:'Draw up from the body and back down to shape the tail fin.'
 };
 let dlg,canvas,g,profile,apply,cancel,tool,mirror,pen,frame,history,redo,fresh,pigment;
 const preview=()=>BodyPreview.show(button('Model'),profile,fresh?[{t:'clear'}]:visibleActions());
 const button=id=>dlg.querySelector('#be'+id);
 function create(){
   dlg=document.createElement('dialog');
   dlg.id='bodyEditor';dlg.setAttribute('aria-label','Draw the body');
   dlg.innerHTML=`
    <div class="beTop">
      <button id="beCancel">Cancel</button>
      <div class="beViewRow">
       <h2>Draw the body</h2>
       <div class="beViews" role="group" aria-label="Body drawing tools">
        ${views.map(([key,name,d])=>'<button data-be="'+key+'">'+icon(d)+name+'</button>').join('')}
       </div>
      </div>
      <button id="beApply">${icon('M4 12L9 17L20 6')}Apply</button>
    </div>
    <div class="beWorkspace">
     <div class="beBoard">
      <canvas id="bodySketch" aria-label="Draw a new body edge" aria-describedby="beHint"></canvas>
    </div>
     <div class="bePanel">
      <div id="beLive">
       <h3>3D preview</h3>
       <canvas id="beModel" aria-label="Drag to rotate your 3D plane"></canvas>
       <span>Drag to rotate</span>
      </div>
      <div id="beGuide">
       <svg viewBox="0 0 120 130" role="img" aria-label="Outline one side from the nose to the tail" fill="none" stroke-linecap="round">
        <path d="M60 4V127" stroke="#a1c9c8" stroke-dasharray="4 5"/>
        <path d="M60 12Q32 38 40 68L51 106 44 117H60" stroke="#a1c9c8" stroke-width="2.4" stroke-dasharray="4 5"/>
        <path d="M60 12Q88 38 80 68L69 106 76 117H60" stroke="#ffdb74" stroke-width="3.4"/>
        <path d="M74 56 81 68 89 58" stroke="#ffdb74" stroke-width="3"/>
        <g fill="#ffdb74"><circle cx="60" cy="12" r="4"/><circle cx="60" cy="117" r="4"/></g>
       </svg>
       <div><h3>Start with the body</h3><span id="beGuideText"></span></div>
      </div>
     </div>
    </div>
    <div class="beTools">
      <div class="beRow beHistory">
       <button id="beUndo" aria-label="Undo" title="Undo">${icon('M4 10L9 5M4 10L9 15M4 10H14C21 10 21 19 15 19')}</button>
       <button id="beRedo" aria-label="Redo" title="Redo">${icon('M20 10L15 5M20 10L15 15M20 10H10C3 10 3 19 9 19')}</button>
      </div>
      <div id="beHint" role="status"></div>
      <div class="beRow beOptions">
       <button id="beNew" title="Draw a new plane from a blank board">Start blank</button>
       <button id="beRound" title="Restore the rounded cross section">Reset curve</button>
       <button id="beMirror">${icon('M12 2V5M12 9V15M12 19V22M8 6V18L2 14ZM16 6V18L22 14Z')}Mirror</button>
       <button id="beTwin">${icon('M3 17L5 7H8L10 17ZM14 17L16 7H19L21 17ZM2 20H22')}Twin fins</button>
       <button id="beRemove">${icon('M5 5L19 19M19 5L5 19')}Remove</button>
      </div>
    </div>`;
   document.body.append(dlg);
   canvas=dlg.querySelector('canvas');g=canvas.getContext('2d');
   dlg.querySelectorAll('[data-be]').forEach(b=>b.onclick=()=>{if(!pen){tool=b.dataset.be;refresh();fit()}});
   button('New').onclick=()=>{
     if(pen)return;
     save(profile);fresh=true;profile=null;tool='top';refresh();fit()
   };
   button('Round').onclick=()=>{
     if(pen||!profile?.section)return;
     save(clone(profile));delete profile.section;refresh();draw()
   };
   button('Cancel').onclick=()=>finish(false);
   button('Apply').onclick=()=>finish(true);
   button('Undo').onclick=()=>restore(false);
   button('Redo').onclick=()=>restore(true);
   button('Mirror').onclick=()=>{if(!pen){mirror=!mirror;refresh()}};
   button('Twin').onclick=()=>{if(!pen){save(clone(profile));profile.twins=!profile.twins;refresh();draw()}};
   button('Remove').onclick=()=>{
     if(!pen&&(tool==='glass'||tool==='fin')){
       save(clone(profile));profile[tool].fill(0);refresh();draw()
     }
   };
   dlg.oncancel=e=>{e.preventDefault();finish(false)};
   canvas.onpointerdown=start;canvas.onpointermove=stroke;
   canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end;
   new ResizeObserver(()=>{if(dlg.open)fit()}).observe(canvas);
   window.addEventListener('blur',()=>{if(pen)end({pointerId:pen.id,type:'blur'})});
   window.addEventListener('keydown',e=>{
     if(!dlg.open)return;
     e.stopImmediatePropagation();
     const key=e.key.toLowerCase();
     if(key==='escape'){e.preventDefault();finish(false)}
     else if((e.ctrlKey||e.metaKey)&&(key==='z'||key==='y')){
       e.preventDefault();restore(key==='y'||e.shiftKey)
     }
   },true);
   window.addEventListener('keyup',e=>{if(dlg.open)e.stopImmediatePropagation()},true);
 }
 function open(source,onApply,onCancel,col=2){
   if(!dlg)create();
   if(dlg.open)return;
   profile=clone(source);apply=onApply;cancel=onCancel;fresh=!source;pigment=col;
   history=[];redo=[];tool='top';mirror=document.querySelector('#mirror')?.getAttribute('aria-pressed')!=='false';pen=null;
   refresh();dlg.showModal();fit();
   dlg.querySelector('[data-be="top"]').focus({preventScroll:true})
 }
 function finish(keep){
   if(!dlg.open)return;
   if(pen)end({pointerId:pen.id,type:'blur'});
   if(keep&&!profile)return;
   BodyPreview.close();
   const data=profile,send=keep?apply:cancel;
   dlg.close();canvas.width=canvas.height=1;
   if(['#body','#build'].includes(location.hash))try{window.history.replaceState(null,'',location.pathname+location.search+'#draw')}catch{}
   profile=apply=cancel=history=redo=null;
   if(keep)send(data,fresh);else send?.()
 }
 function save(before){
   if(history.length>=64)history.shift();
   history.push({profile:before,fresh,tool});redo.length=0
 }
 function restore(forward){
   const from=forward?redo:history;
   if(!from.length||pen)return;
   (forward?history:redo).push({profile,fresh,tool});({profile,fresh,tool}=from.pop());
   refresh();fit()
 }
 function refresh(){
   dlg.querySelectorAll('[data-be]').forEach(b=>{
     b.setAttribute('aria-pressed',b.dataset.be===tool);
     b.disabled=!profile&&b.dataset.be!=='top'
   });
   button('Apply').disabled=!profile;
   button('Live').hidden=!profile;button('Guide').hidden=!!profile;
   button('GuideText').textContent=mirror?'Draw one side from nose to tail. Mirror draws the other side.':'Draw around both sides of the dashed line in one stroke.';
   button('New').hidden=tool!=='top'||!profile;
   button('Round').hidden=tool!=='front';
   button('Round').disabled=!profile?.section;
   button('Undo').disabled=!history.length;button('Redo').disabled=!redo.length;
   button('Mirror').hidden=!['top','front'].includes(tool);
   button('Mirror').setAttribute('aria-pressed',mirror);
   button('Twin').hidden=tool!=='fin';
   button('Twin').setAttribute('aria-pressed',!!profile?.twins);
   const raised=tool==='glass'||tool==='fin';
   button('Remove').hidden=!raised;
   button('Remove').disabled=raised&&!profile[tool].some(v=>v>0);
   button('Hint').textContent=!profile?'Your first stroke sets the length and width. Add wings after you apply.':
     tool==='top'&&!mirror?'Draw each side separately. Drag the gold dots to change the length.':hints[tool];
 }
 // Keep the longitudinal axis at a fixed scale through a drawing gesture.
 // Across that axis we show the full editing range, even on narrow screens.
 function fit(){
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   const d=Math.min(window.devicePixelRatio||1,2.5,Math.sqrt(4500000/(w*h)));
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
   g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
   const top=tool==='top',front=tool==='front',span=profile?profile.bottom-profile.top:499;
   const margin=top?Math.min(33,h*.1):Math.min(66,w*.135);
   const longitudinal=(h-2*margin)/499;
   const pad=top?margin+(profile?.top||0)*longitudinal:margin;
   const step=top?longitudinal*span/100:(w-2*pad)/100;
   const side=Math.min(110,span*.28),extra=Math.min(135,span*.34);
   const maxWidth=profile?Math.min(245,profile.cx-1,719-profile.cx):245;
   const cross=top?
     Math.min(step*100/span,(w-26)/(2*maxWidth)):
     Math.min(step*100/span*1.55,(h-26)/(2*side+extra));
   const mid=top?w*.5:h*.5+extra*cross*.5;
   frame={w,h,top,span,pad,step,cross,mid,maxWidth,side,extra,margin,longitudinal};
   if(front){
     const width=Math.min(w*.78,h*1.32);
     Object.assign(frame,{pad:(w-width)/2,step:width/100,cross:Math.min(h*.365,width*.33),mid:h*.5})
   }
   draw()
 }
 function draw(){
   const {w,h,top,pad,step,cross,mid,span}=frame;
   const front=tool==='front';
   const gold='#ffda6b',p=profile,end=pad+100*step;
   const pt=(i,d)=>top?[mid+d*cross,pad+i*step]:[pad+i*step,mid-d*cross];
   const c=top?w:h,l=top?h:w;
   g.clearRect(0,0,w,h);
   g.lineCap='round';g.lineJoin='round';
   g.lineWidth=1;g.strokeStyle='#c2eee610';
   const sideGrid=Math.max(20,step*5);
   g.beginPath();
   for(let i=0;i<=100;i+=5){
     const v=pad+i*step;
     if(top){g.moveTo(0,v);g.lineTo(w,v)}else{g.moveTo(v,0);g.lineTo(v,h)}
   }
   for(let j=Math.ceil(-mid/sideGrid);j*sideGrid+mid<c;j++){
     const v=mid+sideGrid*j;
     if(top){g.moveTo(v,0);g.lineTo(v,h)}else{g.moveTo(0,v);g.lineTo(w,v)}
   }
   g.stroke();
   if(!p){
     // The drawing starts truly empty. The first stroke defines both ends.
     g.setLineDash([6,7]);g.strokeStyle='#e4ffff95';g.lineWidth=1.5;
     g.beginPath();g.moveTo(mid,pad);g.lineTo(mid,end);g.stroke();g.setLineDash([]);
     g.font='16px round,sans-serif';g.textAlign='center';g.textBaseline='middle';
     g.fillStyle='#cee9e6';g.fillText('Nose',mid,pad/2);g.fillText('Tail',mid,(end+h)/2);
     for(const y of [pad,end]){g.beginPath();g.arc(mid,y,4,0,Math.PI*2);g.fillStyle=gold;g.fill()}
     if(pen?.points)for(const sign of mirror?[1,-1]:[1]){
       g.strokeStyle=sign===1?gold:'#a3ddd8';g.lineWidth=3;g.beginPath();
       for(const [dx,y] of pen.points)g.lineTo(mid+dx*cross*sign,pad+y*frame.longitudinal);
       g.stroke()
     }
     preview();return
   }
   if(top&&!fresh&&typeof board!=='undefined'){
     const scale=step*100/span;
     g.save();g.globalAlpha=.24;
     g.drawImage(board,mid-p.cx*cross,pad-p.top*scale,720*cross,500*scale);
     g.restore()
   }
   // Each path is a pair of lines sampled at the same points as the mesh.
   function shape(from,to,a,b,lit,shade){
     g.beginPath();
     for(let i=a;i<=b;i++)g.lineTo(...pt(i,from(i)));
     for(let i=b;i>=a;i--)g.lineTo(...pt(i,to(i)));
     g.closePath();g.fillStyle=shade;g.fill();
     g.lineWidth=lit?6:1.6;g.strokeStyle=lit?'#ffda6b26':'#cceee591';g.stroke();
     if(lit){g.lineWidth=2.6;g.strokeStyle=gold;g.stroke()}
   }
   const a=top?'left':'up',b=top?'right':'down';
   const mode=top||front||tool==='side';
   const wash=top?g.createLinearGradient(mid-45,0,mid+45,0):g.createLinearGradient(0,mid-45,0,mid+45);
   wash.addColorStop(0,'#477c757d');wash.addColorStop(.43,'#8ec1ae9c');wash.addColorStop(1,'#43857f5e');
   const upper=i=>front?Hull.section(p,'upper',i):p[a][i]*(top?-1:1);
   const lower=i=>front?-Hull.section(p,'lower',i):p[b][i]*(top?1:-1);
   if(front){
     g.setLineDash([4,5]);g.strokeStyle='#e3f7f766';
     g.strokeRect(pad,mid-cross,step*100,2*cross);g.setLineDash([])
   }
   shape(upper,lower,0,100,mode,wash);
   g.beginPath();
   for(let i=10;i<100;i+=10){
     g.moveTo(...pt(i,upper(i)));g.lineTo(...pt(i,lower(i)))
   }
   g.strokeStyle='#eefffb36';g.lineWidth=1;g.stroke();
   if(!front)for(const key of ['glass','fin']){
     const row=p[key],glass=key==='glass';
     for(let i=0;i<=100;i++){
       if(row[i]<=0)continue;
       const start=Math.max(0,i-1);
       while(i<100&&row[i]>0)i++;
       const shade=glass?'#5dbbea88':'#91c5bd88';
       if(top){

         const pair=!glass&&p.twins;
         for(const sign of pair?[-1,1]:[1]){
           const base=j=>pair?sign*(sign>0?p.right[j]:p.left[j])*.55:0;
           const r=j=>glass?HullDetail.glassRadius(p,j):1.8;
           shape(j=>base(j)+r(j),j=>base(j)-r(j),start,i,false,shade)
         }
       }else shape(j=>roof(j)+row[j],roof,start,i,key===tool,shade)
     }
   }
   g.beginPath();g.moveTo(...pt(0,0));g.lineTo(...pt(100,0));
   g.setLineDash([6,7]);g.lineWidth=1.25;g.strokeStyle='#d7fffa91';g.stroke();g.setLineDash([]);
   if(!mode){
     g.beginPath();
     for(let i=0;i<=100;i++)g.lineTo(...pt(i,roof(i)));
     g.setLineDash([3,5]);g.strokeStyle='#ffda6bbb';g.lineWidth=1.8;g.stroke();g.setLineDash([])
   }
   g.font='14px round, sans-serif';g.textAlign='center';g.textBaseline='middle';
   for(const j of [0,100]){
     const pos=top?(j?end+18:pad-18):j?(end+l)*.5:pad*.5;
     const label=front?(j?'Right':'Left'):(j?'Tail':'Nose');
     g.fillStyle='#cee9e6';g.fillText(label,top?mid:pos,top?pos:mid);
     g.beginPath();g.arc(...pt(j,0),top?6:3.5,0,Math.PI*2);g.fillStyle=mode?gold:'#ebfff6';g.fill();
     if(top){g.lineWidth=2;g.strokeStyle='#172d30';g.stroke()}
   }
   preview();
   if(pen&&pen.index!==undefined){
     g.beginPath();g.arc(...pt(pen.index,pen.value),6.5,0,Math.PI*2);g.fillStyle='#fff8dd';g.fill();g.lineWidth=2;g.strokeStyle='#986527';g.stroke()
   }
 }
 function roof(i){return profile.up[i]*Hull.section(profile,'upper',50)}
 function sample(e){
   const {top,pad,step,cross,mid}=frame;
   const x=e.clientX-pen.rect.left,y=e.clientY-pen.rect.top;
   if(pen.points){
     const dx=clamp((x-mid)/cross,-frame.maxWidth,frame.maxWidth);
     const v=clamp((y-frame.margin)/frame.longitudinal,0,499);
     pen.points.push([dx,v]);return
   }
   // Pull straight along the axis to resize. Starting at an end and
   // curving away from the axis is a normal outline stroke.
   if(pen.end&&Math.abs(x-mid)>14){
     const start=pen.end==='top'?0:100;
     profile=clone(pen.before);pen.end=null;pen.value=0;pen.index=start;
     frame.step=(profile.bottom-profile.top)*frame.longitudinal/100;
     frame.pad=frame.margin+profile.top*frame.longitudinal;
     frame.span=profile.bottom-profile.top;
     return sample(e)
   }
   if(pen.end){
     const v=Math.round(4*(y-frame.margin)/frame.longitudinal)/4;
     const p=profile;
     if(pen.end==='top')p.top=clamp(v,0,p.bottom-15);
     else p.bottom=clamp(v,p.top+15,499);
     frame.step=(p.bottom-p.top)*frame.longitudinal/100;
     frame.pad=frame.margin+p.top*frame.longitudinal;
     frame.span=p.bottom-p.top;
     return
   }
   const index=clamp(Math.round(((top?y:x)-pad)/step),0,100);
   const value=(top?x-mid:mid-y)/cross;
   if(tool==='front')return Freehand.section(profile,index,value,pen,mirror);
   const both=top&&mirror;
   const layers=top?['left','right']:['down','up'];
   const ornament=tool==='glass'||tool==='fin';
   let key=ornament?tool:layers[+(value>=0)];
   // Keep a stroke on one surface, except when wrapping around an end.
   // Sides meet at the axis so a stroke can also start from the very tip.
   if(pen.key&&pen.key!==key&&!both&&Math.abs(pen.value)>3&&
      Math.min(pen.index,100-pen.index)>3)key=pen.key;
   const prior=pen.index??index;
   const from=pen.value??value;
   const count=Math.abs(index-prior);
   const raw=pen.lines[key]??(pen.lines[key]=[]);
   for(let j=0;j<=count;j++){
     const i=prior+j*Math.sign(index-prior);
     const d=count?from+(value-from)*(j/count):value;
     const v=ornament?d-roof(i):both?Math.abs(d):key===layers[0]?-d:d;
     raw[i]=clamp(v,ornament?0:top?i===0||i===100?0:2:1,ornament?frame.extra:top?frame.maxWidth:frame.side)
   }
   pen.key=key;pen.index=index;pen.value=value;
 }
 function smooth(){
   for(const [key,row] of Object.entries(pen.lines)){
     const other=key==='left'?'right':'left';
     const raised=key==='fin'||key==='glass';
     const limit=Math.floor(4*(raised?frame.extra:frame.top?frame.maxWidth:frame.side))/4;
     for(let i=0;i<row.length;i++){
       if(row[i]==null)continue;
       const left=row[i-1]??row[i],right=row[i+1]??row[i];
       const v=(left+row[i]*4+right)/6;
       const min=raised?0:frame.top?(i===0||i===100?0:2):1;
       profile[key][i]=clamp(Math.round(v*4)/4,min,limit);
       if(frame.top&&mirror)profile[other][i]=profile[key][i]
     }
   }
 }
 function start(e){
   if(pen||e.button!==0)return;
   e.preventDefault();
   const rect=canvas.getBoundingClientRect();
   const d=frame.top?e.clientY-rect.top:e.clientX-rect.left;
   if(!frame.top&&(d<frame.pad-12||d>frame.pad+100*frame.step+12))return;
   canvas.setPointerCapture(e.pointerId);
   pen={id:e.pointerId,rect,lines:{},before:clone(profile)};
   if(!profile)pen.points=[];
   else if(frame.top){
     const dx=e.clientX-rect.left-frame.mid;
     if(Math.hypot(dx,d-frame.pad)<12)pen.end='top';
     else if(Math.hypot(dx,d-frame.pad-frame.step*100)<12)pen.end='bottom'
   }
   sample(e);smooth();draw()
 }
 function stroke(e){
   if(e.pointerId!==pen?.id)return;
   e.preventDefault();
   const samples=e.getCoalescedEvents?.();
   if(samples?.length)for(const event of samples)sample(event);
   else sample(e);
   smooth();draw()
 }
 function end(e){
   if(!pen||pen.id!==e.pointerId)return;
   if(e.type==='pointerup'){sample(e);smooth()}
   if(e.type==='pointercancel')profile=pen.before;
   else if(pen.points){
     profile=Freehand.outline(pen.points,mirror,pigment);
     if(profile)save(null)
   }else save(pen.before);
   pen=null;refresh();fit();
   if(!profile&&e.type==='pointerup')button('Hint').textContent='Draw a longer stroke that curves away from the center line.'
 }
 return {open,get active(){return !!dlg?.open}}
})();
