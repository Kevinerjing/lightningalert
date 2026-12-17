/* Original fictional carrier groups for Sketch Wings. World units match flight coordinates.
   Host-only simulation, deterministic ship motion and compact guest snapshots. */
globalThis.NavalFleet=(()=>{
 'use strict';
 const {sin,cos,PI,hypot,atan2}=Math,T=PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const types=[
  {name:'Fleet carrier',length:160,width:36,deck:12,draft:8,hp:520},
  {name:'Escort destroyer',length:76,width:12,deck:6,draft:4,hp:220},
  {name:'Missile cruiser',length:92,width:14,deck:7,draft:5,hp:280},
  {name:'Multirole frigate',length:76,width:12,deck:6,draft:4,hp:210},
  {name:'Replenishment ship',length:83,width:15,deck:7,draft:5,hp:190}
 ];
 const slots=[[0,0],[-72,74],[72,65],[-70,-60],[70,-65]];
 const finite=Number.isFinite;
 function pos(s,t){
   if(s.mobile)return {x:s.x,z:s.z,y:0,vx:sin(s.yaw)*(s.speed||0),vz:cos(s.yaw)*(s.speed||0)};
   const d=-27+clamp(t,0,180)*.30;
   return {x:s.x+sin(s.yaw)*d,z:s.z+cos(s.yaw)*d,y:0,vx:sin(s.yaw)*.30,vz:cos(s.yaw)*.30};
 }
 function create(){
   const ships=[];
   for(let team=0;team<2;team++){
     // Opposite open-water approaches leave a safe departure corridor.
     // Both formations remain within the arena and launch toward its center.
     const cx=team?100:-450,cz=team?850:-700,yaw=team?-11*PI/12:PI/12;
     for(let type=0;type<5;type++){
       const [u,v]=slots[type],d=types[type];
       ships.push({id:team*5+type,team,type,x:cx+cos(yaw)*u+sin(yaw)*v,z:cz-sin(yaw)*u+cos(yaw)*v,yaw,hp:d.hp,lastHit:-100,deadAt:-1,next:2+type*.8+team*.5,aa:1+type*.3});
     }
   }
   return {ships,rounds:[]};
 }
 const launchDelay=2.6, launchStart=1.2, rollTime=1.2, liftTime=1.85, preparation=8;
 // A fair match-wide combat countdown, shared by both teams and clients.
 const warmup=w=>Math.max(0,(w.fleet?.readyAt??0)-w.time);
 function preparationOrder(w,p){
   const s=w.fleet.ships.find(s=>s.team===p.team&&s.type===0);
   if(!s)return {climb:clamp((190-p.y)/90,-.3,.65),throttle:.75};
   const a=pos(s,w.time),dx=p.x-a.x,dz=p.z-a.z,r=hypot(dx,dz);
   // Climb into separate altitudes and fly a gentle holding pattern near
   // the friendly formation instead of chasing enemies during preparation.
   const offset=clamp((r-315)/180,-.7,.7),side=p.team?1:-1;
   const yaw=atan2(-dx,-dz)+side*(PI/2-offset),err=atan2(sin(yaw-p.yaw),cos(yaw-p.yaw));
   return {turn:clamp(err*1.4,-.75,.75),climb:clamp((205+18*(p.id%5)-p.y)/100,-.30,.70),throttle:.72,fire:false,missile:false}
 }
 const smooth=u=>u*u*(3-2*u);
 function launchStage(p,t){
   if(p.deckLaunch==null)return null;
   const age=t-launchStart-p.deckLaunch*launchDelay;
   return age<0?'Deck crew · hold / taxi':age<rollTime?'Launch · accelerating':'Climbing · controls shortly';
 }
 function launchPose(w,p){
   if(p.deckLaunch==null||!w.fleet)return false;
   const s=w.fleet.ships.find(s=>s.team===p.team&&s.type===0);
   if(!s||s.hp<=0){p.deckLaunch=null;w.place(p,false);return false}
   const t=w.time,slot=p.deckLaunch,age=t-launchStart-slot*launchDelay,a=pos(s,t);
   const lane=-7,deck=types[0].deck+3.2;
   let z=24-slot*22,y=deck,v=0,vy=0,pitch=0;
   if(age<0){
     // Follow the previous aircraft through the queue; never stack at one point.
     for(let j=0;j<slot;j++){
       const u=clamp((t-launchStart-j*launchDelay-.65)/1.55,0,1);
       z+=22*smooth(u);v+=22*6*u*(1-u)/1.55;
     }
   }else if(age<rollTime){
     const u=age/rollTime;z=24+52*u*u;v=104*u/rollTime;
   }else{
     const u=clamp((age-rollTime)/liftTime,0,1), seconds=u*liftTime;
     const startV=104/rollTime,endV=Math.max(90,p.cruise*.94);
     z=76+startV*seconds+(endV-startV)*seconds*u/2;
     v=startV+(endV-startV)*u;
     y=deck+52*u*u*(2-u);vy=52*(4*u-3*u*u)/liftTime;
     pitch=Math.atan2(vy,v);
   }
   const c=cos(s.yaw),k=sin(s.yaw);
   Object.assign(p,{x:a.x+c*lane+k*z,z:a.z-k*lane+c*z,y:y+sin(t*.9+s.id)*.013*lane,
     yaw:s.yaw,pitch,roll:0,yawRate:0,vx:a.vx+k*v,vz:a.vz+c*v,vy,speed:hypot(v,vy),throttle:age<0?.45:1,
     boosting:age>=0&&age<rollTime+liftTime,braking:false,returning:false,shield:1.25});
   if(age>=rollTime+liftTime){p.deckLaunch=null;p.boosting=false}
   return true
 }
 function startLaunch(w){
   if(!w.fleet||w.training||w.time>.1||w.fleet.readyAt!=null)return;
   w.fleet.readyAt=launchStart+rollTime+liftTime+(w.teamSize-1)*launchDelay+preparation+1/60;
   for(const s of w.fleet.ships){s.next+=w.fleet.readyAt;s.aa+=w.fleet.readyAt}
   for(const p of w.planes)if(p.active&&!p.dead){p.deckLaunch=p.id%5;launchPose(w,p)}
 }
 // Choose fleets once for the match. An off match keeps normal air spawns
 // and never creates a launch countdown, fleet projectiles or ship hitboxes.
 function configure(w,map,enabled=true){
   w.fleetEnabled=enabled!==false;
   if(w.training||map===2||!w.fleetEnabled){w.fleet=null;return null}
   if(!w.fleet){w.fleet=create();startLaunch(w)}
   return w.fleet
 }
 function target(s,t){const p=pos(s,t),d=types[s.type];return {...p,y:d.deck+2,ship:s,id:s.id,team:s.team,dead:s.hp<=0,shield:0,vx:p.vx,vy:0,vz:p.vz}}
 function hurt(s,amount,t){
   if(s.hp<=0)return;
   s.hp=Math.max(0,s.hp-Math.max(0,Math.round(amount)));s.lastHit=t;
   if(s.hp===0)s.deadAt=t;
 }
 function hurtPlane(w,p,amount,owner=-1){
   if(p.dead||!p.active||p.shield>0)return;
   p.hp=Math.max(0,p.hp-amount);p.hurt=1;p.lastHit=w.time;
   if(!p.hp){
     Object.assign(p,{dead:true,down:{actor:p.id,cause:'Naval fire',crash:true},respawn:3,boosting:false,returning:false});
     p.deaths++;w.emit('crash',p.id,p.id,p);
     if(owner>=0&&w.planes[owner]?.team!==p.team){
       const v=globalThis.SeaRoles?.vessel(w,owner);if(v)v.kills=(v.kills||0)+1;
       const team=1-p.team;w.score[team]=Math.min(w.goal,w.score[team]+1);if(w.score[team]>=w.goal)w.winner=team
     }
   }
 }
 // A small gameplay projectile abstraction, not a real-world weapon model.
 function fire(f,s,kind,q,t){
   if(f.rounds.length>=48)return;
   const a=target(s,t),d=types[s.type];
   const offset=kind===1?d.width*.32:0,forward=d.length*(kind===1?.18:.34);
   const from=[a.x+sin(s.yaw)*forward+cos(s.yaw)*offset,a.y+(kind===1?8:3),a.z+cos(s.yaw)*forward-sin(s.yaw)*offset];
   // Use a similar world-space speed to aircraft cannon shots, with short
   // visual tracer bursts rather than slow, long glowing lines.
   const speed=kind===1?780:650;
   let duration=clamp(hypot(q.x-from[0],q.y-from[1],q.z-from[2])/speed,.13,2.4);
   duration=clamp(hypot(q.x+(q.vx||0)*duration-from[0],q.y+(q.vy||0)*duration-from[1],q.z+(q.vz||0)*duration-from[2])/speed,.13,2.4);
   f.rounds.push({source:s.id,kind,target:q.id,from,to:[q.x+(q.vx||0)*duration,q.y+(q.vy||0)*duration,q.z+(q.vz||0)*duration],start:t,end:t+duration});
 }
 function step(w){
   const f=w.fleet;if(!f||w.winner!==null)return;const t=w.time;
   if(warmup(w)>0){f.rounds.length=0;return}
   for(const s of f.ships){
     if(s.hp<=0||s.type===4)continue;
     const a=target(s,t);
     if(!(s.owner>=0)&&t>=s.next){
       const enemies=f.ships.filter(q=>q.team!==s.team&&q.hp>0)
         .map(q=>({q,d:hypot(q.x-a.x,q.z-a.z)+(q.type===0?100:0)})).sort((a,b)=>a.d-b.d);
       const foe=enemies.find(o=>!f.subs?.length||o.d<950&&(!w.seaChart||SeaRoles.waterLine(w,a.x,a.z,pos(o.q,t).x,pos(o.q,t).z)));
       if(foe)fire(f,s,0,target(foe.q,t),t);
       s.next=t+3.5+s.type*.65+(s.id%3)*.37;
     }
     if(!(s.owner>=0)&&t>=s.aa){
       let foe=null,best=290;
       for(const p of w.planes){
         if(!p.active||p.dead||p.shield>0||p.team===s.team)continue;
         const dist=hypot(a.x-p.x,a.y-p.y,a.z-p.z);
         if(dist<best){best=dist;foe=p}
       }
       if(foe)fire(f,s,1,foe,t);
       s.aa=t+(foe?1.5+s.type*.25:.45);
     }
   }
   f.rounds=f.rounds.filter(r=>{
     if(r.target===-1){
       const p=tracer(r,Math.min(t,r.end),0),prev=tracer(r,Math.max(r.start,Math.min(t,r.end)-.055),0),source=f.ships[r.source];
       if(p&&prev&&source){
         const [x,y,z]=prev.head,[X,Y,Z]=p.head;
         if(r.kind===0){
           const hit=intercept(w,{x,y,z,team:source.team},X-x,Y-y,Z-z);
           if(hit){if(globalThis.SeaRoles&&f.subs!==undefined)SeaRoles.hit(w,hit.ship,12+(r.source%5)*3,source.owner??-1);else hurt(hit.ship,12+(r.source%5)*3,t);return false}
         }else{
           const dx=X-x,dy=Y-y,dz=Z-z,k=dx*dx+dy*dy+dz*dz;
           for(const q of w.planes)if(q.active&&!q.dead&&q.shield<=0&&q.team!==source.team){
             const u=k?clamp(((q.x-x)*dx+(q.y-y)*dy+(q.z-z)*dz)/k,0,1):0;
             if(hypot(q.x-x-u*dx,q.y-y-u*dy,q.z-z-u*dz)<7){hurtPlane(w,q,6,source.owner??-1);return false}
           }
         }
       }
       return t<r.end
     }
     if(t<r.end)return true;
     if(r.kind===0||r.kind===2){
       const q=r.kind===0?f.ships[r.target]:f.subs?.find(s=>s.id===r.target);
       if(q&&q.hp>0){
         const a=q.sub?q:pos(q,t),d=q.sub?{width:10,length:54}:types[q.type];
         const dx=r.to[0]-a.x,dz=r.to[2]-a.z,u=cos(q.yaw)*dx-sin(q.yaw)*dz,v=sin(q.yaw)*dx+cos(q.yaw)*dz;
         if((!q.sub||q.y>=-7)&&Math.abs(u)<d.width/2+8&&Math.abs(v)<d.length/2+10){
           if(f.subs!==undefined&&globalThis.SeaRoles)SeaRoles.hit(w,q,12+(r.source%5)*3,f.ships[r.source]?.owner??-1);
           else hurt(q,12+(r.source%5)*3,t)
         }
       }
     }
     else {
       const p=w.planes[r.target],a=r.to;
       if(p&&hypot(p.x-a[0],p.y-a[1],p.z-a[2])<24)hurtPlane(w,p,6,f.ships[r.source]?.owner??-1);
     }
     return false;
   });
 }
 function playerTarget(w,s,aa){
   const a=target(s,w.time),list=aa?w.planes.filter(p=>p.active&&!p.dead&&p.shield<=0):[...w.fleet.ships,...(w.fleet.subs||[]).filter(v=>v.y>=-7)];
   let q=null,best=aa?390:950;
   for(const v of list){
     if(v.team===s.team||v.hp<=0)continue;
     const b=aa?v:v.sub?{...v,y:Math.max(0,v.y+6),vx:sin(v.yaw)*v.speed,vz:cos(v.yaw)*v.speed}:target(v,w.time);
     const d=hypot(b.x-a.x,b.y-a.y,b.z-a.z);
     if(d<best&&(aa||!w.seaChart||SeaRoles.waterLine(w,a.x,a.z,b.x,b.z))){q=b;best=d}
   }
   return q;
 }
 function playerFire(w,s,aa,aim){
   if(warmup(w)>0||s.hp<=0||w.time<(aa?s.aa:s.next)||w.fleet.rounds.length>=48)return false;
   const a=target(s,w.time),range=aa?350:700;
   let q;
   // Game-only free fire from the on-screen sight. No automatic target binding.
   if(Array.isArray(aim)&&aim.length===2&&aim.every(finite)){
     const yaw=aim[0],pitch=clamp(aim[1],-.5,1.1);
     q={id:-1,x:a.x+sin(yaw)*range*cos(pitch),y:Math.max(0,a.y+range*sin(pitch)),z:a.z+cos(yaw)*range*cos(pitch)}
   }else q=playerTarget(w,s,aa)||{id:-1,x:a.x+sin(s.yaw)*range,y:aa?180:1,z:a.z+cos(s.yaw)*range};
   fire(w.fleet,s,aa?1:q.sub?2:0,q,w.time);
   if(aa)s.aa=w.time+1.2;else s.next=w.time+2.8;return true
 }
 function rayBox(x,y,z,dx,dy,dz,box,limit=1){
   let lo=0,hi=limit;
   for(let i=0;i<3;i++){
     const a=[x,y,z][i],d=[dx,dy,dz][i],b=box[i];
     if(Math.abs(d)<1e-8){if(a<b[0]||a>b[1])return Infinity;continue}
     const k=(b[0]-a)/d,l=(b[1]-a)/d;lo=Math.max(lo,Math.min(k,l));hi=Math.min(hi,Math.max(k,l));
     if(lo>hi)return Infinity;
   }
   return lo;
 }
 function intercept(w,b,dx,dy,dz,limit=1){
   if(!w.fleet)return null;
   let closest=Math.min(1,limit),ship=null;
   for(const s of w.fleet.ships){
     if(s.team===b.team||s.hp<=0)continue;
     const a=pos(s,w.time),d=types[s.type],x=b.x-a.x,z=b.z-a.z,c=cos(s.yaw),k=sin(s.yaw);
     if(Math.abs(x)>116+Math.abs(dx)||Math.abs(z)>116+Math.abs(dz)||b.y>43+Math.abs(dy))continue;
     const u=c*x-k*z,v=k*x+c*z,du=c*dx-k*dz,dv=k*dx+c*dz;
     const f=rayBox(u,b.y,v,du,dy,dv,[[-d.width/2,d.width/2],[0,d.deck+2],[-d.length/2,d.length/2]],closest);
     const superX=s.type===0?d.width*.28:0,superW=s.type===0?d.width*.17:d.width*.42;
     const sup=rayBox(u,b.y,v,du,dy,dv,[[superX-superW,superX+superW],[d.deck,d.deck+(s.type===0?19:15)],[-d.length*.23,d.length*.22]],closest);
     const hit=Math.min(f,sup);
     if(hit<closest){closest=hit;ship=s}
   }
   for(const s of w.fleet.subs||[]){
     if(s.team===b.team||s.hp<=0||s.y<-7)continue;
     const c=cos(s.yaw),k=sin(s.yaw),x=b.x-s.x,z=b.z-s.z;
     const hit=rayBox(c*x-k*z,b.y,k*x+c*z,c*dx-k*dz,dy,k*dx+c*dz,[[-5,5],[0,Math.max(1,s.y+9)],[-28,28]],closest);
     if(hit<closest){closest=hit;ship=s}
   }
   return ship?{ship,t:closest}:null;
 }
 function strike(w,b,hit){const damage=b.missile?Math.max(30,b.damage*3):Math.max(1,b.damage);if(w.fleet.subs!==undefined&&globalThis.SeaRoles)SeaRoles.hit(w,hit.ship,damage,SeaRoles.vessel(w,b.owner)?-1:b.owner);else hurt(hit.ship,damage,w.time)}
 function surface(w,x,y,z,r){
   if(!w.fleet)return null;
   for(const s of w.fleet.ships){
     if(s.hp<=0)continue;
     const a=pos(s,w.time),d=types[s.type],dx=x-a.x,dz=z-a.z,u=cos(s.yaw)*dx-sin(s.yaw)*dz,v=sin(s.yaw)*dx+cos(s.yaw)*dz;
     if(Math.abs(u)<=d.width/2+r&&Math.abs(v)<=d.length/2+r&&y<=d.deck+r)return 'Ship';
     if(Math.abs(u-(s.type===0?d.width*.28:0))<d.width*.2+r&&Math.abs(v)<d.length*.23+r&&y<=d.deck+16+r)return 'Ship';
   }
   return null;
 }
 function aim(w,p){
   if(!w.fleet||warmup(w)>0)return null;
   let best=null,score=.25;
   for(const s of w.fleet.ships){
     if(s.team===p.team||s.hp<=0)continue;
     const a=target(s,w.time),dx=a.x-p.x,dy=a.y-p.y,dz=a.z-p.z,d=hypot(dx,dy,dz);
     if(d>680||d<20)continue;
     const dot=(sin(p.yaw)*cos(p.pitch)*dx+sin(p.pitch)*dy+cos(p.yaw)*cos(p.pitch)*dz)/d;
     const err=Math.acos(clamp(dot,-1,1));
     if(err<score){score=err;best=a}
   }
   return best;
 }
 function order(w,p,air){
   if(!w.fleet||p.id%5>1||air&&!air.dead&&hypot(air.x-p.x,air.y-p.y,air.z-p.z)<510)return null;
   let q=null,best=580;
   for(const s of w.fleet.ships)if(s.team!==p.team&&s.hp>0){
     const a=target(s,w.time),d=hypot(a.x-p.x,a.y-p.y,a.z-p.z);
     if(d<best){best=d;q=a}
   }
   if(!q||best<70)return null;
   const a=atan2(q.x-p.x,q.z-p.z)-p.yaw,yaw=atan2(sin(a),cos(a)),pitch=atan2(q.y-p.y,hypot(q.x-p.x,q.z-p.z));
   return {turn:clamp(yaw*2,-1,1),climb:p.y<75?.75:clamp(pitch/.67,-.48,.42),throttle:.86,
     fire:Math.abs(yaw)<.18&&Math.abs(pitch-p.pitch)<.2,missile:!!p.missile&&p.missileWait<=0&&best>150};
 }
 function pack(f){return f?{c:f.readyAt??undefined,m:globalThis.SeaRoles?.pack(f),s:f.ships.map(s=>[s.team,s.type,s.x,s.z,s.yaw,s.hp,s.lastHit,s.deadAt,s.next,s.aa]),
   r:f.rounds.map(r=>[r.source,r.kind,r.target,...r.from,...r.to,r.start,r.end])}:undefined}
 function valid(p){
   if(p===undefined)return true;
   if(!p||(p.m!==undefined&&!globalThis.SeaRoles?.valid(p.m))||(p.c!==undefined&&(!finite(p.c)||p.c<0||p.c>30))||!Array.isArray(p.s)||p.s.length!==10||!Array.isArray(p.r)||p.r.length>48)return false;
   const ids=new Set();
   for(const s of p.s){if(!Array.isArray(s)||s.length!==10||!s.every(finite)||![0,1].includes(s[0])||!Number.isInteger(s[1])||!types[s[1]]||hypot(s[2],s[3])>1180||Math.abs(s[4])>PI||s[5]<0||s[5]>types[s[1]].hp||ids.has(s[0]*5+s[1]))return false;ids.add(s[0]*5+s[1]);}
   return p.r.every(r=>Array.isArray(r)&&r.length===11&&r.every(finite)&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<10&&[0,1,2].includes(r[1])&&Number.isInteger(r[2])&&(r[2]===-1&&r[1]!==2||r[2]>=0&&r[2]<(r[1]===2?14:10)&&(r[1]!==2||r[2]>=10))&&r[10]>=r[9]&&r[10]-r[9]<5&&r.slice(3,9).every(v=>Math.abs(v)<3000));
 }
 function unpack(p,swap,id){
   if(!p)return null;
   const map=i=>i;
   const fleet={readyAt:p.c,ships:p.s.map((r,i)=>({id:i,team:r[0]^swap,type:r[1],x:r[2],z:r[3],yaw:r[4],hp:r[5],lastHit:r[6],deadAt:r[7],next:r[8],aa:r[9]})),
    rounds:p.r.map(r=>({source:map(r[0]),kind:r[1],target:r[2]===-1?-1:r[1]===1?id(r[2]):map(r[2]),from:r.slice(3,6),to:r.slice(6,9),start:r[9],end:r[10]}))};
   globalThis.SeaRoles?.unpack(fleet,p.m,swap,id);return fleet;
 }
 // Polygonal original ship meshes, hull plating, machinery and deck markings.
 const meshes=types.map((d,i)=>build(d,i));
 function build(d,type){
   const faces=[],details=[],deckFaces=[],L=d.length/2,W=d.width/2,Y=d.deck;
   const add=(pts,c,detail=false,base=false)=>(base?deckFaces:detail?details:faces).push({pts,c});
   const box=(x,z,y,w,l,h,col='#7c858b',top='#a4adb1',detail=false)=>{
     let a=x-w/2,b=x+w/2,c=z-l/2,e=z+l/2,t=y+h;
     add([[a,y,c],[a,t,c],[a,t,e],[a,y,e]],'#505c63',detail);add([[b,y,c],[b,y,e],[b,t,e],[b,t,c]],col,detail);
     add([[a,y,c],[b,y,c],[b,t,c],[a,t,c]],'#626f76',detail);add([[a,y,e],[a,t,e],[b,t,e],[b,y,e]],'#859197',detail);
     add([[a,t,c],[b,t,c],[b,t,e],[a,t,e]],top,detail);
   };
   const tower=(x,z,y,w,l,h)=>{
     const low=[[-w*.5,-l*.38],[-w*.35,-l*.5],[w*.35,-l*.5],[w*.5,-l*.38],[w*.5,l*.38],[w*.35,l*.5],[-w*.35,l*.5],[-w*.5,l*.38]];
     for(let j=0;j<low.length;j++){const a=low[j],b=low[(j+1)%low.length];add([[x+a[0],y,z+a[1]],[x+b[0],y,z+b[1]],[x+b[0]*.82,y+h,z+b[1]*.84],[x+a[0]*.82,y+h,z+a[1]*.84]],j<4?'#5f6b73':'#8b969a')}
     add(low.map(([a,b])=>[x+a*.82,y+h,z+b*.84]),'#a2acac');
   };
   const flat=(x,z,w,l,y,c,rot=0)=>{const a=cos(rot),b=sin(rot);add([[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([u,v])=>[x+a*u+b*v,y,z-b*u+a*v]),c,true)};
   const hull=[[-W*.68,-L],[-W,-L*.8],[-W,L*.44],[-W*.68,L*.78],[0,L],[W*.68,L*.78],[W,L*.44],[W,-L*.8],[W*.68,-L]];
   for(let i=0;i<hull.length;i++){
     const [a,b]=hull[i],[c,e]=hull[(i+1)%hull.length];
     add([[a*.75,-d.draft,b],[c*.75,-d.draft,e],[c,Y,e],[a,Y,b]],i<4?'#46525e':'#78848c');
     add([[a*.79,.25,b],[c*.79,.25,e],[c*.85,1.35,e],[a*.85,1.35,b]],'#423d37',true);
     if(i===1||i===6){
       for(let j=0;j<15;j++){
         const u=(j+.15)/15,v=(j+.17)/15;
         const x1=a+(c-a)*u,z1=b+(e-b)*u,x2=a+(c-a)*v,z2=b+(e-b)*v;
         add([[x1,Y*.3,z1],[x2,Y*.3,z2],[x2,Y*.92,z2],[x1,Y*.92,z1]],'#637078',true);
       }
       for(let j=0;j<11;j++){
         const u=(j+.4)/11,v=(j+.55)/11;
         add([[a+(c-a)*u,Y*.67,b+(e-b)*u],[a+(c-a)*v,Y*.67,b+(e-b)*v],[a+(c-a)*v,Y*.70,b+(e-b)*v],[a+(c-a)*u,Y*.70,b+(e-b)*u]],'#303b42',true);
       }
     }
   }
   add(hull.map(([x,z])=>[x,Y,z]),'#62696b',false,true);
   const baseN=faces.length,detailBase=details.length;
   if(type===0){
     const deck=[[-W*1.05,-L],[-W*1.22,-L*.62],[-W*1.05,L*.62],[-W*.58,L*.94],[W*.60,L*.94],[W*1.04,L*.65],[W*1.10,-L*.83],[W*.80,-L]];
     add(deck.map(([x,z])=>[x,Y+.3,z]),'#555d60',false,true);
     for(let i=0;i<deck.length;i++){const [x,z]=deck[i],[u,v]=deck[(i+1)%deck.length];add([[x,Y-.8,z],[u,Y-.8,v],[u,Y+.3,v],[x,Y+.3,z]],'#829093')}
     flat(-W*.35,0,1.1,L*1.72,Y+.36,'#c8c5a6',-.13);
     for(let k=-5;k<=5;k++)flat(-W*.35+sin(-.13)*k*11,k*11,1.2,4,Y+.38,'#e4ded1',-.13);
     for(const x of [-W*.79,W*.82])for(let k=-5;k<=5;k++)flat(x,k*11,.5,7,Y+.38,'#a9a49a');
     for(const z of [-L*.65,L*.56])for(const x of [-W*.63,-W*.37,-W*.11])flat(x,z,2.4,.42,Y+.4,'#e0dbc0');
     for(let j=-6;j<7;j++){flat(-W*.86,j*10,.18,7,Y+.39,'#dad7c6');flat(W*.87,j*10,.18,7,Y+.39,'#dad7c6')}
     // Deck elevator outlines, dual launch lanes, tie-downs and landing marks.
     for(const [x,z] of [[-W*.76,-L*.68],[W*.76,L*.53]]){
       flat(x,z,8,15,Y+.35,'#4a5054');
       for(const u of [-4,4])flat(x+u,z,.3,15,Y+.37,'#d4cba3');
       for(const v of [-7.5,7.5])flat(x,z+v,8,.3,Y+.37,'#d4cba3');
     }
     for(const x of [-W*.32,W*.14]){flat(x,L*.52,.44,L*.7,Y+.39,'#e2d7b5');flat(x+.7,L*.52,.16,L*.65,Y+.39,'#929996')}
     for(let j=-6;j<=6;j++)for(const x of [-W*.22,W*.2,W*.55])flat(x,j*10,.38,.38,Y+.4,'#bdc3bd');
     tower(W*.62,L*.1,Y,9,26,7);tower(W*.62,L*.12,Y+7,7,15,4);
     flat(W*.44,L*.04,12,29,Y+.41,'#414b50');
     for(let z=-7;z<=7;z+=3.5)box(W*.62+4.7,L*.12+z,Y+7.8,.35,2,1.45,'#26323c','#333f4b',true);
     box(W*.67,L*.13,Y+11,2.2,2.6,7);box(W*.67,L*.13,Y+18,8,.8,.8,'#b0b4b0','#c0c1b5',true);
     box(W*.67,L*.13,Y+18.5,.4,.4,5,'#65747b','#b2baba',true);
     box(W*.67,L*.13+2,Y+13,5,.6,.6,'#8d9ea8','#a5b7bc',true);
     for(let j=0;j<3;j++)box(W*.67-2+j*2,L*.13,Y+18.3,.25,2.4,.35,'#5f6f75','#b3bbbd',true);
     for(let j=0;j<5;j++){
       const x=W*.72,z=-L*.65+j*8;
       add([[x,Y+.55,z+3.5],[x-1,Y+.6,z+.1],[x-4,Y+.6,z-2],[x-1,Y+.6,z-1],[x-.7,Y+.6,z-3.2],[x+.7,Y+.6,z-3.2],[x+1,Y+.6,z-1],[x+4,Y+.6,z-2],[x+1,Y+.6,z+.1]],'#959b9d',true);
       flat(x,z-2,.5,1.5,Y+.65,'#373c43');
       add([[x-.45,Y+.65,z-2.8],[x-.45,Y+2.6,z-2.45],[x-.45,Y+.65,z-.9]],'#687780',true);
       flat(x,z+1.15,.7,1.7,Y+.73,'#364853');
     }
     for(const x of [-W*.8,W*.85])for(let j=0;j<5;j++)box(x,(-.72+j*.34)*L,Y-2,1.8,3,1,'#949e9e','#b1b7b3',true);
   }else{
     const sw=type===2?W*1.55:type===3?W*1.18:W*1.35;
     tower(0,-L*.10,Y,sw,L*.60,4.5);tower(0,L*.13,Y+4.5,sw*.74,L*.30,type===2?4.7:3.5);
     for(const side of [-1,1])for(let j=0;j<5;j++)box(side*sw*.32,-L*.17+j*3,Y+1.15,.24,1.5,.85,'#303d46','#52636d',true);
     for(let x=-W*.42;x<=W*.42;x+=1.4)box(x,L*.27,Y+6.2,1.05,.4,1.05,'#253039','#39424a',true);
     box(0,-L*.16,Y+5,W*.63,L*.21,5,'#616b72','#3b4348');
     box(0,L*.1,Y+8,.9,1.2,6);box(0,L*.1,Y+13,6,.7,.8,'#95a0a4','#bbc2c0',true);
     if(type===4){
       box(0,-L*.50,Y,W*1.5,L*.32,3,'#847b6c','#b0a088');
       for(let i=0;i<4;i++)box(0,-L*.6+i*4,Y+3,W*1.1,2.8,.4,'#a39e88','#c1b59c',true);
       box(W*.58,L*.11,Y,1,1,9);box(W*.16,L*.11,Y+9,W*.9,1,.8,'#8b9394','#c0c1b8');
     }else{
       tower(0,L*.61,Y,4.7,6.6,2.1);
       box(0,L*.79,Y+1.15,.8,8,.8,'#65747b','#aab5b6',true);
       if(type===2){tower(0,L*.43,Y,4.2,5.3,1.8);box(0,L*.56,Y+1.1,.65,6,.65,'#65747b','#aab5b6',true)}
       for(const x of [-W*.84,W*.84]){flat(x,0,.2,L*1.38,Y+.08,'#bfc5bd');for(let j=0;j<5;j++)box(x,-L*.55+j*9,Y,.22,.22,1,'#858e91','#b3bec0',true)}
       for(let z=-L*.83;z<-L*.60;z+=3)flat(0,z,5,.22,Y+.09,'#abb5aa');
       for(let x=-1.9;x<=1.9;x+=1.25)for(let z=L*.27;z<L*.49;z+=1.6)flat(x,z,1.0,1.2,Y+.05,'#a3a8a6');
       flat(0,-L*.70,W*1.3,L*.27,Y+.04,'#4a5558');
       flat(0,-L*.70,5,.35,Y+.07,'#b7b6a5');flat(0,-L*.70,.35,6,Y+.07,'#b7b6a5');
       for(const x of [-W*.82,W*.82])for(let j=0;j<3;j++)box(x,-L*.25+j*5,Y+.4,1.4,2.7,.9,'#77858a','#aeb4ab',true);
     }
   }
   return {hull:faces.slice(0,baseN),hullDetails:details.slice(0,detailBase),deck:deckFaces,faces:faces.slice(baseN),details:details.slice(detailBase)};
 }
 // Each paired burst is drawn as short individual luminous tracer heads.
 // The underlying authoritative round still applies damage once.
 function tracer(r,t,i){
   const age=t-r.start,span=r.end-r.start,delay=i*.034;
   if(age<delay||age>span)return null;
   const life=Math.max(.05,span-delay),u=clamp((age-delay)/life,0,1);
   const dx=r.to[0]-r.from[0],dy=r.to[1]-r.from[1],dz=r.to[2]-r.from[2];
   const dist=hypot(dx,dz),nx=dist>1e-5?dz/dist:1,nz=dist>1e-5?-dx/dist:0;
   const offset=(i===0?0:i%2?-.8:.8)*(r.kind===1?1.6:.7);
   const lift=r.kind!==1?Math.min(13,dist*.018):0;
   function at(v){
     // A shallow ballistic bend for surface guns; AA rounds stay straight.
     const spread=offset*sin(PI*v);
     return [r.from[0]+dx*v+nx*spread,r.from[1]+dy*v+4*lift*v*(1-v),r.from[2]+dz*v+nz*spread];
   }
   return {head:at(u),tail:at(Math.max(0,u-.023/life))};
 }
 // Procedural deck crew: fully world-space figures, with articulated arms,
 // contrasting helmets, fabric, boots and a deck contact shadow.
 function deckCrew(t,planes,s){
   const faces=[],Y=types[0].deck+.32;
   const add=(pts,c)=>faces.push({pts,c});
   const limb=(a,b,r,col,side=col)=>{
     const dx=b[0]-a[0],dz=b[2]-a[2],n=hypot(dx,dz);
     const ux=n>1e-5?-dz/n:1,uz=n>1e-5?dx/n:0;
     const q=(p,i)=>[p[0]+r*(i<2?-ux:ux),p[1]+r*(i%2?1:-1)*.55,p[2]+r*(i<2?-uz:uz)];
     const aa=[0,1,3,2].map(i=>q(a,i)),bb=[0,1,3,2].map(i=>q(b,i));
     // Vertical segments need horizontal variation too.
     if(n<1e-5)for(let i=0;i<4;i++){aa[i][1]=a[1];bb[i][1]=b[1];aa[i][2]+=r*(i===0||i===3?-1:1);bb[i][2]+=r*(i===0||i===3?-1:1)}
     for(let i=0;i<4;i++)add([aa[i],aa[(i+1)%4],bb[(i+1)%4],bb[i]],i%2?col:side);
     add(bb,col)
   };
   // Rounded helmets and tapered vests, rather than a flat sprite.
   const profile=(p,rings,c,shade)=>{
     const n=8,ring=([y,rx,rz])=>Array.from({length:n},(_,i)=>p(cos(i*T/n)*rx,y,sin(i*T/n)*rz));
     const rows=rings.map(ring);
     for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++)
       add([rows[j][i],rows[j][(i+1)%n],rows[j+1][(i+1)%n],rows[j+1][i]],i<3||i===7?c:shade);
     add(rows.at(-1),c)
   };
   const active=planes.filter(p=>p.team===s.team&&p.deckLaunch!=null&&!p.dead);
   const next=active.reduce((a,p)=>Math.min(a,p.deckLaunch),99);
   const age=t-launchStart-next*launchDelay;
   for(const [x,z,col,shade,role] of [[7,29,'#f0c749','#b18a29',0],[-19,40,'#75a48b','#456c56',1],[6,47,'#e2e3da','#a4aaa4',2],[-17,-4,'#668db7','#3e5b7e',3]]){
     const stage=next<99&&age>=-.85&&age<rollTime+.4;
     const lift=stage&&age<0?1:0,signal=stage&&age>=0?1:0;
     const sway=.05*sin(t*4+role),facing=x>0?-1:1;
     const p=(u,y,v)=>[x+facing*v,Y+y,z-facing*u];
     add([p(-.55,.015,-.45),p(.55,.015,-.45),p(.95,.015,.85),p(-.35,.015,.85)],'#33393b');
     for(const side of [-1,1]){
       limb(p(.24*side,.16,.08),p(.16*side,1.04,0),.15,'#293746','#1b2630');
       limb(p(.24*side,.12,-.20),p(.24*side,.12,.19),.16,'#262a2a','#161b1e');
     }
     profile(p,[[1.02,.24,.17],[1.25,.29,.22],[1.72,.34,.24],[1.88,.24,.19]],col,shade);
     profile(p,[[1.08,.29,.21],[1.18,.30,.22]],'#353b3b','#4d5150');
     for(const side of [-1,1]){
       add([p(side*.07,1.24,.23),p(side*.14,1.24,.24),p(side*.24,1.82,.20),p(side*.17,1.86,.20)],'#686b5a');
       limb(p(side*.29,1.35,.03),p(side*.29,1.16,.03),.075,'#3a4142','#242b2c');
     }
     profile(p,[[1.87,.10,.11],[1.97,.15,.14],[2.12,.19,.17]],'#c9ab91','#8f7664');
     profile(p,[[2.05,.20,.20],[2.15,.27,.24],[2.29,.24,.23],[2.40,.13,.13]],'#e4e5d8','#89999d');
     add([p(-.19,2.10,.20),p(.19,2.10,.20),p(.19,2.22,.24),p(-.19,2.22,.24)],'#344b5b');
     add([p(-.18,2.19,.245),p(.15,2.19,.245),p(.15,2.22,.25),p(-.18,2.22,.25)],'#8ba4b2');
     for(const side of [-1,1])limb(p(side*.22,2.10,0),p(side*.25,2.24,0),.08,'#4e5c61','#354146');
     for(const side of [-1,1]){
       const up=role===0?lift:role===1?lift*.7:0;
       const pointing=role===0&&side===1?signal:0;
       const elbow=p(side*(.51+.12*up),1.53+.60*up+.23*pointing+sway,.12+.18*pointing);
       const hand=p(side*(.55+.15*up),1.12+1.48*up+.70*pointing+sway,.20+.70*pointing);
       limb(p(side*.29,1.82,0),elbow,.12,col,shade);limb(elbow,hand,.10,col,shade);
       limb(hand,[hand[0],hand[1]+.12,hand[2]],.095,'#d7b092','#8e7567')
     }
   }
   return faces
 }
 function render(g,f,t,project,cam,W,H,map,chart,viewerTeam=0,planes=[]){
   if(!f)return;
   const night=map===1,ships=f.ships.map(s=>({s,a:pos(s,t)})).map(o=>({...o,q:project(o.a.x,types[o.s.type].deck/2,o.a.z)})).sort((a,b)=>b.q.d-a.q.d);
   function visible(x,y,z){
     if(!chart)return true;
     const dist=hypot(x-cam.x,z-cam.z),n=Math.min(50,Math.ceil(dist/28));
     for(let i=1;i<n;i++){const a=i/n,xx=cam.x+(x-cam.x)*a,zz=cam.z+(z-cam.z)*a,yy=cam.y+(y-cam.y)*a;
       if(yy>70)continue;
       const ix=Math.floor(chart.size/2+xx/chart.unit),iz=Math.floor(chart.size/2+zz/chart.unit);
       if(ix>=0&&iz>=0&&ix<chart.size&&iz<chart.size&&chart.height[iz*chart.size+ix]>yy+3)return false;
     }
     return true;
   }
   function poly(world,c,alpha=1,shade=false){
     // Clip polygon in camera depth before perspective division.
     let ring=world.map(v=>({v,p:project(...v)})),clipped=[];
     for(let i=0;i<ring.length;i++){
       const a=ring[i],b=ring[(i+1)%ring.length],inside=a.p.d>5,next=b.p.d>5;
       if(inside)clipped.push(a.p);
       if(inside!==next){const u=(5.01-a.p.d)/(b.p.d-a.p.d);clipped.push(project(...a.v.map((x,j)=>x+(b.v[j]-x)*u)))}
     }
     if(clipped.length<3)return;
     if(clipped.every(p=>p.x<0)||clipped.every(p=>p.x>W)||clipped.every(p=>p.y<0)||clipped.every(p=>p.y>H))return;
     g.globalAlpha=alpha;g.fillStyle=c;
     if(shade&&/^#[0-9a-f]{6}$/i.test(c)){
       const lo=Math.min(...clipped.map(p=>p.y)),hi=Math.max(...clipped.map(p=>p.y));
       if(hi-lo>8){
         const tint=k=>'#'+[1,3,5].map(i=>Math.round(clamp(parseInt(c.slice(i,i+2),16)*k,0,255)).toString(16).padStart(2,'0')).join('');
         const grad=g.createLinearGradient(0,lo,0,hi);grad.addColorStop(0,tint(night?.78:1.12));grad.addColorStop(.7,tint(night?.69:.91));grad.addColorStop(1,tint(night?.55:.73));g.fillStyle=grad;
       }
     }
     g.beginPath();g.moveTo(clipped[0].x,clipped[0].y);for(const p of clipped.slice(1))g.lineTo(p.x,p.y);g.closePath();g.fill();
   }
   function light(x,y,z,r,c,alpha=1){
     const p=project(x,y,z);if(p.d<5||p.x< -60||p.x>W+60||p.y< -60||p.y>H+60)return;
     r=clamp(cam.f*r/p.d,1,90);g.globalAlpha=alpha;const gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
     gr.addColorStop(0,c);gr.addColorStop(1,'rgba(90,90,90,0)');g.fillStyle=gr;g.fillRect(p.x-r,p.y-r,r*2,r*2)
   }
   g.save();
   for(const {s,a,q} of ships){
     const d=types[s.type],sink=s.hp<=0?clamp((t-s.deadAt)/8,0,1):0;
     if(sink>=1||q.d< -100||q.d>1700)continue;
     const span=cam.f*d.length/Math.max(q.d,15);
     if(q.x< -span||q.x>W+span||q.y< -span||q.y>H+span||!visible(a.x,d.deck,a.z))continue;
     const sy=sin(s.yaw),cy=cos(s.yaw),tilt=sink*.24+sin(t*.9+s.id)*.013;
     const world=([x,y,z])=>[a.x+cy*x+sy*z,y-d.deck*1.9*sink+tilt*x,a.z-sy*x+cy*z];
     if(!sink){
       // Translucent wake wedges and breaking bow foam anchored to water.
       const tail=-d.length*.48,wake=clamp((s.speed??8)/16,.12,1);
       poly([[-d.width*.48,.08,tail],[d.width*.48,.08,tail],[d.width*.72,.08,tail-45],[-d.width*.72,.08,tail-45]].map(world),'#254858',.20*wake);
       for(let j=0;j<18;j++){
         const u=tail-j*4.1,v=u-5.4,r=d.width*.31+j*1.08,fade=(1-j/18);
         for(const side of [-1,1]){
           const jitter=.42*sin(t*1.6+j*.73+side);
           poly([[side*(r+jitter),.15,u],[side*(r+2.2),.15,v],[side*(r+.4),.15,v],[side*(r-.8),.15,u]].map(world),night?'#b4d4df':'#e6f9f6',.09+.16*fade*wake);
           if(span>100)poly([[side*(r*.5+jitter),.17,u-1],[side*(r*.55+2.7),.17,v],[side*r*.38,.17,v+1]].map(world),'#eafcff',.10*fade*wake);
         }
       }
       for(const side of [-1,1]){
         for(let j=0;j<4;j++){const z=d.length*(.45-j*.09),r=d.width*(.14+j*.12);
           poly([[side*r,.1,z],[side*(r+d.width*.16),.1,z-d.length*.14],[side*(r+d.width*.04),.1,z-d.length*.12]].map(world),'#e2faf8',.25-j*.035);}
       }
     }
     const mesh=meshes[s.type];
     const sorted=all=>all.map(f=>{const pts=f.pts.map(world),dist=pts.reduce((n,p)=>n+project(...p).d,0)/pts.length;return {pts,c:f.c,dist}}).sort((a,b)=>b.dist-a.dist);
     for(const f of sorted(mesh.hull))poly(f.pts,f.c,1-sink*.35,true);
     if(span>70)for(const f of sorted(mesh.hullDetails))poly(f.pts,f.c,1-sink*.35,false);
     if(cam.y>d.deck*(1-sink))for(const f of mesh.deck)poly(f.pts.map(world),f.c,1-sink*.35,true);
     const deckActors=s.type===0&&!sink&&span>115?deckCrew(t,planes,s):[];
     for(const f of sorted((span>65?mesh.faces.concat(mesh.details):mesh.faces).concat(deckActors)))poly(f.pts,f.c,1-sink*.35,span>130);
     if(s.type===0&&!sink&&span>100){
       for(const p of planes){
         if(p.team!==s.team||p.deckLaunch==null||p.dead||p.y>types[0].deck+6)continue;
         // Small wheel struts and shadow stay attached to the actual aircraft.
         const cs=cos(p.yaw),sn=sin(p.yaw),q=(x,y,z)=>[p.x+cs*x+sn*z,y,p.z-sn*x+cs*z];
         const ground=types[0].deck+.44;
         poly([q(-5,ground,-6),q(5,ground,-6),q(3,ground,7),q(-3,ground,7)],'#373e40',.45);
         for(const [x,z] of [[-2.5,-3],[2.5,-3],[0,4]]){
           poly([q(x-.11,ground+.5,z),q(x+.11,ground+.5,z),q(x+.14,p.y-.7,z),q(x-.14,p.y-.7,z)],'#b9c1c0');
           poly([q(x-.36,ground,z-.48),q(x+.36,ground,z-.48),q(x+.36,ground+.8,z+.48),q(x-.36,ground+.8,z+.48)],'#242a2c')
         }
       }
     }
     if(night)for(const x of [-d.width*.42,d.width*.42]){const p=world([x,d.deck+1,d.length*.3]);light(...p,2.4,x<0?'#ff6050':'#b3ffe1',.9)}
     if(s.hp<d.hp*.72){
       const n=s.hp<d.hp*.25?9:5;
       for(let j=n-1;j>=0;j--){const age=(t*.55+j/n)%1,smoke=world([sin(j*12+t)*2+age*10,d.deck+4+age*34,-d.length*.14+age*9]);
         light(...smoke,3+age*9,'rgba(37,38,41,.8)',(1-age)*.85)}
       const p=world([0,d.deck+1,-d.length*.13]);light(...p,4+sin(t*16), '#ff9a44',.8)
     }
     if(t-s.lastHit<.48){const p=world([0,d.deck+.8,0]);light(...p,10*(1-(t-s.lastHit)/.55),'#fff2c0',.86)}
     // Distant silhouettes stay clean. Close enemy ships carry a small health indicator.
     if(s.team!==viewerTeam&&s.hp>0&&q.d>10&&q.d<850&&span>25&&q.x>15&&q.x<W-15&&q.y>35&&q.y<H-30){
       const p=project(a.x,d.deck+(s.type===0?34:23),a.z);if(p.d>5){
         g.globalAlpha=.85;g.font='600 11px system-ui';g.textAlign='center';g.fillStyle='#ffb1a1';g.fillText(d.name,p.x,p.y-7);
         g.fillStyle='#17212e';g.fillRect(p.x-24,p.y,48,4);g.fillStyle='#fa735e';g.fillRect(p.x-24,p.y,48*s.hp/d.hp,4);
       }
     }
   }
   g.save();g.globalCompositeOperation='lighter';g.lineCap='round';
   for(const r of f.rounds){
     const enemy=f.ships[r.source]?.team!==viewerTeam,age=t-r.start;
     for(let i=0;i<(r.kind===1?6:4);i++){
       const shot=tracer(r,t,i);if(!shot)continue;
       const p=project(...shot.head),q=project(...shot.tail);
       if(p.d<3||q.d<2||p.x< -100||p.x>W+100||p.y< -100||p.y>H+100||!visible(...shot.head))continue;
       const size=clamp(210/p.d,1.6,4.2)*(r.kind!==1?1.15:1);
       g.globalAlpha=.92;
       g.strokeStyle=enemy?'#ff3d1869':'#ffc65656';g.lineWidth=size*3.7;g.beginPath();g.moveTo(q.x,q.y);g.lineTo(p.x,p.y);g.stroke();
       g.strokeStyle=enemy?'#ff6741':r.kind===1?'#d4fff0':'#ffe696';g.lineWidth=size*1.35;g.beginPath();g.moveTo(q.x,q.y);g.lineTo(p.x,p.y);g.stroke();
       g.fillStyle='#fff2bd';g.beginPath();g.arc(p.x,p.y,size*.8,0,T);g.fill();
     }
     const pulse=age>=0&&age<.14?1-((age%.034)/.034):0;
     if(pulse>.22&&visible(...r.from))light(...r.from,2.2+pulse*1.8,'#ffdd91',pulse*.9);
   }
   g.restore();
   g.restore();
 }
 return {types,create,configure,pos,warmup,preparationOrder,startLaunch,launchPose,launchStage,target,step,playerFire,playerTarget,intercept,strike,surface,aim,order,pack,valid,unpack,tracer,render};
})();

