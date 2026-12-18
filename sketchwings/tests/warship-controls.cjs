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
tick(5,{throttle:-1});assert(v.speed< -7.7&&v.z<fore,'ship did not reverse at reduced cruise');
tick(2,{throttle:-1});assert(v.speed< -8&&v.z<fore,'ship failed to reverse');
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
// Repeat swipes around the entire horizon, including astern, and raise the AA
// camera almost vertically. Both camera modes must retain the sight onscreen.
let pan=0,tilt=0;
for(let i=0;i<24;i++)[pan,tilt]=NavalFleet.scanAim(pan,tilt,Math.PI/12,0,false);
assert(Math.abs(pan)<1e-8,'full rotation must wrap without a stop');
const viewport={cx:640,cy:352.8,f:800};
for(const close of [false,true])for(const aa of [false,true]){
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  for(const pitch of aa?[0,.8,1.54]:[-.3,0,.7]){
   const aim=[yaw,pitch],c={...viewport,...NavalFleet.sightCamera(v,w.time,aa,aim,close)},pt=NavalFleet.sightPoint(v,w.time,aa,aim);
   const cue=NavalFleet.contactCue(c,basis(c.yaw,c.pitch),pt,1280,720);
   assert(cue.visible&&Math.abs(cue.x-c.cx)<.001&&Math.abs(cue.y-c.cy)<.001,'reticle leaves screen during camera scan');
   assert(c.y>0,'external camera went underwater');
  }
 }
}
const origin=NavalFleet.gunOrigin(v,w.time,1);
const targets=[{x:origin[0],y:origin[1]+500,z:origin[2]+5},{x:origin[0]-800,y:16,z:origin[2]},{x:origin[0],y:16,z:origin[2]-900}];
for(const close of [false,true])for(const [i,q] of targets.entries()){
 const aa=i===0,c0={...viewport,...NavalFleet.sightCamera(v,w.time,aa,[0,0],close)};
 assert(!NavalFleet.contactCue(c0,basis(c0.yaw,c0.pitch),q,1280,720).visible,'target should start outside screen');
 const aim=NavalFleet.contactAim(v,w.time,aa,q),c={...viewport,...NavalFleet.sightCamera(v,w.time,aa,aim,close)};
 assert(NavalFleet.contactCue(c,basis(c.yaw,c.pitch),q,1280,720).visible,'locating offscreen contact did not bring it into view');
}
[pan,tilt]=NavalFleet.scanAim(0,0,0,3,true);
assert(tilt>Math.PI*.49&&tilt<Math.PI/2,'AA cannot look overhead');
v.aa=0;assert(NavalFleet.playerFire(w,v,true,[pan,tilt]));const high=w.fleet.rounds.at(-1);
assert(high.to[1]-high.from[1]>349,'AA aim got clamped to old elevation');assert(NavalFleet.valid(NavalFleet.pack(w.fleet)));
console.log('View search: complete 360° sweep, rear/side vessel and near-vertical aircraft acquisition, both camera modes, sight stays visible and near-vertical aim passed.');
// Default exterior camera should keep the bow and stern within the viewport.
for(const type of [0,1,2,3,4])for(const [W,H] of [[1280,720],[1920,911],[390,844]]){
 const ship={type,x:0,z:0,yaw:0,mobile:true},d=NavalFleet.types[type];
 const c={cx:W/2,cy:H*.49,f:Math.max(Math.min(.90*H,1.32*W),W*.56),...NavalFleet.sightCamera(ship,0,false,[0,0],false)},m=basis(c.yaw,c.pitch);
 for(const x of [-d.width/2,d.width/2])for(const z of [-d.length/2,d.length/2]){
   const q=[x-c.x,-c.y,z-c.z],dot=i=>q.reduce((sum,a,j)=>sum+a*m[i+j],0);
   const sx=c.cx+dot(0)*c.f/dot(6),sy=c.cy-dot(3)*c.f/dot(6);
   assert(sx>0&&sx<W&&sy>0&&sy<H,`Hull clipped: type ${type}, ${W}x${H}`);
 }
}
console.log('Default chase framing fits all five hull classes in desktop and portrait viewports.');
