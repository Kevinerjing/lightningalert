const {createCanvas}=require('@napi-rs/canvas'),assert=require('node:assert/strict');
require('../naval.js');require('../sea-roles.js');
const W=840,H=480,g=createCanvas(W,H).getContext('2d');
const s={x:0,y:-22,z:0,team:0,id:10,owner:0,yaw:0,sub:true,hp:180,speed:9,scope:.7};
const f={ships:[],subs:[s],torpedoes:[],splashes:[]};
function paint(age,name,eye){
 const q={x:0,y:-22,z:32+age*52,age,yaw:0,team:0,owner:0,life:18-age,depth:-22};
 f.torpedoes=age<0?[]:[q];
 const cam={f:485,...(eye||SeaRoles.chase(q,null))};
 const project=(x,y,z)=>{
   x-=cam.x;y-=cam.y;z-=cam.z;
   const a=Math.cos(cam.pitch),b=Math.sin(cam.pitch),c=Math.cos(cam.yaw),d=Math.sin(cam.yaw);
   const u=x*d+z*c,depth=a*u+b*y;
   return {x:W/2+cam.f*(c*x-d*z)/depth,y:H/2-cam.f*(a*y-b*u)/depth,d:depth}
 };
 const before=JSON.stringify(f);
 SeaRoles.underwater(g,W,H,10+age,22);
 const blank=g.getImageData(0,0,W,H).data;
 SeaRoles.render(g,f,10+age,project,cam,W,H,true);
 assert.equal(JSON.stringify(f),before);
 const data=g.getImageData(0,0,W,H).data;
 assert(data.reduce((n,v,i)=>n+(v!==blank[i]),0)>3000);
 if(process.env.SW_FRAME)require('fs').writeFileSync(process.env.SW_FRAME+name+'.png',g.canvas.toBuffer('image/png'))
}
paint(-1,'broad',{x:48,y:-11,z:-23,yaw:-1.124,pitch:-.19});
paint(-1,'aft',{x:23,y:-6,z:-70,yaw:-.317,pitch:-.17});
paint(.025,"early");paint(.08,'tube');paint(.31,'side');paint(2,'chase');
for(const yaw of [0,Math.PI,.5,-1.3]){
 const q={x:33,y:-3,z:50,yaw,age:.3};
 assert.deepEqual(SeaRoles.fishPose(q),q);
 assert(SeaRoles.chase(q,null).y<0)
}
console.log('Submarine external, release, side and chase renders passed. Physics snapshots unchanged.');
const wall={size:64,unit:1,bed:Float32Array.from({length:4096},(_,i)=>i%64>34?0:-90)};
const test={x:0,y:-16,z:0,yaw:0,age:.25};
assert(SeaRoles.chase(test,wall).x<0,'camera swaps sides when a cliff obscures the release');
assert.equal(SeaRoles.chase(test,{...wall,bed:new Float32Array(4096)}),null);
// The native-density layer is reused only while the exterior camera is locked.
global.document={createElement:()=>createCanvas(1,1)};
let copies=0;
const draw=g.drawImage.bind(g);
g.drawImage=(...args)=>{assert(args[3]>0&&args[4]>0);copies++;draw(...args)};
const aft={x:23,y:-6,z:-70,yaw:-.317,pitch:-.17,roll:0,cx:420,cy:240};
paint(-1,'locked',aft);paint(-.98,'locked2',aft);
assert.equal(copies,2);
paint(.06,'release');
assert.equal(copies,2);
