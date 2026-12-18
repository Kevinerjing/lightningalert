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
 // A repeatable mirrored sketch per pilot. Guests can recreate the art
 // from the squad without adding drawing data to every network frame.
 const botArt=new WeakMap();
 function bot(design,id=design?.id||0){
   if(design&&botArt.has(design))return botArt.get(design);
   let seed=id+17;
   for(const ch of (design?.style||'')+(design?.ink||''))seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
   const pick=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
   const theme=(id+pick(3))%3;
   const length=27+pick(11),width=[3,5,4][theme]+pick(2);
   const crown=[9,3,7][theme]+pick(3),band=3+pick(4),spread=4+pick(6);
   const tile=Array(N).fill('0'),top=Math.floor((H-length)/2);
   const ribbon=pick(3),offset=pick(4);
   for(let y=0;y<length;y++){
     const u=y/length;
     const half=Math.min(width,Math.ceil(width*(y+1)/crown),length-y+1);
     const flare=Math.max(0,1-Math.abs(y-(length-band-2-offset))/(5+ribbon));
     const petals=theme===2?Math.max(0,1-Math.abs(u-.38)*12)*.7:0;
     const edge=half+Math.round(spread*Math.max(flare,petals));
     for(let x=0;x<edge;x++){
       const ink=x>=half?'2':y>=length-band?'3':'1';
       const row=(top+y)*W;tile[row+15-x]=tile[row+16+x]=ink
     }
   }
   const m=stats(tile.join(''));
   m.bot=true;
   if(design)botArt.set(design,m);
   return m
 }
 function preview(g,m){
   const scale=Math.min(510/m.w,454/m.h);
   g.save();g.translate(350,276);g.scale(scale,scale);
   g.translate(-m.left-m.w/2,-m.top-m.h/2);finish(g,m);g.restore()
 }
 const basic=stats(preset);
 function decode(code){const m=stats(code);return m&&!m.error?m:basic}
 let selected=decode(read(key,preset));
 // Trace closed contours in design space. Keep the compact shared tile for
 // stats and networking, but never enlarge its individual cells on screen.
 function outline(code,kind){
   const edges=new Map(),stride=W+1,path=new Path2D();
   const facets=[];
   const inside=i=>kind==='shell'?code[i]!=='0'&&code[i]!=='2':kind?code[i]===kind:code[i]!=='0';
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
     if(kind==='2'){
       // Preserve hard corners. Work in a common orientation so mirrored
       // brush strokes resolve to exactly the same facets on each side.
       const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
       const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),end=Math.max(...ys);
       const mirror=left+right<W;
       if(mirror)points.reverse();
       const side=mirror?-1:1;
       let anchor=0;
       for(let i=1;i<n;i++){
         const [x,y]=points[i],[u,v]=points[anchor];
         if(y<v||y===v&&side*x<side*u)anchor=i
       }
       points=points.slice(anchor).concat(points.slice(0,anchor+1));
       const corners=[];
       const area=Math.abs(points.slice(0,n).reduce((v,[x,y],i)=>v+x*points[i+1][1]-y*points[i+1][0],0))/2;
       const tolerance=area<=n*.50 ? .48 : n>=14 ? 1.08 : .73;
       function simplify(i,j){
         const [x,y]=points[i],dx=points[j][0]-x,dy=points[j][1]-y;
         let worst=tolerance,split=0;
         for(let k=i+1;k<j;k++){
           const u=points[k][0]-x,v=points[k][1]-y;
           const t=cap((u*dx+v*dy)/(dx*dx+dy*dy||1));
           const distance=Math.hypot(u-t*dx,v-t*dy);
           if(distance>worst){worst=distance;split=k}
         }
         if(split){simplify(i,split);simplify(split,j)}
         else corners.push(points[i])
       }
       // Retain the contact edge and outermost point even on a short mark.
       const root=mirror?right:left;
       const tip=points.findIndex(([x])=>x===(mirror?left:right));
       const heel=points.findLastIndex(([x,y])=>x===root&&y===end);
       const breaks=[0,tip,heel,n].filter(i=>i>=0).sort((a,b)=>a-b);
       for(let i=1;i<breaks.length;i++)if(breaks[i]>breaks[i-1])simplify(breaks[i-1],breaks[i]);
       const ring=corners.length>=3?corners:points.slice(0,n);
       const panel=new Path2D();
       for(const shape of [path,panel]){
         shape.moveTo(...ring[0]);
         for(let j=1;j<ring.length;j++)shape.lineTo(...ring[j]);
         shape.closePath()
       }
       facets.push({panel,left,right,top,end,side,ring});
       continue
     }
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
   return {path,l,r,t,b,facets}
 }
 // Shade every painted island in its own bounds. The shared even-odd
 // clip keeps eraser holes open and the underlying drawing stays untouched.
 function paintFins(g,art){
   if(!art)return;
   g.save();g.lineJoin='round';
   g.strokeStyle='#0b1928';g.lineWidth=.16;g.stroke(art.path);
   g.clip(art.path,'evenodd');
   for(const {panel,left,right,top,end,side,ring} of art.facets){
     const w=right-left,h=end-top,root=side<0?right:left;
     g.save();g.clip(panel,'evenodd');
     g.translate(root,top);g.scale(side,1);
     const metal=g.createLinearGradient(0,0,w,h*.17);
     const palette=side<0?['#273445','#718498','#ced6dc','#a6b4c0','#687b8b']:
       ['#0f1c2b','#44566b','#95a8bc','#768b9d','#45576e'];
     [0,.09,.33,.73,1].forEach((t,i)=>metal.addColorStop(t,palette[i]));
     g.fillStyle=metal;g.fillRect(0,0,w,h);
     const sky=g.createLinearGradient(0,0,w*.32,h);
     sky.addColorStop(0,'#faf8ef86');sky.addColorStop(.43,'#cedff23a');
     sky.addColorStop(.66,'#26354926');sky.addColorStop(1,'#0c1a3390');
     g.fillStyle=sky;g.fillRect(0,0,w,h);
     if(w>=2&&h>=2){
       // Two differently lit faces meet at the longest visible crease.
       const tip=ring.filter(([x])=>x===root+side*w);
       const apex=tip.reduce((v,p)=>v+p[1]-top,0)/tip.length;
       const ridge=h*.58;
       g.fillStyle='#142c495c';g.beginPath();g.moveTo(0,ridge);
       g.lineTo(w,apex);g.lineTo(w,h);g.lineTo(0,h);g.fill();
       g.beginPath();g.moveTo(0,ridge);g.lineTo(w,apex);
       g.lineWidth=.065;g.strokeStyle='#e6f6ff9b';g.stroke();
       g.fillStyle='#0b192b7a';g.fillRect(w*.13,0,.07,h);
       g.fillStyle='#fffce884';g.fillRect(w*.13+.07,0,.047,h);
       const edge=g.createLinearGradient(0,0,w,0);
       for(const [p,c] of [[0,'#08121fc9'],[.095,'#0c182b63'],[.24,'#10233800'],[.88,'#09192e00'],[1,'#15273e77']])edge.addColorStop(p,c);
       g.fillStyle=edge;g.fillRect(0,0,w,h);
       g.fillStyle='#172738b5';g.fillRect(w*.89,0,w*.11,h);
       g.fillStyle='#caa256';g.fillRect(w*.85,0,w*.04,h);
       g.fillStyle='#fff1bd';g.fillRect(w*.85,0,.036,h);
       for(let i=0;i<64;i++){
         g.fillStyle=i%2?'#08122d22':'#f2f5e931';
         g.fillRect(w*((i*41)%67)/67,h*((i*29)%71)/71,.024,h*.21)
       }
       for(let y=.46;y<h;y+=.88){
         g.fillStyle='#152030bd';g.fillRect(w*.13+.17,y,.105,.105);
         g.fillStyle='#f6ffffa0';g.fillRect(w*.13+.17,y+.085,.105,.044)
       }
     }
     g.restore();
     g.save();g.clip(panel,'evenodd');
     const bevel=g.createLinearGradient(left,top,left,end);
     bevel.addColorStop(0,'#fffaf1');bevel.addColorStop(.68,'#dae6f5');bevel.addColorStop(1,'#203149');
     g.lineWidth=.36;g.strokeStyle=bevel;g.stroke(panel);
     g.lineWidth=.085;g.strokeStyle='#273849';g.stroke(panel);
     g.restore()
   }
   g.restore()
 }
 // A wide brush can join both painted sides over the middle. Fit a
 // separate pair of panels to each such island, preserving the source tile.
 function separatePanels(m){
   const code=m.code;
   if(!code.includes('2')||!code.includes('1'))return {code};
   const centers=[];
   for(let y=0;y<H;y++){
     const row=code.slice(y*W,y*W+W),x=row.indexOf('1');
     if(x>=0)centers.push((x+row.lastIndexOf('1')+1)/2)
   }
   const axis=Math.round(centers.sort((a,b)=>a-b)[centers.length>>1]);
   const seen=new Uint8Array(N),panels=[],display=code.split('');
   for(let i=0;i<N;i++){
     if(code[i]!=='2'||seen[i])continue;
     const cells=[i];seen[i]=1;
     let l=W,r=0,t=H,b=0;
     for(let j=0;j<cells.length;j++){
       const k=cells[j],x=k%W,y=Math.floor(k/W);
       l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
       for(const a of [k-W,k+W,k-1,k+1]){
         if(code[a]==='2'&&!seen[a]&&Math.abs(x-a%W)<=1){cells.push(a);seen[a]=1}
       }
     }
     const span=Math.min(axis-l,r-axis);
     if(span<3||b-t<4||cells.length<16)continue;
     const core=Math.min(3,Math.max(1,Math.floor(span*.46)));
     for(const k of cells)display[k]=Math.abs(k%W+.5-axis)<core?'1':'0';
     for(const side of [-1,1]){
       const lo=side<0?l:axis+core,hi=side<0?axis-core:r;
       let top=b,end=t;
       for(const k of cells)if(k%W>=lo&&k%W<hi){
         const y=Math.floor(k/W);top=Math.min(top,y);end=Math.max(end,y+1)
       }
       const root=axis+side*(core-.42),tip=side<0?lo:hi;
       const h=end-top,w=Math.abs(tip-root);
       const ring=[[root,top],[tip,top+h*.62],[tip,end-h*.04],
         [tip-side*w*.19,end],[root,end-h*.13]];
       const panel=new Path2D();panel.moveTo(...ring[0]);
       for(const p of ring.slice(1))panel.lineTo(...p);
       panel.closePath();
       panels.push({path:panel,facets:[{panel,ring,side,top,end,left:Math.min(root,tip),right:Math.max(root,tip)}]})
     }
   }
   return {code:panels.length?display.join(''):code,panels}
 }
 function finish(g,m){
   const {code,panels}=separatePanels(m);
   const fins=outline(code,'2'),shell=outline(code,'shell');
   // Bridge subpixel gaps where the hard facets meet a rounded body.
   if(shell&&fins){
     g.save();g.fillStyle='#36495b';
     for(let i=0;i<N;i++)if(code[i]==='2'){
       const x=i%W,y=Math.floor(i/W);
       if(x>0&&'13'.includes(code[i-1]))g.fillRect(x-.42,y,.84,1);
       if(x<W-1&&'13'.includes(code[i+1]))g.fillRect(x+.58,y,.84,1)
     }
     g.restore()
   }
   if(panels)for(const panel of panels)paintFins(g,panel);
   paintFins(g,fins);if(!shell)return;
   const hull=shell,{path,l,r,t,b}=hull;
   const body=outline(code,'1')||hull;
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
   g.fillStyle=gradient(body.l,body.r,[[0,'#394558'],[.08,'#acb4b6'],[.26,'#ebe8dd'],[.35,'#fffdf4'],[.55,'#d5d5ce'],[.8,'#88929a'],[.94,'#354d5e'],[1,'#a0b6c3']]);
   g.fillRect(l,t,r-l,b-t);
   const h=body.b-body.t;
   if(h>6){
     const cap=body.t+h*.18;
     stripe(body.t,h*.18,'#fbf8ee36');stripe(cap,.11,'#f4ffff');
     stripe(cap+.24,.38,'#a53f32bd');stripe(cap+.64,.1,'#193740');
     for(const f of [.31,.66,.88]){
       const y=body.t+h*f;
       stripe(y,.075,'#122c4088');stripe(y+.08,.07,'#fff9')
     }
     stripe(body.t+h*.78,.56,'#bc8823ce');stripe(body.t+h*.81,.14,'#1c3b4a');
     const width=body.r-body.l,u=body.l+width*.31;
     for(const t of [.18,.31,.66,.88]){
       const v=body.t+h*t;
       for(let j=0;j<11;j++){
         const x=body.l+width*(.5-.475*Math.cos((j+.5)*Math.PI/11));
         g.fillStyle='#21263596';g.fillRect(x,v-.21,.077,.092);
         g.fillStyle='#fffffbb0';g.fillRect(x,v-.13,.076,.043)
       }
     }
     g.save();g.translate(body.l+width*.58,body.t+h*.35);g.rotate(Math.PI/2);
     g.fillStyle='#1b2534c9';g.font='bold 12px sans-serif';
     const unit=Math.min(width/85,h/320);g.scale(unit,unit);
     g.fillText('SW  /  07',0,0);
     for(let i=0;i<4;i++)g.fillRect(0,4+i*3,30+(i*13)%26,1.3);
     g.restore();
     g.strokeStyle='#15263888';g.lineWidth=.058;
     g.strokeRect(u-.29,body.t+h*.43,1.09,2.52);
     g.fillStyle='#294251a6';
     for(let j=0;j<5;j++)g.fillRect(u,body.t+h*.45+j*.36,.53,.15)
   }
   if(panels)for(const {facets:[f]} of panels){
     const root=f.side<0?f.right:f.left,span=f.end-f.top;
     g.save();g.translate(root,f.top);g.scale(-f.side,1);
     g.fillStyle=gradient(-.6,.95,[[0,'#071022bb'],[.32,'#27364caa'],[1,'#11243900']]);
     g.fillRect(-.6,0,1.55,span*.88);
     g.fillStyle=gradient(-.36,.34,[[0,'#142536'],[.38,'#dbe6e9'],[.65,'#748696'],[1,'#263540']]);
     g.fillRect(-.36,.24,.7,span*.84);
     g.fillStyle='#182535';
     for(let y=.56;y<span*.84;y+=1.55)g.fillRect(-.11,y,.16,.16);
     g.restore()
   }
   const part=outline(code,'3');
   if(part){
     const {path:p,l:a,r:d,t:top,b:end}=part;
     g.save();g.clip(p,'evenodd');
     g.fillStyle=gradient(a,d,[[0,'#262942'],[.22,'#747193'],[.33,'#cec7e7'],[.58,'#655985'],[.83,'#272744'],[1,'#9182bd']]);
     g.fillRect(a,top,d-a,end-top);
     for(let y=top+.16;y<end;y+=.48){stripe(y,.14,'#121c32ac');stripe(y+.15,.07,'#e2daff99')}
     stripe(end-.54,.34,'#a6dfff')
     g.lineWidth=.22;g.strokeStyle='#fffc';g.stroke(p);g.restore();
     g.lineWidth=.065;g.strokeStyle='#182739';g.stroke(p)
   }
   // Stable satin streaks, worn enamel, and soft light across the nose.
   for(let j=1;j<=225;j++){
     const x=l+((j*179)%227)/227*(r-l),y=t+((j*83)%229)/229*(b-t);
     g.fillStyle=j%2?'#faffff23':'#0c1d301c';g.fillRect(x,y,.035,.15+(j%13)*.12)
   }
   const gleam=g.createRadialGradient(body.l+(body.r-body.l)*.35,t+h*.09,0,body.l+(body.r-body.l)*.35,t+h*.09,h*.18);
   gleam.addColorStop(0,'#fffffff5');gleam.addColorStop(.41,'#fff9ef52');gleam.addColorStop(1,'#fff7e800');
   g.fillStyle=gleam;g.fillRect(l,t,r-l,b-t);
   g.strokeStyle='#10283899';g.lineWidth=.28;g.stroke(path);
   g.strokeStyle='#ffffffce';g.lineWidth=.105;g.stroke(path);g.restore()
 }
 function tile(m){
   if(m.sprite)return m.sprite;
   const c=document.createElement('canvas'),scale=12;
   c.width=(m.w+1)*scale;c.height=(m.h+1)*scale;
   const g=c.getContext('2d');
   g.scale(scale,scale);g.translate(.5-m.left,.5-m.top);finish(g,m);
   return m.sprite=c
 }
 function draw(g,m,x,y,a,size,aspect=1){
   const c=typeof Ordnance==='undefined'?tile(m):null;
   const k=c?size/Math.max(c.width,c.height):0,tail=(c?c.height*k:size)*.45*aspect;
   g.save();g.translate(x,y);g.rotate(a);
   const len=size*aspect*1.7;
   g.globalCompositeOperation='lighter';
   const flame=g.createLinearGradient(0,tail,0,tail+len);
   flame.addColorStop(0,'#fff8c9fa');flame.addColorStop(.22,'#ffb54da6');
   flame.addColorStop(.52,'#ff683529');flame.addColorStop(1,'#e9b99800');
   g.fillStyle=flame;g.beginPath();g.moveTo(-size*.05,tail);g.lineTo(-size*.145,tail+len);
   g.lineTo(size*.145,tail+len);g.lineTo(size*.05,tail);g.fill();
   for(let j=0;j<5;j++){
     g.fillStyle='rgba(255,224,142,'+(.69-j*.13)+')';
     g.beginPath();g.ellipse(0,tail+len*(.06+j*.11),size*.048,len*.057,0,0,Math.PI*2);g.fill()
   }
   const flare=g.createRadialGradient(0,tail,0,0,tail,size*.24);
   flare.addColorStop(0,'#fffddd');flare.addColorStop(.24,'#ffbf76bc');flare.addColorStop(1,'#ff663500');
   g.fillStyle=flare;g.fillRect(-size*.25,tail-size*.25,size*.5,size*.5);
   g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
   g.shadowColor='#102639';g.shadowBlur=2;
   if(typeof Ordnance!=='undefined'){
     const image=Ordnance.view(m,aspect);
     g.drawImage(image,-size*.5,-size*.5,size,size)
   }else{g.scale(.86,aspect);g.drawImage(c,-c.width*k/2,-c.height*k/2,c.width*k,c.height*k)}
   g.restore()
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
       'Sketch silver fins. Joined strokes split into panels automatically. More fin ink improves tracking but reduces speed.',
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
 return {get current(){return selected},decode,stats,draw,open,bot,preview}
})();
