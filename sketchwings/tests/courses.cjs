'use strict'
const assert=require('node:assert/strict');
require('../courses.js');require('../dogfight.js');
const data=new Map();global.read=(k,d)=>data.get(k)||d;global.save=(k,v)=>{data.set(k,v);return true};
let tests=0;
for (const id of [0,1,2])for(const speed of [23,65,90,110])for(const dt of [.04,.01,.135,.0167]){
  const sim=new Dogfight({speed,training:true}),p=sim.player,c=new Course(id,p);
  for(let i=0;!c.complete&&sim.time<75;i++){
    sim.step(dt,c.guide(p));c.tick(p,sim.time)
  }
  assert.ok(c.complete,'course '+id+', speed '+speed+', dt '+dt+' stuck at '+c.count);
  assert.equal(c.star,1);assert.equal(data.size,0);
  tests++
}
for(const id of [0,1,2]){
  const sim=new Dogfight({training:true}),p=sim.player;
  const run=new Course(id,p),far=run.rings[1];
  run.tick({...p,x:700},.05);run.tick({...p,x:700,z:far.z},.1);assert.equal(run.count,0);
  let t=.1;
  for(const gate of run.rings){
    t+=1.3;
    run.tick({...p,x:gate.x,z:gate.z,y:gate.y},t)
  }
  assert.ok(run.complete);assert.equal(run.star,3);assert.ok(run.personal);
  const saved=Course.record(id);
  assert.equal(saved.split.length,run.count);
  const next=new Course(id,p);next.tick(p,1);
  assert.ok(Number.isFinite(next.ghost().x));
  let slow=0;
  for(const gate of next.rings){
    slow+=12;
    next.tick({...p,x:gate.x,z:gate.z,y:gate.y},slow)
  }
  assert.equal(next.star,2);assert.equal(next.personal,false);
  assert.equal(Course.record(id).t,saved.t);assert.equal(next.ghost(),undefined);
}
console.log(tests,'guided tests plus solo, missed rings, records and ghost replay passed')
