'use strict';
// Exercise complete game ticks on the actual coast chart, not direct damage calls.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const chart=drawCoast.chart();
for(const role of ['ship','sub']){
 const w=new Dogfight({teamSize:1,duration:120,goal:100});NavalFleet.configure(w,0,true);w.seaChart=chart;SeaRoles.configure(w,true);SeaRoles.assign(w,0,role);
 const own=SeaRoles.vessel(w),initial=SeaRoles.ppos(own,0);
 let rounds=0,torpedoes=0,impacts=0,closest=Infinity,damage=0,enemyHp=w.fleet.ships.filter(v=>v.team===1).reduce((a,v)=>a+v.hp,0)+w.fleet.subs.filter(v=>v.team===1).reduce((a,v)=>a+v.hp,0),beforeHp=enemyHp;
 for(let i=0;i<60*120&&w.winner===null;i++){
   const target=SeaRoles.enemy(w,own,'surface'),h=target?SeaRoles.heading(w,own,target.v):own.yaw;
   const turn=Math.atan2(Math.sin(h-own.yaw),Math.cos(h-own.yaw));
   const cmd={turn:clamp(turn*2,-1,1),throttle:1,climb:role==='sub'?clamp((-5-own.y)*.25,-1,1):0,fire:role==='ship'||Math.abs(turn)<.12&&target?.d<760};
   if(target)closest=Math.min(closest,target.d);
   w.step(1/60,cmd);
   rounds+=w.fleet.rounds.filter(r=>r.source===own.id&&Math.abs(r.start-w.time)<.001).length;
   torpedoes+=w.fleet.torpedoes.filter(t=>t.owner===0&&t.age<.02).length;
   impacts+=w.fleet.splashes.filter(s=>Math.abs(s.t-w.time)<.001).length;
   const hp=[...w.fleet.ships,...w.fleet.subs].filter(v=>v.team===1).reduce((a,v)=>a+v.hp,0);damage+=Math.max(0,beforeHp-hp);beforeHp=hp;
   if(i%120===0){assert(SeaRoles.water(w,own.x,own.z),'own vessel ran aground');const guest=new Dogfight({teamSize:1});assert(OnlineState.receive(guest,JSON.parse(JSON.stringify(OnlineState.pack(w))),5),'mid-battle packet invalid')}
 }
 console.log(role,{seconds:w.time,rounds,torpedoes,impacts,closest:Math.round(closest),damage,ownHP:own.hp,distance:Math.round(Math.hypot(own.x-initial.x,own.z-initial.z))});
 assert(closest<900,'could not reach enemies');assert(role==='ship'?rounds>0:torpedoes>0,'player weapon never fired');assert(damage>0,'no enemy damage');
}
