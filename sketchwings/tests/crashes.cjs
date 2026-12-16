const assert=require('node:assert/strict'),vm=require('node:vm');
for(const f of ['dogfight','harbour','coast','online-state'])vm.runInThisContext(require('fs').readFileSync(require('node:path').join(__dirname,'..',f+'.js'),'utf8'));
const sea=drawCoast.impact,city=Harbour.impact;
for (const [fn,x,z,y,want] of [[city,0,0,2,'Water'],[city,275,0,2,'Ground'],[city,344,12,10,'Building'],[city,0,-30,17,'Bridge'],[city,0,-30,7,null],[sea,0,0,2,'Water'],[sea,-323,-80,10,'Ground'],[sea,0,-120,13,'Bridge']]){
 assert.equal(fn(x,y,z,2.5),want);console.log(x,z,want)
}
const w=new Dogfight(),p=w.player;
w.surface=city;w.planes.forEach(q=>q.human=true);
Object.assign(p,{x:0,y:150,z:-450,yaw:0,pitch:-.65});
for(let i=0;i<240&&!p.dead;i++)w.step(1/60,{climb:-1,boost:true});
assert(p.dead);assert.equal(p.down.cause,'Water');assert.deepEqual(w.score,[0,0]);assert.equal(p.kills,0);assert.equal(p.deaths,1);
const guest=new Dogfight();assert(OnlineState.receive(guest,OnlineState.pack(w),5));assert(guest.planes.some(q=>q.down?.crash));console.log('guest crash received');
w.step(3);assert(!p.dead);assert(p.y>90);assert.equal(p.deaths,1);
const tr=new Dogfight({training:true});tr.surface=city;tr.step(6,{climb:-1});assert(tr.player.y>=90&&!tr.player.dead);
console.log('respawn, score, training OK')
for(const [surface,x,y,z,cause] of [[city,344,8,12,'Building'],[sea,-323,8,-80,'Ground'],[city,0,17,-30,'Bridge']]){
 const sim=new Dogfight();sim.surface=surface;
 const bot=sim.planes[5];Object.assign(bot,{x,y,z});
 sim.fly(bot,1/60,{});
 assert.equal(bot.down.cause,cause);assert(bot.dead);assert.deepEqual(sim.score,[0,0]);
}
console.log('AI crashes OK')