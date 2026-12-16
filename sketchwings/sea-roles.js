/* Original arcade sea roles. Host owns vessel motion, damage and torpedoes;
   no real-world navigation/weapon systems are modeled. */
globalThis.SeaRoles=(()=>{
 'use strict';
 const {sin,cos,atan2,hypot,PI}=Math,T=2*PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),angle=x=>atan2(sin(x),cos(x));
 const finite=Number.isFinite,validRole=r=>['pilot','ship','sub'].includes(r);
 const shipOrder=[1,2,3,0,4],mix=(a,b,t)=>a+(b-a)*t;
 const vessel=(w,id=0)=>w.fleet?.ships.find(s=>s.owner===id)||w.fleet?.subs?.find(s=>s.owner===id)||null;
 const role=(w,id=0)=>{const v=vessel(w,id);return v?v.sub?'sub':'ship':'pilot'};
 const maxHp=v=>v.sub?180:NavalFleet.types[v.type].hp;
 function configure(w,enabled){
   const f=w.fleet;if(!f)return;
   if(f.subs!==undefined)return;
   f.subs=[];f.torpedoes=[];f.splashes=[];
   if(!enabled)return;
   for(const team of [0,1]){
     const carrier=f.ships.find(s=>s.team===team&&s.type===0),a=NavalFleet.pos(carrier,w.time);
     for(let i=0;i<2;i++){
       const side=i?1:-1,dx=cos(carrier.yaw)*side*120,dz=-sin(carrier.yaw)*side*120;
       const x=a.x+dx+sin(carrier.yaw)*210,z=a.z+dz+cos(carrier.yaw)*210;
       f.subs.push({id:10+team*2+i,team,sub:true,x,z,y:-18-i*8,yaw:carrier.yaw,hp:180,speed:0,lastHit:-100,deadAt:-1,next:12+i*4,owner:-1,kills:0,deaths:0,home:[x,z,carrier.yaw]});
     }
   }
 }
 function available(w,id,r){
   if(r==='pilot')return true;
   if(!validRole(r)||!w.fleet||!w.planes[id]?.active)return false;
   const team=w.planes[id].team;
   return (r==='ship'?w.fleet.ships:w.fleet.subs||[]).some(v=>v.team===team&&v.hp>0&&(v.owner==null||v.owner<0||v.owner===id));
 }
 function assign(w,id,r){
   if(!validRole(r)||!available(w,id,r))return false;
   const old=vessel(w,id);if(old)old.owner=-1;
   if(r==='pilot')return true;
   const team=w.planes[id].team,list=r==='sub'?w.fleet.subs:shipOrder.map(type=>w.fleet.ships.find(s=>s.team===team&&s.type===type));
   const v=list.find(s=>s&&s.team===team&&s.hp>0&&(s.owner==null||s.owner<0));
   if(!v)return false;
   v.owner=id;v.kills=0;v.deaths=0;
   if(!v.sub&&!v.mobile){const a=NavalFleet.pos(v,w.time);Object.assign(v,{x:a.x,z:a.z,mobile:true,speed:0,home:[a.x,a.z,v.yaw]})}
   return true
 }
 function release(w,id){const v=vessel(w,id);if(v)v.owner=-1}
 const ppos=(v,t)=>v.sub?{x:v.x,y:v.y,z:v.z,vx:sin(v.yaw)*v.speed,vz:cos(v.yaw)*v.speed}:NavalFleet.pos(v,t);
 function water(w,x,z){
   if(hypot(x,z)>1110)return false;
   // The coast chart's positive heights are land. Sample with a margin.
   const c=w.seaChart;if(!c)return true;
   for(const [dx,dz] of [[0,0],[13,0],[-13,0],[0,13],[0,-13]]){
     const i=Math.floor(c.size/2+(x+dx)/c.unit),j=Math.floor(c.size/2+(z+dz)/c.unit);
     if(i<0||j<0||i>=c.size||j>=c.size||c.height[j*c.size+i]>0)return false;
   }
   return true
 }
 function steer(w,v,dt,cmd){
   const max=v.sub?20:26,rate=v.sub?.38:.27;
   const a=ppos(v,w.time),desired=cmd.brake?0:clamp(cmd.throttle??.75,.45,1)*max*(cmd.boost?1.12:1);
   v.speed=mix(v.speed||0,desired,1-Math.exp(-dt*.62));
   v.yaw=angle(v.yaw+clamp(cmd.turn||0,-1,1)*rate*dt*(.4+.6*v.speed/max));
   if(v.sub)v.y=clamp(v.y+(cmd.climb||0)*7*dt,-60,-2);
   const x=a.x+sin(v.yaw)*v.speed*dt,z=a.z+cos(v.yaw)*v.speed*dt;
   if(water(w,x,z)){v.x=x;v.z=z}else {v.speed*=Math.exp(-dt*5);v.yaw=angle(v.yaw+.5*dt)}
 }
 function enemy(w,v,mode){
   const a=ppos(v,w.time);let best=null,d=Infinity;
   const list=mode==='air'?w.planes.filter(p=>p.active&&!p.dead&&p.shield<=0):[...w.fleet.ships,...(w.fleet.subs||[]).filter(s=>s.y>=-7||v.sub)];
   for(const q of list){
     if(q.team===v.team||q.dead||q.hp<=0)continue;
     const b=mode==='air'?q:ppos(q,w.time),dist=hypot(b.x-a.x,b.z-a.z,(b.y||0)-(a.y||0));
     if(dist<d){d=dist;best=q}
   }
   return best?{v:best,d}:null
 }
 function warn(w,v){
   const a=ppos(v,w.time);
   return (w.fleet.torpedoes||[]).some(t=>t.team!==v.team&&hypot(t.x-a.x,t.z-a.z)<160&&((a.x-t.x)*sin(t.yaw)+(a.z-t.z)*cos(t.yaw))>0)
 }
 function torpedo(w,v,target,manual=false){
   const f=w.fleet;if(NavalFleet.warmup(w)>0||w.time<v.next||f.torpedoes.length>=28)return false;
   const a=ppos(v,w.time),q=target&&ppos(target,w.time),yaw=q?atan2(q.x-a.x,q.z-a.z):v.yaw;
   if(q&&Math.abs(angle(yaw-v.yaw))>.8){if(!manual)return false;target=null}
   // Straight-running projectile, visibly travels instead of guaranteed hit.
   const z=a.z+cos(v.yaw)*22,x=a.x+sin(v.yaw)*22;
   f.torpedoes.push({x,y:clamp(a.y??-3,-55,-3),z,yaw:angle(v.yaw),team:v.team,owner:v.owner??-1,life:18,age:0,depth:target?.sub?target.y:-4});
   v.next=w.time+5.4;return true
 }
 function hit(w,v,amount,owner=-1){
   if(w.winner!==null||v.hp<=0||NavalFleet.warmup(w)>0)return;
   const old=v.hp;v.hp=Math.max(0,v.hp-amount);v.lastHit=w.time;
   if(old>0&&!v.hp){
     v.deadAt=w.time;v.deaths=(v.deaths||0)+1;
     if(owner>=0&&w.planes[owner]?.team!==v.team){const source=vessel(w,owner);if(source)source.kills=(source.kills||0)+1;else w.planes[owner].kills++}
     const team=1-v.team;w.score[team]=Math.min(w.goal,w.score[team]+1);if(w.score[team]>=w.goal)w.winner=team;
   }
 }
 function respawn(w,v){
   if(v.hp>0||!(v.owner>=0)||w.time-v.deadAt<8)return;
   const [x,z,yaw]=v.home||[v.x,v.z,v.yaw];Object.assign(v,{x,z,yaw,hp:maxHp(v),speed:0,deadAt:-1,lastHit:-100,next:w.time+3});
   if(v.sub)v.y=-18;else v.mobile=true
 }
 function swept(t,x,z,v,w){
   const a=ppos(v,w.time),dx=x-t.x,dz=z-t.z,cs=cos(v.yaw),sn=sin(v.yaw);
   const u=cs*(t.x-a.x)-sn*(t.z-a.z),k=sn*(t.x-a.x)+cs*(t.z-a.z);
   const du=cs*dx-sn*dz,dv=sn*dx+cs*dz;
   const wid=v.sub?5:NavalFleet.types[v.type].width/2+2,len=v.sub?28:NavalFleet.types[v.type].length/2;
   let lo=0,hi=1;
   for(const [p,d,r] of [[u,du,wid],[k,dv,len]]){
     if(Math.abs(d)<1e-8){if(Math.abs(p)>r)return false;continue}
     const a=(-r-p)/d,b=(r-p)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return false
   }
   return v.sub?Math.abs(t.y-v.y)<8:Math.abs(t.y+4)<8
 }
 function step(w,dt,commands){
   const f=w.fleet;if(w.winner!==null||!f||!f.subs)return;
   const prep=NavalFleet.warmup(w)>0,vs=[...f.ships,...f.subs];
   for(const v of vs){
     respawn(w,v);if(v.hp<=0)continue;
     const control=v.owner>=0&&w.planes[v.owner]?.human,cmd=commands[v.owner]||{};
     if(control||v.sub||v.mobile||warn(w,v)){
       if(!v.sub&&!v.mobile){
         if(prep&&v.type===0)continue;
         const a=NavalFleet.pos(v,w.time);Object.assign(v,{x:a.x,z:a.z,mobile:true,speed:.3,home:[a.x,a.z,v.yaw]});
       }
       if(control){
         if(!(prep&&v.type===0))steer(w,v,dt,cmd);
         if(!prep&&cmd.fire){
           if(v.sub)torpedo(w,v,enemy(w,v,'surface')?.v,true);
           else NavalFleet.playerFire(w,v,!!cmd.missile);
         }
       }else{
         const q=enemy(w,v,'surface'),a=ppos(v,w.time),b=q&&ppos(q.v,w.time),danger=warn(w,v);
         let desired=b?atan2(b.x-a.x,b.z-a.z):v.yaw;
         if(danger)desired=angle(v.yaw+(v.id%2?1:-1)*1.35);
         if(!water(w,a.x+sin(desired)*50,a.z+cos(desired)*50)){
           for(const off of [PI/4,-PI/4,PI/2,-PI/2,PI]){
             const heading=angle(desired+off);
             if(water(w,a.x+sin(heading)*50,a.z+cos(heading)*50)){desired=heading;break}
           }
         }
         const c={turn:clamp(angle(desired-v.yaw)*1.2,-1,1),throttle:danger?1:.68,climb:v.sub?clamp(((b?.y??0)>-8?-5:b.y)-v.y,-1,1):0};
         if(!prep)steer(w,v,dt,c);
         if(v.sub&&!prep&&q&&q.d<780)torpedo(w,v,q.v)
       }
     }
   }
   if(prep){f.torpedoes.length=0;return}
   f.torpedoes=f.torpedoes.filter(t=>{
     const d=52*dt,x=t.x+sin(t.yaw)*d,z=t.z+cos(t.yaw)*d;t.age+=dt;t.life-=dt;t.y+=clamp(t.depth-t.y,-5*dt,5*dt);
     // Swim toward shallow water only for surface-target torpedoes launched shallow.
     for(const v of vs)if(v.hp>0&&v.team!==t.team&&swept(t,x,z,v,w)){
       hit(w,v,46,t.owner);f.splashes.push({x,y:t.y,z,t:w.time});return false
     }
     if(!water(w,x,z)||t.life<=0)return false;t.x=x;t.z=z;return true
   });
   f.splashes=f.splashes.filter(s=>w.time-s.t<2).slice(-16)
 }
 function pack(f){
   if(f.subs===undefined)return undefined;
   return {s:f.ships.map(s=>[s.owner??-1,+!!s.mobile,s.speed||0,s.kills||0,s.deaths||0,...(s.home||[s.x,s.z,s.yaw])]),
     u:f.subs.map(s=>[s.id,s.team,s.x,s.y,s.z,s.yaw,s.hp,s.speed,s.lastHit,s.deadAt,s.next,s.owner,s.kills||0,s.deaths||0,...s.home]),
     t:f.torpedoes.map(s=>[s.x,s.y,s.z,s.yaw,s.team,s.owner,s.life,s.age,s.depth]),
     e:f.splashes.map(s=>[s.x,s.y,s.z,s.t])}
 }
 function valid(p){
   const arr=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(finite),id=v=>Number.isInteger(v)&&v>=-1&&v<10;
   if(!p||!Array.isArray(p.s)||p.s.length!==10||!Array.isArray(p.u)||![0,4].includes(p.u.length)||!Array.isArray(p.t)||p.t.length>28||!Array.isArray(p.e)||p.e.length>16)return false;
   const owners=[...p.s.map(r=>r?.[0]),...p.u.map(r=>r?.[11])].filter(n=>n>=0);
   if(new Set(owners).size!==owners.length)return false;
   return p.s.every(r=>arr(r,8)&&id(r[0])&&[0,1].includes(r[1])&&r[2]>=0&&r[2]<=35&&hypot(r[5],r[6])<=1180&&Math.abs(r[7])<=PI)&&
     p.u.every((r,i)=>arr(r,17)&&r[0]===10+i&&[0,1].includes(r[1])&&hypot(r[2],r[4])<=1180&&r[3]>=-60&&r[3]<=-2&&r[6]>=0&&r[6]<=180&&r[7]>=0&&r[7]<=30&&id(r[11]))&&
     p.t.every(r=>arr(r,9)&&hypot(r[0],r[2])<=1180&&r[1]>=-60&&r[1]<=-2&&[0,1].includes(r[4])&&id(r[5])&&r[6]>=0&&r[6]<=18&&r[7]>=0&&r[7]<=18&&r[8]>=-60&&r[8]<=-2)&&p.e.every(r=>arr(r,4))
 }
 function unpack(f,p,swap,id){
   if(!p)return;
   f.ships.forEach((s,i)=>{const r=p.s[i];Object.assign(s,{owner:r[0]<0?-1:id(r[0]),mobile:!!r[1],speed:r[2],kills:r[3],deaths:r[4],home:r.slice(5,8)})});
   f.subs=p.u.map(r=>({id:r[0],team:r[1]^swap,sub:true,x:r[2],y:r[3],z:r[4],yaw:r[5],hp:r[6],speed:r[7],lastHit:r[8],deadAt:r[9],next:r[10],owner:r[11]<0?-1:id(r[11]),kills:r[12],deaths:r[13],home:r.slice(14,17)}));
   f.torpedoes=p.t.map(r=>({x:r[0],y:r[1],z:r[2],yaw:r[3],team:r[4]^swap,owner:r[5]<0?-1:id(r[5]),life:r[6],age:r[7],depth:r[8]}));
   f.splashes=p.e.map(r=>({x:r[0],y:r[1],z:r[2],t:r[3]}))
 }
 // Detailed original mesh: elliptical hull rings, tapered bow/stern, sail,
 // control wings, masts, propulsor and individually shaded faces.
 const hull=[];
 const add=(pts,c)=>hull.push({pts,c});
 const rings=[[-31,.1],[-27,2.4],[-20,4.1],[-10,4.6],[8,4.8],[19,4.3],[27,2.7],[31,.12]],N=14;
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<N;k++){
   const pt=(r,i)=>[r[1]*cos(i*T/N),r[1]*sin(i*T/N)*.83,r[0]];
   const u=.5+.5*sin((k+.5)*T/N),g=Math.round(35+u*65);add([pt(rings[j],k),pt(rings[j],k+1),pt(rings[j+1],k+1),pt(rings[j+1],k)],'rgb('+g+','+(g+9)+','+(g+13)+')')
 }
 const box=(x,y,z,w,h,l,c)=>{
   const a=x-w/2,b=x+w/2,d=z-l/2,e=z+l/2;
   add([[a,y,d],[a,y+h,d],[a,y+h,e],[a,y,e]],c);add([[b,y,d],[b,y,e],[b,y+h,e],[b,y+h,d]],'#53656d');
   add([[a,y+h,d],[b,y+h,d],[b,y+h,e],[a,y+h,e]],'#74848a');
   add([[a,y,d],[b,y,d],[b,y+h,d],[a,y+h,d]],'#485961');add([[a,y,e],[a,y+h,e],[b,y+h,e],[b,y,e]],'#41535c')
 };
 box(0,3.1,5,3.8,5.8,10,'#48545c');box(0,8.9,6,.65,3.4,.65,'#8b999e');box(0,9.0,3,.38,2.2,.38,'#677880');
 for(const k of [-1,1]){
   add([[k*3,1,-19],[k*10,1,-25],[k*8,1,-13],[k*3,1,-9]],'#56676e');
   add([[k*2,6,6],[k*6,6,3],[k*6,6,0],[k*2,6,1]],'#5a6b70');
 }
 add([[0,1,-23],[0,8,-30],[0,8,-22],[0,2,-13]],'#4b5b64');
 add([[0,-1,-23],[0,-7,-30],[0,-7,-22],[0,-2,-13]],'#394851');
 function polygon(g,project,pts,c,W,H,alpha=1){
   const q=pts.map(p=>project(...p));if(q.some(p=>p.d<2)||q.every(p=>p.x<0)||q.every(p=>p.x>W)||q.every(p=>p.y<0)||q.every(p=>p.y>H))return;
   g.globalAlpha=alpha;g.fillStyle=c;g.beginPath();q.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fill();
 }
 function underwater(g,W,H,t,depth){
   const grad=g.createLinearGradient(0,0,0,H);
   grad.addColorStop(0,'#216d84');grad.addColorStop(.40,'#0e3b51');grad.addColorStop(1,'#071c2b');g.fillStyle=grad;g.fillRect(0,0,W,H);
   g.save();
   for(let i=0;i<8;i++){
     const x=(i/7)*W+sin(t*.32+i)*W*.07;
     const light=g.createLinearGradient(x,0,x+W*.13,H*.88);light.addColorStop(0,'rgba(148,230,226,.12)');light.addColorStop(1,'rgba(148,230,226,0)');
     g.fillStyle=light;g.beginPath();g.moveTo(x-W*.012,0);g.lineTo(x+W*.03,0);g.lineTo(x+W*.28,H*.85);g.lineTo(x+W*.07,H*.85);g.fill()
   }
   for(let i=0;i<85;i++){
     const x=((sin(i*78.1)*.5+.5)*W+t*(2+i%4))%W,y=((cos(i*31.6)*.5+.5)*H+t*(1+i%3))%H;
     g.globalAlpha=.12+i%4*.035;g.fillStyle='#baebed';g.beginPath();g.arc(x,y,.5+i%3*.35,0,T);g.fill();
   }
   g.restore()
 }
 function render(g,f,t,project,cam,W,H,under=false){
   if(!f?.subs)return;
   g.save();
   const subs=f.subs.filter(s=>s.hp>0||t-s.deadAt<5).slice().sort((a,b)=>project(b.x,b.y,b.z).d-project(a.x,a.y,a.z).d);
   for(const s of subs){
     if(!under&&s.y<-10)continue;
     const sy=sin(s.yaw),cy=cos(s.yaw),sink=s.hp<=0?(t-s.deadAt)*4:0;
     const transform=([x,y,z])=>[s.x+x*cy+z*sy,s.y+y-sink,s.z-x*sy+z*cy];
     const faces=hull.map(f=>({c:f.c,p:f.pts.map(transform)})).filter(f=>under||f.p.some(p=>p[1]>-.5));
     faces.sort((a,b)=>b.p.reduce((n,p)=>n+project(...p).d,0)/b.p.length-a.p.reduce((n,p)=>n+project(...p).d,0)/a.p.length);
     for(const face of faces)polygon(g,project,face.p,face.c,W,H,under?.87:1);
     for(let i=0;i<12;i++){
       const z=-29-i*2.4,x=sin(i*2.4+t*5)*1.3;
       const a=project(...transform([x,under?i*.17:Math.max(0,-s.y),z]));
       if(a.d>4&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H){
         g.globalAlpha=(1-i/13)*.55;g.fillStyle=under?'#9dd8dd':'#d4f3f6';g.beginPath();g.arc(a.x,a.y,clamp(cam.f*(.45+i*.1)/a.d,.5,4),0,T);g.fill()
       }
     }
   }
   for(const tor of f.torpedoes){
     if(!under&&tor.y<-8)continue;
     const sy=sin(tor.yaw),cy=cos(tor.yaw);
     for(let j=16;j>=0;j--){
       const d=j*2.7;if(d>tor.age*52)continue;
       const p=project(tor.x-sy*d,under?tor.y:0.12,tor.z-cy*d);
       if(p.d<3||p.x<0||p.y<0||p.x>W||p.y>H)continue;
       g.globalAlpha=(1-j/17)*.7;g.fillStyle=under?'#c1f0df':'#e5fbff';g.beginPath();g.ellipse(p.x,p.y,clamp(cam.f*(.45+j*.045)/p.d,.5,6),clamp(cam.f*.3/p.d,.5,4),0,0,T);g.fill()
     }
     if(under){
       const x=tor.x,z=tor.z,y=tor.y;
       polygon(g,project,[[x+cy*.75,y,z-sy*.75],[x+sy*3,y,z+cy*3],[x-cy*.75,y,z+sy*.75],[x-sy*3,y,z-cy*3]],'#a3b4aa',W,H,.95);
       const p=project(x,y,z);if(p.d>3){g.globalAlpha=1;g.fillStyle='#f9d38a';g.beginPath();g.arc(p.x,p.y,clamp(cam.f*.4/p.d,.7,4),0,T);g.fill()}
     }
   }
   for(const e of f.splashes){
     const age=t-e.t;if(age<0||age>2)continue;
     const p=project(e.x,under?e.y:0,e.z);if(p.d<3)continue;
     const r=clamp(cam.f*(3+age*24)/p.d,1,140);
     const glow=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);glow.addColorStop(0,age<.27?'#fff1aa':'rgba(214,244,248,.75)');glow.addColorStop(1,'rgba(167,219,234,0)');
     g.globalAlpha=1-age/2;g.fillStyle=glow;g.fillRect(p.x-r,p.y-r,r*2,r*2);
     for(let j=0;j<18;j++){const a=j*2.4,d=age*(4+j%6)*2.2;const q=project(e.x+cos(a)*d,(under?e.y:0)+sin(age*PI/2)*(under?3:8+j%5),e.z+sin(a)*d);if(q.d>3){g.fillStyle='#d9f3f2';g.beginPath();g.arc(q.x,q.y,clamp(cam.f*.7/q.d,.7,5),0,T);g.fill()}}
   }
   g.restore()
 }
 function sonar(g,w,v,W,H){
   const radius=Math.min(78,W*.16,H*.16),cx=W-radius-16,cy=H*.30+radius;
   g.save();g.fillStyle='#071c27dd';g.strokeStyle='#8bc9b2';g.lineWidth=1;g.beginPath();g.arc(cx,cy,radius,0,T);g.fill();g.stroke();
   for(let i=1;i<3;i++){g.strokeStyle='#48797166';g.beginPath();g.arc(cx,cy,radius*i/3,0,T);g.stroke()}
   g.strokeStyle='#74ceae88';g.beginPath();g.moveTo(cx,cy);const scan=w.time*1.2;g.lineTo(cx+cos(scan)*radius,cy+sin(scan)*radius);g.stroke();
   const a=ppos(v,w.time),cs=cos(v.yaw),sn=sin(v.yaw);
   for(const q of [...w.fleet.ships,...w.fleet.subs,...w.fleet.torpedoes]){
     if(q===v||q.hp<=0)continue;const p=q.id!=null?ppos(q,w.time):q,dx=p.x-a.x,dz=p.z-a.z,d=hypot(dx,dz);
     if(d>700)continue;
     g.fillStyle=q.team===v.team?'#8dd5ca':q.life!=null?'#ffcc7a':'#f37d69';
     const x=cx+(dx*cs-dz*sn)*radius/700,y=cy-(dx*sn+dz*cs)*radius/700;
     g.beginPath();g.arc(x,y,q.life!=null?2:3,0,T);g.fill()
   }
   g.fillStyle='#e6faf4';g.font='600 11px system-ui';g.textAlign='center';g.fillText('SONAR · 700',cx,cy-radius-8);g.restore()
 }
 return {configure,assign,release,available,vessel,role,maxHp,ppos,step,hit,warn,torpedo,pack,valid,unpack,enemy,water,render,underwater,sonar};
})();
