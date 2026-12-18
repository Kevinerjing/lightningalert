// Only the host runs Dogfight.step. Guests keep the same plane objects for
// camera, selection, trails and local art, with their seat always at slot 0.
globalThis.OnlineState = (() => {
  'use strict';
  const views = new WeakMap();
  const count = 10, side = 5, maxBullets = 512, maxEvents = 128;
  const types = ['shot', 'hit', 'kill', 'spawn', 'burst', 'crash'];
  const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const slot = id => int(id, 0, count-1);
  const team = id => Math.floor(id/side);
  const array = (a, n) => Array.isArray(a) && a.length === n;
  const dm = n => Math.round(n*10), milli = n => Math.round(n*1000);
  const angle = n => Math.atan2(Math.sin(n), Math.cos(n));
  // Standings also use these names in markup. Limit length, remove controls
  // and markup delimiters, and give an empty name a stable fallback.
  const callsign = (s, id) => Array.from(String(s ?? '').replace(/[^\p{L}\p{N} _-]/gu,''))
    .slice(0,16).join('').trim() || 'Pilot '+(id+1);

  function local(id, selfId) {
    if (!slot(id) || !slot(selfId)) return -1;
    const i = (id + side*team(selfId)) % count, seat = selfId % side;
    return i === seat ? 0 : i === 0 ? seat : i;
  }
  function remote(id, selfId) {
    if (!slot(id) || !slot(selfId)) return -1;
    const seat = selfId % side;
    const i = id === seat ? 0 : id === 0 ? seat : id;
    return (i + side*team(selfId)) % count;
  }

  // Array order identifies the host seat. Send fixed-point values only for
  // the render state. Drawings, loadouts and AI decisions stay out of ticks.
  const position = p => [dm(p.x), dm(p.y), dm(p.z)];
  const motion = p => [...position(p), dm(p.vx), dm(p.vy), dm(p.vz)];
  function pack(sim,slots=false) {
    return {
      fleet:sim.fleet?NavalFleet.pack(sim.fleet):undefined,
      launches:sim.fleet?sim.planes.map(p=>p.deckLaunch??null):undefined,
      dynamics:sim.climate?Dynamics.pack(sim):undefined,
      rescues:sim.planes.map(p=>p.rescue?Rescue.pack(p):null),saved:sim.planes.map(p=>+!!p.rescued),
      v:1, teamSize:sim.teamSize, t:sim.time, score:sim.score.slice(), winner:sim.winner,
      planes:sim.planes.map(p => [
        ...motion(p), Math.round(angle(p.yaw)*10000), milli(p.pitch), milli(p.roll), milli(p.yawRate),
        dm(p.speed), milli(p.throttle), p.hp, p.maxHp, p.kills, p.deaths, p.life,
        milli(p.hurt), milli(p.shield), milli(p.respawn),
        (p.human ? 1 : 0) | (p.boosting ? 2 : 0) | (p.braking ? 4 : 0) |
        (p.returning ? 8 : 0) | (p.returnDir < 0 ? 16 : 0) |
        (slots&&p.human&&p.armament&&p.missileWait>0?(p.mount&7)<<5:0),
        callsign(p.name,p.id), milli(p.missileWait||0),
        p.charges,milli(p.flareReady),milli(p.refill),
        p.flare?[milli(p.flare.start),...position(p.flare),Math.round(angle(p.flare.yaw)*10000)]:null
      ]),
      // Repeat attribution while down so a missed event packet cannot lose the replay.
      downs:sim.planes.map(p=>p.dead&&p.down?[p.down.actor,p.down.cause]:null),
      bullets:sim.bullets.slice(-maxBullets).map(b => [...motion(b), b.owner, b.lock ?? -1, milli(b.life),b.missile?1:0]),
      events:sim.events.slice(-maxEvents).map(e => [types.indexOf(e.type), e.actor, e.target, ...position(e)])
    };
  }

  const inArena = (x,y,z,large) => large ? int(x,-100000,100000)&&int(y,0,5600)&&int(z,-100000,100000) : int(x,-11800,11800) && int(y,0,5600) && int(z,-11800,11800)
    && Math.hypot(x,z) <= 11801;
  const velocity = (r,n) => int(r[3],-n,n) && int(r[4],-n,n) && int(r[5],-n,n);
  function validPlane(r,large) {
    return array(r,27) && int(r[23],0,3) && int(r[24],0,1e7) && int(r[25],0,1e7)
      && (r[26]===null || (array(r[26],5) && int(r[26][0],0,1e7)
        && inArena(r[26][1],r[26][2],r[26][3],large) && int(r[26][4],-31416,31416))) && int(r[22],0,11000) && inArena(r[0],r[1],r[2],large) && velocity(r,3000)
      && int(r[6],-31416,31416) && int(r[7],-700,700) && int(r[8],-1120,1120) && int(r[9],-3000,3000)
      && int(r[10],0,3000) && int(r[11],450,1000) && int(r[13],1,200) && int(r[12],0,r[13])
      && int(r[14],0,1000) && int(r[15],0,1000) && int(r[16],1,1001)
      && int(r[17],0,1000) && int(r[18],0,1250) && int(r[19],0,4650) && int(r[20],0,223)
      && typeof r[21] === 'string' && r[21].length <= 32 && r[21] === callsign(r[21],0);
  }
  function validBullet(r,large) {
    const limit=large?122000:22000;
    return array(r,10) && int(r[9],0,1) && int(r[0],-limit,limit) && int(r[1],0,16000) && int(r[2],-limit,limit)
      && velocity(r,7800) && slot(r[6]) && (r[7] === -1 || slot(r[7]) && team(r[7]) !== team(r[6]))
      && int(r[8],0,r[9]?3200:1150);
  }
  function validEvent(r,large) {
    if (!array(r,6) || !int(r[0],0,types.length-1) || !slot(r[1]) || !inArena(r[3],r[4],r[5],large)) return false;
    if (['spawn','crash'].includes(types[r[0]])) return r[1] === r[2];
    if (types[r[0]] === 'shot' && r[2] === -1) return true;
    return slot(r[2]) && team(r[1]) !== team(r[2]);
  }
  // Check each index (including holes) before touching any visible state.
  function validList(rows, limit, check) {
    if (!Array.isArray(rows) || rows.length > limit) return false;
    for (let i=0; i<rows.length; i++) if (!check(rows[i])) return false;
    return true;
  }
  function valid(sim, s) {
    return s?.v === 1 && (s.teamSize??5)===sim.teamSize && Number.isFinite(s.t) && s.t >= 0 && s.t <= sim.duration
      && (s.fleet===undefined||globalThis.NavalFleet?.valid(s.fleet))
      && (s.launches===undefined||s.fleet&&array(s.launches,count)&&validList(s.launches,count,n=>n===null||int(n,0,sim.teamSize-1)))
      && (s.dynamics===undefined||Dynamics.valid(s.dynamics))
      && (!s.rescues || array(s.rescues,count)&&validList(s.rescues,count,r=>r===null||Rescue.valid(r,sim.kanata?10400:1600)))
      && (!s.saved || array(s.saved,count)&&validList(s.saved,count,n=>int(n,0,1)))
      && array(s.score,2) && int(s.score[0],0,sim.goal) && int(s.score[1],0,sim.goal)
      && (s.winner === null || int(s.winner,0,2))
      && array(s.planes,count) && validList(s.planes,count,sim.kanata?r=>validPlane(r,true):validPlane)
       && s.planes.every((r,i)=>i%5<sim.teamSize||r[12]===0&&!(r[20]&1)&&r[19]===0)
      && validList(s.bullets,maxBullets,sim.kanata?r=>validBullet(r,true):validBullet) && validList(s.events,maxEvents,sim.kanata?r=>validEvent(r,true):validEvent);
  }
  const coords = (r,i=0) => ({x:r[i]/10, y:r[i+1]/10, z:r[i+2]/10});
  const speed = r => ({vx:r[3]/10, vy:r[4]/10, vz:r[5]/10});
  function receive(sim, packet, selfId) {
    const prev = views.get(sim);
    if (!slot(selfId) || selfId%5>=sim?.teamSize || !array(sim?.planes,count) || sim.winner !== null || !valid(sim,packet)
        || prev && (packet.t <= prev.t || selfId !== prev.selfId)) return false;
    const swap = team(selfId), id = i => local(i,selfId);
    if(packet.fleet)sim.fleet=NavalFleet.unpack(packet.fleet,swap,id);
    sim.score[0] = packet.score[swap];
    sim.score[1] = packet.score[1-swap];
    sim.winner = packet.winner === null || packet.winner === 2 ? packet.winner : packet.winner ^ swap;
    sim.time = sim.winner === null ? Math.max(sim.time,packet.t) : packet.t;
    const poses = [];
    if(packet.dynamics){
      const [mode,weather,seed,rows]=packet.dynamics;
      Dynamics.configure(sim,mode,weather,seed);
      rows.forEach((row,i)=>{
        const p=sim.planes[id(i)];p.parts=row.slice(0,5);p.stall=row[5]/100
      })
    }
    for (let i=0; i<count; i++) {
      const r = packet.planes[i], p = sim.planes[id(i)], flags = r[20];
      // AI designs use the host seat, even when the guest swaps teams.
      if(!(flags&1))p.missile=sim.bots[i].missile;
      else if(p.missile?.bot)p.missile=null;
      // New rooms carry the station in three spare bits. Older mixed rooms
      // can still infer the release from the cooldown edge.
      if(p.life!==r[16])p.mount=0;
      if(flags>>5)p.mount=flags>>5;
      else if(p.armament&&r[22]/1000>(p.missileWait||0)+.04)p.mount=(p.mount||0)%p.armament.rails.length+1;
      const pose = {...coords(r), yaw:r[6]/10000, pitch:r[7]/1000, roll:r[8]/1000};
      poses[p.id] = pose;
      // Never blend a fresh spawn with the previous life or cross a long gap.
      if (!prev || packet.t-prev.t > .35 || sim.winner !== null || p.life !== r[16]
          || !r[12] || p.dead || Math.hypot(p.x-pose.x,p.y-pose.y,p.z-pose.z)>80) Object.assign(p,pose);
      p.rescue=!r[12]&&packet.rescues?.[i]?Rescue.unpack(packet.rescues[i]):null;
      p.rescued=!!packet.saved?.[i];
      const down=packet.downs?.[i];
      p.down=!r[12]&&Array.isArray(down)&&slot(down[0])&&team(down[0])!==team(i)
        &&['Gun','Missile','Missile blast'].includes(down[1])?{actor:id(down[0]),cause:down[1]}:null;
      if(!r[12]&&Array.isArray(down)&&down[0]===i&&['Building','Ground','Water','Bridge','Collision','Naval fire','Ship'].includes(down[1]))
        p.down={actor:id(i),cause:down[1],crash:true};
      Object.assign(p, speed(r), {
        deckLaunch:packet.launches?.[i]??null, yawRate:r[9]/1000, speed:r[10]/10, throttle:r[11]/1000, hp:r[12], maxHp:r[13],
        kills:r[14], deaths:r[15], life:r[16], dead:!r[12], hurt:r[17]/1000, shield:r[18]/1000,
        respawn:r[19]/1000, human:!!(flags&1), boosting:!!(flags&2), braking:!!(flags&4),
        returning:!!(flags&8), returnDir:flags&16 ? -1 : 1, name:r[21], missileWait:r[22]/1000,
        charges:r[23],flareReady:r[24]/1000,refill:r[25]/1000,
        flare:r[26]?{start:r[26][0]/1000,...coords(r[26],1),yaw:r[26][4]/10000}:null
      });
    }
    sim.bullets = packet.bullets.map(r => ({
      ...coords(r), ...speed(r), owner:id(r[6]), team:team(id(r[6])), lock:id(r[7]), life:r[8]/1000, missile:r[9]?(sim.planes[id(r[6])].missile||Missiles.decode(null)):null
    }));
    for (const r of packet.events) {
      sim.events.push({type:types[r[0]], actor:id(r[1]), target:id(r[2]), ...coords(r,3)});
    }
    // A hidden tab may still receive snapshots while animation is suspended.
    if (sim.events.length>maxEvents*2) sim.events.splice(0,sim.events.length-maxEvents*2);
    views.set(sim,{t:packet.t,age:0,poses,selfId});
    return true;
  }

  // Predict briefly at the last received velocity, damping the difference
  // from each new host pose. Freeze on packet loss instead of flying away.
  function smooth(sim, dt) {
    const view = views.get(sim);
    if (!view || sim.winner !== null || !Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, .2-view.age, sim.duration-view.t-view.age);
    if (dt <= 0) return;
    const age = view.age += dt, blend = 1-Math.exp(-dt*26);
    sim.time = Math.max(sim.time,view.t+age);
    for (const p of sim.planes) {
      p.hurt = Math.max(0,p.hurt-dt*4.4);
      p.shield = Math.max(0,p.shield-dt);
      if (p.dead) { p.respawn = Math.max(0,p.respawn-dt); continue; }
      const a = view.poses[p.id];
      p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.yaw += p.yawRate*dt;
      p.x += (a.x+p.vx*age-p.x)*blend;
      p.y += (a.y+p.vy*age-p.y)*blend;
      p.z += (a.z+p.vz*age-p.z)*blend;
      p.yaw += angle(a.yaw+p.yawRate*age-p.yaw)*blend;
      p.pitch += (a.pitch-p.pitch)*blend;
      p.roll += (a.roll-p.roll)*blend;
      p.y = Math.min(560, Math.max(0,p.y));
      const radius = Math.hypot(p.x,p.z);
      if(sim.kanata){p.x=Math.max(-9999,Math.min(9999,p.x));p.z=Math.max(-9999,Math.min(9999,p.z))}
      else if (radius>1180) { p.x *= 1180/radius; p.z *= 1180/radius; }
    }
    let alive = 0;
    for (const b of sim.bullets) {
      b.life -= dt;
      b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt;
      if (b.life > 0 && b.y > 0) sim.bullets[alive++] = b;
    }
    sim.bullets.length = alive;
  }
  return {pack, receive, smooth, local, remote};
})();

