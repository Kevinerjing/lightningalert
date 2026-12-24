/* Sketch Wings — continuous team arena. Coordinates are game units, angles radians. */
(() => {
  'use strict';
  const pi = Math.PI;
  const clamp = (x, low = -1, high = 1) => Math.max(low, Math.min(high, x));
  const angle = x => Math.atan2(Math.sin(x), Math.cos(x));
  const random = (a, b) => a + (b - a) * Math.random();
  const approach = (a, b, t) => a + t * (b - a);
  const names = ['You', 'Comet', 'Skipper', 'Echo', 'Bolt', 'Ember', 'Zip', 'Pepper', 'Sparrow', 'Flare'];
  const botPorts = [[-3.6, 3.5], [3.6, 3.5]];
  const idle = {};

  // Cache a grid of small boxes sampled from each flight mesh. Local drawings
  // have six floats per vertex. AI and network meshes have three and use
  // vertex offsets in their faces. Keep a small core for very thin sketches.
  const hulls=new WeakMap();
  const core=[-1.6,1.6,-1.5,1.5,-3,3];
  const standard=[core,[-2,2,-2,2,-10,11],[-11,11,-1,1,-3,2],[-5,5,-1,1,-11,-8]];
  function hitHull(model){
    if(!model)return standard;
    if(hulls.has(model))return hulls.get(model);
    const {v,tri,faces}=model.full||model, scale=model.normalizer||1;
    if(!v||(!tri&&!faces))return standard;
    const cells=new Map();
    function sample(x,y,z){
      x*=scale;y*=scale;z*=scale;
      if(!(Math.abs(x)<=16&&Math.abs(z)<=16&&Math.abs(y)<=10))return;
      const key=Math.floor(x/1.5)*64+Math.floor(z/1.5);
      let c=cells.get(key);
      if(!c){cells.set(key,[x,x,y,y,z,z]);return}
      c[0]=Math.min(c[0],x);c[1]=Math.max(c[1],x);
      c[2]=Math.min(c[2],y);c[3]=Math.max(c[3],y);
      c[4]=Math.min(c[4],z);c[5]=Math.max(c[5],z);
    }
    // Dense drawings usually need only their vertices. Fill larger panels
    // too, so a shot through the middle of a wing cannot skip its surface.
    function panel(a,b,c){
      const x=v[a],y=v[a+1],z=v[a+2];
      const u=v[b]-x,w=v[b+1]-y,t=v[b+2]-z;
      const r=v[c]-x,s=v[c+1]-y,h=v[c+2]-z;
      const n=Math.ceil(scale*Math.max(Math.abs(u),Math.abs(w),Math.abs(t),Math.abs(r),Math.abs(s),Math.abs(h))/.75);
      for(let i=0;i<=n&&n>1;i++)for(let j=0;j<=n-i;j++)
        sample(x+(u*i+r*j)/n,y+(w*i+s*j)/n,z+(t*i+h*j)/n);
    }
    for(let i=0;i<v.length;i+=tri?6:3)sample(v[i],v[i+1],v[i+2]);
    if(tri){
      for(let i=0;i<tri.length;i+=4)panel(6*tri[i],6*tri[i+1],6*tri[i+2]);
    }else for(const {ix} of faces)for(let i=2;i<ix.length;i++)panel(ix[0],ix[i-1],ix[i]);
    const boxes=[core];
    for(const [l,r,b,t,a,f] of cells.values())boxes.push([l-.75,r+.75,b-1,t+1,a-.75,f+.75]);
    // Scale the entire cached hull, including the core and edge tolerance.
    const size=model.flightScale??1,shape=boxes.length>1?boxes:standard;
    hulls.set(model,size===1?shape:shape.map(box=>box.map(v=>v*size)));
    return hulls.get(model);
  }

  // Sweep the entire frame in plane coordinates, using the renderer's pose.
  function impact(boxes,m,x,y,z,dx,dy,dz,first){
    const start=[],delta=[];
    for(let i=0;i<9;i+=3){
      start.push(m[i]*x+m[i+1]*y+m[i+2]*z);
      delta.push(m[i]*dx+m[i+1]*dy+m[i+2]*dz);
    }
    outer:for(const box of boxes){
      let enter=0,exit=Math.min(1,first);
      for(let i=0;i<3;i++){
        const lo=box[2*i]-start[i],hi=box[2*i+1]-start[i],d=delta[i];
        if(Math.abs(d)<1e-9){
          if(lo>0||hi<0)continue outer;
        }else{
          enter=Math.max(enter,(d>0?lo:hi)/d);
          exit=Math.min(exit,(d>0?hi:lo)/d);
          if(enter>exit)continue outer;
        }
      }
      first=Math.min(first,enter);
      if(first===0)break;
    }
    return first;
  }

  // Sweep sampled aircraft hulls against each other in relative motion.
  // Broad phase avoids querying the mesh for aircraft that cannot touch.
  const collisionHulls=new WeakMap();
  function contactHull(model){
    const boxes=hitHull(model);
    if(collisionHulls.has(boxes))return collisionHulls.get(boxes);
    const result={
      probes:boxes.map(b=>[(b[0]+b[1])/2,(b[2]+b[3])/2,(b[4]+b[5])/2]),
      boxes:boxes.map(b=>b.map((v,i)=>v+(i%2?.85:-.85)))
    };
    // Standard fallback uses long boxes; sample their tips as well.
    if(boxes.length<=4)for(const b of boxes)
      for(const x of [b[0],b[1]])for(const z of [b[4],b[5]])result.probes.push([x,(b[2]+b[3])/2,z]);
    collisionHulls.set(boxes,result);return result;
  }
  function pose(yaw,pitch=0,roll=0){
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch),e=Math.cos(roll),f=Math.sin(roll);
    return [a*e+b*d*f,-c*f,-b*e+a*d*f,a*f-b*d*e,c*e,-b*f-a*d*e,b*c,d,a*c];
  }
  function contact(a,b,pa,pb,ma,mb,dt){
    const ax=a.x-pa.x,ay=a.y-pa.y,az=a.z-pa.z,bx=b.x-pb.x,by=b.y-pb.y,bz=b.z-pb.z;
    const x=pa.x-pb.x,y=pa.y-pb.y,z=pa.z-pb.z,dx=ax-bx,dy=ay-by,dz=az-bz;
    const u=clamp(-(x*dx+y*dy+z*dz)/Math.max(1e-8,dx*dx+dy*dy+dz*dz),0,1);
    const radius=24*((ma?.flightScale??1)+(mb?.flightScale??1));
    if(Math.hypot(x+dx*u,y+dy*u,z+dz*u)>radius)return Infinity;
    const ha=contactHull(ma),hb=contactHull(mb),A=pose(a.yaw,a.pitch,a.roll),B=pose(b.yaw,b.pitch,b.roll);
    let first=Infinity;
    function sweep(h,other,m,n,x,y,z,dx,dy,dz){
      for(const [i,j,k] of h.probes){
        const wx=m[0]*i+m[3]*j+m[6]*k,wy=m[1]*i+m[4]*j+m[7]*k,wz=m[2]*i+m[5]*j+m[8]*k;
        first=impact(other.boxes,n,x+wx,y+wy,z+wz,dx,dy,dz,first);
        if(first===0)break;
      }
    }
    sweep(ha,hb,A,B,x,y,z,dx,dy,dz);
    if(first!==0)sweep(hb,ha,B,A,-x,-y,-z,-dx,-dy,-dz);
    return first;
  }

  function pilotName(name,id) {
    const safe = typeof name==='string' ? name.replace(/[^\p{L}\p{N} _-]/gu,'').replace(/ +/g,' ').trim() : '';
    return Array.from(safe).slice(0,16).join('').trim() || 'Pilot '+(id+1);
  }

  // Difficulty only changes rival decisions. Drawn aircraft keep their stats.
  // Teammates always use the middle profile.
  const skill = {
    rookie: {think:1.35, playerBias:120, drift:1.16, scatter:1.18, rest:1.25, dodge:.16, flareError:.40},
    normal: {think:1,    playerBias:55,  drift:1,    scatter:1,    rest:1,    dodge:.21, flareError:.20},
    ace:    {think:.72,  playerBias:-33, drift:.80,  scatter:.65,  rest:.60,  dodge:.29, flareError:.06}
  };

  // Shared by a new flight and an in-flight redraw.
  function stats(id,maxHp,cruise,agility,rate,ports) {
    // A quick sketch favors repeated passes, broad wings favor turning,
    // and heavy builds stay stable through a climb.
    const tendency = cruise>=116 ? 1 : maxHp>=109 ? 2 : agility>=1.47 ? 0 : id%3;
    return {maxHp,cruise:cruise*.75,agility,rate,ports,armament:null,tendency,
      inertia:clamp(1+(maxHp-98)*.0035,.85,1.29)};
  }
  function playerStats({hp=95, speed=65, rate=4.5, ports=[], armament=null, agility}) {
    const maxHp=Math.max(1,hp);
    return {...stats(0,maxHp,82+speed*.60,agility ?? clamp(1.78+(95-maxHp)*.0015,1.59,1.88),
      Math.max(.5,rate),ports.length ? ports : [[0,8]]),armament};
  }

  globalThis.Dogfight = class Dogfight {
    constructor({hp, speed, rate, ports, armament, pilots = [], agility, botArt=globalThis.Missiles?.bot,
      goal = 12, duration = 180, difficulty = 'normal', training = false, teamSize = 5} = {}) {
      this.training = !!training;
      this.teamSize=this.training?1:Number.isInteger(teamSize)&&teamSize>=1&&teamSize<=5?teamSize:5;
      this.goal = this.training ? Infinity : Number.isInteger(goal) && goal>0 ? goal : 12;
      this.duration = this.training ? Infinity : Number.isFinite(duration) && duration>0 ? duration : 180;
      this.difficulty = Object.hasOwn(skill, difficulty) ? difficulty : 'normal';
      this.time = 0;
      this.score = [0, 0];
      this.events = [];
      this.bullets = [];
      this.winner = null;
      // Keep the original AI build for each seat. Slot zero can also be
      // handed to a bot, without consuming extra randomness in solo play.
      this.bots = [];
      this.planes = (this.training ? names.slice(0,1) : names).map((name, id) => {
        const design = pilots?.[id];
        this.bots[id] = {
          missile:this.training?null:botArt?.(design,id),
          design, name:design?.name||(id ? name : 'Kite'),
          ...stats(id,design?.hp ?? [102,95,110,101,105][id%5],
            design?.speed ?? (id ? random(102,125) : 112),design?.agility ?? (id ? random(1.25,1.60) : 1.45),
            design?.rate ?? (id ? random(4.5,5.8) : 5.1),design?.ports?.length ? design.ports : botPorts),
          armament:design?.armament||null
        };
        const build = id ? this.bots[id] : {name,design:null,...playerStats({hp,speed,rate,ports,armament,agility})};
        return {
          id, team:Math.floor(id/5), active:id%5<this.teamSize, human:id===0, kills:0, deaths:0, life:0,
          ...build, skill:id>=5 ? skill[this.difficulty] : skill.normal
        };
      });
      this.player = this.planes[0];
      for (const p of this.planes){this.place(p,true);if(!p.active)Object.assign(p,{dead:true,hp:0,respawn:0,human:false,target:-1});}
    }

    setHuman(id,name,drawing={}) {
      return this.replacePilot(id,true,{name:pilotName(name,id),design:null,missile:null,...playerStats(drawing)});
    }

    setBot(id) {
      return this.replacePilot(id,false,this.bots[id]);
    }

    replacePilot(id,human,build) {
      const p=this.planes[id];
      if (!Number.isInteger(id)||!p||!p.active||this.training||this.winner!==null) return false;
      if (!human&&!p.human) return true;
      // Do not award the new occupant hits or kills from a previous flight.
      // Reuse the plane object so references held by the camera stay valid.
      this.bullets=this.bullets.filter(b=>b.owner!==id);
      if(!human&&this.fleet)globalThis.SeaRoles?.release(this,id);
      const deckLaunch=p.deckLaunch;
      Object.assign(p,build,{human,kills:0,deaths:0,rescued:false});
      this.place(p,false);
      if(deckLaunch!=null&&this.fleet){p.deckLaunch=deckLaunch;NavalFleet.launchPose(this,p)}
      return true;
    }

    refit(drawing) {
      if (this.training || this.winner!==null || !this.player.human) return false;
      const p=this.player, build=playerStats(drawing);
      const scale=build.cruise/p.cruise;
      // The HUD and damage system use whole points. Carry the fraction hidden
      // by rounding up so a chain of small-to-large redraws never heals a pilot.
      const exact=p.dead ? 0 : clamp((p.hp-p.hpRounding)/p.maxHp,0,1)*build.maxHp;
      const hp=p.dead ? 0 : Math.max(1,Math.ceil(exact-1e-9));
      Object.assign(p,build,{
        hp, hpRounding:hp-exact,mount:0,
        speed:p.speed*scale, vx:p.vx*scale, vy:p.vy*scale, vz:p.vz*scale,
        turnRate:p.agility ? p.turnRate*build.agility/p.agility : build.agility
      });
      return true;
    }

    emit(type, actor, target, where) {
      this.events.push({type, actor, target, x:where.x, y:where.y, z:where.z});
    }

    place(p, first) {
      const sign = p.team ? -1 : 1;
      const slot = p.id % 5;
      const start = [0, -1, 1, -2, 2][slot];
      let x = start * (p.team ? 91 : 44);
      let y = [225, 201, 249, 267, 187][slot] + (p.team ? 12 : 0);
      let z = p.team ? 586 + Math.abs(start) * 37 : -700 + Math.abs(start) * 113;
      let yaw = p.team * pi;
      if (!first) {
        // Return near the team's home side with a view of the action.
        let best = -1;
        for (let k = 0; k < 7; k++) {
          const a = random(-1.16, 1.16);
          const sx = Math.sin(a) * 834, sz = -sign * Math.cos(a) * 834;
          let dist = 560;
          for (const q of this.planes) if (!q.dead && q !== p) {
            dist = Math.min(dist, Math.hypot(sx-q.x, sz-q.z) * (q.team === p.team ? 4 : 1));
          }
          if (dist > best) { best = dist; x = sx; z = sz; }
        }
        y = random(193, 308);
        let tx = 0, tz = 0, near = Infinity;
        for (const q of this.planes) if (!q.dead && q.team !== p.team) {
          const d = Math.hypot(q.x-x, q.z-z);
          if (d < near) { near = d; tx = q.x; tz = q.z; }
        }
        yaw = Math.atan2(tx-x, tz-z);
      }
      Object.assign(p, {
        deckLaunch:null,x,y,z,yaw, pitch:0, roll:0, yawRate:0, turnRate:p.agility, speed:p.cruise,
        vx:Math.sin(yaw)*p.cruise, vy:0, vz:Math.cos(yaw)*p.cruise,
        hp:p.maxHp, hpRounding:0, parts:[0,0,0,0,0],stall:0,dead:false, rescue:null, down:null, respawn:0, hurt:0, shield:first ? 0 : 1.25,
        returning:false, boosting:false, braking:false, throttle:1, life:p.life+1, cooldown:0, missileWait:0, mount:0,
        charges:3,flareReady:0,refill:0,flare:null,
        nextSpecial:this.time+(2.2+(p.id*7%10)*.31)*p.skill.think,
        think:first ? .55 : 0, target:first && !this.training && p.active ? (p.id+5)%10 : -1, burst:0,
        escape:0, dodge:0, weaving:random(0,2*pi), side:Math.random()<.5 ? 1 : -1,
        style:random(.85,1.15), lastHit:-10, contactUntil:0, pursuit:0, avoid:-1, avoidFor:0
      });
      if (!first) this.emit('spawn', p.id, p.id, p);
    }

    // Arcade rule: test each current lock only once, at the instant of the tap.
    lockedOn(p,b) {
      return !!b.missile&&b.team!==p.team&&b.lock===p.id&&b.targetLife===p.life&&b.life>0
    }

    inWindow(p,b) {
      if(!this.lockedOn(p,b))return false;
      const d=Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z);
      return d>=80&&d<=300
    }

    deploy(id) {
      const p=this.planes[id],t=this.time;
      if(!p||this.training||this.winner!==null||p.dead||p.deckLaunch!=null||!p.charges||t+1e-8<p.flareReady)return false;
      if(p.charges===3)p.refill=t+15;
      p.charges--;p.flareReady=t+5;
      p.flare={start:t,x:p.x,y:p.y,z:p.z,yaw:p.yaw};
      this.bullets=this.bullets.filter(b=>!this.inWindow(p,b)||Math.random()>=.5);
      return true
    }

    tickFlares(p) {
      if(p.flare&&this.time>=p.flare.start+2-1e-8)p.flare=null;
      if(p.charges<3&&this.time+1e-8>=p.refill){
        p.charges++;p.refill=p.charges===3?0:p.refill+15
      }
      if(p.human||!p.charges||this.time<p.flareReady)return;
      // Decide once per lock, so extra frames never increase the mistake rate.
      // Only the simulation host runs bot logic. The burst itself uses deploy().
      for(const b of this.bullets){
        if(!this.lockedOn(p,b))continue;
        const d=Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z);
        if(d>420)continue;
        if(!b.flareTiming){
          const roll=Math.random(),error=p.skill.flareError;
          b.flareTiming=roll<error/2?'late':roll<error&&d>300?'early':'normal';
        }
        if(b.flareTiming==='late'){
          if(d>65)continue;
        }else if(b.flareTiming==='normal'){
          if(d>300||d<80)continue;
          b.reactAt??=this.time+(.12+.17*Math.random())*p.skill.think;
          if(this.time<b.reactAt)continue;
        }
        this.deploy(p.id);
        return
      }
    }

    choose(p) {
      let best = Infinity, id = -1;
      for (const q of this.planes) {
        if (q.team === p.team || q.dead) continue;
        const dx=q.x-p.x, dy=q.y-p.y, dz=q.z-p.z;
        const distance=Math.hypot(dx,dy,dz);
        const bearing=Math.abs(angle(Math.atan2(dx,dz)-p.yaw));
        let company = 0;
        for (const t of this.planes) {
          if (t !== p && t.team === p.team && !t.dead && t.target === q.id) company++;
        }
        // Vary opponents, keep a good chase going, and give the player some breathing room.
        const cost = distance + bearing*(p.tendency===0 ? 142 : 188) + company*136 + (q.human?p.skill.playerBias:0)
          - (q.id===p.target?125:0) + (q.shield>0?235:0) + random(-36,36)
          + (p.avoidFor>0&&p.avoid===q.id ? 525 : 0);
        if (cost<best) { best=cost; id=q.id; }
      }
      if (id !== p.target) p.pursuit=0;
      p.target=id;
      p.think=random(.38,.7)*p.skill.think;
    }

    pilot(p,dt) {
      if(this.fleet&&NavalFleet.warmup(this)>0){p.target=-1;return NavalFleet.preparationOrder(this,p)}
      p.think -= dt;
      p.dodge -= dt;
      p.escape -= dt;
      p.avoidFor -= dt;
      if (p.think<=0 || this.planes[p.target]?.dead) this.choose(p);
      const q = this.planes[p.target];
      const navalOrder=this.fleet&&NavalFleet.order(this,p,q);if(navalOrder)return navalOrder;
      if (!q) return {turn:clamp(angle(Math.atan2(-p.x,-p.z)-p.yaw)),climb:0};
      const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z;
      const d = Math.hypot(x,y,z);
      const a = angle(Math.atan2(x,z)-p.yaw);
      p.pursuit+=dt;
      // After a close pass, split away before turning back. This prevents endless tight circles.
      const turning=p.tendency===0, fast=p.tendency===1;
      if (p.dodge<=0 && (d<(fast?107:75) || (d<254 && Math.abs(a)>1.5 && p.pursuit>2.8) || p.pursuit>8)) {
        p.side *= -1;
        p.escape = fast ? random(1.52,2.15) : turning ? random(.85,1.22) : random(1.2,1.75);
        p.dodge = p.escape + random(2,3.3);
        p.avoid=q.id; p.avoidFor=p.escape+random(.6,1.55);
        p.pursuit=0;
        p.breakPitch = clamp((263-p.y)/210 + p.side*random(.36,.84),-.88,.88);
        p.think = p.escape;
      }
      if (p.escape>0) {
        return {turn:p.side*(turning?.63:fast?.13:.32),climb:p.breakPitch,boost:!turning,throttle:turning?.84:1};
      }
      const lead = Math.min(.86,d/650)*p.style;
      const ex = x+q.vx*lead, ey = y+q.vy*lead, ez = z+q.vz*lead;
      const t = p.weaving + this.time*p.style;
      const aim = angle(Math.atan2(ex,ez)-p.yaw);
      const vertical = Math.atan2(ey,Math.hypot(ex,ez));
      const weave = Math.sin(t*1.61);
      const room=clamp((d-148)/520,0,1);
      let turn = clamp(aim*2.11+(.048+room*.09)*weave*p.skill.drift);
      let climb = clamp(vertical/.67+(.077+room*(fast?.22:.13))*Math.sin(t*1.92)*p.skill.drift);
      // Break lines of flight at different heights on close passes.
      for (const other of this.planes) {
        if (p===other || other.dead) continue;
        const dx=other.x-p.x, dy=other.y-p.y, dz=other.z-p.z;
        if (dx*dx+dy*dy+dz*dz<190*190) {
          const vx=other.vx-p.vx,vy=other.vy-p.vy,vz=other.vz-p.vz;
          const eta=clamp(-(dx*vx+dy*vy+dz*vz)/Math.max(1,vx*vx+vy*vy+vz*vz),0,.85);
          const gap=Math.hypot(dx+vx*eta,dy+vy*eta,dz+vz*eta);
          if(gap<33&&eta<.85){
            const up=Math.abs(dy)>3?dy<0:p.id<other.id;
            climb+=(up?1:-1)*(1-gap/33)*1.3;
          }else if(Math.hypot(dx,dy,dz)<69)climb+=(1-Math.hypot(dx,dy,dz)/69)*(p.y>other.y?1:-1)*.97;
        }
      }
      const fire = d<651 && Math.abs(aim)<.20 && Math.abs(vertical-p.pitch)<.22;
      // Give the squad time to react and avoid piling specials on one pilot.
      const m=p.missile;
      const missile=!!(m&&fire&&!p.missileWait&&!q.shield&&!p.shield&&!p.returning&&
        this.time>=p.nextSpecial&&p.pursuit>.32*p.skill.think&&d>125&&d<m.range&&
        Math.hypot(a,Math.atan2(y,Math.hypot(x,z))-p.pitch)<m.angle*.9&&
        !this.bullets.some(b=>b.missile&&b.lock===q.id));
      return {turn, climb:clamp(climb), fire, missile, lock:q,
        throttle: d<229&&Math.abs(a)<1.35 ? (turning?.72:.86) : 1,
        boost:d>(fast?515:720)&&Math.abs(a)<.44&&this.time>6};
    }

    fly(p,dt,cmd) {
      let turn=clamp(cmd.turn || 0),climb=clamp(cmd.climb || 0),boost=!!cmd.boost;
      let throttle=clamp(cmd.throttle??1,.45,1), brake=!!(cmd.brake||cmd.airbrake);
      const r=this.kanata?Math.max(Math.abs(p.x),Math.abs(p.z)):Math.hypot(p.x,p.z);
      if (r>(this.kanata?9750:977) && !p.returning && (this.kanata?
          (Math.abs(p.x)>9750&&p.x*p.vx>0||Math.abs(p.z)>9750&&p.z*p.vz>0):p.x*p.vx+p.z*p.vz>0)) {
        p.returning=true;
        p.returnDir = Math.abs(p.roll)>.20 ? Math.sign(p.roll) : Math.sign(angle(Math.atan2(-p.x,-p.z)-p.yaw)) || 1;
      }
      if (p.returning) {
        const error=angle(Math.atan2(-p.x,-p.z)-p.yaw);
        if (r<(this.kanata?9744:971) && Math.abs(error)<.72) p.returning=false;
        else {
          turn=Math.abs(error)>2.35 ? p.returnDir : clamp(error*2.74);
          boost=brake=false; throttle=.86;
          climb=clamp((246-p.y)*.004,-.5,.5);
        }
      }
      p.boosting=boost&&!brake; p.braking=brake; p.throttle=throttle;
      const ratio=p.speed/p.cruise;
      const aero=this.climate&&!this.training?Dynamics.loads(this,p,dt,turn,climb):null;
      if(aero){turn=aero.turn;climb=aero.climb}
      if(this.kanata&&!p.human&&p.y<155){
        const floor=Kanata.elevation(p.x+p.vx*1.3,p.z+p.vz*1.3);
        climb=Math.max(climb,clamp((floor+42-p.y)/30));
      }
      const response=(time)=>1-Math.exp(-dt/(time*p.inertia*(aero?.response??1)));
      // Roll into a turn before the heading changes. At high speed the
      // aircraft flies a wider arc, with best handling near cruise.
      p.roll=approach(p.roll,turn*1.115,response(.145));
      const handling=clamp(1.025-.57*Math.max(0,ratio-.94)-1.52*Math.max(0,.73-ratio),.56,1.03);
      p.turnRate=Math.min(2.95,handling*p.agility*(aero?.lift??1));
      p.yawRate=approach(p.yawRate,p.turnRate*(p.roll/1.115),response(.046));
      p.yaw+=p.yawRate*dt;
      const limit=.67*clamp(ratio/.61,.70,1), edge=1/Math.max(65,p.speed*.58);
      const desired=clamp(limit*climb,this.training?Math.max(-limit,(90-p.y)*edge):-limit,Math.min(limit,(560-p.y)*edge));
      p.pitch=approach(p.pitch,desired,response(.226));
      const power=brake?.46:p.boosting?1.41:.29+.71*throttle;
      const goal=clamp(power*(aero?.thrust??1)-.11*p.roll*p.roll-.34*Math.sin(p.pitch)-(aero?.drag??0),.41,1.60);
      p.speed=approach(p.speed,p.cruise*goal,response(brake?.48*(aero?.glide??1):p.boosting?.81:1.04));
      const horizontal=p.speed*Math.cos(p.pitch);
      p.vx=horizontal*Math.sin(p.yaw); p.vy=p.speed*Math.sin(p.pitch); p.vz=horizontal*Math.cos(p.yaw);
      if(aero){
        p.vx+=aero.wx.wx;p.vz+=aero.wx.wz;
        p.vy+=aero.wx.up-p.stall*16/aero.glide;
        if(this.climate.mode&&brake)p.vy-=4/aero.glide;
      }
      const x0=p.x,y0=p.y,z0=p.z;
      p.x+=p.vx*dt; p.y=clamp(p.y+p.vy*dt,this.training?90:0,560); p.z+=p.vz*dt;
      const radius=Math.hypot(p.x,p.z);
      if(this.kanata){
        p.x=clamp(p.x,-9999,9999);p.z=clamp(p.z,-9999,9999);
      }else if (radius>1180) { p.x*=1180/radius; p.z*=1180/radius; }
      if(!this.training && Math.min(y0,p.y)<(this.kanata?210:90) && this.surface){
        // Sample the full move so fast dives cannot skip a thin deck.
        const r=2.5*(this.flightModel?.(p)?.flightScale??1);
        const steps=Math.max(1,Math.ceil(p.speed*dt/1.5));
        for(let i=1;i<=steps;i++){
          const t=i/steps,x=x0+(p.x-x0)*t,y=y0+(p.y-y0)*t,z=z0+(p.z-z0)*t;
          const cause=this.surface(x,y,z,r);
          if(!cause)continue;
          Object.assign(p,{x,y,z,hp:0,dead:true,down:{actor:p.id,cause,crash:true},
            respawn:3,boosting:false,returning:false,hurt:1});
          p.deaths++;
          this.emit('crash',p.id,p.id,p);
          return;
        }
      }
      p.cooldown=p.cooldown<=dt+1e-9 ? 0 : p.cooldown-dt;
      p.missileWait=Math.max(0,p.missileWait-dt);
      if (!this.training && cmd.fire) {
        const m=cmd.missile?p.missile:null;
        if(m?!p.missileWait:!p.cooldown)this.volley(p,cmd.lock,m);
      }
    }

    volley(p,q,m=null) {
      if(this.fleet&&NavalFleet.warmup(this)>0)return;
      const human = p.human&&!globalThis.SeaRoles?.vessel(this,p.id);
      const speed=m?m.speed:human?780:610;
      const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch);
      const sr=Math.sin(p.roll),cr=Math.cos(p.roll);
      const fx=sy*cp, fy=sp, fz=cy*cp;
      const rx=cy*cr+sy*sp*sr, ry=-cp*sr, rz=-sy*cr+cy*sp*sr;
      let assist=false, dx=fx*1000, dy=fy*1000, dz=fz*1000;
      if (q && this.planes[q.id]===q && !q.dead && q.team!==p.team) {
        const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,d=Math.hypot(x,y,z);
        assist = (!m||(d<m.range&&!q.shield))&&(fx*x+fy*y+fz*z)>Math.cos(m?m.angle:human?.24:.37)*d;
        if (assist) {
          let t=d/speed;
          if (human) t=Math.hypot(x+q.vx*t,y+q.vy*t,z+q.vz*t)/speed;
          else t*=random(.75,1.05);
          const scatter=human?.002:(q.human?.045:.030)*p.skill.scatter;
          dx=x+q.vx*t+random(-scatter,scatter)*d;
          dy=y+q.vy*t+random(-scatter,scatter)*d;
          dz=z+q.vz*t+random(-scatter,scatter)*d;
        }
      }
      const naval=!assist&&this.fleet&&NavalFleet.aim(this,p);
      if(naval){
        const t=Math.hypot(naval.x-p.x,naval.y-p.y,naval.z-p.z)/speed;
        dx=naval.x-p.x+naval.vx*t;dy=naval.y-p.y;dz=naval.z-p.z+naval.vz*t;
      }
      // Keep the original volley budget. Only the launch transform changes.
      const layout=p.armament,stations=m?layout?.rails:layout?.guns;
      const ux=cy*sr-sy*sp*cr,uy=cp*cr,uz=-sy*sr-cy*sp*cr;
      if(m){
        const count=stations?.length||p.ports.length;
        for(let tries=0;tries<count;tries++){
          p.mount=p.mount%count+1;
          const side=stations?.[p.mount-1]?.[0]||0;
          if(Math.abs(side)<1.6||!(p.parts?.[side<0?0:1]>=100))break
        }
      }
      for (let i=0; i<(m?1:p.ports.length); i++) {
        const j=m?p.mount-1:i;
        const port=stations?stations[j%stations.length]:p.ports[j];
        const side=port[0],vertical=stations?port[1]:0,along=stations?port[2]:port[1];
        const ox=rx*side+fx*along+ux*vertical, oy=ry*side+fy*along+uy*vertical, oz=rz*side+fz*along+uz*vertical;
        const ax=dx-(assist||naval?ox:0),ay=dy-(assist||naval?oy:0),az=dz-(assist||naval?oz:0);
        const scale=speed/Math.max(1,Math.hypot(ax,ay,az));
        this.bullets.push({
          x:p.x+ox, y:p.y+oy, z:p.z+oz, vx:ax*scale, vy:ay*scale, vz:az*scale,
          owner:p.id, team:p.team, missile:m, life:m?m.range/m.speed:human?.86:1.15,
          damage:m?m.damage:human?2+(i===0?Math.max(0,4-p.ports.length):0):4,
          lock:(human||m)&&assist?q.id:-1, targetLife:q?.life
        });
      }
      if(m)p.missileWait=m.reload;else p.cooldown=1/p.rate;
      if(m&&!human){
        p.nextSpecial=this.time+m.reload+(2+p.id%3)*p.skill.rest;
        p.cooldown=.4;
        return
      }
      if (human) this.emit('shot',p.id,assist?q.id:-1,p);
      else {
        if (p.burst<=0) p.burst=Math.floor(random(3,7));
        if (--p.burst===0) p.cooldown=random(.79,1.45)*p.skill.rest;
      }
    }

    collide(b,dt) {
      if(this.fleet&&NavalFleet.warmup(this)>0)return false;
      const aim=this.planes[b.lock],m=b.missile;
      if(m){
        dt=Math.min(dt,b.life);
        if(!aim||aim.dead||aim.life!==b.targetLife||aim.shield>0)b.lock=-1;
      }
      // A gentle bend keeps assisted shots on course against banking opponents.
      if (b.lock>=0 && aim && !aim.dead && aim.life===b.targetLife) {
        const x=aim.x-b.x, y=aim.y-b.y, z=aim.z-b.z;
        if (x*b.vx+y*b.vy+z*b.vz>0) {
          const speed=m?m.speed:780,seconds=Math.max(.025,Math.hypot(x,y,z)/speed);
          const follow=1-Math.exp(-dt*(m?1.5+m.tracking*.075:2.8));
          b.vx=approach(b.vx,x/seconds+aim.vx,follow);
          b.vy=approach(b.vy,y/seconds+aim.vy,follow);
          b.vz=approach(b.vz,z/seconds+aim.vz,follow);
          const change=speed/Math.max(1,Math.hypot(b.vx,b.vy,b.vz));
          b.vx*=change;b.vy*=change;b.vz*=change;
        }
      }
      const dx=b.vx*dt,dy=b.vy*dt,dz=b.vz*dt;
      let first=Infinity,target=null;
      for (const q of this.planes) {
        if (q.dead || q.team===b.team || q.shield>0) continue;
        const x=b.x-q.x,y=b.y-q.y,z=b.z-q.z;
        if (Math.abs(x)>41+Math.abs(dx)||Math.abs(y)>41+Math.abs(dy)||Math.abs(z)>41+Math.abs(dz)) continue;
        const design=this.flightModel?.(q)??q.design;
        const boxes=hitHull(this.climate?Dynamics.damaged(design,q.parts):design);
        const hit=impact(boxes,pose(q.yaw,q.pitch,q.roll),x,y,z,dx,dy,dz,first);
        if(hit<first){first=hit;target=q}
      }
      const navalHit=this.fleet&&NavalFleet.intercept(this,b,dx,dy,dz,first);
      if(navalHit){first=navalHit.t;target=null}
      if(this.rescueEnabled){
        let canopy=null;
        for(const q of this.planes){
          if(!q.rescue||q.team===b.team)continue;
          const t=Rescue.intersect(q.rescue,b,dx,dy,dz);
          if(t<first){first=t;canopy=q.rescue}
        }
        if(canopy){Rescue.hit(canopy);return false}
      }
      if(navalHit){NavalFleet.strike(this,b,navalHit);return false}
      if(target){
        const p=this.planes[b.owner];
        if(m)this.emit('burst',p.id,target.id,target);
        if(this.climate)Dynamics.strike(this,target,b,first,dt,b.damage);
        this.damage(p,target,b.damage,m?'Missile':'Gun');
        if(m)for(const q of this.planes){
          if(this.winner!==null)break;
          if(q===target||q.dead||q.shield>0||q.team===p.team)continue;
          const d=Math.hypot(q.x-target.x,q.y-target.y,q.z-target.z);
          if(d<m.radius)this.damage(p,q,Math.max(1,Math.round(m.damage*.6*(1-d/m.radius))),'Missile blast');
        }
        return false;
      }
      b.x+=dx;b.y+=dy;b.z+=dz;b.life-=dt;
      return b.life>0 && b.y>0;
    }

    damage(p,q,amount,cause='Gun'){
        if(this.fleet&&NavalFleet.warmup(this)>0)return;
        q.hp=Math.max(0,q.hp-amount);
        q.hurt=1; q.lastHit=this.time;
        this.emit('hit',p.id,q.id,q);
        if (!q.hp) {
          q.down={actor:p.id,cause};q.dead=true; q.deaths++; q.respawn=3; q.boosting=false; q.returning=false;
          if(this.rescueEnabled)Rescue.begin(q);
          p.kills++;this.score[p.team]++;
          this.emit('kill',p.id,q.id,q);
          if (this.score[p.team]>=this.goal) this.winner=p.team;
        } else if (!q.human && q.dodge<=0 && Math.random()<q.skill.dodge) {
          q.side*=-1;
          q.breakPitch=clamp((236-q.y)/200+random(-.61,.61));
          q.escape=random(.43,.94);q.dodge=random(2.7,4);
        }
    }

    collidePlanes(before,dt){
      for(let i=0;i<this.planes.length;i++){
        const a=this.planes[i],pa=before[i];
        if(!pa||a.dead||a.shield>0||a.contactUntil>this.time)continue;
        for(let j=i+1;j<this.planes.length;j++){
          const b=this.planes[j],pb=before[j];
          if(!pb||b.dead||b.shield>0||b.contactUntil>this.time)continue;
          const relative=Math.hypot(a.vx-b.vx,a.vy-b.vy,a.vz-b.vz);
          if(relative<8)continue;
          // Meshes and flight scale are the same ones used for projectile hits.
          const model=p=>{const m=this.flightModel?.(p)??p.design;return this.climate?Dynamics.damaged(m,p.parts):m};
          const t=contact(a,b,pa,pb,model(a),model(b),dt);
          if(!Number.isFinite(t))continue;
          const severity=clamp((relative-8)/165,0,1.7);
          for(const [p,q,prev] of [[a,b,pa],[b,a,pb]]){
            const ratio=clamp(q.maxHp/p.maxHp,.65,1.55);
            const loss=Math.max(4,Math.round(p.maxHp*(.08+.83*severity*severity)*ratio));
            p.contactUntil=this.time+.75;p.hp=Math.max(0,p.hp-loss);p.hurt=1;p.lastHit=this.time;
            if(this.climate)Dynamics.strike(this,p,q,0,dt,loss);
            if(!p.hp){
              p.x=prev.x+(p.x-prev.x)*t;p.y=prev.y+(p.y-prev.y)*t;p.z=prev.z+(p.z-prev.z)*t;
              Object.assign(p,{dead:true,down:{actor:p.id,cause:'Collision',crash:true},respawn:3,boosting:false,returning:false});
              p.deaths++;
              this.emit('crash',p.id,p.id,p);
            }else{
              if(p.team!==q.team)this.emit('hit',q.id,p.id,p);
              p.speed=Math.max(p.cruise*.48,p.speed*(1-.23*Math.min(1,severity)));
              p.yaw+=p===a?-.13:.13;
            }
          }
          break;
        }
      }
    }

    step(dt,input={}) {
      if (this.winner!==null || !(dt>0) || !Number.isFinite(dt)) return;
      if (dt>1/45) {
        for (let remaining=dt; remaining>1e-8 && this.winner===null; remaining-=1/60) {
          this.step(Math.min(remaining,1/60),input);
        }
        return;
      }
      // Simulate only the part of this frame that belongs to the match.
      dt=Math.min(dt,this.duration-this.time);
      this.time+=dt;
      if (this.duration-this.time<1e-8) this.time=this.duration;
      const commands=Array.isArray(input)?input:[input];
      if (this.training) {
        this.fly(this.player,dt,commands[0]??idle);
        return;
      }
      const before=this.planes.map(p=>p.dead?null:{x:p.x,y:p.y,z:p.z});
      for (const p of this.planes) {
        // Local humans assigned to a vessel have no second, AI-flown aircraft.
        if(!p.active||this.localSeats?.[p.id]?.vessel)continue;
        p.hurt=Math.max(0,p.hurt-dt*4.4);
        if (p.dead) {
          if(p.rescue)Rescue.tick(this,p,commands[p.id]??idle,dt);
          p.respawn-=dt;
          if (p.respawn<1e-7) this.place(p,false);
          continue;
        }
        if(p.deckLaunch!=null&&this.fleet&&NavalFleet.launchPose(this,p))continue;
        this.tickFlares(p);
        p.shield=Math.max(0,p.shield-dt);
        this.fly(p,dt,p.human&&!globalThis.SeaRoles?.vessel(this,p.id)?(commands[p.id]??idle):this.pilot(p,dt));
      }
      if(!this.fleet||NavalFleet.warmup(this)<=0)this.collidePlanes(before,dt);
      let count=0;
      for (const b of this.bullets) {
        if (this.collide(b,dt)) this.bullets[count++]=b;
        if (this.winner!==null) break;
      }
      this.bullets.length=count;
      if(this.fleet){globalThis.SeaRoles?.step(this,dt,commands);NavalFleet.step(this)}
      if (this.time>=this.duration && this.winner===null) {
        this.winner=this.score[0]===this.score[1]?2:this.score[0]>this.score[1]?0:1;
      }
    }
  };
})();

