'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
const chart=drawCoast.chart();
let land=0,total=0;
for(let z=-1100;z<=1100;z+=10)for(let x=-1100;x<=1100;x+=10){
 if(Math.hypot(x,z)>1100)continue;total++;if(drawCoast.seabed(x,z)>0)land++;
}
console.log('Arena land fraction:',land/total);
assert(land/total<.18);assert(drawCoast.seabed(0,0)<-65);assert(drawCoast.seabed(-323,-80)>10);
for(let x=-323;x<0;x+=3)assert(Math.abs(drawCoast.seabed(x,-80)-drawCoast.seabed(x+3,-80))<14,'discontinuous island foothill');
function duel(){
 const w=new Dogfight({teamSize:1,goal:99});NavalFleet.configure(w,0,true);SeaRoles.configure(w,true);
 w.time=w.fleet.readyAt+1;w.setHuman(5,'Opponent');
 for(const v of [...w.fleet.ships,...w.fleet.subs]){v.hp=0;v.deadAt=w.time;v.owner=-1}
 const ship=w.fleet.ships[1],sub=w.fleet.subs[2];Object.assign(ship,{x:0,z:100,yaw:Math.PI/2,hp:220,owner:0,mobile:true,speed:0,home:[0,100,Math.PI/2]});
 Object.assign(sub,{x:0,z:0,y:-5,yaw:0,hp:180,owner:5,speed:20,home:[0,0,0]});
 const tick=(seconds,c,d)=>{for(let i=0;i<seconds*60;i++){
   w.time+=1/60;SeaRoles.step(w,1/60,[c,{},{},{},{},d]);
   assert(SeaRoles.overlap(SeaRoles.pose(w,ship),ship,SeaRoles.pose(w,sub),sub)<1e-4,'hulls interpenetrated');
 }};
 return {w,ship,sub,tick}
}
let d=duel();d.tick(7,{brake:true},{throttle:1});assert(d.sub.z<61&&d.sub.z>40,'head-on sub did not stop at ship side');
d=duel();Object.assign(d.sub,{z:100,y:-35,speed:0});d.tick(6,{brake:true},{climb:1,brake:true});assert(d.sub.y<-15&&d.sub.y>-18,'surfacing under ship did not stop at keel');
d=duel();d.sub.y=-35;d.tick(8,{brake:true},{throttle:1});assert(d.sub.z>110,'deep sub could not pass below surface ship');
d=duel();Object.assign(d.ship,{x:0,z:100,yaw:Math.PI,speed:26});Object.assign(d.sub,{z:0,y:-4,speed:0});d.tick(5,{throttle:1},{brake:true});assert(d.ship.z>68,'surface ship bow passed through sub');
// A full-depth submarine cannot dive through a coastal slope.
d=duel();d.w.seaChart=chart;d.ship.hp=0;d.ship.owner=-1;Object.assign(d.sub,{x:-120,z:-80,y:-18,yaw:-Math.PI/2,speed:20});
const oldX=d.sub.x;d.tick(8,{brake:true},{throttle:1,climb:-1});assert(d.sub.x>oldX-130,'sub sailed through island');
d=duel();d.sub.hp=0;d.sub.owner=-1;d.ship.next=d.ship.aa=0;
for(const aa of [false,true]){
 assert(NavalFleet.playerFire(d.w,d.ship,aa),'free shot refused without lock');
 const r=d.w.fleet.rounds.at(-1);assert.equal(r.target,-1);assert.equal(r.kind,aa?1:0);assert(NavalFleet.tracer(r,r.start+.15,0));
}
const packet=OnlineState.pack(d.w),guest=new Dogfight({teamSize:1});assert(OnlineState.receive(guest,packet,5));assert(guest.fleet.rounds.every(r=>r.target===-1));
console.log('Reduced islands, connected seabed, head-on collision, blocked surfacing, deep underpass, surface bow collision, island grounding and both free-fire tracers with guest replication passed.');
