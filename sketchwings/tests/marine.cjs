'use strict';
const assert=require('node:assert/strict');
require('../marine.js');require('../naval.js');require('../sea-roles.js');require('../dogfight.js');
(async()=>{
 Marine.install(await (await import('../vendor/jolt-1.1.2.mjs')).default());
 assert(Marine.ready);
 const d={above:6,below:4,b:6,l:38},ship={type:1};
 for(let i=0;i<10000;i++){
   const a={x:400,y:0,z:-500,yaw:i*.12},b={x:400+Math.sin(i)*55,y:0,z:-500+Math.cos(i*.23)*55,yaw:i*.73};
   const depth=SeaRoles.overlap(a,ship,b,ship);
   const hit=Marine.intersects(a,d,b,d);
   if(depth>0)assert(hit,'missed contact '+i);
   if(hit&&depth===0){
     // Float32 conservative grazing must remain within a millimetre.
     const near={...b,x:a.x+(b.x-a.x)*.99999,z:a.z+(b.z-a.z)*.99999};
     assert(SeaRoles.overlap(a,ship,near,ship)>0,'false positive '+i)
   }
 }
 for(const sub of [false,true]){
   const w=new Dogfight({teamSize:1});NavalFleet.configure(w,0,true);SeaRoles.configure(w,true);
   const size=128,bed=new Float32Array(size*size).fill(-90);
   bed.fill(9,size*64);
   w.seaChart={size,unit:2,height:bed,bed};w.time=w.fleet.readyAt+1;
   const v=sub?w.fleet.subs[0]:w.fleet.ships[1];
   w.fleet.ships=sub?[]:[v];w.fleet.subs=sub?[v]:[];
   Object.assign(v,{x:0,y:sub?-3:0,z:-29,yaw:0,mobile:true,owner:0,speed:0});
   const depth=()=>SeaRoles.terrainPenetration(w,v,SeaRoles.pose(w,v));
   assert(depth()>0);
   const run=throttle=>{for(let i=0;i<180;i++){
     w.time+=1/60;SeaRoles.step(w,1/60,[{throttle}]);assert.equal(depth(),0)
   }};
   run(1);const z=v.z;run(-1);assert(v.z<z-8);
   const original=JSON.stringify(v),values=[];
   for(let i=0;i<900;i++){
     const m=Marine.trim(v,v,i/60);
     assert(Math.abs(m.h)<.7&&Math.abs(m.roll)<.05&&Math.abs(m.pitch)<.03);
     values.push(m.h)
   }
   assert(Math.max(...values)-Math.min(...values)>.1);
   assert.equal(JSON.stringify(v),original);
   if(sub)assert.equal(Marine.trim(v,{...v,y:-30},16).h,0)
 }
 console.log('Jolt OBB, grounded ship/sub reverse, surface response, deep trim and snapshot isolation passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
