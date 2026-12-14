// Local rolling buffer of poses, not video. Replay never advances the live world.
const KillCam=(()=>{
 const panel=$('#killCam'),skipButton=$('#kcSkip'),speed=$('#kcSpeed'),progress=$('#kcProgress');
 let enabled=read('killCam',true),frames=[],clip=null,life=-1,handled=false;
 function reset(){
   panel.hidden=true;frames=[];clip=null;life=-1;handled=false;
   panel.classList.remove('winning');
   $('#killCam strong').textContent='KILL CAM'
 }
 function skip(){
   if(!clip)return;
   panel.hidden=true;clip=null;frames=[]
 }
 skipButton.onclick=skip;
 function setEnabled(value){
   enabled=value;save('killCam',value);
   if(!value){skip();frames=[]}
 }
 function record(world){
   const time=world.time;
   if(frames.length&&time<=frames.at(-1).time)frames.pop();
   frames.push({time,planes:world.planes.map(p=>({
     id:p.id,life:p.life,x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,roll:p.roll,
     dead:p.dead,hp:p.hp,maxHp:p.maxHp,boosting:p.boosting,braking:p.braking,throttle:p.throttle,
     recordedDesign:p.id?world.flightModel(p):null
   })),bullets:world.bullets.map(({x,y,z,vx,vy,vz,team,missile})=>({x,y,z,vx,vy,vz,team,missile}))});
   while(frames.length>2&&frames[1].time<time-5)frames.shift()
 }
 // Only the event that reached the score limit can trigger this replay.
 function winningPoint(world,clear){
   const last=world.events.findLast(e=>e.type==='kill');
   if(!enabled||world.winner!==0||world.score[0]<world.goal||last?.actor!==0||!frames.length){
     reset();return
   }
   const target=last.target,rival=world.planes[target];
   record(world);
   const end=world.time,start=Math.max(frames[0].time,end-1.6);
   clip={start,end,actor:0,target,duration:3.6,remaining:3.6,winning:true};
   clear();
   panel.classList.add('winning');
   $('#killCam strong').textContent='WINNING POINT';
   $('#kcPilot span').textContent='';
   $('#kcPilot b').textContent='You downed '+rival.name;
   $('#kcDetail').textContent=world.score.join(' – ')+(rival.down?'  ·  '+rival.down.cause:'');
   panel.hidden=false
 }
 function advanceVictory(dt){
   if(!clip?.winning)return false;
   clip.remaining-=dt;
   if(clip.remaining<=0){reset();return false}
   return true
 }
 function update(world,clear){
   const p=world.player;
   if(world.winner!==null){winningPoint(world,clear);return}
   if(life!==p.life){reset();life=p.life}
   if(!p.dead){
     if(enabled&&(!frames.length||world.time-frames.at(-1).time>=1/25))record(world);
     return
   }
   if(handled)return;
   handled=true;
   if(!enabled)return;
   if(!p.down||!frames.length||p.respawn<=0)return;
   record(world);
   const actor=p.down.actor,pilot=world.planes[actor];
   const start=Math.max(frames[0].time,world.time-5);
   clip={start,end:world.time,actor,target:0,duration:p.respawn};
   clear();
   $('#kcPilot span').innerHTML=pilot.human?PilotLog.badgeLabel(pilot.badgeCode):'';
   $('#kcPilot b').textContent=pilot.name;
   $('#kcDetail').textContent=(pilot.human?PilotLog.rankName(pilot.pilotRank)||'Pilot':'AI pilot')+'  ·  '+p.down.cause;
   panel.hidden=false
 }
 function sample(remaining){
   const {start,end,actor,target,duration,winning}=clip;
   if(winning)remaining=clip.remaining;
   const u=clamp(1-remaining/duration,0,1),slow=Math.min(.32,(end-start)*.3);
   // Half-speed approach, slower final contact, then let the blast unfold.
   const offset=winning?(u<.8?-(end-start)*(1-u/.8)**1.35:(u-.8)*3.1):
     u<.64?-(end-start)+(end-start-slow)*u/.64:
     u<.87?-slow*(.87-u)/.23:(u-.87)*3;
   const time=end+Math.min(0,offset);
   const i=frames.findIndex(f=>f.time>=time);
   const b=frames[i<0?frames.length-1:i],a=i>0?frames[i-1]:b;
   const mix=b.time>a.time?(time-a.time)/(b.time-a.time):0;
   const planes=a.planes.map((p,j)=>{
     const q=b.planes[j];
     if(p.life!==q.life)return mix<1?p:q;
     const out={...p};
     for(const k of ['x','y','z','pitch'])out[k]+=(q[k]-p[k])*mix;
     for(const k of ['yaw','roll'])out[k]+=Math.atan2(Math.sin(q[k]-p[k]),Math.cos(q[k]-p[k]))*mix;
     return out
   });
   planes[target]={...planes[target],dead:offset>=0};
   const dt=time-a.time;
   const bullets=offset>=0?[]:a.bullets.map(p=>({...p,x:p.x+p.vx*dt,y:p.y+p.vy*dt,z:p.z+p.vz*dt}));
   const caption=!winning&&u<.64?'REPLAY':'SLOW MOTION';
   if(speed.textContent!==caption)speed.textContent=caption;
   progress.style.transform='scaleX('+u+')';
   return {planes,bullets,actor,target,time,impact:offset,winning,progress:u}
 }
 function camera({planes,actor,target,winning,progress},w,h){
   const p=planes[actor],q=planes[target],dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
   // Ease into the pilot's heading for a close pass. Keep the horizon
   // renderer within its valid pitch range even for vertical flyovers.
   const range=Math.hypot(dx,dz),blend=clamp((range-12)/65,0,1);
   const delta=Math.atan2(dx,dz)-p.yaw;
   const yaw=p.yaw+blend*Math.atan2(Math.sin(delta),Math.cos(delta));
   const pitch=clamp(Math.atan2(dy,Math.max(range,18)),-.92,1.04);
   const f=Math.max(Math.min(.9*h,1.2*w),w*.52),d=24*f/Math.min(.42*w,.38*h);
   // Tighten the shot as the winning hit lands.
   const zoom=winning?clamp((progress-.35)/.47,0,1):0;
   const v=basis(yaw,pitch,0),lift=d*h/f*.29;
   return {x:p.x-v[6]*d+v[3]*lift,y:p.y-v[7]*d+v[4]*lift,z:p.z-v[8]*d+v[5]*lift,
     yaw,pitch:clamp(pitch-.15*h/f,-1.12,1.12),roll:0,cx:w/2,cy:h/2,f:f*(1+.43*zoom*zoom*(3-2*zoom))}
 }
 // Rasterize the player's mesh once per frame, then reuse it for the red rim.
 const stamp=document.createElement('canvas'),ctx=stamp.getContext('2d');
 function outline(g,q,size,label,render,tag){
   const side=Math.ceil((size*2+20)/64)*64;
   if(stamp.width!==side)stamp.width=stamp.height=side;
   ctx.clearRect(0,0,side,side);
   render(ctx,side/2);
   g.save();g.shadowColor='#ff273c';g.shadowBlur=6;
   for(const [x,y] of [[-2,0],[2,0],[0,-2],[0,2]]){
     g.shadowOffsetX=x;g.shadowOffsetY=y;g.drawImage(stamp,q.x-side/2,q.y-side/2)
   }
   g.restore();
   label(tag,q.x,q.y-size*.5-15,'#ff6469',15,'center','block')
 }
 return {reset,update,advanceVictory,sample,camera,outline,skip,setEnabled,get active(){return !!clip},get enabled(){return enabled}}
})();
