'use strict';
// Full matches on the production physics, coast chart and wire codec.
// The commands intentionally exercise every class and both network teams.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');require('../dynamics.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
vm.runInThisContext(fs.readFileSync(require.resolve("../aircraft.js"),"utf8"));
const chart=drawCoast.chart(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ang=x=>Math.atan2(Math.sin(x),Math.cos(x));
let seed=20261217;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
let matches=0,packets=0;
function command(w,id,i){
 const v=SeaRoles.vessel(w,id),p=w.planes[id];
 if(!v){const q=w.planes.filter(x=>x.active&&!x.dead&&x.team!==p.team).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
   if(!q)return {throttle:.8,climb:.1};
   const yaw=Math.atan2(q.x-p.x,q.z-p.z),pitch=Math.atan2(q.y-p.y,Math.hypot(q.x-p.x,q.z-p.z));
   return {turn:clamp(ang(yaw-p.yaw)*2,-1,1),climb:clamp((pitch-p.pitch)*2,-1,1),throttle:.85,fire:true,missile:i%360<180,lock:q};
 }
 const q=SeaRoles.enemy(w,v,'surface'),heading=q?SeaRoles.heading(w,v,q.v):v.yaw,turn=clamp(ang(heading-v.yaw)*2,-1,1);
 if(v.sub)return {turn,throttle:1,climb:clamp((-5-v.y)*.25,-1,1),scope:i%600<300,fire:!!q&&q.d<760&&Math.abs(ang(heading-v.yaw))<.12};
 const aa=i%600>300,air=aa&&SeaRoles.enemy(w,v,'air'),target=air?air.v:q?.v;
 const pos=target&&(air?target:target.sub?{...target,y:Math.max(0,target.y+6)}:NavalFleet.target(target,w.time));
 return {turn,throttle:i%1800>1680?-1:1,fire:!!pos,missile:!!air,aim:pos?NavalFleet.contactAim(v,w.time,!!air,pos):[v.yaw,0]};
}
function run(n,map,fleet,subs,role,guestRole){
 const w=new Dogfight({teamSize:n,duration:90,goal:99});NavalFleet.configure(w,map,fleet);
 if(w.fleet){w.seaChart=chart;SeaRoles.configure(w,subs);}
 Dynamics.configure(w,false,1,seed);
 if(role!=='pilot')assert(SeaRoles.assign(w,0,role));
 w.setHuman(5,'QA guest');if(guestRole!=='pilot')assert(SeaRoles.assign(w,5,guestRole));
 const guest=new Dogfight({teamSize:n,duration:w.duration,goal:w.goal});
 if(!w.fleet)assert.equal(NavalFleet.warmup(w),0);
 if(map!==2)w.surface=(x,y,z,r)=>NavalFleet.surface(w,x,y,z,r)||drawCoast.impact(x,y,z,r);
 const v=SeaRoles.vessel(w),start=v?{x:v.x,z:v.z}:null;
 let fire=false,torps=false,airborne=false;
 for(let i=0;i<5401&&w.winner===null;i++){
   const cmds=[];cmds[0]=command(w,0,i);cmds[5]=command(w,5,i);
   w.step(1/60,cmds);
   if(!w.planes[0].dead&&w.planes[0].deckLaunch==null&&w.planes[0].y>60)airborne=true;
   if(v){
     fire ||= !!w.fleet.rounds.find(r=>r.source===v.id);
     torps ||= !!w.fleet.torpedoes.find(r=>r.owner===0);
   }else fire ||= w.bullets.some(b=>b.owner===0);
   if(i%120===0||w.winner!==null){
     const context=JSON.stringify({n,map,fleet,subs,role,guestRole,t:w.time});
     assert(OnlineState.receive(guest,JSON.parse(JSON.stringify(OnlineState.pack(w))),5),'guest rejected '+context);
     assert.equal(SeaRoles.role(guest,0),guestRole,context);assert.equal(SeaRoles.role(guest,5),role,context);
     for(const p of w.planes.filter(p=>p.active))assert([p.x,p.y,p.z,p.speed,p.hp].every(Number.isFinite),context);
     for(const s of [...(w.fleet?.ships||[]),...(w.fleet?.subs||[])])assert([s.x,s.z,s.yaw,s.hp].every(Number.isFinite),context);
     packets++;
   }
 }
 assert.notEqual(w.winner,null,'match never ended');
 assert(w.time>=89.99||Math.max(...w.score)>=w.goal);
 assert(airborne,'plane never left deck');
 if(v)assert(Math.hypot(v.x-start.x,v.z-start.z)>15,'vessel could not move');
 if(role==='ship'||role==='pilot')assert(fire,'weapon never fired');
 // Submarine firing depends on reaching a viable target; the dedicated
 // 120-second sea-combat regression asserts launch and damage.
 console.log(n+'v'+n,map,fleet,subs,role,guestRole,'result',w.score.join(':'),'fire',role==='sub'?torps:fire);matches++;
}
for(let n=1;n<=5;n++){
 run(n,0,true,true,'pilot','sub');
 run(n,1,true,true,'ship','pilot');
 run(n,0,true,true,'sub','ship');
 run(n,1,true,false,'ship','pilot');
 run(n,0,false,false,'pilot','pilot');
}
run(3,2,true,true,'pilot','pilot');
console.log('Completed',matches,'matches;',packets,'validated host-to-guest state packets.');
