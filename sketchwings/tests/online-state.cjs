// Run with node tests/online-state.cjs. Exercise the actual JSON wire format.
'use strict';
const assert = require('node:assert/strict');
// Aircraft pose math is a browser global used by collision checks.
globalThis.basis=require('node:vm').runInThisContext(require('node:fs').readFileSync(require.resolve('../aircraft.js'),'utf8')+'\nbasis');
require('../dogfight.js');
require('../online-state.js');
const {pack, receive, smooth, local, remote} = OnlineState;
const wire = sim => JSON.parse(JSON.stringify(pack(sim)));
const pilots = Array.from({length:10}, (_,id) => ({name:'Bot '+id, privateData:'do not send'}));
const ids = pilots.map((p,id) => id);
const near = (a,b,e=.051) => assert(Math.abs(a-b)<e, a+' vs '+b);

for (const bad of [-1,10,0.5,'1',null,undefined,NaN]) {
  assert.equal(local(bad,5),-1);
  assert.equal(remote(0,bad),-1);
}
for (const self of ids) {
  const host = new Dogfight({pilots}), guest = new Dogfight({pilots});
  const refs = guest.planes.slice(), opponent = (self+5)%10;
  assert.equal(local(self,self),0);
  assert.equal(remote(0,self),self);
  for (const i of ids) {
    const j = local(i,self);
    assert.equal(remote(j,self),i);
    assert.equal(j<5,(i<5)===(self<5));
  }
  host.setHuman(self,'𐐀'.repeat(16),{hp:200});
  host.setHuman(opponent,'Robin');
  host.score = [1,3];
  host.time = 15;
  const p = host.planes[self], q = host.planes[opponent];
  Object.assign(p,{hp:107,kills:3,deaths:2,boosting:true,throttle:.66,shield:.8});
  host.bullets.push({x:0,y:90,z:0,vx:0,vy:0,vz:780,life:.75,owner:self,lock:opponent});
  host.bullets.push({x:1,y:92,z:2,vx:0,vy:0,vz:-780,life:.8,owner:opponent,lock:-1});
  host.emit('shot',self,opponent,p);
  host.emit('shot',opponent,-1,q);
  host.emit('hit',opponent,self,p);
  host.emit('kill',self,opponent,q);
  const packet = wire(host);
  assert.doesNotMatch(JSON.stringify(packet),/do not send|ports|design/);
  assert(receive(guest,packet,self));
  assert.equal(guest.player,refs[0]);
  for (const i of ids) {
    assert.equal(guest.planes[i],refs[i]);
    if (i) assert.equal(guest.planes[i].design,pilots[i]);
    const original = host.planes[remote(i,self)], copy = guest.planes[i];
    for (const k of ['human','name','hp','maxHp','kills','deaths','life','boosting','braking','returning']) {
      assert.equal(copy[k],original[k]);
    }
    for (const k of ['x','y','z','vx','vy','vz','speed','throttle','shield']) near(copy[k],original[k]);
  }
  assert.deepEqual(guest.score,self<5?[1,3]:[3,1]);
  assert.equal(guest.time,15);
  const enemy = local(opponent,self);
  assert.deepEqual(guest.bullets.map(b => [b.owner,b.team,b.lock]),[[0,0,enemy],[enemy,1,-1]]);
  assert.deepEqual(guest.events.map(e => [e.type,e.actor,e.target]),[
    ['spawn',0,0],['spawn',enemy,enemy],['shot',0,enemy],['shot',enemy,-1],['hit',enemy,0],['kill',0,enemy]
  ]);
  host.events.length=0;
  assert(!receive(guest,packet,self));
  assert(!receive(guest,{...packet,t:14},self));
  assert.equal(guest.events.length,6);
  host.time = host.duration;
  host.winner = 1;
  assert(receive(guest,wire(host),self));
  assert.equal(guest.winner,self<5?1:0);
  const frozen = JSON.stringify(guest);
  smooth(guest,1);
  assert.equal(JSON.stringify(guest),frozen);
}

// Malformed rows, non-finite values and repeated or switched seats must never
// update only part of an arena or replay events.
{
  const host = new Dogfight(), guest = new Dogfight();
  assert(receive(guest,wire(host),2));
  host.step(.1,{fire:true});
  const frozen = JSON.stringify(guest);
  for (const corrupt of [
    s=>s.v++, s=>s.t=Infinity, s=>s.t=-1, s=>s.score[1]=null, s=>s.winner=3,
    s=>s.planes.pop(), s=>delete s.planes[8], s=>s.planes[1]=null, s=>s.planes[2].push(0),
    s=>s.planes[4][0]=1000000, s=>s.planes[0][9]=NaN, s=>s.planes[5][13]=0,
    s=>s.planes[7][21]='<b>unsafe</b>', s=>s.planes[7][21]='A'.repeat(2000),
    s=>s.bullets[0][6]=1.5, s=>s.bullets[0][7]=0, s=>s.bullets[0][0]='0', s=>s.bullets.length=513,
    s=>s.events[0][1]=-1, s=>s.events[0][0]=80, s=>s.events[0][2]=20, s=>s.events.length=129
  ]) {
    const packet = wire(host);
    corrupt(packet);
    assert.equal(receive(guest,packet,2),false,String(corrupt));
  }
  for (const packet of [undefined,null,[],{},'bad']) assert(!receive(guest,packet,2));
  assert(!receive(guest,wire(host),3));
  assert.equal(JSON.stringify(guest),frozen);
  assert(receive(guest,wire(host),2));
}

// Between snapshots, advance smoothly across the yaw wrap, then freeze on
// packet loss. Death and respawn must jump directly to their new positions.
{
  const host = new Dogfight(), guest = new Dogfight(), p = host.player, q = guest.player;
  Object.assign(p,{x:0,yaw:Math.PI-.02,vx:100,vy:0,vz:0});
  host.bullets.push({x:0,y:225,z:30,vx:600,vy:0,vz:0,life:.05,owner:0,lock:-1});
  assert(receive(guest,wire(host),0));
  smooth(guest,.02);
  near(q.x,2);
  near(guest.bullets[0].x,12);
  host.time=.04; p.x=6; p.yaw=-Math.PI+.02;
  assert(receive(guest,wire(host),0));
  near(q.x,2);
  smooth(guest,.02);
  assert(q.x>4 && q.x<8 && q.yaw>3.12);
  smooth(guest,10);
  near(guest.time,.24,.0001);
  assert.equal(guest.bullets.length,0);
  const oldX=q.x;
  for (const dt of [0,-1,NaN,.05,Infinity]) smooth(guest,dt);
  assert.equal(oldX,q.x);
  host.time=.11;
  Object.assign(p,{hp:0,dead:true,respawn:3,x:-30});
  assert(receive(guest,wire(host),0));
  smooth(guest,.05);
  assert(q.dead);
  near(q.x,-30);
  near(q.respawn,2.95,.0001);
  host.time=.3;
  host.place(p,false);
  assert(receive(guest,wire(host),0));
  near(q.x,p.x);
  assert(!q.dead && q.life===p.life);
  host.time=host.duration; host.winner=2;
  assert(receive(guest,wire(host),0));
  assert.equal(guest.winner,2);
}

// A guest can take over a disconnected host's clock during a boundary turn.
{
  const host = new Dogfight(), guest = new Dogfight();
  host.setHuman(5,'Guest');
  Object.assign(host.planes[5],{returning:true,returnDir:-1,x:0,z:1010,yaw:0});
  assert(receive(guest,wire(host),5));
  assert.equal(guest.player.returnDir,-1);
  guest.step(1/60);
  assert(guest.player.roll<0 && Number.isFinite(guest.player.yaw));
}

// Stress ten simultaneous pilots, then let AI take over four seats.
{
  const host = new Dogfight({duration:12}), guest = new Dogfight({duration:12});
  for (const id of ids) host.setHuman(id,'Pilot '+id,{
    hp:26,speed:110,rate:7.5,ports:Array.from({length:7},(_,i)=>[i-3,5])
  });
  const inputs = ids.map(id=>({fire:true,turn:id%2?-1:1,climb:id%3?1:-1,boost:true}));
  let i=0;
  while (host.winner===null) {
    if (++i===60) for (const id of [1,2,5,6]) host.setBot(id);
    host.step(1/15,inputs);
    const json = JSON.stringify(pack(host));
    assert(json.length<30000);
    assert(receive(guest,JSON.parse(json),8));
    assert.equal(guest.events.length,host.events.length);
    assert.equal(guest.bullets.length,host.bullets.length);
    host.events.length=guest.events.length=0;
    for (let frame=0;frame<4;frame++) smooth(guest,1/60);
  }
  assert.equal(guest.time,host.time);
  assert.equal(guest.player.name,'Pilot 8');
}
console.log('Online state passed for all seats, team scores, events, malformed data, smoothing and ten active pilots.');

// Each team size uses fixed packet seats while inactive seats stay dead forever.
for(let n=1;n<=5;n++){
  const host=new Dogfight({teamSize:n}),guest=new Dogfight({teamSize:n});
  assert.equal(host.planes.filter(p=>p.active).length,n*2);
  if(n<5)assert.equal(host.setHuman(n,'Spectator'),false);
  for(let i=0;i<240;i++)host.step(1/60,{});
  assert(host.planes.filter(p=>!p.active).every(p=>p.dead&&p.hp===0&&p.respawn===0));
  assert(receive(guest,wire(host),5+n-1));
  assert.equal(guest.planes.filter(p=>p.active).length,2*n);
  assert(guest.planes.filter(p=>!p.active).every(p=>p.dead));
  if(n<5){const fake=wire(host);fake.planes[n][12]=9;assert(!receive(new Dogfight({teamSize:n}),fake,5));}
}
console.log('All five team sizes replicate, reject inactive seats and never respawn inactive aircraft.');
