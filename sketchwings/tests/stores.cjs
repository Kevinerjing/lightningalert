'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
global.read=(k,d)=>d;
for(const f of ['missiles','dogfight','online-state'])require('../'+f+'.js');
const src=fs.readFileSync(require.resolve('../online.js'),'utf8');
const {wire,build}=vm.runInNewContext(src.replace('return {flare,toggleLock','return {wire,build,flare,toggleLock'),{window:{addEventListener(){}},ArrayBuffer,DataView});
const rails=[[-6,-1,0],[6,-1,0],[-4,-1.2,1],[4,-1.2,1]];
const guns=[[-1,-.4,7],[1,-.4,7]],ports=[[0,10],...rails.map(([x,y,z])=>[x,z])];
const config=build({ports,armament:{rails,guns},hp:92,speed:60,rate:4.5});
assert(config.armament);
for(const invalid of [[],[[0,0,Infinity]],[[1,9,1]],[[2,1]],Array(7).fill([0,0,0])]){
 assert(!build({ports,armament:{guns,rails:invalid}}))
}
const world=new Dogfight(config),guest=new Dogfight(config),index=7;
world.setHuman(index,'Test',config);
const p=world.planes[index],art=Missiles.current;
p.missile=guest.player.missile=art;
Object.assign(p,{x:0,y:130,z:0,yaw:0,pitch:0,roll:0,shield:0});
const relative=b=>[b.x,b.y-130,b.z].map(v=>+v.toFixed(4));
let prev=null;
for(let i=0;i<12;i++){
 world.time+=.1;world.events=[];world.bullets=[];
 world.volley(p,null,art);
 assert.equal(world.bullets.length,1);
 assert.deepEqual(relative(world.bullets[0]),rails[i%4]);
 assert.equal(p.missileWait,art.reload);
 const state=OnlineState.pack(world,true),legacy=OnlineState.pack(world);
 assert.equal(state.planes[index].length,legacy.planes[index].length);
 assert(legacy.planes[index][20]<32);
 const msg=wire.decode(wire.encode(state,i,prev?.state),prev);
 assert(msg,"wire "+i);assert(OnlineState.receive(guest,msg.state,index),"receive "+i);
 assert.equal(guest.player.mount,i%4+1);prev=msg;
}
world.bullets=[];world.volley(p,null);
assert.equal(world.bullets.length,ports.length);
world.bullets.forEach((b,i)=>assert.deepEqual(relative(b),guns[i%2]));
assert.equal(p.cooldown,1/p.rate);
p.roll=Math.PI/2;
world.bullets=[];world.volley(p,null,art);
assert.deepEqual(relative(world.bullets[0]),[-1,6,0]);
world.place(p,false);assert.equal(p.mount,0);
console.log('Stores: twelve releases, both muzzles, roll, respawn, validation, legacy and remapped guest delta packets passed');
// A minute of ten occupied aircraft, each using the same four rails.
// Compare encoded packet cost with and without the negotiated slot bits.
const game=new Dogfight(config),commands=[],peers=[];
for(let id=0;id<10;id++){
 game.setHuman(id,'Player'+id,config);
 game.planes[id].missile=art;
 commands[id]={turn:.25,climb:0,throttle:.65,fire:true,missile:false};
 if(id)peers.push(new Dogfight(config))
}
let baseline=0,actual=0,base=null,packet=null,last=null,count=0;
for(let i=1;i<=3600;i++){
 for(let j=0;j<10;j++)commands[j].missile=(i+j*17)%123===0;
 game.step(1/60,commands);
 if(i%4)continue;
 const plain=OnlineState.pack(game),updated=OnlineState.pack(game,true);
 game.events=[];
 const fresh=count%30===0,seq=count++&255;
 baseline+=wire.encode(plain,seq,fresh?null:base).byteLength;
 const bytes=wire.encode(updated,seq,fresh?null:packet);actual+=bytes.byteLength;
 last=wire.decode(bytes,last);
 peers.forEach((peer,j)=>{
   assert(OnlineState.receive(peer,last.state,j+1));
   const host=game.planes[j+1];
   if(host.missileWait>.001)assert.equal(peer.player.mount,host.mount)
 });
 base=plain;packet=updated;
}
assert.equal(count,900);assert(actual<baseline*1.005);
console.log('10 aircraft, 8100 guest updates, additional slot bandwidth',((actual/baseline-1)*100).toFixed(4)+'%');
