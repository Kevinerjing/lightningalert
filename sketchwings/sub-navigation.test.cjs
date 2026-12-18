// Run with node sketchwings/sub-navigation.test.cjs
const assert = require('node:assert/strict');
globalThis.NavalFleet = {warmup:()=>1};
require('./sea-roles.js');
const size=256, unit=2, bed=new Float32Array(size*size).fill(-90);
bed.fill(10,size*size/2);
const seaChart={size,unit,bed};
for(const hz of [30,60,120]) for(const yaw of [0,.3,-.3,.8,-.8]) {
  const v={id:10,team:0,owner:0,sub:true,hp:180,x:0,z:-60,y:-2,yaw,speed:15};
  const w={time:0,winner:null,planes:[{human:true}],seaChart,fleet:{ships:[],subs:[v],torpedoes:[]}};
  function run(seconds,cmd){
    for(let i=0;i<hz*seconds;i++){
      w.time+=1/hz;
      SeaRoles.step(w,1/hz,[cmd]);
      assert.equal(SeaRoles.terrainPenetration(w,v,v),0);
    }
  }
  run(5,{throttle:1});
  assert.equal(v.speed,0);
  const z=v.z;
  run(1,{throttle:1});
  assert.equal(v.z,z);
  const saved={...v};
  run(3,{throttle:-1});
  assert(v.speed<0 && v.z<z-5);
  run(8,{throttle:0});
  assert.equal(Math.round(Math.abs(v.speed)),0);
  Object.assign(v,saved);
  run(2,{turn:yaw>0?-1:1,throttle:1});
  assert(Math.abs(v.yaw-yaw)>.5,'turn blocked at '+yaw+' / '+hz+' Hz: '+v.yaw);
}
const packet={s:Array.from({length:10},()=>[-1,0,0,0,0,0,0,0]),
  u:Array.from({length:4},(_,i)=>[10+i,0,0,-2,0,0,180,-6.75,0,0,0,-1,0,0,0,0,0]),t:[],e:[]};
assert(SeaRoles.valid(packet));
packet.u[0][7]=-50;
assert(!SeaRoles.valid(packet));
