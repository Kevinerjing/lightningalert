'use strict';
// Same simulation and snapshots for both paths. No WebRTC framing or rendering.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
globalThis.basis=vm.runInThisContext(fs.readFileSync(require.resolve('../aircraft.js'),'utf8')+'\nbasis');
for(const file of ['rescue','dynamics','naval','sea-roles','dogfight','online-state'])require('../'+file+'.js');
const src=fs.readFileSync(require.resolve('../online.js'),'utf8');
const {wire,broadcast}=vm.runInNewContext(src.replace("catch{c.close()}","catch(e){throw e}").replace('return {flare,toggleLock','return {wire,broadcast,flare,toggleLock'),{window:{addEventListener(){}},ArrayBuffer,DataView});
let seed=42;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const make=n=>new Dogfight({teamSize:n/2,hp:95,speed:65,rate:5,ports:[[1,1],[-1,1]]});
const gis=process.argv.includes('--kanata');
if(gis)require('./kanata.cjs');
for(const mode of (gis?['air']:['air','fleet','mixed']))for(const n of (gis?[10]:[2,4,6,10])){
 const w=make(n),cmd=[],links=new Map(),s={links},bytes=[],times=[];
 if(gis){w.kanata=true;w.surface=Kanata.impact}
 Dynamics.configure(w,false,1,42);
 NavalFleet.configure(w,0,mode!=='air');SeaRoles.configure(w,true);
 let total=0,raw=0,frames=0;
 for(const p of w.planes)if(p.active){
   const id=p.id;
   assert(w.setHuman(id,'飞行员_'+id,{hp:95,speed:65,rate:5,ports:[[1,1],[-1,1]]}));
   if(mode==='mixed'&&id%5<2)assert(SeaRoles.assign(w,id,id%5?'sub':'ship'));
   cmd[id]={turn:.45,climb:0,fire:true,throttle:.6};
   if(gis){p.x+=8300;p.z-=8200}
   if(!id)continue;
   const guest=make(n);guest.kanata=gis;
   links.set(id,{open:true,compact:true,dataChannel:{bufferedAmount:0},send(data){
     assert(data instanceof ArrayBuffer);
     const msg=wire.decode(data,this.prev);
     assert(msg);
     if(expected&&(id===1||id===5))assert.equal(JSON.stringify(msg.state),expected);
     assert(OnlineState.receive(guest,msg.state,id),'invalid '+mode+' '+n+' '+w.time);
     this.prev=msg;total+=data.byteLength
   },close(){throw Error('send failed at '+w.time)}})
 }
 let expected;
 for(let i=1;i<=3600&&w.winner===null;i++){
   w.step(1/60,cmd);
   if(i%4&&w.winner===null)continue;
   const state=OnlineState.pack(w);w.events=[];
   expected=JSON.stringify(state);
   raw+=Buffer.byteLength(JSON.stringify({type:'world',state}))*(n-1);
   const before=total,start=performance.now();
   broadcast(s,state);times.push(performance.now()-start);frames++;
   bytes.push(total-before)
 }
 const rate=b=>+(8*b/w.time/1e6).toFixed(3);
 const p95=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.95)];
 console.log(mode,n,frames,rate(raw),'->',rate(total),'Mbps, p95',rate(p95(bytes)*frames),'ms incl. guest checks',p95(times).toFixed(2));
 assert(total<raw*.6);
 if(n===10)assert(rate(total)<3);
 assert.equal(wire.decode(new ArrayBuffer(1)),undefined);
 const frame=wire.encode(s.previous,12,s.previous);
 assert(!wire.decode(frame,{seq:10,state:s.previous}));
 assert(!wire.decode(frame.slice(0,-1),{seq:11,state:s.previous}));
 const c=links.values().next().value;
 expected=null;c.dataChannel.bufferedAmount=20000;broadcast(s,{...s.previous,t:w.time+.01});
 assert(!c.synced);c.dataChannel.bufferedAmount=6000;
 broadcast(s,{...s.previous,t:w.time+.015});assert(!c.synced);
 c.dataChannel.bufferedAmount=0;
 broadcast(s,{...s.previous,t:w.time+.02});assert(c.synced)
}

// The final score bypasses backpressure, including in mixed-version rooms.
const sent=[],links=new Map([true,false].map(compact=>[compact,{
 open:true,compact,dataChannel:{bufferedAmount:18000},send:data=>sent.push(data)
}]));
const state=OnlineState.pack(make(10));state.winner=1;
broadcast({links},state);
assert.equal(wire.decode(sent[0]).state.winner,1);
assert.equal(JSON.parse(sent[1]).state.winner,1);
