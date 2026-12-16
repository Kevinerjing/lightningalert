const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
for(const f of ['dynamics','dogfight','rescue','online-state'])require('../'+f+'.js');
const s=fs.readFileSync(__dirname+'/../ultra/aircraft.js','utf8');
vm.runInThisContext(s.slice(s.indexOf('function basis('),s.indexOf('function viewMatrix(')));
let seed=521;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const w=new Dogfight(),p=w.planes[5];
w.planes.forEach(q=>q.human=true);
Dynamics.configure(w,true,2,42);
const design={v:[-10,0,-2, 10,0,-2, 0,0,10, 0,0,-10],faces:[{ix:[0,3,1,2]}]};
w.flightModel=()=>design;
Object.assign(p,{x:0,y:240,z:0,yaw:0});
const hit=()=>w.collide({owner:0,team:0,lock:-1,life:1,x:-9,y:243,z:-2,vx:0,vy:-60,vz:0,damage:Math.ceil(p.maxHp*.3)},.1);
assert.equal(hit(),false);
assert.deepEqual(p.parts,[100,0,0,0,0]);
assert.equal(hit(),true);
assert.equal(design.v[0],-10);
assert(Dynamics.damaged(design,p.parts).v[0]>-7);
assert(Dynamics.loads(w,p,.1,0,0).turn<0);
for(const [x,z] of [[7,0],[0,-9],[0,-4],[0,1]])Dynamics.strike(w,p,{x,y:240,z,vx:0,vy:0,vz:0},0,.1,8);
assert(p.parts.every(v=>v>0));
p.speed=.28*p.cruise;
for(let i=0;i<30;i++)Dynamics.loads(w,p,1/60,0,0);
assert(p.stall>.85);
const packet=OnlineState.pack(w),guest=new Dogfight();
assert(OnlineState.receive(guest,packet,5));
assert.deepEqual(guest.climate,w.climate);assert.deepEqual(guest.player.parts,p.parts);
packet.dynamics[3][5][0]=101;assert(!OnlineState.receive(new Dogfight(),packet,5));
w.rescueEnabled=true;w.damage(w.player,p,999);
const cmd=[];cmd[5]={eject:p.life};w.step(.6,cmd);assert(p.rescue);w.step(5,cmd);
assert(!p.dead&&!p.rescue&&!p.parts.some(Boolean));assert(p.stall<.01);
const cfg={weather:1,seed:524};
assert.equal(Dynamics.weather(cfg,0).wet,0);assert.equal(Dynamics.weather(cfg,32).wet,1);
assert.deepEqual(Dynamics.weather(cfg,20,5,110),Dynamics.weather(cfg,20,5,110));
assert(Dynamics.profile({...design,v:[-5,0,-2,10,0,-2,0,0,10,0,0,-10]}).bias>0);
for(const mode of [false,true])for(const weather of [0,1,2]){
 const host=new Dogfight({goal:12,duration:180}),peer=new Dogfight();
 host.setBot(0);host.rescueEnabled=true;Dynamics.configure(host,mode,weather,52);
 for(let i=0;i<2700&&host.winner===null;i++){
   host.step(1/15);
   if(i%3===0)assert(OnlineState.receive(peer,OnlineState.pack(host),5),JSON.stringify([mode,weather,i,host.score]));
   host.events.length=0;
   assert(host.planes.every(q=>Number.isFinite(q.x+q.y+q.z+q.roll+q.stall)))
 }
}
console.log('Damage, shape, weather, stalls, rescue, replication and six matches passed');
