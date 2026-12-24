// Neon Harbour. All landmarks use the same world coordinates as the HUD chart.
// Tall skyline details live beyond the rim.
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
 const sparkles=Array.from({length:1650},()=>[(rand()-.5)*403,rand()*4320-2160,1+rand()*10,rand()]);
 const stars=Array.from({length:360},()=>[rand()*tau,rand()*1.4+.12,rand()]);
 function render(g,cam,w,h,time){
   const {x,y,z,cx,cy,f,yaw,pitch,roll}=cam;
   const m=basis(yaw,pitch,roll),horizon=f*Math.tan(pitch),r=hypot(w,h)*1.18;
   g.save();g.translate(cx,cy);g.rotate(-roll);
   const sky=g.createLinearGradient(0,horizon-f*.9,0,horizon+f*.43);
   for(const [k,c] of [[0,'#111e49'],[.4,'#414b8c'],[.58,'#ae719e'],[.677,'#ffba90'],[.68,'#bf8598'],[.76,'#5e698a'],[1,'#193b58']])sky.addColorStop(k,c);
   g.fillStyle=sky;g.fillRect(-r,-r,r*2,r*2);
   const cloud=Scenery.layer(2),span=f*tau;
   const left=-span*(((yaw/tau+.5)%1+1)%1);
   for(let u=left-Math.ceil(r/span)*span;u<r;u+=span)
     g.drawImage(cloud,u,horizon-f*.8,span+1,f*.8);
   const sun=Math.atan2(sin(-.29-yaw),cos(-.29-yaw));
   if(abs(sun)<1.25){
     const sx=Math.tan(sun)*f,sy=horizon-.11*f;
     const glow=g.createRadialGradient(sx,sy,0,sx,sy,.55*f);
     glow.addColorStop(0,'#ffe2a9df');glow.addColorStop(.24,'#ff99795c');glow.addColorStop(1,'#ff846900');
     g.fillStyle=glow;g.fillRect(sx-f,sy-f,2*f,2*f);
     g.fillStyle='#fff1c0';g.beginPath();g.arc(sx,sy,f*.048,0,tau);g.fill()
   }
   // Three layers of mist along the far shore.
   for(let j=0;j<3;j++){
     g.beginPath();g.moveTo(-r,horizon+f*.14);
     for(let u=-r;u<=r+8;u+=8){
       const a=yaw+Math.atan(u/f)+j*4;
       const height=.052-.034*j+.025*sin(a*16)+.013*sin(a*41)+.005*sin(a*103);
       g.lineTo(u,horizon-height*f)
     }
     g.lineTo(r,horizon+f*.14);g.fillStyle=['#99688b61','#78597e80','#483f699c'][j];g.fill()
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
   // Sunset on the river, with the reflection following the bank angle.
   const hx=cx+sin(roll)*horizon,hy=cy+cos(roll)*horizon;
   const river=g.createLinearGradient(hx,hy,hx+sin(roll)*f*.84,hy+cos(roll)*f*.84);
   for(const [at,c] of [[0,'#efb699'],[.15,'#8b7090'],[.35,'#394976'],[.7,'#172e4a'],[1,'#081e35']])river.addColorStop(at,c);
   flat(-210,210,-2350,2350,0,river);
   for(const s of [-1,1])for(let i=-26;i<=26;i++){
     const v=i*80,u=s*(174+22*sin(i*17));
     flat(u,s*210,v,v+79,.1,'#131e3c60');
     line(point(s*208,0,v),point(u,0,v+26),i%2?'#ffab6344':'#62c4ff49',3)
   }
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
   // Promenade paving, verge strips, curbs and broken lane markings.
   if(globalThis.CinematicOcean?.aaa&&y<380){
     for(const side of [-1,1]){
       if(abs(x-side*255)>760)continue;
       const first=Math.floor(z/8);
       for(let j=first-56;j<=first+56;j++){
         const v=j*8;
         if(point(side*245,0,v)[2]<-55)continue;
         flat(side*215,side*269,v,v+8,.06,j%3?'#526371':'#536773');
         flat(side*244,side*261,v,v+8,.09,j%2?'#263f39':'#2a4740');
         line(point(side*215,.12,v),point(side*269,.12,v),'#202e3888',.85);
         for(const u of [219,231,244,261,268])line(point(side*u,.12,v),point(side*u,.12,v+8),'#acb6b44c',1);
         flat(side*285.8,side*286.1,v,v+4,.12,'#cec6aa');
         if(j%4===0)for(let k=0;k<4;k++)flat(side*223,side*225,v+k*.44,v+k*.44+.19,.13,'#273a41')
       }
     }
   }
   // Stagger street lights and small groves along the two promenades.
   for(const s of [-1,1])for(let i=-49;i<=49;i++){
     const v=i*36,u=s*(252+sin(i*12)*6),p=point(u,5,v);
     if(p[2]<10||abs(p[0])*f>p[2]*w||abs(p[1])*f>p[2]*h)continue;
     const size=6+2*sin(i*17);
     if(globalThis.CinematicOcean?.aaa){
       const base=point(u,0,v);
       if(base[2]>5){
         const k=f/base[2],px=cx+base[0]*k,py=cy+base[1]*k;
         CinematicOcean.plant(g,px,py,(size+9)*k,7+Math.abs(i*3+s)%5,false,roll);
         line(point(s*213,.25,v),point(s*218,.25,v),'#ffd49665',2);
       }
     }else{
       dot(p,size,'#102f43');dot(point(u,8,v),size*.83,'#255459');
       dot(point(u-2,11,v),size*.48,'#517471');
     }
     dot(point(s*221,3,v),1.3,'#ffe7aa');
     dot(point(s*284,1,v+(time*28)%36),1.4,'#ff8874')
   }
   for(const [u,v,l,n] of sparkles){
     const a=point(u,1,v+sin(time+n*20)*2);
     if(a[2]<10||abs(a[0])*f>a[2]*w||abs(a[1])*f>a[2]*h)continue;
     const shine=abs(u-x+.298*(v-z))/(abs(v-z)+1);
     const hot=v>z&&shine<.04+n*.13;
     line(a,point(u+l,1,v+sin(time+n*20)*2),hot?'#ffce93ac':abs(u)>154?'#ffba8977':'#9bdff134',min(3,.6+f*n/a[2]))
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
     if(globalThis.CinematicOcean?.aaa&&detail>42){
       // Tinted rooftop lip and reflected warm bands on nearby glass.
       if(y>H){line(a,b,'#fff1c56b',2.3);line(b,c,'#10263899',2)}
       if(x<L||x>R){
         const k=B+D*.22;
         poly('#89cfff29',point(side,Y,k),point(side,H,k+D*.24),point(side,H,k+D*.42),point(side,Y,k+D*.18));
       }
     }
     if(detail>24&&y>H){
       const roof=H+.6;
       flat(L+3,R-3,B+3,F-3,roof,'#27375296');
       flat(L+6,X,B+6,Z,roof+1,'#8d96aa');
       for(let j=0;j<3;j++)line(point(X+4,roof,Z+j*3),point(R-4,roof,Z+j*3),'#b6c6d096',1);
       dot(c,1.1,'#ff8069')
     }
     if(detail>17&&(z<B||z>F)){
         const cut=L+W*(.22+.1*(o.id%4));
         poly('#ffdebc28',point(L,Y,front),point(cut,Y,front),point(R,H,front),point(cut,H,front));
         for(let j=1;j<4;j++)line(point(L+W*j/4,Y,front),point(L+W*j/4,H,front),'#11223875',1)
     }
     const rows=min(22,Math.floor((H-Y)/7),Math.floor(detail/5));
     if(detail>23)g.setLineDash([max(2,detail*.08),max(1,detail*.035)]);
     for(let i=1;i<=rows;i++){
       const v=Y+(H-Y)*i/(rows+1),color=(i+o.id*7)%5===0?'#13233a9e':(i+o.id)%3?'#a1dff387':o.tint;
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
     if(hub[2]>5){
       const u=cx+f*hub[0]/hub[2],v=cy+f*hub[1]/hub[2],size=R*f/hub[2]*1.36;
       const glow=g.createRadialGradient(u,v,0,u,v,size);
       glow.addColorStop(0,'#ff4d7d55');glow.addColorStop(.69,'#ee709d42');glow.addColorStop(1,'#f0759600');
       g.fillStyle=glow;g.fillRect(u-size,v-size,2*size,2*size)
     }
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
 // Share the rendered block dimensions with the simulation.
 const nearby=blocks.filter(b=>hypot(b.x,b.z)<1280);
 function impact(x,y,z,r){
   for(const b of nearby){
     if(y<=b.h+r && abs(x-b.x)<=b.w/2+r && abs(z-b.z)<=b.d/2+r)return 'Building';
   }
   for(const center of bridges){
     const dz=abs(z-center);
     if(abs(x)<=226+r && dz<=12+r && abs(y-17)<=1+r)return 'Bridge';
     if(abs(abs(x)-112)<=2.5+r && abs(dz-12)<=2.5+r && y<=69+r)return 'Bridge';
   }
   return y<=r?(abs(x)<210?'Water':'Ground'):null
 }
 return {render,chart,thumbnail,impact}
})();
