// A pilot plans the proportions, draws each side separately, and keeps the
// same points for the chalkboard, close-up model and distant flight mesh.
globalThis.ChalkPilots=(()=>{
'use strict';
let random=()=>Math.random();
const TAU=Math.PI*2, R=(a,b)=>a+(b-a)*random(), choose=a=>a[Math.floor(random()*a.length)];
const limit=(x,a,b)=>Math.max(a,Math.min(b,x)), chance=p=>random()<p;
const names=['You','Comet','Skipper','Echo','Bolt','Ember','Zip','Pepper','Sparrow','Flare'];
const gray='#798e9f', light='#ccd9de', dark='#293748', contrast='#0e1e31', side='#526779';
const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
const nicknames='Waffle Pip Peanut Twig Finch Puff Bubbles Snail Squid Ace Mango Smudge Ripple Dash Berry Flip Noodle Giggles Sprout Panda Squish Robin Pebble Mint Puddle Jelly Flash Spritz Snap Pickle Scoot Flap Kite Marsh Pogo Glider Skippy Spike Quill Cookie Petal Bug Squawk Moth Swift Duckling Bunny Blaze Snip Fox Starling Olive Leaf Pippin Sunspot Scribble Whiskers Disco Cricket Marble Cosmo Cloud Doodle Moonbeam Blink Sprig Popcorn Nibble Dipper Shadow Froggy Minnow Spark Moose Fizz Loop Zigzag Trail Yoyo Biscuit Gull Hiccup Domino Float Dot Speck Butter Lucky Skip'.split(' ');
// Each pilot has a preferred hand, pressure and flourish, but no preset aircraft.
const hands=[null,
 [1,.95,.88,'star'],[-1,1.14,1.12,'hoops'],[-1,.99,1.03,'wave'],
 [1,1.09,.86,'bolt'],[1,1.16,1.08,'flame'],[-1,.94,1.06,'zig'],
 [1,1.16,1.15,'dots'],[-1,1,.84,'tick'],[1,1.04,1.06,'sun']];

function idea(id){
 const [first,pressure,shake,mark]=hands[id];
 const nose=R(9.35,15.3),body=R(1.45,2.68),round=R(.18,.93);
 const breadth=R(7.4,15.5),count=chance(body>2.05 ? .73:.23)?2:1;
 // Plan from the centre out. Some pilots start with a triangle, others
 // set the wingtips first and connect them with a bend or a rounded end.
 const sweep=R(-7.1,6.4),delta=chance(.23),canard=!delta&&sweep<.7&&chance(.46);
 const rootFront=delta?R(3.7,7.2):canard?R(1.3,3.3):R(1.7,6.1);
 const rootBack=delta?R(-9.3,-7.6):canard?R(-8.6,-5.8):R(-4.4,-.65);
 const tipZ=delta?R(-7.9,-2):limit((rootFront+rootBack)*.5+sweep,-5.85,7.2);
 const end=choose(['square','point','round','clip','point','round']);
 const tipSize=end==='point'?R(.16,.58):R(.67,Math.min(2.36,(rootFront-rootBack)*.41));
 const joint=R(.36,.67),bend=R(-1.45,1.6),pinch=R(-.9,1.1);
 const tailSpan=R(3.75,Math.min(breadth*.86,8.3)),tailZ=canard?R(3.5,7.2):R(-9.5,-5.65);
 const tailSize=R(.46,1.91),fins=chance(.42)?2:1;
 const jitter=()=>R(-1,1)*shake,uneven=R(-.054,.054)*shake,lean=R(-.37,.37);
 const slant=R(-.56,.56),rise=R(.04,1.58);
 function sidePlan(sign){
   const span=breadth*(1+sign*uneven),root=body*.49;
   const base=[root,rootFront+.34*jitter(),rootBack+.36*jitter(),.04];
   const z=tipZ+sign*slant+.23*jitter(),tip=tipSize*R(.86,1.14);
   const outer=[span,z+tip,z-tip,rise+.2*jitter()];
   const mid=mix(base,outer,joint+R(-.05,.05));
   mid[1]+=bend+pinch+.35*jitter();mid[2]+=bend-pinch+.35*jitter();
   mid[1]=limit(mid[1],mid[2]+1.45,8.8);mid[2]=limit(mid[2],-9.7,mid[1]-1.38);
   const wing=[base,mid];
   if(end==='round'||end==='clip'){
     const edge=mix(mid,outer,.68+.09*jitter());
     edge[1]+=(end==='round' ? .72:1.08)+.21*jitter();
     edge[2]-=end==='round' ? .78:.06;
     outer[1]=z+tip*.4;outer[2]=z-tip*.4;
     wing.push(edge)
   }
   wing.push(outer);
   let tail=null;
   if(!delta){
     const tz=tailZ+.49*jitter(),size=tailSize*R(.8,1.1);
     tail=[[root,canard?7.46:-5.36,canard?4.65:-9.38,.05],
           [tailSpan*(1+.07*jitter()),tz+size,tz-size,.56+.39*jitter()]];
     if(end==='round'||end==='square'){
       const mid=mix(tail[0],tail[1],.7);
       mid[1]+=.7;mid[2]-=.45;tail.splice(1,0,mid)
     }
   }
   return {sign,wing,tail}
 }
 const sides=[sidePlan(first),sidePlan(-first)];
 const rearZ=Math.min(-10.6,...sides.flatMap(s=>(s.tail||[]).map(p=>p[2])));
 const width=2*Math.max(...sides.map(s=>s.wing.at(-1)[0])),depth=nose-rearZ;
 const stations=[[-9.65,body*R(.67,.98),1,-.92],[-6,body*R(.76,1.08),1.22,-1.11],
   [-1,body*R(.98,1.21),1.52,-1.24],[1.8,body,1.62,-1.20],
   [4.75,body*R(.68,.98),1.2,-1.09],[6.7,body*(.48+.43*round),1,-.83],
   [nose-(nose-6.7)*(.63-.39*round),body*(.14+.59*round),.61,-.59],[nose,.08,-.10,-.17]]
   .map((row,i)=>[...row,i===7?lean:i===0?0:jitter()*.14]);
 return {nose,body,count,tails:fins,sides,width,depth,rearZ,stations,pressure,shake,mark,normalizer:24/Math.max(width,depth),
   finAngle:R(.2,1.5),finHeight:R(3,4.95),finTop:R(-8.82,-6.05),stripe:R(.52,.75),trim:R(.38,1.16)}
}

// Low-resolution silhouettes let a pilot reject a drawing too close to a
// teammate, a rival, or their last sketch before spending time on detail.
function footprint(plan){
 const out=new Array(32).fill(0),scale=plan.normalizer*1.14;
 for(const {wing,tail,sign} of plan.sides){
   for(const sheet of [wing,tail]){
     if(!sheet)continue;
     for(let i=1;i<sheet.length;i++){
       const [x,a,b]=sheet[i-1],[xx,c,d]=sheet[i];
       for(let k=Math.ceil(x*scale);k<=xx*scale;k++){
         const t=(k/scale-x)/(xx-x),lo=limit(Math.round(16+(b+(d-b)*t)*scale),0,30);
         const hi=limit(Math.round(16+(a+(c-a)*t)*scale),lo,30);
         out[sign<0?15-k:16+k]|=((2**(hi-lo+1)-1)<<lo)
       }
     }
   }
 }
 return out
}
function bits(n){
 n-=(n>>>1)&0x55555555;n=(n&0x33333333)+((n>>>2)&0x33333333);
 return (((n+(n>>>4))&0x0f0f0f0f)*0x01010101)>>>24
}
function resemblance(a,b){
 let both=0,total=0;
 for(let i=0;i<32;i++){both+=bits(a[i]&b[i]);total+=bits(a[i]|b[i])}
 return both/(total||1)
}
function fresh(id,roster=[],previous=[]){
 const others=roster.concat(previous).filter(d=>d&&Array.isArray(d.wingprint)&&d.wingprint.length===32);
 let best,score=Infinity;
 for(let attempt=0;attempt<18;attempt++){
   const plan=idea(id);
   plan.wingprint=footprint(plan);
   let similarity=0;
   // Be especially strict about repeating this pilot's own last plane.
   for(const d of others){
     const overlap=resemblance(plan.wingprint,d.wingprint);
     similarity=Math.max(similarity,overlap+(d.id===id ? .17:0))
   }
   if(similarity<score){best=plan;score=similarity}
   if(score<.59)break
 }
 const used=new Set(others.map(d=>d.style));
 const style=choose(nicknames.filter(n=>!used.has(n)&&!names.includes(n)));
 return design(id,best,style)
}
function roll(previous=[]){
 const all=[null];
 for(let id=1;id<=9;id++)all.push(fresh(id,all,previous));
 return all
}
// Rendering caches never become part of a pilot's drawing or combat stats.
const closeups=new WeakMap();
function design(id,plan,style){
 const {body,count,tails,sides,width,depth,rearZ,stations,pressure,shake,mark,nose,normalizer,wingprint}=plan;
 const team=id>4?1:0;
 const [paint,lit,shade,ink,accent]=team?choose([
   ['#994a3b','#b46c61','#613833','#ff9d89','#ffe173'],['#925657','#b07667','#683734','#ff9aab','#ffdfbf'],
   ['#98513a','#b67350','#583738','#ffa37a','#fff2ad']]):choose([
   ['#455e78','#7c96a7','#27394a','#83ceff','#ffe083'],['#426974','#739299','#2a4856','#73ddef','#b5ffd6'],
   ['#555c74','#82859c','#353a4b','#9dbdff','#ffd6f9']]);
 const engines=count===2?[-body*.46,body*.46]:[0];
 let area=0;
 for(const {wing,tail} of sides)for(const ss of [wing,tail].filter(Boolean)){
  for(let i=1;i<ss.length;i++){
   const [x,a,b]=ss[i],[px,pa,pb]=ss[i-1];area+=(x-px)*(a-b+pa-pb)*.5
  }
 }
 // A broader drawing gives up pace and turning for durability. Both teams
 // use the same limits so an unusual outline never ruins a pilot's chances.
 const mass=limit((area-63)/161+(body-1.94)*.24,0,1);
 const bp={id,name:names[id],team,style,ink,accent,wingprint,pressure,tempo:R(2.23,3.12),
  hp:Math.round(89+21*mass),speed:Math.round(120-13*mass+(count===2?1:-1)),
  rate:+(4.27+mass*.53+R(-.09,.09)).toFixed(2),
  agility:+limit(1.62-mass*.135-.009*(width/2-7),1.39,1.6).toFixed(2),
  ports:sides.map(({sign,wing})=>{const m=mix(wing[0],wing[1],.6);return [sign*m[0]*normalizer,(m[1]+.4)*normalizer]}),
  strokes:[],length:0,width,depth,center:(nose+rearZ)*.5,engines,normalizer};
 // Sample the path once. Uneven hand pressure, shallow curves and bits of
 // chalk stay put during replay and when a player borrows the drawing.
 function chalk(points,weight=1,closed=false,tint=0){
   const raw=points.map(([x,y,z])=>[x,-z]);
   if(closed)raw.push(raw[0]);
   const line=[raw[0]],grit=[];
   for(let j=1;j<raw.length;j++){
     const [x,y]=raw[j-1],[u,v]=raw[j],len=Math.hypot(u-x,v-y)||.01;
     const n=Math.max(1,Math.ceil(len*2.7));
     const bend=R(-1,1)*Math.min(.55,len*.095)*shake,hook=R(-.17,.17)*Math.min(1,len*.22)*shake;
     for(let i=1;i<=n;i++){
       const t=i/n,d=bend*Math.sin(Math.PI*t)+hook*Math.sin(2*Math.PI*t);
       const px=x+(u-x)*t+d*(v-y)/len+R(-.067,.067),py=y+(v-y)*t-d*(u-x)/len+R(-.067,.067);
       line.push([px,py]);grit.push([px+R(-.36,.36),py+R(-.36,.36),R(.035,.17)]);
     }
   }
   const len=line.length-1;
   bp.strokes.push({line,grit,len,weight:weight*R(.91,1.09),tint,closed,at:bp.length});bp.length+=len;
 }
 const flourishes=[];
 function mesh(fine){
   const verts=[],faces=[],idx=new Map();
   function face(color,under,...vs){
     const ix=vs.map(v=>{
       if(!idx.has(v)){idx.set(v,verts.length);verts.push(...v)}
       return idx.get(v)
     });
     faces.push({color,bottom:under||color,ix,z:0})
   }
   const sections=stations.map(([z,w,h,b,offset])=>[[0,h,z],[-w*.67,h*.74,z],[-w,.06,z],[-w*.7,b*.82,z],[0,b,z],[w*.7,b*.82,z],[w,.06,z],[w*.67,h*.74,z]].map(([x,y,z])=>[x+offset,y,z]));
   if(fine)chalk([...sections.map(s=>s[2]).reverse(),...sections.map(s=>s[6])],1.05,true);
   for(const {sign,wing,tail} of sides){
     const surfaces=[wing,tail].filter(Boolean),breadth=wing.at(-1)[0],band=plan.stripe*breadth;
     const trim=Math.min(breadth*.12,plan.trim);
     const p=(x,y,z)=>[sign*x,y,z];
     for(const ss of surfaces){
       const main=ss===wing,front=ss.map(([x,z,q,h])=>p(x,h,z)),back=ss.map(([x,q,z,h])=>p(x,h-.09,z));
       if(fine){
         const stroke=[...front,...back.slice().reverse()];
         chalk(sign>0?stroke:stroke.reverse(),main?1.1:.98,true)
       }
       for(let i=1;i<ss.length;i++){
         const a=front[i-1],b=front[i],c=back[i],d=back[i-1],l=ss[i-1][0],r=ss[i][0];
         if(!fine){face(main?paint:gray,side,a,b,c,d);continue}
         const cuts=[l,...(main?[breadth*.38,band,band+trim,breadth*.9]:[r*.58]).filter(t=>t>l&&t<r),r];
         for(let n=1;n<cuts.length;n++){
           const L=cuts[n-1],H=cuts[n],mid=(L+H)/2;
           const F=mix(a,b,(L-l)/(r-l)),G=mix(a,b,(H-l)/(r-l)),B=mix(d,c,(L-l)/(r-l)),C=mix(d,c,(H-l)/(r-l));
           const col=!main?(mid<r*.58?gray:paint):mid<breadth*.38?(sign>0?gray:light):mid<band?paint:mid<band+trim?accent:mid<breadth*.9?paint:lit;
           const f1=mix(F,B,.104),g1=mix(G,C,.104),f2=mix(F,B,.86),g2=mix(G,C,.86);
           face(light,gray,F,G,g1,f1);
           face(col,col===paint?shade:gray,f1,g1,g2,f2);
           face(col===paint?shade:side,dark,f2,g2,C,B);
           if(main&&L===band&&sign!==sides[0].sign)chalk([F,B],.82,false,2);
         }
         face(side,dark,a,b,[b[0],b[1]-.2,b[2]-.14],[a[0],a[1]-.41,a[2]-.28]);
         face(dark,dark,d,c,[c[0],c[1]-.16,c[2]+.1],[d[0],d[1]-.25,d[2]+.16]);
       }
     }
     // Each pilot signs one wing. The same little line drawing is painted
     // on the flight mesh by following that wing's actual chord and slope.
     if(fine&&sign===sides[0].sign){
       const marks={
         star:[[0,1],[.29,.3],[1,.3],[.44,-.22],[.6,-1],[0,-.5],[-.68,-.92],[-.49,-.15],[-1,.36],[-.32,.32],[0,1]],
         hoops:[[-1,0],[-.8,.7],[-.3,.64],[.39,-.56],[.83,-.46],[1,.18],[.65,.58],[.27,.46],[-.31,-.64],[-.76,-.52],[-1,0]],
         wave:[[-1,-.16],[-.64,.35],[-.29,.04],[0,-.35],[.41,-.17],[.8,.35],[1,.19]],
         bolt:[[.31,1],[-.67,.01],[.28,.12],[-.45,-1]],
         flame:[[-.1,1],[-.54,.1],[-.86,.32],[-.67,-.58],[0,-1],[.68,-.59],[.64,.6],[.26,-.08],[-.1,1]],
         zig:[[-1,.73],[.8,.64],[-.66,-.58],[1,-.68]],
         dots:[[-.88,.27],[-.74,.31],null,[0,-.4],[.12,-.32],null,[.75,.34],[.89,.34]],
         tick:[[-.87,.22],[-.25,-.65],[.93,.91]],
         sun:Array.from({length:13},(_,i)=>[.74*Math.cos(i*TAU/12),.8*Math.sin(i*TAU/12)])
       };
       const cx=body+(breadth-body)*.32,rad=limit((breadth-body)*.2,1,2.25);
       function project(x,v){
         let i=1;while(i<wing.length-1&&x>wing[i][0])i++;
         const a=wing[i-1],b=wing[i],s=mix(a,b,(x-a[0])/(b[0]-a[0]));
         return p(x,s[3]+.11,(s[1]+s[2])/2+v*Math.min(rad,(s[1]-s[2])*.35))
       }
       let line=[];
       for(const point of [...marks[mark],null]){
         if(!point){chalk(line,.74,false,2);line=[];continue}
         const v=project(cx+point[0]*rad,point[1]),u=line.at(-1);
         if(u){
           const dx=v[0]-u[0],dz=v[2]-u[2],k=.14/Math.max(.01,Math.hypot(dx,dz));
           const edge=(q,i)=>[q[0]+i*dz*k,q[1],q[2]-i*dx*k];
           const strip=[edge(u,1),edge(v,1),edge(v,-1),edge(u,-1)];
           face(accent,side,...strip);flourishes.push(strip)
         }
         line.push(v)
       }
     }
     if(tails===2||sign===1){
       const dx=tails===2?plan.finAngle:0,off=tails===2?body*.63:0;
       const h=plan.finHeight+(tails===2?0:.48);
       const a=p(off,.66,-4.14),b=p(off+dx,h,plan.finTop),c=p(off+dx,h-.12,-10.01),d=p(off,.58,-9.34);
       if(!fine)face(paint,null,a,b,c,d);
       else{
         if(tails===2)chalk([a,b,c,d],.62,true);
         else chalk([a,b,c,d],.55);
         const F=mix(a,b,.64),B=mix(d,c,.64),G=mix(a,b,.77),C=mix(d,c,.77);
         face(sign>0?shade:paint,null,a,F,B,d);face(accent,null,F,G,C,B);face(lit,null,G,b,c,C);
         face(gray,null,a,b,[b[0]-.13,b[1],b[2]],[a[0]-.23,a[1],a[2]]);
       }
     }
   }
   // Glass canopy, faceted central spine, tapered nose and exhaust collars.
   for(let j=1;j<sections.length;j++){
     const u=sections[j-1],v=sections[j];
     if(!fine){
       face(j===5?contrast:light,side,u[2],u[0],v[0],v[2]);face(j===5?dark:gray,side,u[0],u[6],v[6],v[0]);
       face(dark,null,u[2],u[4],v[4],v[2]);face(dark,null,u[4],u[6],v[6],v[4]);continue
     }
     const colors=[j===7?gray:light,j<=3?paint:gray,side,dark,dark,side,j<=3?shade:side,gray];
     if(j===6){colors[0]=lit;colors[1]=paint;colors[6]=shade;colors[7]=paint}
     for(let i=0;i<8;i++){const k=(i+1)%8;face(colors[i],null,u[i],u[k],v[k],v[i])}
   }
   if(fine){
     const glass=[[.84,.37,1.6],[2.6,body*.5,2.66],[4.85,body*.39,2.48],[6.48,.18,1.19]].map(([z,w,y])=>[[-w,1.02,z],[0,y,z],[w,1.02,z]]);
     chalk([...glass.map(g=>g[0]),...glass.map(g=>g[2]).reverse()],.84,true,1);
     for(let j=1;j<4;j++){
       const a=glass[j-1],b=glass[j];
       face(['','#33526c','#88b5cc','#22425f'][j],null,a[0],a[1],b[1],b[0]);
       face(['','#132736','#263c50','#182937'][j],null,a[1],a[2],b[2],b[1]);
     }
     for(const e of engines){
       const width=engines.length===2 ? .43*body:1.05;
       const ring=(z,r)=>Array.from({length:7},(_,i)=>[e+Math.cos(TAU*i/7)*r,-.13+Math.sin(TAU*i/7)*r,z]);
       const a=ring(-8.6,width*1.2),b=ring(-10.6,width);
       for(let i=0;i<7;i++){
         const j=(i+1)%7;face([gray,light,gray,side,dark,contrast,dark][i],null,a[i],a[j],b[j],b[i]);
       }
       face(contrast,null,...b);
       chalk([[e-width,0,-9.5],[e-width*.86,0,-10.6],[e+width*.86,0,-10.6],[e+width,0,-9.5]],.8);
       chalk([[e-.47*width,0,-10.85],[e,0,-11.8],[e+.47*width,0,-10.85]],.63,false,1);
     }
   }
   return {v:new Float32Array(verts),xy:new Float32Array(verts.length),faces}
 }
 bp.full=mesh(true);bp.small=mesh(false);
 // Keep the procedural wing stations independent of the chin guns.
 bp.stations=bp.ports.map(([x,z])=>[x,-.52*normalizer,z]);
 bp.armament={rails:bp.stations,guns:[-1,1].map(side=>[side*body*.42*normalizer,-.61*normalizer,nose*.53*normalizer])};
 // Only a pilot that comes near the camera needs a shaped, reflective skin.
 // No new random draws here. Both meshes use the existing signed sketch.
 closeups.set(bp,{
   build:()=>closeMesh(plan,engines,paint,shade,accent,flourishes),
   nozzle:engines.length===2?.43*body:1.05
 });
 return bp;
}
function draw(g,b,w,h,progress=1){
 if(!b||!(progress>0&&w>0&&h>0))return;
 const scale=Math.min(w/(b.width+3),h/(b.depth+4.5));
 const rem=Math.min(1,progress)*b.length,ink=b.ink,core=b.team?'#ffe6cf':'#d5f6ff';
 g.save();g.translate(w*.5,h*.5+(b.center-.49)*scale);g.scale(scale,scale);
 g.lineJoin=g.lineCap='round';
 let tip;
 for(const s of b.strokes){
   if(rem<=s.at)break;
   const n=Math.min(rem-s.at,s.len),l=Math.floor(n),a=s.line;
   g.beginPath();g.moveTo(...a[0]);
   for(let i=1;i<=l;i++)g.lineTo(...a[i]);
   tip=a[l];
   if(l<s.len){tip=mix(a[l],a[l+1],n-l);g.lineTo(...tip)}
   const chalkColor=s.tint===2?b.accent:s.tint?core:ink;
   if(s.closed&&l===s.len){g.closePath();g.fillStyle=chalkColor+(s.tint?'48':'24');g.fill()}
   const thick=Math.max(1.55/scale,.435*b.pressure)*s.weight;
   g.strokeStyle=ink+'36';g.lineWidth=2.12*thick;g.stroke();
   g.strokeStyle=chalkColor;g.lineWidth=thick;g.stroke();
   g.strokeStyle=core+'86';g.lineWidth=thick*.35;g.stroke();
   if(scale>3.2){
     g.fillStyle=ink+'bf';g.beginPath();
     for(let i=0;i<l;i+=2){const [x,y,r]=s.grit[i];g.rect(x,y,r,r)}
     g.fill()
   }
 }
 if(tip&&progress<1){
   g.translate(...tip);const r=Math.max(.45,1.95/scale);
   g.fillStyle=ink+'56';g.beginPath();g.arc(0,0,r*1.91,0,TAU);g.fill();
   g.fillStyle='#fff';g.beginPath();g.arc(0,0,r,0,TAU);g.fill();
   for(let n=0;n<6;n++){
     const a=n*TAU/6+progress*16,h=(progress*13+n*.382)%1;
     g.fillStyle=core+'be';g.fillRect(r*h*4*Math.cos(a),r*h*4*Math.sin(a),r*.44,r*.44)
   }
 }
 g.restore()
}

// Near-field geometry. XYZ, surface normal, tint and material are packed once
// per vertex. The low-resolution outline is still used for distant aircraft.
function closeMesh(plan,engines,paint,shade,accent,flourishes){
 const {stations,body,tails,sides}=plan;
 const enamel=0,alloy=1,glass=2,matte=3;
 const plate='#99aab1',belly='#535e68',rim='#cddadd',seam='#23303b',gunmetal='#455060';
 const verts=[],faces=[],tipLights=[];
 function vertex(p,col,surface,normal){
   const key=col+surface;
   if(p.key===key)return p.index;
   const n=p.length>3?p.slice(3):normal,k=1/(Math.hypot(...n)||1),rgb=parseInt(col.slice(1),16);
   const id=verts.length/10;
   verts.push(p[0],p[1],p[2],n[0]*k,n[1]*k,n[2]*k,rgb>>16,(rgb>>8)&255,rgb&255,surface);
   p.key=key;p.index=id;return id
 }
 function patch(a,b,c,d,col,surface=enamel){
   let n;
   if(a.length<4){
     const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2];
     n=[v*z-w*y,w*x-u*z,u*y-v*x]
   }
   const A=vertex(a,col,surface,n),B=vertex(b,col,surface,n),C=vertex(c,col,surface,n),D=vertex(d,col,surface,n);
   faces.push(A,B,C,A,C,D)
 }
 // Each cross-section uses the same width, height and lean as the chalk line.
 // Differential radii give the hull smooth light across the nose and tail.
 const hoop=(j,steps=16)=>{
   const [z,w,y,b,x]=stations[j],u=stations[Math.max(j-1,0)],v=stations[Math.min(j+1,stations.length-1)];
   return Array.from({length:steps},(_,i)=>{
     const a=TAU*i/steps,c=Math.cos(a),s=Math.sin(a),r=s>0?y:-b;
     const dw=v[1]-u[1],dh=s>0?v[2]-u[2]:u[3]-v[3];
     const nx=c/Math.max(.6,w),ny=s/Math.max(.6,r);
     return [x+w*c,s*r,z,nx,ny,-(nx*(dw*c+v[4]-u[4])+ny*dh*s)/(v[0]-u[0])]
   })
 };
 const sections=stations.map((_,j)=>hoop(j));
 for(let j=1;j<sections.length;j++){
   const A=sections[j-1],B=sections[j];
   for(let i=0;i<A.length;i++){
     const k=(i+1)%A.length;
     const color=j===7?gunmetal:i>=9&&i<=14?belly:i===8||i===15?plate:
       i===0||i===7?shade:j===1?gunmetal:paint;
     const a=A[i],b=A[k],c=B[k],d=B[i],e=mix(a,d,.038),f=mix(b,c,.038);
     patch(a,b,f,e,j===7?accent:seam,j===7?enamel:matte);
     patch(e,f,c,d,color,color===paint||color===shade?enamel:alloy)
   }
 }
 // Inset access panels, longitudinal paint flashes and the dorsal grille
 // wrap around the existing curved shoulder in local surface coordinates.
 function inlay(ring,i,t0,t1,u0,u1,color,material=matte,lift=.026){
   const A=sections[ring],B=sections[ring+1];
   const at=(t,u)=>{
     const p=mix(mix(A[i],A[(i+1)%16],u),mix(B[i],B[(i+1)%16],u),t);
     const k=lift/Math.hypot(p[3],p[4]);
     p[0]+=k*p[3];p[1]+=k*p[4];return p
   };
   patch(at(t0,u0),at(t0,u1),at(t1,u1),at(t1,u0),color,material)
 }
 for(const i of [3,4]){
   const edge=i===3?1:0;
   inlay(1,i,.16,.79,edge,.5,gunmetal,alloy);
   for(let j=0;j<5;j++){
     const t=.19+j*.118;
     inlay(1,i,t,t+.069,edge,.558,seam,matte,.052);
     inlay(1,i,t,t+.019,edge,.558,plate,alloy,.073)
   }
 }
 for(const i of [1,6]){
   const e=i===1?0:1,k=i===1?1:-1;
   for(let j=1;j<6;j++){
     inlay(j,i,.037,.997,e+.09*k,e+.27*k,j===5?accent:plate,alloy);
     inlay(j,i,.037,.997,e+.27*k,e+.37*k,shade)
   }
   inlay(2,i,.25,.79,e+.45*k,e+.95*k,seam);
   for(let j=0;j<4;j++){
     const t=.27+j*.13;
     inlay(2,i,t,t+.043,e+.51*k,e+.90*k,plate,alloy,.063)
   }
 }
 for(const i of [2,5]){
   inlay(1,i,.15,.88,.05,.955,shade);
   inlay(1,i,.17,.86,.083,.93,paint,enamel,.057);
   inlay(1,i,.24,.34,.15,.30,accent,enamel,.08)
 }
 for(let i=0;i<16;i++)inlay(5,i,.798,.854,0,1,accent);
 // A rear bulkhead prevents gaps around the tapered exhaust collars.
 const rear=sections[0];
 for(let i=0;i<8;i++)patch(rear[i],rear[i+1],rear[(16-i-1)%16],rear[(16-i)%16],seam,matte);
 for(const {sign,wing,tail} of sides){
   for(const shape of [wing,tail]){
     if(!shape)continue;
     const main=wing===shape,breadth=shape.at(-1)[0],band=breadth*plan.stripe;
     const end=band+Math.min(plan.trim,breadth*.12);
     const sections=main?[breadth*.275,breadth*.43,band-.12,band,end,end+.14,breadth*.919]:[breadth*.61,breadth*.88];
     const chords=main?[0,.06,.11,.27,.76,.785,.947,1]:[0,.12,.77,.812,1];
     function row([x,front,back,y]){
       const thick=Math.min(.21,(front-back)*.053)*(1.26-.68*x/breadth);
       return chords.map(t=>{
         const arch=2.8*Math.sqrt(t)*(1-t),z=front+(back-front)*t;
         const ny=1,nz=t===0?.66:t<.1?.24:t<.28?.095:t<.77?-.044:-.235;
         return [sign*x,y-.09*t+thick*arch,z,-sign*y/x,ny,nz]
       })
     }
     const lower=([x,front,back,y])=>[sign*x,y-.18-.78*Math.min(.22,(front-back)*.05),front*.62+back*.38,0,-1,0];
     let a=row(shape[0]),aLow=lower(shape[0]);
     for(let j=1;j<shape.length;j++){
       const prev=shape[j-1],now=shape[j];
       const breaks=[...sections.filter(x=>x>prev[0]&&x<now[0]),now[0]];
       for(const x of breaks){
         const r=mix(prev,now,(x-prev[0])/(now[0]-prev[0])),b=row(r),bLow=lower(r);
         const mid=(Math.abs(a[0][0])+x)*.5,ratio=mid/breadth;
         const base=!main?(ratio<.61?plate:ratio<.88?paint:accent):
           ratio<.275?gunmetal:ratio<.43?plate:mid<band-.12?paint:mid<band?seam:
           mid<end?accent:mid<end+.14?rim:ratio<.919?paint:shade;
         for(let c=1;c<chords.length;c++){
           const t=chords[c];
           const col=c===1?rim:t===.11?gunmetal:t===.785||t===.812?seam:t===1?plate:
             t>.8&&base===paint?shade:base;
           patch(a[c-1],b[c-1],b[c],a[c],col,col===seam?matte:col===rim||col===plate||col===gunmetal?alloy:enamel)
         }
         patch(a[0],b[0],bLow,aLow,belly,alloy);
         patch(aLow,bLow,b.at(-1),a.at(-1),base===accent?accent:belly,alloy);
         a=b;aLow=bLow
       }
     }
     // Seal tips with a thin metallic edge.
     for(let i=1;i<a.length;i++)patch(a[i-1],a[i],aLow,aLow,shade);
     if(main)tipLights.push(a[1])
   }
   if(tails===1&&sign<0)continue;
   const off=tails===2?body*.63:0,dx=tails===2?plan.finAngle:0,h=plan.finHeight+(tails===2?0:.48);
   const from=[sign*off,.66,-4.14],to=[sign*(off+dx),h,plan.finTop];
   const aft=[sign*off,.58,-9.34],cap=[sign*(off+dx),h-.12,-10.01];
   function section(t,side){
     const p=mix(from,to,t),q=mix(aft,cap,t);
     p[0]+=side*(.16-.093*t);q[0]+=side*(.072-.038*t);
     return [p,mix(p,q,.056),mix(p,q,.756),mix(p,q,.80),q]
   }
   let prev=[section(0,-1),section(0,1)];
   for(const t of [.17,.61,.72,.76,.94,1]){
     const cur=[section(t,-1),section(t,1)];
     const col=t===.72?accent:t===.76||t===1?rim:t===.17?shade:paint;
     for(let k=0;k<2;k++){
       const a=prev[k],b=cur[k];
       for(let i=1;i<a.length;i++){
         const tint=i===1?plate:i===3?seam:i===4&&col===paint?shade:col;
         patch(a[i-1],a[i],b[i],b[i-1],tint,i===1?alloy:enamel)
       }
     }
     patch(prev[0][0],prev[1][0],cur[1][0],cur[0][0],plate,alloy);
     patch(prev[0][4],prev[1][4],cur[1][4],cur[0][4],gunmetal,alloy);
     prev=cur
   }
   patch(prev[0][0],prev[1][0],prev[1][4],prev[0][4],rim,alloy)
 }
 // The pilot's actual stamped motif remains on its original wing.
 for(const strip of flourishes){
   const pts=strip.map(([x,y,z])=>[x,y+.19,z]);
   patch(...pts,accent,matte)
 }
 // Rounded flight deck, metal frame and curved, environment-reflecting glass.
 const canopy=[[.84,.37,1.62],[1.42,body*.423,2.13],[2.56,body*.5,2.65],[2.7,body*.5,2.68],
     [3.86,body*.48,2.69],[4.81,body*.39,2.48],[4.93,body*.38,2.44],[5.68,body*.31,2.08],[6.48,.16,1.17]];
 const glassRows=canopy.map(([z,w,y],j)=>{
   const u=canopy[Math.max(0,j-1)],v=canopy[Math.min(j+1,canopy.length-1)],dz=v[0]-u[0];
   return Array.from({length:11},(_,i)=>{
     const a=i*Math.PI*.1,c=Math.cos(a),s=Math.sin(a);
     return [w*c,1.02+(y-1.02)*s,z,c,s,-(c*c*(v[1]-u[1])+s*s*(v[2]-u[2]))/dz]
   })
 });
 for(let j=1;j<glassRows.length;j++){
   const a=glassRows[j-1],b=glassRows[j];
   for(let i=0;i<10;i++){
     const frame=i===0||i===9||j===3||j===6;
     patch(a[i],a[i+1],b[i+1],b[i],frame?seam:'#10243c',frame?matte:glass)
   }
 }
 for(const x of engines){
   const r=engines.length===2 ? .43*body:1.05;
   let prev;
   for(const [z,radius,color] of [[-8.62,1.19,0],[-9.56,1.12,plate],[-9.81,1.10,gunmetal],[-9.94,1.115,rim],
     [-10.49,1,plate],[-10.60,1,gunmetal],[-10.60,.82,rim],[-10.59,0,seam]]){
     const cur=Array.from({length:12},(_,i)=>{
       const c=Math.cos(TAU*i/12),s=Math.sin(TAU*i/12);
       return [x+r*radius*c,-.13+r*radius*s,z,c,s,z< -10.48?-1:-.19]
     });
     if(prev)for(let i=0;i<12;i++){
       const k=(i+1)%12;
       patch(prev[i],cur[i],cur[k],prev[k],z===-10.49&&i%2?gunmetal:color,radius===0?matte:alloy)
     }
     prev=cur
   }
 }
 return {v:new Float32Array(verts),faces:new Uint16Array(faces),points:new Float32Array(verts.length/10*6),tipLights}
}

// Shared, quantized offscreen sizes keep memory bounded as nine planes pass
// each other. Work is proportional to the projected aircraft size, not the
// entire game resolution. A depth test handles crossing fins and canopies.
const buffers=new Map();
function buffer(g,size){
 if(!buffers.has(size)){
   let c;
   if(typeof document!=='undefined'&&document.createElement)c=document.createElement('canvas');
   else if(typeof OffscreenCanvas!=='undefined')c=new OffscreenCanvas(size,size);
   else if(g.canvas&&g.canvas.constructor.name==='CanvasElement')c=new g.canvas.constructor(size,size);
   else return null;
   c.width=c.height=size;
   const ctx=c.getContext('2d');
   buffers.set(size,{c,ctx,bitmap:ctx.createImageData(size,size),z:new Float32Array(size*size)})
 }
 return buffers.get(size)
}
const keySun=[[-.599,.076,.797],[-.358,.334,.872]];
function detailed(g,b,X,Y,span,m,env,cache){
 const size=span<73?192:span<115?288:span<192?384:576;
 const out=buffer(g,size);
 if(!out)return false;
 const {v,faces,points:p,tipLights}=cache.skin||(cache.skin=cache.build());
 const {z,bitmap}=out,pix=bitmap.data;
 pix.fill(0);z.fill(100);
 const map=env?.map===1?1:0,view=env?.view;
 const sun=typeof drawVista!=='undefined'&&drawVista.light?drawVista.light(map):keySun[map];
 const project=i=>view?view[i]*sun[0]+view[i+1]*sun[1]+view[i+2]*sun[2]:sun[i/3];
 const lx=project(0),ly=project(3),lz=project(6),hScale=1/Math.max(.001,Math.hypot(lx,ly,lz-1));
 const ux=view?view[1]:0,uy=view?view[4]:1,uz=view?view[7]:0;
 const factor=b.normalizer*size/36;
 for(let j=0,i=0;j<v.length;j+=10,i+=6){
   const x=v[j],y=v[j+1],q=v[j+2];
   p[i]=size*.5+factor*(m[0]*x+m[1]*y+m[2]*q);
   p[i+1]=size*.5-factor*(m[3]*x+m[4]*y+m[5]*q);
   p[i+2]=m[6]*x+m[7]*y+m[8]*q;
   const nx=v[j+3],ny=v[j+4],nz=v[j+5];
   let a=m[0]*nx+m[1]*ny+m[2]*nz,d=m[3]*nx+m[4]*ny+m[5]*nz,e=m[6]*nx+m[7]*ny+m[8]*nz;
   if(e>0){a=-a;d=-d;e=-e}
   const sky=a*ux+d*uy+e*uz,reflect=uz-2*e*sky;
   const nDotL=lx*a+ly*d+lz*e,ndh=limit((nDotL-e)*hScale,0,1);
   const mat=v[j+9],glass=mat===2,metal=mat===1;
   const diffuse=.595+.276*sky+.49*Math.max(0,nDotL)+.083*Math.max(0,reflect);
   const gloss=mat===3?.05:metal?.56:glass?.78:.32;
   const warm=map?.12:1;
   let shine=ndh*ndh;
   shine*=shine;shine*=shine;shine*=shine;
   const spec=gloss*(shine*72+shine*shine*shine*shine*270);
   const edge=(1+e)*(1+e)*(1+e);
   const stripe=limit(1-Math.abs(reflect-.052)*7,0,1);
   const rim=gloss*(edge*79+stripe*33+Math.max(0,reflect)*13);
   if(glass){
     const cap=Math.max(0,reflect),band=Math.max(0,1-Math.abs(reflect-.27)*4.9);
     p[i+3]=13+cap*28+rim+band*102+spec;
     p[i+4]=35+cap*98+rim+band*113+spec;
     p[i+5]=52+cap*138+rim+band*126+spec;
   }else{
     p[i+3]=v[j+6]*diffuse*(map?.94:1.065)+rim+spec;
     p[i+4]=v[j+7]*diffuse+rim+spec*(1-.12*warm);
     p[i+5]=v[j+8]*diffuse*(map?1.08:1)+rim*1.18+spec*(1.06-.4*warm);
   }
 }
 for(let j=0;j<faces.length;j+=3){
   const a=faces[j]*6,b=faces[j+1]*6,c=faces[j+2]*6;
   const x=p[a],y=p[a+1],ux=p[b]-x,uy=p[b+1]-y,vx=p[c]-x,vy=p[c+1]-y;
   const det=ux*vy-vx*uy;
   if(Math.abs(det)<.005)continue;
   const left=Math.max(0,Math.ceil(x+Math.min(0,ux,vx)-.5)),right=Math.min(size-1,Math.floor(x+Math.max(0,ux,vx)-.5));
   const top=Math.max(0,Math.ceil(y+Math.min(0,uy,vy)-.5)),bottom=Math.min(size-1,Math.floor(y+Math.max(0,uy,vy)-.5));
   if(left>right||top>bottom)continue;
   const du=vy/det,dv=-uy/det,uu=-vx/det,vv=ux/det;
   const depth=p[a+2],dz=p[b+2]-depth,ez=p[c+2]-depth;
   for(let yy=top;yy<=bottom;yy++){
     let u=(left+.5-x)*du+(yy+.5-y)*uu,v=(left+.5-x)*dv+(yy+.5-y)*vv,idx=yy*size+left;
     for(let xx=left;xx<=right;xx++,idx++,u+=du,v+=dv){
       const w=1-u-v;
       if(u<-.0001||v<-.0001||w<-.0001)continue;
       const hit=depth+u*dz+v*ez;
       if(z[idx]<=hit)continue;
       z[idx]=hit;
       const o=idx*4;
       pix[o]=p[a+3]*w+p[b+3]*u+p[c+3]*v;
       pix[o+1]=p[a+4]*w+p[b+4]*u+p[c+4]*v;
       pix[o+2]=p[a+5]*w+p[b+5]*u+p[c+5]*v;
       pix[o+3]=255;
     }
   }
 }
 out.ctx.putImageData(bitmap,0,0);
 const extent=span*1.5;
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 g.drawImage(out.c,X-extent*.5,Y-extent*.5,extent,extent);
 if(span>86){
   const k=span/24*b.normalizer;
   g.save();
   for(const [x,y,z] of tipLights){
     const sx=X+k*(m[0]*x+m[1]*y+m[2]*z),sy=Y-k*(m[3]*x+m[4]*y+m[5]*z);
     const r=limit(span*.006,.52,1.9);
     g.fillStyle=x<0?'#ff6042':'#69ffe4';
     g.globalAlpha=.27;g.beginPath();g.arc(sx,sy,2.6*r,0,TAU);g.fill();
     g.globalAlpha=.91;g.beginPath();g.arc(sx,sy,r,0,TAU);g.fill();
   }
   g.restore()
 }
 return true
}

function fly(g,b,X,Y,span,m,time=0,boosting=false,env){
 if(!b||span<.65)return;
 const k=span/24*b.normalizer,cache=closeups.get(b);
 g.save();
 if(span<49||!cache||!detailed(g,b,X,Y,span,m,env,cache)){
   const {v,xy,faces}=span>=39?b.full:b.small;
   for(let i=0;i<v.length;i+=3){
     const x=v[i],y=v[i+1],z=v[i+2];
     xy[i]=X+k*(m[0]*x+m[1]*y+m[2]*z);
     xy[i+1]=Y-k*(m[3]*x+m[4]*y+m[5]*z);
     xy[i+2]=m[6]*x+m[7]*y+m[8]*z;
   }
   for(const f of faces){
     let d=0;for(const i of f.ix)d+=xy[i+2];f.z=d/f.ix.length;
   }
   faces.sort((a,b)=>b.z-a.z);
   g.lineJoin='round';g.lineWidth=Math.min(1.2,Math.max(.46,span*.006));
   const top=m[7]<0;
   for(const f of faces){
     const a=f.ix;
     g.fillStyle=g.strokeStyle=top?f.color:f.bottom;g.beginPath();g.moveTo(xy[a[0]],xy[a[0]+1]);
     for(let i=1;i<a.length;i++)g.lineTo(xy[a[i]],xy[a[i]+1]);
     g.closePath();g.fill();g.stroke()
   }
 }
 if(m[8]>.10){
   g.globalAlpha*=boosting?.8:.17;
   const length=(boosting?5.3:.34)*(1+.16*Math.sin(time*50+b.id));
   for(const x of b.engines){
     const ax=X+k*(m[0]*x-m[1]*.13-m[2]*10.6),ay=Y-k*(m[3]*x-m[4]*.13-m[5]*10.6);
     const radius=Math.max(.57,k*(cache?.nozzle||1.05));
     const dx=-m[2]*k*length,dy=m[5]*k*length;
     if(span>=48){
       // Foreshorten the incandescent core with the bell. The plume tapers
       // behind it instead of staying as a flat dot when viewed side-on.
       const len=Math.hypot(dx,dy),r=radius;
       g.save();g.translate(ax,ay);g.rotate(Math.atan2(dy,dx));
       if(len>r*.15){
         const trail=g.createLinearGradient(0,0,len*1.12,0);
         trail.addColorStop(0,boosting?'#74dcfff6':'#ffe09ed8');
         trail.addColorStop(.32,boosting?'#42adffad':'#ff914c94');
         trail.addColorStop(1,boosting?'#347dff00':'#ff773200');
         g.fillStyle=trail;g.beginPath();g.moveTo(0,-r*.8);g.lineTo(len*1.12,-r*.18);g.lineTo(len*1.12,r*.18);g.lineTo(0,r*.8);g.fill()
       }
       g.scale(.13+.87*m[8],1);
       const heat=g.createRadialGradient(0,0,0,0,0,r*1.85);
       heat.addColorStop(0,'#fffef7');heat.addColorStop(.2,boosting?'#dcfcff':'#ffeba1');
       heat.addColorStop(.36,boosting?'#65dbff':'#ff8126');heat.addColorStop(.452,boosting?'#4eacffa0':'#ff58174d');
       heat.addColorStop(1,boosting?'#3796ff00':'#fd892100');
       g.fillStyle=heat;g.fillRect(-r*2,-r*2,r*4,r*4);g.restore();
       continue
     }
     g.lineCap='round';
     g.strokeStyle=boosting?'#77e2ff70':'#ff9a4260';g.lineWidth=radius*1.77;
     g.beginPath();g.moveTo(ax,ay);g.lineTo(ax+dx,ay+dy);g.stroke();
     for(let i=0;i<3;i++){
       g.fillStyle=i===0?'#ff7a3642':i===1?(boosting?'#68ddff':'#ff862c'):'#fff9c4';
       g.beginPath();g.arc(ax,ay,radius*[1.38,.8,.49][i],0,TAU);g.fill();
     }
   }
 }
 g.restore()
}
// Everyone sees the same AI silhouettes without sending the detailed meshes.
function squad(seed){
 const prior=random;
 random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 try{return roll()}finally{random=prior}
}
return {roll,fresh,draw,fly,squad};
})();
