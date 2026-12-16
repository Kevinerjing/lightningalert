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


for(let n=1;n<=5;n++){
 const sim=new Dogfight({teamSize:n});sim.fleet=NavalFleet.create();
 sim.surface=(x,y,z,r)=>NavalFleet.surface(sim,x,y,z,r)||drawCoast.impact(x,y,z,r);
 NavalFleet.startLaunch(sim);
 assert.equal(sim.planes.filter(p=>p.deckLaunch!=null).length,n*2);
 const landed=new Set();
 for(let i=0;i<Math.ceil((4.4+(n-1)*2.6)*60);i++){
   const previous=sim.planes.map(p=>p.deckLaunch);
   sim.step(1/60,{});
   for(const p of sim.planes)if(previous[p.id]!=null){
     assert(!p.dead,'launching plane died '+p.id);
     assert(p.y>=14&&p.speed>=0);
     if(p.deckLaunch==null){
       assert(p.y>=65&&p.speed>=90);
       assert.equal(sim.surface(p.x,p.y,p.z,3),null,'handoff inside surface');
       landed.add(p.id);
     }
   }
   for(let a=0;a<10;a++)for(let b=a+1;b<10;b++){
     const p=sim.planes[a],q=sim.planes[b];
     if(p.deckLaunch!=null&&q.deckLaunch!=null&&p.team===q.team)
       assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>=19,'queue overlap');
   }
   if(i%30===0){
     const packet=JSON.parse(JSON.stringify(OnlineState.pack(sim)));
     const guest=new Dogfight({teamSize:n});
     assert(OnlineState.receive(guest,packet,5));
     assert.equal(guest.player.deckLaunch,sim.planes[5].deckLaunch);
     assert(Math.abs(guest.player.x-sim.planes[5].x)<.051);
   }
 }
 assert.equal(landed.size,n*2,'every active aircraft leaves deck');
 assert.equal(sim.planes.filter(p=>p.deckLaunch!=null).length,0);
}
const takeoff=new Dogfight({teamSize:2});takeoff.fleet=NavalFleet.create();NavalFleet.startLaunch(takeoff);
assert(!takeoff.deploy(0));takeoff.step(.5,{fire:true,turn:1,climb:-1});
assert.equal(takeoff.bullets.length,0);assert.equal(takeoff.player.yaw,Math.PI/12);
assert(takeoff.setHuman(6,'Guest'));assert.equal(takeoff.planes[6].deckLaunch,1);
const badLaunch=JSON.parse(JSON.stringify(OnlineState.pack(takeoff)));badLaunch.launches[0]=5;
assert(!OnlineState.receive(new Dogfight({teamSize:2}),badLaunch,0));
console.log('Carrier launches: 1v1–5v5, both fleets, safe handoff, queue spacing, guest seats, no weapons on deck and launch packet validation passed.');


const gapFleet=NavalFleet.create();
for(const t of [0,60,120,180]){
 const a=gapFleet.ships.filter(s=>s.team===0),b=gapFleet.ships.filter(s=>s.team===1);
 const sep=(p,q)=>{const u=NavalFleet.pos(p,t),v=NavalFleet.pos(q,t);return Math.hypot(u.x-v.x,u.z-v.z)};
 assert(sep(a[0],b[0])>=1580,'carriers too close');
 assert(Math.min(...a.flatMap(p=>b.map(q=>sep(p,q))))>=1400,'escorts too close');
}
for(let n=1;n<=5;n++){
 const sim=new Dogfight({teamSize:n});sim.fleet=NavalFleet.create();
 sim.surface=(x,y,z,r)=>NavalFleet.surface(sim,x,y,z,r)||drawCoast.impact(x,y,z,r);
 // Both team leaders fly straight after release. Neither can be attacked
 // by enemy ships immediately; subsequently normal combat is unchanged.
 sim.setHuman(5,'Other lead');NavalFleet.startLaunch(sim);
 for(let i=0;i<Math.floor(8.25*60);i++){
   sim.step(1/60,Array.from({length:10},()=>({throttle:1})));
   for(const p of [sim.player,sim.planes[5]]){
     const dist=Math.min(...sim.fleet.ships.filter(s=>s.team!==p.team).map(s=>{const a=NavalFleet.target(s,sim.time);return Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)}));
     assert(dist>290,'straight launch path entered enemy AA range too soon');
     assert(!p.dead&&p.hp===p.maxHp,'player hit before safe departure');
     assert(!sim.fleet.rounds.some(r=>r.kind===1&&r.target===p.id));
   }
 }
}
console.log('Separated fleets and protected-by-distance departure corridors passed on both sides for all team sizes.');

// A match-wide warmup gives even the final launch at least eight seconds.
// Test actual projectile creation, damage, collision, AI, AA and peer snapshot.
for(let n=1;n<=5;n++){
 const sim=new Dogfight({teamSize:n});sim.fleet=NavalFleet.create();
 sim.surface=(x,y,z,r)=>NavalFleet.surface(sim,x,y,z,r)||drawCoast.impact(x,y,z,r);
 NavalFleet.startLaunch(sim);
 const duration=sim.fleet.readyAt,departures=[];
 while(sim.time+1/60<duration){
   const launching=sim.planes.map(p=>p.deckLaunch!=null);
   sim.step(1/60,{fire:true,missile:true,climb:.35});
   for(const p of sim.planes.filter(p=>p.active)){
     if(launching[p.id]&&p.deckLaunch==null)departures.push(sim.time);
     assert(!p.dead&&p.hp===p.maxHp,'plane lost during warmup');
   }
   assert.equal(sim.bullets.length,0,'aircraft weapons fired before combat');
   assert.equal(sim.fleet.rounds.length,0,'fleet fired before combat');
 }
 assert.equal(departures.length,n*2);
 assert(duration-Math.max(...departures)>=8-1e-7,'last pilot too little prep time');
 const packet=JSON.parse(JSON.stringify(OnlineState.pack(sim))),guest=new Dogfight({teamSize:n});
 assert(OnlineState.receive(guest,packet,5));
 assert(Math.abs(NavalFleet.warmup(guest)-NavalFleet.warmup(sim))<1e-8);
 const corrupt=JSON.parse(JSON.stringify(packet));corrupt.fleet.c=Infinity;
 assert(!OnlineState.receive(new Dogfight({teamSize:n}),corrupt,5));
 sim.step(1/10,{fire:true});assert.equal(NavalFleet.warmup(sim),0);
 assert(sim.bullets.some(b=>b.owner===0),'aircraft fire did not resume');
 for(let i=0;i<240;i++)sim.step(1/60,{});
 assert(sim.fleet.rounds.length||sim.fleet.ships.some(s=>s.hp<NavalFleet.types[s.type].hp),'fleet combat did not resume');
}
// Deliberately place attackers in range at point blank to prove this isn't
// just distance-based protection. No damage, lock, AA or ship shell during prep.
const safe=new Dogfight({teamSize:1});safe.fleet=NavalFleet.create();NavalFleet.startLaunch(safe);
safe.time=5;
for(const p of [safe.player,safe.planes[5]]){p.deckLaunch=null;p.shield=0}
const hostile=safe.planes[5],ship=NavalFleet.target(safe.fleet.ships[5],safe.time);
Object.assign(safe.player,{x:ship.x,y:ship.y+50,z:ship.z,yaw:0});
Object.assign(hostile,{x:ship.x,y:ship.y+50,z:ship.z+30,yaw:Math.PI});
const hpSafe=safe.player.hp;
safe.volley(hostile,safe.player);assert.equal(safe.bullets.length,0);
safe.damage(hostile,safe.player,999);assert.equal(safe.player.hp,hpSafe);
assert.equal(safe.collide({x:safe.player.x,y:safe.player.y,z:safe.player.z,vx:0,vy:0,vz:0,team:1,owner:5,damage:999,life:1},.1),false);
assert.equal(safe.pilot(hostile,.1).fire,false);
NavalFleet.step(safe);assert.equal(safe.fleet.rounds.length,0);
console.log('Combat prep: 8-second minimum, no shots or damage even at point blank, AI holding, all five sizes, peer sync, weapons and fleet resume passed.');

// Match selection: off leaves the ordinary sky spawn, weapons and terrain.
for(const map of [0,1,2]){
 for(const enabled of [true,false]){
   const sim=new Dogfight({teamSize:2}),was=sim.planes.map(p=>[p.x,p.y,p.z]);
   NavalFleet.configure(sim,map,enabled);
   if(enabled&&map!==2){
     const fleet=sim.fleet,ready=fleet.readyAt;
     assert.equal(fleet.ships.length,10);assert(NavalFleet.warmup(sim)>0);
     assert.equal(sim.planes.filter(p=>p.deckLaunch!=null).length,4);
     NavalFleet.configure(sim,map,enabled);assert.equal(sim.fleet,fleet);assert.equal(fleet.readyAt,ready);
   }else{
     assert.equal(sim.fleet,null);assert.equal(NavalFleet.warmup(sim),0);
     assert.deepEqual(sim.planes.map(p=>[p.x,p.y,p.z]),was);
     assert.equal(NavalFleet.surface(sim,0,0,0,3),null);
     sim.step(1/60,{fire:true});assert(sim.bullets.some(b=>b.owner===0));
     assert.equal(OnlineState.pack(sim).fleet,undefined);
   }
 }
}
const training=new Dogfight({training:true});NavalFleet.configure(training,0,true);assert.equal(training.fleet,null);
console.log('Fleet setting on/off, both sea maps, city exclusion, training exclusion, no fleet collision or warmup when off, and ordinary air spawn passed.');
