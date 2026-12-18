'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
function world(n=5,subs=true){
 const w=new Dogfight({teamSize:n});NavalFleet.configure(w,0,true);w.seaChart=drawCoast.chart();SeaRoles.configure(w,subs);return w
}
const w=world();assert.equal(w.fleet.subs.length,4);
for(const s of w.fleet.subs)assert(SeaRoles.water(w,s.x,s.z),'sub spawned on land');
assert(SeaRoles.assign(w,0,'ship'));assert.equal(SeaRoles.role(w,0),'ship');
w.setHuman(5,'Red captain');assert(SeaRoles.assign(w,5,'sub'));assert.equal(SeaRoles.role(w,5),'sub');
w.setHuman(6,'Red diver');assert(SeaRoles.assign(w,6,'sub'));assert(!SeaRoles.available(w,7,'sub'));
assert.equal(SeaRoles.role(w,7),'pilot');
const wire=JSON.parse(JSON.stringify(OnlineState.pack(w))),guest=new Dogfight({teamSize:5});
assert(OnlineState.receive(guest,wire,5));assert.equal(SeaRoles.role(guest,0),'sub');
assert.equal(SeaRoles.role(guest,OnlineState.local(0,5)),'ship');
assert.equal(guest.fleet.subs.length,4);
assert(!OnlineState.receive(new Dogfight({teamSize:5}),{...wire,fleet:{...wire.fleet,m:{...wire.fleet.m,u:[[1]]}}},5));
const s=SeaRoles.vessel(w,0),a=SeaRoles.vessel(w,5);
w.time=w.fleet.readyAt+.01;w.seaChart=null;
const start={x:s.x,z:s.z,yaw:s.yaw},depth=a.y;const cmds=Array(10).fill({});cmds[0]={turn:1,throttle:1};cmds[5]={turn:-1,climb:-1,throttle:1};
for(let i=0;i<180;i++)SeaRoles.step(w,1/60,cmds);
assert(Math.hypot(s.x-start.x,s.z-start.z)>15&&s.yaw!==start.yaw);assert(a.y<depth-10);
w.setBot(5);assert.equal(SeaRoles.role(w,5),'pilot');
const off=world(1,false);assert(!SeaRoles.available(off,0,'sub'));assert(SeaRoles.available(off,0,'ship'));
const calm=new Dogfight();NavalFleet.configure(calm,0,false);assert(!SeaRoles.available(calm,0,'ship'));
function duel(dodge,distance=300){
 const w=world(1);w.seaChart=null;w.time=w.fleet.readyAt+1;
 // isolate target and launcher from unrelated AI fire.
 w.fleet.ships.forEach(s=>{s.hp=0;s.deadAt=w.time});
 const sub=w.fleet.subs[0],target=w.fleet.ships[6];w.fleet.subs.forEach(s=>{if(s!==sub)s.hp=0});
 Object.assign(sub,{x:0,z:0,y:-5,yaw:0,next:0,owner:0});
 Object.assign(target,{x:0,z:distance,yaw:Math.PI/2,hp:220,mobile:true,speed:0,owner:dodge?5:-1,home:[0,distance,Math.PI/2]});
 w.setHuman(5,'Target');
 assert(SeaRoles.torpedo(w,sub,target,true));assert.equal(w.fleet.torpedoes.length,1);
 // Frozen target baseline uses a brake-holding human seat, dodger full throttle.
 target.owner=5;
 const start=target.hp;
 for(let i=0;i<360;i++){w.time+=1/60;SeaRoles.step(w,1/60,[{brake:true},{},{},{},{},dodge?{throttle:1,boost:true}:{brake:true}])}
 assert.equal(w.fleet.torpedoes.length,dodge&&distance===300?1:0);
 return start-target.hp
}
// At 75% travel speed the ship needs more warning. Check both distances.
assert(duel(false,200)>0&&duel(true,200)>0,'short-range torpedo missed');
assert(duel(false)>0,'stationary hull not hit');assert.equal(duel(true),0,'maneuver did not avoid torpedo');
// AI vessels can take manual control, then recover after death.
const resp=world(1);SeaRoles.assign(resp,0,'sub');const own=SeaRoles.vessel(resp,0);resp.time=resp.fleet.readyAt+1;
SeaRoles.hit(resp,own,999);assert.equal(own.hp,0);resp.time+=8.1;SeaRoles.step(resp,.016,[{}]);assert.equal(own.hp,180);
console.log('Mixed roles, optional submarines, safe water spawn, authoritative movement, depth, role capacity, guest remap, torpedo swept hit and moving target dodge, role respawn passed.');

// Submarine-specific control regression: independent left/right, stationary
// U-turn and bridge clearance on the actual map, not a flat sandbox.
const nav=world(1),ownSub=SeaRoles.assign(nav,0,'sub')&&SeaRoles.vessel(nav,0);
nav.time=nav.fleet.readyAt+1;
for(const q of [...nav.fleet.ships,...nav.fleet.subs])if(q!==ownSub){q.hp=0;q.deadAt=nav.time}
const tick=(seconds,command)=>{for(let i=0;i<Math.round(seconds*60);i++){nav.time+=1/60;SeaRoles.step(nav,1/60,[command])}};
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
Object.assign(ownSub,{x:0,z:-200,y:-18,yaw:0,speed:0});
tick(1,{turn:-1,brake:true});assert(ownSub.yaw<-.60,'stationary left steering');
const left=ownSub.yaw;tick(1,{turn:1,brake:true});assert(diff(ownSub.yaw,left)>.60,'stationary right steering');
const goal=diff(ownSub.yaw+Math.PI,0);
for(let k=0;k<360;k++){const error=diff(goal,ownSub.yaw);tick(1/60,{turn:Math.max(-1,Math.min(1,error*3.8)),brake:true})}
assert(Math.abs(diff(goal,ownSub.yaw))<.04,'180 degree stopped U-turn failed');
assert(Math.hypot(ownSub.x,ownSub.z+200)<.1,'stationary U-turn drifted');
Object.assign(ownSub,{x:0,z:-200,y:-2,yaw:0,speed:20});
let crossed=false;
for(let i=0;i<540;i++){tick(1/60,{throttle:1,climb:1});if(SeaRoles.bridgeState(nav,ownSub).deck){crossed=true;assert(ownSub.y<=-6,'surfaced into bridge deck')}}
assert(crossed&&ownSub.z>-70,'clear center passage blocked');assert(ownSub.y>-5,'could not surface after leaving bridge');
Object.assign(ownSub,{x:-66,z:-175,y:-2,yaw:0,speed:20});
tick(4,{throttle:1,climb:1});
assert(!SeaRoles.bridgeState(nav,ownSub).pier,'submarine entered bridge pier');assert(ownSub.z<-130,'pier failed to stop submarine');
console.log('Submarine left/right at zero speed, 180-degree turn, safe bridge dive/pass/surface and bridge pier blocking passed.');
