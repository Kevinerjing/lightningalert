'use strict';
const assert=require('node:assert/strict');require('../naval.js');
function frame(type,range,map=0,sink=false){
 const s=NavalFleet.create().ships[type],d=NavalFleet.types[type];
 Object.assign(s,{x:0,z:0,yaw:0,mobile:true,speed:14});if(sink)Object.assign(s,{hp:0,deadAt:17});
 const f={ships:[s],rounds:[]},W=1250,H=800,cam={x:d.length*.63*range,y:d.length*.43*range,z:-d.length*.58*range,f:960};
 const yaw=Math.atan2(-cam.x,-cam.z),pitch=-Math.atan2(cam.y-6,Math.hypot(cam.x,cam.z)),sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 const project=(x,y,z)=>{assert([x,y,z].every(Number.isFinite));x-=cam.x;y-=cam.y;z-=cam.z;const a=x*sy*cp+y*sp+z*cy*cp;return {d:a,x:W/2+(x*cy-z*sy)*cam.f/Math.max(.001,a),y:H*.49-(-x*sy*sp+y*cp-z*cy*sp)*cam.f/Math.max(.001,a)}};
 const saved=JSON.stringify(f);let count=0;const gradient={addColorStop(){}};
 const g={save(){},restore(){},beginPath(){},closePath(){},moveTo(...p){assert(p.every(Number.isFinite))},lineTo(...p){assert(p.every(Number.isFinite))},fill(){count++},stroke(){count++},fillRect(){count++},arc(){},fillText(){},createLinearGradient(){return gradient},createRadialGradient(){return gradient}};
 NavalFleet.render(g,f,20,project,cam,W,H,map,null,0);
 assert.equal(JSON.stringify(f),saved,'visual render changed simulation');assert(count>0);return count;
}
for(let i=0;i<5;i++){
 assert.deepEqual(NavalFleet.structureIssues(i),[],NavalFleet.types[i].name);
 const close=frame(i,1),distant=frame(i,9,1),sink=frame(i,1,0,true);
 assert(close>distant*2,'LOD failed');console.log(NavalFleet.types[i].name, {close,distant,sink});
}
