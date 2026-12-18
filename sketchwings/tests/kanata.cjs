'use strict';
// Run node tests/kanata.cjs. Use the deployed GIS files, without a GPU.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(require.resolve('../'+f));
globalThis.basis??=vm.runInThisContext(read('aircraft.js')+'\nbasis');
for(const f of ['dogfight','online-state','naval','rescue'])require('../'+f+'.js');
vm.runInThisContext(read('kanata.js').toString().replace('return {load,render','return {init(h,w,b){relief=h;water=w;prepare(b)},load,render'));
const blocks=read('kanata/blocks.bin');
Kanata.init(read('kanata/relief.bin'),read('kanata/water.bin'),blocks);
const x=blocks.readInt16LE(),z=blocks.readInt16LE(2);
assert.equal(Kanata.impact(x,Kanata.elevation(x,z)+2,z),'Building');
assert.equal(Kanata.impact(0,0,0),'Ground');
assert.equal(Kanata.impact(4000,0,8000),'Water');
for(const a of [-9999,9999])for(const b of [-9999,9999])assert(Number.isFinite(Kanata.elevation(a,b)));
const make=()=>Object.assign(new Dogfight(),{kanata:true,surface:Kanata.impact});
const sim=make(),guest=make();
NavalFleet.configure(sim,3,true);assert(!sim.fleet);
Object.assign(sim.player,{x:9800,z:-9810,y:240,yaw:Math.PI/2,vx:100});
sim.fly(sim.player,1/60,{});assert(sim.player.returning);
let snapshot=OnlineState.pack(sim);
assert(OnlineState.receive(guest,snapshot,0));
assert(!OnlineState.receive(new Dogfight(),snapshot,0));
OnlineState.smooth(guest,.016);assert(guest.player.x>9700);
snapshot.planes[0][0]=100001;assert(!OnlineState.receive(guest,snapshot,0));
Object.assign(sim.player,{x:20,z:20,y:Kanata.elevation(20,20)+1});
sim.fly(sim.player,1/60,{});assert(sim.player.dead);
console.log('Kanata relief, water, building, crash, return and guest bounds passed');
const names=[];
const ctx=new Proxy({measureText:s=>({width:s.length*6}),fillText:s=>names.push(s)},{get:(o,k)=>o[k]||(()=>{})});
for(const radius of [64,90,120])for(let i=0;i<24;i++){
  const yaw=i*Math.PI/12,c=Math.cos(yaw),s=Math.sin(yaw);
  names.length=0;
  Kanata.landmarks(ctx,p=>({x:(c*p.x-s*p.z)*radius/15000,y:-(s*p.x+c*p.z)*radius/15000}),radius,true);
  assert.deepEqual(names,['SLPS','EOM','Walmart','CTC']);
}
names.length=0;
Kanata.landmarks(ctx,(x,y,z)=>({x:250+x/4,y:230-z/12,d:1000}),0,false,{x:0,z:0},1100,700);
assert(names.some(s=>s.startsWith('SLPS '))&&names.some(s=>s.startsWith('EOM '))&&names.some(s=>s.startsWith('Walmart ')));
console.log('Kanata labels passed for 24 headings and flight distances');
