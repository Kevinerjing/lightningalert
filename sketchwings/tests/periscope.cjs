'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
require('../naval.js');require('../sea-roles.js');require('../dogfight.js');require('../online-state.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
const w=new Dogfight({teamSize:1});NavalFleet.configure(w,0,true);SeaRoles.configure(w,true);SeaRoles.assign(w,0,'sub');w.time=w.fleet.readyAt+1;
const v=SeaRoles.vessel(w,0);for(const o of [...w.fleet.ships,...w.fleet.subs])if(o!==v){o.hp=0;o.deadAt=w.time}
Object.assign(v,{x:0,z:-200,y:-18,yaw:0,speed:0,scope:0});
function tick(s,scope){for(let i=0;i<Math.round(s*60);i++){w.time+=1/60;SeaRoles.step(w,1/60,[{brake:true,scope}])}}
tick(3,true);assert.equal(v.scope,0);assert(SeaRoles.scopePose(v).y<0);
v.y=-12;tick(.4,true);assert(v.scope>0&&v.scope<1);tick(2,true);assert.equal(v.scope,1);assert(SeaRoles.scopePose(v).y>0);
const p=SeaRoles.pack(w.fleet);assert(SeaRoles.valid(p));assert(!SeaRoles.valid({...p,p:[2,0,0,0]}));assert(!SeaRoles.valid({...p,p:[0]}));
const f=NavalFleet.create();SeaRoles.unpack(f,p,0,x=>x);assert.equal(f.subs[0].scope,1);
const old={...p};delete old.p;assert(SeaRoles.valid(old));SeaRoles.unpack(f,old,0,x=>x);assert.equal(f.subs[0].scope,0);
tick(2,false);assert.equal(v.scope,0);assert(SeaRoles.scopePose(v).y<0);
tick(2,true);w.seaChart=drawCoast.chart();Object.assign(v,{x:0,z:w.seaChart.bridge[0][1],y:-12,scope:1});assert(SeaRoles.bridgeState(w,v).deck);tick(.1,true);assert.equal(v.scope,0);
console.log('Periscope: deep lockout, telescoping raise/lower, above-water lens, bridge safety, snapshot validation and backward compatibility passed.');
const w2=new Dogfight({teamSize:1});NavalFleet.configure(w2,0,true);SeaRoles.configure(w2,false);SeaRoles.assign(w2,0,'ship');w2.time=w2.fleet.readyAt+1;const ship=SeaRoles.vessel(w2,0);ship.next=0;ship.aa=0;
assert(NavalFleet.playerFire(w2,ship,false,[Math.PI/2,0]));assert.equal(w2.fleet.rounds[0].target,-1);assert(w2.fleet.rounds[0].to[0]>ship.x+500);
assert(NavalFleet.playerFire(w2,ship,true,[0,.45]));assert.equal(w2.fleet.rounds[1].target,-1);assert(w2.fleet.rounds[1].to[1]>ship.y+20 || w2.fleet.rounds[1].to[1]>100);
assert(NavalFleet.valid(NavalFleet.pack(w2.fleet)));
console.log('Manual game sight uses free-fire projectiles; both weapon modes serialize.');
