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
 // Air draft includes the highest mast tip, not just the flight deck.
 for(const [i,h] of [33.9,25.55,28.75,23.25,26.55].entries())types[i].airDraft=h;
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
   if(w.training||map===3||map===2||!w.fleetEnabled){w.fleet=null;return null}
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
 function gunOrigin(s,t,kind){
   const a=target(s,t),d=types[s.type];
   const offset=kind===1?d.width*.32:0,forward=d.length*(kind===1?.18:.34);
   return [a.x+sin(s.yaw)*forward+cos(s.yaw)*offset,a.y+(kind===1?8:3),a.z+cos(s.yaw)*forward-sin(s.yaw)*offset];
 }
 function fire(f,s,kind,q,t){
   if(f.rounds.length>=48)return;
   const from=gunOrigin(s,t,kind);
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
       const foe=enemies.find(o=>!w.seaChart||o.d<950&&SeaRoles.waterLine(w,a.x,a.z,pos(o.q,t).x,pos(o.q,t).z));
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
 // Game camera helpers shared by both external and gun-sight views.
 const sightLimit=aa=>aa?Math.PI*.495:1.1, sightRange=aa=>aa?350:700;
 function scanAim(yaw,pitch,dx,dy,aa){
   const a=yaw+dx;return [atan2(sin(a),cos(a)),clamp(pitch+dy,-.5,sightLimit(aa))]
 }
 function sightPoint(s,t,aa,aim,aimRange){
   const [x,y,z]=gunOrigin(s,t,aa?1:0),yaw=aim[0],pitch=clamp(aim[1],-.5,sightLimit(aa)),dy=sin(pitch);
   const distance=Math.min(finite(aimRange)?clamp(aimRange,5,sightRange(aa)):sightRange(aa),dy<-.0001?y/-dy:Infinity);
   return {id:-1,x:x+sin(yaw)*distance*cos(pitch),y:Math.max(0,y+dy*distance),z:z+cos(yaw)*distance*cos(pitch)}
 }
 function screenAim(s,t,aa,cam,view,x,y){
   const dx=(x-cam.cx)/cam.f,dy=(cam.cy-y)/cam.f;
   const ray=[0,1,2].map(i=>view[6+i]+view[i]*dx+view[3+i]*dy),len=hypot(...ray);
   const r=ray.map(v=>v/len),range=aa?350:700;
   const d=r[1]<-.0001?Math.min(range*2,Math.max(5,(cam.y-2)/-r[1])):range;
   const from=gunOrigin(s,t,aa?1:0),q=[cam.x+r[0]*d-from[0],cam.y+r[1]*d-from[1],cam.z+r[2]*d-from[2]];
   return [atan2(q[0],q[2]),clamp(atan2(q[1],hypot(q[0],q[2])),-.5,sightLimit(aa))]
 }
 function sightCamera(s,t,aa,aim,close,focus=null){
   const [x,y,z]=gunOrigin(s,t,aa?1:0),look=focus?contactAim(s,t,aa,focus):aim,yaw=look[0],pitch=clamp(look[1],-.5,sightLimit(aa));
   if(close)return {x,y,z,yaw,pitch};
   // Orbit above the water around the viewed sector, not around a fixed bow.
   const d=types[s.type],back=d.length*1.88,side=d.length*.20;
   const cam={x:x-sin(yaw)*back+cos(yaw)*side,y:Math.max(28,d.deck+d.length*.29),z:z-cos(yaw)*back-sin(yaw)*side};
   const q=focus||sightPoint(s,t,aa,aim),dx=q.x-cam.x,dy=q.y-cam.y,dz=q.z-cam.z;
   return {...cam,yaw:atan2(dx,dz),pitch:atan2(dy,hypot(dx,dz))}
 }
 function contactAim(s,t,aa,q){
   const [x,y,z]=gunOrigin(s,t,aa?1:0),dx=q.x-x,dz=q.z-z;
   return scanAim(atan2(dx,dz),atan2(q.y-y,hypot(dx,dz)),0,0,aa)
 }
 // Optional arcade sight assistance. Keep the camera on the selected
 // character, but show the separate point where the game projectile travels.
 // No target id or homing is attached to a fired round.
 function focusAim(s,t,aa,q){
   const from=gunOrigin(s,t,aa?1:0),limit=sightRange(aa),speed=aa?780:650;
   const current=hypot(q.x-from[0],q.y-from[1],q.z-from[2]);
   const vx=finite(q.vx)?q.vx:0,vy=finite(q.vy)?q.vy:0,vz=finite(q.vz)?q.vz:0;
   let duration=clamp(current/speed,.13,limit/speed),point={x:q.x,y:q.y,z:q.z};
   for(let i=0;i<4;i++){
     point={x:q.x+vx*duration,y:Math.max(0,q.y+vy*duration),z:q.z+vz*duration};
     duration=clamp(hypot(point.x-from[0],point.y-from[1],point.z-from[2])/speed,.13,limit/speed)
   }
   const distance=hypot(point.x-from[0],point.y-from[1],point.z-from[2]),aim=contactAim(s,t,aa,point),range=clamp(distance,5,limit);
   return {aim,range,point:sightPoint(s,t,aa,aim,range),inRange:current<=limit&&distance<=limit,focus:q}
 }
 // Direction indicators are camera-space, including aircraft near the zenith
 // or behind the current view. They do not change targeting or fire.
 function contactCue(cam,view,q,W,H){
   const dx=q.x-cam.x,dy=q.y-cam.y,dz=q.z-cam.z;
   const right=dx*view[0]+dy*view[1]+dz*view[2],up=dx*view[3]+dy*view[4]+dz*view[5],front=dx*view[6]+dy*view[7]+dz*view[8];
   if(front>1){const x=cam.cx+right*cam.f/front,y=cam.cy-up*cam.f/front;
     if(x>30&&x<W-30&&y>65&&y<H-65)return {x,y,visible:true}}
   // Use horizontal bearing and vertical angle instead of mirrored behind-camera projection.
   const bearing=atan2(right,front),elevation=atan2(up,hypot(right,front));
   let x=bearing,y=-elevation;
   if(hypot(x,y)<.001)x=1;
   const scale=Math.min((W*.39)/Math.max(.0001,Math.abs(x)),(H*.32)/Math.max(.0001,Math.abs(y)));
   return {x:cam.cx+x*scale,y:cam.cy+y*scale,visible:false,angle:atan2(y,x)}
 }
 function playerFire(w,s,aa,aim,aimRange){
   if(warmup(w)>0||s.hp<=0||w.time<(aa?s.aa:s.next)||w.fleet.rounds.length>=48)return false;
   const a=target(s,w.time),range=aa?350:700;
   let q;
   // Game-only free fire from the on-screen sight. No automatic target binding.
   if(Array.isArray(aim)&&aim.length===2&&aim.every(finite)){
     q=sightPoint(s,w.time,aa,aim,aimRange)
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
 // Original, progressively detailed ships. Geometry is in the existing game
 // coordinate system; physics, collision volumes and combat are unchanged.
 const meshes=types.map((d,i)=>build(d,i));
 function build(d,type){
   const hull=[],hullDetails=[],deck=[],ground=[],faces=[],details=[],fine=[],moving=[],structure=[],L=d.length/2,B=d.width/2,Y=d.deck;
   let group=faces;
   const add=(pts,c,arr=group)=>{
     const area=pts.slice(1,-1).reduce((total,b,i)=>{const a=pts[0],d=pts[i+2],u=b.map((x,k)=>x-a[k]),v=d.map((x,k)=>x-a[k]);return total+hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])*.5},0);
     arr.push({pts,c,area,center:[0,1,2].map(i=>pts.reduce((a,p)=>a+p[i],0)/pts.length)})
   };
   const use=(arr,fn)=>{const prev=group;group=arr;fn();group=prev};
   const tint=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(clamp(parseInt(hex.slice(i,i+2),16)*k,0,255)).toString(16).padStart(2,'0')).join('');
   const panels=(a,b,c,e,nu,nv,palette,offset=0)=>{
     const at=(u,v)=>[0,1,2].map(i=>(a[i]*(1-u)+b[i]*u)*(1-v)+(e[i]*(1-u)+c[i]*u)*v);
     for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
       const u=(i+.08)/nu,U=(i+.91)/nu,v=(j+.12)/nv,V=(j+.88)/nv;
       add([at(u,v),at(U,v),at(U,V),at(u,V)],palette[(i+j+offset)%palette.length],details);
     }
   };
   const polygon=(x,z,w,l,bevel=.22,rot=0)=>{
     const a=w/2,b=l/2,k=Math.min(a,b)*bevel,cs=cos(rot),sn=sin(rot);
     return [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]].map(([u,v])=>[x+cs*u+sn*v,z-sn*u+cs*v])
   };
   const solid=(x,z,y,w,l,h,col='#78858a',top='#a6afb1',bevel=.24,taper=1,rot=0,windows=false)=>{
     const lo=polygon(x,z,w,l,bevel,rot).map(([u,v])=>[u,y,v]);
     const hi=polygon(x,z,w*taper,l*taper,bevel,rot).map(([u,v])=>[u,y+h,v]);
     for(let i=0;i<8;i++){
       const j=(i+1)%8;add([lo[i],lo[j],hi[j],hi[i]],tint(col,[.79,.91,1.01,.94,.87,.79,.72,.76][i]));
       if(windows&&(i%2===0)){
         const a=lo[i],b=lo[j],c=hi[j],e=hi[i],dx=b[0]-a[0],dz=b[2]-a[2],n=hypot(dx,dz)||1,off=[dz/n*.025,0,-dx/n*.025];
         const p=(u,v)=>[0,1,2].map(k=>(a[k]*(1-u)+b[k]*u)*(1-v)+(e[k]*(1-u)+c[k]*u)*v+off[k]);
         const count=Math.max(2,Math.round(n/1.2));
         for(let k=0;k<count;k++){
           const u=(k+.10)/count,U=(k+.90)/count;
           add([p(u,.52),p(U,.52),p(U,.89),p(u,.89)],k%3===0?'#354b55':'#253b46',details);
           add([p(u,.84),p(U,.84),p(U,.89),p(u,.89)],'#738b96',fine);
         }
       }
     }
     add(hi,top);
     return {lo,hi};
   };
   // Keep the actual model footprints for a geometric regression check.
   const structural=(name,...args)=>{const part=solid(...args);structure.push({name,...part});return part};
   const flat=(x,z,w,l,y,c,rot=0,arr=details)=>{const cs=cos(rot),sn=sin(rot);add([[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([u,v])=>[x+cs*u+sn*v,y,z-sn*u+cs*v]),c,y>=Y&&y<=Y+.42?ground:arr)};
   const tube=(a,b,r,R,c,n=8,cap=true)=>{
     const v=b.map((x,i)=>x-a[i]),len=hypot(...v)||1,d=v.map(x=>x/len);
     let u=Math.abs(d[1])>.91?[1,0,0]:[d[2],0,-d[0]];
     const norm=hypot(...u)||1;u=u.map(x=>x/norm);
     const k=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
     const ring=(p,s)=>Array.from({length:n},(_,i)=>p.map((x,j)=>x+s*(cos(i*T/n)*u[j]+sin(i*T/n)*k[j])));
     const lo=ring(a,r),hi=ring(b,R);
     for(let i=0;i<n;i++)add([lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]],tint(c,.78+.23*(.5+.5*cos((i+.5)*T/n))));
     if(cap)add(hi,tint(c,1.06));return hi
   };
   const wire=(a,b,r,c)=>group.push({pts:[a,b],c,r,center:a.map((x,i)=>(x+b[i])/2)});
   const pipe=(a,b,r,c='#89979a',n=5)=>{if(r<=.075)wire(a,b,r,c);else tube(a,b,r,r,c,n,false)};
   const pillar=(x,z,y,h,r=.16,c='#8c9b9d')=>{if(r<=.075)wire([x,y,z],[x,y+h,z],r,c);else tube([x,y,z],[x,y+h,z],r,r,c,5)};
   const rail=(path,y,h=1.05)=>{
     use(fine,()=>{
       for(let j=0;j<path.length-1;j++){
         const [x,z]=path[j],[X,Z]=path[j+1],n=Math.max(1,Math.ceil(hypot(X-x,Z-z)/3.1));
         for(let k=0;k<n;k++)pillar(x+(X-x)*k/n,z+(Z-z)*k/n,y,h,.048,'#b1bbbc');
         for(const v of [.45,1])pipe([x,y+h*v,z],[X,y+h*v,Z],.047,'#aebbbc',4)
       }
       const [x,z]=path.at(-1);pillar(x,z,y,h,.048,'#b1bbbc')
     })
   };
   const bollard=(x,z,y)=>{
     use(details,()=>{solid(x,z,y,.85,1.1,.12,'#4b5759','#636d6d');for(const q of [-.24,.24]){tube([x+q,y+.12,z],[x+q,y+.62,z],.14,.14,'#566466',7);tube([x+q,y+.62,z],[x+q,y+.69,z],.23,.21,'#727e80',7)}})
   };
   const vent=(x,z,y,w,l)=>{
     use(details,()=>{solid(x,z,y,w,l,.42,'#5e6a70','#88959a',.17);
       for(let j=0;j<5;j++)flat(x,z-l*.34+j*l*.17,w*.82,.10,y+.43,'#303c42',0,fine)
     })
   };
   const hatch=(x,z,y,w=1.3,l=1.8)=>use(details,()=>{solid(x,z,y,w,l,.12,'#515c5d','#8b9492',.12);flat(x,z,w*.82,l*.8,y+.125,'#666f70',0,fine);flat(x,z,.18,l*.45,y+.14,'#b1bab6',0,fine)});
   const stairs=(x,z,y,h,l,rot=0)=>{
     const cs=cos(rot),sn=sin(rot),p=(u,v,w)=>[x+u*cs+w*sn,y+v,z-u*sn+w*cs];
     use(fine,()=>{
       const n=Math.max(4,Math.ceil(h/.38));
       for(let j=0;j<n;j++){
         const a=j/n,b=(j+1)/n,yy=h*b,zz=l*a;
         add([p(-.48,yy,zz),p(.48,yy,zz),p(.48,yy,l*b),p(-.48,yy,l*b)],'#a0acab');
         add([p(-.48,h*a,zz),p(.48,h*a,zz),p(.48,yy,zz),p(-.48,yy,zz)],'#535e62');
       }
       for(const side of [-1,1]){const u=side*.55;pipe(p(u,.8,0),p(u,h+.8,l),.045,'#aebcbd',4);for(let k=0;k<=3;k++)pipe(p(u,h*k/3,l*k/3),p(u,h*k/3+.8,l*k/3),.045,'#aebcbd',4)}
     })
   };
   const boat=(x,z,y)=>{
     use(details,()=>{
       solid(x,z,y,2.15,6,.28,'#414e51','#6a7678',.4);
       solid(x,z,y+.28,1.72,5.3,.68,'#ba8151','#c49362',.65,.84);
       solid(x,z-.32,y+.96,1.4,3.8,.54,'#bd946c','#d9b38a',.62,.73);
       flat(x,z+.94,.9,.60,y+1.48,'#435460',0,fine);
       for(const q of [-1,1]){pipe([x+q*.78,y+.65,z-1.7],[x+q*.78,y+.65,z+1.75],.065,'#babdb3',5);pillar(x+q*1.02,z-2.25,y,1.7,.12,'#7c8a90')}
     })
   };
   const lifeRings=(x,z,y)=>{
     use(fine,()=>{for(let i=0;i<10;i++){const a=i*T/10,b=(i+1)*T/10;add([[x,y+.28*cos(a),z+.28*sin(a)],[x,y+.28*cos(b),z+.28*sin(b)],[x,y+.43*cos(b),z+.43*sin(b)],[x,y+.43*cos(a),z+.43*sin(a)]],i%3?'#b97545':'#ded6c4')}})
   };
   const cableReel=(x,z,y)=>{
     use(details,()=>{solid(x,z,y,1.35,1.7,.25,'#526266','#81908f');tube([x-.4,y+.58,z],[x+.4,y+.58,z],.31,.31,'#4c5652',8);for(const u of [-.48,.48])tube([x+u-.04,y+.58,z],[x+u+.04,y+.58,z],.52,.52,'#84918e',8);
     });
   };
   const mast=(x,z,y,h)=>{
     use(faces,()=>{tube([x,y,z],[x,y+h,z],.52,.19,'#7b8b90',8);solid(x,z,y+h*.63,2.1,1.9,.44,'#707f84','#aeb8ba');tube([x,y+h*.9,z],[x,y+h+2.3,z],.095,.05,'#a3b0b2',6);pipe([x-2.3,y+h*.77,z],[x+2.3,y+h*.77,z],.13,'#8b9b9e',6)});
     use(details,()=>{
       solid(x,z,y+h*.65,2.15,1.8,1.35,'#78888d','#a8b5b7',.35,.83);
       for(const q of [-1,1]){pipe([x+q*1.65,y,z],[x,y+h*.58,z],.11,'#88989b',5);pipe([x+q*2.3,y+h*.77,z],[x+q*2.3,y+h*.77+1.8,z],.045,'#b9c5c4',4)}
       for(const [dx,dz] of [[-1.55,1.2],[1.55,1.2]]){pipe([x,y+h*.40,z],[x+dx,y+h*.40,z+dz],.12,'#7d8b90',6);tube([x+dx,y+h*.40,z+dz],[x+dx,y+h*.40+.55,z+dz],.32,.45,'#abb5b4',8);tube([x+dx,y+h*.40+.55,z+dz],[x+dx,y+h*.40+1.09,z+dz],.45,.10,'#c0c9c7',8)}
     });
     // Port and starboard lenses, backed by a bracket at each yardarm.
     use(fine,()=>{
       for(const side of [-1,1]){
         const u=x+side*2.3,v=y+h*.77;
         solid(u,z,v,.40,.36,.15,'#455961','#889a9c');
         solid(u,z,v+.15,.28,.26,.28,side<0?'#dd523c':'#39bc95',side<0?'#ffad87':'#a5ffdd')
       }
     });
     // Rotating fictional scanning panel purely for scenery, not a simulated radar.
     use(fine,()=>{
       for(const q of [-1,1]){pipe([x,y+h+1.7,z],[x+q*2.2,y+h*.77,z],.028,'#849598',4);pipe([x+q*2.15,y+h*.77,z],[x+q*1.65,y+h*.22,z-.6],.028,'#849598',4)}
     });
     const geom=[];use(geom,()=>{solid(0,0,0,4.7,.42,.67,'#5c7177','#a4b4b3');for(let j=0;j<7;j++)solid(-1.9+j*.63,.24,.12,.43,.055,.40,'#344a50','#6b8181',.12);pillar(0,0,-.32,.32,.25)});
     moving.push({kind:'radar',x,y:y+h+.13,z,geom})
   };
   const turret=(x,z,y,size,aa=false)=>{
     use(faces,()=>{tube([x,y,z],[x,y+.35*size,z],.92*size,.94*size,'#526265',12);tube([x,y+.35*size,z],[x,y+.48*size,z],.92*size,.83*size,'#849195',12)});
     const geom=[];use(geom,()=>{
       solid(0,-.10*size,0,1.65*size,1.85*size,.78*size,'#77858b','#a2aeb1',.48,.74);
       solid(0,.78*size,.24*size,.82*size,.28*size,.43*size,'#4c5d62','#89969d',.40);
       for(const dx of (aa?[-.21,.21]:[0])){
         tube([dx*size,.44*size,.78*size],[dx*size,.44*size,1.50*size],(aa?.106:.22)*size,(aa?.085:.17)*size,'#56676c',10);
         tube([dx*size,.44*size,1.50*size],[dx*size,.44*size,(aa?2.25:2.85)*size],(aa?.085:.17)*size,(aa?.074:.115)*size,'#6d7a7e',10);
         tube([dx*size,.44*size,(aa?2.22:2.82)*size],[dx*size,.44*size,(aa?2.30:2.92)*size],(aa?.116:.18)*size,(aa?.116:.18)*size,'#4c5b61',10);
       }
       solid(0,-.28*size,.78*size,.52*size,.60*size,.12*size,'#5c6a6d','#89989a',.25);
     });
     const trim=[];
     use(trim,()=>{
       const plate=(a,b,c,d,color)=>add([[a,.905,b],[c,.905,b],[c,.905,d],[a,.905,d]].map(p=>p.map(n=>n*size)),color);
       plate(-.17,-.49,.17,-.07,'#36454c');
       for(let j=0;j<4;j++)plate(-.15,-.46+j*.10,.15,-.42+j*.10,'#adbcbf');
       for(const side of [-1,1]){
         const X=side*.61*size;
         pipe([X,.79*size,-.65*size],[X,.79*size,.30*size],.038,'#c1caca',4);
         for(const z of [-.6,.24])pipe([X,.65*size,z*size],[X,.79*size,z*size],.04,'#495a61',4)
       }
       for(const dx of (aa?[-.21,.21]:[0])){
         const r=(aa?.074:.128)*size;
         add(Array.from({length:10},(_,i)=>[dx*size+r*cos(i*T/10),.44*size+r*sin(i*T/10),(aa?2.305:2.925)*size]),'#19242a')
       }
     });
     moving.push({trim,kind:aa?'aa':'main',x,y:y+.48*size,z,geom,park:0})
   };
   // Five continuous hull bands: keel, bilge, oxide paint, boot stripe, freeboard.
   const sections=[[-1,.53],[-.96,.75],[-.87,.91],[-.70,.98],[-.45,1],[-.15,1],[.14,1],[.39,.96],[.59,.85],[.76,.63],[.90,.34],[1,.025]];
   const bands=[[-d.draft,.47,.96],[-d.draft*.68,.70,.99],[-.11,.93,1],[.62,.95,1],[Y*.42,.97,1],[Y,1,1]];
   const ring=side=>bands.map(([y,w,zmul])=>sections.map(([z,b])=>[side*B*b*w,y,z*L*zmul]));
   const colors=['#592e28','#78443a','#29373b','#58666e','#74828b'];
   for(const side of [-1,1]){
     const rows=ring(side);
     for(let j=0;j<rows.length-1;j++)for(let i=0;i<sections.length-1;i++){
       const a=rows[j][i],b=rows[j][i+1],c=rows[j+1][i+1],e=rows[j+1][i];
       const col=tint(colors[j],(side<0?.88:1.02)*(1+(i%4-1.5)*.018));
       add([a,b,c,e],col,hull);
       if(j>=3&&i>0&&i<10){
         const q=(u,v,off=.028)=>[0,1,2].map(k=>(a[k]*(1-u)+b[k]*u)*(1-v)+(e[k]*(1-u)+c[k]*u)*v+(k===0?side*off:0));
         add([q(.025,.02),q(.97,.02),q(.97,.036),q(.025,.036)],'#48565c',hullDetails);
         add([q(.012,.02),q(.022,.02),q(.022,.98),q(.012,.98)],'#66747c',hullDetails);
         if(j===4){
           const paint=['#74818a','#727f87','#77818a','#6d7a82'][i%4];
           add([q(.05,.12),q(.94,.12),q(.94,.18),q(.05,.18)],paint,hullDetails);
           // Short, non-repeating streaks in steel finish.
           for(let k=0;k<3;k++){const u=.18+k*.23,v=.25+((i+k)%4)*.09;add([q(u,v),q(u+.018,v),q(u+.036,v+.19),q(u-.007,v+.19)],k===1?'#69777d':'#79868b',hullDetails)}
         }
         if(j===4&&i%2===0){
           for(let k=0;k<3;k++){const u=.13+k*.24;add([q(u,.65),q(u+.075,.65),q(u+.075,.72),q(u,.72)],'#35434a',hullDetails)}
           // Thin weather stains near scuppers, confined to the hull panels.
           add([q(.53,.39),q(.55,.39),q(.58,.78),q(.51,.78)],'#746d62',hullDetails);
         }
       }
     }
   }
   for(let i=0;i<bands.length-1;i++){const [y,w,z]=bands[i],[Y2,W2,Z2]=bands[i+1];add([[-B*.53*w,y,-L*z],[B*.53*w,y,-L*z],[B*.53*W2,Y2,-L*Z2],[-B*.53*W2,Y2,-L*Z2]],colors[i],hull)}
   const outline=[...sections.map(([z,w])=>[-B*w,z*L]),...sections.slice().reverse().map(([z,w])=>[B*w,z*L])];
   add(outline.map(([x,z])=>[x,Y,z]),'#616c6e',deck);
   if(type===0){
     const flight=[[-B*1.02,-L],[-B*1.20,-L*.62],[-B*1.03,L*.62],[-B*.59,L*.94],[B*.62,L*.94],[B*1.04,L*.65],[B*1.10,-L*.83],[B*.80,-L]];
     add(flight.map(([x,z])=>[x,Y+.3,z]),'#4a5256',deck);
     for(let i=0;i<flight.length;i++){const [x,z]=flight[i],[u,v]=flight[(i+1)%flight.length];add([[x,Y-1.25,z],[u,Y-1.25,v],[u,Y+.30,v],[x,Y+.30,z]],'#7c8a8f')}
     flat(-B*.37,0,.7,L*1.79,Y+.34,'#cbbf90',-.10);
     for(let j=-6;j<=6;j++){flat(-B*.37+sin(-.10)*j*10,j*10,.88,4.4,Y+.36,'#e0dfd3',-.10);for(const x of [-B*.83,B*.89])flat(x,j*10,.24,6.5,Y+.36,'#d5d7cc')}
     for(const [x,z] of [[-B*.72,-L*.67],[B*.72,L*.53]]){
       flat(x,z,8,15,Y+.34,'#525c61');
       for(const u of [-4,4])flat(x+u,z,.23,15,Y+.36,'#b9b499');
       for(const v of [-7.5,7.5])flat(x,z+v,8,.23,Y+.36,'#b9b499')
     }
     for(let j=-6;j<=6;j++)for(const x of [-B*.75,-B*.22,B*.17,B*.56])flat(x,j*9,.27,.27,Y+.39,'#a2aaa7',0,fine);
     for(let j=-7;j<=7;j++){
       flat(0,j*9,B*1.60,.075,Y+.325,'#717676',0,fine);
       for(const x of [-B*.88,B*.83])flat(x,j*9,.35,5.4,Y+.37,'#c7b987',0,fine)
     }
     for(const z of [-L*.80,L*.77])for(const x of [-B*.54,-B*.29,B*.10,B*.33])flat(x,z,1.9,.33,Y+.38,'#d2d1c0');
     for(const z of [-L*.52,L*.60])for(const x of [-B*.92,B*.88])cableReel(x,z,Y+.34);
     const x=B*.62,z=L*.11;
     flat(x-.45,z-.65,11.1,28.5,Y+.315,'#3d4649',0,ground);
     flat(x-.25,z-.3,10.2,27.8,Y+.318,'#343d40',0,ground);
     structural('deckhouse',x,z,Y+.3,9.6,27,5.5,'#77878c','#a6b3b5',.45,.96);
     structural('bridge',x,z+1,Y+5.8,8.9,20.8,3.0,'#89999d','#bac3c2',.45,.88,0,true);
     structural('roof',x,z+2,Y+8.8,6.8,12.3,2.8,'#819195','#b0babb',.42,.88,0,true);
     mast(x,z-2,Y+11.6,8);
     for(const q of [-1,1]){rail([[x+q*4.5,z-11],[x+q*4.5,z+11]],Y+5.85,.84);stairs(x+q*4.8,z-13,Y+.37,5.4,9,0)}
     for(const z of [-L*.72,-L*.39,L*.41,L*.70]){
       const side=z>0?1:-1;
       solid(B*.98,z,Y-1.5,3.4,6.2,1.6,'#77868b','#929d9e',.35);
       rail([[B*1.12,z-2.7],[B*1.12,z+2.7]],Y+.13,.85);
       if(side<0){solid(-B*.89,z,Y-2.2,B*.34,6.9,1.2,'#6a797d','#879696',.35);boat(-B*.93,z,Y-1.0)}else vent(B*.91,z,Y+.35,1.3,2.4)
     }
     turret(B*.84,-L*.49,Y+.36,1.12,true);turret(B*.86,L*.45,Y+.36,1.12,true);
     for(const z of [-L*.85,L*.82])for(const x of [-B*.61,B*.63])bollard(x,z,Y+.35);
     // Carrier side catwalks are outside the runway and do not block aircraft.
     for(const side of [-1,1])rail([[side*B*.96,-L*.87],[side*B*1.09,-L*.59],[side*B*.98,L*.48],[side*B*.64,L*.83]],Y-.78,.85)
   }else{
     // Each class has a distinct silhouette rather than a recoloured copy.
     const sw=B*(type===2?1.54:type===3?1.26:type===4?1.48:1.44);
     const bridgeZ=L*(type===4?.37:type===3?.21:.13),bridgeH=type===2?5.6:type===3?3.7:4.7;
     flat(-.32,-L*.08-.6,sw*1.09,L*.65,Y+.015,'#485354',0,ground);
     flat(-.14,-L*.08-.2,sw*1.025,L*.64,Y+.019,'#3f4a4d',0,ground);
     const back=L*(type===2?-.44:type===3?-.36:-.395);
     const front=Math.max(L*.24,bridgeZ+L*.18);
     const baseLen=front-back,baseZ=(front+back)/2;
     structural('deckhouse',0,baseZ,Y,sw*1.055,baseLen,3.15,'#73848a','#a0adae',.25,.97);
     structural('bridge',0,bridgeZ,Y+3.15,sw*.92,L*.29,bridgeH,'#839397','#adb9b8',.40,.85,0,true);
     structural('roof',0,bridgeZ+.55,Y+3.15+bridgeH,sw*.72,L*.15,1.3,'#819296','#b1bcbb',.38,.9,0,true);
     for(const q of [-1,1]){
       rail([[q*sw*.45,bridgeZ-L*.10],[q*sw*.45,bridgeZ+L*.10]],Y+3.22,.82);
       stairs(q*sw*.53,bridgeZ-L*.24,Y+.1,3.0,L*.13);
       use(fine,()=>{for(let j=0;j<4;j++){const x=q*sw*.47,z=-L*.28+j*L*.09;add([[x,Y+.57,z-.4],[x,Y+.57,z+.4],[x,Y+2.18,z+.4],[x,Y+2.18,z-.4]],'#526469');pipe([x+q*.04,Y+1.2,z+.30],[x+q*.04,Y+1.2,z+.5],.045,'#bcc4c1',4)}});
       lifeRings(q*(sw*.49+.05),bridgeZ-L*.13,Y+1.7);
       solid(q*B*.70,-L*.29,Y,1.85,5.8,.62,'#657679','#869497',.28);boat(q*B*.70,-L*.29,Y+.62);
       rail([[q*B*.44,-L*.88],[q*B*.89,-L*.66],[q*B*.92,L*.35],[q*B*.63,L*.70],[q*B*.21,L*.92]],Y+.05,.92)
     }
     const mx=0,mz=bridgeZ+.55; mast(mx,mz,Y+3.15+bridgeH+1.30,type===2?9.4:type===3?6.8:8.1);
     const funnels=type===2?[-L*.15,-L*.35]:type===4?[-L*.16]:[-L*.22];
     for(const side of [-1,1]){
       use(details,()=>{
         const x=side*sw*.48,z=-L*.07;
         solid(x,z,Y,sw*.20,L*.20,3.16,'#65777b','#829196',.25);solid(x,z,Y+3.16,sw*.18,L*.20,.82,'#68797d','#93a2a2',.25);
         for(let j=0;j<5;j++)flat(x,z-L*.078+j*L*.038,sw*.14,.13,Y+4.0,'#34464c',0,fine);
       })
     }
     for(const z of funnels){
       solid(0,z,Y+3.15,sw*.58,L*.12,3.3,'#68777b','#3d494b',.48,.83);
       solid(0,z,Y+6.45,sw*.54,L*.11,.53,'#3c4749','#252e31',.45,.92);
       for(const side of [-1,1])vent(side*B*.68,z,Y+.08,1.15,2.5)
     }
     if(type===4){
       for(const x of [-B*.38,B*.38])for(const z of [-L*.69,-L*.49]){
         solid(x,z,Y+.06,B*.65,L*.18,1.6,'#827768','#ae9f87',.11);
         for(let i=0;i<6;i++)flat(x,z-L*.07+i*L*.028,B*.57,.08,Y+1.68,'#696e68',0,fine)
       }
       for(const q of [-1,1]){
         const x=q*B*.58,z=-L*.22;
         tube([x,Y,z],[x,Y+7.2,z],.40,.28,'#8b9697',8);pipe([x,Y+7.2,z],[x-q*B*.9,Y+7.0,z-L*.24],.23,'#929d9b',6);
         use(fine,()=>{pipe([x-q*B*.9,Y+7.0,z-L*.24],[x-q*B*.9,Y+2.8,z-L*.24],.06,'#445256',4)})
       }
       turret(0,L*.78,Y,1.15,true);
     }else{
       turret(0,L*.65,Y, type===2?2.1:1.85);
       if(type===2)turret(0,L*.42,Y+.12,1.66);
       if(type===1)turret(0,-L*.76,Y,1.38,true);
       if(type===3)turret(0,-L*.44,Y,1.2,true);
       for(const x of [-B*.65,B*.65]){const z=bridgeZ-L*.13;solid(x,z,Y,2.05,2.5,3.20,'#697a80','#8e9b9d',.28);turret(x,z,Y+3.20,.88,true)}
       if(type!==2){
         flat(0,-L*.72,B*1.45,L*.27,Y+.045,'#48565a');
         for(const [w,l] of [[B*1.25,.16],[.16,L*.22]])flat(0,-L*.72,w,l,Y+.052,'#c8c9b5');
         for(const side of [-1,1])flat(side*B*.66,-L*.72,.14,L*.24,Y+.056,'#b9b9a0');
       }else{
         for(let i=0;i<4;i++)for(const q of [-1,1])hatch(q*1.35,L*.12+i*1.9,Y+.07,1.0,1.55);
       }
     }
     for(let j=-4;j<=4;j++){const z=j*L*.16;flat(0,z,B*(Math.abs(j)>3?1.15:1.58),.06,Y+.032,'#818988',0,fine);
       for(const side of [-1,1]){flat(side*B*.31,z+1.4,.13,Math.min(4.4,L*.07),Y+.036,'#727b79',0,fine);flat(side*B*.75,z+.8,.25,1.1,Y+.037,'#7e8580',0,fine)}
     }
     for(const x of [-B*.52,B*.52])for(const z of [-L*.89,L*.84])bollard(x,z,Y+.06);
     for(const x of [-B*.70,B*.70])for(const z of [-L*.57,L*.57])cableReel(x,z,Y+.04);
     for(const x of [-B*.57,B*.57])for(const z of [-L*.44,L*.43])hatch(x,z,Y+.04,.87,1.45);
     use(fine,()=>{for(const q of [-1,1]){flat(q*B*.25,L*.88,.14,L*.16,Y+.065,'#7f8b87',q*.16);for(let j=0;j<6;j++){const z=L*.80+j*.58;solid(q*B*.24,z,Y+.08,.27,.38,.12,'#62696b','#959f9c',.40)}}});
   }
   return {hull,hullDetails,deck,ground,faces,details,fine,moving,structure,lite:faces.filter(f=>f.area>1.75)};
 }
 // Model-only audit: every bridge and roof vertex must sit inside the
 // supporting deckhouse footprint, with no vertical gap.
 function structureIssues(type){
   const mesh=meshes[type],issues=[];
   const within=(p,poly)=>{
     let pos=false,neg=false;
     for(let i=0;i<poly.length;i++){
       const a=poly[i],b=poly[(i+1)%poly.length],cross=(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
       if(cross>1e-4)pos=true;if(cross< -1e-4)neg=true;
     }return !(pos&&neg)
   };
   for(let i=1;i<mesh.structure.length;i++){
     const lower=mesh.structure[i-1],upper=mesh.structure[i];
     if(upper.lo.some(p=>Math.abs(p[1]-lower.hi[0][1])>1e-4||!within(p,lower.hi)))issues.push(upper.name+' unsupported by '+lower.name)
   }
   return issues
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
   const cinema=!!globalThis.CinematicOcean?.aaa;
   const night=map===1,ships=f.ships.map(s=>({s,a:pos(s,t)})).map(o=>({...o,q:project(o.a.x,types[o.s.type].deck/2,o.a.z)})).sort((a,b)=>b.q.d-a.q.d);
   const nearIds=new Set(ships.filter(({s,q})=>{const span=cam.f*types[s.type].length/Math.max(q.d,15);return q.d>-100&&q.d<850&&q.x>-span&&q.x<W+span&&q.y>-span&&q.y<H+span}).sort((a,b)=>Number(b.s.owner===0)-Number(a.s.owner===0)||cam.f*types[b.s.type].length/Math.max(b.q.d,15)-cam.f*types[a.s.type].length/Math.max(a.q.d,15)).slice(0,2).map(o=>o.s.id));
   const visibilityCache=new Map();let partial=false;
   function visible(x,y,z){
     if(!chart||!globalThis.SeaRoles)return true;
     const key=[Math.round(x/4),Math.round(y/3),Math.round(z/4)].join(',');
     if(!visibilityCache.has(key))visibilityCache.set(key,SeaRoles.terrainVisible(chart,cam,x,y,z));
     return visibilityCache.get(key)
   }
   function poly(world,c,alpha=1,shade=false,waterClip=false,r=0){
     if(chart&&globalThis.SeaRoles&&world.length){
       if(partial){const center=world.reduce((a,p)=>a.map((v,i)=>v+p[i]/world.length),[0,0,0]);if(!visible(...center))return;}
       // Wake and bow foam never paint over dry ground.
       if(world.every(p=>p[1]>=0&&p[1]<.2)&&world.some(p=>SeaRoles.terrainAt(chart,p[0],p[2])>.15))return;
     }
     if(waterClip){
       const clipped=[];
       for(let i=0;i<world.length;i++){const a=world[i],b=world[(i+1)%world.length],inside=a[1]>=.035,next=b[1]>=.035;if(inside)clipped.push(a);if(inside!==next){const u=(.035-a[1])/(b[1]-a[1]);clipped.push(a.map((x,j)=>x+(b[j]-x)*u))}}
       world=clipped;if(world.length<3&&!r)return;
     }
     if(r){
       if(world.length<2)return;let [a,b]=world,p=project(...a),q=project(...b);if(p.d<5&&q.d<5)return;
       if(p.d<5){const u=(5.01-p.d)/(q.d-p.d);p=project(...a.map((x,j)=>x+(b[j]-x)*u))}
       if(q.d<5){const u=(5.01-q.d)/(p.d-q.d);q=project(...b.map((x,j)=>x+(a[j]-x)*u))}
       if(Math.max(p.x,q.x)<0||Math.min(p.x,q.x)>W||Math.max(p.y,q.y)<0||Math.min(p.y,q.y)>H)return;
       g.globalAlpha=alpha;g.strokeStyle=c;g.lineWidth=clamp(cam.f*r*2/Math.max(5,(p.d+q.d)/2),.58,2.3);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();return
     }
     // Clip polygon in camera depth before perspective division.
     const ring=new Array(world.length);
     let cut=false;
     for(let i=0;i<world.length;i++){
       const p=world[i],q=ring[i]=project(p[0],p[1],p[2]);
       if(q.d<=5)cut=true
     }
     let clipped=ring;
     if(cut){
       clipped=[];
       for(let i=0;i<ring.length;i++){
         const j=(i+1)%ring.length,a=ring[i],b=ring[j],inside=a.d>5;
         if(inside)clipped.push(a);
         if(inside!==(b.d>5)){
           const u=(5.01-a.d)/(b.d-a.d);
           clipped.push(project(...world[i].map((x,k)=>x+(world[j][k]-x)*u)))
         }
       }
     }
     if(clipped.length<3)return;
     let left=Infinity,right=-Infinity,lo=Infinity,hi=-Infinity;
     for(let i=0;i<clipped.length;i++){
       const p=clipped[i];
       if(p.x<left)left=p.x;if(p.x>right)right=p.x;
       if(p.y<lo)lo=p.y;if(p.y>hi)hi=p.y
     }
     if(right<0||left>W||hi<0||lo>H)return;
     g.globalAlpha=alpha;g.fillStyle=c;
     if(shade&&hi-lo>(cinema?10:28)&&/^#[0-9a-f]{6}$/i.test(c)){
       {
         const a=world[0],b=world[1],e=world[2],u=b.map((x,i)=>x-a[i]),v=e.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=hypot(...n)||1;
         const side=n.reduce((sum,x,i)=>sum+x*([cam.x,cam.y,cam.z][i]-a[i]),0)<0?-1:1,illum=night?.86:.88+.22*Math.max(0,side*(n[0]*-.45+n[1]*.79+n[2]*.42)/len);
         const tint=k=>'#'+[1,3,5].map(i=>Math.round(clamp(parseInt(c.slice(i,i+2),16)*k*illum,0,255)).toString(16).padStart(2,'0')).join('');
         const grad=g.createLinearGradient(0,lo,0,hi);grad.addColorStop(0,tint(night?.78:1.10));if(cinema){
           grad.addColorStop(.12,tint(night?.96:1.17));
           grad.addColorStop(.49,tint(night?.76:.96));
           grad.addColorStop(.88,tint(night?.52:.69));
         }else grad.addColorStop(.7,tint(night?.69:.91));grad.addColorStop(1,tint(night?.55:.81));g.fillStyle=grad;
       }
     }
     g.beginPath();g.moveTo(clipped[0].x,clipped[0].y);for(let i=1;i<clipped.length;i++)g.lineTo(clipped[i].x,clipped[i].y);g.closePath();g.fill();
   }
   function light(x,y,z,r,c,alpha=1){
     if(!visible(x,y,z))return;
     const p=project(x,y,z);if(p.d<5||p.x< -60||p.x>W+60||p.y< -60||p.y>H+60)return;
     r=clamp(cam.f*r/p.d,1,90);g.globalAlpha=alpha;const gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
     gr.addColorStop(0,c);gr.addColorStop(1,'rgba(90,90,90,0)');g.fillStyle=gr;g.fillRect(p.x-r,p.y-r,r*2,r*2)
   }
   g.save();
   for(const {s,a,q} of ships){
     const d=types[s.type],sink=s.hp<=0?clamp((t-s.deadAt)/8,0,1):0;
     if(sink>=1||q.d< -100||q.d>1700)continue;
     const span=cam.f*d.length/Math.max(q.d,15);
     if(q.x< -span||q.x>W+span||q.y< -span||q.y>H+span)continue;
     const sy=sin(s.yaw),cy=cos(s.yaw);
     const samples=[];
     for(const z of [-d.length*.5,0,d.length*.5])for(const y of [0,d.deck,d.deck+24])samples.push(visible(a.x+sy*z,y,a.z+cy*z));
     for(const x of [-d.width*.5,d.width*.5])for(const z of [-d.length*.35,d.length*.35])for(const y of [0,d.deck])samples.push(visible(a.x+sy*z+cy*x,y,a.z+cy*z-sy*x));
     if(!samples.some(Boolean))continue;
     partial=!samples.every(Boolean);
     const motion=globalThis.Marine?.trim(s,a,t);
     const tilt=sink*.24+(motion?.roll??sin(t*.9+s.id)*.013),heave=motion?.h||0,pitch=motion?.pitch||0;
     const world=([x,y,z])=>[a.x+cy*x+sy*z,y-d.deck*1.9*sink+tilt*x+heave+pitch*z,a.z-sy*x+cy*z];
     if(!sink){
       // Irregular broken foam trails over the water, widening and fading aft.
       const tail=-d.length*.49,wake=clamp(Math.abs(s.speed??8)/16,0,1),flow=s.speed<0?-1:1,water=([x,y,z])=>[a.x+cy*x+sy*z*flow,y,a.z-sy*x+cy*z*flow];
       const noise=(i,j)=>sin(i*72.813+j*16.793+s.id*52.5)*.5+.5;
       const localFoam=globalThis.CinematicOcean?.enabled&&hypot(a.x-cam.x,a.z-cam.z,cam.y)<=560;
       if(localFoam){
         for(let j=0;j<12;j++){
           const z=d.length*(.46-j*.08),r=d.width*(.5-.34*Math.pow(Math.abs(z/d.length)*2,4)),w=1+.52*sin(j*4+t*1.4);
           for(const side of [-1,1]){
             const x=r*side;
             poly([[x,.06,z],[x+w*side,.06,z-.7],[x+1.6*w*side,.06,z-.082*d.length],[x,.06,z-.082*d.length]].map(water),'#092533',.31);
             if(wake>.06)poly([[x,.09,z],[x+side*w*.52,.09,z-.55],[x+side*w*.84,.09,z-.05*d.length]].map(water),'#cffefa',.4*wake)
           }
         }
       }
       if(!localFoam)for(let j=0;j<20;j+=span>125?1:2){
         const z=tail-j*4.4,r=d.width*.24+j*.70,fade=(1-j/20)**1.6,drift=sin(t*.65+j*.33);
         poly([[-r,.055,z],[r,.055,z],[r+1.1,.055,z-5.1],[-r-1.1,.055,z-5.1]].map(water),'#568b95',.12*fade*wake);
         for(const side of [-1,1]){
           const k=noise(j,side),x=side*(r+drift*.5),w=.7+2.4*k;
           poly([[x,.08,z],[x+side*w,.08,z-1.7],[x+side*(w*.7+1),.08,z-4.8],[x-side*.55,.08,z-3.3]].map(water),'#d9f0ee',(.06+.20*fade)*wake);
           if(span>110)for(let m=0;m<3;m++){
             const u=noise(j,m+side*4),v=noise(m,j),xx=side*(r*.18+u*r*.84),zz=z-v*4;
             poly([[xx-.4,.095,zz],[xx+(.8+u*1.1),.095,zz-.4],[xx+.4,.095,zz-1.1],[xx-.5,.095,zz-.7]].map(water),'#e4f4ee',.23*fade*wake)
           }
         }
       }
       for(const side of [-1,1])for(let j=0;j<9;j++){
         const z=d.length*(.48-j*.052),r=d.width*(.04+j*.054),k=noise(j,side),w=d.width*(.08+k*.04);
         poly([[side*r,.1,z],[side*(r+w),.1,z-d.length*.06],[side*(r+w*.74),.1,z-d.length*.10],[side*(r+w*.17),.1,z-d.length*.07]].map(water),'#e5f8f3',(.33-j*.026)*wake);
       }
     }
     const mesh=meshes[s.type],near=(span>260||s.owner===0&&span>170)&&nearIds.has(s.id),medium=span>125;
     // Sort actual face centres before projection; high detail only near the camera.
     const sorted=all=>all.map(f=>{const pts=f.pts.map(world),c=f.center?world(f.center):pts.reduce((a,p)=>a.map((u,i)=>u+p[i]/pts.length),[0,0,0]);return {pts,c:f.c,r:f.r,dist:project(...c).d}}).sort((a,b)=>b.dist-a.dist);
     for(const f of sorted(medium?mesh.hull.concat(mesh.hullDetails):mesh.hull))poly(f.pts,f.c,1-sink*.35,span>75,true);
     if(cam.y>d.deck*(1-sink)){
       for(const f of mesh.deck)poly(f.pts.map(world),f.c,1-sink*.35,true);
       if(cinema&&near&&!sink){
         // Project deck plates in ship coordinates so seams follow pitch and heave.
         const carrier=s.type===0,y=d.deck+(carrier?.318:.014),b=d.width*.35,l=d.length*.34;
         const strip=(x,z,w,h,col,opacity)=>poly([[x,y,z],[x+w,y,z],[x+w,y,z+h],[x,y,z+h]].map(world),col,opacity);
         for(let i=0;i<12;i++){
           const z=l*(i/6-1);
           strip(-b,z,b*2,l/6,i%3?'#19222b':'#b8ccce',.065);
           strip(-b,z,b*2,.055,'#0a1821',.52);
           strip(-b,z+.055,b*2,.042,'#d8e4df',.30);
         }
         for(let i=-2;i<=2;i++)strip(i*b/3,-l,.055,2*l,'#18232d',.48);
         if(carrier){
           for(const side of [-1,1]){
             for(let i=0;i<17;i++){
               const z=i*5.5-46,x=-6.65-.10*z+side*2.35;
               strip(x,z,.17,3.5+sin(i*3), '#151e23',.22+.12*cos(i*5));
               strip(x+.23,z,.09,2.5,'#192228',.25)
             }
           }
         }
       }
       if(medium)for(const f of mesh.ground)if(near||f.area>1.1)poly(f.pts.map(world),f.c,1-sink*.35,false);
     }
     const deckActors=s.type===0&&!sink&&span>115?deckCrew(t,planes,s):[];
     const moving=[];
     for(const m of mesh.moving){
       if(span<27)continue;
       // The radar rotates visually; gun models follow the last visible
       // fictional projectile for this vessel, without changing game logic.
       const r=m.kind==='radar'?null:f.rounds.slice().reverse().find(r=>r.source===s.id&&(m.kind==='aa')===(r.kind===1));
       const yaw=m.kind==='radar'?t*.72+s.id:r?atan2(r.to[0]-r.from[0],r.to[2]-r.from[2])-s.yaw:m.park||0,c=cos(yaw),k=sin(yaw);
       for(const e of near&&m.trim?m.geom.concat(m.trim):m.geom){
         if(!medium&&e.area<.15)continue;
         const at=([x,y,z])=>[m.x+c*x+k*z,m.y+y,m.z-k*x+c*z];
         moving.push({pts:e.pts.map(at),center:at(e.center),c:e.c,r:e.r})
       }
     }
     const all=(medium?mesh.faces:mesh.lite).concat(medium?mesh.details:[],near?mesh.fine:[],moving,deckActors);
     for(const f of sorted(all))poly(f.pts,f.c,1-sink*.35,span>110,sink>0,f.r);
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
     if(cinema&&near&&!sink&&cam.y>d.deck){
       for(const side of [-1,1])for(let i=-4;i<=4;i++){
         const xyz=world([side*d.width*.35,d.deck+.54,i*d.length*.08]);
         light(...xyz,night?1.38:.73,side<0?'#ffd787':'#94ffff',night?.95:.62)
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
   partial=false;g.save();g.globalCompositeOperation='lighter';g.lineCap='round';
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
 return {types,structureIssues,create,configure,pos,warmup,preparationOrder,startLaunch,launchPose,launchStage,target,step,playerFire,playerTarget,gunOrigin,sightPoint,screenAim,scanAim,sightLimit,sightRange,sightCamera,contactAim,focusAim,contactCue,intercept,strike,surface,aim,order,pack,valid,unpack,tracer,render};
})();

