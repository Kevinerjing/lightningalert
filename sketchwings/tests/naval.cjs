const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../dogfight.js');require('../online-state.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
const terrain=drawCoast.chart(),fleet=NavalFleet.create();
assert.equal(fleet.ships.length,10);
for(const s of fleet.ships){
 const d=NavalFleet.types[s.type];for(const t of [0,60,120,180]){
  const a=NavalFleet.pos(s,t);for(let u=-d.width/2-3;u<=d.width/2+3;u+=3)for(let v=-d.length/2;v<=d.length/2;v+=3){
   const x=a.x+Math.cos(s.yaw)*u+Math.sin(s.yaw)*v,z=a.z-Math.sin(s.yaw)*u+Math.cos(s.yaw)*v;
   const ix=Math.floor(terrain.size/2+x/terrain.unit),iz=Math.floor(terrain.size/2+z/terrain.unit);
   assert.equal(terrain.height[iz*terrain.size+ix],0,'ship on land');
  }
 }
}
const world=new Dogfight({teamSize:1});world.fleet=fleet;
const enemy=fleet.ships[5],a=NavalFleet.pos(enemy,0);
assert.equal(NavalFleet.surface(world,a.x,5,a.z,2),'Ship');
assert.equal(NavalFleet.surface(world,a.x,85,a.z,2),null);
const b={x:a.x,y:55,z:a.z,vx:0,vy:-700,vz:0,team:0,owner:0,damage:30,missile:null,lock:-1,life:1};
const hp=enemy.hp;assert.equal(world.collide(b,.1),false);assert.equal(enemy.hp,hp-30);
const friendly={...b,team:1,owner:5};world.collide(friendly,.1);assert.equal(enemy.hp,hp-30);
world.time=1;
const snapshot=OnlineState.pack(world);assert(NavalFleet.valid(snapshot.fleet));
const guest=new Dogfight({teamSize:1});assert(OnlineState.receive(guest,snapshot,5));assert.equal(guest.fleet.ships[5].team,0);assert.equal(guest.fleet.ships[5].hp,hp-30);
const tampered=OnlineState.pack(world);tampered.fleet.s[0][5]=Infinity;assert(!OnlineState.receive(new Dogfight({teamSize:1}),tampered,5));
const p=world.player;Object.assign(p,{x:a.x,y:50,z:a.z,vx:0,vy:0,vz:0,shield:0});const before=p.hp;
for(let i=0;i<300;i++){world.time=1+i/60;NavalFleet.step(world)}
assert(p.hp<before,'enemy AA did not hurt aircraft');
assert(fleet.ships.some(s=>s.hp<NavalFleet.types[s.type].hp),'fleet did not exchange fire');
assert.deepEqual(world.score,[0,0]);
console.log('10 warships, chart-safe lanes, friendly fire guard, swept projectile hit, deck collision, AA damage and guest remap passed');

for(let n=1;n<=5;n++){
 const sim=new Dogfight({teamSize:n});sim.fleet=NavalFleet.create();sim.surface=(x,y,z,r)=>NavalFleet.surface(sim,x,y,z,r);
 for(let i=0;i<360;i++)sim.step(1/60,{});
 assert(NavalFleet.valid(NavalFleet.pack(sim.fleet)));
 assert(sim.planes.filter(p=>p.active).length===n*2);
}
const shotPacket=OnlineState.pack(world),other=new Dogfight({teamSize:1});
assert(OnlineState.receive(other,shotPacket,5));
assert.equal(other.fleet.rounds.length,world.fleet.rounds.length);
console.log('Five team sizes, host simulation, projectile snapshot and guest recovery passed.');

const straight={kind:1,from:[0,20,0],to:[390,80,0],start:0,end:.5};
const first=NavalFleet.tracer(straight,.25,0);
assert.deepEqual(first.head,[195,50,0]);
assert(Math.hypot(...first.head.map((v,i)=>v-first.tail[i]))<20,'tracer too long');
assert.equal(NavalFleet.tracer(straight,.02,2),null,'staggered tracer emitted too early');
assert.equal(NavalFleet.tracer(straight,.6,0),null,'expired tracer');
const arc=NavalFleet.tracer({...straight,kind:0,from:[0,20,0],to:[650,20,0],end:1},.5,0);
assert(arc.head[1]>20&&arc.head[1]<34,'surface round arc should be shallow');
console.log('Short aircraft-style tracers, staggered bursts, straight AA and shallow naval trajectories passed.');
