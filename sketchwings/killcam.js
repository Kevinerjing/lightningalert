// Local rolling buffer of poses, not video. Replay never advances the live world.
const KillCam=(()=>{
 const panel=$('#killCam'),skipButton=$('#kcSkip'),speed=$('#kcSpeed'),progress=$('#kcProgress');
 let enabled=read('killCam',true),frames=[],clip=null,life=-1,handled=false;
 function reset(){
   panel.hidden=true;frames=[];clip=null;life=-1;handled=false
 }
 function skip(){
   if(!clip)return;
   const cb=clip.onSkip;
   panel.hidden=true;clip=null;frames=[];cb()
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
 function update(world,clear,onSkip){
   const p=world.player;
   if(world.winner!==null){reset();return}
   if(life!==p.life){reset();life=p.life}
   if(!p.dead){
     if(enabled&&(!frames.length||world.time-frames.at(-1).time>=1/25))record(world);
     return
   }
   if(handled)return;
   handled=true;
   if(!enabled){onSkip();return}
   if(!p.down||!frames.length||p.respawn<=0)return;
   record(world);
   const actor=p.down.actor,pilot=world.planes[actor];
   const start=Math.max(frames[0].time,world.time-5);
   clip={start,end:world.time,actor,duration:p.respawn,onSkip};
   clear();
   $('#kcPilot span').innerHTML=pilot.human?PilotLog.badgeLabel(pilot.badgeCode):'';
   $('#kcPilot b').textContent=pilot.name;
   $('#kcDetail').textContent=(pilot.human?PilotLog.rankName(pilot.pilotRank)||'Pilot':'AI pilot')+'  ·  '+p.down.cause;
   panel.hidden=false
 }
 function sample(remaining){
   const {start,end,actor,duration}=clip;
   const u=clamp(1-remaining/duration,0,1),slow=Math.min(.32,(end-start)*.3);
   const offset=u<.64?-(end-start)+(end-start-slow)*u/.64:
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
   planes[0]={...planes[0],dead:offset>=0};
   const dt=time-a.time;
   const bullets=offset>=0?[]:a.bullets.map(p=>({...p,x:p.x+p.vx*dt,y:p.y+p.vy*dt,z:p.z+p.vz*dt}));
   const caption=u<.64?'REPLAY':'SLOW MOTION';
   if(speed.textContent!==caption)speed.textContent=caption;
   progress.style.transform='scaleX('+u+')';
   return {planes,bullets,actor,time,impact:offset}
 }
 function camera({planes,actor},w,h){
   const p=planes[actor],q=planes[0],dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
   // Ease into the pilot's heading for a close pass. Keep the horizon
   // renderer within its valid pitch range even for vertical flyovers.
   const range=Math.hypot(dx,dz),blend=clamp((range-12)/65,0,1);
   const delta=Math.atan2(dx,dz)-p.yaw;
   const yaw=p.yaw+blend*Math.atan2(Math.sin(delta),Math.cos(delta));
   const pitch=clamp(Math.atan2(dy,Math.max(range,18)),-.92,1.04);
   const f=Math.max(Math.min(.9*h,1.2*w),w*.52),d=24*f/Math.min(.42*w,.38*h);
   const v=basis(yaw,pitch,0),lift=d*h/f*.29;
   return {x:p.x-v[6]*d+v[3]*lift,y:p.y-v[7]*d+v[4]*lift,z:p.z-v[8]*d+v[5]*lift,
     yaw,pitch:clamp(pitch-.15*h/f,-1.12,1.12),roll:0,cx:w/2,cy:h/2,f}
 }
 // Rasterize the player's mesh once per frame, then reuse it for the red rim.
 const stamp=document.createElement('canvas'),ctx=stamp.getContext('2d');
 function outline(g,q,size,label,render){
   const side=Math.ceil((size*2+20)/64)*64;
   if(stamp.width!==side)stamp.width=stamp.height=side;
   ctx.clearRect(0,0,side,side);
   render(ctx,side/2);
   g.save();g.shadowColor='#ff273c';g.shadowBlur=6;
   for(const [x,y] of [[-2,0],[2,0],[0,-2],[0,2]]){
     g.shadowOffsetX=x;g.shadowOffsetY=y;g.drawImage(stamp,q.x-side/2,q.y-side/2)
   }
   g.restore();
   label('YOU',q.x,q.y-size*.5-15,'#ff6469',15,'center','block')
 }
 return {reset,update,sample,camera,outline,skip,setEnabled,get active(){return !!clip},get enabled(){return enabled}}
})();
