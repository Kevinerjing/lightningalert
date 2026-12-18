/* Run from the checkout with node tests/matches.cjs. For a larger balance sample,
   use node tests/matches.cjs 64 [rookie|normal|ace]. No network or browser needed. */
'use strict';
const assert = require('node:assert/strict');
require('../dogfight.js');
require('../chalkpilots.js');
const count = Math.max(1,Number(process.argv[2]) || 4);
const levels = process.argv[3] ? [process.argv[3]] : ['rookie','normal','ace'];
const rand = Math.random;
let seed;
Math.random = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
function validate(p){
  assert(Number.isFinite(p.x+p.y+p.z+p.vx+p.vy+p.vz+p.roll+p.yaw+p.pitch+p.cooldown+p.hp));
  assert(Math.hypot(p.x,p.z)<=1180.001 && p.y>=90 && p.y<=560);
  assert(p.hp>=0 && p.hp<=p.maxHp && p.dead===(p.hp===0));
  assert(p.speed>=p.cruise*.409 && p.speed<=p.cruise*1.601);
}
function contracts(){
  seed=115;
  const standard = new Dogfight();
  assert.equal(standard.goal,12);
  assert.equal(standard.duration,180);
  assert.equal(standard.difficulty,'normal');
  for(const dt of [0,-1,NaN,Infinity]) standard.step(dt);
  assert.equal(standard.time,0);
  const fallback = new Dogfight({goal:0,duration:-1,difficulty:'constructor'});
  assert.equal(fallback.goal,12);
  assert.equal(fallback.duration,180);
  assert.equal(fallback.difficulty,'normal');
  const drill = new Dogfight({training:true,duration:1,pilots:ChalkPilots.roll()});
  assert.deepEqual(drill.planes,[drill.player]);
  assert.equal(drill.player.target,-1);
  assert.equal(drill.duration,Infinity);
  let returned=0;
  for(let i=0;i<2000;i++){
    drill.step(.1,{climb:Math.sin(i*.047),boost:i%45>10,fire:true});
    validate(drill.player);
    if(drill.player.returning) returned++;
  }
  assert(returned>0 && returned<1000);
  assert(Math.abs(drill.time-200)<1e-7);
  assert.equal(drill.winner,null);
  assert.deepEqual(drill.events,[]);
  assert.deepEqual(drill.bullets,[]);
  assert.deepEqual(drill.score,[0,0]);
  for(const [score,winner] of [[[0,0],2],[[3,2],0],[[1,4],1]]){
    const sim = new Dogfight({duration:.115,goal:5});
    sim.score=score;
    sim.step(.1);
    assert.equal(sim.winner,null);
    sim.step(.1);
    assert.equal(sim.time,.115);
    assert.equal(sim.winner,winner);
    sim.step(1);
    assert.equal(sim.time,.115);
  }
  // Force a timeout at both official lengths on exact and uneven frames.
  for(const [goal, duration,dt] of [[6,90,.01],[12,180,.067]]){
    const sim = new Dogfight({goal,duration,pilots:ChalkPilots.roll()});
    sim.planes.forEach(p=>p.shield=duration+1);
    const tied=goal===6;
    if(!tied)sim.score=[1,2];
    const frames=Math.ceil(duration/dt);
    for(let i=1;i<frames;i++){
      sim.step(dt);
      assert.equal(sim.winner,null);
    }
    sim.step(dt);
    assert.equal(sim.time,duration);
    assert.equal(sim.winner,tied?2:1);
    const frozen=sim.player.z;
    sim.step(.2,{turn:1,boost:true});
    assert.equal(sim.time,duration);
    assert.equal(sim.player.z,frozen);
  }
  console.log('Settings, 90/180s time limits, ties and 200-second solo flight passed');
}
function refitTests(){
  seed=292;
  const original={hp:113,speed:91,rate:4.3,ports:[[0,8]]};
  const redraw={hp:29,speed:57,rate:6.8,ports:[[0,7],[-2,4],[2,4]]};
  const sim=new Dogfight(original), p=sim.player;
  sim.step(.13,{turn:.55,climb:.4,boost:true,throttle:.84,fire:true});
  sim.score=[3,1];
  Object.assign(p,{hp:36,kills:2,deaths:1});
  const before=structuredClone(sim), fresh=new Dogfight(redraw).player;
  const firstShot=sim.bullets[0];
  assert(firstShot);
  assert(sim.refit(redraw));
  assert.equal(sim.player,p);
  assert.equal(sim.planes[0],p);
  assert.equal(sim.bullets[0],firstShot);
  for(const key of ['score','events','time','bullets','winner','goal','difficulty','duration']){
    assert.deepEqual(sim[key],before[key]);
  }
  assert.deepEqual(sim.planes.slice(1),before.planes.slice(1));
  for(const key of ['x','y','z','yaw','roll','pitch','yawRate','cooldown','life','kills','deaths',
    'boosting','throttle','dead','respawn','shield','returning'])assert.equal(p[key],before.player[key]);
  for(const key of ['maxHp','agility','cruise','ports','rate','inertia','tendency'])assert.deepEqual(p[key],fresh[key]);
  for(const key of ['speed','vx','vy','vz'])assert(Math.abs(p[key]/p.cruise-before.player[key]/before.player.cruise)<1e-12);
  assert.equal(p.hp,10);
  // No health gained through repeated fractional conversions, even after taking damage.
  for(let i=0;i<500;i++){
    sim.refit(original);
    assert.equal(p.hp,36);
    sim.refit({...redraw,hp:26+(i%175)});
  }
  sim.refit(redraw);
  p.hp-=4;
  sim.refit(original);
  assert.equal(p.hp,Math.ceil(36-4*113/29));
  assert(Math.abs((p.hp-p.hpRounding)/113-(36/113-4/29))<1e-10);
  sim.refit(redraw);
  const oldCount=sim.bullets.length;
  sim.step(.15,{fire:true});
  assert.equal(sim.bullets.length,oldCount+redraw.ports.length);
  Object.assign(p,{dead:true,hp:0,respawn:1.5});
  sim.refit(original);
  assert.equal(p.hp,0);
  assert(p.dead);
  assert.equal(p.respawn,1.5);
  sim.step(1.5);
  assert.equal(p.hp,original.hp);
  assert.equal(p.hpRounding,0);
  assert(!p.dead);
  p.hp=1;
  sim.refit(redraw);
  assert.equal(p.hp,1);
  sim.refit(original);
  assert.equal(p.hp,1);
  const training=new Dogfight({training:true,...original});
  assert.equal(training.refit(redraw),false);
  assert.equal(training.player.maxHp,original.hp);
  sim.winner=0;
  assert.equal(sim.refit(redraw),false);
  assert.equal(p.maxHp,original.hp);
  console.log('Mid-flight redraw, repeated health conversion and respawn passed');
}
const clamp=x=>Math.max(-1,Math.min(1,x));
// Synthetic pilot extremes for engine stress tests. 'ideal' is a test-only
// perfect pilot. The actual player controls are exercised in assists.cjs.
function controls(mode){
  let focus=null;
  return sim=>{
    if(mode==='idle') return {};
    const p=sim.player,t=sim.time;
    let active, best, cost=Infinity, lock, error=.24;
    for(const q of sim.planes){
      if(!q.team||q.dead)continue;
      const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,a=Math.atan2(x,z)-p.yaw;
      const d=Math.hypot(x,y,z),bearing=Math.atan2(Math.sin(a),Math.cos(a));
      const pitch=Math.atan2(y,Math.hypot(x,z)),e=Math.hypot(bearing*Math.cos(pitch),pitch-p.pitch);
      const c=d+330*e+(q.shield>0?230:0)-(focus===q?250:0);
      if(c<cost){ best={q,bearing,pitch,d,e}; cost=c; }
      if(q===focus && d<1050)active={q,bearing,pitch,d,e};
      if(d<642 && e<error && lock!==focus){error=e;lock=q}
    }
    active=active||best;
    if(!active)return {};
    focus=active.d<60&&active.e>1.4? null:active.q;
    const turn=clamp(active.bearing*2.65), climb=clamp(active.pitch/.67);
    if(mode==='ideal')return {turn,climb,lock,fire:!!lock};
    const steer=Math.cos(t*1.35)<.43;
    return {turn:steer?clamp(turn+.17*Math.sin(1.7*t)):0,climb:steer?clamp(climb+.13*Math.sin(1.33*t)):0,
      fire:!!lock&&Math.cos(2.8*t)<.35,lock,boost:Math.sin(2.12*t)>.6,brake:Math.cos(.8*t)>.9,throttle:.92};
  };
}
function play(i,mode,difficulty){
  // Draw the same designs for every difficulty and control style.
  seed=(47771 + i*131)>>>0;
  const pilots=ChalkPilots.roll();
  const preset = [
    {hp:68,speed:90,rate:3.6,ports:[[0,8],[-4,2],[4,2],[-7,1],[7,1]]},
    {hp:108,speed:67,rate:5.4,ports:[[0,4]]},
    {hp:97,speed:78,rate:4.5,ports:[[0,4],[-5,1],[5,1]]}
  ][i%3];
  const sim = new Dogfight({...preset, pilots, difficulty, ...(i%2?{goal:6,duration:90}:{})});
  assert.equal(sim.planes.length,10);
  assert.equal(sim.difficulty,difficulty);
  for(const p of sim.planes.slice(1)){
    const draft=pilots[p.id];
    assert.equal(p.design,draft);
    assert.equal(p.maxHp,draft.hp);
    assert.equal(p.agility,draft.agility);
    assert.equal(p.cruise,draft.speed*.75);
    assert.equal(p.rate,draft.rate);
    assert.equal(p.ports,draft.ports);
  }
  const input=controls(mode);
  const dt=[.01,.04,1/60,.064][i%4];
  let score=0,crashes=[0,0];
  for(let n=0;n<=Math.ceil(sim.duration/dt)&&sim.winner===null;n++){
    sim.step(dt,input(sim));
    if(n%11===0)sim.planes.forEach(validate);
    for(const e of sim.events){
      if(e.type==='kill')score++;
      if(e.type==='crash')crashes[sim.planes[e.target].team]++;
      if(e.type==='kill'||e.type==='hit') assert.notEqual(sim.planes[e.actor].team,sim.planes[e.target].team);
    }
    sim.events.length=0;
  }
  assert.equal(score,sim.score[0]+sim.score[1]);
  for(let team=0;team<2;team++){
    const roster=sim.planes.filter(p=>p.team===team);
    assert.equal(roster.reduce((n,p)=>n+p.kills,0),sim.score[team]);
    assert.equal(roster.reduce((n,p)=>n+p.deaths,0),sim.score[1-team]+crashes[team]);
  }
  assert(sim.time<=sim.duration);
  assert(sim.time===sim.duration||Math.max(...sim.score)===sim.goal);
  assert.equal(sim.winner,sim.score[0]===sim.score[1]?2:sim.score[0]>sim.score[1]?0:1);
  const time=sim.time;
  sim.step(1,input(sim));
  assert.equal(sim.time,time);
  return {win:sim.winner===0,draw:sim.winner===2,goal:sim.goal,time,kills:sim.player.kills,deaths:sim.player.deaths};
}
try {
  contracts();
  refitTests();
  const results=[];
  for(const difficulty of levels) for(const mode of ['idle','mixed','ideal']){
    const games=Array.from({length:count},(_,i)=>play(i,mode,difficulty));
    const avg=(k,list=games)=>list.length?+(list.reduce((n,g)=>n+Number(g[k]),0)/list.length).toFixed(2):'-';
    results.push({difficulty,mode,games:count,wins:games.filter(g=>g.win).length,draws:games.filter(g=>g.draw).length,
      kills:avg('kills'),deaths:avg('deaths'),short:avg('time',games.filter(g=>g.goal===6)),standard:avg('time',games.filter(g=>g.goal===12))});
  }
  console.table(results);
} finally { Math.random=rand; }
