// The first browser in a room runs the match. Guests send only their controls.
// One physics clock owns AI, hits, respawns, team scores and the end of a round.
globalThis.Online=(()=>{
 'use strict';
 const protocol='sketchwings-v14',now=()=>performance.now();
 const validSize=n=>Number.isInteger(n)&&n>=1&&n<=5;
 const quickKey=s=>s.teamSize===5?String(s.index):s.teamSize+'-'+s.index;
 const seat=id=>Number.isInteger(id)&&id>=0&&id<10;
 const safeName=v=>typeof v==='string'&&/^[\p{L}\p{N} _-]{1,16}$/u.test(v)&&/[\p{L}\p{N}]/u.test(v);
 const number=(v,lo,hi,fallback=0)=>Number.isFinite(v)?Math.max(lo,Math.min(v,hi)):fallback;
 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 let hooks,session,loading;
 function library(){
   if(globalThis.Peer)return Promise.resolve();
   if(!loading)loading=new Promise((resolve,reject)=>{
     const tag=document.createElement('script');
     tag.src='vendor/peerjs-1.5.5.min.js';
     tag.onload=()=>globalThis.Peer?resolve():reject(Error('Unavailable'));
     tag.onerror=()=>{loading=null;tag.remove();reject(Error('Unavailable'))};
     document.head.append(tag)
   });
   return loading
 }
 // Versioned, lossless snapshots on ordered reliable channels. A delta refers
 // only to the previous broadcast. A newly joined or backlogged peer gets
 // a full frame before it rejoins the shared stream.
 const wire=(()=>{
   const keys='fleet launches dynamics rescues saved v teamSize t score winner planes downs bullets events c m s r u e p'.split(' ');
   const scratch=new DataView(new ArrayBuffer(48000));
   function encode(state,seq,base){
     let i=0;
     function byte(n){scratch.setUint8(i++,n)}
     function uint(n){while(n>=128){byte(n|128);n>>>=7}byte(n)}
     function write(v,old){
       if(v==null){byte(0);return}
       if(typeof v==='number'){
         const d=v-(Number.isInteger(old)?old:0);
         if(Number.isInteger(v)&&Math.abs(v)<=2147483647&&Math.abs(d)<268435456){
           uint(8+(d<0?-2*d-1:2*d));return
         }
         byte(1);scratch.setFloat64(i,v);i+=8;return
       }
       if(typeof v==='string'){
         if(v.length>64)throw Error('string');
         byte(2);byte(v.length);
         for(let j=0;j<v.length;j++)uint(v.charCodeAt(j));
         return
       }
       if(Array.isArray(v)){
         byte(3);uint(v.length);
         const prev=Array.isArray(old)?old:null;
         for(let j=0;j<v.length;){
           if(prev&&v[j]===prev[j]&&typeof v[j]!=='object'){
             const start=j++;
             while(j<v.length&&v[j]===prev[j]&&typeof v[j]!=='object')j++;
             byte(4);uint(j-start)
           }else{write(v[j],prev?.[j]);j++}
         }
         return
       }
       if(typeof v!=='object')throw Error('type');
       byte(5);
       for(const key of Object.keys(v)){
         if(v[key]===undefined)continue;
         const k=keys.indexOf(key);if(k<0)throw Error('field');
         byte(k);write(v[key],old?.[key])
       }
       byte(255)
     }
     byte(83);byte(base?1:0);byte(seq);write(state,base);
     return scratch.buffer.slice(0,i)
   }
   function decode(data,last){
     if(!data||data.byteLength>48000)return;
     try{
       const src=new DataView(data);
       let i=0,budget=12000;
       function byte(){return src.getUint8(i++)}
       function uint(){
         let n=0;
         for(let shift=0;shift<=28;shift+=7){
           const b=byte();n+=(b&127)*2**shift;if(b<128)return n
         }
         throw Error('integer')
       }
       function read(old,depth){
         if(depth>8||--budget<0)throw Error('size');
         const tag=uint();
         if(tag>=8){
           const d=tag-8;
           return (Number.isInteger(old)?old:0)+(d%2?-(d+1)/2:d/2)
         }
         if(tag===0)return null;
         if(tag===1){const n=src.getFloat64(i);i+=8;if(!Number.isFinite(n))throw Error('float');return n}
         if(tag===2){
           let s='',n=byte();if(n>64)throw Error('string');
           while(n--)s+=String.fromCharCode(uint());return s
         }
         if(tag===3){
           const a=[],n=uint(),prev=Array.isArray(old)?old:null;
           if(n>512)throw Error('array');
           while(a.length<n){
             if(src.getUint8(i)!==4){a.push(read(prev?.[a.length],depth+1));continue}
             i++;let count=uint();
             if(!count||!prev||a.length+count>Math.min(n,prev.length)||(budget-=count)<0)throw Error('run');
             while(count--){
               const v=prev[a.length];if(typeof v==='object')throw Error('copy');
               a.push(v)
             }
           }
           return a
         }
         if(tag===5){
           const obj={};
           for(let k=byte();k!==255;k=byte()){
             if(k>=keys.length||Object.hasOwn(obj,keys[k]))throw Error('key');
             obj[keys[k]]=read(old?.[keys[k]],depth+1)
           }
           return obj
         }
         throw Error('tag')
       }
       if(byte()!==83)return;
       const delta=byte(),seq=byte();
       if(delta>1||delta&&(!last||seq!==((last.seq+1)&255)))return;
       const state=read(delta?last.state:null,0);
       if(i===data.byteLength)return {type:'world',seq,state}
     }catch{} // Truncated or malformed packets never replace the baseline.
   }
   return {encode,decode}
 })();
 function broadcast(s,state){
   const seq=s.seq=((s.seq??-1)+1)&255,final=state.winner!==null;
   let full,delta,json;
   for(const c of s.links.values()){
     // Hysteresis keeps one congested channel from repeatedly queuing
     // expensive keyframes. Other seats retain full update frequency.
     const queued=c.dataChannel?.bufferedAmount||0;
     if(!final&&queued>(c.draining?3000:12000)){
       c.draining=true;c.skips=(c.skips||0)+1;c.synced=false;continue
     }
     c.draining=false
     if(c.compact){
       const base=c.synced&&seq%30?s.previous:null;
       try{
         const packet=base?(delta??=wire.encode(state,seq,base)):(full??=wire.encode(state,seq));
         c.synced=send(c,packet);continue
       }catch{} // A future schema can still use the original JSON transport.
     }
     c.synced=false;
     send(c,json??=JSON.stringify({type:'world',state}))
   }
   s.previous=state
 }
 // F8 is local only. Count rendered updates and probe over the actual game
 // channel. A missed echo is a timeout, not a measurement of IP packet loss.
 let panel;
 window.addEventListener('keydown',e=>{
   if(e.code!=='F8'||e.repeat||!session?.world)return;
   e.preventDefault();
   if(panel){
     panel.remove();panel=null;
     for(const c of session.self===0?session.links.values():[session.link])if(c)c.probe=null;
     return
   }
   panel=document.createElement('output');
   panel.style.cssText='position:fixed;top:8%;left:50%;transform:translateX(-50%);background:#061923dd;color:#adffe2;font:12px monospace;padding:5px;z-index:99999;pointer-events:none';
   panel.textContent='Measuring…';
   (document.fullscreenElement||document.body).append(panel)
 });
 function monitor(s,t){
   if(!s.sample){s.sample=t;s.frames=0}
   s.frames++;
   const elapsed=t-s.sample;
   if(elapsed<1000)return;
   s.fps=Math.round(s.frames*1000/elapsed);s.frames=0;s.sample=t;
   if(!panel)return;
   const links=s.self===0?[...s.links.values()]:[s.link];
   let ping=0,skips=0;
   for(const c of links){
     if(!c?.compact)continue;
     if(c.probe!=null&&c.echo!==c.probe)c.timeouts=(c.timeouts||0)+1;
     else if(c.rtt)ping=Math.max(ping,c.rtt);
     skips+=c.skips||0;
     c.probe=Math.round(t);send(c,{type:'ping',t:c.probe})
   }
   panel.textContent=s.fps+' FPS · '+(s.self===0?'Host · max ':'')+(ping?ping+' ms':'RTT —')+(s.self===0?' · '+skips+' skipped':'')+' · '+links.reduce((n,c)=>n+(c?.timeouts||0),0)+' late pings · F8'
 }
 function probe(c,msg){
   if(msg.type==='ping'&&Number.isSafeInteger(msg.t)){
     if(!c.echoAt||now()-c.echoAt>500){c.echoAt=now();send(c,{type:'pong',t:msg.t})}
     return true
   }
   if(msg.type==='pong'&&msg.t===c.probe&&Number.isSafeInteger(msg.t)){
     c.echo=msg.t;c.rtt=Math.max(1,Math.round(now()-msg.t));return true
   }
 }
 function visibility(c){
   if(c.compact)send(c,{type:'visibility',hidden:!!globalThis.document?.hidden})
 }
 globalThis.document?.addEventListener?.('visibilitychange',()=>{
   if(session?.self===0)for(const c of session.links.values())visibility(c)
 });
 function send(c,msg,transient=false){
   if(!c?.open||transient&&c.dataChannel?.bufferedAmount>12000)return;
   try{c.send(typeof msg==='string'||msg instanceof ArrayBuffer?msg:JSON.stringify(msg));return true}catch{c.close()}
 }
 function readMessage(data){
   if(typeof data!=='string'||data.length>48000)return;
   try{const m=JSON.parse(data);if(m&&typeof m.type==='string')return m}catch{}
 }
 function build(data){
   if(!data||!Array.isArray(data.ports)||!data.ports.length||data.ports.length>7||
     !data.ports.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return;
   const ports=data.ports.map(p=>p.map(x=>number(x,-19.5,19.5)));
   const hp=Math.round(number(data.hp,26,200,95));
   const speed=number(data.speed,23,110,65);
   const rate=number(data.rate,.5,10.2-.45*(ports.length-1),4.5);
   // Fit information travels on join only. Never accept unbounded offsets.
   const result={hp,speed,rate,ports};
   if(data.armament){
     const {rails,guns}=data.armament;
     const valid=(a,n)=>Array.isArray(a)&&a.length>0&&a.length<=n&&a.every(p=>
       Array.isArray(p)&&p.length===3&&p.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=(i===1?8:20)));
     if(!valid(rails,Math.max(1,ports.length-1))||!valid(guns,2))return;
     result.armament={rails,guns}
   }
   return result
 }
 function teardown(s,delay=0){
   if(!s)return;
   clearTimeout(s.timeout);clearInterval(s.clock);clearTimeout(s.retry);clearTimeout(s.probe);
   const peer=s.peer;s.peer=null;
   s.cancelScan?.();s.announcer?.close();s.announcer=null;
   if(s.link?.local)s.link.close();
   for(const conn of s.links.values())if(conn.local)conn.close();
   if(delay)setTimeout(()=>peer?.destroy(),delay);else peer?.destroy()
 }
 function stop(finished=false){
   const s=session;if(!s)return;
   panel?.remove();panel=null;session=null;OnlineUI.hide();globalThis.PilotAccount?.presence?.('hangar');
   if(s.self>0)send(s.link,{type:'leave'});
   if(s.self===0&&!finished)for(const conn of s.links.values())send(conn,{type:'retire'});
   teardown(s,finished?500:80)
 }
 function fail(s,msg){
   if(session!==s)return;
   if(s.world){
     // If the host vanishes, the surviving pilot can always finish the round.
     // Keep score and health, replace departed humans, and label the fallback.
     teardown(s);s.self=0;s.links.clear();s.link=null;s.recover=false;
     s.offline=true;becomeHost(s);
     hooks.note('Connection lost. Continuing with AI.',5);return
   }
   stop();OnlineUI.error(msg||'Can’t reach the match. Check your connection and try again.')
 }
 const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('');
 function hostControls(s){
   OnlineUI.host?.(s.self===0&&!s.offline,s.pin,s.room||'Quick '+s.index)
 }
 function toggleLock(){
   const s=session;
   if(!s?.world||s.self!==0||s.offline||s.recover)return;
   s.pin=s.pin?'':newCode();
   s.resume=newCode()+newCode()+newCode();
   for(const c of s.links.values())send(c,{type:'access',locked:!!s.pin,resume:s.resume});
   hostControls(s);globalThis.PilotAccount?.presence?.()
 }
 function badge(s){
   const count=s.world.planes.filter(p=>p.human).length;
   OnlineUI.count(count,s.offline,s.teamSize*2);
   if(s.self===0&&s.count!==count){
     s.count=count;globalThis.PilotAccount?.presence?.()
   }
 }
 function launch(s,world){
   const resuming=!!s.world;
   clearTimeout(s.timeout);clearTimeout(s.retry);clearTimeout(s.probe);
   world.player.missile=Missiles.decode(s.skin.missile);
   world.player.badgeCode=s.skin.badgeCode;
   world.player.pilotRank=s.skin.pilotRank;
   s.world=world;s.recover=false;s.last=now();s.sent=0;s.lastInput=null;s.cmd={};s.lastCmd=0;
   if(!resuming)OnlineUI.playing(s.name,s.room);
   hostControls(s);
   hooks.start(world,s.map,resuming);
   globalThis.PilotAccount?.presence?.('battle');
   badge(s);
   clearInterval(s.clock);
   s.clock=setInterval(()=>tick(s),1000/60)
 }
 function chooseSlot(sim){
   const n=[0,0];
   for(const p of sim.planes)if(p.human)n[p.team]++;
   const team=n[0]<=n[1]?0:1;
   return sim.planes.find(p=>p.active&&!p.human&&p.team===team)?.id
 }
 function beginWorld(s){
   const pilots=ChalkPilots.squad(s.seed);
   const world=new Dogfight({...s.build,pilots,botArt:Missiles.bot,teamSize:s.teamSize,goal:s.teamSize<=2?6:12,duration:s.teamSize<=2?90:180,difficulty:'normal'});
   world.kanata=s.map===3;world.fleetEnabled=s.fleetEnabled;world.subEnabled=s.subEnabled;world.roleRequest=s.role;
   return world
 }
 function skin(s,id,shape){
   const model=OnlinePlanes.decode(shape,id);
   if(!model)return false;
   model.missile=Missiles.decode(shape.missile);
   if(Array.isArray(shape.stations)&&shape.stations.length<=6&&shape.stations.every(a=>
     Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<=20)))model.stations=shape.stations;
   s.models[id]=model;
   s.shapes[id]={stations:model.stations,flightScale:model.flightScale,missile:model.missile.code,lines:shape.lines,col:shape.col,engines:shape.engines,paint:shape.paint,badgeCode:PilotLog.badgeCode(shape.badgeCode),
     pilotRank:PilotLog.rankName(shape.pilotRank)?shape.pilotRank:null};
   return true
 }
 function enter(s,c,msg){
   // Recheck at admission even if the directory was open when Join was clicked.
   const stale=msg.target!=null&&msg.target!==s.seed;
   if(stale||(s.pin&&msg.pin!==s.pin&&msg.resume!==s.resume)){
     c.rejected=true;
     send(c,{type:stale?'closed':'locked'});setTimeout(()=>c.close(),250);return
   }
   const sim=s.world,requested=msg.role??'pilot';
   if(!['pilot','ship','sub'].includes(requested)){c.close();return}
   let id=chooseSlot(sim);
   if(requested!=='pilot'){
     if(!globalThis.SeaRoles?.available(sim,id,requested)){
       id=sim.planes.find(p=>p.active&&!p.human&&globalThis.SeaRoles?.available(sim,p.id,requested))?.id;
     }
     if(!seat(id)){c.rejected=true;send(c,{type:'role-unavailable'});setTimeout(()=>c.close(),250);return}
   }
   if(!seat(id)||sim.winner!==null||sim.time>sim.duration-4){
     send(c,{type:'full'});setTimeout(()=>c.close(),250);return
   }
   const stats=build(msg.build);
   if(!safeName(msg.name)||!stats||!skin(s,id,msg.skin)){c.close();return}
   // Keep names distinct even when two friends pick the same nickname.
   let name=msg.name,i=2;
   while(sim.planes.some(p=>p.human&&p.id!==id&&p.name.toLowerCase()===name.toLowerCase())){
     name=Array.from(msg.name).slice(0,13).join('')+' '+i++
   }
   sim.setHuman(id,name,stats);if(requested!=='pilot')SeaRoles.assign(sim,id,requested);sim.planes[id].missile=s.models[id].missile;sim.planes[id].badgeCode=s.shapes[id].badgeCode;
   sim.planes[id].pilotRank=s.shapes[id].pilotRank;
   s.inputs[id]={};s.heard[id]=now();
   c.hardpoints=msg.hardpoints===1;c.compact=msg.wire===1;c.slot=id;s.links.set(id,c);
   send(c,{type:'welcome',wire:1,hidden:!!globalThis.document?.hidden,id,locked:!!s.pin,resume:s.resume,seed:s.seed,map:s.map,teamSize:s.teamSize,state:OnlineState.pack(sim,c.hardpoints)});
   for(const [idx,conn] of s.links){
     if(idx!==id)send(conn,{type:'skin',id,skin:s.shapes[id]});
     else for(let k=0;k<10;k++)if(k!==id&&s.shapes[k])send(c,{type:'skin',id:k,skin:s.shapes[k]})
   }
   badge(s);hooks.note(name+' joined',1.6)
 }
 function attachGuest(s,c){
   if(session!==s||s.self!==0||c.label!==protocol||c.serialization!=='raw'||s.pending>=12){c.close();return}
   s.pending++;
   let ended=false,windowStart=now(),count=0;
   const timer=setTimeout(()=>{if(!seat(c.slot))drop()},10000);
   const valid=()=>session===s&&!ended&&s.self===0;
   function drop(){
     if(ended)return;
     ended=true;clearTimeout(timer);s.pending--;
     const id=c.slot;
     if(session===s&&seat(id)&&s.links.get(id)===c){
       s.links.delete(id);delete s.shapes[id];delete s.models[id];delete s.inputs[id];
       const name=s.world.planes[id].name;
       if(s.world.setBot(id)){badge(s);hooks.note(name+' left · AI took over',2)}
     }
     c.close()
   }
   c.on('close',drop);c.on('error',drop);
   c.on('data',data=>{
     if(!valid())return;
     const time=now();if(time-windowStart>=1000){count=0;windowStart=time}
     if(++count>110||typeof data!=='string'||data.length>(seat(c.slot)?512:8200)){drop();return}
     const msg=readMessage(data);
     if(!msg||msg.type==='leave'){drop();return}
     if(!seat(c.slot)){
       if(!c.rejected&&msg.type==='join')enter(s,c,msg);else drop();
       return
     }
     if(probe(c,msg))return;
     if(msg.type==='resync'){c.synced=false;return}
     if(msg.type==='flare'){
       if(msg.life===s.world.planes[c.slot].life)s.world.deploy(c.slot);
       return
     }
     if(msg.type!=='input')return;
     const id=c.slot,q=seat(msg.lock)?s.world.planes[msg.lock]:null;
     s.heard[id]=time;
     s.inputs[id]={eject:msg.eject===s.world.planes[id].life?msg.eject:0,turn:number(msg.turn,-1,1),climb:number(msg.climb,-1,1),
       throttle:number(msg.throttle,SeaRoles.role(s.world,id)==='pilot'?.45:-1,1,1),boost:msg.boost===true,brake:msg.brake===true,
       fire:msg.fire===true,missile:msg.missile===true,scope:msg.scope===true,aim:Array.isArray(msg.aim)&&msg.aim.length===2&&msg.aim.every(Number.isFinite)?[number(msg.aim[0],-Math.PI,Math.PI),number(msg.aim[1],-.5,NavalFleet.sightLimit(msg.missile===true))]:undefined,aimRange:Number.isFinite(msg.aimRange)?number(msg.aimRange,5,NavalFleet.sightRange(msg.missile===true)):undefined,lock:q&&q.team!==s.world.planes[id].team?q:null}
     // Browsers throttle the host's timer in the background. Inputs from
     // an active pilot can also advance the same monotonic simulation clock.
     if(globalThis.document?.hidden&&time-s.last>=14)tick(s)
   })
 }
 function becomeHost(s){
   // A successor keeps the lock and issues a new invitation. Existing pilots
   // reconnect with the private match token they received on admission.
   if(s.world&&s.locked)s.pin=newCode();
   s.resume ||= newCode()+newCode()+newCode();
   s.self=0;s.inputs=[];s.heard=[];s.events=[];s.shapes=[s.skin];s.models=[];s.ai=null;
   const sim=s.world||beginWorld(s);
   if(s.world){
     for(let i=1;i<10;i++)if(sim.planes[i].human)sim.setBot(i);
     sim.bullets=[];sim.events=[];
     // Restore local control attributes after interpolating a guest view.
     const hp=sim.player.hp,dead=sim.player.dead;
     sim.refit(s.build);sim.player.hp=Math.min(hp,sim.player.maxHp);sim.player.dead=dead
   }else sim.player.name=s.name;
   launch(s,sim)
 }
 function recover(s){
   if(session!==s||s.recover||!s.world||s.world.winner!==null)return;
   s.recover=true;globalThis.PilotAccount?.presence?.('battle');
   // Let visible tabs with spare frame time try first during host migration.
   const prior=s.self;
   const penalty=globalThis.document?.hidden?1000:s.fps&&s.fps<30?850:s.fps&&s.fps<50?350:0;
   teardown(s);s.link=null;s.models=[];s.shapes=[];
   hooks.note('Host left. Reconnecting…',3);
   s.retry=setTimeout(()=>{if(session===s)find(s)},420+prior*90+penalty);
   s.timeout=setTimeout(()=>fail(s),12000)
 }
 // A pair of tabs in the same browser can share a direct data channel
 // even on networks where WebRTC loopback is unavailable. Use the same
 // handshake, validation, simulation and leave handling as a remote seat.
 function channel(name){
   try{return new BroadcastChannel(name)}catch{return null}
 }
 function localLink(pipe){
   const handlers={};
   const link={local:true,open:true,label:protocol,serialization:'raw',
     on:(key,fn)=>{handlers[key]=fn},
     send:data=>pipe.postMessage(data),
     close(){
       if(!link.open)return;
       link.open=false;pipe.postMessage(null);pipe.close();handlers.close?.()
     }};
   pipe.onmessage=({data})=>{
     if(!link.open)return;
     if(data===null)link.close();
     else handlers.data?.(data)
   };
   return link
 }
 function announce(s,roomId){
   const bus=s.announcer=channel(roomId);
   if(!bus)return;
   bus.onmessage=({data})=>{
     if(session!==s||s.announcer!==bus||s.pending>=12||
        typeof data!=='string'||!/^tab-[a-z0-9]{1,7}-[a-z0-9]{1,7}$/.test(data))return;
     const pipe=channel(roomId+'-'+data);
     if(!pipe)return;
     const c=localLink(pipe);
     attachGuest(s,c);
     if(c.open)c.send('ready')
   }
 }
 function locate(s,peer,roomId){
   const token='tab-'+seed().toString(36)+'-'+seed().toString(36);
   const bus=channel(roomId),pipe=channel(roomId+'-'+token);
   if(!bus||!pipe){
     bus?.close();pipe?.close();connect(s,peer,roomId);return
   }
   const valid=()=>session===s&&s.peer===peer;
   const timer=setTimeout(()=>{
     cancel();if(valid())connect(s,peer,roomId)
   },320);
   function cancel(){
     clearTimeout(timer);s.cancelScan=null;bus.close();pipe.close()
   }
   s.cancelScan=cancel;
   pipe.onmessage=({data})=>{
     if(data!=='ready'||!valid())return;
     clearTimeout(timer);s.cancelScan=null;bus.close();
     connect(s,peer,roomId,localLink(pipe))
   };
   bus.postMessage(token)
 }
 function connect(s,peer,roomId,local=null){
   OnlineUI.status('Joining the match…');
   const c=local||peer.connect(roomId,{label:protocol,serialization:'raw',reliable:true});
   s.link=c;
   const valid=()=>session===s&&s.peer===peer&&s.link===c;
   // A host can be registered and still unreachable from this network.
   // Try a different public match. Never silently split a friends' room.
   function nextMatch(){
     if(s.target!=null||s.room||s.index>=8||s.world)return false;
     s.index++;s.link=null;OnlineUI.status('Looking for another open match…');find(s);return true
   }
   const lost=()=>{
     if(!valid())return;
     if(!s.world){if(!nextMatch())fail(s,'That match closed. Try joining again.');return}
     if(s.recover)fail(s);else recover(s)
   };
   if(!s.world&&!s.room)s.probe=setTimeout(()=>{if(valid()&&!c.admitted)nextMatch()},6500);
   const introduce=()=>{if(valid())send(c,{type:'join',hardpoints:1,wire:1,target:s.world?s.seed:s.target,pin:s.entry,resume:s.resume,name:s.name,role:s.role,build:s.build,skin:s.skin})};
   c.on('open',introduce);
   c.on('close',lost);c.on('error',lost);
   c.on('data',function receiveGuest(data){
     if(!valid())return;
     const msg=typeof data==='string'?readMessage(data):c.admitted&&wire.decode(data,c.lastFrame);
     if(!msg){
       if(c.admitted&&typeof data!=='string'&&!c.waiting){c.waiting=true;send(c,{type:'resync'})}
       return
     }
     if(c.loadingMap){
       // A fresh full snapshot is requested after the map is ready.
       if(msg.type==='skin'&&seat(msg.id))c.loadingMap.set(msg.id,data);
       return
     }
     if(!c.admitted){
       if(msg.type==='closed'){fail(s,'That match ended. Refresh the room list.');return}
       if(msg.type==='locked'){
         if(nextMatch())return;
         fail(s,'Room locked. Ask the host for the current invite code.');return
       }
       if(msg.type==='role-unavailable'){if(nextMatch())return;fail(s,'This role is unavailable in the host match. Select another role or room.');return}
       if(msg.type==='full'){
         if(nextMatch())return;
         fail(s,'That room is full or finishing. Try another room.');return
       }
       if(msg.type!=='welcome'||!seat(msg.id)||!msg.id||!Number.isInteger(msg.seed)||![0,1,2,3].includes(msg.map))return;
       if(msg.map===3&&!Kanata.ready){
         c.loadingMap=new Map();clearTimeout(s.probe);OnlineUI.status('Loading Kanata Lakes…');
         const keep=setTimeout(()=>{if(valid())send(c,{type:'input'})},7800);
         Kanata.load().then(()=>{
           if(!valid())return;
           const skins=c.loadingMap;c.loadingMap=null;
           receiveGuest(data);
           if(!c.admitted)return;
           for(const packet of skins.values())receiveGuest(packet);
           send(c,{type:'resync'});
         },()=>{if(valid())fail(s,'Kanata Lakes requires WebGL 2 and a map download.')})
         .finally(()=>clearTimeout(keep));
         return;
       }
       s.locked=!!msg.locked;s.resume=typeof msg.resume==='string'?msg.resume.slice(0,18):'';
       if(!validSize(msg.teamSize)||msg.id%5>=msg.teamSize||(!s.room&&msg.teamSize!==s.teamSize)){fail(s,'Incompatible team size.');return}
        s.entry='';s.self=msg.id;s.seed=msg.seed;s.map=msg.map;s.teamSize=msg.teamSize;
       // The actual host snapshot decides whether this match has fleets.
       // An off guest must never create their own fleet, nor vice versa.
       s.fleetEnabled=msg.state?.fleet!==undefined;s.subEnabled=!!msg.state?.fleet?.m?.u?.length;
       const world=beginWorld(s);
       s.ai=world.planes.map(p=>p.design);
       if(!OnlineState.receive(world,msg.state,s.self)||!world.player.human){
         fail(s,'Incompatible match. Refresh and try again.');return
       }
       c.compact=msg.wire===1;c.hostHidden=msg.hidden===true;c.admitted=true;s.received=now();s.name=world.player.name;
       launch(s,world);return
     }
     if(probe(c,msg))return;
     if(msg.type==='visibility'){c.hostHidden=msg.hidden===true;return}
     if(msg.type==='access'&&typeof msg.resume==='string'){s.locked=!!msg.locked;s.resume=msg.resume.slice(0,18);return}
     if(msg.type==='retire'){recover(s);return}
     if(msg.type==='skin'&&seat(msg.id)&&msg.id!==s.self){
       if(skin(s,msg.id,msg.skin)){
         const plane=s.world.planes[OnlineState.local(msg.id,s.self)];
         plane.missile=s.models[msg.id].missile;
         plane.badgeCode=s.shapes[msg.id].badgeCode;
         plane.pilotRank=s.shapes[msg.id].pilotRank;
       }
       return
     }
     if(msg.type==='world'){
       if(!OnlineState.receive(s.world,msg.state,s.self)){
         if(typeof data!=='string'&&!c.waiting){c.waiting=true;send(c,{type:'resync'})}
         return
       }
       c.waiting=false;c.lastFrame=typeof data==='string'?null:msg;
       s.received=now();badge(s)
     }
   });
   if(local)introduce()
 }
 function find(s,guest=false){
   if(session!==s)return;
   clearTimeout(s.probe);
   s.cancelScan?.();
   if(s.link?.local){const prior=s.link;s.link=null;prior.close()}
   const roomId=protocol+(s.room?'-room-'+s.room:'-quick-'+quickKey(s));
   const old=s.peer;s.peer=null;old?.destroy();
   const id=guest?protocol+'-pilot-'+seed().toString(36)+'-'+seed().toString(36):roomId;
   const peer=s.peer=new Peer(id,globalThis.SWPeerOptions||{secure:true});
   const live=()=>session===s&&s.peer===peer;
   peer.on('open',()=>{
     if(!live())return;
     if(s.world&&!s.recover)return;
     if(guest)locate(s,peer,roomId);
     else{becomeHost(s);announce(s,roomId)}
   });
   peer.on('connection',c=>{if(live()&&!guest&&s.world)attachGuest(s,c);else c.close()});
   peer.on('call',c=>c.close());
   peer.on('error',err=>{
     if(!live())return;
     if(s.world&&!s.recover){
       if(!guest&&err.type==='unavailable-id')hooks.note('Match active. New joins unavailable.',3);
       return
     }
     if(!guest&&err.type==='unavailable-id'){find(s,true);return}
     if(guest&&err.type==='peer-unavailable'&&s.retries++<2){
       s.retry=setTimeout(()=>{if(live())find(s,!s.world&&s.target!=null)},500);return
     }
     fail(s,'Couldn’t connect to multiplayer. Check your network or try again.')
   });
   peer.on('disconnected',()=>{
     if(!live()||!s.world||s.recover||guest)return;
     s.retry=setTimeout(()=>{if(live()&&peer.disconnected&&!peer.destroyed)try{peer.reconnect()}catch{}},1600)
   })
 }
 function tick(s){
   if(session!==s||s.recover||s.world.winner!==null)return;
   const t=now(),dt=Math.min(.25,(t-s.last)/1000),w=s.world;
   s.last=t;
   const cmd=t-s.lastCmd<380?s.cmd:{};
   if(s.self===0){
     s.inputs[0]=cmd;
     for(const [id,c] of s.links){
       const gap=t-s.heard[id];
       if(gap>9500)c.close();
       else if(gap>480)s.inputs[id]={}
     }
     const start=w.events.length;
     w.step(dt,s.inputs);
     if(!s.finishing&&(w.winner!==null||w.time>w.duration-4)){
       s.finishing=true;globalThis.PilotAccount?.presence?.()
     }
     if(s.links.size)s.events.push(...w.events.slice(start));
     if(w.events.length>128)w.events.splice(0,w.events.length-128);
     if(t-s.sent>60||w.winner!==null){
       if(s.links.size){
         let slots=true;
         for(const c of s.links.values())if(!c.hardpoints){slots=false;break}
         const state=OnlineState.pack({...w,events:s.events},slots);
         broadcast(s,state)
       }
       s.events=[];s.sent=t
     }
     // Held controls remain active until the next input or timeout.
   }else{
     if(t-s.received>8200){recover(s);return}
     if(t-s.sent<16)return;
     const input=JSON.stringify({type:'input',eject:cmd.eject,turn:cmd.turn,climb:cmd.climb,throttle:cmd.throttle,
       boost:cmd.boost,brake:cmd.brake,fire:cmd.fire,missile:cmd.missile,scope:cmd.scope,aim:cmd.aim,aimRange:cmd.aimRange,lock:OnlineState.remote(cmd.lock?.id,s.self)});
     // Send every change immediately. Keep a heartbeat below the host timeout
     // and retain full cadence while a background host depends on guest ticks.
     if(s.link.compact&&input===s.lastInput&&t-s.sent<100&&!s.link.hostHidden)return;
     if(!send(s.link,input,true))return;
     s.lastInput=input;
     s.sent=t;// Keep held fire in the latest control state; update() releases it.
   }
 }
 async function join(name,room='',options={}){
   if(session||!safeName(name)||room&&!/^[A-Z0-9]{3,12}$/.test(room))return OnlineUI.error('Check the pilot name and room code.');
   const teamSize=validSize(options.teamSize)?options.teamSize:validSize(hooks.teamSize?.())?hooks.teamSize():5;
   const s=session={name,room,teamSize,links:new Map(),pending:0,index:options.index||1,target:options.target,entry:options.pin||'',pin:'',self:-1,seed:seed(),map:hooks.map(),fleetEnabled:hooks.fleetEnabled?.()!==false,subEnabled:hooks.subEnabled?.()===true,role:hooks.role?.()||'pilot',retries:0,models:[],shapes:[]};
   s.timeout=setTimeout(()=>fail(s,'The match didn’t respond. Try again or choose a different room.'),16000);
   try{
     await library();if(session!==s)return;
     if(s.map===3&&!Kanata.ready){await Kanata.load();if(session!==s)return}
     const model=hooks.prepare();
     if(!model){fail(s,'Draw or choose a plane first.');return}
     s.build=build({...blueprint,ports:model.ports,armament:model.armament});
     s.skin=OnlinePlanes.pack(model);
     if(s.skin){s.skin.stations=model.racks?.rails;s.skin.missile=Missiles.current.code;s.skin.badgeCode=PilotLog.equipped;s.skin.pilotRank=globalThis.PilotAccount?.level??PilotLog.level}
     if(!s.build||!OnlinePlanes.decode(s.skin,0)){fail(s,'Check your plane before joining.');return}
     OnlineUI.status(room?'Joining room '+room+'…':'Finding an open '+s.teamSize+'v'+s.teamSize+' match…');find(s,s.target!=null)
   }catch{fail(s,'Multiplayer couldn’t start. Check your connection and try again.')}
 }
 // Reliable one-shot input, independent of the held control stream.
 function flare(){
   const s=session;
   if(!s?.world||s.recover)return;
   if(s.self===0)s.world.deploy(0);
   else send(s.link,{type:'flare',life:s.world.player.life})
 }
 function update(cmd,dt){
   const s=session;if(!s?.world||s.recover)return;
   monitor(s,now());
   s.cmd={...cmd,fire:!!cmd.fire};s.lastCmd=now();
   if(s.self>0)OnlineState.smooth(s.world,dt)
 }
 function aircraft(p){
   const s=session;if(!s)return p.design;
   const id=OnlineState.remote(p.id,s.self);
   if(p.human&&s.models[id])return s.models[id];
   return s.ai?.[id]||p.design||s.world.bots[p.id].design
 }
 window.addEventListener('pagehide',()=>stop());
 return {flare,toggleLock,setup:h=>{hooks=h},get active(){return !!session?.world},get hosting(){return session?.self===0},
   get presence(){
     const s=session;
     if(!s?.world||s.offline||s.recover)return null;
     return {mode:s.room?'friends':'quick',room:s.room||quickKey(s),nickname:s.name,host:s.self===0,
       listing:s.self===0&&s.world.winner===null&&s.world.time<=s.world.duration-4?
         {seed:s.seed,locked:!!s.pin,players:1+s.links.size,teamSize:s.teamSize}:null}
   },
   get room(){return session?.room||''},get world(){return session?.world},join,update,aircraft,stop,cancel:()=>stop()}
})();

