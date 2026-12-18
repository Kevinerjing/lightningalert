// Paint is a reversible layer. Only explicit saves persist, scoped to this test edition.
const Livery=(()=>{
 const sets=[
 ['Alpine','#dce7f1','#112e52','#ff5a25','sweep'],
 ['Eclipse','#151d30','#495580','#46f6fa','bolt'],
 ['Ember','#a61125','#241828','#ffc751','racer'],
 ['Violet','#40228f','#ff4788','#b1ffff','shard'],
 ['Original','#335047','#d5dbda','#e3a22b','ink']
 ];
 const item=([name,base,trim,flash,style])=>({base,trim,flash,style,number:'07'});
 const valid=a=>a&&['base','trim','flash'].every(k=>/^#[0-9a-f]{6}$/i.test(a[k]))&&sets.some(s=>s[4]===a.style)&&/^\d{0,2}$/.test(a.number);
 let saved=read(document.getElementById('fxDemo')?'ultra.livery1':'livery1',null),draft=null;
 if(!valid(saved))saved=null;
 const current=()=>draft||saved;
 function coat(g,s,jet){
   const spec=current()||item(sets[0]);
   if(spec.style==='ink'||!jet&&!current())return;
   const {base,trim,flash,style,number}=spec,axis=jet?360:s.axis;
   const width=Math.max(6,Math.max(axis-s.x0,s.x1-axis)),h=s.h;
   const col=x=>parseInt(x.slice(1),16)||0x010101;
   s.hasCoat=true;s.finColors=[col(trim),col(base),col(flash),col(trim)];
   g.save();g.globalCompositeOperation='source-atop';
   g.fillStyle=base+'ed';g.fillRect(0,0,720,500);
   g.translate(axis,s.y0);g.scale(width/200,h/480);
   function path(c,d){g.fillStyle=c;g.fill(new Path2D(d))}
   for(const sign of [-1,1]){
     g.save();g.scale(sign,1);
     if(style==='sweep'){
       path(trim,'M8 56 Q42 243 215 227 L220 355 Q56 275 24 207 Z');
       path(flash,'M23 156 Q72 242 213 252 L212 270 Q74 249 23 156');
       path(trim,'M16 342 L122 404 L113 480 L28 445Z');
       path(flash,'M16 350 L112 422 L100 425Z');
     }else if(style==='bolt'){
       path(trim,'M10 10 L64 197 L40 161 L200 312 L174 360 L62 250 L126 394 L12 232 Z');
       path(flash,'M26 90 L88 237 L61 221 L198 343 L86 270 L104 300 L44 233 L72 245 Z');
       path(flash,'M11 320 L129 470 L75 431 Z');
     }else if(style==='racer'){
       for(const [x,w,c] of [[23,13,trim],[39,3,flash],[87,5,flash],[95,18,trim],[116,3,flash]]){
         g.fillStyle=c;g.fillRect(x,0,w,480)
       }
       path(trim,'M127 382 L202 202 L204 392 Z')
     }else{
       let seed=378;
       const rnd=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
       for(let n=0;n<42;n++){
         const x=8+rnd()*190,y=rnd()*491;
         path((n%7?trim:flash)+(n%3?'ca':'66'),'M'+x+' '+y+'l'+(10+rnd()*52)+' '+(20+rnd()*93)+'l-47 -23Z')
       }
     }
     g.fillStyle=trim;g.fillRect(170,0,40,480);g.fillStyle=flash;g.fillRect(162,0,5,480);
     if(number)g.fillStyle='#0b1c32aa';if(number)g.fillRect(58,283,32,21);
     g.fillStyle='#f8ffff';g.font='bold 15px monospace';g.textAlign='center';
     if(number){g.save();g.translate(74,298);g.scale(sign,1);g.fillText(number,0,0);g.restore()}
     g.restore()
   }
   const grad=g.createLinearGradient(-44,0,44,0);
   for(const [p,c] of [[0,'#06183000'],[.18,'#06183036'],[.42,'#ffffff35'],[.67,'#ffffff09'],[.84,'#101c3540'],[1,'#06183000']])grad.addColorStop(p,c);
   g.fillStyle=grad;g.fillRect(-44,0,88,480);g.restore()
 }
 function setup(refresh){
   const el=id=>document.getElementById(id),panel=el('paintPanel'),row=el('swatches');
   const fields=['base','trim','flash','style','number'];
   let timer;
   function update(){clearTimeout(timer);refresh()}
   function drawForm(){
     fields.forEach(k=>el('coat-'+k).value=draft[k]);
     row.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',['base','trim','flash','style'].every(k=>draft[k]===item(sets[i])[k])));
   }
   sets.forEach((s,i)=>{
     const btn=document.createElement('button');btn.type='button';btn.title=s[0];btn.setAttribute('aria-label',s[0]);
     btn.style.background='linear-gradient(120deg,'+s[1]+' 48%,'+s[2]+' 49% 76%,'+s[3]+' 77%)';
     btn.onclick=()=>{draft={...item(s),number:draft.number};drawForm();update()};row.append(btn)
   });
   for(const k of fields)el('coat-'+k).oninput=e=>{
     if(k==='number')e.target.value=e.target.value.replace(/\D/g,'').slice(0,2);
     draft[k]=e.target.value;
     if(draft.style==='ink'&&k!=='style')draft.style='sweep';
     drawForm();clearTimeout(timer);timer=setTimeout(update,160)
   };
   el('paintOpen').onclick=()=>{
     if(!panel.hidden)return;
     draft={...(saved||item(sets[0]))};panel.hidden=false;el('showroom').classList.add('painting');
     drawForm();update()
   };
   function done(keep){
     if(panel.hidden)return;
     if(keep){
       if(!save(document.getElementById('fxDemo')?'ultra.livery1':'livery1',draft)){el('paintError').textContent='Storage unavailable. Cancel or try again.';return}
       saved={...draft}
     }
     draft=null;panel.hidden=true;el('showroom').classList.remove('painting');update();el('paintOpen').focus()
   }
   el('paintCancel').onclick=()=>done(false);el('paintSave').onclick=()=>done(true);
   panel.addEventListener('keydown',e=>e.stopPropagation());
   document.addEventListener('keydown',e=>{if(!panel.hidden){if(e.key==='Escape')done(false);e.stopImmediatePropagation()}},true)
 }
 return {coat,setup,current}
})();
// Coordinates are right, up, forward. The same pose convention is used in the
// hangar, flight camera and terrain. All mesh and texture work is local.
function basis(yaw,pitch=0,roll=0){
 const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch),e=Math.cos(roll),f=Math.sin(roll);
 return [a*e+b*d*f,-c*f,-b*e+a*d*f, a*f-b*d*e,c*e,-b*f-a*d*e, b*c,d,a*c];
}
function viewMatrix(view,obj){
 const m=[];
 for(let i=0;i<9;i+=3)for(let j=0;j<9;j+=3)m.push(view[i]*obj[j]+view[i+1]*obj[j+1]+view[i+2]*obj[j+2]);
 return m
}
function makePlane(detail=128,polished=false,list=visibleActions(),bp=blueprint,ultra=false){
 const col=starterColor(list);
 const shaped=list.some(a=>a.t==='hull');
 const jet=!shaped&&list[0]?.jet===true,classic=!shaped&&!jet&&list[0]?.t==='starter';
 const profile=shaped?Hull.last(list):!jet&&!classic&&globalThis.Hull&&
   !openHull.has(bp)&&list.some(a=>a.t==='body')?Hull.infer(list):null;
 const glazing=profile?HullDetail.glass(profile):null;
 const cap=list.findLast(a=>a.t==='nose');
 const editedFront=!!cap||list.some(a=>a.pts?.some(([x,y])=>Math.abs(x-360)<74&&y<130));
 let art=document.createElement('canvas');art.width=1440;art.height=1000;
 const t=art.getContext('2d',{willReadFrequently:true}); t.scale(2,2);t.imageSmoothingEnabled=true;t.imageSmoothingQuality="high";
 if(shaped)Hull.paint(t,list,true);
 else{
   if(jet){
     paintGreenJet(t,col,true);
     // The stock 2D sketch contains four painted pods in its silhouette.
     // Restore only those sections of the leading edge before user strokes.
     if(interceptor.naturalWidth)for(const sign of [-1,1]){
       t.save();t.translate(360,0);t.scale(sign,1);
       t.beginPath();t.moveTo(62,178);t.lineTo(148,178);
       t.lineTo(148,299);t.lineTo(62,231);t.closePath();
       t.clip();t.clearRect(62,178,86,125);t.restore()
     }
   }else if(classic)paintStarter(t,col);
   for(const a of list)for(const pts of parts(a))trace(t,pts,a.t==='nose'&&(jet||classic)?{...a,col}:a,false,true);
 }
 applyCut(t,modelCuts.get(bp));
 const pixels=t.getImageData(0,0,1440,1000).data;
 function opaque(x,y){return x>=0&&x<720&&y>=0&&y<500&&pixels[(Math.floor(y*2)*1440+Math.floor(x*2))*4+3]>60}
 let {x0,x1,y0,y1}=bp;
 const h=Math.max(8,y1-y0),w=Math.max(8,x1-x0),span=Math.max(h,w);
 const mx=(x0+x1)/2,my=(y0+y1)/2;
 const k=24/span, convert=([x,y])=>[(x-mx)*k,(my-y)*k];
 // Keep the mesh normalized for detail and hangar zoom. The longest
 // drawn dimension sets world size, with a 420-unit sketch at standard size.
 const flightScale=.30+Math.min(720,span)/600;
 const ports=[[0,Math.min(10,h*k*.45)],...bp.guns.map(convert)].map(pair=>pair.map(v=>v*flightScale));
 const model={ultra,pixels,flightScale,ports,pipes:[],jet,classic,col};
 // Build the upper skin, belly, and exposed edges of the actual drawn silhouette.
 const vs=[],tri=[];
 // Motion metadata never enters the flight mesh, saved design or peer packet.
 const motion=[], fans=[];
 function tag(i,type,x=0,y=0,z=0){
   motion[i]=(type&255)|(clamp(Math.round(x*48),-127,127)&255)<<8|
     (clamp(Math.round(y*48),-127,127)&255)<<16|(clamp(Math.round(z*48),-127,127)&255)<<24;
   return i
 }
 function v(x,y,z,s=1,u=0,l=0){vs.push(x,y,z,s,u,l);return vs.length/6-1}
 function face(a,b,c,color=0){tri.push(a,b,c,color)}
 function q(a,b,c,d,color=0){face(a,b,c,color);face(a,c,d,color)}
 const gap=span/detail, nx=Math.ceil(w/gap)+4, ny=Math.ceil(h/gap)+4;
 const ox=x0-gap*2,oy=y0-gap*2;
 const grid=new Uint8Array(nx*ny),dist=new Float32Array(nx*ny),vert=new Map();
 let deepest=0,seat=[mx,my-h*.12];
 for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
  const x=ox+(i+.5)*gap,y=oy+(j+.5)*gap,id=j*nx+i;
  if(opaque(x,y)||opaque(x+gap*.3,y+gap*.3)||opaque(x-gap*.3,y-gap*.3)){grid[id]=1;dist[id]=1000}
 }
 const custom=!jet&&!classic,bodyColor=list[0]?.t==='starter'?col:(profile?.col??list.find(a=>a.t==='body')?.col??3);
 if(custom){
   // Join closed outlines made with more than one stroke. A cut made by the
   // eraser stays open so users can deliberately create negative space.
   const air=new Uint8Array(grid.length),todo=[0];air[0]=1;
   if(list.some(a=>a.t==='erase')){
     const mask=document.createElement('canvas');mask.width=720;mask.height=500;
     const ec=mask.getContext('2d');
     for(const a of list)if(a.t==='erase')for(const pts of parts(a))trace(ec,pts,{t:'body',w:a.w+6},true);
     const erased=ec.getImageData(0,0,720,500).data;
     for(let id=0;id<grid.length;id++){
       const x=Math.floor(ox+(id%nx+.5)*gap),y=Math.floor(oy+(Math.floor(id/nx)+.5)*gap);
       if(!grid[id]&&erased[(y*720+x)*4+3]){air[id]=1;todo.push(id)}
     }
   }
   // Close only hairline gaps in the paint fill. Leave all original points,
   // including intentional eraser cuts, alone in both render modes.
   let barrier=grid;
   if(polished&&!list.some(a=>a.t==='erase')){
     barrier=grid.slice();
     const reach=Math.max(1,Math.floor(detail*.0138));
     for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
       const id=j*nx+i;
       if(grid[id])continue;
       for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
         const step=dy*nx+dx;
         const available=(d)=>i+d*dx>0&&i+d*dx<nx-1&&j+d*dy>0&&j+d*dy<ny-1&&grid[id+d*step];
         let start=1;while(start<=reach+1&&!available(-start))start++;
         if(start>reach+1)continue;
         for(let b=1;b<=reach+2-start;b++)if(available(b)){barrier[id]=1;break}
         if(barrier[id])break
       }
     }
   }
   for(let i=0;i<todo.length;i++){
     const id=todo[i];
     for(const v of [id-1,id+1,id-nx,id+nx])if(v>=0&&v<grid.length&&!barrier[v]&&!air[v]){air[v]=1;todo.push(v)}
   }
   t.save();t.globalCompositeOperation='destination-over';t.fillStyle=metalPalette[bodyColor];
   for(let i=0;i<grid.length;i++)if(!grid[i]&&!air[i]){
     grid[i]=1;dist[i]=1000;
     t.fillRect(ox+(i%nx-1)*gap,oy+(Math.floor(i/nx)-1)*gap,3*gap,3*gap);
   }
   t.restore();
   // Brushed alloy panels. Clip the paint and small fasteners to the sketch.
   t.save();t.globalCompositeOperation='source-atop';
   const sheen=t.createLinearGradient(x0,0,x1,0);
   for(const [u,c] of [[0,'#08121988'],[.25,'#d5e4e51c'],[.41,'#0c172752'],[.46,'#e1f2fd45'],[.5,'#baffff08'],[.56,'#0919255c'],[.75,'#c7e7fa1c'],[1,'#10162270']])sheen.addColorStop(u,c);
   t.fillStyle=sheen;t.fillRect(0,0,720,500);
   t.translate(mx,my);t.scale(span/400,span/400);
   for(let sign of [-1,1]){
     t.save();t.scale(sign,1);
     for(let x=22;x<214;x+=34){
       for(let y=-265;y<205;y+=46){
         const Y=y+x*.37;
         t.fillStyle=((y+265)/46%3)?'#deedff05':'#12192616';
         t.fillRect(x,Y,34,46);
         t.strokeStyle='#0916238f';t.lineWidth=.83;t.strokeRect(x,Y,34,46);
         t.fillStyle='#dcf1ff91';for(let j=0;j<6;j++)t.fillRect(x+2,Y+4+7*j,1,1);
       }
     }
     t.fillStyle='#e7e8da9c';t.fillRect(146,-240,6,480);
     t.fillStyle='#e3a129b0';t.fillRect(155,-240,2,480);
     t.restore();
   }
   t.restore();
   model.pixels=t.getImageData(0,0,1440,1000).data;
 }
 for(let i=nx;i<dist.length;i++)if(grid[i])dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-nx]+1,dist[i-nx-1]+1.41,dist[i-nx+1]+1.41);
 for(let i=dist.length-1-nx;i>=0;i--)if(grid[i]){
   dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+nx]+1,dist[i+nx+1]+1.41,dist[i+nx-1]+1.41);
   const x=ox+(i%nx+.5)*gap,y=oy+(Math.floor(i/nx)+.5)*gap;
   const value=Math.min(dist[i],detail*.064)-.30*Math.abs(x-mx)/gap-.21*Math.abs(y-my+h*.18)/gap;
   if(value>deepest){deepest=value;seat=[x,y]}
 }
 const finish=polished?flightStyle(grid,nx,ny,ox,oy,gap,bp,bodyColor):null;
 const beforeFairings=finish?.height;
 if(finish){
   if(profile)Hull.style(finish,profile);
   paintFlightStyle(t,finish,custom);
   if(ultra){
     // Lacquer under the engraved lines and player decals. Preserve alpha.
     t.save();t.globalCompositeOperation='source-atop';
     Livery.coat(t,finish,jet);
     const bubble=glazing||hoodForPaint();
     function hoodForPaint(){return jet?{x:360,y:147,rx:18.8,ry:57}:finish.seat}
     if(bubble&&bubble.rx>0&&bubble.ry>0){
       const {x,y,rx,ry}=bubble;
       t.translate(x,y);t.scale(rx,ry);
       const pane=t.createLinearGradient(-1,-.24,1,.14);
       for(const [u,c] of [[0,'#152433'],[.22,'#3f758b'],[.32,'#94ccdc'],[.39,'#38637b'],[.69,'#0a263e'],[1,'#103348']])pane.addColorStop(u,c);
       t.beginPath();t.ellipse(0,0,.96,.97,0,0,Math.PI*2);t.fillStyle=pane;t.fill();
       t.lineWidth=.09;t.strokeStyle='#0a1623';t.stroke();t.lineWidth=.026;t.strokeStyle='#adbcc2';t.stroke()
     }
     t.restore()
   }
   engraveSkin(t,finish,custom,jet,grid,nx,ny,ox,oy,gap,ultra);
   const handled=custom?paintFairings(t,finish,list):new Set();
   // Keep hand-drawn details and added colors above the cosmetic paint.
   t.save();t.globalCompositeOperation='source-atop';
   for(const a of list)if(a.pts&&!handled.has(a)&&a.t!=='erase'&&a.t!=='nose'&&(!custom||!['body','wing','tail'].includes(a.t)||a.col!==bodyColor)){
     for(const pts of parts(a))trace(t,pts,a,false,true)
   }
   t.restore();
   model.pixels=t.getImageData(0,0,1440,1000).data
 }
 if(!finish&&list.some(a=>a.t==='paint')){
   for(const a of list)if(a.t==='paint')for(const pts of parts(a))trace(t,pts,a,false,true);
   model.pixels=t.getImageData(0,0,1440,1000).data
 }
 if(profile){
   HullDetail.paintGlass(t,profile);
   model.pixels=t.getImageData(0,0,1440,1000).data
 }
 if(custom&&!finish&&!profile){
   // A small glass canopy sits in the widest patch near the front of a freehand drawing.
   const [x,y]=seat;
   if(deepest>1.55&&span>35){
    const radius=Math.min(span*.055,deepest*gap*.79);
    t.save();t.globalCompositeOperation='source-atop';t.translate(x,y);t.scale(radius,radius);
    const glass=t.createLinearGradient(-1,-.38,.9,.06);
    for(const [u,c] of [[0,'#08131b'],[.14,'#253953'],[.27,'#98adba'],[.32,'#cee2e8'],[.38,'#668cad'],[.52,'#273e5b'],[.61,'#0d2034'],[.9,'#122438'],[1,'#375263']])glass.addColorStop(u,c);
    t.lineWidth=.25;t.strokeStyle='#1e2730';t.fillStyle=glass;
    t.beginPath();t.ellipse(0,0,.87,1.92,0,0,Math.PI*2);t.fill();t.stroke();
    t.lineWidth=.06;t.strokeStyle='#9baca9';t.stroke();
    t.lineWidth=.11;t.strokeStyle='#17212d';t.beginPath();t.moveTo(-.86,-.45);t.quadraticCurveTo(0,-.84,.86,-.45);t.stroke();
    t.restore();
    model.pixels=t.getImageData(0,0,1440,1000).data;
   }
 }
 function dome(x,y,rx,ry){return Math.sqrt(Math.max(0,1-x*x/(rx*rx)-y*y/(ry*ry)))}
 function height(x,y,d){

  let s=.23+Math.min(.24,d*.05);
  if(jet){
    const radial=Math.max(.06,Math.min(1,(y-10)/147));
    const body=Math.sqrt(Math.max(0,1-((x-360)/(48*radial))**2));
    s+=radial*body*(1.68-.67*clamp((y-300)/140,0,1))*clamp((465-y)/46,0,1);
    s+=1.33*dome(x-360,y-144,19,65);
    for(const a of [236,277,443,484])s+=.74*dome(x-a,y-(a===236||a===484?260:234),12,37);
  }else if(classic){s+=2*dome(x-360,y-194,57,200)+1.55*dome(x-360,y-211,34,57)}
  else s+=Math.min(1.95,Math.pow(d,.72)*.24)+.91*dome(x-seat[0],y-seat[1],span*.064,span*.105);
  return s*(.6+.4*Math.min(1,d/1.8))
 }
 // Make a single shell for the chalk skin and the metal behind it. Keep
 // each section in the drawing's own coordinates while lofting vertically.
 const sculpt=!!profile||finish&&(custom||jet);
 const clamp01=n=>n<0?0:n>1?1:n;
 const ease=n=>{n=clamp01(n);return n*n*(3-2*n)};
 const center=profile?.cx??(jet?360:finish?.axis??mx);
 const hood=jet?{x:360,y:147,rx:18.8,ry:57}:finish?.seat;
 const hullScale=Math.min(1,h/span*1.16,w/span*2.15);
 const flare=[];
 // A pen stroke's final or lowest point can be many pixels off-axis.
 // Use the centre of the actual fairing, but do not change game statistics.
 const fittings=[];
 if(finish)for(const stroke of list)if(stroke.t==='engine'&&stroke.pts)for(const pts of parts(stroke)){
   let lo=Infinity,hi=-Infinity,front=Infinity,back=-Infinity;
   for(const [x,y] of pts){lo=Math.min(lo,x);hi=Math.max(hi,x);front=Math.min(front,y);back=Math.max(back,y)}
   if(hi-lo<span*.14&&back-front<span*.36)fittings.push({pts,c:(lo+hi)*.5,r:clamp((hi-lo+stroke.w+6)*k*.405,.55,.92)})
 }
 for(const pt of bp.active.engine){
   const builtin=jet&&[341,379].includes(pt[0]);
   const fit=fittings.find(f=>f.pts.some(([x,y])=>x===pt[0]&&y===pt[1]));
   let [X,Z]=convert(pt),r=builtin?.83:.7;
   if(finish){
     if(fit){X=(fit.c-mx)*k;r=fit.r}
     // Clear the entire open end, including paint extending behind the
     // editor's point. This avoids a strip of metal through the outlet.
     let end=pt[1];
     const i0=clamp(Math.floor((mx+(X-r*.85)/k-ox)/gap),0,nx-1);
     const i1=clamp(Math.ceil((mx+(X+r*.85)/k-ox)/gap),0,nx-1);
     for(let j=1;j<ny-1;j++){
       const y=oy+(j+1)*gap;
       if(y<pt[1]||y>pt[1]+span*.18)continue;
       for(let i=i0;i<i1;i++)if(grid[j*nx+i]){end=y;break}
     }
     Z=(my-end)*k-.68*r;
   }else if(!builtin){
     let back=pt[1];
     while(back<y1&&back<pt[1]+span*.18&&opaque(pt[0],back))back+=gap*.45;
     Z=(my-back)*k-.12;
   }
   flare.push({X,Z,r});
 }
 // Precompute the long section through the aircraft. Twin side ridges
 // flatten into the wing roots at mid-chord then feed the engine covers.
 // Distances to the leading and trailing edges of each continuous wing chord.
 const chordLength=ultra?new Float32Array(nx*ny):null;
 const chord=ultra?new Float32Array(nx*ny):null;
 if(ultra)for(let i=0;i<nx;i++){
   let start=-1;
   for(let j=0;j<=ny;j++){
     if(j<ny&&grid[j*nx+i]){if(start<0)start=j;continue}
     if(start<0)continue;
     for(let n=start;n<j;n++){chord[n*nx+i]=(n-start+.5)/(j-start);chordLength[n*nx+i]=(j-start)*gap*k}
     start=-1
   }
 }
 const station=Array.from({length:ny+1},(_,j)=>{
    const y=oy+j*gap,t=clamp01((y-y0)/h);
    if(profile)return Hull.station(profile,y);
    if(!sculpt)return null;
    const R0=Math.min(2.38,finish.radius(y)*k*(.92+.06*ease(t/.6)));
    const fixed=jet?(editedFront?ease((y-(cap?.pts[0][1]??80))/55):1):0;
    const R=R0*(1-fixed)+Math.min(1.98,.06+Math.pow(t/.295,.93)*1.91)*fixed;
    const bulge=(.94-.30*ease((t-.46)/.44))*(1-.44*ease((t-.875)/.147));
    return {R,A:Math.min(R*.759,1.37*hullScale)*bulge,t,step:ease((t-.28)/.15)*(1-ease((t-.79)/.2))}
 });
 function loft(x,y,d,row,extra){
   const X=(x-mx)*k,u=Math.abs(x-center)*k,z=(my-y)*k;
   if(profile){
     const tip=ease((u/Math.max(.01,w*k)-.12)/.38);
     const foil=(.10+.162*ease(d/2.8))*(1-.44*tip);
     const section=Hull.loft(row,x,center,k,foil,extra*.58);
     // Blend the drawn engine humps into the back, leaving the profile
     // alone outside their actual footprints.
     for(const {X:cx,Z:cz,r} of flare){
       const a=(z-cz)/r,dx=(X-cx)/(r*1.16);
       if(a<0||a>8||Math.abs(dx)>1)continue;
       const skin=Math.sqrt(1-dx*dx)*(1-ease((a-2)/6))*r;
       section[0]=Math.max(section[0],skin*.93);
       section[1]=Math.min(section[1],-skin*1.16)
     }
     return section
   }
   const {R,A,t,step}=row,L=u/R,square=L*L;
   const back=Math.max(0,1-square);
   // A tangent-continuous wing root replaces the crease where the side meets the wing.
   const root=ultra?.5*(1-square+Math.sqrt((1-square)**2+.036)):back;
   const body=A*root**(ultra?.56:.61);
   const shoulder=Math.max(0,1-(L-.82)**2*4.8);
   const rail=step*shoulder*(.14+.16*ease((t-.49)/.18))*hullScale;
   const glass=hood?Math.max(0,1-((x-hood.x)/(hood.rx*1.13))**2-((y-hood.y)/(hood.ry*1.12))**2):0;
   const crest=hood?glass**(ultra?.62:.79)*Math.min(ultra?1.12:.94,hood.rx*k*(ultra?1.17:1)):0;
   const dorsal=.28*ease((t-.36)/.108)*(1-ease((t-.63)/.26))*back**4;
   const fill=ease(d/2.8),tip=ease((u/Math.max(.01,w*k)-.12)/.38);
   const airfoil=(.093+.139*fill)*(1-.46*tip);
   const line=.16*tip-.125*ease((t-.68)/.20)*tip;
   let upper=airfoil+body+rail+dorsal+crest;
   let lower=airfoil*.81+body*.75+rail*2.32;
   for(const {X:cx,Z:cz,r} of flare){
     const a=(z-cz)/r,dx=(X-cx)/(r*1.25);
     if(a<0||a>11||Math.abs(dx)>1)continue;
     const skin=Math.sqrt(1-dx*dx)*ease(a/2)*(1-ease((a-3.9)/7))*r;
     upper=Math.max(upper*(.52+.48*ease(a/3)),skin*1.17);
     lower=Math.max(lower,skin*1.28);
   }
   if(jet){
     for(const a of [236,277,443,484]){
       const rise=.375*dome(x-a,y-(a===236||a===484?260:234),13,36);
       upper+=rise;lower+=rise*.84;
     }
   }else if(extra>0){
      upper+=extra*.56;lower+=extra*.59;
   }
   const edge=.15+.85*ease(d/1.56);
   return [line+edge*upper,line-edge*lower];
 }

 function joint(i,j){
   const id=j*nx+i;if(vert.has(id))return vert.get(id);
   const x=ox+i*gap,y=oy+j*gap;
   const dd=(dist[id]+dist[id-1]+dist[id-nx]+dist[id-nx-1])*25.5/detail;
   const [X,Z]=convert([x,y]);
   if(sculpt){
     let raised=0;
     if(finish?.fairings){
       for(const f of finish.fairings){
         const du=(x-f.x)*f.u,dv=(y-f.y)*f.v;
         if(du*du<1&&dv*dv<1)raised=Math.max(raised,f.rise*Math.sqrt(1-du*du)*(1-dv**4))
       }
     }else if(finish&&beforeFairings!==finish.height)raised=finish.height(x,y,dd)-beforeFairings(x,y,dd);
     let [Y,under]=loft(x,y,dd,station[j],raised);
     if(ultra){
       const amount=ease((Math.abs(x-center)/span-.082)/.098)*ease(dd/1.75);
       const u=chord[id]||chord[id-1]||chord[id-nx]||0;
       // Round entry, cambered upper wing and thin trailing edge.
       const foil=5*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
       const lift=amount*(.105*4*u*(1-u)+.035);
       const thick=amount*(.40*foil-.094);
       Y+=lift+thick;under+=lift*.45-thick*.6
     }
     const a=v(X,Y,Z,.84+.14*ease(dd/2),x*2,y*2);
     v(X,under,Z,.63,x*2,y*2);vert.set(id,a);return a
   }
   const Y=height(x,y,dd);
   const slope=height(x+gap*.57,y,dd)-height(x-gap*.57,y,dd);
   const shade=clamp(1.025+slope*.33+Math.min(0,dd-1.7)*.09,.52,1.26);
   let a=v(X,Y,Z,shade,x*2,y*2);v(X,-.22-Y*.51,Z,.61,x*2,y*2);vert.set(id,a);return a
 }
 
 const sideColor=finish?.hasCoat?finish.finColors[0]:custom?0x293941:jet&&col===2?0x1c3529:parseInt(palettes[jet||classic?col:(list.find(a=>a.t==='body')?.col??3)][1].slice(1),16);
 const rim=new Map();
 function side(a,b){
   for(const [o,t] of [[a,b],[b,a]]){if(!rim.has(o))rim.set(o,[]);rim.get(o).push(t)}
   q(a,b,b+1,a+1,sideColor);
 }
 for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
   const id=j*nx+i;if(!grid[id])continue;
   let a=joint(i,j),b=joint(i+1,j),c=joint(i+1,j+1),d=joint(i,j+1);
   // The underside of a sculpted body has its own alloy skin. In particular
   // the cockpit should never be mirrored onto the belly.
   let underside=0;
   if(finish){
     const x=ox+gap*(i+.5),y=oy+gap*(j+.5);
     const dx=Math.abs(x-finish.axis)/finish.radius(y,Math.sign(x-finish.axis));
     if(dx<1.39){
        // Fade the belly into the actual painted wing instead of cutting
        // a stair-stepped border into the underside at the grid boundary.
        const row=(y-y0)/h,col=Math.abs(x-finish.axis)/span;
        const seam=((row*9)%1<.037||(col*20)%1<.085);
        const k=68+25*(1-dx*dx)+5*Math.sin(row*18)-(seam?6:0);
        const weight=.74*ease((dx-.82)/.57);
        const at=4*(clamp(Math.floor(2*y),0,999)*1440+clamp(Math.floor(2*x),0,1439));
        const pigment=(color,index)=>Math.round(color*(1-weight)+model.pixels[at+index]*weight*.63);
        underside=(pigment(k,0)<<16)|(pigment(k+12,1)<<8)|pigment(k+14,2)
     }
   }
   q(a,b,c,d);q(d+1,c+1,b+1,a+1,underside);
   if(!grid[id-1])side(d,a);if(!grid[id+1])side(b,c);
   if(!grid[id-nx])side(a,b);if(!grid[id+nx])side(c,d);
 }
 if(ultra){
   for(const [id,a] of vert){
     const cell=chord[id]?id:chord[id-1]?id-1:chord[id-nx]?id-nx:id-nx-1;
     const width=(vs[a*6]-(center-mx)*k),dist=Math.abs(width),u=chord[cell],len=chordLength[cell];
     if(!u||dist<2.3||len<.55)continue;
     const edge=ease((dist-2.3)/1.15),tail=vs[a*6+2]<-h*k*.28&&dist<6.8;
     const lever=Math.min(1.8,Math.max(0,u-(tail?.65:.78))*len)*edge;
     const slat=Math.max(0,.115-u)*Math.min(len,6)*edge;
     const type=tail?3:dist>w*k*.32?1:2;
     for(let i=a;i<=a+1;i++)tag(i,type,lever,slat,width*.18)
   }
 }
 if(ultra)model.skinIndices=tri.length/4*3;
 // Relax the sampled contour along its own tangent, giving the edge of each
 // swept wing a continuous bevel without modifying the drawing's paint.
 const passes=ultra?19:detail>150?13:9;
 for(let step=0;step<passes;step++){
    const prev=vs.slice();
    for(const [i,ns] of rim){
      if(ns.length!==2)continue;
      const a=6*i,b=6*ns[0],c=6*ns[1];
      for(let j of [0,2]){
        vs[a+j]=vs[a+j+6]=prev[a+j]*.46+.27*(prev[b+j]+prev[c+j]);
      }
      vs[a+4]=vs[a+10]=2*(mx+vs[a]/k);
      vs[a+5]=vs[a+11]=2*(my-vs[a+2]/k);
      if(sculpt){
        const mid=.5*(prev[a+1]+prev[a+7]);
        const thick=Math.max(.012,(prev[a+1]-prev[a+7])*.5*Math.pow(.28,1/passes));
        vs[a+1]=mid+thick;vs[a+7]=mid-thick;vs[a+3]=.79;
        continue;
      }
      vs[a+1]=Math.max(.08,Math.pow(.78,5/passes)*(prev[a+1]*.6+.2*(prev[b+1]+prev[c+1])));
      vs[a+7]=-.08-vs[a+1]*.55;
      vs[a+3]=.67;
    }
 }
 // Blend the bevel into the skin and extend the paint just beyond the
 // silhouette. This keeps the sampled edges smooth from shallow angles.
 for(let pass=0;pass<(ultra?9:detail>150?5:4);pass++){
   const prev=vs.slice();
   for(const [id,i] of vert){
     const a=6*i;
     if(rim.has(i))continue;
     const l=vert.get(id-1),r=vert.get(id+1),u=vert.get(id-nx),d=vert.get(id+nx);
     if(l==null||r==null||u==null||d==null)continue;
     for(const p of [1,3,7])vs[a+p]=prev[a+p]*.52+.12*(prev[6*l+p]+prev[6*r+p]+prev[6*u+p]+prev[6*d+p]);
   }
 }
 // Shift the *texture* lookup inward by a fraction of a cell at the
 // very edge only. The geometry and real chalk outline do not move.
 const tex=model.pixels;
 const rgba=new Uint32Array(tex.buffer);
 const reach=Math.ceil(gap*2.25);
 for(const i of rim.keys()){
   const near=rim.get(i);
   if(near.length===2){
     const dx=vs[6*near[0]]-vs[6*near[1]],dz=vs[6*near[0]+2]-vs[6*near[1]+2];
     const a=gap/(Math.hypot(dx,dz)||1);
     const bx=vs[6*i+4]*.5,by=vs[6*i+5]*.5;
     const plus=opaque(bx+a*dz,by+a*dx),minus=opaque(bx-a*dz,by-a*dx);
     if(plus!==minus){
       const step=plus?1.32:-1.32;
       vs[6*i+4]=vs[6*i+10]=2*bx+step*dz*a;
       vs[6*i+5]=vs[6*i+11]=2*by+step*dx*a
     }
   }
   const x=vs[6*i+4]|0,y=vs[6*i+5]|0;
   for(let j=Math.max(0,y-reach);j<=Math.min(999,y+reach);j++){
    for(let p=Math.max(0,x-reach)+1440*j,end=Math.min(1439,x+reach)+1440*j;p<=end;p++){
     if(tex[4*p+3]>=105)continue;
     for(let h=1;h<=reach;h++){
      let sample=tex[4*(p+h)+3]>180?p+h:tex[4*(p-h)+3]>180?p-h:tex[4*(p-1440*h)+3]>180?p-1440*h:tex[4*(p+1440*h)+3]>180?p+1440*h:-1;
      if(sample>=0){rgba[p]=rgba[sample];tex[4*p+3]=164;break}
     }
    }
   }
 }
 // Only sharpen a pointed pencil tip. A broad or hand-replaced nose
 // keeps its full width, in both the hangar and the flight mesh.
 if(sculpt&&finish){
   const lobes=jet?[236,277,443,484].map(a=>({x:a,y:a===236||a===484?260:234,u:1/14,v:1/36})):
     (finish.fairings||[]).filter(f=>f.y<y0+h*.76&&Math.abs(f.x-center)>span*.14);
   for(const id of vert.values()){
     const a=id*6,x=mx+vs[a]/k,y=my-vs[a+2]/k;
     const t=(y-y0)/h;
     let X=x;
     if(hood&&t<.132&&Math.abs(x-center)<.12*span&&(
       jet&&!editedFront||!cap&&finish.pointed
     )){
       const taper=(1-ease(t/.132))*(1-ease((Math.abs(x-center)/span-.055)/.065));
       X-=(x-center)*taper*(jet?.15:.34)
     }
     let strongest=0,shift=0;
     for(const f of lobes){
       const dv=(y-f.y)*f.v;
       if(dv>-.10||dv< -1.19)continue;
       const du=Math.abs((x-f.x)*f.u);
       const taper=ease((-dv-.1)/.87)*(1-ease((du-.78)/.59))*(1-ease((-dv-1.05)/.14));
       if(taper>strongest){strongest=taper;shift=(x-f.x)*taper*.48}
     }
     if(strongest){
       X-=shift;
       const mid=(vs[a+1]+vs[a+7])*.5;
       vs[a+1]-=(vs[a+1]-mid)*strongest*.36;
       vs[a+7]-=(vs[a+7]-mid)*strongest*.36
     }
     vs[a]=vs[a+6]=(X-mx)*k;
   }
 }
 // A narrow swept section with a reinforced root and a tapered trailing
 // edge. These surfaces are visible edge-on from the default chase camera.
 const tint=(c,f,ambient=0)=>{
   const component=s=>clamp(Math.round(s*f+ambient),0,255);
   return (component(c>>16)<<16)|(component(c>>8&255)<<8)|component(c&255)
 };
 function vane(x,z,dir,scale,top,base){
   const [deep,paint,accent,cream]=finish.finColors;
   const side=finish.hasCoat?paint:jet&&col===2?top:tint(paint,.59,18);
   const sign=dir||1;
   // Sample the actual mesh, including the trailing fairings, to seat the
   // blade. An asymmetric stroke may place one of the two higher than usual.
   const i=Math.round((mx+x/k-ox)/gap),j=Math.round((my-z/k-oy)/gap);
   const id=vert.get(j*nx+i);
   const root=id!=null?Math.max(.005,vs[id*6+1]-.33*scale):Math.min(base,.11);
   const ht=3.76;
   function panel(a,b,n,lift=0){
     const sweep=(3.23-4.18*a)*(1-b)+(-1.94-1.02*a)*b;
     const camber=(.022+.125*(1-a*.67)*Math.sqrt(Math.max(0,1-(2*b-1)**2)));
     const swell=.29*Math.max(0,1-a*4.28)**2*(1-(2*b-1)**2);
     const X=x+scale*(a*ht*dir*.29+n*(camber+swell+lift));
     const idx=v(X,root+a*ht*scale,z+sweep*scale);
     return ultra?tag(idx,4,Math.max(0,b-.752)*(5.17-3.16*a)*scale):idx;
   }
   const ribs=[-.04,.02,.076,.12,.17,.26,.55,.78,.827,.926,.964,1];
   const seam=[0,.042,.11,.24,.5,.68,.746,.76,.975,1];
   for(const n of [-1,1]){
     const g=ribs.map(a=>seam.map(b=>panel(a,b,n)));
     for(let i=1;i<ribs.length;i++){
       const a=ribs[i],r=g[i-1],s=g[i];
       for(let j=1;j<seam.length;j++){
         const blade=j>=8,edge=j===1;
         const basecoat=edge?0x87948e:j===7?0x162329:j===9?0x394144:
           a>.965?0x303a3e:a>.926?tint(accent,.71,8):a>.80&&a<.85?tint(cream,.74):
           blade?tint(side,.75):a<.081?tint(deep,.55,5):side;
         q(r[j-1],r[j],s[j],s[j-1],tint(basecoat,(.59+.49*Math.min(a*2.14,1))*(.93+.12*Math.cos(j*.57))))
       }
       if(n===1){
         q(r[0],s[0],panel(ribs[i],0,-1),panel(ribs[i-1],0,-1),0x93a4a5);
         q(r.at(-1),s.at(-1),panel(ribs[i],1,-1),panel(ribs[i-1],1,-1),0x5c6767)
       }
     }
     const tile=(a,b,c,d,color,r=.018)=>q(panel(a,b,n,r),panel(a,d,n,r),panel(c,d,n,r),panel(c,b,n,r),color);
     tile(.35,.08,.362,.735,tint(deep,.56));
     tile(.365,.105,.371,.56,0x7a8381);
     tile(.39,.237,.765,.25,tint(deep,.73));
     tile(.235,.48,.244,.742,0x152634);
     for(let i=0;i<6;i++){
       const y=.17+i*.127;
       tile(y,.725,y+.033,.793,i%2?0x778483:0x354248);
     }
     // Low-contrast airframe number and service lines on the outboard face.
     if(n===sign){
       const stencil=tint(cream,.78);
       for(const [a,b,c,d] of [[.52,.39,.686,.431],[.52,.531,.686,.57],[.661,.41,.686,.55],[.52,.41,.545,.55],[.52,.613,.686,.652],[.66,.585,.686,.629]])tile(a,b,c,d,stencil,.029);
       for(let i=0;i<4;i++)tile(.43+i*.019,.39,.44+i*.019,.658-i%2*.08,i?0x889896:0xd6cfb5);
     }
   }
   q(panel(1,0,1),panel(1,1,1),panel(1,1,-1),panel(1,0,-1),0x9aa3a4);
 }
 // Rectangular, softly chamfered inlets tucked beneath the two chine lines.
 // Scale their width from the pilot's drawing. Skip open and narrow bodies.
 if(sculpt&&finish&&!profile&&h>span*.61){
   const rows=finish.runs.filter(r=>r.t>.395&&r.t<.57);
   const row=rows.find(r=>r.room*k>1.43&&rows.every(p=>p.t<r.t||p.room>r.room*.73));
   if(row)for(const sign of [-1,1]){
     const [X,Z]=convert([center,row.y]);
     const sz=Math.min(1,row.room*k/2.15),tone=!finish.hasCoat&&jet&&col===2?0x385744:tint(finish.finColors[1],.51,16);
     const shape=[[-.6,.38],[-.37,.67],[.49,.66],[.72,.46],[.47,-.48],[.29,-.58],[-.57,-.5],[-.65,-.29]];
     const ring=(d,r,move,up)=>shape.map(([u,w])=>v(X+sign*sz*(1.89+u*r+move),sz*(-.752+w*r+up),Z+sz*(.47-.36*u+.16*w-d)));
     const rows=[ring(5.13,.53,-.49,.53),ring(3.49,.95,-.22,.12),ring(1.22,1,-.083,.042),ring(1.18,1,-.082,.041),
       ring(.13,1.05,0,0),ring(.07,1.05,0,0),ring(0,1,0,0),ring(.01,.875,0,0),ring(.12,.81,0,0),ring(.43,.66,0,0)];
     const shade=[.95,1.14,1.06,.9,.64,.54,.79,.84];
     for(let j=1;j<rows.length;j++){
       const a=rows[j-1],b=rows[j],color=[0,tone,tone,0x1f3035,tone,0x52615d,0x85918d,0x415055,0x202c31,0x070c10][j];
       for(let i=0;i<8;i++){const t=(i+1)%8;q(a[i],a[t],b[t],b[i],tint(color,shade[i]))}
     }
     if(ultra)fans.push([X+sign*sz*1.89,-.752*sz,Z+.19*sz,sz,sign]);
     const end=rows.at(-1);
     for(let a=1;a<7;a++)face(end[0],end[a],end[a+1],0x060b0e);
   }
 }
 // Dark, recessed outlet. A succession of overlapping steel petals catches
 // narrow highlights along the rim; the glow is added by the flight renderer.
 function outlet(X,Z,r){
   const Y=-.102,segments=ultra?60:detail>=150?36:24;
   const vertex=(i,z,radius)=>{
     const a=i*2*Math.PI/segments;
     const dx=Math.cos(a)*radius*r,dy=Math.sin(a)*radius*r;
     const id=v(X+dx,Y+dy,Z+r*z);
     return ultra?tag(id,5,dx,dy,Math.max(0,1-z/.99)):id
   };
   const stations=[
     [3.68,.78],[2.36,1.103,0x3e4b4c],[2.02,1.142,0x585b57],
     [1.99,1.154,0x92928a],[1.77,1.154,0x6b6963],[1.71,1.154,0x282b30],
     [1.62,1.147,0x757b7d],[1.51,1.109,0x3e4648],[1.18,1.108,0x727879],
     [1.13,1.117,0x9e9f96],[.96,1.095,0x313538],[.027,.924,0x2d3233],
     [0,.886,0x858685],[0,.814,0x545858],[.135,.80,0x282529],
     [.234,.764,0x16191d],[.307,.745,0x372c29],[.372,.719,0x17191a],
     [.42,.67,0x261f1b],[.45,.6,0x161517],[.49,.55,0x372a26],
     [.51,.493,0x100e0f]
   ];
   let last;
   for(const [z,size,color] of stations){
     const next=Array.from({length:segments},(_,i)=>vertex(i,z,size));
     if(last)for(let i=0;i<segments;i++){
       const j=(i+1)%segments,f=.88+.26*Math.sin((i+.5)*Math.PI*2/segments)+.12*Math.sin(i*11.6);
       q(last[i],last[j],next[j],next[i],tint(color,f))
     }
     last=next;
   }
   const ctr=v(X,Y,Z+r*.543);
   for(let i=0;i<segments;i++)face(ctr,last[i],last[(i+1)%segments],0x0b0e11);
   for(let i=0;i<segments;i+=2){
     const f=.77+.23*Math.sin((i+1)*Math.PI*2/segments)+.09*Math.cos(i*9);
     const tile=(l,b,u,t,r1,r2,color)=>q(vertex(i+l,b,r1),vertex(i+u,b,r1),vertex(i+u,t,r2),vertex(i+l,t,r2),tint(color,f));
     tile(.04,.048,1.97,1.062,.955,1.13,i%4?0x626066:0x787775);
     tile(.08,.2,1.96,.37,.983,1.016,0x645249);
     tile(.18,.43,1.83,.94,1.026,1.113,0x44454b);
     tile(.85,.165,1.11,.98,.991,1.128,0x909391);
     tile(.10,.083,1.92,.135,.975,.986,0x99958b);
     tile(.08,.033,.21,.433,.809,.656,0x484445)
   }
   model.pipes.push([X,Y,Z,r*.875]);
 }

 // Extruded stabilizers have their own side panels and leading edges.
 function fin(x,z,dir,scale,top,base){
   if(finish)return vane(x,z,dir,scale,top,base);
   function p(a,b,dx){return v(x+scale*(a*.23*dir+dx),base+scale*a,z+b*scale,1)}
   function panel(d,l,r){return d.map(([a,b])=>p(a,b,l+r*a*.003))}
   const profile=[[0,2.55],[3.45,-.8],[3.42,-2.02],[0,-1.6]];
   const A=panel(profile,-.14,1),B=panel(profile,.14,-1);
   for(let i=0;i<4;i++)q(A[i],A[(i+1)%4],B[(i+1)%4],B[i],i===1?0x799082:0x142d42);
   for(const sign of [-1,1]){
     q(...(sign>0?B:A),top);
     q(...panel([[.3,1.9],[2.3,-.1],[2.3,-1.38],[.3,-1.08]],sign*.166,sign),sideColor);
     q(...panel([[2.75,-.14],[3.4,-.82],[3.4,-2.04],[2.75,-1.95]],sign*.19,sign),0x57655b);
     q(...panel([[1.36,1.05],[1.72,.68],[1.72,-1.79],[1.36,-1.73]],sign*.20,sign),0xbac2b8);
   }
 }
 if(profile){
   const base=(x,y)=>{
     const row=Hull.station(profile,y);if(!row)return 0;
     return Hull.loft(row,x,center,k,.23)[0]
   };
   const solid=(x,y)=>{
     const i=Math.floor((x-ox)/gap),j=Math.floor((y-oy)/gap);
     return i>=0&&i<nx&&j>=0&&j<ny&&!!grid[j*nx+i]
   };
   const colors=finish?.finColors||[0x223141,parseInt(metalPalette[bodyColor].slice(1),16),0xe1a24a,0xe5e9de];
   HullDetail.fins(profile,{v,q,face,convert,k,span,base,colors,solid})
 }else if(jet){
   for(let sign of [-1,1]){
     let x=360+sign*42;
     if(opaque(x,395)){
       const [X,Z]=convert([x,409]);
       fin(X,Z,sign,431/span,col===2?0x365538:parseInt(palettes[col][0].slice(1),16),.42)
     }
   }
 }else if(finish&&custom){
   for(const {x,y,sign,scale} of finish.fins){
     fin(...convert([x,y]),sign,scale,finish.finColors[1],Math.max(.26,finish.height(x,y,4)-.56))
   }
 }else if(custom&&h>span*.45){
   for(let i=0;i<5;i++){
     const y=y1-h*(.15+.04*i);
     if(opaque(mx,y)&&opaque(mx,y-h*.06)){
       fin(...convert([mx,y]),1,.99,parseInt(metalPalette[bodyColor].slice(1),16),.5);break;
     }
   }
 }else if(classic&&opaque(360,415))fin(...convert([360,405]),finish?0:1,.93,0xe4463a,.46);
 // The original finish keeps the earlier bright graphic treatment.
 function motor(X,Z,r){
   if(finish)return outlet(X,Z,r);
   const n=24,Y=-.12;
   const ring=(offset,R)=>Array.from({length:n},(_,i)=>{
    let a=i*2*Math.PI/n;return v(X+Math.cos(a)*r*R,Y+Math.sin(a)*r*R,Z+offset*r,1)
   });
   const rings=[[2.4,.85],[1.2,1.19],[.9,1.22],[.24,1.12],[0,1],[0,.82],[-.04,.61],[-.08,.36]].map(p=>ring(...p));
   for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const a=rings[j-1],b=rings[j],ii=(i+1)%n;
    q(a[i],a[ii],b[ii],b[i],[0,0x354b67,0xc6deef,i%2?0x586d85:0x8296a5,0x314558,0x172439,0x994c21,0xff8937][j])
   }
   const center=v(X,Y,Z-.17*r);
   for(let i=0;i<n;i++)face(center,rings[7][i],rings[7][(i+1)%n],0xfffee0);
   model.pipes.push([X,Y,Z,r]);
 }
 for(const {X,Z,r} of flare)motor(X,Z,r);
 model.polished=!!finish;
 model.glass=glazing?[glazing.x,glazing.y,glazing.rx,glazing.ry]:jet?[360,147,18.8,57]:classic?[360,208,33,54]:finish?.seat?
   [finish.seat.x,finish.seat.y,finish.seat.rx,finish.seat.ry]:[-100,-100,1,1];
 model.beacons=[];
 if(finish&&w>span*.42){
   // Position the two lights on the actual outer vertices of the drawing.
   for(const side of [-1,1]){
     let best=0,light=null;
     for(const i of rim.keys()){
       const [x,y,z]=[vs[6*i],vs[6*i+1],vs[6*i+2]];
       const cost=side*x-.05*Math.abs(z);
       if(cost>best){light=[x,y+.07,z,side];best=cost}
     }
     if(light){
       model.beacons.push(light);
       if(sculpt&&best>w*k*.35){
         // Flush wingtip lens housing, with a short insulated metal lip.
         const [x,y,z]=light;
         const pins=[[-.32,.019],[-.21,.067],[-.085,.077],[.044,.07],[.16,.052],[.25,.015]];
         const rows=pins.map(([a,s])=>Array.from({length:8},(_,i)=>v(
           x-.049*side+Math.cos(i*Math.PI/4)*s,y-.078+Math.sin(i*Math.PI/4)*s,z+a)));
         for(let i=1;i<rows.length;i++)for(let j=0;j<8;j++){
           const u=(j+1)%8;
           q(rows[i-1][j],rows[i-1][u],rows[i][u],rows[i][j],
             i===3?side<0?0x983931:0x29795b:i===2||i===4?0x738187:0x2f3e46)
         }
       }
     }
   }
 }
 model.v=new Float32Array(vs);model.tri=new Int32Array(tri);
 if(finish){
   const start=vs.length,first=tri.length;
   function sample(x,z){
     const i=Math.round((mx+x/k-ox)/gap),j=Math.round((my-z/k-oy)/gap);
     if(i<0||i>=nx||j<0||j>=ny)return null;
     const id=vert.get(j*nx+i);
     return id==null?null:[vs[id*6],vs[id*6+1],vs[id*6+2],vs[id*6+7]]
   }
   mechanicalParts({v,q,face,tag,model,sample,fans,axis:(center-mx)*k,width:w*k,length:h*k,close:detail>=210});
   model[ultra?"rig":"weaponRig"]={motion:Int32Array.from(motion),v:new Float32Array(vs.slice(start)),tri:new Int32Array(tri.slice(first))}
 }
 return model;
}
// Small depth-buffered software renderer for the player's textured aircraft.
// Works without a GPU or external libraries. UVs always come from the editor.
class PlaneRenderer {
 constructor(){this.canvas=document.createElement('canvas');this.g=this.canvas.getContext('2d');this.count=0}
 render(g,model,X,Y,span,m,time,boost=false,show=false,env={}){
  const map=env.map||0,eye=env.view||basis(.54,-.18,-.03);
  const high=model.polished&&typeof AlloyRenderer!=='undefined';
  // An aircraft spans 24/37 of the render target. Allocate real device
  // pixels and oversample the contour independently of background quality.
  const density=env.dpr||1;
  const quality=model.ultra?(show?(env.moving?1.55:2.05):1.6):show?(env.moving?1.34:1.8):1.33;
  // Resize in steps so a subtle camera shift doesn't churn large buffers.
  const step=show?128:64;
  const res=Math.max(128,Math.min(model.ultra?(show?2560:1408):show?2176:1024,Math.ceil(span*37/24*Math.max(density*quality,1.91)/step)*step));
  const p=env.airframe;
  const slot=env.slot??(p?.missileWait>0&&p.mount>0?p.mount-1:-1);
  const travel=env.travel??(slot<0?0:p?.missileWait<.34?-2.4*(p.missileWait/.34)**2:99);
  const drop=env.drop||0;
  if(slot>=0)env={...env,slot,travel};
  const surface=high&&AlloyRenderer.draw(model,m,res,show,map,eye,env.damage||0,time,boost,env);
  if(show&&model.ultra)document.querySelector('#ultraMode').textContent=surface?'ULTRA  /  WEBGL 2':'ULTRA  /  CPU';
  if(!surface){
  const size=Math.min(res,show?(env.moving?1504:2048):864);
  if(size!==this.canvas.width||!this.image){
    this.canvas.width=this.canvas.height=size;this.image=this.g.createImageData(size,size);this.zbuf=new Float32Array(size*size);
  }
  const hardware=model.rig||model.weaponRig;
  if(hardware)model=inspectionMesh(model,env.gear>.5,!show);
  const moving=slot>=0&&hardware;
  const torn=(p?.parts?.[0]>=100?1:0)|(p?.parts?.[1]>=100?2:0);
  const dirty=this.torn!==torn||this.slot!==slot||this.travel!==travel||this.drop!==drop;
  this.torn=torn;this.slot=slot;this.travel=travel;this.drop=drop;
  const vv=model.v,tt=model.tri,tex=model.pixels;
  if(!this.trans||this.trans.length!==vv.length/2)this.trans=new Float32Array(vv.length/2);
  const trans=this.trans,pix=this.image.data,zbuf=this.zbuf;
  const dz=show?78:67,unit=size/37;
  if(dirty||this.prevModel!==model||this.prevSize!==size||this.prevView!==show||m.some((x,i)=>Math.abs(x-this.prevPose[i])>.00075)||high&&(map!==this.lastMap||eye.some((x,i)=>Math.abs(x-this.lastEye[i])>.024))){
  const count=vv.length/6;
  const red=high?(map?.74:1.048):1,green=high?(map?.87:1):1,blue=high?(map?1.06:.955):1;
  if(high){
    this.lastEye=eye.slice();this.lastMap=map;
    if(!this.light||this.light.length!==count*2)this.light=new Float32Array(count*2);
    if(!model.normal)prepareSkinNormals(model);
    softwareAlloy(model,m,eye,map,this.light)
  }
  this.prevModel=model;this.prevPose=m.slice();this.prevSize=size;this.prevView=show;
  pix.fill(0);zbuf.fill(1e4);
  for(let a=0,j=0;a<vv.length;a+=6,j+=3){
    const packed=hardware&&(moving||torn)?hardware.motion[a/6]:0;
    if(torn&&((packed&255)===11||(packed&255)===13)&&Math.abs(vv[a])>1.6&&(torn&(vv[a]<0?1:2))){trans[j]=NaN;continue}
    const latch=(packed&255)===13&&((packed>>16)&255)!==0&&((packed>>8)&255)===slot*6;
    const selected=(packed&255)===11&&((packed>>8)&255)===slot*6;
    if(selected&&travel===99){trans[j]=NaN;continue}
    const x=vv[a]+(latch?((packed<<8)>>24)/48*.085*Math.min(1,drop*8+Math.abs(travel)*2):0),y=vv[a+1]-(selected?drop:0),z=vv[a+2]+(selected?travel:0),depth=m[6]*x+m[7]*y+m[8]*z,
      k=unit*dz/(dz+depth);
    trans[j]=size*.5+k*(m[0]*x+m[1]*y+m[2]*z);
    trans[j+1]=size*.5-k*(m[3]*x+m[4]*y+m[5]*z);
    trans[j+2]=depth;
  }
  for(let it=0;it<tt.length;it+=4){
    const a=tt[it]*3,b=tt[it+1]*3,c=tt[it+2]*3,solid=tt[it+3],
    x0=trans[a],y0=trans[a+1],z0=trans[a+2],x1=trans[b],y1=trans[b+1],x2=trans[c],y2=trans[c+1],
    dx1=x1-x0,dx2=x2-x0,dy1=y1-y0,dy2=y2-y0,den=dx1*dy2-dy1*dx2;
    if(!Number.isFinite(den)||Math.abs(den)<.0001||(!solid&&den<0))continue;
    const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),right=Math.min(size-1,Math.floor(Math.max(x0,x1,x2)-.5)),
    top=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),bottom=Math.min(size-1,Math.floor(Math.max(y0,y1,y2)-.5));
    if(right<left||bottom<top)continue;
    const du=dy2/den,dv=-dy1/den,uy=-dx2/den,vy=dx1/den;
    const za=trans[b+2]-z0,zb=trans[c+2]-z0;
    const U=vv[2*a+4],V=vv[2*a+5],Ua=vv[2*b+4]-U,Ub=vv[2*c+4]-U,Va=vv[2*b+5]-V,Vb=vv[2*c+5]-V;
    const S=high?this.light[a/3]:vv[2*a+3],Sa=(high?this.light[b/3]:vv[2*b+3])-S,Sb=(high?this.light[c/3]:vv[2*c+3])-S;
    const shine=high?this.light[count+a/3]:0,sa=high?this.light[count+b/3]-shine:0,sb=high?this.light[count+c/3]-shine:0;
    const surfaceShade=high&&solid&&solid!==0xfffee0?.92+.155*Math.min(1,Math.abs(den)/(Math.abs(den)+4)):1;
    const solidR=(solid>>16)*surfaceShade*(high?(map?.67:.91):1),solidG=((solid>>8)&255)*surfaceShade*(high?(map?.78:.935):1),solidB=(solid&255)*surfaceShade*(high?(map?.95:.94):1);
    for(let j=top;j<=bottom;j++){
      let u=(left+.5-x0)*du+(j+.5-y0)*uy,v=(left+.5-x0)*dv+(j+.5-y0)*vy;
      let ofs=j*size+left;
      for(let i=left;i<=right;i++,u+=du,v+=dv,ofs++){
        if(u<-.0002||v<-.0002||u+v>1.0002)continue;
        const depth=z0+za*u+zb*v;if(depth>=zbuf[ofs])continue;
        let h=ofs*4;
        if(solid){pix[h]=solidR;pix[h+1]=solidG;pix[h+2]=solidB}
        else{
         const tx=Math.min(1438.99,Math.max(0,U+Ua*u+Ub*v-.5)),ty=Math.min(998.99,Math.max(0,V+Va*u+Vb*v-.5));
         const at=((ty|0)*1440+(tx|0))*4;
         if(!tex[at+3]||tex[at+3]<105){pix[h]=25;pix[h+1]=38;pix[h+2]=42}
         else{
          const light=(S+Sa*u+Sb*v)*(model.jet?1.14:1);
          const spec=shine+sa*u+sb*v;
          // Bilinear texture filtering keeps the canopy and diagonal
          // markings continuous instead of snapping to the closest texel.
          const fx=tx-(tx|0),fy=ty-(ty|0);
          const w0=(1-fx)*(1-fy)*light,w1=fx*(1-fy)*light,w2=(1-fx)*fy*light,w3=fx*fy*light;
          pix[h]=(tex[at]*w0+tex[at+4]*w1+tex[at+5760]*w2+tex[at+5764]*w3)*red+spec*1.08;
          pix[h+1]=(tex[at+1]*w0+tex[at+5]*w1+tex[at+5761]*w2+tex[at+5765]*w3)*green+spec;
          pix[h+2]=(tex[at+2]*w0+tex[at+6]*w1+tex[at+5762]*w2+tex[at+5766]*w3)*blue+spec*.96;
         }
        }
        pix[h+3]=255;zbuf[ofs]=depth;
      }
    }
  }
  this.g.putImageData(this.image,0,0);
  }
  }
  const drawSize=span*37/24,ratio=drawSize,unit=1/37,dz=show?78:67;
  g.save();g.translate(X,Y);g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
  const draw=()=>g.drawImage(surface||this.canvas,-drawSize/2,-drawSize/2,drawSize,drawSize);
  function exhaust(){
    for(let [x,y,z,r] of model.pipes){
     function pos(zz){
      let depth=m[6]*x+m[7]*y+m[8]*zz, s=ratio*unit*dz/(dz+depth);
      return [(m[0]*x+m[1]*y+m[2]*zz)*s,-(m[3]*x+m[4]*y+m[5]*zz)*s,s*r]
     }
     // A faint hot rim at cruise. Foreshortening varies with the camera
     // angle, so looking side-on never reveals a circular ball of light.
     const power=clamp(env.throttle??(show?.69:1),0,1);
     const flicker=.975+.025*Math.cos(time*44+x*8);
     const a=pos(z),b=pos(z-r*(boost?8.3:1.9*power)*flicker);
     const len=Math.hypot(a[0]-b[0],a[1]-b[1]),rad=a[2];
     g.save();g.translate(a[0],a[1]);g.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
     g.globalCompositeOperation='lighter';
     if(len>rad*.06&&(boost||power>.55)){
       g.save();g.globalAlpha*=boost?1:power*.42;
       const plume=g.createLinearGradient(0,0,len,0);
       plume.addColorStop(0,'#fff0b8df');plume.addColorStop(.18,'#ff965c8e');
       plume.addColorStop(.42,'#f35c3f65');plume.addColorStop(1,'#c5d4e600');
       g.fillStyle=plume;g.beginPath();g.moveTo(0,-.77*rad);
       g.bezierCurveTo(len*.38,-.85*rad,len*.65,-rad*.46,len,0);
       g.bezierCurveTo(len*.65,rad*.46,len*.38,.85*rad,0,.77*rad);
       g.closePath();g.fill();
       for(let j=0;j<3;j++){
         const dx=len*(.17+j*.22),rx=len*.18,ry=rad*(.56-.1*j);
         g.save();g.translate(dx,0);g.scale(rx,ry);
         const core=g.createRadialGradient(0,0,0,0,0,1);
         core.addColorStop(0,'#ffddaeaa');core.addColorStop(1,'#ffc9b300');
         g.fillStyle=core;g.fillRect(-1,-1,2,2);g.restore();
         if(j===0&&model.ultra&&boost&&len>rad*2){
           for(let i=0;i<5;i++){
             const t=(.13+i*.161)*len;
             g.fillStyle='rgba(130,206,255,'+(.34-i*.055)+')';
             g.beginPath();g.moveTo(t-len*.082,0);g.lineTo(t,-rad*(.39-.046*i));
             g.lineTo(t+len*.08,0);g.lineTo(t,rad*(.39-.046*i));g.fill()
           }
         }
       }
       g.restore()
     }
     const look=clamp(m[8]+z/75,0,1);
     if(look>0){
       g.scale(rad*(.07+.93*look),rad);
       g.globalAlpha*=boost?flicker:flicker*(.13+power**3*.24)*look;
       const glow=g.createRadialGradient(0,0,0,0,0,boost?2.2:.94);
       if(boost){
         glow.addColorStop(0,'#fff2d8');glow.addColorStop(.18,'#ffd0a1');
         glow.addColorStop(.29,'#f78942df');glow.addColorStop(.39,'#e3641746')
       }else{
         glow.addColorStop(0,'#bd55217a');glow.addColorStop(.58,'#c13e127b');
         glow.addColorStop(.78,'#ff7b32e8')
       }
       glow.addColorStop(1,'#ff682200');g.fillStyle=glow;
       g.fillRect(-2.2,-2.2,4.4,4.4)
     }
     g.restore()
    }
  }
  if(m[8]<0)exhaust();draw();if(m[8]>=0)exhaust();
  if(high&&span>90){
    for(const [x,y,z,side] of model.beacons){
      const f=span/24*dz/(dz+m[6]*x+m[7]*y+m[8]*z);
      const a=f*(m[0]*x+m[1]*y+m[2]*z),b=-f*(m[3]*x+m[4]*y+m[5]*z);
      if(Math.abs(a)<span*.145)continue;
      const spot=clamp(span*.0036,.84,2.5);
      const shimmer=(map?.58:.26)+.37*Math.max(0,Math.sin(time*4.7))**54;
      g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=shimmer;
      const halo=g.createRadialGradient(a,b,0,a,b,spot*4.45);
      halo.addColorStop(0,side>0?'#78ffbf':'#ff6036');halo.addColorStop(.27,side>0?'#1ce6886e':'#ff361665');halo.addColorStop(1,'#21292900');
      g.fillStyle=halo;g.fillRect(a-spot*5,b-spot*5,spot*10,spot*10);
      g.fillStyle=side>0?'#80ffd7':'#ff7959';g.beginPath();g.arc(a,b,spot,0,Math.PI*2);g.fill();g.restore()
    }
  }
  g.restore();
 }
}

// Append only to the GPU stream. All dimensions use the existing 24-unit mesh.
function mechanicalParts({v,q,face,tag,model,sample,fans,axis,width,length,close}){
 const tau=2*Math.PI,steel=0x85939a,lip=0xc2c8c5,rubber=0x131923,iron=0x384653,amber=0xe59c36;
 let point=v;
 function box(x,y,z,a,b,c,col){
   const p=[];
   for(const dz of [-c,c])for(const dy of [-b,b])for(const dx of [-a,a])p.push(point(x+dx,y+dy,z+dz));
   for(const [a,b,c,d] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])q(p[a],p[b],p[c],p[d],col)
 }
 function lathe(x,y,z,profile,n,axle=false){
   let prev;
   for(const [d,r,col] of profile){
     const row=[];
     for(let i=0;i<n;i++){
       const u=r*Math.cos(i*tau/n),w=r*Math.sin(i*tau/n);
       row.push(axle?point(x+d,y+u,z+w):point(x+u,y+w,z+d))
     }
     if(prev)for(let i=0;i<n;i++){const j=(i+1)%n;q(prev[i],prev[j],row[j],row[i],col)}
     prev=row
   }
 }
 point=(x,y,z)=>tag(v(x,y,z),13);
 Ordnance.fit(model,sample,axis,length,width,close,{v,tag,face,box,lathe,
   clampJaw(x,y,z,slot,sign){
     const original=point;
     point=(a,b,c)=>tag(v(a,b,c),13,slot/8,sign);
     box(x,y,z,.026,.084,.083,0x394350);
     box(x,y-.064,z,.03,.018,.058,0xadb9c0);
     point=original
   }});
 point=v;
 if(!model.ultra)return;
 // Segmented flame holder, ceramic liner and the actuator clevises.
 for(const [x,y,z,R] of model.pipes){
   const r=R/.875;
   for(let i=0;i<20;i++){
     const pin=(u,d,h,type=5)=>{
       const a=tau*(i+u)/20,dx=r*h*Math.cos(a),dy=r*h*Math.sin(a);
       return tag(v(x+dx,y+dy,z+r*d),type,dx,dy,Math.max(0,1-d/.99))
     };
     q(pin(.06,.435,.49,6),pin(.91,.435,.49,6),pin(.91,.36,.56,6),pin(.06,.36,.56,6),0xb75b31);
     q(pin(.36,.43,.27),pin(.51,.43,.27),pin(.66,.32,.69),pin(.49,.32,.69),iron);
     q(pin(.01,.035,.808),pin(.985,.035,.808),pin(.91,.20,.736),pin(.02,.20,.736),[0x544461,0x625356,0x415267,0x836653][i%4]);
     if(close){
       q(pin(.39,.19,1),pin(.59,.19,1),pin(.59,1.13,1.16),pin(.39,1.13,1.16),iron);
       q(pin(.46,.35,1.04),pin(.54,.35,1.04),pin(.54,1.08,1.17),pin(.46,1.08,1.17),lip);
       q(pin(.32,.88,1.15),pin(.67,.88,1.15),pin(.67,1.08,1.17),pin(.32,1.08,1.17),steel)
     }
   }
 }
 for(const [x,y,z,r,sign] of fans){
   const blade=(a,h,d)=>{
     const u=Math.cos(a)*h*r,w=Math.sin(a)*h*r;
     return tag(v(x+u,y+w,z+d*r),7,u,w,sign)
   };
   for(let i=0;i<16;i++){
     const a=i*tau/16;
     q(blade(a,.08,0),blade(a+.36,.08,.035),blade(a+.67,.338,.03),blade(a+.40,.338,-.027),i%2?steel:iron)
   }
   lathe(x,y,z,[[-.13*r,.096*r],[.045*r,.10*r,iron],[.17*r,0,lip]],12)
 }
 // Choose actual, uninterrupted chords. Missing or erased roots get no hardware.
 function station(dx,d){
   const p=sample(axis+dx,d);
   return p&&sample(axis+dx,d+.36)&&sample(axis+dx,d-.36)?p:null
 }
 if(width<6||length<8)return;
 // Probe ahead of an intact radome. Do not bridge an eraser cut.
 if(model.jet){
   for(let z=length*.5;z>length*.43;z-=.12){
     const p=sample(axis,z);
     if(!p||!sample(axis,z-.45))continue;
     const y=(p[1]+p[3])*.5;
     lathe(axis,y,z,[[-.6,.068],[-.12,.085,iron],[.04,.066,steel],[.11,.052,amber],[.70,.023,lip],[.83,0,iron]],10);
     break
   }
 }
 for(const sign of [-1,1]){
   const x=sign*width*.192;
   const root=station(x,-length*.075)||station(x,0)||station(x,length*.09);
   if(!root)continue;
   const [X,Y,Z]=root;
   // Dorsal airbrake with silver hinge barrel and a telescoping ram.
   const edge=sample(X,Z-.83);
   if(edge){
     const hinge=Math.max(Y,edge[1])+.04;
     point=(x,y,z)=>tag(v(x,y,z),8,Z-z,y-hinge);
     box(X,hinge,Z-.41,.29,.038,.41,iron);
     box(X,hinge+.044,Z-.43,.255,.012,.34,steel);
     if(close)for(let j=0;j<5;j++)box(X,hinge+.061,Z-.22-j*.097,.19,.008,.016,rubber);
     point=(x,y,z)=>tag(v(x,y,z),13);
     box(X,Y,Z,.33,hinge-Y+.014,.065,iron);
     for(const s of [-1,1])box(X+s*.20,hinge+.025,Z,.05,.044,.081,lip);
     point=(x,y,z)=>tag(v(x,y,z),9,Math.max(0,y-Y+.2)*2);
     box(X,Y-.09,Z-.57,.042,.11,.042,lip);
     point=v
   }
   // Exposed rib ends and wiring follow the same cut line as Dynamics.
   if(!globalThis.Dynamics)continue;
   const shape=Dynamics.profile(model),reach=sign<0?shape.left:shape.right;
   for(let j=-4;j<=4;j++){
     const z=Z+j*.27,cut=sign*Math.max(shape.root,reach*.59+.24*Math.sin(6*z)+.11*Math.cos(13*z));
     const p=sample(cut,z);
     if(!p||!sample(cut+sign*.38,z))continue;
     point=(x,y,z)=>tag(v(x,y,z),10,sign);
     box(cut,0,z,.22,.035,.052,j%3?steel:amber);
     if(close)box(cut+sign*.18,-.056,z,.14,.017,.017,j%2?0x923d23:rubber);
     point=v
   }
 }
 // Only fit a tricycle set if all three mounting locations exist.
 const legs=[station(0,length*.235),station(-width*.105,-length*.092),station(width*.105,-length*.092)];
 if(legs.every(Boolean))for(const [x,,z,y] of legs){
   point=(X,Y,Z)=>tag(v(X,Y,Z),12,Y-y,Z-z);
   const h=y-1.65;
   box(x,y-.47,z,.098,.53,.10,steel);
   box(x,y-1.25,z,.064,.43,.07,lip);
   box(x,y-.89,z,.139,.09,.13,iron);
   box(x-.12,y-.55,z,.021,.64,.02,rubber);
   box(x+.20,y-.63,z,.028,.68,.32,0x74818c);
   lathe(x,h,z,[[-.16,0],[-.16,.15,iron],[-.135,.21,steel],[-.138,.29,rubber],[-.09,.34,rubber],[.09,.34,0x242832],[.138,.29,rubber],[.135,.21,rubber],[.16,.15,steel],[.16,0,iron]],close?20:10,true);
   if(close)for(let i=0;i<10;i++){
     const a=tau*i/10;
     box(x,h+.105*Math.cos(a),z+.105*Math.sin(a),.17,.015,.015,lip);
     box(x,h+.337*Math.cos(a),z+.337*Math.sin(a),.094,.008,.008,rubber)
   }
   point=v
 }
}

const inspectionCache=new WeakMap();
function inspectionMesh(model,gear,battle=false){
 const variant=battle?2:+gear;
 let variants=inspectionCache.get(model);
 if(!variants){variants=[];inspectionCache.set(model,variants)}
 if(variants[variant])return variants[variant];
 const r=model.rig||model.weaponRig,extra=[];
 for(let i=0;i<r.tri.length;i+=4){
   const type=r.motion[r.tri[i]]&255;
   if(battle&&type!==11&&type!==13||type===10||type===12&&!gear)continue;
   extra.push(r.tri[i],r.tri[i+1],r.tri[i+2],r.tri[i+3])
 }
 const v=new Float32Array(model.v.length+r.v.length),tri=new Int32Array(model.tri.length+extra.length);
 v.set(model.v);v.set(r.v,model.v.length);tri.set(model.tri);tri.set(extra,model.tri.length);
 return variants[variant]={...model,v,tri,normal:null,rig:null,weaponRig:null}
}

function prepareSkinNormals(model){
 const n=model.v.length/6;
 if(!model.normal){
   // Only the paint mesh uses smooth normals in software. Do not allocate
   // the expanded GPU stream or its flat-shaded triangles on CPU devices.
   const v=model.v,t=model.tri,normal=model.normal=new Float32Array(n*3);
   for(let i=0;i<t.length;i+=4){
     if(t[i+3])continue;
     const a=t[i]*6,b=t[i+1]*6,c=t[i+2]*6;
     const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],u=v[c]-v[a],h=v[c+1]-v[a+1],w=v[c+2]-v[a+2];
     const A=y*w-z*h,B=z*u-x*w,C=x*h-y*u;
     for(let j=i;j<i+3;j++){
       const p=t[j]*3;normal[p]+=A;normal[p+1]+=B;normal[p+2]+=C
     }
   }
   for(let p=0;p<n*3;p+=3){
     const len=Math.sqrt(normal[p]**2+normal[p+1]**2+normal[p+2]**2);
     if(len>1e-8){normal[p]/=len;normal[p+1]/=len;normal[p+2]/=len}
     else normal[p+1]=1
   }

 }
}

// The fitted model, detached preview and cached chase-camera views use
// one indexed mesh. Sample the equipped tile from exhaust to seeker.
const Ordnance=(()=>{
 const cache=new WeakMap(),fallback={};
 function round(art,detail){
   const key=art?.code?art:fallback;
   let pair=cache.get(key);if(!pair)cache.set(key,pair=[]);
   if(pair[+detail])return pair[+detail];
   const verts=[],faces=[],n=detail?14:7,steps=detail?15:8;
   const L=art?.h?1.05+.35*art.h/40:1.34;
   const point=(x,y,z)=>verts.push([x,y,z])-1;
   function quad(i,j,k,l,c){faces.push([i,j,k,c],[i,k,l,c])}
   const rings=[];
   function ring(z,r,c){
     const prev=rings.at(-1),row=[];
     for(let j=0;j<n;j++){
       const a=j*Math.PI*2/n;
       row.push(point(r*Math.cos(a),r*Math.sin(a),z))
     }
     if(prev)for(let j=0;j<n;j++){const k=(j+1)%n;quad(prev[j],prev[k],row[k],row[j],c)}
     rings.push(row)
   }
   ring(-L+.095,0);ring(-L+.095,.084,0x111823);ring(-L,.104,0x414c5a);
   ring(-L,.128,0xb6c0c8);ring(-L+.11,.137,0x475366);
   const fins=[];
   for(let i=0;i<=steps;i++){
     const t=i/steps,z=L*(-.9+1.72*t);
     let left=32,right=-1,body=0,violet=0;
     if(art?.code){
       const y=art.top+Math.round((art.h-1)*(1-t));
       for(let x=0;x<32;x++){
         const a=art.code[y*32+x];if(!a||a==='0')continue;
         left=Math.min(x,left);right=x;
         if(a!=='2')body++;if(a==='3')violet++
       }
     }
     const r=art?.code?.length?Math.min(.188,.088+body*.007):.137;
     const tip=t>.77?1-(t-.77)*1.86:1;
     ring(z,r*tip,violet>body*.55?0x695991:i===1?0xd28a31:i===steps-2?0xac4834:i===steps?0x708999:0xc8d3d9);
     fins.push([z,Math.max(r*.95,Math.min(.4,(right-left+1)*.018))])
   }
   ring(L*.86,.089,0x333f4c);ring(L*.89,.087,0x93bfc9);
   ring(L*.962,.058,0x235267);ring(L,.012,0x74c2d7);ring(L,0,0xe1ffff);
   for(let j=0;j<4;j++){
     const a=j*Math.PI*.5+Math.PI*.25;
     const p=(r,z,w=0)=>point(r*Math.cos(a)-w*Math.sin(a),r*Math.sin(a)+w*Math.cos(a),z);
     for(let i=1;i<fins.length;i++){
       const [z,r]=fins[i-1],[b,s]=fins[i];
       if(Math.max(r,s)<.19)continue;
       for(const w of [-.013,.013])quad(p(.09,z,w),p(r,z,w),p(s,b,w),p(.09,b,w),0x6c7987);
       quad(p(r,z,-.013),p(r,z,.013),p(s,b,.013),p(s,b,-.013),0xeab461)
     }
     quad(p(.09,-L*.54),p(.31,-L*.81),p(.32,-L*.95),p(.09,-L*.89),0x465669);
     if(detail)quad(p(.144,.04,-.016),p(.144,.38,-.016),p(.144,.38,.016),p(.144,.04,.016),0x344555)
   }
   return pair[+detail]={verts,faces,L,views:[]}
 }
 // A small bank of shaded projections avoids per-frame mesh draws for
 // rapidly moving distant projectiles. Rotation follows the velocity.
 function view(art,aspect){
   const mesh=round(art,false),index=Math.max(0,Math.min(7,Math.round(aspect*7)));
   if(mesh.views[index])return mesh.views[index];
   const el=document.createElement('canvas');el.width=el.height=144;
   const g=el.getContext('2d'),s=Math.max(.22,index/7),c=Math.sqrt(1-s*s),k=65/mesh.L;
   const v=mesh.verts.map(([x,y,z])=>[72+x*k,72+(y*c-z*s)*k,y*s+z*c]);
   const depth=f=>v[f[0]][2]+v[f[1]][2]+v[f[2]][2];
   for(const [a,b,d,col] of mesh.faces.slice().sort((a,b)=>depth(b)-depth(a))){
     const light=Math.min(1.2,Math.max(.48,1+(72-v[a][0])*.032));
     const channel=i=>Math.min(255,Math.round(((col>>i)&255)*light));
     g.fillStyle=g.strokeStyle='rgb('+channel(16)+','+channel(8)+','+channel(0)+')';
     g.beginPath();g.moveTo(...v[a].slice(0,2));g.lineTo(...v[b].slice(0,2));g.lineTo(...v[d].slice(0,2));g.closePath();g.fill();g.stroke()
   }
   return mesh.views[index]=el
 }
 function fit(model,sample,axis,length,width,detail,{v,tag,face,box,lathe,clampJaw}){
   const scale=model.flightScale,art=globalThis.Missiles?.current,mesh=round(art,detail);
   const rails=[],guns=[];
   // Sample actual underside vertices, never a point on the upper skin.
   function find(x,z,limit,apart){
     for(let r=0;r<=limit;r+=.23)for(let j=0;j<(r?12:1);j++){
       const u=x+r*Math.cos(j*Math.PI/6),w=z+r*Math.sin(j*Math.PI/6);
       const p=sample(u,w);
       if(p&&(!apart||rails.every(([a,,b])=>Math.abs(p[0]-a)>.91||Math.abs(p[2]-b)>3.05)))return p
     }
   }
   const candidates=model.ports.slice(1).map(([x,z])=>{
     const side=x/scale;
     const stock=model.jet&&interceptor.naturalWidth&&Math.abs(side)>3.5&&Math.abs(side)<7&&z/scale>0;
     return [side,z/scale-(stock?2.38:.95)]
   });
   if(!candidates.length)candidates.push([axis,0]);
   const anchor=find(axis,0,Math.min(10,length*.51),false);
   const add=p=>{
     const [x,,z,Y]=p,y=Y-.67,slot=rails.push([x,y,z])-1;
     box(x,Y-.16,z,.077,.21,.61,0x465363);
     box(x,Y-.355,z,.139,.059,.82,0x9daab3);
     box(x,Y-.422,z,.069,.026,.79,0x243345);
     for(const sign of [-1,1]){
       box(x,Y-.487,z+sign*.46,.118,.066,.064,0x687984);
       for(const side of [-1,1]){
         clampJaw(x+side*.139,Y-.55,z+sign*.46,slot,side);
         if(!detail)continue;
         box(x+side*.082,Y-.18,z+sign*.35,.017,.062,.064,0xbcc6cc);
         box(x+side*.14,Y-.351,z+sign*.62,.009,.031,.089,0xd49a49)
       }
     }
     const indices=mesh.verts.map(([u,w,d])=>tag(v(x+u,y+w,z+d),11,slot/8));
     for(const [a,b,c,col] of mesh.faces)face(indices[a],indices[b],indices[c],col)
   };
   // Alternate sides, outside in. Gun count and the player's damage budget
   // remain tied to the original drawing, independently of fitted rails.
   candidates.sort((a,b)=>Math.abs(b[0]-axis)-Math.abs(a[0]-axis)||a[0]-b[0]);
   while(candidates.length){
     let index=rails.length?candidates.findIndex(p=>(p[0]-axis)*(rails.at(-1)[0]-axis)<0):0;
     const [x,z]=candidates.splice(Math.max(index,0),1)[0],p=find(x,z,2,true);
     if(p)add(p)
   }
   if(!rails.length&&anchor)add(anchor);
   for(const sign of model.ports.length>1?[-1,1]:[0]){
     const p=find(axis+sign*Math.min(1.07,width*.085),length*.209,2.8,false)||anchor;
     if(!p)continue;
     const [x,,z,Y]=p,y=Y-.235;
     if(guns.some(a=>Math.abs(a[0]-x)<.24))continue;
     box(x,Y-.11,z,.167,.149,.59,0x536478);
     box(x,Y-.07,z+.31,.183,.107,.106,0x394657);
     if(detail)for(const side of [-1,1]){
       box(x+side*.166,Y-.11,z-.12,.009,.077,.25,0x273341);
       for(let j=0;j<4;j++)box(x+side*.179,Y-.112,z-.30+j*.115,.009,.052,.018,0x86979f)
     }
     lathe(x,y,z,[[-.53,.146],[.41,.139,0x354154],[.49,.132,0xa2adb3],[.64,.107,0x243240],[1.01,.088,0x526474],[1.03,.106,0x9da9ad],[1.26,.106,0x394453],[1.26,.071,0xc5d1d3],[1.14,.061,0x101720],[1.14,0,0x0b1016]],detail?12:7);
     if(detail)for(let i=0;i<4;i++)box(x,y-.108,z+.135*i,.087,.016,.024,0x141f2a);
     guns.push([x,y,z+1.26])
   }
   const world=pts=>pts.map(p=>p.map(x=>x*scale));
   model.racks={rails,guns,L:mesh.L};
   if(rails.length&&guns.length)model.armament={rails:world(rails),guns:world(guns)}
 }
 return {fit,view,round}
})();
