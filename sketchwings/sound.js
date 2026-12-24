// A little paper, wood, and oscillator orchestra. No sound is fetched or decoded.
(() => {
  'use strict';
  let ctx, bus, noise, motor, speed = 0, enabled = true;
  let last = Object.create(null);
  let cabin=false, boost=0, bank=0, power=1, brake=0;
  const cooldown = { tap: .035, draw: .07, erase: .08, shoot: .082, hit: .049, hurt: .18, boom: .095, pickup: .09 };
  const soften = (param, value, t, seconds) => param.setTargetAtTime(value, t, seconds);

  function connectBus() {
    bus = ctx.createGain();
    bus.gain.value = .68;
    bus.connect(ctx.destination);
  }

  function unlock() {
    if (!enabled) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 1.25), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        last = Object.create(null);
        motor = null;
        connectBus();
        if (speed) engine(speed);
      }
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {});
    } catch (_) {
      ctx = bus = motor = null;
    }
  }

  function set(on) {
    on = !!on;
    if (enabled === on) return;
    enabled = on;
    if (!ctx || !bus) return;
    if (!on) {
      // Disconnect queued notes too, so unmuting never resumes an old jingle.
      bus.gain.value = 0;
      bus.disconnect();
      stopMotor();
    } else {
      connectBus();
      last = Object.create(null);
      if (speed) engine(speed);
    }
  }

  function stopMotor() {
    if (!motor) return;
    const t = ctx.currentTime;
    soften(motor.out.gain, 0, t, .026);
    for (const src of motor.sources) src.stop(t + .17);
    motor = null;
  }

  // The lower engine note winds up more slowly than the rushing air.
  // Reuse the noise buffer with two unrelated playback speeds, avoiding
  // a mechanical repeating hiss and keeping the audio graph small.
  function engine(value,plane,inside) {
    speed = Math.max(0, Math.min(1, Number(value) || 0));
    if (plane) {
      cabin=!!inside;
      boost=plane.boosting?1:0;
      brake=plane.braking?1:0;
      bank=Math.max(-1,Math.min(1,plane.roll||0));
      power=Math.max(.25,Math.min(1,plane.throttle??1));
    } else if (!speed) {
      cabin=false;boost=bank=brake=0;power=1;
    }
    if (!enabled || !ctx || !bus || ctx.state === 'closed') return;
    if (!speed) { stopMotor(); return; }
    const t = ctx.currentTime;
    if (!motor) {
      const out=ctx.createGain(),sources=[];
      out.gain.value=0;
      out.connect(bus);
      function layer(node,amount,to=out) {
        const mix=ctx.createGain();
        mix.gain.value=amount;
        node.connect(mix).connect(to);
        return mix.gain
      }
      function tone(type,gain) {
        const node=ctx.createOscillator();
        node.type=type;
        layer(node,gain);sources.push(node);
        return node.frequency
      }
      function flow(type,rate,resonance,gain,to) {
        const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
        source.buffer=noise;source.loop=true;
        source.playbackRate.value=rate;
        filter.type=type;filter.Q.value=resonance;
        source.connect(filter);sources.push(source);
        return {frequency:filter.frequency,volume:layer(filter,gain,to)}
      }
      const pan=ctx.createStereoPanner?.();
      if(pan)pan.connect(out);
      const rumble=flow('lowpass',.74,.95,1.74);
      const wind=flow('bandpass',1.13,.68,.58,pan||out);
      const low=tone('triangle',.23),body=tone('sine',.105),whine=tone('sine',.022);
      motor={out,pan,sources,low,body,whine,wind,rumble,speed:-1};
      for (const src of sources) src.start(t)
    }
    if(Math.abs(motor.speed-speed)<.012&&Math.abs(motor.bank-bank)<.06&&
       Math.abs(motor.power-power)<.035&&motor.cabin===cabin&&motor.boost===boost&&motor.brake===brake)return;
    Object.assign(motor,{speed,bank,power,cabin,boost,brake});
    const turn=Math.abs(bank),thrust=power*(1-.48*brake);
    const root=42+speed*43+thrust*18+boost*13;
    const aim=(param,v,lag)=>soften(param,v,t,motor.started?lag:.009);
    aim(motor.low,root,.21);
    aim(motor.body,root*1.997+1.6,.27);
    aim(motor.whine,root*5.73+turn*2,.32);
    aim(motor.rumble.frequency,158+speed*224+boost*111,.15);
    aim(motor.wind.frequency,(490+speed*1580+turn*208+brake*338)*(cabin?.63:1),.09);
    aim(motor.wind.volume,(.37+speed*.53+turn*.18+boost*.18+brake*.16)*(cabin?.7:1),.12);
    if(motor.pan)aim(motor.pan.pan,bank*.24,.13);
    soften(motor.out.gain,(.046+speed*.045+boost*.012)*(cabin?.78:1),t,.11);
    motor.started=true;
  }

  function envelope(node, t, duration, volume, attack) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    amp.gain.exponentialRampToValueAtTime(.0001, t + duration);
    amp.gain.linearRampToValueAtTime(0, t + duration + .003);
    node.connect(amp).connect(bus);
  }

  function play(name) {
    if (!enabled || !ctx || !bus || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    if (now - (last[name] ?? -100) < (cooldown[name] || .025)) return;
    last[name] = now;

    function tone(type, from, to, duration, volume, delay = 0, attack = .005) {
      const t = now + delay, osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + duration);
      envelope(osc, t, duration, volume, attack);
      osc.start(t);
      osc.stop(t + duration + .005);
    }

    function brush(from, to, duration, volume, delay = 0, q = .8, attack = .005) {
      const t = now + delay, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      src.buffer = noise;
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + duration);
      src.connect(filter);
      envelope(filter, t, duration, volume, attack);
      src.start(t, Math.random() * .35);
      src.stop(t + duration + .005);
    }

    function bells(notes, spacing, duration, volume) {
      notes.forEach((hz, i) => {
        const delay = spacing * i;
        tone('triangle', hz, hz, duration, volume, delay);
        tone('sine', hz * 2.005, hz * 2, duration * .45, volume * .24, delay);
      });
    }

    switch (name) {
      case 'thunder':
        brush(210,45,1.22,.21,0,.65,.056);
        brush(124,54,.91,.15,.42,.84,.12);
        break;
      case 'tear':
        brush(1480,180,.36,.19);brush(600,90,.5,.14,.08);
        break;
      case 'tap':
        tone('sine', 715, 398, .078, .19);
        brush(2800, 970, .043, .13);
        break;
      case 'draw':
        brush(2700 + Math.random() * 1300, 1450, .135, .105, 0, 1.6, .018);
        brush(1600, 3500, .072, .063, .059, 1.9);
        break;
      case 'erase':
        brush(1350, 490, .15, .19, 0, 1.5, .021);
        brush(710, 1650, .117, .12, .072, 1, .015);
        break;
      case 'undo':
        tone('triangle', 710, 355, .11, .15);
        tone('sine', 500, 600, .09, .105, .067);
        break;
      case 'launch':
        brush(160, 3100, .69, .235, 0, .74, .22);
        tone('triangle', 77, 340, .6, .15, 0, .14);
        bells([392, 523.25, 784], .092, .33, .148);
        break;
      case 'shoot':
        tone('sine', 670 + 65 * Math.random(), 135, .107, .128, 0, .002);
        brush(2300, 530, .048, .066);
        break;
      case 'hit':
        tone('triangle', 350, 95, .09, .128, 0, .002);
        brush(2700, 420, .084, .168);
        break;
      case 'hurt':
        tone('sawtooth', 214, 70, .215, .106);
        tone('triangle', 154, 47, .35, .235);
        brush(1200, 145, .258, .28);
        break;
      case 'boom':
        tone('sine', 168, 39, .42, .32);
        brush(2300, 100, .53, .389, 0, .47);
        brush(670, 88, .51, .26, .048, .55, .024);
        break;
      case 'ring':
        bells([659,988],.05,.36,.14);brush(370,1450,.22,.094,.01,.6,.08);
        break;
      case 'wave':
        bells([523.25, 659.25, 784], .09, .34, .195);
        break;
      case 'win':
        bells([523.25, 659.25, 784, 1046.5, 784, 1046.5], .121, .54, .195);
        tone('triangle', 261.63, 261.63, .6, .16, .605);
        tone('sine', 659.25, 659.25, .56, .099, .605);
        break;
      case 'lose':
        bells([392, 349.23, 311.13], .155, .4, .18);
        tone('triangle', 261.63, 170, .69, .215, .465, .027);
        break;
      case 'pause':
        bells([784, 523.25], .072, .21, .142);
        break;
      case 'pickup':
        bells([830.61, 1244.51], .065, .28, .17);
        break;
      case 'boss':
        [0, .28, .56].forEach((delay, i) => {
          tone('triangle', i === 2 ? 220 : 146.83, 110, .4, .226, delay, .024);
          tone('sawtooth', i === 2 ? 440 : 293.66, 220, .35, .057, delay, .031);
          brush(470, 130, .33, .196, delay);
        });
        break;
    }
  }
  window.SFX = { unlock, set, play, engine, get context(){return ctx}, level(v){if(bus)soften(bus.gain,.68*v,ctx.currentTime,.02)} };
})();

// Sketch Wings — audio for the local listener. Nothing here changes the simulation.
(()=>{
'use strict';
const cues={"pencil":["hangar",3000,9840],"erase":["hangar",15540,16080],"fold":["hangar",34320,24720],"open":["hangar",61740,23280],"snap":["hangar",87720,8400],"tap":["hangar",98820,3360],"flip":["hangar",104880,8160],"click":["hangar",115740,4560],"swish":["hangar",123000,27134],"chute":["hangar",152834,22785],"engine":["air",3000,210480],"boost":["air",216180,105115],"burst":["air",323995,28782],"boom":["air",355477,43099],"alert":["air",401276,20887],"passby":["air",424863,78327],"impact":["air",505890,15987],"start":["air",524577,49455],"deck":["air",576732,61440],"dive":["air",640872,64799],"stall":["air",708371,51140],"strain":["air",762211,32640],"breath":["air",797551,68466],"brake":["air",868717,14122],"failure":["air",885539,24995],"prop":["air",913234,63600],"comic":["air",979534,50399],"light":["air",1032633,102480],"heavy":["air",1137813,99600],"wind":["air",1240113,102480],"turb":["air",1345293,106080],"bay":["air",1454073,71040],"rocket":["air",1527813,37578],"lock":["air",1568091,9858],"flare":["air",1580649,68796],"whizz":["air",1652145,20220],"ping":["air",1675065,20327],"tear":["air",1698092,71040],"crack":["air",1771832,10589],"distant":["air",1785121,45796],"shard":["air",1833617,46945],"double":["air",1883262,19604],"hurt":["air",1905566,71040],"debris":["air",1979306,41999],"wing":["air",2024005,71040],"close":["air",2097745,43066],"mid":["air",2143511,44586],"metal":["air",2190797,46923],"shell":["air",2240420,71040],"carrier":["sea",3000,106080],"diesel":["sea",111780,148080],"sub":["sea",262560,98880],"waves":["sea",364140,156480],"bow":["sea",523320,38880],"deep":["sea",564900,103200],"splash":["sea",670800,65058],"sink":["sea",738558,66876],"diveSub":["sea",808134,71040],"surface":["sea",881874,71040],"spray":["sea",955614,45893],"naval":["sea",1004207,42907],"bubbles":["sea",1049814,71040],"underHit":["sea",1123554,71040],"aa":["sea",1197294,40389],"rain":["sky",3000,113520],"storm":["sky",119220,113520],"thunder":["sky",235440,119040],"farThunder":["sky",357180,119040],"drizzle":["sky",478920,113520],"breeze":["sky",595140,113520],"gust":["sky",711360,119040],"city":["sky",833100,113520],"luck":["radio",3000,43057],"damage":["radio",48757,44772],"failed":["radio",96229,44357],"eject":["radio",143286,45836],"respawn":["radio",191822,44464],"nice":["radio",238986,42222],"hold":["radio",283908,45203],"stormCall":["radio",331811,46997],"aboard":["radio",381508,43722],"under":["radio",427930,42416],"clear":["radio",473046,41543],"ready":["radio",517289,41828],"watch":["radio",561817,36860],"back":["radio",601377,40388],"win":["radio",644465,40157]};
const base=window.SFX, banks={}, loading={}, retry={}, loops=new Map(), playing=new Set(), last={}, routes={};
let ctx,master,external,duck,room,send,limiter,enabled=true,failed=false,mode='',prev={},match,until=0,talkAt=-10,radio,area,seq=0,nextFrame=0;
const options={master:80,motor:55,combat:85,ambient:40,radio:75,warning:90,ui:50,spatial:true,doppler:true,compact:false};
const prefs={...options};
try{const saved=JSON.parse(localStorage.getItem('sw.mix.1'));for(const k in options)if(typeof saved?.[k]===typeof options[k])prefs[k]=saved[k]}catch{}
const labels=['Master','Engine','Combat','Environment','Radio','Warnings','Interface','3D headphones','Doppler flybys','Night mode'];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const safe=fn=>(...args)=>{if(failed)return;try{return fn(...args)}catch(e){failed=true;console.warn('Sketch Wings: switching to basic sound',e);if(master)master.gain.value=0;base.level(1)}};
function aim(p,v,t=.06){if(!Number.isFinite(v)||Math.abs((p._goal??NaN)-v)<.0005)return;p._goal=v;p.setTargetAtTime(v,ctx.currentTime,t)}
function gain(to,level=1){const n=ctx.createGain();n.gain.value=level;n.connect(to);return n}
function settings(){
 if(!master)return;
 aim(master.gain,enabled&&!document.hidden?clamp(prefs.master/100):0,.015);
 base.level(enabled&&!document.hidden?clamp(prefs.master/100)*clamp(prefs.ui/50,0,1.5):0);
 for(const k in routes)aim(routes[k].gain,clamp(prefs[k]/100));
 aim(limiter.threshold,prefs.compact?-24:-10);aim(limiter.ratio,prefs.compact?10:5);
}
function panel(node){
 const box=document.createElement('details');box.style.cssText='font:600 14px system-ui;text-align:left;margin:8px auto;max-width:360px;padding:7px 12px;background:#7894a21a;border-radius:12px';
 box.innerHTML='<summary style="cursor:pointer">Audio settings</summary>';
 Object.keys(options).forEach((k,i)=>{
  const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('span');
  row.style.cssText='display:flex;align-items:center;gap:8px;margin:8px 0';row.append(labels[i]);
  const check=typeof options[k]==='boolean';input.type=check?'checkbox':'range';input.min=0;input.max=100;
  input.style.cssText='margin-left:auto;width:'+(check?'20px':'45%')+';height:20px;accent-color:#118b94';
  input.checked=!!prefs[k];input.value=prefs[k];input.dataset.mix=k;out.textContent=check?'':prefs[k]+'%';
  input.oninput=()=>{prefs[k]=check?input.checked:+input.value;out.textContent=check?'':prefs[k]+'%';settings();try{localStorage.setItem('sw.mix.1',JSON.stringify(prefs))}catch{}};
  row.append(input,out);box.append(row)
 });node.before(box)
}
const premium=()=>!!globalThis.CinematicOcean?.aaa;
const layers={turbine:'aaa-jet',surf:'aaa-sea',thump:'aaa-blast'};
for(const [key,name] of Object.entries(layers))cues[key]=[name];
function loadLayers(map){
 if(!premium())return;
 load(layers.turbine);load(layers.thump);if(map<2)load(layers.surf)
}
function load(name){
 if(!ctx||!enabled||banks[name]||loading[name]||retry[name]>Date.now())return;
 loading[name]=fetch('audio/'+name+'.mp3?v=sw87a').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(buf=>{
  const set={};
  for(const [k,[bank,start,len]] of Object.entries(cues))if(name===bank){
   if(layers[k]===name){set[k]=buf;continue}
   const rate=buf.sampleRate,n=Math.round(len*rate/24000),a=Math.round(start*rate/24000);
   if(a+n>buf.length)throw Error('Incomplete bank');
   const clip=ctx.createBuffer(1,n,rate);clip.copyToChannel(buf.getChannelData(0).subarray(a,a+n),0);set[k]=clip
  }
  banks[name]=set
 }).catch(()=>{retry[name]=Date.now()+30000}).finally(()=>{delete loading[name]})
}
function init(){
 if(!enabled||!base.context)return;
 if(!ctx){
  ctx=base.context;limiter=ctx.createDynamicsCompressor();limiter.connect(ctx.destination);
  master=gain(limiter,0);duck=gain(master);external=ctx.createBiquadFilter();external.type='lowpass';external.frequency.value=18000;external.Q.value=-.6;external.connect(duck);
  room=ctx.createDelay(.5);room.delayTime.value=.17;send=gain(room,0);room.connect(external);room.connect(gain(room,.22));
  for(const k of ['motor','ambient','combat','warning','radio','ui'])routes[k]=gain(['motor','ambient','combat'].includes(k)?external:master,0);
  routes.combat.connect(send);settings();
 }
 load('hangar');load('air');load('radio')
}
function available(k){return banks[cues[k]?.[0]]?.[k]}
function stop(h,fade=.04){
 if(!h||h.stopped)return;h.stopped=true;
 h.g.gain.cancelScheduledValues(ctx.currentTime);h.g.gain.setTargetAtTime(0,ctx.currentTime,fade/3);
 h.s.stop(Math.max(ctx.currentTime+fade,h.when+.001))
}
function position(h,x,y,z){
 if(!h.pan)return;
 const p=h.pan;
 if(p.positionX){aim(p.positionX,x,.03);aim(p.positionY,y,.03);aim(p.positionZ,z,.03)}
 else p.setPosition(x,y,z)
}
function start(k,bus,vol,rate=1,pos=null,loop=false,delay=0){
 const buf=available(k);if(!buf||!enabled||document.hidden||!ctx)return;
 const s=ctx.createBufferSource(),g=gain(routes[bus],loop?0:vol),when=ctx.currentTime+delay;
 const h={s,g,k,when,bus};s.buffer=buf;s.loop=loop;s.playbackRate.value=rate;
 if(pos&&prefs.spatial){
  const p=h.pan=ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.rolloffFactor=.36;p.refDistance=1;
  p.setPosition(...pos);s.connect(p).connect(g)
 }else s.connect(g);
 s.onended=()=>{playing.delete(h);g.disconnect();s.disconnect();h.pan?.disconnect();if(h===radio)radio=null};
 playing.add(h);s.start(when);return h
}
function can(k,sec){const now=ctx.currentTime;if(now-(last[k]??-99)<sec)return false;last[k]=now;return true}
function fx(k,vol=.6,gap=.28,bus='combat',rate=1,pos=null,delay=0){
 if(!available(k)||!enabled||document.hidden)return false;
 if((playing.size>=19&&bus!=='warning')||!can(k,gap))return true;
 const h=start(k,bus,vol,rate,pos,false,delay);
 if(h&&bus==='warning'&&prefs.warning)lower(h.s.buffer.duration/rate);
 return !!h
}
function lower(d){until=Math.max(until,ctx.currentTime+d);aim(duck.gain,.31,.025)}
function say(k,priority=false){
 if(!available(k)||!prefs.radio||!enabled||document.hidden||(!priority&&ctx.currentTime-talkAt<5)||!can(k,priority?3:10))return;
 stop(radio);radio=start(k,'radio',1.06);if(radio){talkAt=ctx.currentTime;lower(radio.s.buffer.duration)}
}
let live=new Set();
function bed(id,k,v,rate=1,bus='ambient',pos=null){
 if(!available(k)||v<.003||!prefs[bus])return;
 let h=loops.get(id);
 if(h?.k!==k){if(playing.size>=19&&pos)return;stop(h,.23);h=start(k,bus,0,rate,pos,true);if(!h)return;loops.set(id,h)}
 live.add(id);aim(h.g.gain,v,.14);aim(h.s.playbackRate,clamp(rate,.4,2),.13);if(pos)position(h,...pos)
}
function prune(){for(const [id,h] of loops)if(!live.has(id)){stop(h,.24);loops.delete(id)}}
function silence(){
 seq++;for(const h of playing)stop(h);loops.clear();mode='';prev={};match=null;talkAt=-10;until=nextFrame=0;
 for(const k in last)delete last[k];
 if(duck){aim(duck.gain,1);aim(external.frequency,18000);aim(send.gain,0)}
}
function reset(){silence();base.engine(0)}
function unlock(){base.unlock();safe(init)()}
function set(on){enabled=!!on;if(!enabled)base.engine(0);base.set(enabled);if(!enabled)safe(silence)();else if(base.context)safe(init)();if(!failed)settings()}
function shot(k){
 if(!enabled||document.hidden)return true;
 if(!ctx)return false;
 if(mode==='replay'&&!['win','lose','pause'].includes(k))return true;
 switch(k){
 case 'draw':return fx('pencil',.82,.13,'ui');
 case 'erase':return fx('erase',.8,.25,'ui');
 case 'undo':return fx('flip',.7,.13,'ui');
 case 'tap':return fx('tap',.52,.05,'ui');
 case 'assemble':fx('fold',.7,.6,'ui');fx('open',.6,.6,'ui',1,null,.38);fx('snap',.9,.6,'ui',1,null,.85);return fx('start',.35,1,'motor',1,null,1);
 case 'launch':return fx('swish',.64,.32,'ui');
 case 'rocket':fx('bay',.58,.5);return fx('rocket',.92,.5,'combat',1,null,.13);
 case 'shoot':return fx('burst',.65,.39,'combat',1+Math.random()*.08);
 case 'hit':return fx(Math.random()<.6?'ping':'crack',.38,.23,'combat',1.2);
 case 'hurt':say('damage');return fx(Math.random()<.2?'shard':'hurt',.98,.18);
 case 'tear':return fx(Math.random()<.5?'wing':'tear',.88,1);
 case 'thunder':return fx(Math.random()<.52?'thunder':'farThunder',.84,2,'ambient');
 case 'boom':return blast();
 case 'win':say('win',true);break;
 case 'pickup':say('nice');break;
 case 'ring':if(mode==='flight')say('back');break;
 case 'pause':return fx('click',.7,0,'ui')
 }
 return false
}
const trigger=safe(shot);
function play(k){if(!enabled||document.hidden)return;if(!trigger(k))base.play(({assemble:'launch',rocket:'launch'})[k]||k)}
let boomIndex=0;
function blast(vol=.91,pos=null,rate=1){
 if(!available('boom'))return false;
 if(!can('blast',.17))return true;
 if(premium()&&available('thump')){
   const range=pos?Math.hypot(...pos):0;
   fx('thump',vol*.77,.38,'combat',rate*clamp(1.04-range*.028,.76,1.04),pos,Math.min(.16,range*.018));
   vol*=.68
 }
 const list=['boom','close','mid','metal','shell','double'];
 boomIndex=(boomIndex+1+Math.floor(Math.random()*5))%6;
 return fx(list[boomIndex],vol,0,'combat',rate,pos)
}
function relative(p,q){
 const x=q.x-p.x,y=(q.y||0)-(p.y||0),z=q.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 return [(x*c-z*s)/26,y/26,-(z*c+x*s)/26]
}
function event(w,v,a,cam){
 if(!enabled||cam)return;
 if(!ctx||failed)return;
 const p=v||w.player,range=Math.hypot(a.x-p.x,(a.y||0)-(p.y||0),a.z-p.z);
 if(a.type==='spawn'&&!a.actor&&!v)say('respawn');
 if(a.type==='shot'&&a.actor&&w.planes[a.actor]){
  const q=w.planes[a.actor];if(Math.hypot(p.x-q.x,p.z-q.z)<110)fx('burst',.24,.5,'combat',.9,relative(p,q))
 }
 if(!['burst','kill','crash'].includes(a.type)||!(range<480))return;
 const pos=relative(p,a),vol=.96/(1+range/180);
 if(area<2&&a.type==='crash'&&w.planes[a.target]?.down?.cause==='Water'&&available('splash'))fx('splash',vol,.6,'combat',1,pos);
 else if(range>255&&available('distant')){
   fx('distant',vol,.65,'combat',.91,pos);
   if(premium())fx('thump',vol*.54,.65,'combat',.72,pos,.28)
 }
 else if(!blast(vol,pos))base.play('boom');
 if(a.target===0&&!v&&a.type!=='burst')fx('debris',.45,.75)
}
function takeoff(w,map,role){
 loadLayers(map);area=map;match=w;mode='flight';prev={};load('sky');if(map<2)load('sea');
 if(!ctx||!enabled)return;
 const token=seq;
 const cue=(name,fn)=>{const t=performance.now();Promise.resolve(loading[name]).then(()=>{if(token===seq&&performance.now()-t<2600&&mode==='flight')safe(fn)()})};
 cue('air',()=>{if(role==='pilot'&&!fx('start',.8,1,'motor'))base.play('launch')});
 cue('radio',()=>say(role!=='pilot'?'aboard':w.training?'ready':'luck'))
}
function replay(clip){
 if(!ctx||!enabled||document.hidden||!clip)return;
 if(mode!=='replay'){
  for(const h of playing)stop(h,.09);loops.clear();mode='replay';prev.replayHit=false;
  base.engine(0);aim(duck.gain,1);until=0;aim(external.frequency,4600);aim(send.gain,0);fx('swish',.6,0,'ui',.67)
 }
 live.clear();bed('slow','wind',.15,.53);prune();
 if(clip.impact>=0&&!prev.replayHit){prev.replayHit=true;blast(1,null,.64)}
}
function nearby(w,p){
 const list=[];
 for(const q of w.planes){
  if(q===p||q.dead||q.active===false||q.deckLaunch!=null)continue;
  const dx=q.x-p.x,dy=q.y-(p.y||0),dz=q.z-p.z,d=Math.hypot(dx,dy,dz);
  if(d>260)continue;
  const speed=((q.vx-(p.vx||0))*dx+(q.vy-(p.vy||0))*dy+(q.vz-(p.vz||0))*dz)/Math.max(d,1);
  list.push({q,d,speed})
 }
 list.sort((a,b)=>a.d-b.d);
 for(const {q,d,speed} of list.slice(0,3)){
  const pos=relative(p,q),v=clamp(1-d/260);
  bed('other'+q.id,'engine',.46*v,prefs.doppler?clamp(1-speed/520,.66,1.5):1,'motor',pos);
  if(d<106&&speed< -58&&prefs.doppler&&can('fly'+q.id,5)){
   const time=clamp(d/-speed,.28,1.3),end=relative(p,{x:q.x+(q.vx-(p.vx||0))*time*2,y:q.y+(q.vy-(p.vy||0))*time*2,z:q.z+(q.vz-(p.vz||0))*time*2});
   if(can('passby',1.25)&&playing.size<18){
    const h=start('passby','motor',.98,clamp(.86/time,.8,1.55),pos);
    if(h?.pan?.positionX)for(const [i,k] of ['positionX','positionY','positionZ'].entries()){const a=h.pan[k];a.setValueAtTime(pos[i],ctx.currentTime);a.linearRampToValueAtTime(end[i],ctx.currentTime+time*2)}
   }
  }
 }
 for(const b of w.bullets)if(!b.missile&&b.team!==p.team&&Math.hypot(b.x-p.x,b.z-p.z,b.y-(p.y||0))<28){fx('whizz',.56,.54,'combat',1,relative(p,b));break}
}
function frame(w,v,speed,cabin,air,locked,warn,map,propeller){
 if(!ctx||!enabled||document.hidden)return;
 const now=ctx.currentTime;if(now<nextFrame)return;nextFrame=now+.05;
 if(mode!=='flight'||match!==w){silence();area=map;mode='flight';match=w;nextFrame=now+.05}
 loadLayers(area);load('sky');if(area<2)load('sea');load('air');load('radio');
 const p=v||w.player,old=prev,wet=air?.wet||0,sub=v?.sub&&v.y< -7,dead=v?v.hp<=0:p.dead;
 const edge=(k,val)=>{const on=val&&!old[k];old[k]=val;return on};
 live.clear();
 if(until&&now>=until){until=0;aim(duck.gain,1,.17)}
 aim(external.frequency,sub?510:cabin?1340:18000,.09);
 aim(send.gain,area>=2&&p.y<165?.18:0);
 if(!available('engine'))base.engine(speed,w.player,cabin);else if(old.fallback!==false)base.engine(0);
 old.fallback=!available('engine');
 if(!dead){
  if(!v){
   const turn=Math.abs(p.roll),hurt=p.hp/p.maxHp<.32,accel=p.boosting;
   const key=w.climate?.mode?'comic':propeller?'prop':p.maxHp>=112?'heavy':p.maxHp<86?'light':'engine';
   const pitch=.73+speed*.41+(accel?.18:0)+(hurt?.036*Math.sin(now*13):0);
   const turbine=premium()&&!propeller&&key!=='comic'&&available('turbine');
   bed('motor',key,(cabin?.39:.61)*(turbine?.75:1),pitch,'motor');
   if(turbine)bed('turbine','turbine',(.29+.28*speed+(accel?.18:0))*(cabin?.7:1),.72+.36*speed+(accel?.09:0),'motor');
   if(key!=='engine')bed('jet','engine',.20,pitch,'motor');
   bed('air','wind',(.055+.26*speed+.14*turn)*(cabin?.52:1),.76+speed*.5);
   if(edge('boost',accel))fx('boost',.82,1,'motor');
   if(edge('brake',p.braking))fx('brake',.45,.7,'motor');
   if(edge('dive',p.vy< -37))fx('dive',.52,3,'motor');
   if(edge('stall',p.stall>.34)){fx('stall',.76,2,'motor');say('hold')}
   if(edge('bank',turn>.87))fx('strain',.38,3,'motor');
   if(turn>.87&&cabin)fx('breath',.21,6,'motor');
   if(edge('broken',hurt)){fx('failure',.76,2,'motor');say('failed',true)}
   if(hurt){fx('impact',.46,3.5);bed('shake','turb',.22,.83)}
   if(edge('rolling',p.deckLaunch!=null&&NavalFleet.launchStage(p,w.time)?.startsWith('Launch')))fx('deck',.78,3,'motor');
   if(p.deckLaunch!=null)bed('carrier','carrier',.55);
   if(p.flare&&p.flare.start!==old.flare){old.flare=p.flare.start;fx('flare',.7,1)}
   if(edge('lock',locked))fx('lock',.5,1.3,'warning');
  }else{
   bed('vessel',v.sub?'sub':v.type===0?'carrier':'diesel',.66,.84+Math.abs(v.speed||0)/120,'motor');
   if(!sub)bed('bow','bow',.5*clamp(Math.abs(v.speed||0)/22));
   if(sub)bed('depth','deep',.68);
   if(old.depth!==undefined&&old.depth!==!!sub){fx(sub?'diveSub':'surface',1,1);if(sub)say('under')}
   old.depth=!!sub;
   if(v.next>old.next&&v.next>w.time)fx(v.sub?'bubbles':'naval',.94,.7);
   if(v.aa>old.aa&&v.aa>w.time)fx('aa',.77,.45);
   old.next=v.next;old.aa=v.aa;
   if(v.hp<old.hp)fx(sub?'underHit':'spray',.81,.7);old.hp=v.hp
  }
  nearby(w,p);
  if(warn){
   if(!old.warn){old.since=now;say('watch',true)}
   fx('alert',.59,clamp(2.35-(now-old.since)*.38,.85,2.35),'warning')
  }else if(old.warn&&now-old.since>2)say('clear');
  old.warn=warn
 }else{
  base.engine(0);
  if(!old.dead&&v)fx('sink',.98,3);
  if(!v&&edge('rescue',p.rescue?.t>=0)){fx('chute',.9,2);say('eject',true)}
 }
 old.dead=dead;if(!dead)old.rescue=false;
 if(!sub){
  const alt=Math.max(0,p.y||0);
  if(area<2){
    const surf=premium()&&available('surf');
    bed('waves','waves',(surf?.36:.55)*clamp(1-alt/135));
    if(surf)bed('surf','surf',(.54+.18*wet)*clamp(1-alt/170),.94+.10*wet);
  }
  else bed('city','city',.24*clamp(1-alt/175));
  bed('high','breeze',.22*clamp((alt-180)/180));
  if(wet>.04)bed('rain',wet>.45?'rain':'drizzle',wet*.65);
  if(wet>.6)bed('storm','storm',.35*wet);
  if(edge('storm',wet>.75))say('stormCall');
  if(Math.abs(air?.gust||0)>.85)fx('gust',.3,6,'ambient')
 }
 if(w.fleet){
  for(const s of w.fleet.ships){
   const id='ship'+s.id,d=Math.hypot(p.x-s.x,p.z-s.z);
   if(s!==p&&d<430){
    if(s.hp<old[id])fx(s.hp<=0?'sink':'spray',.53,.8,'combat',1,relative(p,s));
    if(s.next>old[id+'gun'])fx('naval',.62,.7,'combat',.9,relative(p,s));
    if(s.aa>old[id+'aa'])fx('aa',.38,.63,'combat',.92,relative(p,s));
    if(!v&&s.type===0&&s.hp>0&&d<160)bed('hull','carrier',.27*(1-d/160))
   }
   old[id]=s.hp;old[id+'gun']=s.next;old[id+'aa']=s.aa
  }
 }
 prune()
}
const update=safe(frame);
window.SFX={unlock,set,play,engine:base.engine,reset(){base.engine(0);safe(silence)()},panel:safe(panel),event:safe(event),takeoff:safe(takeoff),replay:safe(replay),
 frame(...args){if(!failed)update(...args);if(failed)base.engine(args[2],args[0].player,args[3])}};
document.addEventListener('visibilitychange',safe(()=>{if(document.hidden)reset();settings()}));
})();
