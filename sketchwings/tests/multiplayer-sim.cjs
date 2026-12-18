// node tests/multiplayer-sim.cjs — exercise the host's actual arena.
'use strict';
const assert=require('node:assert/strict');
require('../dogfight.js');

const drawing={hp:72,speed:90,rate:5,ports:[[0,8]]};
const pilots=Array.from({length:10},(_,id)=>({
  name:'Bot '+id,hp:92+id,speed:106+id,agility:1.45,rate:5,ports:[[-1,4],[1,4]]
}));
const stats=['maxHp','cruise','inertia','rate','agility','tendency','ports'];
const tick=1/60;
let seed=117;
const random=Math.random;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
try{
  const sim=new Dogfight({pilots}),local=new Dogfight(drawing).player;
  assert.equal(sim.player,sim.planes[0]);
  assert.deepEqual(sim.planes.map(p=>p.human),[true,...Array(9).fill(false)]);
  for(const id of [-1,10,.5,'2','length']){
    assert.equal(sim.setHuman(id,'X',drawing),false);
    assert.equal(sim.setBot(id),false)
  }
  assert.equal(new Dogfight({training:true}).setBot(0),false);
  sim.score=[2,4];
  for(const p of sim.planes){
    const {id,life}=p;
    Object.assign(p,{dead:true,hp:0,respawn:3,kills:2,deaths:1});
    assert.ok(sim.setHuman(id,'  Aviator   飞行员_⛵-<7> ',drawing));
    assert.equal(sim.planes[id],p);assert.equal(p.name,'Aviator 飞行员_-7');
    assert.equal(p.team,Math.floor(id/5));
    assert.ok(p.human&&!p.dead&&p.shield>0&&p.life===life+1&&p.hp===drawing.hp);
    assert.equal(p.kills+p.deaths,0);
    for(const key of stats)assert.deepEqual(p[key],local[key])
  }
  assert.deepEqual(sim.score,[2,4]);
  const cmds=sim.planes.map(({id})=>id===8?null:{
    turn:id%2?1:-1,climb:id>4?1:-1,boost:id===0,brake:id===9,fire:true,throttle:.72
  });
  sim.events.length=0;
  sim.step(.1,cmds);
  for(const p of sim.planes){
    const c=cmds[p.id];
    if(!c){
      assert.equal(p.roll,0);assert.equal(p.pitch,0);
      assert.equal(p.cooldown,0);assert.equal(p.throttle,1);continue
    }
    assert.equal(Math.sign(p.roll),c.turn);assert.equal(Math.sign(p.pitch),c.climb);
    assert.equal(p.boosting,c.boost);assert.equal(p.braking,c.brake);
    assert.equal(p.throttle,c.throttle)
  }
  assert.deepEqual(sim.events.filter(e=>e.type==='shot').map(e=>e.actor),[0,1,2,3,4,5,6,7,9]);
  assert.equal(sim.bullets.length,9);
  for(const p of sim.planes){
    const {id,life}=p;
    assert.ok(sim.setBot(id));
    assert.ok(!p.human&&!p.dead&&p.shield>0&&p.life===life+1);
    assert.equal(p.design,pilots[id]);assert.equal(p.name,pilots[id].name);
    assert.equal(p.maxHp,pilots[id].hp);assert.equal(p.cruise,pilots[id].speed*.75);
    assert.equal(p.ports,pilots[id].ports);
    assert.ok(!sim.bullets.some(b=>b.owner===id));
    assert.ok(sim.setBot(id));assert.equal(p.life,life+1)
  }
  sim.events.length=0;sim.step(tick,cmds);
  assert.ok(sim.planes.every(p=>sim.planes[p.target]?.team===1-p.team));
  assert.equal(sim.events.length,0);
  assert.deepEqual(sim.score,[2,4]);

  // Host, guests on either team and a restored bot in slot zero.
  for(const [actor,target] of [[0,6],[2,9],[7,3],[8,0]]){
    const fight=new Dogfight({goal:1});
    const p=fight.planes[actor],q=fight.planes[target];
    for(const other of fight.planes)Object.assign(other,{dead:true,respawn:10,hp:0});
    fight.setHuman(actor,'𐐀'.repeat(22),drawing);
    assert.equal(Array.from(p.name).length,16);
    if(target===0)fight.setBot(0);
    else fight.setHuman(target,'<>',{...drawing,hp:5});
    const sign=p.team?-1:1;
    Object.assign(p,{x:0,y:225,z:0,yaw:p.team*Math.PI,shield:0});
    Object.assign(q,{x:0,y:225,z:100*sign,yaw:q.team*Math.PI,shield:0,hp:5});
    const inputs=[];inputs[actor]={fire:true,lock:q};
    fight.events.length=0;
    fight.step(tick,inputs);
    assert.equal(fight.events[0].type,'shot');
    assert.equal(fight.events[0].actor,actor);assert.equal(fight.events[0].target,target);
    const shot=fight.bullets.find(b=>b.owner===actor);
    assert.equal(shot.lock,target);assert.equal(shot.damage,5);
    fight.step(.17,[]);
    assert.ok(q.dead&&q.deaths===1&&p.kills===1);
    assert.equal(fight.winner,p.team);assert.equal(fight.score[p.team],1);
    assert.ok(fight.events.some(e=>e.type==='kill'&&e.actor===actor&&e.target===target));
    assert.equal(fight.setBot(actor),false)
  }
  // A human in a red seat gets exactly the local player's collision radius.
  const arena=new Dogfight(),target=arena.planes[6];
  arena.setHuman(6,'Sky',drawing);
  const graze=()=>arena.collide({x:target.x+11,y:target.y,z:target.z-3,
    vx:0,vy:0,vz:600,owner:3,team:0,life:.5,damage:4,lock:-1},tick);
  // Actual mesh, not the human/bot flag, controls the projectile hull.
  const narrow={v:[-1,0,-9,1,0,-9,0,0,9],faces:[{ix:[0,1,2]}]};
  arena.flightModel=p=>p.human?narrow:null;
  target.yaw=0;target.shield=0;
  assert.ok(graze());assert.equal(target.hp,drawing.hp);
  arena.setBot(6);target.yaw=0;assert.ok(graze());
  target.shield=0;assert.equal(graze(),false);assert.equal(target.hp,target.maxHp-4);
  console.log('Multiplayer simulation passed for all ten seats, both teams, replacements and bot control.')
} finally {Math.random=random}
