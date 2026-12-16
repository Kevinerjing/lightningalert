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
  window.SFX = { unlock, set, play, engine };
})();
