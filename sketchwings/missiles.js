// Sketch Wings • one small chalk tile per pilot, sampled directly by the game.
globalThis.Missiles=(()=>{
 'use strict';
 const W=32,H=40,N=W*H,key='missile.v1',cap=n=>Math.max(0,Math.min(1,n));
 function starter(){
   const a=Array(N).fill('0');
   for(let y=4;y<37;y++)for(let x=0;x<W;x++){
     const d=Math.abs(x-15.5);
     if(d<Math.min(4,(y-3)*.8)&&y<33)a[y*W+x]='1';
     else if(d<10&&y>19+d&&y<=31)a[y*W+x]='2';
     if(y>=32&&d<3&&y+d<37)a[y*W+x]='3';
   }
   return a.join('')
 }
 const preset=starter();
 function stats(code){
   if(typeof code!=='string'||code.length!==N||/[^0-3]/.test(code))return null;
   let top=H,left=W,right=-1,end=-1,ink=0,gold=0,violet=0,seed;
   for(let i=0;i<N;i++)if(code[i]!=='0'){
     const x=i%W,y=Math.floor(i/W);
     left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);end=Math.max(end,y);
     ink++;seed=i;if(code[i]==='2')gold++;if(code[i]==='3')violet++;
   }
   if(!ink)return null;
   const seen=new Uint8Array(N),stack=[seed];seen[seed]=1;let joined=0;
   while(stack.length){
     const i=stack.pop();joined++;
     for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
       const t=i+j*W+k;
       if(i%W+k>=0&&i%W+k<W&&t>=0&&t<N&&!seen[t]&&code[t]!=='0'){seen[t]=1;stack.push(t)}
     }
   }
   const w=right-left+1,h=end-top+1;
   let nose=0;
   for(let i=top*W;i<(top+Math.ceil(h/5))*W;i++)if(code[i]!=='0')nose++;
   // Arcade budgets are bounded, including a completely painted tile.
   const size=cap(ink/540),wide=cap(w/32),long=cap(h/40),fin=cap(gold/86),glow=cap(violet/64);
   const round=cap(nose/(Math.ceil(h/5)*Math.min(w,12)));
   const damage=Math.round(18+32*size+10*(1-round));
   const speed=Math.round(420+240*glow-95*wide-65*fin);
   const range=Math.round(410+400*long-100*glow);
   const tracking=Math.round(54+42*fin-26*long);
   const radius=Math.round(12+26*wide+18*round);
   const reload=Math.round((4+5*size+1.6*glow)*10)/10;
   return {code,damage,speed,range,tracking,radius,reload,angle:.12+tracking*.003,
     style:round>.64?'Ripple':wide>.66?'Starburst':'Spark',left,top,w,h,
     error:joined!==ink?'Connect every mark to the drawing.':ink<12||h<5?'Draw a little more to equip.':''};
 }
 const basic=stats(preset);
 function decode(code){const m=stats(code);return m&&!m.error?m:basic}
 let selected=decode(read(key,preset));
 // Trace closed contours in design space. Keep the compact shared tile for
 // stats and networking, but never enlarge its individual cells on screen.
 function outline(code,kind){
   const edges=new Map(),stride=W+1,path=new Path2D();
   const inside=i=>kind?code[i]===kind:code[i]!=='0';
   const edge=(a,b)=>{
     if(!edges.has(a))edges.set(a,[]);
     edges.get(a).push(b)
   };
   let l=W,r=0,t=H,b=0;
   for(let i=0;i<N;i++)if(inside(i)){
     const x=i%W,y=Math.floor(i/W),a=y*stride+x;
     l=Math.min(x,l);r=Math.max(x+1,r);t=Math.min(t,y);b=Math.max(b,y+1);
     if(!y||!inside(i-W))edge(a,a+1);
     if(x===W-1||!inside(i+1))edge(a+1,a+stride+1);
     if(y===H-1||!inside(i+W))edge(a+stride+1,a+stride);
     if(!x||!inside(i-1))edge(a+stride,a)
   }
   if(!edges.size)return null;
   while(edges.size){
     const start=edges.keys().next().value;
     let points=[],a=start;
     do{
       points.push([a%stride,Math.floor(a/stride)]);
       const list=edges.get(a),next=list.pop();
       if(!list.length)edges.delete(a);
       a=next
     }while(a!==start);
     const n=points.length;
     // Average along the perimeter, retaining thin strokes and interior holes.
     for(let pass=0;pass<(n>16?5:1);pass++)points=points.map(([x,y],i)=>{
       const p=points[(i+n-1)%n],q=points[(i+1)%n];
       return [(p[0]+x*2+q[0])/4,(p[1]+y*2+q[1])/4]
     });
     path.moveTo((points[n-1][0]+points[0][0])/2,(points[n-1][1]+points[0][1])/2);
     points.forEach(([x,y],i)=>{
       const q=points[(i+1)%n];path.quadraticCurveTo(x,y,(x+q[0])/2,(y+q[1])/2)
     });
     path.closePath()
   }
   return {path,l,r,t,b}
 }
 function finish(g,m){
   const hull=outline(m.code),{path,l,r,t,b}=hull;
   const body=outline(m.code,'1')||hull;
   function gradient(x0,x1,colors){
     const grad=g.createLinearGradient(x0,0,x1,0);
     colors.forEach(([at,color])=>grad.addColorStop(at,color));return grad
   }
   function stripe(y,width,fill){
     g.fillStyle=fill;g.fillRect(l,y,r-l,width)
   }
   g.save();g.lineJoin='round';
   g.strokeStyle='#081d30';g.lineWidth=.24;g.stroke(path);
   g.clip(path,'evenodd');
   g.fillStyle=gradient(body.l,body.r,[[0,'#304659'],[.08,'#8aa6b2'],[.26,'#deeff1'],[.35,'#fff'],[.55,'#c2d7de'],[.8,'#728998'],[.94,'#354d5e'],[1,'#a0b6c3']]);
   g.fillRect(l,t,r-l,b-t);
   const h=body.b-body.t;
   if(h>6){
     const cap=body.t+h*.18;
     stripe(body.t,h*.18,'#123644b5');stripe(cap,.11,'#f4ffff');
     stripe(cap+.24,.38,'#188780');stripe(cap+.64,.1,'#193740');
     for(const f of [.31,.66,.88]){
       const y=body.t+h*f;
       stripe(y,.075,'#122c4088');stripe(y+.08,.07,'#fff9')
     }
     stripe(body.t+h*.78,.56,'#14786e');stripe(body.t+h*.81,.14,'#1c3b4a');
     const u=body.l+(body.r-body.l)*.31;
     g.fillStyle='#294251a6';
     for(let j=0;j<5;j++)g.fillRect(u,body.t+h*.45+j*.36,.53,.15)
   }
   for(const kind of ['2','3']){
     const part=outline(m.code,kind);if(!part)continue;
     const {path:p,l:a,r:d,t:top,b:end}=part;
     g.save();g.clip(p,'evenodd');
     g.fillStyle=gradient(a,d,kind==='2'?
       [[0,'#8d4724'],[.09,'#ffcf74'],[.25,'#c27732'],[.5,'#6a3a24'],[.78,'#995127'],[.96,'#f2aa47'],[1,'#ffe2a8']]:
       [[0,'#262942'],[.22,'#747193'],[.33,'#cec7e7'],[.58,'#655985'],[.83,'#272744'],[1,'#9182bd']]);
     g.fillRect(a,top,d-a,end-top);
     if(kind==='2'){
       stripe(end-.86,.26,'#ffe7a3');stripe(end-.57,.45,'#553629a0')
     }else{
       for(let y=top+.16;y<end;y+=.48){stripe(y,.14,'#121c32ac');stripe(y+.15,.07,'#e2daff99')}
       stripe(end-.54,.34,'#a6dfff')
     }
     g.lineWidth=.22;g.strokeStyle='#fffc';g.stroke(p);g.restore();
     g.lineWidth=.065;g.strokeStyle='#182739';g.stroke(p)
   }
   g.strokeStyle='#10283899';g.lineWidth=.28;g.stroke(path);
   g.strokeStyle='#ffffffce';g.lineWidth=.105;g.stroke(path);g.restore()
 }
 function tile(m){
   if(m.sprite)return m.sprite;
   const c=document.createElement('canvas'),scale=8;
   c.width=(m.w+1)*scale;c.height=(m.h+1)*scale;
   const g=c.getContext('2d');
   g.scale(scale,scale);g.translate(.5-m.left,.5-m.top);finish(g,m);
   return m.sprite=c
 }
 function draw(g,m,x,y,a,size){
   const c=tile(m),k=size/Math.max(c.width,c.height),tail=c.height*k*.45;
   g.save();g.translate(x,y);g.rotate(a);
   const flare=g.createRadialGradient(0,tail,0,0,tail,size*.24);
   flare.addColorStop(0,'#fffddd');flare.addColorStop(.24,'#83dfffca');flare.addColorStop(1,'#358aff00');
   g.fillStyle=flare;g.fillRect(-size*.25,tail-size*.25,size*.5,size*.5);
   g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
   g.shadowColor='#102639';g.shadowBlur=2;
   g.drawImage(c,-c.width*k/2,-c.height*k/2,c.width*k,c.height*k);g.restore()
 }
 function open(){
   if(cur||modal.open)return;
   let pixels=selected.code.split(''),tool=1,mirror=true,pen=null,history=[],draft;
   const fields=[['damage','Damage',60,''],['speed','Speed',660,''],['range','Range',810,' m'],['tracking','Tracking',100,'%'],['radius','Blast',56,' m'],['reload','Reload',11,' s']];
   const close=()=>modal.close();
   showModal(`<section id="missileLab" aria-label="Missile workshop">
    <header><button id="mlClose" aria-label="Cancel">‹ Back</button><h2>Draw missile</h2><button id="mlFull" aria-label="Toggle full screen" title="Full screen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5"/></svg></button><button id="mlSave">Equip</button></header>
    <div class="mlGrid"><div class="mlStage"><div class="mlPad"><canvas width="960" height="1200" aria-label="Missile sketch, nose up"></canvas><small>▲ NOSE</small><span id="mlBrush" hidden></span></div></div>
    <div class="mlSide">
      <div class="mlTools">${['Body','Fins','Engine','Erase'].map((t,i)=>'<button data-ink="'+((i+1)%4)+'">'+t+'</button>').join('')}</div>
      <p id="mlTip"></p><strong id="mlEffect"></strong><div id="mlStats">${fields.map(([id,name])=>'<label>'+name+'<b></b><meter min="0" max="1"></meter></label>').join('')}</div>
      <p id="mlStatus" role="status"></p>
    </div></div>
    <div class="mlActions"><button id="mlMirror" aria-pressed="true">Mirror</button><button id="mlUndo">Undo</button><button id="mlClear">Clear</button><button id="mlReset">Starter</button></div>
    <p class="mlHelp">Press Q or tap the mode button during battle.</p>
   </section>`,close);
   const board=$('#missileLab canvas'),g=board.getContext('2d'),tools=$$('#missileLab [data-ink]');
   const labels=$$('#mlStats label');
   function select(n){
     tool=n;tools.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.ink===n));
     $('#mlTip').textContent=[
       'Erase ink to reshape your sketch. Keep all the pieces connected.',
       'Bigger hits harder but reloads slower. Long adds range at the cost of tracking. Wide trades speed for blast.',
       'Draw gold fins. More gold improves tracking but slows the missile.',
       'Draw violet engine marks. More violet adds speed but cuts range and slows reload.'
     ][n]
   }
   function update(){
     draft=stats(pixels.join(''));
     g.setTransform(board.width/W,0,0,board.height/H,0,0);
     g.clearRect(0,0,W,H);
     if(mirror){
       g.save();g.beginPath();g.moveTo(W/2,0);g.lineTo(W/2,H);g.setLineDash([.38,.38]);
       g.lineWidth=.065;g.strokeStyle='#a8d8dd80';g.stroke();g.restore()
     }
     if(draft)finish(g,draft);
     labels.forEach((l,i)=>{
       const [id,,max,unit]=fields[i],v=draft?.[id]||0;
       l.querySelector('b').textContent=draft?v+unit:'–';
       l.querySelector('meter').value=draft?(id==='reload'?(max-v)/7:v/max):0
     });
     $('#mlEffect').textContent=draft?draft.style+' burst':'New sketch';
     $('#mlStatus').textContent=draft?.error||(!draft?'Draw with your finger or mouse.':'A narrow tip adds damage. A broad tip spreads the blast. Shorter reload is better.');
     $('#mlSave').disabled=!!pen||!draft||!!draft.error;
     $('#mlUndo').disabled=!history.length||!!pen
   }
   function remember(){history.push(pixels.slice());if(history.length>40)history.shift()}
   function mark(x,y){
     for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
       const u=x+dx,v=y+dy;
       if(u<0||u>=W||v<0||v>=H)continue;
       pixels[v*W+u]=String(tool);if(mirror)pixels[v*W+W-1-u]=String(tool)
     }
   }
   function move(e){
     const r=board.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
     if(e.pointerType==='mouse'){
       const cursor=$('#mlBrush');cursor.hidden=false;
       cursor.style.left=u*100+'%';cursor.style.top=v*100+'%'
     }
     if(e.pointerId!==pen?.id)return;
     const x=Math.floor(u*W),y=Math.floor(v*H);
     if(x<0||x>=W||y<0||y>=H){pen.x=null;return}
     if(pen.x===x&&pen.y===y)return;
     const a=pen.x??x,b=pen.x==null?y:pen.y,n=Math.max(1,Math.abs(x-a),Math.abs(y-b));
     for(let i=1;i<=n;i++)mark(Math.round(a+(x-a)*i/n),Math.round(b+(y-b)*i/n));
     pen.x=x;pen.y=y;update()
   }
   board.onpointerdown=e=>{
     if(pen||e.button!==0)return;
     e.preventDefault();board.setPointerCapture(e.pointerId);remember();pen={id:e.pointerId};move(e)
   };
   board.onpointermove=move;
   board.onpointerleave=()=>$('#mlBrush').hidden=true;
   $('#mlFull').onclick=()=>globalThis.Computer?.fullscreen();
   $('#mlFull').hidden=!(document.documentElement?.requestFullscreen||document.documentElement?.webkitRequestFullscreen);
   board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
     if(e.pointerId!==pen?.id)return;
     if(e.type==='pointerup')move(e);else pixels=history.pop();
     pen=null;update()
   };
   tools.forEach(b=>b.onclick=()=>{if(!pen)select(+b.dataset.ink)});
   $('#mlClose').onclick=close;
   $('#mlMirror').onclick=e=>{if(!pen){mirror=!mirror;e.currentTarget.setAttribute('aria-pressed',mirror);update()}};
   $('#mlClear').onclick=()=>{if(!pen){remember();pixels.fill('0');select(1);update()}};
   $('#mlReset').onclick=()=>{if(!pen){remember();pixels=preset.split('');update()}};
   $('#mlUndo').onclick=()=>{if(!pen&&history.length){pixels=history.pop();update()}};
   $('#mlSave').onclick=()=>{
     if(pen||!draft||draft.error)return;
     selected=draft;const stored=save(key,draft.code);close();
     tip('<b>'+draft.style+' equipped</b> · '+draft.damage+' damage · '+draft.reload+' s reload'+(stored?'':' · This session only'))
   };
   function resize(){
     const r=board.getBoundingClientRect();
     const unit=Math.max(12,Math.min(64,Math.ceil(r.width*(globalThis.devicePixelRatio||1)/W)));
     if(board.width!==unit*W){board.width=unit*W;board.height=unit*H;update()}
   }
   if(typeof ResizeObserver!=='undefined'){
     const observer=new ResizeObserver(resize);observer.observe(board);
     modal.addEventListener('close',()=>observer.disconnect(),{once:true})
   }
   select(1);resize();update()
 }
 return {get current(){return selected},decode,stats,draw,open}
})();
