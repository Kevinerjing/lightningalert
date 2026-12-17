'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
const basis=vm.runInThisContext(fs.readFileSync(require.resolve('../aircraft.js'),'utf8')+'\nbasis');
const w=new Dogfight({teamSize:1});NavalFleet.configure(w,0,true);SeaRoles.configure(w,false);SeaRoles.assign(w,0,'ship');w.time=w.fleet.readyAt+1;
const v=SeaRoles.vessel(w,0);
for(const o of w.fleet.ships)if(o!==v){o.hp=0;o.deadAt=w.time}
Object.assign(v,{x:0,z:0,yaw:0,speed:0,mobile:true});
function tick(seconds,cmd){for(let i=0;i<Math.round(seconds*60);i++)SeaRoles.step(w,1/60,[cmd])}
tick(3,{throttle:1});const fore=v.z;assert(fore>25&&v.speed>0);
tick(.3,{throttle:-1});assert(v.speed>0,'reverse should coast down first');
tick(5,{throttle:-1});assert(v.speed< -8&&v.z<fore,'ship failed to reverse');
const wire=OnlineState.pack(w),guest=new Dogfight({teamSize:1});
assert(OnlineState.receive(guest,wire,5));assert.equal(SeaRoles.vessel(guest,5).speed,v.speed);
const bad=structuredClone(wire);bad.fleet.m.s[v.id][2]=-100;assert(!OnlineState.receive(guest,bad,5),'out-of-range reverse speed accepted');
tick(4,{throttle:0});assert(Math.abs(v.speed)<1.1,'neutral did not slow hull');
Object.assign(v,{x:0,z:0,yaw:0,speed:-10});
const block=w.fleet.ships[6];Object.assign(block,{hp:220,x:0,z:-105,yaw:0,mobile:true,speed:0,owner:5,home:[0,-105,0]});w.setHuman(5,'block');
for(let i=0;i<480;i++){SeaRoles.step(w,1/60,[{throttle:-1},{},{},{},{},{brake:true}]);assert(SeaRoles.overlap(SeaRoles.pose(w,v),v,SeaRoles.pose(w,block),block)<1e-4,'astern collision penetration')}
assert(v.z<0&&v.z>-30,'astern blocker not respected');block.hp=0;
Object.assign(v,{x:0,z:0,yaw:0,speed:0});
const cam={x:0,y:40,z:-100,cx:640,cy:360,f:800},view=basis(0,-.18);
for(const aa of [false,true]){
 const l=NavalFleet.screenAim(v,w.time,aa,cam,view,430,340),r=NavalFleet.screenAim(v,w.time,aa,cam,view,850,340);
 assert(l[0]<0&&r[0]>0,'aim horizontal movement');
 const up=NavalFleet.screenAim(v,w.time,aa,cam,view,640,160),down=NavalFleet.screenAim(v,w.time,aa,cam,view,640,440);
 assert(up[1]>down[1],'aim elevation movement');
 v.next=v.aa=0;const aim=aa?up:r,pt=NavalFleet.sightPoint(v,w.time,aa,aim);
 assert(NavalFleet.playerFire(w,v,aa,aim));assert.deepEqual(w.fleet.rounds.at(-1).to,[pt.x,pt.y,pt.z],'visible sight and fired round must agree');
}
assert(NavalFleet.sightPoint(v,w.time,false,[0,-.35]).z<200,'depressed aim must reach near water, not maximum range');
assert(NavalFleet.valid(NavalFleet.pack(w.fleet)));
console.log('Warship: forward/coasting/astern, neutral, stern collision, signed snapshot, horizontal/vertical sight and both weapon trajectories passed.');
