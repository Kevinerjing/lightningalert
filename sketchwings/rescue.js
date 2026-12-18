// Rescue runs only in the authoritative battle simulation. The dead aircraft
// stays in its seat for scoring/replays. Its wreck and pilot move independently.
globalThis.Rescue=(()=>{
 const {sin,cos,abs,min,max,hypot}=Math;
 const surfaces=['','Ground','Water','Building','Bridge'];
 function begin(p){
   p.rescue={age:0,wx:p.x,wy:p.y,wz:p.z,ended:false,
     t:-1,x:p.x,y:p.y,z:p.z,fall:0,holes:0,kick:0,land:0,bonus:false};
 }
 function ready(c){return c && c.t<0 && !c.ended && c.age<2 && c.wy>5}
 function tick(world,p,cmd,dt){
   const c=p.rescue;
   if(!c)return;
   const surface=world.surface;
   if(ready(c)&&(p.human?cmd.eject===p.life:c.age>.42+.08*(p.id%5))){
     Object.assign(c,{x:c.wx,y:c.wy,z:c.wz,t:0,fall:(c.wy+11)/3.46});
     p.respawn=4.65;
   }
   c.age=min(8,c.age+dt);
   if(!c.ended){
     c.wx+=p.vx*.47*dt;c.wz+=p.vz*.47*dt;
     c.wy=max(0,c.wy-(18+66*c.age)*dt);
     if(c.age>=2||c.wy<=2||surface?.(c.wx,c.wy,c.wz,2)){
       c.ended=max(.001,c.age);
     }
   }
   if(c.t<0||c.land)return;
   const before=c.t;c.t+=dt;
   if(c.t<.45){
     c.y+=11*(min(1,c.t/.4)**.55-min(1,before/.4)**.55);
     return;
   }
   const steer=p.human?cmd.turn||0:sin(c.t*2+p.id);
   const forward=p.human?cmd.climb||0:.25;
   const a=sin(p.yaw),b=cos(p.yaw);
   c.kick*=Math.exp(-3*dt);
   for(const q of world.planes){
     if(q.dead||abs(q.y-c.y-6)>34)continue;
     const d=hypot(q.x-c.x,q.z-c.z,q.y-c.y-6);
     if(d<34&&q.speed>78){
       const side=(c.x-q.x)*b-(c.z-q.z)*a;
       c.kick=max(-1,min(1,c.kick+(side<0?-1:1)*(34-d)*dt*.85));
     }
   }
   const side=steer*43+c.kick*27,along=12+forward*32;
   const dx=(a*along+b*side)*dt,dz=(b*along-a*side)*dt;
   const dy=c.fall*(1+c.holes*.19)*dt;
   const n=max(1,Math.ceil(dy/1.5));
   for(let i=0;i<n;i++){
     c.x+=dx/n;c.z+=dz/n;c.y=max(0,c.y-dy/n);
     const r=hypot(c.x,c.z);
     if(world.kanata){c.x=max(-9999,min(9999,c.x));c.z=max(-9999,min(9999,c.z))}
     else if(r>1180){c.x*=1180/r;c.z*=1180/r}
     const ground=surface?.(c.x,c.y,c.z,1)||(c.y<=1?'Ground':null);
     if(ground){
       c.land=surfaces.indexOf(ground);
       // Keep the original three match-second minimum after a defeat.
       // A fast descent should not leave a motionless portrait for the rest
       // of the flight. Only the host (or solo simulation) sets this timer.
       const rate=world.rescuePace??1;
       p.respawn=min(p.respawn,max(3-c.age,.95*rate)+dt);
       c.bonus=!p.rescued;p.rescued=true;
       break;
     }
   }
 }
 // Swept segment vs. the canopy only. Never call damage() on a pilot.
 function intersect(c,b,dx,dy,dz){
   if(!c||c.t<.45||c.land)return Infinity;
   const x=(b.x-c.x)/7,y=(b.y-c.y-10)/3,z=(b.z-c.z)/7;
   const u=dx/7,v=dy/3,w=dz/7,A=u*u+v*v+w*w,B=x*u+y*v+z*w,C=x*x+y*y+z*z-1;
   if(C<=0)return 0;
   const disc=B*B-A*C;
   if(!A||disc<0)return Infinity;
   const t=(-B-Math.sqrt(disc))/A;
   return t>=0&&t<=1?t:Infinity
 }
 function hit(c){
   c.holes=min(3,c.holes+1);c.kick=c.holes%2?1:-1
 }
 function pack(p){
   const c=p.rescue;
   return c?[c.age,c.wx,c.wy,c.wz,+c.ended,c.t,c.x,c.y,c.z,c.fall,c.holes,c.kick,c.land,+c.bonus].map(v=>Math.round(v*1000)/1000):null
 }
 function valid(r,extent=1600){
   return r===null||Array.isArray(r)&&r.length===14&&
     [8,extent,560,extent,2.1,5,extent,580,extent,170,3,1,4,1].every((m,i)=>
       Number.isFinite(r[i])&&r[i]<=m&&r[i]>=([1,3,6,8].includes(i)?-m:[5,11].includes(i)?-1:0))&&
     [10,12,13].every(i=>Number.isInteger(r[i]))
 }
 function unpack(r){
   if(!r)return null;
   const [age,wx,wy,wz,ended,t,x,y,z,fall,holes,kick,land,bonus]=r;
   return {age,wx,wy,wz,ended,t,x,y,z,fall,holes,kick,land,bonus}
 }
 return {begin,ready,tick,intersect,hit,pack,valid,unpack,surfaces}
})();
