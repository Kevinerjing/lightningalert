'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
const chart=drawCoast.chart();
function world(type,c=chart,sub=false){
 const w=new Dogfight({teamSize:1,goal:99});NavalFleet.configure(w,0,true);w.seaChart=c;SeaRoles.configure(w,true);w.time=w.fleet.readyAt+1;
 const s=sub?w.fleet.subs[0]:w.fleet.ships[type];
 for(const v of [...w.fleet.ships,...w.fleet.subs]){v.hp=0;v.owner=-1}
 Object.assign(s,{hp:SeaRoles.maxHp(s),owner:0,mobile:true,x:0,z:0,y:sub?-18:0,yaw:0,speed:0,home:[0,0,0]});
 return {w,s,tick(dt,cmd){w.time+=dt;SeaRoles.step(w,dt,[cmd])}};
}
// A single narrow protrusion fits between the old 10-unit longitudinal
// samples and three width lanes. It must still contact the entire hull.
const n=128,u=3.25,bed=new Float32Array(n*n).fill(-85),height=new Uint8Array(n*n);
const k=(n/2+1)*n+n/2+1;bed[k]=15;height[k]=15;
const testChart={size:n,unit:u,bed,height};
let {w,s,tick}=world(1,testChart);
assert(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s))>0,'missed a narrow reef inside the hull');
// Large frame step must not jump over a reef; entire hull remains clear.
Object.assign(s,{x:0,z:-85,yaw:0,speed:29});
assert.equal(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s)),0);
tick(5,{throttle:1,boost:true});assert(s.z<-30,'large frame stepped through narrow reef');
assert.equal(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s)),0);
const cam={x:3.25,y:5,z:35},anchor={x:3.25,y:5,z:-35};
assert(!SeaRoles.terrainVisible(testChart,cam,anchor.x,anchor.y,anchor.z),'narrow ridge must occlude boat');
const safe=SeaRoles.safeCamera(testChart,anchor,cam);
assert(safe.z<3.25,'camera passed through ridge');
assert(SeaRoles.terrainAt(testChart,safe.x,safe.z)<safe.y-1);
// Approach two real islands from several directions, with each class.
// Start in safe water and try to force entry with boost, reverse and rudder.
let trials=0,ticks=0;
for(const type of [0,1,2,3,4]){
 for(const [cx,cz] of [[-323,-80],[387,-40]]){
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const d=world(type),{w,s}=d;
   let distance=130;
   do{distance+=10;Object.assign(s,{x:cx-Math.sin(yaw)*distance,z:cz-Math.cos(yaw)*distance,yaw,speed:29})}
   while(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s))>0&&distance<470);
   if(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s))>0)continue;
   const start={x:s.x,z:s.z};
   for(let i=0;i<1800;i++){
     const cmd=i<1000?{throttle:1,boost:true}:i<1300?{throttle:1,turn:1}:{throttle:-1,turn:-1};
     d.tick(1/60,cmd);
     assert(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s))<=1e-5,'ship hull entered island '+JSON.stringify({type,cx,cz,yaw,i}));
     // Independently sample real signed seabed under the ship.
     if(i%60===0){
       const spec=NavalFleet.types[type];
       for(let z=-spec.length/2;z<=spec.length/2;z+=3)for(let x=-spec.width/2;x<=spec.width/2;x+=2){
         const X=s.x+Math.cos(s.yaw)*x+Math.sin(s.yaw)*z,Z=s.z-Math.sin(s.yaw)*x+Math.cos(s.yaw)*z;
         assert(drawCoast.seabed(X,Z)<=-spec.draft,'keel intersected raw seabed');
       }
     }
     ticks++;
   }
   assert(Math.hypot(s.x-start.x,s.z-start.z)>1||s.speed<2,'not moving or stopping');trials++;
  }
 }
}
// Low bridge must stop ships yet allow submerged transit.
({w,s,tick}=world(1,{...chart,crossing:null}));Object.assign(s,{x:0,z:-205,yaw:0,speed:26});
for(let i=0;i<480;i++)tick(1/60,{throttle:1});
assert(s.z<-164,'surface ship passed through bridge');assert.equal(SeaRoles.terrainPenetration(w,s,SeaRoles.pose(w,s)),0);
const sub=world(1,chart,true);Object.assign(sub.s,{x:0,z:-200,y:-18,yaw:0,speed:20});
for(let i=0;i<600;i++)sub.tick(1/60,{throttle:1});
assert(sub.s.z>-90,'submarine cannot transit below bridge');
assert.equal(SeaRoles.terrainPenetration(sub.w,sub.s,SeaRoles.pose(sub.w,sub.s)),0);
console.log('Shore guard:',trials,'real shoreline approaches;',ticks,'physics ticks; narrow reef, large step, camera occlusion, bridge clearance and submerged transit passed.');
// Production renderer must not composite a hull on top of a foreground cliff.
{
 const size=256,unit=3.25,bed=new Float32Array(size*size).fill(-85),height=new Uint8Array(size*size);
 for(let j=125;j<=131;j++)for(let i=0;i<size;i++){bed[j*size+i]=75;height[j*size+i]=75}
 const cliff={size,unit,bed,height};
 const W=1280,H=720,cam={x:0,y:12,z:-160,f:700};
 const project=(x,y,z)=>({x:W/2+x*cam.f/Math.max(.001,z-cam.z),y:H/2-(y-cam.y)*cam.f/Math.max(.001,z-cam.z),d:z-cam.z});
 const ship={...NavalFleet.create().ships[1],x:0,z:120,yaw:0,mobile:true,speed:4};
 let count=0;const grad={addColorStop(){}},g={save(){},restore(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},fill(){count++},stroke(){count++},fillRect(){count++},arc(){},ellipse(){},fillText(){},createLinearGradient(){return grad},createRadialGradient(){return grad}};
 NavalFleet.render(g,{ships:[ship],rounds:[]},20,project,cam,W,H,0,cliff);
 assert.equal(count,0,'visible ship pixels rendered through a cliff');
 NavalFleet.render(g,{ships:[ship],rounds:[]},20,project,cam,W,H,0,null);
 assert(count>0,'open water ship not drawn');
 count=0;const sub={id:10,team:0,sub:true,x:0,y:-3,z:120,yaw:0,hp:180,speed:10,deadAt:-1};
 SeaRoles.render(g,{ships:[],subs:[sub],torpedoes:[],splashes:[]},20,project,cam,W,H,false,cliff);
 assert.equal(count,0,'submarine painted through cliff');
 console.log('Render occlusion: surface ship and submarine hidden by foreground island but visible in open water.');
}
