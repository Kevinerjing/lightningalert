'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
const basis=vm.runInThisContext(fs.readFileSync(require.resolve('../aircraft.js'),'utf8')+'\nbasis');
const viewport={cx:640,cy:352.8,f:1000};
function world(){
 const w=new Dogfight({teamSize:1,goal:99});NavalFleet.configure(w,0,true);SeaRoles.configure(w,true);SeaRoles.assign(w,0,'ship');w.time=w.fleet.readyAt+1;
 const own=SeaRoles.vessel(w,0);
 for(const v of [...w.fleet.ships,...w.fleet.subs])if(v!==own)v.hp=0;
 for(const p of w.planes){p.dead=true;p.shield=0}
 Object.assign(own,{x:0,z:0,yaw:0,speed:0,mobile:true,next:0,aa:0});
 return {w,own}
}
function center(camera,q){
 const c={...viewport,...camera},m=basis(c.yaw,c.pitch),cue=NavalFleet.contactCue(c,m,q,1280,720);
 assert(cue.visible,'tracked target leaves view');
 assert(Math.abs(cue.x-c.cx)<.001&&Math.abs(cue.y-c.cy)<.001,'tracking does not center target');
}
// A moving contact must remain centered while the player's vessel is turning.
// Both the actual contact and the separate aim marker remain in the viewport.
for(const aa of [false,true]){
 const {w,own}=world();
 for(let i=0;i<360;i++){
   const a=i*Math.PI/180;own.yaw=a;own.x=15*Math.sin(a);
   const q={x:220*Math.sin(a+.7),y:aa?100+30*Math.sin(a):5,z:220*Math.cos(a+.7),vx:aa?80*Math.cos(a+.7):10*Math.cos(a+.7),vy:0,vz:aa?-80*Math.sin(a+.7):-10*Math.sin(a+.7)};
   const result=NavalFleet.focusAim(own,w.time,aa,q);
   assert(result.inRange,'in-range contact rejected');
   assert.deepEqual(NavalFleet.sightPoint(own,w.time,aa,result.aim,result.range),result.point);
   for(const close of [false,true]){
     const camera=NavalFleet.sightCamera(own,w.time,aa,result.aim,close,q);
     center(camera,q);
     const c={...viewport,...camera},cue=NavalFleet.contactCue(c,basis(c.yaw,c.pitch),result.point,1280,720);
     assert(cue.visible,'aim marker moved outside viewport');
   }
 }
}
// Fire on a moving ship and crossing aircraft, with the same assisted sight
// point the player sees. Round still has no target binding and may miss.
for(const aa of [false,true]){
 const {w,own}=world();
 let target=aa?w.planes[5]:w.fleet.ships[6];
 if(aa)Object.assign(target,{active:true,dead:false,hp:100,shield:0,x:-100,y:90,z:220,vx:110,vy:0,vz:0});
 else Object.assign(target,{hp:220,owner:5,mobile:true,x:-35,z:320,yaw:Math.PI/2,speed:16});
 const contact=aa?target:{...NavalFleet.target(target,w.time),y:NavalFleet.types[target.type].deck*.8};
 const solved=NavalFleet.focusAim(own,w.time,aa,contact),hp=target.hp;
 assert(solved.inRange);assert(NavalFleet.playerFire(w,own,aa,solved.aim,solved.range));
 const round=w.fleet.rounds.at(-1);
 assert.equal(round.target,-1);assert.deepEqual(round.to,[solved.point.x,solved.point.y,solved.point.z]);
 const end=round.end;
 while(w.time<=end+.02){w.time+=1/120;target.x+=(aa?110:16)/120;NavalFleet.step(w)}
 assert(target.hp<hp,'moving '+(aa?'aircraft':'ship')+' was not hit by assisted shot');
}
// At long distance tracking is still available, but the shot has finite range.
const {w,own}=world(),far={x:0,y:70,z:1100,vx:0,vz:0};
for(const aa of [true,false]){
 const q=NavalFleet.focusAim(own,w.time,aa,far);
 assert.equal(q.inRange,false);assert.equal(q.range,NavalFleet.sightRange(aa));
 center(NavalFleet.sightCamera(own,w.time,aa,q.aim,true,far),far);
}
console.log('Tracking: 720 moving contacts, both camera modes, stabilized framing and aim marker, finite range, real ship/aircraft impacts, unbound projectiles passed.');
