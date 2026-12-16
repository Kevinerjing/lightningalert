// Run with node tests/rescue-render.cjs. A distant canopy can be in view
// while the local player is alive, in the air, or already on the ground.
const assert=require('node:assert/strict');
require('../canopy.js');
let depth=0,draws=0;
const g=new Proxy({
  save(){depth++},restore(){depth--;assert(depth>=0)},
  createLinearGradient(){return {addColorStop(){}}},
  createRadialGradient(){return {addColorStop(){}}},
  stroke(){draws++},fill(){draws++}
},{get:(o,k)=>o[k]??(()=>{})});
for(const distance of [13,48,120,199,201,350,1000]){
 for(const team of [0,1])for(const land of [0,1,2,3,4]){
   const cam={x:0,y:6,z:-distance,yaw:0,f:700};
   const project=(x,y,z)=>({x:500+x*700/(distance+z),y:300+(6-y)*700/(distance+z),d:distance+z});
   const before=draws;
   drawRescueRig(g,{yaw:.2,team,rescue:{t:1.2,holes:2,kick:.3,x:0,y:0,z:0,land}},project,cam,1000,600,false,false);
   assert.equal(depth,0);assert(draws>before);
 }
}
console.log('70 rescue render cases passed across the distant canopy threshold');
