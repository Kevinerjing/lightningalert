// Sketch Wings • one small chalk tile per pilot, sampled directly by the game.
globalThis.Missiles=(()=>{
 'use strict';
 const W=32,H=40,N=W*H,key='missile.v1',cap=n=>Math.max(0,Math.min(1,n));
 const colors=['','#92ead3','#ffca66','#b9a1ff'];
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
 function tile(m){
   if(m.sprite)return m.sprite;
   const c=document.createElement('canvas');c.width=m.w;c.height=m.h;
   const g=c.getContext('2d');
   for(let i=0;i<N;i++)if(+m.code[i]){
     g.fillStyle=colors[m.code[i]];g.fillRect(i%W-m.left,Math.floor(i/W)-m.top,1,1)
   }
   return m.sprite=c
 }
 function draw(g,m,x,y,a,size){
   const c=tile(m),k=size/Math.max(c.width,c.height);
   g.save();g.globalCompositeOperation='source-over';g.translate(x,y);g.rotate(a);
   g.imageSmoothingEnabled=false;g.shadowColor='#152a47';g.shadowBlur=3;
   g.drawImage(c,-c.width*k/2,-c.height*k/2,c.width*k,c.height*k);g.restore()
 }
 function open(){
   if(cur||modal.open)return;
   let pixels=selected.code.split(''),tool=1,mirror=true,pen=null,history=[],draft;
   const fields=[['damage','Damage',60,''],['speed','Speed',660,''],['range','Range',810,' m'],['tracking','Tracking',100,'%'],['radius','Blast',56,' m'],['reload','Reload',11,' s']];
   const close=()=>modal.close();
   showModal(`<section id="missileLab" aria-label="Missile workshop">
    <header><h2>Draw missile</h2><button id="mlClose" aria-label="Cancel">✕</button></header>
    <div class="mlGrid"><div class="mlPad"><canvas width="384" height="480" aria-label="Missile sketch, nose up"></canvas><small>▲ NOSE</small></div>
    <div class="mlSide">
      <div class="mlTools">${['Body','Fins','Engine','Erase'].map((t,i)=>'<button data-ink="'+((i+1)%4)+'">'+t+'</button>').join('')}</div>
      <p id="mlTip"></p><div id="mlStats">${fields.map(([id,name])=>'<label>'+name+'<b></b><meter min="0" max="1"></meter></label>').join('')}</div>
      <strong id="mlEffect"></strong>
      <p id="mlStatus" role="status"></p>
    </div></div>
    <div class="mlActions"><button id="mlMirror" aria-pressed="true">Mirror</button><button id="mlUndo">Undo</button><button id="mlClear">Clear</button><button id="mlReset">Starter</button><button id="mlSave">Equip</button></div>
    <p>Press Q or tap Gun / Missile in battle. All mounts share one reload.</p>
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
     g.clearRect(0,0,384,480);
     for(let i=0;i<N;i++)if(+pixels[i]){
       g.fillStyle=colors[pixels[i]];g.fillRect(i%W*12,Math.floor(i/W)*12,12,12)
     }
     if(mirror){g.fillStyle='#ffffff66';g.fillRect(191,0,2,480)}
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
     if(e.pointerId!==pen?.id)return;
     const r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*W/r.width),y=Math.floor((e.clientY-r.top)*H/r.height);
     if(x<0||x>=W||y<0||y>=H){pen.x=null;return}
     const a=pen.x??x,b=pen.x==null?y:pen.y,n=Math.max(1,Math.abs(x-a),Math.abs(y-b));
     for(let i=1;i<=n;i++)mark(Math.round(a+(x-a)*i/n),Math.round(b+(y-b)*i/n));
     pen.x=x;pen.y=y;update()
   }
   board.onpointerdown=e=>{
     if(pen||e.button!==0)return;
     e.preventDefault();board.setPointerCapture(e.pointerId);remember();pen={id:e.pointerId};move(e)
   };
   board.onpointermove=move;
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
   select(1);update()
 }
 return {get current(){return selected},decode,stats,draw,open}
})();
