import { FlightGame, PLANES } from './flight-core.js?v=dd35f37bc1';
import { WebTiltController } from './motion-steering.js?v=a6a7f858b8';
import { drawFlight, drawHangar, getFlightLayout } from './renderer.js?v=bd1c27246f';

const $ = id => document.getElementById(id);
const app = $('app');
const sky = $('sky');
const context = sky.getContext('2d', { alpha: false });
const game = new FlightGame();
// Some Watch viewers expose motion APIs but close when they are used. Treat
// wrist-sized screens as touch-only before reading or constructing a sensor API.
const touchOnly = /Watch|watchOS/i.test(window.navigator?.userAgent || '') ||
  [window.innerWidth, window.screen?.width].some(width => Number.isFinite(width) && width > 0 && width <= 320);
const tiltPossible = !touchOnly && WebTiltController.isSupported();
let tilt = null;
const storageKey = 'sw.watchLite.v1';
const panels = ['boot','menu','hud','preflight','pausePanel','results','settingsPanel','helpPanel'];
const activePhases = new Set(['calibrating','countdown','playing']);
const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const touchPointers = { left: new Set(), right: new Set() };
const tapRemaining = { left: 0, right: 0 };
const TAP_SECONDS = 0.24;
const keys = new Set();
let settings = { plane:'balanced', duration:45, mode:'touch', invert:false, best:{} };
try {
  const saved=JSON.parse(localStorage.getItem(storageKey) || '{}');
  if (saved && typeof saved === 'object') {
    if (Object.prototype.hasOwnProperty.call(PLANES,saved.plane)) settings.plane=saved.plane;
    if ([30,45,60].includes(saved.duration)) settings.duration=saved.duration;
    if (saved.mode === 'tilt' && tiltPossible) settings.mode='tilt';
    settings.invert=saved.invert===true;
    if(saved.best&&typeof saved.best==='object')for(const [key,value] of Object.entries(saved.best)){
      if(/^(light|balanced|heavy):(30|45|60)$/.test(key)&&Number.isFinite(value)&&value>=0)settings.best[key]=value;
    }
  }
} catch { /* Guest play works when storage is unavailable. */ }

let phase='boot',mode=settings.mode,frameID=0,lastFrame=0,previousTick=0;
let countdown=2.4,steering=0,runToken=0,messageUntil=0,lastMissileAt=-Infinity,permissionToken=0;
let viewSize={width:184,height:224},paintedEvents={playerHits:0,enemiesDestroyed:0};
let resizeTimer=0;
app.dataset.touchOnly=String(touchOnly);
if(!tiltPossible)persist();

function persist(){try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{}}
function bestKey(){return `${settings.plane}:${settings.duration}`;}
function bestValue(){return settings.best[bestKey()] || 0;}
function text(id,value){const el=$(id),next=String(value);if(el.textContent!==next)el.textContent=next;}

function clearControls(){
  touchPointers.left.clear();touchPointers.right.clear();keys.clear();steering=0;
  tapRemaining.left=0;tapRemaining.right=0;
  $('left').classList.remove('held');$('right').classList.remove('held');
}
function nudge(direction){
  if(phase!=='playing')return;
  tapRemaining[direction==='left'?'right':'left']=0;
  // Count active simulation time, so a tap between slow frames is not lost.
  tapRemaining[direction]=Math.max(tapRemaining[direction],TAP_SECONDS);
}
function applyControlStyle(){
  game.setControlStyle(mode==='touch'?'strafe':'turn',getFlightLayout(viewSize).lateralLimit);
}
function showPhase(next){
  phase=next;app.dataset.phase=next;
  const visible={boot:['boot'],menu:['menu'],calibrating:['hud','preflight'],countdown:['hud','preflight'],playing:['hud'],paused:['hud','pausePanel'],results:['hud','results'],settings:['settingsPanel'],help:['helpPanel']}[next] || [];
  for(const id of panels)$(id).hidden=!visible.includes(id);
  const interactive=next==='playing';
  $('left').disabled=!interactive;$('right').disabled=!interactive;$('missile').disabled=!interactive;$('pause').disabled=!interactive;
  $('left').style.opacity=mode==='tilt'?'.65':'';$('right').style.opacity=mode==='tilt'?'.65':'';
  if(!activePhases.has(next)){stopLoop();clearControls();}
  if(next==='menu')drawMenu();
}

function resize(){
  const h=window.visualViewport?.height || window.innerHeight;
  app.style.setProperty('--app-height',`${Math.max(100,Math.floor(h))}px`);
  const bounds=app.getBoundingClientRect();
  viewSize={width:Math.max(100,bounds.width),height:Math.max(100,bounds.height)};
  game.setLateralLimit(getFlightLayout(viewSize).lateralLimit);
  const dpr=Math.min(window.devicePixelRatio || 1,1.5);
  sky.width=Math.round(viewSize.width*dpr);sky.height=Math.round(viewSize.height*dpr);
  context.setTransform(dpr,0,0,dpr,0,0);
  if(phase==='menu')drawMenu();else if(game.phase!=='ready')paint();
}
function resizeSoon(){window.clearTimeout(resizeTimer);resizeTimer=window.setTimeout(resize,80);}

function drawMenu(){
  const spec=PLANES[settings.plane];
  $('plane').value=settings.plane;$('duration').value=String(settings.duration);$('invertTilt').checked=settings.invert;
  text('planeStats',`HP ${spec.maxHP}\nSPD ${spec.speed}`);text('roundLabel',`${settings.duration}s`);text('bestScore',`BEST ${bestValue()}`);
  $('touchMode').setAttribute('aria-pressed',String(settings.mode==='touch'));
  $('tiltMode').setAttribute('aria-pressed',String(settings.mode==='tilt'));
  $('tiltMode').hidden=!tiltPossible;$('tiltMode').disabled=!tiltPossible;
  for(const id of ['invertTiltRow','tiltSettingsHint','tiltHelp'])$(id).hidden=!tiltPossible;
  text('menuHint',settings.mode==='tilt'?'Hold still to calibrate. Lean to turn.':'Tap arrows to move. Hold to keep moving.');
  const canvas=$('hangarPlane'),rect=canvas.getBoundingClientRect();
  if(rect.width&&rect.height){
    const dpr=Math.min(window.devicePixelRatio||1,1.5);canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);drawHangar(ctx,{width:rect.width,height:rect.height},settings.plane);
  }
}

function paint(){
  drawFlight(context,game,viewSize,{steering,reducedMotion:media?.matches===true});
}
function updateHUD(){
  text('time',Math.ceil(game.timeRemaining));text('score',game.score);text('hpNumber',Math.ceil(game.health));
  $('hpFill').style.transform=`scaleX(${Math.max(0,game.health/game.plane.maxHP)})`;
  $('hpFill').style.background=game.health<game.plane.maxHP*.25?'#ff856d':'#79f2d5';
  text('flightMode',mode==='tilt'?'TILT':'TOUCH');
  const ready=game.missileCooldown<.01;
  text('missileLabel',ready?(game.lockedTargetID===null?'NO LOCK':'MISSILE'):`${game.missileCooldown.toFixed(1)}s`);
  $('missile').dataset.ready=String(game.canFireMissile);
  $('missileFill').style.transform=`scaleX(${1-game.missileCooldown/game.missileReloadTime})`;
}
function message(value,seconds=1.8){text('combatMessage',value);messageUntil=performance.now()+seconds*1000;}

function startLoop(){
  if(frameID)return;
  lastFrame=performance.now();previousTick=lastFrame;
  frameID=requestAnimationFrame(tick);
}
function stopLoop(){
  if(frameID)cancelAnimationFrame(frameID);
  frameID=0;lastFrame=0;previousTick=0;
}
function tick(now){
  frameID=0;
  if(!activePhases.has(phase))return;
  if(document.hidden){pauseFlight('The page was hidden. Your timer is paused.');return;}
  if(now-previousTick<1000/30-1){frameID=requestAnimationFrame(tick);return;}
  const elapsed=(now-lastFrame)/1000;lastFrame=now;previousTick=now;
  // Browser suspension must never spend a round or advance enemy bullets offscreen.
  if(elapsed>2){pauseFlight('The page stopped updating. Resume when you are ready.');return;}
  const dt=Math.min(.1,Math.max(0,elapsed));
  let sensorInput=0;
  if(mode==='tilt'){
    sensorInput=tilt.update(dt);
    if(tilt.status==='calibrating'&&(phase==='playing'||phase==='countdown')){
      pauseFlight('Your screen position changed. Resume to reset the center.');
      return;
    }
    if(tilt.status==='failed'){
      const reason=tilt.reason || 'This viewer did not provide motion data.';
      tilt.stop();mode='touch';applyControlStyle();
      if(phase==='playing'){
        pauseFlight(`${reason} Use touch controls to continue.`);
        $('useTouch').hidden=false;
        return;
      }
      message('Tilt unavailable · touch controls ready',5);
      beginCountdown('Tilt unavailable. Tap or hold arrows to move.');
    }
  }
  if(phase==='calibrating'){
    $('calibration').value=Number.isFinite(tilt.progress)?tilt.progress:0;
    text('countdown',`${Math.round((tilt.progress || 0)*100)}%`);
    if(tilt.status==='ready')beginCountdown('Lean gently to turn. Tap to launch.');
  }else if(phase==='countdown'){
    countdown-=elapsed;text('countdown',Math.max(1,Math.ceil(countdown)));
    if(countdown<=0){game.setPaused(false);showPhase('playing');message(mode==='tilt'?'Lean to turn · tap to launch':'Tap or hold arrows to move',3);}
  }else if(phase==='playing'){
    // Keep active round time honest on a slow browser. The core keeps each
    // physics call bounded. Consume short taps in simulation steps too, so a
    // four-FPS watch receives the same nudge as a thirty-FPS browser.
    let remaining=elapsed;
    while(remaining>1e-7&&game.phase==='playing'){
      const step=Math.min(1/60,remaining);
      const left=touchPointers.left.size>0||keys.has('ArrowLeft')||keys.has('KeyA')||tapRemaining.left>1e-7;
      const right=touchPointers.right.size>0||keys.has('ArrowRight')||keys.has('KeyD')||tapRemaining.right>1e-7;
      const target=left||right?Number(right)-Number(left):mode==='tilt'?sensorInput*(settings.invert?-1:1):0;
      steering+=(target-steering)*(1-Math.exp(-step/.07));
      if(!Number.isFinite(steering))steering=0;
      // Banking can ease out, but a released lateral control must stop moving.
      game.update(step,game.controlStyle==='strafe'?target:steering);
      tapRemaining.left=Math.max(0,tapRemaining.left-step);
      tapRemaining.right=Math.max(0,tapRemaining.right-step);
      remaining-=step;
    }
    $('left').classList.toggle('held',touchPointers.left.size>0||tapRemaining.left>0);
    $('right').classList.toggle('held',touchPointers.right.size>0||tapRemaining.right>0);
    if(game.events.enemiesDestroyed>paintedEvents.enemiesDestroyed){message('+100 · ENEMY DOWN',1.1);paintedEvents.enemiesDestroyed=game.events.enemiesDestroyed;}
    if(game.events.playerHits>paintedEvents.playerHits){message('HIT · KEEP MOVING',1.1);paintedEvents.playerHits=game.events.playerHits;}
    if(game.phase==='finished'){finishFlight();return;}
  }
  if(messageUntil&&now>messageUntil){text('combatMessage','');messageUntil=0;}
  updateHUD();paint();
  if(activePhases.has(phase)&&!frameID)frameID=requestAnimationFrame(tick);
}

function beginCountdown(hint){
  countdown=2.4;game.setPaused(true);showPhase('countdown');
  text('preflightTitle','GET READY');text('countdown','3');text('preflightHint',hint || 'Auto flight · auto fire');$('calibration').hidden=true;
  startLoop();
}

function requestGameFullscreen(){
  const root=document.documentElement;
  if(!root||document.fullscreenElement||document.webkitFullscreenElement)return;
  const request=root.requestFullscreen || root.webkitRequestFullscreen;
  if(typeof request!=='function')return;
  try{
    // A request is not proof of entry. CSS :fullscreen only activates after the
    // browser grants it. Unsupported viewers keep their ordinary usable viewport.
    const pending=request===root.requestFullscreen?request.call(root,{navigationUI:'hide'}):request.call(root);
    if(pending&&typeof pending.catch==='function')pending.catch(()=>{});
  }catch{ /* Fullscreen denial must never stop a flight. */ }
}

async function prepareFlight(resuming=false){
  if(activePhases.has(phase))return;
  if(!tiltPossible){settings.mode='touch';mode='touch';}
  // Fullscreen and motion permission can compete for user activation. Touch
  // takeoff requests fullscreen synchronously; phone tilt keeps that gesture for
  // its permission prompt. Watch viewers currently have no fullscreen API.
  if((resuming?mode:settings.mode)==='touch')requestGameFullscreen();
  const token=++runToken;clearControls();tilt?.stop();
  if(!resuming){
    mode=settings.mode;
    const seed=new Uint32Array(1);
    if(window.crypto?.getRandomValues)window.crypto.getRandomValues(seed);else seed[0]=Date.now()>>>0;
    game.start({plane:settings.plane,duration:settings.duration,seed:seed[0],
      controlStyle:mode==='touch'?'strafe':'turn',lateralLimit:getFlightLayout(viewSize).lateralLimit});
    paintedEvents={playerHits:0,enemiesDestroyed:0};lastMissileAt=-Infinity;
  }else applyControlStyle();
  game.setPaused(true);$('useTouch').hidden=true;messageUntil=0;text('combatMessage','');
  updateHUD();paint();
  if(mode==='tilt'){
    if(!tilt)tilt=new WebTiltController();
    showPhase('calibrating');text('preflightTitle','SET YOUR CENTER');text('countdown','…');text('preflightHint','Hold your wrist comfortably and still.');$('calibration').hidden=false;$('calibration').value=0;
    try{
      // Keep this call in the button's user-activation stack for iOS motion permission.
      permissionToken=token;
      const permitted=await tilt.enable();
      if(permissionToken===token)permissionToken=0;
      if(token!==runToken)return;
      if(document.hidden){pauseFlight('Return to this page to resume.');return;}
      if(!permitted||tilt.status==='failed'){
        mode='touch';tilt.stop();applyControlStyle();message('Tilt unavailable · touch controls ready',5);beginCountdown('Tilt unavailable. Tap or hold arrows to move.');
      }else startLoop();
    }catch{
      if(permissionToken===token)permissionToken=0;
      if(token!==runToken)return;
      mode='touch';tilt.stop();applyControlStyle();beginCountdown('Tilt unavailable. Tap or hold arrows to move.');
    }
  }else beginCountdown('Tap arrows to move. Hold to keep moving. Auto fire.');
}

function pauseFlight(reason='Your timer is paused. Resume when you are ready.'){
  if(!activePhases.has(phase))return;
  runToken++;game.setPaused(true);tilt?.stop();clearControls();text('pauseReason',reason);showPhase('paused');updateHUD();paint();
}
function goMenu(){
  runToken++;game.setPaused(true);tilt?.stop();clearControls();mode=settings.mode;showPhase('menu');resize();
}
function finishFlight(){
  runToken++;tilt?.stop();clearControls();game.setPaused(true);
  const oldBest=bestValue();settings.best[bestKey()]=Math.max(oldBest,game.score);persist();
  text('resultEyebrow',game.health>0?'MISSION COMPLETE':'AIRCRAFT DOWN');text('resultScore',game.score);
  text('resultDetails',`${game.kills} ${game.kills===1?'kill':'kills'} · ${Math.round(game.elapsedTime)}s flown`);
  text('resultBest',game.score>oldBest?'NEW BEST ON THIS BROWSER':`BEST ON THIS BROWSER · ${bestValue()}`);
  showPhase('results');updateHUD();paint();
}
function launchMissile(){
  if(phase!=='playing')return;
  const now=performance.now();if(now-lastMissileAt<200)return;lastMissileAt=now;
  if(game.fireMissile())message('MISSILE AWAY',.8);
  else message(game.missileCooldown>0?'MISSILE RELOADING':'TURN TOWARD A TARGET',1);
  updateHUD();
}

function bindTurn(button,direction){
  const held=touchPointers[direction];
  let lastPhysicalAt=-Infinity,lastTouchAt=-Infinity;
  const press=id=>{
    if(phase!=='playing'||held.has(id))return;
    lastPhysicalAt=performance.now();held.add(id);nudge(direction);button.classList.add('held');
  };
  const release=(id,cancelled=false)=>{
    if(!held.delete(id))return;
    lastPhysicalAt=performance.now();
    if(cancelled)tapRemaining[direction]=0;
    button.classList.toggle('held',held.size>0||tapRemaining[direction]>0);
  };
  if(window.PointerEvent){
    button.addEventListener('pointerdown',event=>{if(typeof event.button==='number'&&event.button!==0)return;event.preventDefault();press(event.pointerId);try{button.setPointerCapture(event.pointerId);}catch{}});
    button.addEventListener('pointerup',event=>release(event.pointerId));
    for(const kind of ['pointercancel','lostpointercapture'])button.addEventListener(kind,event=>release(event.pointerId,true));
  }else{
    button.addEventListener('touchstart',event=>{event.preventDefault();lastTouchAt=performance.now();for(const t of event.changedTouches)press(t.identifier);},{passive:false});
    for(const kind of ['touchend','touchcancel'])window.addEventListener(kind,event=>{lastTouchAt=performance.now();for(const t of event.changedTouches)release(t.identifier,kind==='touchcancel');},{passive:true});
    button.addEventListener('mousedown',event=>{if(performance.now()-lastTouchAt<800||(typeof event.button==='number'&&event.button!==0))return;event.preventDefault();press('mouse');});window.addEventListener('mouseup',()=>release('mouse'));
  }
  button.addEventListener('contextmenu',event=>event.preventDefault());
  button.addEventListener('click',event=>{
    event.preventDefault();
    // A viewer or accessibility action may emit only click. Do not count the
    // compatibility click following an already handled pointer/touch twice.
    if(event.detail!==0&&performance.now()-lastPhysicalAt<800)return;
    nudge(direction);
  });
  return release;
}
const releaseTurn={left:bindTurn($('left'),'left'),right:bindTurn($('right'),'right')};
// Some embedded viewers expose PointerEvent but reject pointer capture.
for(const kind of ['pointerup','pointercancel'])window.addEventListener(kind,event=>{
  for(const direction of ['left','right'])releaseTurn[direction](event.pointerId,kind==='pointercancel');
});
$('missile').addEventListener('click',launchMissile);
// A short arena tap fires; dragging the page or opening a system menu does not.
let arenaTouch=null;
if(window.PointerEvent){
  sky.addEventListener('pointerdown',event=>{if(phase==='playing')arenaTouch={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};});
  sky.addEventListener('pointerup',event=>{if(arenaTouch?.id===event.pointerId&&performance.now()-arenaTouch.time<350&&Math.hypot(event.clientX-arenaTouch.x,event.clientY-arenaTouch.y)<12)launchMissile();arenaTouch=null;});
  sky.addEventListener('pointercancel',()=>{arenaTouch=null;});
}else sky.addEventListener('click',launchMissile);

$('start').addEventListener('click',()=>prepareFlight());$('again').addEventListener('click',()=>prepareFlight());
$('pause').addEventListener('click',()=>pauseFlight());$('resume').addEventListener('click',()=>prepareFlight(true));
$('useTouch').addEventListener('click',()=>{mode='touch';prepareFlight(true);});
for(const id of ['quit','backMenu','cancelFlight'])$(id).addEventListener('click',goMenu);
$('plane').addEventListener('change',event=>{settings.plane=event.target.value;persist();drawMenu();});
$('duration').addEventListener('change',event=>{settings.duration=Number(event.target.value);persist();});
$('invertTilt').addEventListener('change',event=>{settings.invert=event.target.checked;persist();});
$('touchMode').addEventListener('click',()=>{settings.mode='touch';mode='touch';persist();drawMenu();});
$('tiltMode').addEventListener('click',()=>{if(!tiltPossible)return;settings.mode='tilt';mode='tilt';persist();drawMenu();});
$('openSettings').addEventListener('click',()=>showPhase('settings'));$('closeSettings').addEventListener('click',goMenu);
$('openHelp').addEventListener('click',()=>showPhase('help'));$('closeHelp').addEventListener('click',goMenu);

window.addEventListener('keydown',event=>{
  if(!activePhases.has(phase)&&phase!=='paused')return;
  if(['ArrowLeft','ArrowRight','KeyA','KeyD','Space','KeyP','Escape'].includes(event.code))event.preventDefault();
  if(phase==='playing'&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(event.code)){
    if(!keys.has(event.code))nudge(event.code==='ArrowLeft'||event.code==='KeyA'?'left':'right');
    keys.add(event.code);
  }
  if(!event.repeat&&event.code==='Space')launchMissile();
  if(!event.repeat&&(event.code==='KeyP'||event.code==='Escape')){if(phase==='paused')prepareFlight(true);else pauseFlight();}
});
window.addEventListener('keyup',event=>keys.delete(event.code));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseFlight('The page was hidden. Your timer is paused.');});
window.addEventListener('pagehide',()=>{pauseFlight('The page was closed. Resume when you are ready.');tilt?.stop();});
window.addEventListener('blur',()=>{clearControls();if(activePhases.has(phase)&&!(phase==='calibrating'&&permissionToken===runToken))pauseFlight('Return to the game when you are ready.');});
window.addEventListener('resize',resizeSoon);window.visualViewport?.addEventListener('resize',resizeSoon);
document.addEventListener('fullscreenchange',resizeSoon);document.addEventListener('webkitfullscreenchange',resizeSoon);
window.addEventListener('orientationchange',()=>{if(activePhases.has(phase))pauseFlight('The screen rotated. Resume to reset the center.');resizeSoon();});

text('capabilityStatus',touchOnly?'Touch controls are ready. Tilt is switched off on wrist-sized screens for stability.':tiltPossible?'Touch controls are ready. Optional tilt is available on compatible phones.':'Touch controls are ready. Tilt is unavailable in this viewer.');
showPhase('menu');resize();
