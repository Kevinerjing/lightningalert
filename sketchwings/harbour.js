// Neon Harbour. All landmarks use the same world coordinates as the HUD chart.
// Playable airspace starts at 90. Tall skyline details live beyond the rim.
globalThis.Harbour=(()=>{
 'use strict';
 const {sin,cos,min,max,hypot,abs,PI}=Math,tau=2*PI;
 let seed=1013;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const blocks=[],wheels=[[-235,-230,38,.36],[235,210,38,.37],[420,1480,113,-.24],[-455,-1510,109,-.3]];
 const bridges=[-1020,-30,990];
 const lamps=['#ffcc82','#80e7ff','#f88bac','#ffe0a5','#a3baff'];
 for(let s of [-1,1])for(let i=0;i<13;i++)for(let j=-16;j<=16;j++){
   const x=s*(332+124*i+rand()*24),z=j*124+rand()*24;
   if(wheels.some(([u,v])=>hypot(x-u,z-v)<157))continue;
   const far=hypot(x,z)>1380;
   const h=far?50+rand()**2*238:12+rand()*51;
   blocks.push({x,z,h,w:32+rand()*52,d:36+rand()*51,tint:lamps[Math.floor(rand()*5)],id:blocks.length})
 }
 for(const s of [-1,1]){
   blocks.push({x:-s*265,z:s*1640,h:488,w:47,d:47,spire:true});
   blocks.push({x:s*650,z:s*1480,h:431,w:93,d:84,tower:true,tint:'#9defff',id:3})
 }
 const sparkles=Array.from({length:580},()=>[(rand()-.5)*403,rand()*4320-2160,1+rand()*10,rand()]);
 const stars=Array.from({length:360},()=>[rand()*tau,rand()*1.4+.12,rand()]);
 function render(g,cam,w,h,time){
   const {x,y,z,cx,cy,f,yaw,pitch,roll}=cam;
   const m=basis(yaw,pitch,roll),horizon=f*Math.tan(pitch),r=hypot(w,h)*1.18;
   g.save();g.translate(cx,cy);g.rotate(-roll);
   const sky=g.createLinearGradient(0,horizon-f*.9,0,horizon+f*.43);
   for(const [k,c] of [[0,'#111e49'],[.4,'#414b8c'],[.58,'#ae719e'],[.677,'#ffba90'],[.68,'#bf8598'],[.76,'#5e698a'],[1,'#193b58']])sky.addColorStop(k,c);
   g.fillStyle=sky;g.fillRect(-r,-r,r*2,r*2);
   const sun=Math.atan2(sin(-.29-yaw),cos(-.29-yaw));
   if(abs(sun)<1.25){
     const sx=Math.tan(sun)*f,sy=horizon-.11*f;
     const glow=g.createRadialGradient(sx,sy,0,sx,sy,.55*f);
     glow.addColorStop(0,'#ffe2a9df');glow.addColorStop(.24,'#ff99795c');glow.addColorStop(1,'#ff846900');
     g.fillStyle=glow;g.fillRect(sx-f,sy-f,2*f,2*f);
     g.fillStyle='#fff1c0';g.beginPath();g.arc(sx,sy,f*.048,0,tau);g.fill()
   }
   g.fillStyle='#ffe9ea98';
   for(const [a,e,b] of stars)if(cos(a-yaw)>.39)g.fillRect(Math.tan(a-yaw)*f,horizon-e*f,b+1,b+1);
   g.restore();
   function point(X,Y,Z){
     const a=X-x,b=Y-y,c=Z-z;
     return [a*m[0]+b*m[1]+c*m[2],-a*m[3]-b*m[4]-c*m[5],a*m[6]+b*m[7]+c*m[8]]
   }
   function cut(a,b){
     const t=(4-a[2])/(b[2]-a[2]);return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),4]
   }
   function vertex(p,first){
     const a=cx+f*p[0]/p[2],b=cy+f*p[1]/p[2];
     if(first)g.moveTo(a,b);else g.lineTo(a,b)
   }
   function poly(color,...pts){
     let a=pts.at(-1),empty=true;
     g.beginPath();
     for(const b of pts){
       if((a[2]<4)!==(b[2]<4)){vertex(cut(a,b),empty);empty=false}
       if(b[2]>=4){vertex(b,empty);empty=false}
       a=b
     }
     if(!empty){g.closePath();g.fillStyle=color;g.fill()}
   }
   function line(a,b,c,size=1){
     if(a[2]<4&&b[2]<4)return;
     g.beginPath();vertex(a[2]<4?cut(a,b):a,true);vertex(b[2]<4?cut(b,a):b,false);
     g.strokeStyle=c;g.lineWidth=size;g.stroke()
   }
   function dot(p,r,c){
     if(p[2]<4)return;
     g.beginPath();g.arc(cx+f*p[0]/p[2],cy+f*p[1]/p[2],max(.72,r*f/p[2]),0,tau);g.fillStyle=c;g.fill()
   }
   function flat(l,b,u,v,y,c){
     poly(c,point(l,y,u),point(b,y,u),point(b,y,v),point(l,y,v))
   }
   g.save();
   flat(-2300,2300,-2350,2350,0,'#26324b');
   for(const s of [-1,1]){
     for(let j=-9;j<=9;j++){
       const u=j*70,v=s*2420,H=60+130*(.5+.5*sin(j*1.76))**2;
       poly(j%2?'#746787':'#82708d',point(u,0,v),point(u,H,v),point(u+69,H,v),point(u+69,0,v))
     }
   }
   flat(-210,210,-2350,2350,0,'#285277');
   for(const s of [-1,1]){
     flat(210*s,270*s,-2300,2300,0,'#375265');
     line(point(212*s,1,-2300),point(212*s,1,2300),'#ffce86',2);
     for(let j=0;j<15;j++){
       const u=s*(282+124*j);
       flat(u,u+8*s,-2170,2170,0,'#465269');
       line(point(u,0,-2170),point(u,0,2170),'#ffce8b91',1)
     }
     for(let j=-16;j<17;j++){
       const v=124*j-50;
       flat(238*s,2100*s,v,v+10,0,'#47536c');
       line(point(239*s,0,v),point(2100*s,0,v),'#ffbd8277',1)
     }
   }
   // Stagger street lights and small groves along the two promenades.
   for(const s of [-1,1])for(let i=-49;i<=49;i++){
     const v=i*36,u=s*(252+sin(i*12)*6),p=point(u,5,v);
     if(p[2]<10||abs(p[0])*f>p[2]*w||abs(p[1])*f>p[2]*h)continue;
     dot(p,8,'#14505b');dot(point(u,9,v),6,'#327470');
     dot(point(s*221,3,v),1.3,'#ffe7aa');
     dot(point(s*284,1,v+(time*28)%36),1.4,'#ff8874')
   }
   for(const [u,v,l,n] of sparkles){
     const a=point(u,1,v+sin(time+n*20)*2);
     if(a[2]<10||abs(a[0])*f>a[2]*w||abs(a[1])*f>a[2]*h)continue;
     line(a,point(u+l,1,v),abs(u)>154?'#ffba8977':'#9bdff14d',min(3,1+f*n/a[2]))
   }
   for(let i=0;i<8;i++){
     const u=(i-3.5)*42,v=(time*(i%2?17:-14)+i*533+44000)%4000-2000;
     flat(u-4,u+4,v-11,v+11,2,'#c9e2ea');dot(point(u,4,v),1.6,'#ffce72');
     for(const s of [-1,1])line(point(u+s*4,1,v),point(u+s*12,1,v+(i%2?-46:46)),'#9ae2eb6b',1.6)
   }
   const visible=[];
   function add(o){
     const p=point(o.x,o.h/2,o.z),pad=o.pad||o.h*.6+o.w+o.d;
     if(p[2]+pad<=5||abs(p[0])*f>(p[2]+pad)*w*.62+f*pad||abs(p[1])*f>(p[2]+pad)*h*.7+f*pad)return;
     visible.push([hypot(o.x-x,o.z-z),o])
   }
   for(const b of blocks)add(b);
   for(const [X,Z,R,A] of wheels)add({x:X,z:Z,h:R*2+6,pad:R*1.6,R,A});
   for(const Z of bridges)add({x:0,z:Z,h:65,pad:235,bridge:true});
   visible.sort((a,b)=>b[0]-a[0]);
   function box(o,Y,H,W,D,detail){
     const X=o.x,Z=o.z,L=X-W/2,R=X+W/2,B=Z-D/2,F=Z+D/2;
     const a=point(L,H,B),b=point(R,H,B),c=point(R,H,F),d=point(L,H,F);
     const side=x<X?L:R,front=z<Z?B:F;
     const distant=H>95||hypot(X-x,Z-z)>1420;
     if(x<L||x>R)poly(distant?'#424b70':'#1f304d',point(side,Y,B),point(side,H,B),point(side,H,F),point(side,Y,F));
     if(z<B||z>F)poly(distant?(o.id%2?'#60698a':'#636382'):(o.id%2?'#3d5475':'#35476b'),point(L,Y,front),point(L,H,front),point(R,H,front),point(R,Y,front));
     if(y>H)poly(o.id%3?'#657898':'#8c819e',a,b,c,d);
     if(detail<9)return;
     const rows=min(22,Math.floor((H-Y)/7),Math.floor(detail/5));
     if(detail>23)g.setLineDash([max(2,detail*.08),max(1,detail*.035)]);
     for(let i=1;i<=rows;i++){
       const v=Y+(H-Y)*i/(rows+1),color=(i+o.id)%3?'#a1dff380':o.tint;
       if(z<B||z>F)line(point(L+3,v,front),point(R-3,v,front),color,min(2,detail/35+.5));
       if((x<L||x>R)&&i%2)line(point(side,v,B+3),point(side,v,F-3),'#efbd827d',1)
     }
     if(detail>23)g.setLineDash([]);
     line(a,b,o.tint,1.3);line(a,d,'#8de7ff',1)
   }
   function wheel(o,k){
     const {x:X,z:Z,R,A}=o,Y=R+5;
     const p=(u,v)=>point(X+u*cos(A),Y+v,Z+u*sin(A)),hub=p(0,0);
     for(const s of [-1,1])line(hub,p(s*R*.52,-Y),'#f2c4a1',max(1.4,R*k*.07));
     const n=28,spin=time*.115;
     for(let i=0;i<n;i++){
       const a=spin+i*tau/n,b=a+tau/n;
       const v=p(cos(a)*R,sin(a)*R),w=p(cos(b)*R,sin(b)*R);
       if(!(i%2))line(hub,v,'#f4ebfbac',max(.6,R*k*.013));
       line(v,w,'#fc90bb',max(1.5,R*k*.047));
       line(p(cos(a)*R*.88,sin(a)*R*.88),p(cos(b)*R*.88,sin(b)*R*.88),'#8dfaff',max(1,R*k*.02));
       dot(v,R*.061,i%2?'#fff6b8':'#b4edff')
     }
     dot(hub,R*.14,'#fb799d');dot(hub,R*.084,'#fff3c7')
   }
   function bridge(Z,k){
     flat(-226,226,Z-12,Z+12,17,'#596580');
     for(const side of [-1,1]){
       const v=Z+side*12;
       line(point(-226,17,v),point(226,17,v),'#fcbd7f',max(1,k*2));
       for(const s of [-1,1]){
         const X=112*s;
         line(point(X,0,v),point(X,69,v),'#b5bed4',max(2,k*5));
         for(let i=-5;i<=5;i++)if(i)line(point(X,65,v),point(X+i*21,17,v),'#f7d9c5aa',max(.7,k*.8));
         dot(point(X,69,v),2,'#ff937a')
       }
     }
   }
   for(const [distance,o] of visible){
     const k=f/max(15,distance);
     g.globalAlpha=max(.62,min(1,1.2-distance*.00014));
     if(o.R){wheel(o,k);continue}
     if(o.bridge){bridge(o.z,k);continue}
     if(o.spire){
       const P=v=>point(o.x,v,o.z);
       line(P(0),P(488),'#e6dee5',max(1,6*k));
       for(const s of [-1,1])line(point(o.x+s*74,0,o.z),P(197),'#dccad1',11*k);
       for(const [v,d] of [[180,50],[345,35],[419,13]]){
         dot(P(v),d,'#f8b1ce');dot(P(v),d*.86,'#b55295');dot(point(o.x-6,v+7,o.z),d*.52,'#ff89b9');
         line(point(o.x-d,v,o.z),point(o.x+d,v,o.z),'#fff7dd',3*k)
       }
       dot(P(488),4,'#ff777b');continue
     }
     if(o.tower)for(let j=0;j<5;j++)box(o,j*86,(j+1)*86,102-j*12,92-j*11,86*k);
     else box(o,0,o.h,o.w,o.d,o.h*k);
   }
   g.restore()
 }
 function chart(){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=600;
   const c=canvas.getContext('2d');c.translate(300,300);c.scale(.2,.2);
   c.fillStyle='#485a70';c.fillRect(-1500,-1500,3000,3000);
   c.fillStyle='#193452';c.fillRect(-210,-1500,420,3000);
   c.fillStyle='#8994a3';for(const b of blocks)if(b.w&&b.d)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
   c.fillStyle='#ffcf88';for(const z of bridges)c.fillRect(-225,z-12,450,24);
   for(const [x,z] of wheels){c.beginPath();c.arc(x,z,34,0,tau);c.fill()}
   return {canvas,span:3000,origin:-1500}
 }
 let thumb;
 function thumbnail(){
   if(thumb)return thumb;
   const c=document.createElement('canvas');c.width=320;c.height=204;
   render(c.getContext('2d'),{x:0,y:122,z:-530,yaw:-.36,pitch:-.16,roll:0,cx:160,cy:101,f:228},320,204,0);
   return thumb='linear-gradient(transparent 35%,#07152fe6),url('+c.toDataURL()+')'
 }
 return {render,chart,thumbnail}
})();
