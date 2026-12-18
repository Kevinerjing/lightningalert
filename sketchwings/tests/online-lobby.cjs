// One JS context per browser, one virtual clock. No network or real timers.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
// Aircraft pose math is a browser global used by collision checks.
globalThis.basis=require('node:vm').runInThisContext(require('node:fs').readFileSync(require.resolve('../aircraft.js'),'utf8')+'\nbasis');
require('../naval.js');
require('../sea-roles.js');
require('../dogfight.js');
require('../chalkpilots.js');
require('../online-state.js');
const source=new vm.Script(fs.readFileSync(require.resolve('../online.js'),'utf8'),{filename:'online.js'});
let time=0,seed=0;
const peers=new Map(),jobs=new Set();
const pipes=new Set();
let direct=0;
class TabChannel {
  constructor(name){this.name=name;pipes.add(this)}
  postMessage(data){
    for(const target of pipes)if(target!==this&&target.name===this.name)
      schedule(()=>{if(pipes.has(target))target.onmessage?.({data})})
  }
  close(){pipes.delete(this)}
}
function schedule(run,delay=0,repeat=0){
  const job={run,at:time+delay,repeat};jobs.add(job);return job
}
function advance(ms=0){
  const end=time+ms;
  for(;;){
    const next=[...jobs].sort((a,b)=>a.at-b.at)[0];
    if(!next||next.at>end)break;
    time=next.at;
    if(next.repeat)next.at+=next.repeat;else jobs.delete(next);
    next.run()
  }
  time=end
}
class Peer extends EventEmitter {
  constructor(id){
    super();this.id=id;this.links=[];
    schedule(()=>{
      if(this.destroyed)return;
      if(peers.has(id))return this.emit('error',{type:'unavailable-id'});
      peers.set(id,this);this.emit('open',id)
    })
  }
  connect(id,opts){
    direct++;
    const host=peers.get(id);assert(host&&opts.reliable);
    const pair=[this,host].map(p=>{
      const link=Object.assign(new EventEmitter(),opts,{open:true});
      p.links.push(link);return link
    });
    for(const [i,c] of pair.entries()){
      c.send=data=>schedule(()=>{if(c.open)pair[1-i].emit('data',data)});
      c.close=()=>{
        if(!c.open)return;
        for(const end of pair){end.open=false;schedule(()=>end.emit('close'))}
      }
    }
    schedule(()=>{host.emit('connection',pair[1]);pair[0].emit('open')});
    return pair[0]
  }
  destroy(){
    this.destroyed=true;
    if(peers.get(this.id)===this)peers.delete(this.id);
    for(const link of this.links)link.close()
  }
}
const noop=()=>{},clear=job=>jobs.delete(job);
const codes=new Map();
async function pilot(name,room,BroadcastChannel,options={},expected){
  let failure;
  const tab=vm.createContext({
    Kanata:{ready:!options.cold,async load(){this.ready=true}},
    Missiles:{current:{code:'a'},decode:()=>({code:'a'})},PilotLog:{badgeCode:noop,rankName:noop},Peer,Dogfight,OnlineState,SeaRoles,NavalFleet,ChalkPilots,BroadcastChannel,window:{addEventListener:noop},
    crypto:{getRandomValues:a=>a.map(()=>++seed + Math.floor(seed/32))},performance:{now:()=>time},
    setTimeout:schedule,setInterval:(run,ms)=>schedule(run,ms,ms),clearTimeout:clear,clearInterval:clear,
    OnlineUI:{status:noop,playing:noop,hide:noop,count:noop,host:(enabled,pin)=>{if(enabled)codes.set(name,pin)},error:message=>{failure=message}},
    OnlinePlanes:{pack:()=>({lines:[],col:1,engines:[]}),decode:(skin,id)=>({id})},
    blueprint:{hp:95,speed:65,rate:4.5}
  });
  source.runInContext(tab);
  const game=tab.Online;
  game.setup({map:()=>options.map||0,fleetEnabled:()=>options.fleetEnabled===true,subEnabled:()=>options.subEnabled===true,role:()=>options.role||'pilot',prepare:()=>({ports:[[0,8]]}),note:noop,start:(world,map)=>{
    NavalFleet.configure(world,map,world.fleetEnabled);
    if(world.fleet){SeaRoles.configure(world,world.subEnabled);if(world.time<.1&&world.roleRequest!=='pilot'&&!SeaRoles.vessel(world,0))SeaRoles.assign(world,0,world.roleRequest)}
  }});
  await game.join(name,room,options);advance();if(!game.active&&BroadcastChannel)advance(350);
  if(options.cold){await new Promise(resolve=>setImmediate(resolve));advance(160)}
  if(expected){assert.match(failure,expected);assert(!game.active);return}
  assert(!failure,failure);assert(game.active);return game
}
const humans=game=>game.world.planes.filter(p=>p.human).length;
(async()=>{
  const k1=await pilot('North','KANATA',null,{map:3,fleetEnabled:true});
  const k2=await pilot('South','KANATA',null,{cold:true});
  assert(k1.world.kanata&&k2.world.kanata&&!k1.world.fleet&&!k2.world.fleet);
  assert.equal(humans(k2),2);
  k2.stop();k1.stop();
  // Two anonymous quick matches share one arena. Private codes stay separate.
  const host=await pilot('Lark'),guest=await pilot('Piper');
  assert(host.hosting&&!guest.hosting);
  assert.equal(humans(host),2);assert.equal(humans(guest),2);
  assert.equal(guest.world.player.name,'Piper');
  const seat=host.world.planes.find(p=>p.name==='Piper');
  assert.equal(seat.team,1);
  const blue=await pilot('Lark','ABC'),red=await pilot('Lark','ABC'),other=await pilot('Sky','XYZ');
  assert(blue.hosting&&!red.hosting&&other.hosting);
  assert.equal(red.world.player.name,'Lark 2');
  assert.equal(humans(blue),2);assert.equal(humans(other),1);
  assert.equal(humans(host),2);
  // A guest command must reach the host and return in an authoritative frame.
  guest.update({turn:1,boost:true},.016);advance(160);
  assert(seat.roll>0&&seat.boosting&&guest.world.player.boosting);
  assert(guest.world.time>0&&guest.world.time<=host.world.time);
  guest.stop();advance(100);
  assert.equal(humans(host),1);assert(!seat.human&&seat.design);
  const replacement=await pilot('Robin');
  assert(!replacement.hosting&&seat.human&&seat.name==='Robin');
  // A full public room starts the next quick match without disturbing this one.
  const extra=[];
  for(let i=0;i<8;i++)extra.push(await pilot('Pilot '+i));
  assert.equal(humans(host),10);
  const overflow=await pilot('Next');
  assert(overflow.hosting&&humans(overflow)===1);
  const tabs=await pilot('One','TABS',TabChannel),before=direct;
  const local=await pilot('Two','TABS',TabChannel);
  assert.equal(direct,before);assert.equal(humans(local),2);
  const remote=await pilot('Three','TABS');
  assert.equal(direct,before+1);assert.equal(humans(tabs),3);
  local.stop();advance(100);assert.equal(humans(remote),2);
  remote.stop();advance(100);assert.equal(humans(tabs),1);
  tabs.stop();advance(100);assert.equal(pipes.size,0);
  const external=await pilot('Guest','XYZ',TabChannel);
  assert.equal(direct,before+2);assert.equal(humans(external),2);
  external.stop();advance(100);assert.equal(pipes.size,0);
  const target=blue.presence.listing.seed;
  assert.equal(blue.presence.listing.locked,false);
  red.toggleLock();assert.equal(blue.presence.listing.locked,false);
  blue.toggleLock();advance();
  const pin=codes.get('Lark');
  assert.equal(pin.length,6);assert.equal(blue.presence.listing.locked,true);
  assert(!JSON.stringify(blue.presence).includes(pin));
  await pilot('Blocked','ABC',null,{target},/locked/);
  await pilot('Bad','ABC',null,{pin:'WRONG'},/locked/);
  await pilot('Stale','ABC',null,{target:target+1},/ended/);
  const invited=await pilot('Invited','ABC',null,{target,pin});
  assert.equal(humans(blue),3);
  blue.toggleLock();advance();
  const open=await pilot('Open','ABC',null,{target});
  assert.equal(humans(blue),4);
  open.stop();invited.stop();advance(100);
  blue.toggleLock();advance();
  await pilot('Old','ABC',null,{pin},/locked/);
  blue.stop();advance(1600);
  assert(red.presence.listing.locked);
  assert(red.hosting&&humans(red)===1&&red.world.player.name==='Lark 2');
  for(const game of [...extra,replacement,host,other,red,overflow])game.stop();
  advance(1000);
  const first=await pilot('First');
  first.toggleLock();
  const second=await pilot('Second');
  assert.equal(second.presence.room,'2');
  const exact=await pilot('Third','',null,{target:second.presence.listing.seed,index:2});
  assert.equal(humans(second),2);
  exact.stop();second.stop();first.stop();advance(1000);
  assert.equal(peers.size,0);assert.equal(jobs.size,0);
  // Team sizes separate quick queues, and private room guests inherit host size.
  for(let n=1;n<=5;n++){
    const h=await pilot('Host '+n,'',null,{teamSize:n});
    assert.equal(h.world.teamSize,n);assert.equal(h.world.planes.filter(p=>p.active&&!p.dead).length,2*n);
    const g=await pilot('Guest '+n,'',null,{teamSize:n});
    assert(!g.hosting);assert.equal(g.world.teamSize,n);
    const friends=await pilot('Friend '+n,'SIZE'+n,null,{teamSize:n});
    const visitor=await pilot('Visitor '+n,'SIZE'+n,null,{teamSize:5});
    assert.equal(visitor.world.teamSize,n);
    if(n===1){await pilot('Full','SIZE1',null,{},/full/);const extra=await pilot('Overflow','',null,{teamSize:n});assert(extra.hosting);assert.equal(extra.presence.room,'1-2');extra.stop()}
    h.stop();g.stop();friends.stop();visitor.stop();advance(1000);
  }
  assert.equal(peers.size,0);assert.equal(jobs.size,0);
  // Host setting always wins, including after transfer of authority.
  for(const enabled of [false,true]){
    const room=enabled?'FLEETON':'FLEETOFF';
    const host=await pilot('Fleet host',room,null,{teamSize:1,fleetEnabled:enabled});
    const guest=await pilot('Fleet guest',room,null,{teamSize:1,fleetEnabled:!enabled});
    assert.equal(!!host.world.fleet,enabled);
    assert.equal(!!guest.world.fleet,enabled);
    assert.equal(guest.world.fleetEnabled,enabled);
    if(enabled)assert(guest.world.fleet.readyAt>guest.world.time);
    else assert(guest.world.player.y>100);
    host.stop();advance(1600);
    assert(guest.hosting);assert.equal(!!guest.world.fleet,enabled);
    guest.stop();advance(1000);
  }
  assert.equal(peers.size,0);assert.equal(jobs.size,0);
  const captain=await pilot('Captain','MIXED',null,{fleetEnabled:true,subEnabled:true,role:'ship',teamSize:2});
  const diver=await pilot('Diver','MIXED',null,{fleetEnabled:true,subEnabled:true,role:'sub',teamSize:2});
  const flyer=await pilot('Flyer','MIXED',null,{role:'pilot',teamSize:2});
  assert.equal(SeaRoles.role(captain.world,0),'ship');assert.equal(SeaRoles.role(diver.world,0),'sub');assert.equal(SeaRoles.role(flyer.world,0),'pilot');
  const owned=SeaRoles.vessel(diver.world,0),depth=owned.y;
  diver.update({climb:-1,throttle:1},.016);advance(200);
  assert(SeaRoles.vessel(diver.world,0).y<depth);
  flyer.stop();advance(100);captain.stop();advance(1700);
  assert(diver.hosting);assert.equal(SeaRoles.role(diver.world,0),'sub');
  diver.stop();advance(1000);
  const helmHost=await pilot('Helm host','ASTERN',null,{fleetEnabled:true,teamSize:1});
  const helmGuest=await pilot('Helm guest','ASTERN',null,{fleetEnabled:true,role:'ship',teamSize:1});
  const helmSeat=helmHost.world.planes.find(p=>p.name==='Helm guest').id;
  for(let i=0;i<100;i++){helmGuest.update({throttle:-1,turn:0,aim:[0,.3]},.033);advance(33)}
  assert(SeaRoles.vessel(helmHost.world,helmSeat).speed< -1,'host discarded guest reverse command');
  assert(SeaRoles.vessel(helmGuest.world,0).speed< -1,'guest did not receive signed speed');
  // Verify the actual guest packet reaches the host with near-vertical AA aim.
  const hsv=SeaRoles.vessel(helmHost.world,helmSeat);
  helmHost.world.time=helmHost.world.fleet.readyAt+1;hsv.aa=0;
  for(let i=0;i<4;i++){helmGuest.update({throttle:0,fire:true,missile:true,aim:[0,1.54]},.033);advance(33)}
  const high=helmHost.world.fleet.rounds.find(r=>r.source===hsv.id&&r.kind===1&&r.target===-1);
  assert(high&&high.to[1]-high.from[1]>349,'host clipped guests overhead AA aim');
  // Assisted aim distances are transmitted separately, validated by the host,
  // and still produce ordinary free-moving rounds rather than locked shots.
  helmGuest.update({throttle:0,fire:false,missile:true},.033);advance(120);
  hsv.aa=0;helmHost.world.fleet.rounds=[];
  for(let i=0;i<4;i++){helmGuest.update({throttle:0,fire:true,missile:true,aim:[0,.2],aimRange:110},.033);advance(33)}
  const short=helmHost.world.fleet.rounds.find(r=>r.source===hsv.id&&r.kind===1&&r.target===-1);
  assert(short&&Math.abs(Math.hypot(...short.to.map((p,i)=>p-short.from[i]))-110)<.001,'host dropped guest focus distance');
  helmGuest.update({throttle:0,fire:false,missile:true},.033);advance(120);
  hsv.aa=0;helmHost.world.fleet.rounds=[];
  for(let i=0;i<4;i++){helmGuest.update({throttle:0,fire:true,missile:true,aim:[0,.2],aimRange:9999},.033);advance(33)}
  const clamped=helmHost.world.fleet.rounds.find(r=>r.source===hsv.id&&r.kind===1&&r.target===-1);
  assert(clamped&&Math.hypot(...clamped.to.map((p,i)=>p-clamped.from[i]))<=350.001,'host accepted out-of-range shot');
  helmGuest.stop();helmHost.stop();advance(1000);
  const plain=await pilot('Plain','PLAIN',null,{fleetEnabled:false});
  await pilot('Unavailable','PLAIN',null,{role:'sub'},/unavailable/);plain.stop();advance(1000);
  assert.equal(peers.size,0);assert.equal(jobs.size,0);
  console.log('Lobby passed: quick match, private rooms, host/guest controls, AI backfill, overflow, host fleet setting, mixed role seat ownership and host recovery.')
})().catch(err=>{console.error(err);process.exitCode=1});

