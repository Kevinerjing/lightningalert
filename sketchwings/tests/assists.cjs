/* node tests/assists.cjs [match-count] [once|touch|hold|timed]. Run the production battle input and
   event handlers without a browser. No copies of the steering or firing logic. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('../dogfight.js');
require('../chalkpilots.js');
const source=fs.readFileSync(require.resolve('../combat.js'),'utf8');
const stub=()=>{},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function controls(sim,computer) {
  const elements=new Map();
  function $(key){
    if(!elements.has(key))elements.set(key,{
      value:'100',style:{},firstElementChild:{},lastElementChild:{},setAttribute:stub,
      classList:{add:stub,remove:stub,toggle:stub},setPointerCapture:stub
    });
    return elements.get(key);
  }
  const listeners={};
  const sandbox={Computer:computer,modal:{open:false},cur:null,gameForTest:sim,Math,$,$$:()=>[],clamp,read:(_,v)=>v,save:stub,icon:()=>'',SFX:{play:stub},
    PlaneRenderer:class {},window:{addEventListener:stub},matchMedia:()=>({matches:false}),
    document:{addEventListener:(k,f)=>listeners[k]=f}};
  // Expose just the test hooks inside the game's closure, before it closes.
  vm.runInNewContext(source.slice(0,source.lastIndexOf('})();'))+`
    sim=gameForTest;state='fly';W=1024;H=570;
    trail=sim.planes.map(()=>[]);setAuto(true);
    globalThis.pad={input,processEvents,
      pose:()=>[spin,tilt,zoom],
      tracking:()=>tracking,focus:()=>focus,auto:()=>auto,
      offset:()=>focus&&!focus.dead?vec(sim.player,focus):null,
      autoAimTime,
      practice(c){course=c},point(q){labels=[{x:240,y:148,r:12,p:q}]}};
    })();`,sandbox,{filename:'combat.js'});
  return {...sandbox.pad,$,
    key:(code,down=true)=>listeners[down?'keydown':'keyup']({code,preventDefault:stub}),
    pointer:(kind,x=240,y=148,pointerType='touch',button=0)=>$('#battle')['onpointer'+kind]({
      pointerId:1,pointerType,button,clientX:x,clientY:y,preventDefault:stub
    })
  };
}
// Freeze the geometry for deterministic checks. Only the game clock runs.
function scene(computer){
  const sim=new Dogfight(),pad=controls(sim,computer);
  const p=sim.player,q=sim.planes[5],other=sim.planes[6];
  for(const a of sim.planes)if(a.team)a.dead=a!==q;
  Object.assign(p,{x:0,y:225,z:0,yaw:0,pitch:0});
  Object.assign(q,{x:110,y:255,z:250,shield:0});
  Object.assign(other,{x:0,y:225,z:250,shield:0});
  function tick(){sim.time+=1/60;return pad.input()}
  function hold(){return Array.from({length:60},tick).some(c=>c.fire)}
  function mark(){pad.point(q);pad.pointer('down');pad.pointer('up');assert.equal(pad.focus(),q);assert(pad.tracking())}
  function center(){q.x=0;q.y=p.y}
  return {pad,sim,p,q,other,tick,hold,mark,center};
}
function contracts(){
  {
    const computer={enabled:true,mouse:true,setMouse(on){this.mouse=on}};
    const {pad,q,tick}=scene(computer);
    pad.point(q);
    pad.pointer('move',840,170,'mouse');
    const c=tick();assert(c.turn>0&&c.climb>0);
    pad.key('KeyM');assert(!computer.mouse);
    pad.pointer('move',900,90,'mouse');
    assert.equal(tick().turn,0,'Keyboard steering ignores mouse hover');
    pad.pointer('down',240,148,'mouse');pad.pointer('up',240,148,'mouse');
    assert(tick().fire&&!tick().fire,'A quick click should count once even between slow frames');
    assert(!pad.tracking(),'A click to fire must not also select the rival');
    pad.pointer('down',240,148,'mouse',2);assert(pad.tracking()&&pad.auto());
    assert.equal(pad.focus(),q);
    assert.equal(tick().turn,0,'Right-click only marks with Auto on');
    pad.key('KeyF');assert(!pad.tracking()&&!pad.auto());
    pad.pointer('down',240,148,'mouse',2);assert(tick().turn>0);
    pad.pointer('down',240,148,'mouse');assert(tick().fire);assert.equal(tick().turn,0);
    pad.pointer('move',650,200,'mouse');pad.pointer('up',650,200,'mouse');
    assert(pad.tracking()&&tick().turn>0,'The selected rival stays the same through a burst');
    pad.key('KeyD');assert(tick().turn>0&&!pad.tracking());pad.key('KeyD',false);
    pad.key('KeyM');assert(computer.mouse);
    pad.pointer('move',512,242,'mouse');assert(!tick().turn&&!tick().climb);
    pad.key('NumpadSubtract');assert.equal(tick().throttle,.95);
    pad.key('NumpadAdd');assert.equal(tick().throttle,1);
    pad.key('ShiftRight');assert(tick().boost);pad.key('ShiftRight',false);assert(!tick().boost);
    pad.key('KeyB');assert(tick().brake);pad.key('KeyB',false);assert(!tick().brake);
    pad.pointer('down');pad.pointer('up');assert(pad.tracking(),'Touch still selects on a hybrid');
    console.log('Desktop controls passed. Steering modes, clicks, marks, throttle, boost, brake and hybrid touch.');
  }
  // A two-finger inspection must keep its angle and hand off cleanly to one finger.
  {
    const {pad}=scene(),o=pad.$('#orbit');
    function touch(event,pointerId,clientX){o['onpointer'+event]({pointerId,clientX,clientY:120})}
    const [spin,tilt]=pad.pose();
    touch('down',1,100);touch('down',2,200);touch('move',2,250);
    assert.deepEqual([...pad.pose()],[spin,tilt,1.5]);
    touch('move',1,10);assert.equal(pad.pose()[2],1.85);
    touch('up',1,10);o.onlostpointercapture({pointerId:1});
    touch('move',2,260);assert.equal(pad.pose()[0],spin-.1);
    touch('cancel',2,260);touch('move',2,350);assert.equal(pad.pose()[0],spin-.1);
    o.onwheel({preventDefault:stub,deltaY:5000});assert.equal(pad.pose()[2],.66);
  }
  {
    const {pad,q,other,tick,hold,mark}=scene();
    mark();
    let cmd=tick();
    assert(!cmd.turn&&!cmd.climb,'Tracking and auto together must leave both axes to the player');
    assert(!cmd.fire);
    pad.key('KeyA');assert(tick().turn<0);pad.key('KeyA',false);
    pad.pointer('down',40,250);pad.pointer('move',100,190);
    cmd=tick();assert(cmd.turn>0&&cmd.climb>0);pad.pointer('up',100,190);
    pad.pointer('move',300,400,'mouse');cmd=tick();
    assert(cmd.turn<0&&cmd.climb<0);assert(pad.tracking());assert.equal(pad.focus(),q);
    other.dead=false;
    assert(!hold(),'A crossing plane must not take over a live mark');
    assert.equal(pad.focus(),q);
    q.dead=true;tick();assert(!pad.tracking(),'No automatic chaining to the next rival');
  }
  {
    const {pad,q,other,tick,mark}=scene();
    mark();q.z=3000;other.dead=false;tick();
    assert(!pad.tracking(),'Out-of-range mark must end');
  }
  {
    // Both rivals are inside the aiming circle. Moving the mark between
    // them must require a new continuous hold, even when no frame elapsed.
    const {pad,sim,q,other,mark,center}=scene();
    center();mark();other.x=12;other.dead=false;
    sim.time=8;assert(!pad.input().fire);
    sim.time=8+pad.autoAimTime-1e-6;assert(!pad.input().fire);
    sim.time=8+pad.autoAimTime;assert(pad.input().fire);
    pad.point(other);pad.pointer('down');pad.pointer('up');
    assert.equal(pad.focus(),other);assert(!pad.input().fire);
    sim.time+=pad.autoAimTime*.99;assert(!pad.input().fire);
    sim.time+=pad.autoAimTime*.02;
    const cmd=pad.input();assert(cmd.fire);assert.equal(cmd.lock,other);
    mark();assert.equal(pad.focus(),q);assert(!pad.input().fire);
    pad.key('KeyF');assert(!pad.auto()&&!pad.tracking(),'Switching off Auto must not start Chase');
  }
  for(const block of ['shield','rear','dead']){
    const {pad,p,q,tick,hold,mark,center}=scene();
    center();mark();
    assert(!tick().fire,'Auto cannot fire instantly');
    for(let n=0;n<90;n++)assert(!pad.input().fire,'Dwell must not run while the simulation is paused');
    assert(hold(),'A sustained centered mark should fire');
    if(block==='shield')q.shield=1;
    if(block==='rear')pad.key('KeyR');
    if(block==='dead')p.dead=true;
    assert(!hold(),'Auto must stop for '+block);
  }
  {
    const {pad,q,other,tick,hold,center}=scene();
    center();assert(hold(),'Unmarked Auto remains available');
    q.dead=true;other.dead=false;assert(!tick().fire,'Dwell must belong to one rival');
    assert(hold());other.x=200;assert(!tick().fire);other.x=0;
    assert(!tick().fire,'A broken aim must restart the timer');
    assert(hold());
  }
  {
    const {pad,q,other,tick,hold}=scene();
    pad.key('KeyF');assert(!pad.auto());
    pad.key('KeyT');assert(pad.tracking());assert.equal(pad.focus(),q);
    const cmd=tick();assert(cmd.turn>0&&cmd.climb>0);
    assert(!hold(),'Chase cannot fire on its own');
    pad.key('Space');
    for(let n=0;n<35;n++){
      const c=tick();assert(c.fire);assert.equal(c.turn,0,'Holding Fire must suspend automatic turns');
      assert.equal(c.climb,0,'Holding Fire must keep the current pitch');
    }
    pad.key('Space',false);assert(tick().turn>0,'Release to resume Chase');
    pad.$('#fire').onpointerdown({pointerId:2,preventDefault:stub});
    assert.equal(tick().turn,0);pad.$('#fire').onpointerup();
    assert(tick().turn>0);assert(pad.tracking());
    pad.$('#fire').onpointerdown({pointerId:2,preventDefault:stub});
    pad.$('#fire').onpointerup();
    assert(tick().fire,'One quick touch between frames should register');
    assert(!tick().fire,'One quick touch must not get stuck');
    pad.pointer('down',50,50,'mouse');assert.equal(tick().turn,0);
    pad.pointer('up',50,50,'mouse');assert(tick().turn>0,'Finishing a mouse burst must keep the same Chase');
    q.dead=true;other.dead=false;tick();assert(!pad.tracking());
    pad.key('KeyT');assert(pad.tracking());
    pad.key('KeyD');assert(tick().turn>0);assert(!pad.tracking());
  }
  {
    const {pad,tick}=scene();
    pad.key('KeyF');pad.$('#chase').onclick();assert(tick().turn>0);
    pad.key('KeyF');assert(pad.auto());
    const cmd=tick();assert(!cmd.turn&&!cmd.climb,'Enabling Auto cannot leave Chase steering');
  }
  {
    const {pad,tick}=scene();
    const guided={turn:-.3,climb:.4};
    pad.practice({guide:()=>guided});pad.key('KeyT');
    assert.equal(tick(),guided);pad.key('ArrowRight');
    const cmd=tick();assert(!pad.tracking());assert(cmd.turn>0&&!cmd.fire);
  }
  console.log('Track, Chase, aim timer, shield, rear view, death, keyboard, touch, mouse and training controls passed.');
}
// An approximate thumb test, not a human playtest. Nudge the touch stick
// five times a second toward the indicated rival with a little hand wobble.
// No boost, brake, manual fire or direct injection of a steering command.
function thumb(pad,sim){
  let next=0,dragging=false;
  return ()=>{
    if(sim.time<next)return;
    next+=.20;
    const target=pad.offset();
    if(sim.player.dead||!target){
      if(dragging)pad.pointer('cancel');
      dragging=false;return;
    }
    if(!dragging){pad.pointer('down',120,350);dragging=true}
    const x=clamp(target.bearing*2.3+.09*Math.sin(2.14*sim.time),-1,1);
    const y=clamp(target.pitch/.67+.082*Math.sin(1.46*sim.time),-1,1);
    pad.pointer('move',120+80*x,350-80*y);
  };
}
function run(i,mode){
  seed=(47771+i*131)>>>0;
  const sim=new Dogfight({pilots:ChalkPilots.roll(),difficulty:'normal',goal:12,duration:180,
    hp:54,speed:102,rate:3.6,ports:[[0,8],[-4,2],[4,2],[-7,1],[7,1]]});
  const pad=controls(sim),dt=1/30,steer=thumb(pad,sim);
  if(mode==='hold'||mode==='timed')pad.key('KeyF');
  if(mode==='hold')pad.key('Space');
  let taps=0,shots=0,trackedShots=0,checkAt=0;
  while(sim.winner===null){
    if(sim.time>=checkAt){
      checkAt+=mode==='once'?Infinity:1;
      if(!sim.player.dead&&!pad.tracking()){pad.$('#chase').onclick();taps++;}
    }
    if(mode==='touch')steer();
    // A pilot who waits for the cue and lets go between short presses.
    if(mode==='timed'&&Math.round(sim.time*30)%6===0){
      const v=pad.offset();
      pad.key('Space',!!v&&v.distance<580&&v.error<.17&&sim.time%1.1<.55);
    }
    const cmd=pad.input();
    sim.step(dt,cmd);
    for(const e of sim.events)if(e.type==='shot'&&!e.actor){
      shots++;if(pad.tracking())trackedShots++;
    }
    pad.processEvents(dt);
  }
  return {won:sim.winner===0,down:sim.player.kills,deaths:sim.player.deaths,shots,trackedShots,taps};
}
const random=Math.random;
let seed=1;
Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
try{
  contracts();
  const count=Math.max(1,Number(process.argv[2])||6);
  const mode=process.argv[3];
  const results=Array.from({length:count},(_,i)=>run(i,mode));
  const taps=mode==='once'?'tapped once at launch':'checked every second and tapped if inactive';
  const steering=mode==='touch'?'simulated touch steering':'no steering';
  const setup=mode==='hold'?'Chase, holding Fire':mode==='timed'?'Chase, timing Fire':'Auto enabled, '+steering+', no manual fire';
  console.log(count+' Normal matches. '+setup+'. Tracking button '+taps+'.');
  console.log(Object.fromEntries(Object.keys(results[0]).map(k=>[k,results.reduce((n,g)=>n+Number(g[k]),0)])));
} finally {Math.random=random}
