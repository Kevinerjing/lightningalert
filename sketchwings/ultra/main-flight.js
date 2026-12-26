(()=>{
'use strict';
/* Browser gamepads and local two-seat air battles. No changes to network seats. */
const WingPads=(()=>{
 'use strict';
 const find=s=>document.querySelector(s), button=find('#localPlay');
 const panel=find('#padPanel'), setup=find('#padSetup'), mode=find('#padLayout');
 const arena=find('#duel'), pauseBox=find('#duelPause'), screens=[...arena.querySelectorAll('canvas')];
 const held=new Set(), pointers=[{},{}];
 let previous=new Map(), devices=[], match=null, engine, last, token, paused=false, finished=false, lost=false;
 const clamp=n=>Math.max(-1,Math.min(1,n));
 const axis=n=>Math.sign(n||0)*Math.max(0,(Math.abs(n||0)-.16)/.84);
 function poll(){
   let list=[];
   try{list=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false)}catch{}
   devices=list.map(p=>{
     const key=p.index+'/'+p.id, before=previous.get(key)||[];
     const buttons=p.buttons.map(b=>b.pressed||b.value>.52);
     return {key,id:p.id,axes:p.axes.map(axis),buttons,hit:i=>buttons[i]&&!before[i]};
   });
   previous=new Map(devices.map(p=>[p.key,p.buttons]));
   return devices;
 }
 function read(p,side){
   if(!p)return {};
   const b=p.buttons,a=p.axes,hit=p.hit;
   // Combined Joy-Con: hold each half horizontally with its rail facing up.
   if(side===0)return {turn:a[1]||0,climb:a[0]||0,fire:b[14]||b[15],camera:hit(10),special:b[12],boost:b[4],flare:hit(13),pause:hit(8)};
   if(side===1)return {turn:-a[3]||0,climb:-a[2]||0,fire:b[0]||b[3],camera:hit(11),special:b[1],boost:b[5],flare:hit(2),pause:hit(9)};
   const single=/joy.con/i.test(p.id)&&!/L\+R|pair/i.test(p.id);
   return {turn:a[0]||0,climb:-a[1]||0,fire:b[7]||single&&b[0],special:b[6]||single&&b[1],
     brake:b[4],boost:b[5],flare:hit(0)&&!single,track:hit(1)&&!single,camera:hit(3),
     mode:hit(2),pause:hit(9)||hit(8),power:+!!b[12]-!!b[13],pan:a[2]||0,tilt:-a[3]||0};
 }
 function refresh(){
   if(match)return;
   const pads=poll(), count=pads.length;
   button.classList.toggle('paired',!!count);
   if(!panel.open)return;
   const line=count?pads.map((p,i)=>(i+1)+' · '+p.id).join('   /   '):'Press a button on each paired controller to connect.';
   if(find('#padNames').textContent!==line)find('#padNames').textContent=line;
   const canSplit=pads[0]?.axes.length>=4;
   mode.options[1].disabled=!count;mode.options[2].disabled=count<2;mode.options[3].disabled=!canSplit;
   if(mode.selectedOptions[0]?.disabled||!mode.dataset.manual)
     mode.value=count>=2?'two':canSplit&&/joy.con/i.test(pads[0].id)?'split':count?'mixed':'keys';
   find('#padGuide').textContent={
     keys:'P1 · WASD + Space / Q / Shift / F     •     P2 · Arrows + Enter / M / N / J',
     mixed:'P1 · WASD + Space / Q / Shift / F     •     P2 · Controller 1',
     two:'P1 · Controller 1     •     P2 · Controller 2',
     split:'Hold each Joy-Con sideways, rail up. P1 · ← or → fires, ↑ special, ↓ action. P2 · B or X fires, A special, Y action. Click stick for camera.'
   }[mode.value];
   find('#padGuide').title='Steer · Fire / Special / Boost / Flares';
   find('#padTest').textContent=pads.slice(0,2).map(p=>p.axes.slice(0,4).map(v=>v.toFixed(1)).join('  ')).join('   |   ');
 }
 button.onclick=()=>{
   if(match||engine.busy())return;
   delete mode.dataset.manual;engine.prepare();panel.showModal();refresh();
 };
 mode.onchange=()=>{mode.dataset.manual='1';refresh()};
 find('#padClose').onclick=()=>panel.close();
 setup.onsubmit=e=>{
   e.preventDefault();refresh();
   if(!engine.start())return;
   const ids=devices.map(p=>p.key);
   match={layout:mode.value,ids:mode.value==='keys'?[]:ids.slice(0,mode.value==='two'?2:1)};
   panel.close();arena.hidden=false;finished=false;lost=false;run();
 };
 function reset(){
   held.clear();pointers[0]={};pointers[1]={};
   arena.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'));
 }
 function run(){
   reset();poll();paused=false;pauseBox.hidden=true;last=performance.now();token=requestAnimationFrame(tick);
 }
 function stop(title,end=false){
   cancelAnimationFrame(token);engine.silence();reset();paused=true;finished=end;pauseBox.hidden=false;
   find('#duelTitle').textContent=title;find('#duelResume').textContent=end?'Rematch':'Resume';
   find('#duelResume').focus({preventScroll:true});
 }
 function leave(){
   cancelAnimationFrame(token);reset();arena.hidden=true;match=null;engine.leave();
 }
 find('#duelLeave').onclick=leave;
 find('#duelResume').onclick=()=>{
   if(!match||!paused)return;
   if(finished){if(!engine.start())return;finished=false}
   if(lost){
     const list=poll();
     if(list.length<match.ids.length||match.layout==='split'&&list[0]?.axes.length<4)return;
     match.ids=list.slice(0,match.ids.length).map(p=>p.key);lost=false;
   }
   run();
 };
 function toggle(){if(paused)find('#duelResume').click();else stop('Flight paused')}
 function command(i,list){
   const {layout,ids}=match;
   const pad=read(list.find(p=>p.key===ids[layout==='two'?i:0]),layout==='split'?i:null);
   const c=layout==='mixed'&&!i?{}:pad;
   const k=code=>+held.has(code),p=pointers[i];
   return {turn:clamp((c.turn||0)+(p.x||0)+(i?k('ArrowRight')-k('ArrowLeft'):k('KeyD')-k('KeyA'))),
     climb:clamp((c.climb||0)+(p.y||0)+(i?k('ArrowUp')-k('ArrowDown'):k('KeyW')-k('KeyS'))),
     fire:c.fire||p.fire||k(i?'Enter':'Space'),special:c.special||p.special||k(i?'KeyM':'KeyQ'),
     boost:c.boost||k(i?'KeyN':'ShiftLeft'),brake:c.brake||k(i?'KeyU':'KeyB'),flare:c.flare||k(i?'KeyJ':'KeyF'),pause:c.pause,
     camera:c.camera||k(i?'KeyI':'KeyC')||p.camera,track:c.track||p.track||k(i?'KeyL':'KeyT'),
     pan:c.pan||0,tilt:c.tilt||0,reverse:c.mode||k(i?'KeyK':'KeyX'),
     eject:k(i?'KeyO':'KeyE')||c.fire||p.fire, power:c.power||0};
 }
 function tick(now){
   if(!match||paused)return;
   const list=poll();
   if(match.ids.some(id=>!list.some(p=>p.key===id))){lost=true;stop('Reconnect controller to resume');return}
   const inputs=[command(0,list),command(1,list)];
   if(inputs.some(c=>c.pause)){stop('Flight paused');return}
   const end=engine.step(Math.min(.2,Math.max(0,(now-last)/1000)),inputs,screens);
   last=now;
   if(end!==null){stop(end);return}
   token=requestAnimationFrame(tick);
 }
 for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
   if(panel.open){release();e.stopImmediatePropagation();return}
   if(!match||e.ctrlKey||e.altKey||e.metaKey)return;
   e.stopImmediatePropagation();
   if(e.code==='Escape'||e.code==='KeyP'){
     e.preventDefault();if(type==='keydown'&&!e.repeat)toggle();return
   }
   if(paused){if(e.code==='Enter'&&e.repeat)e.preventDefault();return}
   e.preventDefault();if(type==='keydown')held.add(e.code);else held.delete(e.code);
 },true);
 window.addEventListener('blur',()=>{if(match&&!paused)stop('Flight paused')});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&match&&!paused)stop('Flight paused')});
 screens.forEach((canvas,i)=>{
   let drag;
   canvas.onpointerdown=e=>{
     if(paused)return;
     drag=e.pointerId;canvas.setPointerCapture(drag);
     pointers[i].start=[e.clientX,e.clientY];
   };
   canvas.onpointermove=e=>{
     const p=pointers[i];if(drag!==e.pointerId||!p.start)return;
     p.x=clamp((e.clientX-p.start[0])/68);p.y=clamp((p.start[1]-e.clientY)/68);
   };
   canvas.onlostpointercapture=()=>{drag=null;pointers[i].x=pointers[i].y=0};
   canvas.parentElement.querySelectorAll('[data-push]').forEach(b=>{
     b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pointers[i][b.dataset.push]=true;b.classList.add('pressed')};
     b.onlostpointercapture=()=>{pointers[i][b.dataset.push]=false;b.classList.remove('pressed')};
   });
 });
 find('#duelStop').onclick=toggle;
 // Menu input is sampled only outside live gameplay. Reuse native buttons and
 // form events so pointer, keyboard and gamepad paths share validation.
 const nav={root:null,item:null,mark:null,edit:null,dir:'',next:0,enabled:false,pad:null};
 const memory=new WeakMap();
 const help=document.createElement('div');
 help.id='padLegend';help.setAttribute('popover','manual');help.setAttribute('aria-hidden','true');
 document.body.append(help);
 const selector='button,select,input:not([type=hidden]),textarea,a[href],[role=button],[tabindex="0"]:not(canvas)';
 const visible=el=>!!el?.isConnected&&!el.closest('[hidden],[inert],[aria-hidden=true]')&&
   !el.matches(':disabled,[aria-disabled=true]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible';
 function rootNow(){
   if(match)return paused?pauseBox:null;
   if(!engine||engine.flying())return null;
   const dlg=document.activeElement?.closest('dialog[open]')||[...document.querySelectorAll('dialog[open]')].at(-1);
   if(dlg)return dlg;
   for(const id of ['#paintPanel','#showroom','#hangar']){const el=find(id);if(visible(el))return el}
   return null
 }
 function clearMark(){
   nav.mark?.classList.remove('padFocus','padChanging');nav.mark=null;
   help.hidePopover?.();
   help.hidden=true
 }
 function release(){
   if(!nav.enabled)return;
   if(nav.edit)finishChoice(false);
   clearMark();nav.enabled=false;nav.root=nav.item=nav.edit=null;nav.dir=''
 }
 window.addEventListener('pointerdown',release,true);
 window.addEventListener('keydown',release,true);
 window.addEventListener('blur',release);
 function targets(root){
   return [...root.querySelectorAll(selector)].filter(el=>visible(el)&&
     (!el.closest('label')||!el.matches('[tabindex]')||!el.querySelector('input'))&&
     (el.matches('input[type=radio]')||getComputedStyle(el).pointerEvents!=='none'))
 }
 function prefer(root,list){
   const preferred=root===panel?'#pairMode':root===pauseBox?'#duelResume':
     root.id==='hangar'?'.pairEdit #pairDone,#applyDraft,#localPlay,#fly':
     '#swWelcomeEnter,#swTrailerClose,.resume,.stay,.again,#fightNow,.apply';
   return preferred.split(',').map(sel=>list.find(el=>el.matches(sel))).find(Boolean)||list.find(el=>!el.matches('.close,[aria-label="Close"]'))||list[0]
 }
 function highlight(el,p){
   clearMark();if(!el)return;
   nav.item=el;memory.set(nav.root,el);
   const mark=el.matches('input[type=radio]')?el.closest('label')||el:el;
   nav.mark=mark;mark.classList.add('padFocus');
   if(nav.edit)mark.classList.add('padChanging');
   if(!el.matches('input:not([type=radio],[type=checkbox],[type=range]),textarea'))el.focus({preventScroll:true});
   mark.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
   const rect=mark.getBoundingClientRect();
   if(nav.root===panel&&el!==find('#duelStart')){
     const top=find('#duelStart').getBoundingClientRect().top;
     if(rect.bottom>top-12&&rect.top<panel.getBoundingClientRect().bottom)panel.scrollTop+=rect.bottom-top+16
   }
   const nintendo=isNintendo(p);
   const ok=nintendo?'A':'A / ×',cancel=nintendo?'B':'B / ○';
   const plus=nintendo?'+':'Start';
   const note=nav.edit?'↕ Change   '+ok+' Apply   '+cancel+' Cancel':
     nav.root===panel?'↕ Move   ← → Change   '+ok+' Select   '+cancel+' Back   '+plus+' Play':
     nav.root.id==='hangar'&&!nav.root.classList.contains('designing')?'Move   '+ok+' Select   '+plus+' 2P   L / R Cycle':
     'Move   '+ok+' Select   '+cancel+' Back   L / R Cycle';
   help.textContent=note;help.hidden=false;
   help.classList.toggle('padTop',nav.root===panel?mark.getBoundingClientRect().top>72:mark.getBoundingClientRect().bottom>innerHeight-70);
   if(help.showPopover)help.showPopover()
 }
 function syncRoot(p){
   const root=rootNow();
   if(!root){release();return null}
   if(nav.root===root&&visible(nav.item)&&root.contains(nav.item))return root;
   if(nav.edit)finishChoice(false);
   nav.root=root;nav.item=null;
   const list=targets(root),old=memory.get(root);
   const from=old&&list.includes(old)&&root!==pauseBox?old:prefer(root,list);
   highlight(from,p);return root
 }
 function cycle(el,amount){
   const options=[...el.options].filter(o=>!o.disabled&&!o.hidden&&!o.closest('optgroup:disabled'));
   if(options.length<2)return;
   const pos=options.indexOf(el.selectedOptions[0]);
   el.selectedIndex=options[(pos+amount+options.length)%options.length].index;
   if(el===mode)mode.dataset.manual='1';
   if(!nav.edit)commitSelect(el)
 }
 function commitSelect(el){
   for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
 }
 function finishChoice(keep){
   const {el,value}=nav.edit;nav.edit=null;
   if(!keep)el.value=value;
   else if(el.value!==value)commitSelect(el);
 }
 function move(dir,p){
   const el=nav.item,list=targets(nav.root);
   if(!el||!list.length)return;
   const x=dir==='left'||dir==='right',sign=['up','left','prev'].includes(dir)?-1:1;
   if(el.matches('select')&&(x||nav.edit)){
     cycle(el,sign);highlight(el,p);return
   }
   if(el.matches('input[type=range]')&&x){
     if(sign>0)el.stepUp();else el.stepDown();
     el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return
   }
   let next=null;
   // Settings read top to bottom. In the hangar use the visible layout.
   if(nav.root!==panel&&nav.root!==pauseBox&&dir!=='prev'&&dir!=='next'){
     const a=el.getBoundingClientRect();let best=Infinity;
     for(const other of list){
       if(other===el)continue;
       const b=other.getBoundingClientRect();
       const dx=(b.left+b.right-a.left-a.right)/2,dy=(b.top+b.bottom-a.top-a.bottom)/2;
       const forward=sign*(x?dx:dy),cross=Math.abs(x?dy:dx);
       if(forward<5||cross>forward*3+40)continue;
       const cost=forward+cross*2.3;
       if(cost<best){best=cost;next=other}
     }
   }
   highlight(next||list[(list.indexOf(el)+sign+list.length)%list.length],p)
 }
 function goBack(root){
   if(root===pauseBox){if(finished||lost)leave();else toggle();return}
   if(root.matches('dialog')){
     if(root===panel){panel.close();return}
     if(root.dispatchEvent(new Event('cancel',{cancelable:true})))root.close();
     return
   }
   if(root.id==='paintPanel')find('#paintCancel')?.click();
   else if(root.id==='showroom')find('#edit')?.click();
   else if(visible(find('#cancelNose')))find('#cancelNose').click();
   else if(visible(find('#toHangar')))find('#toHangar').click();
   else if(visible(find('#cancelDraft')))find('#cancelDraft').click()
 }
 function act(key,p){
   nav.enabled=true;nav.pad=p;
   const root=syncRoot(p),el=nav.item;if(!root||!el)return;
   if(key==='cancel'){
     if(nav.edit)finishChoice(false);else goBack(root)
   }else if(key==='start'){
     if(nav.edit)finishChoice(true);
     if(root===panel){const play=find('#duelStart');if(visible(play))play.click()}
     else if(root===pauseBox)toggle();
     else if(root.id==='hangar'&&visible(button))button.click();
     else if(root.querySelector('.resume'))engine.resume();
     else if(root.id==='swWelcome')find('#swWelcomeEnter').click();
     else if(root.id==='showroom')find('#fightNow')?.click()
   }else if(key==='select'){
     if(nav.edit)finishChoice(true);
     else if(el.matches('select'))nav.edit={el,value:el.value};
     else {el.focus({preventScroll:true});el.click()}
   }else {move(key,p);return}
   if(nav.enabled&&syncRoot(p)===root&&nav.item===el)highlight(el,p)
 }
 const isNintendo=p=>/Nintendo|Joy.Con|Switch|Pro Controller|057e/i.test(p.id);
 function menuInput(){
   if(!devices.length||document.hidden||!document.hasFocus()){release();return}
   if(nav.enabled)syncRoot(nav.pad);
   else if(!attached||fresh){nav.enabled=true;nav.pad=devices[0];syncRoot(nav.pad)}
   attached=true;fresh=false;
   let direction='',source;
   for(const p of devices){
     const b=p.buttons,a=p.axes,sw=isNintendo(p);
     const key=p.hit(9)||p.hit(8)?'start':p.hit(sw?1:0)?'select':p.hit(sw?0:1)?'cancel':
       p.hit(4)?'prev':p.hit(5)?'next':'';
     if(key){nav.dir='';act(key,p);return}
     const dx=+!!b[15]-+!!b[14],dy=+!!b[13]-+!!b[12];
     const split=match?.layout==='split'||panel.open&&mode.value==='split';
     const right=split&&Math.hypot(a[2],a[3])>Math.hypot(a[0],a[1]);
     const stickX=split?(right?-a[3]:a[1]):a[0]||0,stickY=split?(right?a[2]:-a[0]):a[1]||0;
     const x=dx||dy?dx:stickX,y=dx||dy?dy:stickY;
     if(!Number.isFinite(x+y)||Math.max(Math.abs(x),Math.abs(y))<.52)continue;
     direction=Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up';source=p;break
   }
   const now=performance.now();
   if(!direction){nav.dir='';return}
   const first=direction!==nav.dir;
   if(first||now>=nav.next){
     nav.dir=direction;nav.next=now+(first?390:155);act(direction,source)
   }
 }
 let lastStatus=0,attached=false,fresh=true;
 setInterval(()=>{
   if(match&&!paused||!engine||engine.flying()){fresh=true;release();return}
   if(document.hidden)return;
   const now=performance.now();
   if(!match&&now-lastStatus>=125){refresh();lastStatus=now}
   else poll();
   if(!devices.length)attached=false;
   menuInput()
 },32);
 return {bind(api){engine=api},solo(){return read(poll()[0])}};
})();

const pc=globalThis.Computer;
const game=$('#arena'),preview=$('#showroom'),battle=$('#battle'),orbit=$('#orbit'),hangar=$('#hangar');
const PI=Math.PI,T=2*PI,ang=x=>Math.atan2(Math.sin(x),Math.cos(x)),bound=x=>clamp(x,-1,1);
const renderer=new PlaneRenderer(),ghostRenderer=new PlaneRenderer();
let skyBuffer=null,skyG=null,skyScale=0;
function skyLayer(){
 const s=Math.min(dpr,Math.sqrt(pixels/(W*H)));
 if(s>=dpr*.94)return g;
 if(!skyBuffer){
   skyBuffer=document.createElement('canvas');
   skyG=skyBuffer.getContext('2d',{alpha:false});
 }
 if(skyScale!==s||skyBuffer.width!==Math.round(W*s)||skyBuffer.height!==Math.round(H*s)){
   skyScale=s;skyBuffer.width=Math.round(W*s);skyBuffer.height=Math.round(H*s);skyG.setTransform(s,0,0,s,0,0)
 }
 return skyG
}
let state='edit',model=null,g,W,H,dpr,frame,last=0,sim,view,cam,focus,auto=false,tracking=false,
 pointer=null,keys=new Set(),boost=false,labels=[],manual=null,fading=0,chain=0,flash=0,
 effects=[],trail=[],feeds=[],watch=0,noticeEnd=0,dragging=null,pinch=null,displayTime=0;
let navalFeedback=null,gunPan=0,gunTilt=0,shipSteer=0,contactId=null,contactLife=null,radarVisible=read('seaRadarVisible',true)!==false;
let behind=false,missileMode=false,seaTurnTarget=null,seaUTurn=false,seaSteer=0,seaDepth=0;
const seaViewTools=$('#seaViewTools'),findContactBtn=$('#findContact'),releaseContactBtn=$('#releaseContact'),radarToggle=$('#radarToggle'),shipControls=$('#shipControls'),seaControls=$('#seaControls'),uturnBtn=$('#subUturn'),scopeBtn=$('#subScope');
const modeBtn=$('#weaponMode');
function switchMode(){
 if(state!=='fly'||course)return;
 const vessel=SeaRoles.vessel(sim,0);if(vessel?.sub)return;
 if(vessel){missileMode=!missileMode;releaseContact(false);gunTilt=clamp(gunTilt,-.5,NavalFleet.sightLimit(missileMode));modeBtn.setAttribute('aria-pressed',missileMode);message(missileMode?'Anti-air guns':'Deck guns',1);return}
 missileMode=!missileMode;clearAim();tapFire=false;
 modeBtn.setAttribute('aria-pressed',missileMode);
 message(missileMode?sim.player.missile.style+' missile · '+sim.player.missile.damage+' damage':'Gun · Regular fire',1.35)
}
modeBtn.onclick=switchMode;
const flareBtn=$('#flares');
function useFlares(){
 if(state!=='fly'||course||modal.open||sim.player.dead||SeaRoles.vessel(sim,0))return;
 if(online())Online.flare();
 else sim.deploy(0)
}
flareBtn.onclick=useFlares;
function flareHud(p){
 const wait=Math.max(0,(p.charges?p.flareReady:p.refill)-sim.time);
 const label=wait>.001?Math.ceil(wait)+'s':'Flares';
 text(flareBtn.lastElementChild,label+' '+p.charges);
 const busy=p.dead||wait>.001||!p.charges;
 if(flareBtn.disabled!==busy)flareBtn.disabled=busy;
 const fill=p.charges===3?100:clamp(1-(p.refill-sim.time)/15,0,1)*100;
 flareBtn.style.setProperty('--refill',Math.floor(fill)+'%')
}
let cockpit=false,braking=false,mousePoint=null,mouseFire=false,launching=false;
let pixels=1740000,late=0,aimed=false;
// Only one assist can take control. A mark is a visual cue, never a steering command.
let centered=null,holdStart=0,holdProgress=0;
const autoAimTime=.20,markRange=1450;
const guiding=()=>!!course&&tracking;
function clearAim(){
 centered=null;holdProgress=0;aimed=false
}
const paceOptions=[40,60,80,100];
let pace=read('battlePace',60);
if(!paceOptions.includes(pace))pace=60;
function assistTip(enabled,role='pilot'){
 if(role==='ship')return 'A/D steer the ship; W/S set ahead/astern. Tap an enemy or press T to track it. X or drag releases tracking. Q changes gun/AA; C zooms into the gun sight; N toggles radar. Arrow keys aim freely. Hold Space or Fire to shoot.';
 if(role==='sub')return 'A/D turn, W/S change depth, U turns around. X switches between reverse and ahead. The slider sets thrust. SPD shows actual forward speed. Drag to steer or use the helm buttons. C raises the periscope at depth 14 or shallower; N toggles sonar. Aim the bow and press Space or Launch to fire.';

 if(pc?.enabled)return enabled?'Right-click a rival or press T to mark one. Steer until the ring turns green for Auto fire. Press V to switch to manual.':'Right-click a rival or press T to mark one. Steer with the mouse or keys. Hold left click or Space to fire.';
 return enabled
   ? 'Mark a rival or tap a red jet. You steer. Keep it centered until the ring turns green for Auto fire.'
   : 'Tap a rival or press T to mark it. Drag to steer and hold Fire to shoot.'
}
function pacePicker(){
 return '<fieldset class="pace"><legend>'+(state==='pause'&&course?'Flight':'Battle')+' speed</legend><div>'+paceOptions.map(n=>
   '<label><input type="radio" name="battlePace" value="'+n+'"'+(n===pace?' checked':'')+'><span>'+n+'%</span></label>'
 ).join('')+'</div></fieldset>'
}
const power=$('#power'),brakeBtn=$('#brake'),camBtn=$('#cam');
let spin=.72,tilt=-.66,rotating=true,selected='',zoom=1;
const trackBtn=$('#markTarget'),boostBtn=$('#boost'),fireBtn=$('#fire');
const hud={hp:$('#hpValue'),bar:$('.hpBar div'),b:$('#bluePoints'),r:$('#redPoints'),timer:$('#timer'),msg:$('#flightMsg')};
function resize(onlyIfChanged=false){
 if(state==='edit')return;
 const c=state==='view'?orbit:battle;
 const rect=c.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
 const scale=Math.min(window.devicePixelRatio||1,2.5,Math.sqrt((state==="view"?4600000:3450000)/(rect.width*rect.height)));
 if(onlyIfChanged&&g?.canvas===c&&W===rect.width&&H===rect.height&&dpr===scale)return;
 W=rect.width;H=rect.height;dpr=scale;
 c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);g=c.getContext('2d',{alpha:false});g.setTransform(c.width/W,0,0,c.height/H,0,0);
 return true;
}
function clearControls(){
 seaTurnTarget=null;seaUTurn=false;shipSteer=seaSteer=seaDepth=0;shipControls.querySelectorAll('button').forEach(b=>b.classList.remove('active'));seaControls.querySelectorAll('button').forEach(b=>b.classList.remove('active'));uturnBtn.setAttribute('aria-pressed','false');
 clearAim();tapFire=false;rear(false);
 pointer=null;keys.clear();fireBtn.classList.remove('active');manual=null;mousePoint=null;mouseFire=false;braking=false;brakeBtn.classList.remove('active');boost=false;dragging=pinch=null;boostBtn.classList.remove('active');
}
function change(mode){
 cancelAnimationFrame(frame);clearControls();
 if(modal.open)modal.close();
 SFX.reset();state=mode;
 hangar.hidden=mode!=='edit';document.body.classList.toggle('flying',mode!=='edit');
 preview.hidden=mode!=='view';game.hidden=mode!=='fly';resize();
 if(mode==='edit'){$('#cursor').hidden=true;SFX.play('tap');return}
 last=performance.now();frame=requestAnimationFrame(loop)
}
// A visual preference only. The same choice is used for all flights, including
// redraws and borrowed sketches. Never replace a saved drawing or its stats.
let polished=read('ultraEnabled',true)!==false;
const ocean=globalThis.CinematicOcean;
if(ocean)ocean.enabled=polished&&read('cinematicOcean',false)===true;
let aaa=!!ocean?.enabled&&read('graphics3A',false)===true;
if(ocean)ocean.aaa=aaa;
function quality(){return aaa?'aaa':ocean?.enabled?'cinematic':polished?'polished':'original'}
function chooseQuality(mode){
 polished=mode!=='original';
 aaa=mode==='aaa';
 if(ocean){ocean.aaa=aaa;ocean.enabled=aaa||mode==='cinematic'}
 save('graphics3A',aaa);
 save('ultraEnabled',polished);save('cinematicOcean',!!ocean?.enabled)
}
const compactGPU=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4;
const detailFor=(ultra,preview)=>ultra?(preview?(compactGPU?218:268):(compactGPU?152:188)):(preview?188:128);
function buildFinish(ultra,preview){
 const plane=makePlane(detailFor(ultra,preview),true,visibleActions(),blueprint,ultra);
 return plane
}
function finishCard(pose){
 const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1000;
 const ctx=canvas.getContext('2d'),id=Math.min(1,place);
 const v={x:80,y:275,z:0,yaw:.59,pitch:-.153,roll:0,f:1210,cx:960,cy:500};
 drawVista(ctx,v,1920,1000,0,true,id);
 const other=buildFinish(!polished,true),painter=new PlaneRenderer();
 ctx.fillStyle='#06192440';ctx.fillRect(0,0,1920,1000);
 for(const i of [0,1]){
   const x=480+960*i;
   painter.render(ctx,i===+polished?model:other,x,530,840,pose,0,false,true,{map:id,view:basis(v.yaw,v.pitch)});
   ctx.fillStyle=i?'#ffda72':'#102434';ctx.beginPath();ctx.roundRect(x-138,38,276,70,12);ctx.fill();
   ctx.fillStyle=i?'#112439':'white';ctx.font='bold 34px sans-serif';ctx.textAlign='center';
   ctx.fillText(i?'ULTRA':'STANDARD',x,86)
 }
 return canvas.toDataURL('image/jpeg',.96)
}
function reflectFinish(){
 $$('[data-finish]').forEach(b=>b.setAttribute('aria-pressed',quality()===b.dataset.finish))
}
$$('[data-finish]').forEach(b=>b.onclick=()=>{
 if(state!=='view'||quality()===b.dataset.finish)return;
 chooseQuality(b.dataset.finish);launching=false;
 // Freeze the exact pose for a fair comparison. Orbit restarts rotation.
 if(rotating)setView('');
 createModel(188);reflectFinish();SFX.play('tap');display(0)
});
function createModel(detail){
 if(!blueprint||cur)return false;
 model=buildFinish(polished,!!detail);
 $('#ultraMode').textContent=aaa?'3A':polished?'ULTRA':'STANDARD';
 return true
}
let clearView=false,hideHint,tapStart=null,orbitPhase=0;
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
function hideControls(on){
 clearView=on;preview.classList.toggle('noUI',on);
 clearTimeout(hideHint);$('#cleanHint').hidden=!on;
 if(on){
    orbit.tabIndex=0;orbit.focus({preventScroll:true});
    hideHint=setTimeout(()=>$('#cleanHint').hidden=true,1900)
 }
}
$('#clean').onclick=()=>hideControls(true);
function viewPlane(){
 hideControls(false);
 if(!createModel(188))return;
 reflectFinish();$('#planeName').textContent=currentPlaneName();
 demoAt=-10;displayTime=orbitPhase=0;zoom=1.10;setView('');spin=-2.46;tilt=-.43;launching=false;change('view');SFX.play('assemble')
}
Livery.setup(()=>{
 if(state!=='view')return;
 polished=true;launching=false;
 if(rotating)setView('');
 createModel(188);reflectFinish();display(0)
});
$('#see3d').onclick=viewPlane;$('#edit').onclick=()=>{change('edit');globalThis.Studio?.open()};
$('#compareFinish').onclick=()=>{
 if(state!=='view'||modal.open)return;
 const pose=basis(spin,tilt);
 const card=finishCard(pose);
 const close=()=>{modal.close();$('.modalContent').replaceChildren()};
 showModal('<img id="comparison" alt="Standard on the left and Ultra on the right">'+
  '<div class="pairBtn"><button class="secondary done">Back to preview</button>'+
  '<a class="saveCard" download="Sketch-Wings-Ultra.jpg">Save image</a></div>',close);
 $('#comparison').src=card;$('.saveCard').href=card;$('.done').onclick=close;
 SFX.play('tap')
};
// Links only select a view. The drawing, map and finish stay local.
function openPreviewLink(){
 const link=window.location?.hash;
 if(globalThis.Studio?.shaping)return;
 if((link!=='#compare'&&link!=='#preview')||state!=='edit'||draft||cur||modal.open)return;
 if(!blueprint){tip('Draw a plane, then open <b>3D Preview</b>.');return}
 viewPlane();launching=false;
 if(link==='#compare')$('#compareFinish').click()
}
window.addEventListener('load',()=>document.fonts.ready.then(openPreviewLink));
window.addEventListener('hashchange',()=>{if(location.hash)openPreviewLink()});
function setView(which){
 endFX();
 launching=false;
 rotating=which==='orbit';selected=which;
 [spin,tilt]=({orbit:[.79,-.345],top:[0,-1.569],side:[PI*.5,-.067],rear:[0,-.32]})[which]||[spin,tilt];
 $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===which))
}
$$('[data-view]').forEach(b=>b.onclick=()=>{zoom=1;setView(b.dataset.view);SFX.play('tap')});
if(matchMedia('(any-pointer: coarse)').matches)$('#previewHelp').lastChild.textContent='Drag down for gear · Pinch to zoom';
const orbitPoint=e=>({x:e.clientX,y:e.clientY,id:e.pointerId});
const spread=()=>Math.max(6,Math.hypot(dragging.x-pinch.x,dragging.y-pinch.y));
orbit.onpointerdown=e=>{
 if(pinch||dragging?.id===e.pointerId)return;
 tapStart=clearView&&!dragging?orbitPoint(e):null;
 orbit.setPointerCapture(e.pointerId);
 if(dragging){pinch=orbitPoint(e);pinch.dist=spread();pinch.start=zoom}
 else {dragging=orbitPoint(e);setView('')}
};
orbit.onpointermove=e=>{
 if(!dragging)return;
 if(pinch){
   const active=dragging.id===e.pointerId?dragging:pinch.id===e.pointerId?pinch:null;
   if(active){Object.assign(active,orbitPoint(e));zoom=clamp(pinch.start*spread()/pinch.dist,.66,1.85)}
   return
 }
 if(dragging.id!==e.pointerId)return;
 spin-=(e.clientX-dragging.x)*.010;tilt=clamp(tilt+(e.clientY-dragging.y)*.008,-PI/2,PI*.49);
 dragging.x=e.clientX;dragging.y=e.clientY
};
orbit.onpointerup=orbit.onpointercancel=orbit.onlostpointercapture=e=>{
 if(tapStart?.id===e.pointerId&&e.type==='pointerup'&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<7){
   hideControls(false);tapStart=null
 }
 if(pinch?.id===e.pointerId)pinch=null;
 else if(dragging?.id===e.pointerId){dragging=pinch;pinch=null}
};
orbit.onwheel=e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.00065,.66,1.85)};
let lastStillFrame=-1,stillPose='';
function lensLight(v,id){
 if(id)return;
 const light=drawVista.light(id),rotation=basis(v.yaw,v.pitch,v.roll);
 const project=i=>light[0]*rotation[i]+light[1]*rotation[i+1]+light[2]*rotation[i+2];
 const depth=project(6);
 if(depth<.57)return;
 const x=v.cx+v.f*project(0)/depth,y=v.cy-v.f*project(3)/depth;
 const size=.77*v.f;
 const edge=Math.max(-x,x-W,-y,y-H,0);
 if(edge>=size*.76)return;
 g.save();
 const dist=clamp(1-edge/(size*.76),0,1);
 g.globalAlpha=dist*depth;
 const veil=g.createRadialGradient(x,y,0,x,y,size);
 veil.addColorStop(0,'#fff4de8a');veil.addColorStop(.099,'#ffedcf39');
 veil.addColorStop(.38,'#ffe2ac19');veil.addColorStop(1,'#ffcb8500');
 g.fillStyle=veil;g.fillRect(x-size,y-size,2*size,2*size);g.restore()
}
// Cosmetic effects only. All animation uses the replay or preview clock.
// Temporary camera offsets never change the pilot's orbit or battle camera.
let demoAt=-10,flashAt=-10,gunAt=-10,lastWait=0,fxWorld=null,showFX='',station=-1,lastBeat=-1;
const wisps=[];
const fxKeys=$$('[data-demo]');
function endFX(){
 demoAt=-10;showFX='';
 for(const b of fxKeys)b.setAttribute('aria-pressed','false')
}
for(const b of fxKeys)b.onclick=()=>{
 if(state!=='view'||!model?.racks)return;
 showFX=b.dataset.demo;demoAt=displayTime;lastBeat=-1;
 if(showFX==='missile')station=(station+1)%Math.max(1,model.racks.rails.length);
 for(const button of fxKeys)button.setAttribute('aria-pressed',button===b);
 SFX.play('tap');display(0)
};
function hardpointFX(ctx,x,y,span,m,age,kind,slot,preview,travel=0,drop=0,modelOverride=model){
 const racks=modelOverride.racks;
 if(!racks||span<32||age<0)return;
 const dz=preview?78:67;
 function at(a,b,c){
   const s=span/24*dz/Math.max(8,dz+m[6]*a+m[7]*b+m[8]*c);
   return [x+(m[0]*a+m[1]*b+m[2]*c)*s,y-(m[3]*a+m[4]*b+m[5]*c)*s]
 }
 function glow(a,r){
   const grad=ctx.createRadialGradient(...a,0,...a,r);
   grad.addColorStop(0,'#ffffff');grad.addColorStop(.14,'#ffefbc');grad.addColorStop(.36,'#ffaa46ab');grad.addColorStop(1,'#ff621500');
   ctx.fillStyle=grad;ctx.fillRect(a[0]-r,a[1]-r,r*2,r*2)
 }
 function streak(a,b,width,hot){
   const gradient=ctx.createLinearGradient(...a,...b);
   gradient.addColorStop(0,hot?'#fffde9':'#e2edff00');gradient.addColorStop(.36,'#ffbf79aa');gradient.addColorStop(1,hot?'#ff7e1800':'#ffffe6');
   ctx.strokeStyle=gradient;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
 }
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 if(kind==='gun'){
   const beat=Math.floor(age*9),phase=age*9-beat;
   for(const [u,v,z] of racks.guns){
     const p=at(u,v,z);
     if(phase<.55){
       ctx.globalAlpha=1-phase*1.58;glow(p,Math.max(2,span*.033));
       streak(p,at(u,v,z+1.15+.46*Math.sin(beat*7)),span*.008,true)
     }
     if(preview){
       ctx.globalAlpha=1-phase*.85;
       streak(at(u,v,z+phase*16),at(u,v,z+phase*16+2.9),Math.max(1,span*.0035),false)
     }
   }
 }else if(kind==='missile'&&racks.rails[slot]){
   const [u,v,z]=racks.rails[slot],tail=z+travel-racks.L;
   const p=at(u,v-drop,tail),q=at(u,v-drop,tail-5.8);
   ctx.globalAlpha=preview?1:Math.max(0,1-age/.17);
   glow(p,span*(preview?.032:.019));streak(p,q,span*.013,true);streak(p,at(u,v-drop,tail-2.6),span*.004,true);
   if(preview)for(let j=1;j<14;j++){
     const a=at(u+.078*Math.sin(j+age*9),v-drop+.05*Math.sin(j*7),tail-.44*j),r=span*(.004+j*.00085);
     ctx.globalAlpha=.19*(1-j/15);
     const haze=ctx.createRadialGradient(...a,0,...a,r);
     haze.addColorStop(0,'#cedeef');haze.addColorStop(1,'#c4d3e000');ctx.fillStyle=haze;ctx.fillRect(a[0]-r,a[1]-r,r*2,r*2)
   }
 }
 ctx.restore()
}
function heat(ctx,x,y,span,m,t){
 // Sample small strips only downstream of the nozzles, never the entire frame.
 const c=ctx.canvas,k=c.width/W,l=c.height/H;
 for(const [u,v,z,r] of model.pipes){
   for(let i=1;i<=14;i++){
     const d=z-r*(1.8+i*.39),f=span/24*78/(78+m[6]*u+m[7]*v+m[8]*d);
     const a=x+(m[0]*u+m[1]*v+m[2]*d)*f,b=y-(m[3]*u+m[4]*v+m[5]*d)*f;
     const w=r*f*1.3;
     ctx.drawImage(c,(a-w*.5)*k,b*l,w*k,2*l,a-w*.5+Math.sin(i*8+t*42)*1.6,b,w,2)
   }
 }
}
function sampleFX(){
 if(fxWorld!==sim){fxWorld=sim;wisps.length=0;gunAt=flashAt=-10;lastWait=0}
 const now=sim.time,wait=sim.player.missileWait||0;
 if(wait>lastWait+.04&&!sim.player.dead)flashAt=now;
 lastWait=wait;
 while(wisps.length&&(now-wisps[0].t>.92||wisps.length>320))wisps.shift();
 if(wisps.length&&now-wisps.at(-1).t<.033)return;
 for(const b of sim.bullets)if(b.missile)wisps.push({x:b.x,y:b.y,z:b.z,t:now})
}
function drawWisps(){
 g.save();
 for(const w of wisps){
   const f=(sim.time-w.t)/.92,q=project(w.x,w.y+f*3,w.z);
   if(q.d<6||q.x< -40||q.x>W+40||q.y< -40||q.y>H+40)continue;
   const r=clamp((2.8+f*7)*cam.f/q.d,1,35);
   g.globalAlpha=.46*(1-f)**2;
   const halo=g.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
   halo.addColorStop(0,'#fff8ea');halo.addColorStop(1,'#aec7dd00');
   g.fillStyle=halo;g.fillRect(q.x-r,q.y-r,2*r,2*r)
 }
 g.restore()
}

function display(dt){
 displayTime+=dt;
 if(rotating&&!lowMotion.matches){spin+=dt*.151;orbitPhase+=dt*.088}
 const age=displayTime-demoAt;
 if(showFX&&age>=3.5)endFX();
 const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const blend=showFX?(lowMotion.matches?0:ease(age/.4)*ease((3.5-age)/.84)):0;
 const engine=showFX==='engine',gun=showFX==='gun';
 const target=engine?.58:gun?-1.09:(model.racks?.rails[station]?.[0]||0)>0?1.12:-1.12;
 const angle=spin+Math.atan2(Math.sin(target-spin),Math.cos(target-spin))*blend;
 const pitch=tilt+((engine?-.22:.67)-tilt)*blend;
 drawInspection(dt,angle,pitch,zoom+((engine?.86:1.04)-zoom)*blend,age)
}
function drawInspection(dt,spin,tilt,zoom,age){

 // Keep inspection responsive but don't redraw a stationary high-resolution
 // mesh at the display refresh rate just to animate the lights.
 const key=rotating&&!lowMotion.matches||dragging||launching&&displayTime<1.47?'':spin+','+tilt+','+zoom+','+clearView;
 if(!showFX&&dt&&key&&key===stillPose&&displayTime-lastStillFrame<.13)return;
 stillPose=key;lastStillFrame=displayTime;
 // The aircraft and the camera travel together over the same world as a
 // match. Its attitude is independent of the changing camera bearing.
 const top=clearView?0:H<=550||W<=690?63:84;
 const bottom=clearView?0:W<=760&&H>470?132:(W<=690||H<=550?76:101);
 const free=Math.max(.45*H,H-top-bottom),y=(H+top-bottom)*.5/H;
 const sideOn=Math.abs(Math.sin(spin)),profile=Math.min(1,Math.abs(tilt)*.9);
 const extra=selected==='top'?0:Math.max(0,1-profile)*(.15+.32*sideOn);
 const painting=preview.classList.contains('painting');
 const compact=painting&&W<=650;
 const dx=painting&&!compact?Math.min(150,.16*W):0;
 const dy=compact?-Math.min(124,H*.16):0;
 const span=Math.min((W-2*dx)*.835,free*(1+extra),H*(compact?.51:.87))*(clearView?.94:1)*zoom;
 const motion=rotating&&!lowMotion.matches&&!showFX;
 const theta=orbitPhase,yaw=-theta-.835;
 const inclination=clamp(tilt*.60,-.62,.21);
 const v={x:580*Math.cos(theta+.835)-262,y:238+23*Math.sin(theta),z:580*Math.sin(theta+.835)-736,
   yaw:yaw+spin,pitch:inclination,roll:motion?-.049+.046*Math.sin(theta*2):0,
   f:Math.max(H*.95,W*.65),cx:W*.5,cy:H*y};
 const eye=basis(v.yaw,v.pitch,v.roll);
 if(place===3)Kanata.render(g,v,W,H);
 else if(place===2)Harbour.render(g,v,W,H,displayTime);
 else {
 drawVista(g,v,W,H,displayTime,true,place);
 drawAir(g,v,W,H,displayTime,(x,y,z)=>{
   x-=v.x;y-=v.y;z-=v.z;
   const d=x*eye[6]+y*eye[7]+z*eye[8],k=v.f/Math.max(.1,d);
   return {d,x:v.cx+k*(x*eye[0]+y*eye[1]+z*eye[2]),y:v.cy-k*(x*eye[3]+y*eye[4]+z*eye[5])}
 },place);
 }
 const bank=motion?-.104+.045*Math.sin(theta*2):0;
 const pose=motion?viewMatrix(basis(v.yaw,tilt,v.roll),basis(yaw,0,bank)):basis(spin,tilt);
 const settings={map:Math.min(1,place),view:eye,dpr,moving:motion||!!dragging,gear:clamp((tilt-.04)*2.6,0,1),demo:motion&&!launching,still:lowMotion.matches};
 const engine=showFX==='engine'&&age>.4&&age<2.54;
 const firing=showFX==='gun'&&age>.42&&age<2.05;
 const launch=showFX==='missile'&&age>=.4&&age<2.7;
 if(showFX){
   settings.gear=0;settings.moving=true;
   const beat=firing?Math.floor((age-.42)*9):engine||launch&&age>=.7?0:-1;
   if(beat>=0&&beat!==lastBeat){lastBeat=beat;SFX.play(firing?'shoot':'launch')}
 }
 if(launch){
   const t=clamp((age-.4)/.3,0,1);
   settings.slot=station;
   settings.drop=1.15*t*t*(3-2*t);
   settings.travel=age<1.8?Math.max(0,age-.7)**2*34:99
 }
 if(launching&&displayTime<1.47){
    const t=clamp(displayTime/.78,0,1),f=clamp((displayTime-.78)/.69,0,1),lift=f*f*(3-2*f);
    g.save();
    if(t<1){g.beginPath();g.rect(0,H*y+(.5-t)*span,W,H);g.clip()}
    renderer.render(g,model,W*.5+dx,H*y+dy,span,viewMatrix(basis(spin*lift,-1.5707+(1.5707+tilt)*lift,v.roll*lift),basis(0,0,bank*lift)),displayTime,false,true,settings);
    g.restore();if(t<1)chalkLift(g,board,blueprint,W*.5,H*y,span,t)
 }else renderer.render(g,model,W*.5+dx,H*y+dy,span,pose,displayTime,engine,true,settings);
 if(ocean?.enabled)$('#ultraMode').textContent=(aaa?'3A':place<2?'CINEMATIC':'ULTRA')+(place<2?' / '+ocean.backend:'');
 if(firing||launch&&age>=.7&&age<1.8)hardpointFX(g,W*.5+dx,H*y+dy,span,pose,age-.42,showFX,station,true,settings.travel,settings.drop);
 if(engine&&!lowMotion.matches)heat(g,W*.5+dx,H*y+dy,span,pose,age);
 if(aaa)ocean.grade(g,W,H,place);
 lensLight(v,place)
}
const maps=['Sunset Isles','Aurora Fjord','Neon Harbour','Kanata Lakes'];
let crazy=!!read('crazy',false),weatherMode=read('weatherMode',1),air=null;
let fleetEnabled=read('fleetEnabled',true)!==false,subEnabled=read('subEnabled',false)===true;
let roleChoice=read('roleChoice','pilot');if(!['pilot','ship','sub'].includes(roleChoice))roleChoice='pilot';
if(![0,1,2].includes(weatherMode))weatherMode=1;
const savedMap=read('map',0);
let place=[0,1,2,3].includes(savedMap)?savedMap:0;
let difficulty=read('difficulty','normal');
if(!['rookie','normal','ace'].includes(difficulty))difficulty='normal';
let goal=read('goal',12)===6?6:12;
let teamSize=read('teamSize',5);if(![1,2,3,4,5].includes(teamSize))teamSize=5;
if(place===3)Kanata.load().catch(()=>{place=0;displayLocation()});
let assists=0,lastTag=[],course=null,trainingId=-1,flyMap=0,arrivals=[],draft=null,initialCustom=false;
let ghostOn=!!read('ghost',true),gentle=!!read('gentle',false),steady=!!read('steady',matchMedia('(prefers-reduced-motion: reduce)').matches);
const closeX='<button class="close" aria-label="Close">'+icon('close')+'</button>';
function field(legend,css,name,options,val){
 return '<fieldset class="pace '+css+'"><legend>'+legend+'</legend><div>'+options.map(([v,label])=>
 '<label><input type="radio" name="'+name+'" value="'+v+'"'+(val===v?' checked':'')+'><span>'+label+'</span></label>').join('')+'</div></fieldset>'
}
function optionsMenu(){
 if(state!=='edit'||draft||cur)return;
 SFX.play('tap');
 showModal(closeX+'<h2><span>Match settings</span></h2>'+
 field('Battleground','arenaPick','place',maps.map((name,i)=>[i,name]),place)+
 field('Fleet Combat','matchLength','fleet',[[1,'On'],[0,'Off']],+fleetEnabled)+
 field('Submarine Combat','matchLength','subs',[[1,'On'],[0,'Off']],+subEnabled)+
 field('Play as','skillLevel','role',[['pilot','Pilot'],['ship','Warship'],['sub','Submarine']],roleChoice)+
 '<p class="flightTip">Sea maps only. Off starts in the air without naval combat. Multiplayer uses the host setting.</p>'+
 field('Graphics · this device','graphicsLevel','quality',[['original','Standard'],['polished','Ultra'],['cinematic','Cinematic'],['aaa','3A']],quality())+
 '<p class="flightTip">Cinematic adds dynamic water on sea maps. 3A adds detailed aircraft, ships, terrain, explosions and stereo sound. Best on faster devices.</p>'+
 field('Weather','skillLevel','weather',[[0,'Clear'],[1,'Dynamic'],[2,'Storm']],weatherMode)+
 field('Flight model','matchLength','physics',[[0,'Classic'],[1,'Crazy Physics']],+crazy)+
 '<p class="flightTip">Crazy Physics uses your sketch for lift, drag and balance. The host sets match conditions.</p>'+
 field('Red team','skillLevel','skill',[['rookie','Rookie'],['normal','Normal'],['ace','Ace']],difficulty)+
 field('Team size','teamSizePick','teamSize',[1,2,3,4,5].map(n=>[n,n+'v'+n]),teamSize)+
 field('Match length','matchLength','goal',[[6,'First to 6 · 1:30'],[12,'First to 12 · 3:00']],goal)+pacePicker()+
 '<div class="switches">'+toggle('assist','Auto fire',read('autoMode',false))+toggle('easy','Gentle steering',gentle)+toggle('steady','Level horizon',steady)+'</div>'+
 '<p class="shorthelp">'+assistTip(read('autoMode',false),effectiveRole())+'</p>'+
 '<button class="action apply">Save settings</button>',()=>modal.close());
 $('.arenaPick label:nth-child(3) span').style.backgroundImage=Harbour.thumbnail();
 $('.arenaPick label:nth-child(4) span').style.backgroundImage='linear-gradient(transparent 25%,#052337ee),url(kanata/preview.webp)';
 const info=document.createElement('small');
 info.innerHTML='20 × 20 km · Air combat only · WebGL 2 · <a style="color:inherit" target="_blank" href="kanata/credits.html">Map credits</a>';
 $('.arenaPick').after(info);
 const syncRoles=()=>{
   info.hidden=$('input[name="place"]:checked').value!=='3';
   const airOnly=+$('input[name="place"]:checked').value>=2;
   for(const r of $$('input[name="fleet"]'))r.disabled=airOnly;
   const sea=!airOnly&&$('input[name="fleet"]:checked').value==='1';
   const sub=$('input[name="subs"]:checked').value==='1';
   for(const r of $$('input[name="subs"]'))r.disabled=!sea;
   for(const r of $$('input[name="role"]')){
     r.disabled=r.value!=='pilot'&&(!sea||r.value==='sub'&&!sub);
     if(r.disabled&&r.checked)$('input[name="role"][value="pilot"]').checked=true;
   }
   const role=$('input[name="role"]:checked').value;
   for(const id of ['assist','easy','steady'])$('#'+id).disabled=role!=='pilot';
   $('.shorthelp').textContent=assistTip($('#assist').checked,role);
 };
 $('#assist').onchange=syncRoles;
 for(const r of $$('input[name="place"],input[name="fleet"],input[name="subs"],input[name="role"]'))r.onchange=syncRoles;
 syncRoles();
 $('.close').onclick=()=>modal.close();
 $('.apply').onclick=async event=>{
   const which=k=>$('input[name="'+k+'"]:checked').value;
   if(+which('place')===3&&!Kanata.ready){
     const btn=event.currentTarget;btn.disabled=true;btn.textContent='Loading Kanata Lakes…';
     try{await Kanata.load()}catch(e){
       btn.disabled=false;btn.textContent='Retry or save another map';
       info.hidden=false;info.textContent='Kanata Lakes unavailable. Check WebGL 2 and your connection.';return
     }
     if(!btn.isConnected||!modal.open)return;
   }
   chooseQuality(which('quality'));reflectFinish();
   crazy=which('physics')==='1';weatherMode=+which('weather');fleetEnabled=which('fleet')==='1';subEnabled=which('subs')==='1';roleChoice=which('role');
   teamSize=+which('teamSize');place=+which('place');goal=+which('goal');pace=+which('battlePace');difficulty=which('skill');
   gentle=$('#easy').checked;steady=$('#steady').checked;
   for(const [k,v] of Object.entries({crazy,weatherMode,fleetEnabled,subEnabled,roleChoice,map:place,difficulty,goal,teamSize,battlePace:pace,autoMode:$('#assist').checked,gentle,steady}))save(k,v);
   displayLocation();modal.close();SFX.play('tap')
 }
}
function toggle(id,label,value){
 return '<label class="autos"><input type="checkbox" id="'+id+'"'+(value?' checked':'')+'>'+label+'</label>'
}
function effectiveRole(){return place>=2||!fleetEnabled||roleChoice==='sub'&&!subEnabled?'pilot':roleChoice}
function displayLocation(){
 $('#battleName span').textContent=maps[place]+' · '+teamSize+'v'+teamSize+' · '+({pilot:'Pilot',ship:'Warship',sub:'Submarine'}[effectiveRole()]);
 $('#battleName').title='Match settings · '+maps[place]+' · Fleet '+(place<2&&fleetEnabled?'On':'Off')+' · '+difficulty+' · '+pace+'% · '+['Clear','Dynamic','Storm'][weatherMode]+(crazy?' · Crazy Physics':'');
}
displayLocation();$('#battleName').onclick=optionsMenu;
function flightSchool(){
 if(cur||!blueprint||draft||globalThis.Studio?.shaping)return;
 SFX.play('tap');
 const choices=Course.routes.map((route,id)=>{
  const best=Course.record(id);
  return '<button class="course" data-route="'+id+'"><span><strong>'+route.name+'</strong><small>'+route.gates.length+' rings · '+maps[route.sky]+' · Gold '+route.par+'s</small>'+
   (best?'<small class="courseTime">Best solo · '+best.t.toFixed(2)+'s</small>':'')+'</span><i>'+icon('plane')+'</i></button>'
 }).join('');
 showModal(closeX+'<h2><span>Flight school</span></h2><p class="setupIntro">Fly through the gold rings in order. '+(pc?.enabled?'Use WASD or the arrow keys to steer.':'Drag to steer or use the arrow keys.')+'</p><div class="courses">'+choices+'</div>'+
 '<p class="shorthelp">Use Guide for a one-star practice run. Fly solo for two stars and beat the gold time for three.</p>'+
 '<div class="switches">'+toggle('ghost','Race my best flight',ghostOn)+'</div>',()=>modal.close());
 $('.close').onclick=()=>modal.close();
 $('#ghost').onchange=e=>{ghostOn=e.target.checked;save('ghost',ghostOn)};
 $$('.course').forEach(b=>b.onclick=()=>start(+b.dataset.route))
}
window.startTraining=flightSchool;$('#training').onclick=flightSchool;
const online=()=>!!globalThis.Online?.active;
globalThis.Online?.setup({
 map:()=>place,
 teamSize:()=>teamSize,
 fleetEnabled:()=>fleetEnabled,
 subEnabled:()=>subEnabled,role:effectiveRole,
 prepare:()=>state==='edit'&&!draft&&createModel()?model:null,
 start(world,map,recover){
   if(!recover){start(-1,world,map);return}
   sim=world;sim.rescueEnabled=true;flyMap=map;setBattleSurface(map);trail=sim.planes.map(()=>[]);focus=null;tracking=false;
   sim.flightModel=p=>p.id===0?model:Online.aircraft(p);air=null;FlightAtmosphere.reset();
   clearAim();setTracking(false);updateHud();message('Match reconnected',1.5)
 },
 note:message
});
function setBattleSurface(map){
 if(aaa)Aftermath.reset(map);
 NavalFleet.configure(sim,map,sim.fleetEnabled??fleetEnabled);
 if(sim.fleet){
   sim.seaChart=drawCoast.chart();
   SeaRoles.configure(sim,sim.subEnabled??subEnabled);
   if(sim.time<.1&&!SeaRoles.vessel(sim,0)&&sim.roleRequest&&sim.roleRequest!=='pilot')SeaRoles.assign(sim,0,sim.roleRequest);
 }
 sim.kanata=map===3;
 const terrain=sim.kanata?Kanata.impact:map===2?Harbour.impact:drawCoast.impact;
 sim.surface=(x,y,z,r)=>NavalFleet.surface(sim,x,y,z,r)||terrain(x,y,z,r);
}
let propSound=false;
function isPropeller(){const a=visibleActions()[0];return a?.t==='starter'&&!a.jet}
function start(which=-1,world=null,map=0){
 if(!world&&which<0&&place===3&&!Kanata.ready){
   Kanata.load().then(()=>start(which)).catch(()=>alert('Kanata Lakes unavailable. Select another map.'));return
 }
 if(!world&&!createModel())return;
 if(state==='end'&&which<0)reroll();
 KillCam.newMatch();
 late=0;assists=0;cameraRig=null;lastTag=[];arrivals=Array(10).fill(0);trainingId=which;
 initialCustom=!!visibleActions().some(a=>a.t==='hull'||a.pts&&a.t!=='erase');
 sim=world||new Dogfight({...blueprint,ports:model.ports,armament:model.armament,pilots,training:which>=0,teamSize,goal,duration:goal===6?90:180,difficulty});
 if(!world){sim.fleetEnabled=fleetEnabled;sim.subEnabled=subEnabled;sim.roleRequest=effectiveRole()}
 // Resolve the current drawing after refits and multiplayer seat changes.
 ejectLife=skipLife=0;sim.rescueEnabled=!sim.training;
 sim.flightModel=p=>p.id===0?model:online()?Online.aircraft(p):p.design;
 if(!sim.training&&!sim.climate)Dynamics.configure(sim,crazy,weatherMode,Math.floor(Math.random()*4294967296));
 air=null;FlightAtmosphere.reset();
 missileMode=false;modeBtn.setAttribute('aria-pressed','false');
 sim.player.missile=Missiles.current;
 course=sim.training?new Course(which,sim.player):null;
 if(!world)globalThis.PilotAccount?.presence?.(sim.training?'training':'battle');
 if(!sim.training)globalThis.PilotAccount?.begin();
 flyMap=world?map:course?course.route.sky:place;
 setBattleSurface(flyMap);
 const activeRole=SeaRoles.role(sim,0);
 game.setAttribute('aria-label',course?'Training flight':activeRole==='pilot'?'Team air battle':activeRole==='ship'?'Warship battle':'Submarine battle');
 game.classList.toggle('training',!!course);$('#ringsHud').hidden=!course;
 $('#scores .time small').textContent=sim.teamSize+' v '+sim.teamSize;
 $('.scoreGoal').textContent='First to '+sim.goal;
 trackBtn.firstElementChild.innerHTML=icon(course?'rings':'aim');
 battle.setAttribute('aria-label',activeRole!=='pilot'?assistTip(false,activeRole):pc?.enabled?'Steer with WASD or the arrow keys. Press K for controls.':course?'Fly through each ring. Drag to steer or use the arrow keys.':'Drag or use WASD to steer. Press T or tap a red plane to mark it.');
 power.min=activeRole==='pilot'?'45':'-100';power.value='100';gunPan=SeaRoles.vessel(sim,0)?.yaw||0;gunTilt=0;releaseContact(false);setCamera(false);
 effects=[];trail=sim.planes.map(()=>[]);feeds=[];labels=[];focus=null;watch=0;tracking=false;
 flash=0;fading=0;chain=0;navalFeedback=null;auto=activeRole==='pilot'&&read('autoMode',false);aimed=false;hud.msg.hidden=true;noticeEnd=-1;
 setTracking(false);setAuto(auto);change('fly');window.dispatchEvent(new Event('sw-takeoff'));
 propSound=isPropeller();SFX.takeoff(sim,flyMap,activeRole);updateHud();
 const steer=pc?.enabled?(pc.mouse?'Mouse or WASD':'WASD or arrows'):'Drag to steer';
 const fire=auto?'Auto fire when centered':pc?.enabled?'Click or Space to fire':'Hold Fire to shoot';
 const vessel=SeaRoles.vessel(sim,0);
 if(vessel)message(vessel.sub?'Aim bow · C periscope · Space launches':'Tap enemy or T to track · Space fires',3);
 else message(world?world.player.name+' · Your team is blue':course?course.route.hint:steer+'   ·   '+fire,course?2.4:pc?.enabled?2.7:1.7);
}
$('#fly').onclick=()=>start();$('#fightNow').onclick=()=>start();
function message(str,duration=2){
 hud.msg.textContent=str;hud.msg.hidden=false;noticeEnd=sim.time+duration
}
const fishButton=$('#fishView');
let fishView=false,fishLast=null,fishStart=null;
function followFish(on){
 fishView=on;fishLast=null;fishStart=null;
 if(sim?.localSeats)return;
 fishButton.classList.toggle('active',on);
 fishButton.setAttribute('aria-pressed',String(on));
 fishButton.querySelector('span').textContent=on?'Return':'Torp Cam'
}
function toggleFish(){
 if(state!=='fly'||!SeaRoles.vessel(sim,0)?.sub)return;
 if(!fishView)setCamera(false);
 followFish(!fishView);
 if(fishView&&!sim.fleet.torpedoes.some(q=>q.owner===0))message('Torpedo Cam ready · Fire to follow',2)
}
fishButton.onclick=toggleFish;
function setCamera(on){
 followFish(false);
 cockpit=on;
 const v=sim&&SeaRoles.vessel(sim,0),name=v?.sub?(on?'Lower periscope':'Raise periscope'):v?(on?'Outside view':'Gun sight'):(on?'Outside view':'Cockpit view');
 camBtn.setAttribute('aria-pressed',on);camBtn.setAttribute('aria-label',name);
 camBtn.title=name+' (C)';game.classList.toggle('inside',on);
}
let pilotClose=false;
function swapCamera(){
 if(state==='fly'&&!SeaRoles.vessel(sim,0)&&sim?.player.rescue?.t>=0){pilotClose=!pilotClose;SFX.play('tap');return}
 setCamera(!cockpit);mousePoint=null;SFX.play('tap');
 const v=SeaRoles.vessel(sim,0);if(v?.sub)message(cockpit?'Periscope · ascend to depth 14 or shallower':'Periscope lowering',2)}
camBtn.onclick=swapCamera;scopeBtn.onclick=swapCamera;
const rearBtn=$('#look');
function rear(active){
 if(active!==behind)clearAim();
 behind=active;rearBtn.classList.toggle('active',active);
 game.classList.toggle('lookingBack',active);
 rearBtn.lastElementChild.textContent=active?'Rear view':'Rear'
}
rearBtn.onpointerdown=e=>{
 if(state!=='fly'||(SeaRoles.vessel(sim,0)?SeaRoles.vessel(sim,0).hp<=0:sim.player.dead))return;
 e.preventDefault();rearBtn.setPointerCapture(e.pointerId);rear(true)
};
rearBtn.onpointerup=rearBtn.onpointercancel=rearBtn.onlostpointercapture=()=>rear(false);
function syncTrackButton(){
 trackBtn.setAttribute('aria-pressed',tracking);
 trackBtn.classList.toggle('marked',!course&&tracking);
 trackBtn.lastElementChild.textContent=course?(tracking?'Guiding':'Guide'):(tracking?'Marked':'Mark');
 trackBtn.title=course?'Follow the rings (T)':'Highlight a rival (T)'
}
function setTracking(b){
 tracking=b;
 if(guiding())mousePoint=null;
 clearAim();syncTrackButton()
}
function setAuto(b){
 clearAim();auto=b;mouseFire=tapFire=false;
 syncTrackButton();
 fireBtn.setAttribute('aria-pressed',b);fireBtn.lastElementChild.textContent=b?'Auto':'Fire';
 fireBtn.title=pc?.enabled?(b?'Auto fire on (V to toggle)':'Hold to fire (left click or Space). V toggles Auto fire.'):b?'Center a rival until the ring fills. Tap to switch to manual.':'Hold to fire (Space). Turn on auto fire in Pause.'
}
function text(el,msg){if(el.textContent!==msg)el.textContent=msg}
function updateHud(){
 const p=sim.player,t=Math.ceil(sim.duration-sim.time),v=SeaRoles.vessel(sim,0);
 const naval=!!v,ship=naval&&!v.sub;
 shipControls.hidden=!ship;seaViewTools.hidden=!naval;findContactBtn.hidden=!ship;releaseContactBtn.hidden=!ship||contactId===null;findContactBtn.setAttribute('aria-pressed',String(ship&&contactId!==null));text(findContactBtn,contactId===null?'Find target':'Next target');radarToggle.setAttribute('aria-pressed',String(radarVisible));text(radarToggle,(v?.sub?'Sonar':'Radar')+(radarVisible?' on':' off'));power.min=naval?'-100':'45';
 text($('#powerLabel'),v?.sub?'SPD':'THR');
 if(v?.sub){
   $('#subReverse').classList.toggle('active',+power.value<0);
   $('#subAhead').classList.toggle('active',+power.value>0);
 }
 seaControls.hidden=!v?.sub;scopeBtn.setAttribute('aria-pressed',String(!!(v?.sub&&cockpit)));scopeBtn.classList.toggle('active',!!(v?.sub&&cockpit));scopeBtn.setAttribute('aria-label',cockpit?'Lower periscope (C)':'Raise periscope (C)');text(scopeBtn.lastElementChild,cockpit?'Stow':'Scope');uturnBtn.setAttribute('aria-pressed',String(seaUTurn&&seaTurnTarget!==null));uturnBtn.classList.toggle('active',seaUTurn&&seaTurnTarget!==null);
 flareBtn.hidden=naval;trackBtn.hidden=naval;modeBtn.disabled=!!v?.sub;
 if(v){
   escapeBar.hidden=true;game.classList.remove('escaping');
   const mh=SeaRoles.maxHp(v),left=NavalFleet.warmup(sim);
   if(navalFeedback&&navalFeedback.id===v.id){
     if(v.kills>navalFeedback.kills){SFX.play('pickup');message('Target destroyed · +100',1.5)}
     if(v.hp<=0&&navalFeedback.hp>0){SFX.play('boom');message('Vessel lost · respawning',2);rear(false);releaseContact(false)}
     else if(v.hp>0&&navalFeedback.hp<=0){SFX.play('wave');message('Vessel ready',1.5);gunPan=v.yaw;gunTilt=0}
     else if(v.hp<navalFeedback.hp)SFX.play('hurt')
   }
   navalFeedback={id:v.id,hp:v.hp,kills:v.kills||0};
   text(hud.hp,v.hp+' / '+mh);hud.bar.style.width=(v.hp/mh*100)+'%';
   hud.bar.style.background=v.hp>mh*.30?'#95d5c2':'#ff724e';
   text(hud.b,''+sim.score[0]);text(hud.r,''+sim.score[1]);text(hud.timer,Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
   $('#fleetHud').hidden=false;text($('#fleetHud'),left>0?'Combat starts in '+Math.ceil(left)+'s':v.sub?'Submarine · Depth '+Math.round(-v.y):NavalFleet.types[v.type].name+' · Speed '+Math.round(v.speed||0));
   text($('#throttleBox b'),v.sub?String(Math.round(v.speed||0)):ship?(+power.value<0?'ASTERN '+Math.abs(+power.value)+'%':+power.value===0?'STOP':'AHEAD '+power.value+'%'):Math.round(power.value)+'%');modeBtn.title=v.sub?'Torpedo launcher':'Switch deck gun / anti-air (Q)';fireBtn.title=v.sub?'Launch torpedo (Space)':'Fire selected weapon (Space)';text(modeBtn.lastElementChild,v.sub?'Torpedo':missileMode?'AA':'Gun');
   text(fireBtn.lastElementChild,v.sub?'Launch':'Fire');text(brakeBtn.lastElementChild,'Stop');text(boostBtn.lastElementChild,'Full');
   const danger=$('#incoming');danger.hidden=!SeaRoles.warn(sim,v)||v.hp<=0;
   if(!danger.hidden)text(danger,'⚠ Incoming torpedo — maneuver!');
   hud.msg.hidden=sim.time>noticeEnd;return
 }
 modeBtn.title='Switch Gun / Missile (Q)';fireBtn.title='Hold to fire (left click or Space). V toggles Auto fire.';text(brakeBtn.lastElementChild,'Brake');text(boostBtn.lastElementChild,'Boost');
 rescueHud(p);
 text($('#throttleBox b'),p.braking?'BRAKE':p.boosting?'BOOST':power.value+'%');
 if(course){
   text($('#ringsHud b'),course.count+' / '+course.rings.length+' rings');
   text($('#ringsHud span'),sim.time.toFixed(1)+'s');
   hud.msg.hidden=sim.time>noticeEnd;return;
 }
 flareHud(p);
 text(modeBtn.lastElementChild,missileMode?(p.missileWait>0?p.missileWait.toFixed(1)+'s':'Missile'):'Gun');
 modeBtn.style.setProperty('--charged',missileMode?100*(1-p.missileWait/p.missile.reload)+'%':'0%');
 const navalIncoming=sim.fleet?.rounds.some(r=>r.kind===1&&r.target===0),missileIncoming=sim.bullets.some(b=>b.missile&&b.lock===0&&b.team!==p.team);
 const warning=$('#incoming');warning.hidden=p.dead||(!navalIncoming&&!missileIncoming);if(!warning.hidden)text(warning,missileIncoming?'⚠ Incoming missile':'⚠ Naval AA fire');
 const navy=$('#fleetHud');navy.hidden=!sim.fleet;
 if(sim.fleet){const count=t=>sim.fleet.ships.filter(s=>s.team===t&&s.hp>0).length,aim=!p.dead&&!behind&&NavalFleet.aim(sim,p);text(navy,NavalFleet.launchStage(p,sim.time)||(NavalFleet.warmup(sim)>0?'Combat starts in '+Math.ceil(NavalFleet.warmup(sim))+'s':null)||('Fleet '+count(0)+' · '+count(1)+(aim?' · Target: '+NavalFleet.types[aim.ship.type].name:'')))}
 text(hud.hp,p.hp+' / '+p.maxHp);let progress=(p.hp/p.maxHp*100).toFixed(1)+'%';
 if(hud.bar.style.width!==progress){hud.bar.style.width=progress;hud.bar.style.background=p.hp>p.maxHp*.30?'#95d5c2':'#ff724e'}
 text(hud.b,''+sim.score[0]);text(hud.r,''+sim.score[1]);text(hud.timer,Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
 hud.msg.hidden=sim.time>noticeEnd||p.dead;
}
function vec(p,q){
 let dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
 const distance=Math.hypot(dx,dy,dz),bearing=ang(Math.atan2(dx,dz)-p.yaw),pitch=Math.atan2(dy,Math.hypot(dx,dz));
 return {distance,bearing,pitch,error:Math.hypot(bearing*Math.cos(pitch),pitch-p.pitch)}
}
function target(reset=false){
 if(sim.fleet&&NavalFleet.warmup(sim)>0)return null;
 const p=sim.player;
 let result=null,low=Infinity;
 for(const q of sim.planes){
  if(q.team===0||q.dead)continue;
  const v=vec(p,q);
  if(reset&&v.distance>markRange)continue;
  const cost=v.distance+330*v.error+(q.shield>0?230:0)-(!reset&&q===focus?250:0);
  if(cost<low){low=cost;result=q}
 }
 return result
}
function selectRival(q){
 if(SeaRoles.vessel(sim,0))return;
 if(sim.fleet&&NavalFleet.warmup(sim)>0){message('Weapons safe during launch preparation',1);return}
 if(!q||q.dead||vec(sim.player,q).distance>markRange){message('No rival in range',.95);return}
 focus=q;setTracking(true);
 message('Marked '+q.name+' · Steer to aim',1.45)
}
function toggleTracking(){
 if(state!=='fly'||sim.player.dead)return;
 SFX.play('tap');
 if(tracking){
   setTracking(false);message(!course?'Mark cleared':'Free flight',.8)
 }else if(course){
   setTracking(true);message('Guide on · Steer to take control',1.6)
 }else selectRival(target(true))
}
trackBtn.onclick=toggleTracking;
boostBtn.onpointerdown=e=>{boostBtn.setPointerCapture(e.pointerId);boost=true;boostBtn.classList.add('active')};
boostBtn.onpointercancel=boostBtn.onpointerup=boostBtn.onlostpointercapture=()=>{boost=false;boostBtn.classList.remove('active')};
brakeBtn.onpointerdown=e=>{brakeBtn.setPointerCapture(e.pointerId);braking=true;brakeBtn.classList.add('active')};
brakeBtn.onpointercancel=brakeBtn.onpointerup=brakeBtn.onlostpointercapture=()=>{braking=false;brakeBtn.classList.remove('active')};
let manualDown=false,tapFire=false;
fireBtn.onpointerdown=e=>{
 e.preventDefault();fireBtn.setPointerCapture(e.pointerId);
 if(auto){setAuto(false);save('autoMode',false);message('Manual fire · Hold to shoot',1.5)}
 manualDown=true;tapFire=SeaRoles.vessel(sim,0)?.hp>0||!sim.player.dead;fireBtn.classList.add('active')
};
fireBtn.onclick=e=>{if(e.detail===0&&state==='fly')tapFire=true};
fireBtn.onpointercancel=fireBtn.onpointerup=fireBtn.onlostpointercapture=()=>{manualDown=false;fireBtn.classList.remove('active')};
battle.onwheel=e=>{e.preventDefault();power.value=clamp(+power.value-Math.sign(e.deltaY)*5,+power.min,100)};
for(const b of shipControls.querySelectorAll('[data-ship-turn]')){
 const v=+b.dataset.shipTurn;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);shipSteer=v;b.classList.add('active')};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{if(shipSteer===v)shipSteer=0;b.classList.remove('active')};
}
for(const b of shipControls.querySelectorAll('[data-ship-power]'))b.onclick=()=>{power.value=b.dataset.shipPower};
// The sight bearing is world-relative so turning the hull cannot drag the
// reticle off a contact. A manual input explicitly releases target tracking.
function releaseContact(notice=true){
 const active=contactId!==null;contactId=contactLife=null;
 if(active&&notice&&state==='fly')message('Manual aim',.8)
}
function rotateShipSight(dx,dy){
 if(!dx&&!dy)return;
 releaseContact();
 [gunPan,gunTilt]=NavalFleet.scanAim(gunPan,gunTilt,dx,dy,missileMode)
}
function shipContacts(v){
 const a=SeaRoles.ppos(v,sim.time),list=missileMode?sim.planes.filter(p=>p.active&&!p.dead):[...sim.fleet.ships,...(sim.fleet.subs||[]).filter(p=>p.y>=-7)];
 return list.filter(p=>p!==v&&p.team!==v.team&&p.hp>0).map(p=>{
   const pos=missileMode?p:p.sub?{...p,y:Math.max(1,p.y+6),vx:Math.sin(p.yaw)*(p.speed||0),vz:Math.cos(p.yaw)*(p.speed||0)}:{...NavalFleet.target(p,sim.time),y:NavalFleet.types[p.type].deck*.8};
   return {v:p,pos,d:Math.hypot(pos.x-a.x,pos.y-a.y,pos.z-a.z)}
 }).sort((a,b)=>a.d-b.d||a.v.id-b.v.id)
}
function contactClear(v,q,point=q.pos){
 const [x,y,z]=NavalFleet.gunOrigin(v,sim.time,missileMode?1:0);
 return SeaRoles.terrainVisible(sim.seaChart,{x,y,z},point.x,point.y,point.z)
}
function selectContact(v,q){
 contactId=q.v.id;contactLife=q.v.life??null;mousePoint=null;rear(false);
 const solved=NavalFleet.focusAim(v,sim.time,missileMode,q.pos);[gunPan,gunTilt]=solved.aim;
 message('Tracking target · Fire manually',1.2)
}
function refreshContact(v){
 if(contactId===null||v.hp<=0)return null;
 const q=shipContacts(v).find(q=>q.v.id===contactId&&(q.v.life??null)===contactLife);
 if(!q){releaseContact(false);if(!sim.localSeats)message('Target lost · Find target',1.2);return null}
 const solution=NavalFleet.focusAim(v,sim.time,missileMode,q.pos);
 [gunPan,gunTilt]=solution.aim;
 return {...solution,q,clear:contactClear(v,q)&&contactClear(v,q,solution.point),protected:missileMode&&q.v.shield>0}
}
function findContact(){
 const v=SeaRoles.vessel(sim,0);if(state!=='fly'||!v||v.sub||v.hp<=0)return;
 const list=shipContacts(v);if(!list.length){releaseContact(false);message('No contacts',1);return}
 const i=list.findIndex(q=>q.v.id===contactId);
 const candidate=i<0?(list.find(q=>q.d<=NavalFleet.sightRange(missileMode)&&(!missileMode||!(q.v.shield>0))&&contactClear(v,q))||list.find(q=>contactClear(v,q))||list[0]):list[(i+1)%list.length];
 selectContact(v,candidate)
}
findContactBtn.onclick=findContact;
releaseContactBtn.onclick=()=>releaseContact();
function toggleRadar(){
 if(state!=='fly'||!SeaRoles.vessel(sim,0))return;
 radarVisible=!radarVisible;save('seaRadarVisible',radarVisible);updateHud()
}
radarToggle.onclick=toggleRadar;
function aimShip(v,e){
 if(!cam||!view)return;
 const rect=battle.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 const q=shipContacts(v).map(q=>({...q,p:project(q.pos.x,q.pos.y,q.pos.z)}))
   .filter(q=>q.p.d>2&&Math.hypot(x-q.p.x,y-q.p.y)<clamp(missileMode?30:cam.f*(q.v.sub?25:NavalFleet.types[q.v.type].length*.35)/q.p.d,28,64)&&SeaRoles.terrainVisible(sim.seaChart,cam,q.pos.x,q.pos.y,q.pos.z))
   .sort((a,b)=>Math.hypot(x-a.p.x,y-a.p.y)-Math.hypot(x-b.p.x,y-b.p.y))[0];
 if(q){selectContact(v,q);return}
 releaseContact(false);[gunPan,gunTilt]=NavalFleet.screenAim(v,sim.time,missileMode,cam,view,x,y)
}
function turnAround(){
 const v=SeaRoles.vessel(sim,0);if(state!=='fly'||!v?.sub||v.hp<=0)return;
 if(seaUTurn&&seaTurnTarget!==null){seaTurnTarget=null;seaUTurn=false}else{seaTurnTarget=ang(v.yaw+PI);seaUTurn=true}mousePoint=null;manual=null
}
uturnBtn.onclick=turnAround;
 $('#subReverse').onclick=()=>{power.value='-100'};
 $('#subAhead').onclick=()=>{power.value='100'};
for(const b of seaControls.querySelectorAll('[data-turn],[data-depth]')){
 const horizontal=b.dataset.turn!==undefined,value=+(horizontal?b.dataset.turn:b.dataset.depth);
 let started=0,startYaw=0,startDepth=0;
 const begin=e=>{
   if(state!=='fly')return;e.preventDefault();b.setPointerCapture(e.pointerId);
   const v=SeaRoles.vessel(sim,0);if(!v?.sub)return;
   started=sim.time;startYaw=v.yaw;startDepth=v.y;mousePoint=null;manual=null;
   if(horizontal){seaTurnTarget=null;seaUTurn=false;seaSteer=value}else seaDepth=value;
   b.classList.add('active')
 };
 const end=e=>{
   if(!b.classList.contains('active'))return;
   b.classList.remove('active');
   if(horizontal){
     seaSteer=0;
     // A brief tap rotates by a useful amount; holding the button steers continuously.
     if(e.type==='pointerup'&&sim.time-started<.30)seaTurnTarget=ang(startYaw+value*PI/6)
   }else seaDepth=0;
 };
 b.onpointerdown=begin;b.onpointerup=b.onpointercancel=b.onlostpointercapture=end;
 b.onclick=e=>{if(e.detail===0&&horizontal){const v=SeaRoles.vessel(sim,0);if(v?.sub){seaUTurn=false;seaTurnTarget=ang(v.yaw+value*PI/6)}}};
}
function neutralY(){return H*(cockpit?.455:.425)}
let controller={};
function input(dt=1/60){
 const pad=controller;
 if(pad.camera)swapCamera();
 if(pad.track){if(SeaRoles.vessel(sim,0))findContact();else toggleTracking()}
 if(pad.flare)useFlares();
 if(pad.mode)switchMode();
 if(pad.power)power.value=+power.value+pad.power*Math.max(1,Math.round(65*dt));
 if(!course&&!SeaRoles.vessel(sim,0)&&(pad.fire||pad.special)&&missileMode!==!!pad.special)switchMode();

 const p=sim.player,key=k=>+(keys.has(k)),dx=(pad.turn||0)+key('KeyD')-key('KeyA')+key('ArrowRight')-key('ArrowLeft'),dy=(pad.climb||0)+key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown');
 let turn=bound(dx+(manual?.turn||0)),climb=bound(dy+(manual?.climb||0));
 if(dx||dy||(manual&&Math.hypot(turn,climb)>.06)){if(guiding())setTracking(false)}
 if(dx||dy||manual)mousePoint=null;
 if(mousePoint&&!guiding()){
   const cx=W*.5,cy=neutralY(),rx=(mousePoint.x-cx)/Math.min(.32*W,.4*H),ry=(cy-mousePoint.y)/(.33*H);
   const lean=v=>bound(Math.sign(v)*Math.max(0,Math.abs(v)-.065)*1.08);
   turn=lean(rx);climb=lean(ry)
 }
 if(gentle){
   const curve=n=>n*(.48+.34*Math.abs(n));
   turn=curve(turn);climb=curve(climb)
 }
 const motion={turn,climb,throttle:power.value/100,brake:pad.brake||braking||!!key('KeyB'),boost:pad.boost||boost||!!key('ShiftLeft')||!!key('ShiftRight')};
 const vessel=SeaRoles.vessel(sim,0);
 if(vessel){
   if(vessel.sub){
     let t=bound(dx+seaSteer+(manual?.turn||0)),c=bound(dy+seaDepth+(manual?.climb||0));
     if(Math.abs(t)>.02){seaTurnTarget=null;seaUTurn=false}
     else if(seaTurnTarget!==null){
       const error=ang(seaTurnTarget-vessel.yaw);
       if(Math.abs(error)<.025){seaTurnTarget=null;seaUTurn=false;t=0}else t=bound(error*3.8);
     }
     motion.turn=t;motion.climb=c;
   }
   const gunView=!vessel.sub&&!behind;let tracked=null;
   if(!vessel.sub){
     motion.turn=bound((pad.turn||0)+key('KeyD')-key('KeyA')+shipSteer);motion.climb=0;
     if(gunView){const precision=cockpit?.55:1;rotateShipSight(((pad.pan||0)+key('ArrowRight')-key('ArrowLeft'))*1.45*dt*precision,((pad.tilt||0)+key('ArrowUp')-key('ArrowDown'))*1.2*dt*precision);tracked=refreshContact(vessel)}
   }
   const fire=pad.fire||pad.special||tapFire||manualDown||mouseFire||!!key('Space');tapFire=false;
   return {...motion,aim:gunView?[gunPan,gunTilt]:undefined,aimRange:tracked?.range,scope:!!(vessel.sub&&cockpit),lock:null,fire:vessel.hp>0&&!behind&&NavalFleet.warmup(sim)<=0&&fire,missile:missileMode}
 }
 if(course)return tracking?course.guide(p):motion;
 if(p.dead){
   if(tracking)setTracking(false);
   focus=null;tapFire=false;clearAim();return {...motion,turn:pilotClose?-motion.turn:motion.turn,eject:ejectLife,lock:null,fire:false}
 }
 if(sim.fleet&&NavalFleet.warmup(sim)>0){
   if(tracking)setTracking(false);focus=null;tapFire=false;clearAim();
   return {...motion,turn,climb,lock:null,fire:false,missile:false}
 }
 // Release the selected plane rather than transferring control to another pilot.
 if(tracking&&(!focus||focus.dead||vec(p,focus).distance>markRange))setTracking(false);
 if(!tracking)focus=target();
 // A quick tap between two slow frames should count exactly once.
 const firing=pad.fire||pad.special||tapFire||manualDown||mouseFire||!!key('Space');
 tapFire=false;
 const m=missileMode?p.missile:null;
 let lock=null,err=m?m.angle*(auto?.72:1):auto?.11:.24;
 if(!behind&&!p.returning)for(const enemy of sim.planes){
   if(!enemy.team||enemy.dead||enemy.shield>0||(tracking&&enemy!==focus))continue;
   const v=vec(p,enemy);
   if(v.distance<(m?m.range:auto?510:642)&&v.error<err){lock=enemy;err=v.error}
 }
 if(lock&&!tracking)focus=lock;
 // Measure continuous aim on the same rival in game time, independent of FPS.
 if(auto&&lock){
   if(centered!==lock){centered=lock;holdStart=sim.time}
   holdProgress=clamp((sim.time-holdStart+1e-9)/autoAimTime,0,1)
 }else clearAim();
 aimed=!!lock&&(!auto||holdProgress>=1);
 const navalAim=!lock&&!behind&&!p.returning&&sim.fleet&&NavalFleet.aim(sim,p);
 const trigger=(auto&&(aimed||!!navalAim))||firing;
 return {...motion,turn,climb,lock,fire:trigger,missile:missileMode}
}
function rivalAt(e){
 return labels.filter(o=>o.p.team&&Math.hypot(o.x-e.clientX,o.y-e.clientY)<Math.max(45,o.r+26))
   .sort((a,b)=>Math.hypot(a.x-e.clientX,a.y-e.clientY)-Math.hypot(b.x-e.clientX,b.y-e.clientY))[0]?.p
}
battle.oncontextmenu=e=>{if(pc?.enabled&&state==='fly')e.preventDefault()};
battle.onpointerdown=e=>{
 if(state!=='fly'||pointer)return;
 const v=SeaRoles.vessel(sim,0);
 if(v&&!v.sub&&!behind){
   if(v.hp<=0)return;if(e.button===2){e.preventDefault();releaseContact();return}if(e.button!==0)return;e.preventDefault();mousePoint=null;battle.setPointerCapture(e.pointerId);
   pointer={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,gun:true,dragged:false};return
 }
 if(v?.sub){
   if(e.button!==0||v.hp<=0)return;e.preventDefault();mousePoint=null;seaTurnTarget=null;seaUTurn=false;
   battle.setPointerCapture(e.pointerId);
   pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,sub:true,startYaw:v.yaw,start:sim.time};return
 }
 if(e.button===0&&globalThis.FlightChart?.tap(e.clientX,e.clientY)){e.preventDefault();mousePoint=null;return}
 const desktop=e.pointerType==='mouse'&&pc?.enabled;
 if(desktop){
   if(e.button===2){
     e.preventDefault();
     if(behind||sim.player.dead)return;
     const rival=!course&&rivalAt(e);
     if(rival&&(!tracking||focus!==rival)){selectRival(rival);SFX.play('tap')}
     else toggleTracking();
     return
   }
   if(e.button!==0)return;
   e.preventDefault();
   if(!course&&!behind&&!sim.player.dead){
     mouseFire=tapFire=true;fireBtn.classList.add('active')
   }
 }else if(e.pointerType==='mouse'&&!behind&&!auto)mouseFire=true;
 battle.setPointerCapture(e.pointerId);
 pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,desktop,shot:desktop||mouseFire&&guiding()}
};
battle.onpointerleave=()=>{if(!pointer)mousePoint=null};
battle.onpointermove=e=>{
 if(pointer?.gun&&pointer.id===e.pointerId){
   const v=SeaRoles.vessel(sim,0);
   if(!v||v.sub)return;
   if(!pointer.dragged&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<5)return;
   pointer.dragged=true;
   // Relative swipes pan the whole view, even when the previous view had no target.
   const precision=cockpit?.52:1;rotateShipSight((e.clientX-pointer.lastX)/Math.max(100,W)*3.6*precision,-(e.clientY-pointer.lastY)/Math.max(100,H)*2.5*precision);
   pointer.lastX=e.clientX;pointer.lastY=e.clientY;return
 }
 if(pointer?.sub&&pointer.id===e.pointerId){
   const x=e.clientX-pointer.x,y=e.clientY-pointer.y,r=Math.min(68,.12*Math.min(W,H));
   pointer.dx=clamp(x,-r,r);pointer.dy=clamp(y,-r,r);
   manual={turn:Math.abs(x)<5?0:bound(x/r),climb:Math.abs(y)<5?0:bound(-y/r)};return
 }
 if(!pointer&&globalThis.FlightChart?.contains(e.clientX,e.clientY)){mousePoint=null;return}
 const ship=state==='fly'&&SeaRoles.vessel(sim,0);
 if(ship&&!ship.sub&&!pointer)return
 if(e.pointerType==='mouse'&&pc?.enabled&&(!pc.mouse||guiding()||behind))return;
 if(e.pointerType==='mouse'&&!guiding()&&!behind&&state==='fly'){
   mousePoint={x:e.clientX,y:e.clientY};
   if(pointer&&Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)>6)pointer.aim=true;
   return
 }
 if(!pointer||pointer.id!==e.pointerId)return;
 const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,m=Math.hypot(dx,dy);
 if(m<5&&!manual)return;
 const radius=Math.min(88,.14*Math.min(W,H)),s=Math.max(radius,m);
 pointer.dx=dx*radius/s;pointer.dy=dy*radius/s;
 manual={turn:dx/s,climb:-dy/s};
 if(guiding()&&m>radius*.06)setTracking(false)
};
battle.onpointerup=e=>{
 if(!pointer||e.pointerId!==pointer.id)return;
 if(pointer.gun){
   if(!pointer.dragged&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<7){const v=SeaRoles.vessel(sim,0);if(v&&!v.sub)aimShip(v,e)}
   pointer=null;manual=null;return
 }
 if(pointer.sub){
   const x=e.clientX-pointer.x;
   if(sim.time-pointer.start<.45&&Math.abs(x)>22)seaTurnTarget=ang(pointer.startYaw+bound(x/70)*PI/2);
   pointer=null;manual=null;return
 }
 mouseFire=false;
 if(pointer.desktop&&!keys.has('Space'))fireBtn.classList.remove('active');
 if(!manual&&!pointer.aim&&!pointer.shot&&!behind&&!sim.player.dead){
  const tap=rivalAt(e);
  if(tap){selectRival(tap);SFX.play('tap')}
  else if(tracking){setTracking(false);message(!course?'Mark cleared':'Free flight',.7)}
 }
 pointer=null;manual=null
};
battle.onpointercancel=battle.onlostpointercapture=e=>{if(pointer?.id===e.pointerId){mouseFire=false;if(!keys.has('Space'))fireBtn.classList.remove('active');pointer=manual=null}};

function project(x,y,z){
 x-=cam.x;y-=cam.y;z-=cam.z;
 const d=x*view[6]+y*view[7]+z*view[8],s=x*view[0]+y*view[1]+z*view[2],u=x*view[3]+y*view[4]+z*view[5],a=cam.f/Math.max(.001,d);
 return {x:cam.cx+s*a,y:cam.cy-u*a,d,s,u}
}
function projected(p){return project(p.x,p.y,p.z)}
let cameraRig=null;
let ejectLife=0,skipLife=0;
const escapeBar=$('#escapeBar'),ejectBtn=$('#ejectBtn'),skipDrop=$('#skipDrop');
function eject(){
 if(state==='fly'&&!modal.open&&!SeaRoles.vessel(sim,0)&&Rescue.ready(sim.player.rescue)){
   ejectLife=sim.player.life;SFX.play('wave');
 }
}
ejectBtn.onpointerdown=e=>{e.preventDefault();eject()};
ejectBtn.onclick=()=>{if(ejectLife!==sim.player.life)eject()};
skipDrop.onclick=()=>{skipLife=sim.player.life};
function rescueHud(p){
 const c=p.rescue,pending=Rescue.ready(c),active=c&&c.t>=0;
 escapeBar.hidden=!(pending||active)||sim.winner!==null;
 game.classList.toggle('escaping',!escapeBar.hidden);
 if(escapeBar.hidden){pilotClose=false;ejectLife=skipLife=0;return}
 ejectBtn.hidden=!pending;
 skipDrop.hidden=!active||!!c.land||skipLife===p.life;
 const rate=online()?1:pace/100;
 const seconds=(Math.ceil(p.respawn/rate*10)/10).toFixed(1);
 if(pending){
   text(ejectBtn,'EJECT  ·  E  /  '+((2-c.age)/(online()?1:pace/100)).toFixed(1)+'s');
   text($('#dropInfo'),'Aircraft down · Tap to escape');
 }else{
   const status=c.land?(c.land===2?'Raft deployed':c.land===3?'Rooftop landing':'Safe landing')+(c.bonus?'  +10 XP':''):
     c.t<.45?'Seat launched':c.holes?'Canopy hit  ·  '+c.holes+'/3  ·  Faster descent':pilotClose?'C · Wide view':'Drag to steer · C for pilot view';
   const countdown=online()&&p.respawn<=0?'Syncing with host…':'Respawn in '+seconds+'s';
   text($('#dropInfo'),status+'  ·  '+countdown);
 }
}
// A single damaged visual must not interrupt input, physics or the next frame.
const failedRescueLife=new WeakMap();
function drawEscape(p){
 if(failedRescueLife.get(p)===p.life)return;
 g.save();
 try{paintEscape(p)}
 catch(error){
   failedRescueLife.set(p,p.life);
   if(p.id===sim.player.id)skipLife=p.life;
   console.warn('Skipping rescue artwork for this life',error)
 }finally{g.restore()}
}
function paintEscape(p){
 const c=p.rescue;
 if(!c||(p.id===sim.player.id&&skipLife===p.life))return;
 if(!c.ended){
   const q=project(c.wx,c.wy,c.wz);
   if(q.d>12){
     const size=flightSpan(p,q.d);
     aircraft({...p,pitch:-.32-c.age*.51,roll:p.roll+c.age*2.3},q,size);
     for(let j=10;j>=0;j--){
       const u=j*.032;
       const s=project(c.wx-p.vx*u*.47,c.wy+u*(21+66*c.age),c.wz-p.vz*u*.47);
       if(s.d>5)circle(s.x,s.y,size*(.05+u*.31),j>3?'#22202d90':j?'#ff651de0':'#ffdf69');
     }
   }
 }else if(c.age-c.ended<.5){
   // Burst lifetime is driven by the world clock, even when packets repeat.
   const q=project(c.wx,c.wy,c.wz);
   if(q.d>5)FlightAir.burst(g,q.x,q.y,Math.min(165,18*cam.f/q.d),clamp((c.age-c.ended)*2,0,1),p.id)
 }
 if(c.t<0||(p.id===sim.player.id&&skipLife===p.life))return;
 drawRescueRig(g,p,project,cam,W,H,flyMap===2,steady)
}

function frameCamera(){
 const p=sim.player,forward=basis(p.yaw,p.pitch,0),f=Math.max(Math.min(.88*H,1.33*W),W*.562),sz=Math.min(.48*W,.452*H);
 const c=p.rescue;
 if(c&&(!c.ended||c.t>=0)&&skipLife!==p.life){
   const landed=c.land&&c.t>=0;
   if(landed&&p.respawn>1.05){
     // A very low ejection can land before the normal minimum cooldown.
     // Follow a live teammate while that minimum is still running.
     const ally=sim.planes.find(q=>q.team===p.team&&!q.dead);
     if(ally){
       cam={x:ally.x-54*Math.sin(ally.yaw),y:ally.y+17,z:ally.z-54*Math.cos(ally.yaw),
         yaw:ally.yaw,pitch:-.24,roll:0,cx:W/2,cy:H*.48,f};
       view=basis(cam.yaw,cam.pitch,0);return
     }
   }
   if(c.t>=0&&(pilotClose||landed)){
     const drift=landed&&!steady&&!lowMotion.matches?Math.min(1,p.respawn/(online()?1:pace/100)):0;
     const yaw=p.yaw+PI-.26+(steady?0:.09*Math.sin(c.t*2))+.32*drift,pitch=c.land?-.153:.055;
     const d=13+1.7*drift,focusY=c.land===2?1.02:1.46;
     cam={x:c.x-Math.sin(yaw)*d,y:c.y+focusY-Math.tan(pitch)*d,z:c.z-Math.cos(yaw)*d,
       yaw,pitch,roll:0,cx:W*.5,cy:H*.46,f:Math.min(H*(c.land===2?1.88:2.35),W*(c.land===2?2.2:3.4))};
     view=basis(yaw,pitch,0);return
   }
   const flying=c.t>=0,d=flying?Math.max(18,f*24/H,f*17/W):Math.max(54,f*38/H);
   const pitch=-.24,yaw=p.yaw+(flying&&!steady?.37*Math.sin(c.t*.88):0);
   cam={x:(flying?c.x:c.wx)-Math.sin(yaw)*d,y:(flying?c.y+6:c.wy)-Math.tan(pitch)*d,
     z:(flying?c.z:c.wz)-Math.cos(yaw)*d,yaw,pitch,roll:0,cx:W/2,cy:H*(flying?.495:.46),f};
   view=basis(yaw,pitch,0);return
 }
 if(p.dead&&p.down?.crash){
   const hit=effects.find(a=>a.crash&&a.target===p.id);
   if(hit){
     const t=3-hit.t,yaw=p.yaw+.24+(steady||lowMotion.matches?0:t*.09),d=72+Math.min(45,t*9);
     const lift=32+Math.min(24,t*5);
     cam={x:hit.x-Math.sin(yaw)*d,y:hit.y+lift,z:hit.z-Math.cos(yaw)*d,
       yaw,pitch:-Math.atan2(lift-8,d),roll:0,cx:W*.5,cy:H*.60,f};
     view=basis(yaw,cam.pitch,0);return
   }
 }
 if(behind&&!p.dead){
   const d=24*f/sz,u=.21*d;
   cam={x:p.x+forward[6]*d+forward[3]*u,y:Math.max(3,p.y+forward[7]*d+forward[4]*u),z:p.z+forward[8]*d+forward[5]*u,
     yaw:p.yaw+PI,pitch:-p.pitch-.08,roll:steady?0:-p.roll*.12,cx:W*.5,cy:H*.5,f};
   view=basis(cam.yaw,cam.pitch,cam.roll);return
 }
 if(cockpit&&!p.dead){
   // Split bank between the scenery and the cockpit around the sight line.
   const cabinRoll=drawCockpit.bank(p.roll,W,H,steady,lowMotion.matches);
   cam={x:p.x,y:p.y+1.6,z:p.z,yaw:p.yaw,pitch:p.pitch,cabinRoll,roll:steady?0:p.roll-cabinRoll,cx:W*.5,cy:H*.455,f:f*1.02};
   view=basis(cam.yaw,cam.pitch,cam.roll);return
 }
 // Spring-damped camera boom. The camera follows a bank a fraction late
 // and pulls back under boost. Steering and the match clock are untouched.
 const t=sim.time;
 if(!cameraRig||cameraRig.life!==p.life||t-cameraRig.last>.22){
    cameraRig={last:t,life:p.life,bank:p.roll,boost:0,turn:0,pitch:p.pitch}
 }
 const r=cameraRig,dt=Math.max(0,t-r.last);r.last=t;
 r.bank+=(p.roll-r.bank)*(1-Math.exp(-9.4*dt));
 r.pitch+=(p.pitch-r.pitch)*(1-Math.exp(-9.5*dt));
 r.turn+=((p.yawRate||0)-r.turn)*(1-Math.exp(-6.2*dt));
 r.boost+=((p.boosting?1:p.braking?-.42:0)-r.boost)*(1-Math.exp(-3.8*dt));
 const drop=clamp(H/f*.347,.29,.444);
 const d=24*f/sz*(1+r.boost*.099),dy=drop*d;
 const sway=steady?0:Math.sin(t*2.03)*.0015+Math.sin(t*5.3)*.00048;
 const yaw=p.yaw-r.turn*.059+sway, pitch=p.pitch-.139+clamp(r.pitch-p.pitch,-.093,.093)*.72+sway*.66;
 const roll=steady?0:r.bank*.255+sway*2;
 const slip=-r.turn*.064*d;
 cam={x:p.x-forward[6]*d+forward[3]*dy+forward[0]*slip,y:Math.max(3,p.y-forward[7]*d+forward[4]*dy),
   z:p.z-forward[8]*d+forward[5]*dy+forward[2]*slip,yaw,pitch,roll,cx:W*.5,cy:H*.50,f};
 if(p.deckLaunch!=null&&!p.dead){
   const weight=1-clamp((p.y-18)/32,0,1),deckYaw=p.yaw-.18;
   const close={x:p.x-Math.sin(deckYaw)*35,y:p.y+10,z:p.z-Math.cos(deckYaw)*35,yaw:deckYaw,pitch:-.23,roll:0,cy:H*.56};
   for(const k of Object.keys(close))cam[k]+=(close[k]-cam[k])*weight
 }
 view=basis(cam.yaw,cam.pitch,cam.roll)
}
function circle(x,y,r,fill,edge,line=1.4){
 if(!(r>0))return;
 g.beginPath();g.arc(x,y,r,0,T);if(fill){g.fillStyle=fill;g.fill()}if(edge){g.strokeStyle=edge;g.lineWidth=line;g.stroke()}
}
function line(x,y,x1,y1,c,width=1.5){
 g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.lineWidth=width;g.strokeStyle=c;g.stroke()
}
function label(str,x,y,color='#fff',size=14,align='center',font='round'){
 g.font=size+'px '+font+',sans-serif';g.textAlign=align;g.textBaseline='middle';g.lineJoin='round';g.strokeStyle='#04101da6';g.lineWidth=3;g.strokeText(str,x,y);g.fillStyle=color;g.fillText(str,x,y)
}
function shadowBox(x,y,w,h,r,fill,edge){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
 if(edge){g.strokeStyle=edge;g.lineWidth=1;g.stroke()}
}
const teams=['#84cfec','#fc7765'];
function flightSpan(p,depth){
 const design=p.recordedDesign||sim.flightModel(p);
 return Math.min(H*.72,24*(design?.flightScale??1)*cam.f/depth)
}
function aircraft(p,q,span,time=sim.time,ctx=g){
 const m=viewMatrix(view,basis(p.yaw,p.pitch,p.roll));
 const guest=sim.localSeats?.[p.id],other=p.id!==sim.player.id;
 if(other){ctx.save();ctx.globalAlpha*=1-.45*clamp((q.d-120)/1170,0,1)}
 if(guest||p.id===0)(guest?.renderer||renderer).render(ctx,Dynamics.damaged(guest?.model||model,p.parts),q.x,q.y,span,m,time,p.boosting,false,{view,map:Math.min(flyMap,1),damage:1-p.hp/p.maxHp,throttle:p.braking?.3:p.throttle,dpr,airframe:p});
 else {
   const skin=Dynamics.damaged(p.recordedDesign||(online()?Online.aircraft(p):p.design),p.parts);
   ChalkPilots.fly(ctx,skin,q.x,q.y,span,m,time,p.boosting,{map:Math.min(flyMap,1),view});
   if(span>85&&m[7]>.08&&skin?.stations&&p.missile){
     const k=span/24,aspect=Math.hypot(m[2],m[5]),angle=Math.atan2(m[2],m[5]);
     const image=Ordnance.view(p.missile,aspect),size=k*2.75;
     skin.stations.forEach(([x,y,z],i)=>{
       if(p.missileWait>0&&p.mount===i+1||Math.abs(x)>1.6&&p.parts?.[x<0?0:1]>=100)return;
       ctx.save();ctx.translate(q.x+k*(m[0]*x+m[1]*y+m[2]*z),q.y-k*(m[3]*x+m[4]*y+m[5]*z));
       ctx.rotate(angle);ctx.drawImage(image,-size/2,-size/2,size,size);ctx.restore()
     })
   }
 }
 if((guest||!p.id)&&ctx===g&&time===sim.time){
   const firedAt=guest?.launch??flashAt,shotAt=guest?.gun??gunAt;
   const skin=guest?.model||model;
   if(time-firedAt<.17)hardpointFX(ctx,q.x,q.y,span,m,time-firedAt,'missile',p.mount-1,false,0,0,skin);
   if(time-shotAt<.06)hardpointFX(ctx,q.x,q.y,span,m,time-shotAt,'gun',0,false,0,0,skin)
 }
 if(other)ctx.restore();
 // Transient protection is still shown, as small brackets instead of
 // glowing bubbles that hide the wingtip shape.
 if(ctx===g&&p.shield>.01&&other&&span>13){
   const r=span*.57;
   g.save();g.globalAlpha=.55*clamp(p.shield*2,0,1);
   for(const k of [-1,1])line(q.x+r*k,q.y-r*.15,q.x+r*k,q.y+r*.15,'#dcf0ff',1.2);
   g.restore()
 }
}
function ribbons(){
 FlightAir.wake(g,trail,sim.planes,cam,project,sim.time,cockpit&&!behind,model,W,H,sim.flightModel,sim.player.id)
}
// Reconstruct short, curling trails from one shared burst origin.
function drawFlares(){
 for(const p of sim.planes){
   const burst=p.flare;
   if(!burst)continue;
   const age=sim.time-burst.start;
   if(age<0||age>=2)continue;
   const sy=Math.sin(burst.yaw),cy=Math.cos(burst.yaw);
   g.save();g.lineCap='round';
   for(let j=0;j<8;j++){
     const side=j%2?1:-1,k=j>>1,t=age-k*.042;
     if(t<0)continue;
     const point=u=>{
       const spread=side*(3+(20+6*k)*(1-Math.exp(-2.4*u))+1.2*Math.sin(11*u+k)*u);
       const drift=66*u/(1+u*.68)-5;
       return project(burst.x+cy*spread+sy*drift,burst.y+(k*7-9)*u-11*u*u-1+.7*Math.sin(u*13+j)*u,burst.z-sy*spread+cy*drift)
     };
     const head=point(t),fade=Math.min(1,(2-age)*1.3);
     let prev=head;
     g.globalCompositeOperation='source-over';
     for(let i=1;i<=12;i++){
       const q=point(Math.max(0,t-i*.055));
       if(prev.d>4&&q.d>4){
         g.globalAlpha=fade*(1-i/13)*.44;
         line(prev.x,prev.y,q.x,q.y,i<3?'#ffd895':'#e1e4ed',clamp((.36+i*.15)*cam.f/q.d,1,19))
       }
       prev=q;if(t<=i*.055)break
     }
     if(head.d<4||head.x< -60||head.x>W+60||head.y< -60||head.y>H+60)continue;
     const r=clamp(cam.f/head.d*.62,1.3,8)*(.87+.13*Math.sin(42*t+j));
     g.globalAlpha=fade;g.globalCompositeOperation='lighter';
     const light=g.createRadialGradient(head.x,head.y,0,head.x,head.y,r*5);
     light.addColorStop(0,'#ffffff');light.addColorStop(.17,'#ffca65');light.addColorStop(.36,'#ff64199c');light.addColorStop(1,'#ff421200');
     circle(head.x,head.y,r*5,light);circle(head.x,head.y,r*.74,'#fffde2')
   }
   g.restore()
 }
}
function shots(bullets=sim.bullets){
 g.save();g.globalCompositeOperation='lighter';g.lineCap='round';
 for(const b of bullets){
  const q=projected(b);if(q.d<3||q.x< -160||q.x>W+160||q.y< -160||q.y>H+160)continue;
  const a=project(b.x-b.vx*.023,b.y-b.vy*.023,b.z-b.vz*.023);if(a.d<2)continue;
  if(b.missile){
    const size=clamp(15*cam.f/q.d,10,62);
    const dx=q.x-a.x,dy=q.y-a.y;
    const aspect=clamp(Math.hypot(dx,dy)*a.d/(cam.f*.023*Math.max(1,Math.hypot(b.vx,b.vy,b.vz))),.35,1);
    const trailAge=clamp(b.missile.range/b.missile.speed-b.life,0,.13);
    const back=project(b.x-b.vx*trailAge,b.y-b.vy*trailAge,b.z-b.vz*trailAge);
    if(back.d>4&&Math.hypot(back.x-q.x,back.y-q.y)>size*.66){
      const smoke=g.createLinearGradient(q.x,q.y,back.x,back.y);
      smoke.addColorStop(0,b.team?'#ff926d70':'#ffd29169');smoke.addColorStop(.42,'#cbc2c838');smoke.addColorStop(1,'#abc8d000');
      line(back.x,back.y,q.x,q.y,smoke,size*.16)
    }
    Missiles.draw(g,b.missile,q.x,q.y,Math.atan2(dy,dx)+Math.PI/2,size,aspect);
    continue
  }
  const r=clamp(120/q.d,.9,3.2);
  line(a.x,a.y,q.x,q.y,b.team?'#ff3d1869':'#ffc65656',r*3.7);
  line(a.x,a.y,q.x,q.y,b.team?'#ff6741':'#ffe696',r*1.35);
  circle(q.x,q.y,r,'#fff2bd')
 }
 g.restore()
}
function processEvents(dt){
 const sea=SeaRoles.vessel(sim,0),ownPilot=!sea&&!sim.localSeats;
 sampleFX();
 for(const p of sim.planes){
  const tail=trail[p.id];for(let f of tail)f.t-=dt;
  while(tail.length&&tail[0].t<=0)tail.shift();
  if(!p.dead&&(!tail.length||tail.at(-1).t<.955))tail.push({x:p.x-p.vx*.07,y:p.y-p.vy*.07,z:p.z-p.vz*.07,t:1,stamp:sim.time,yaw:p.yaw,pitch:p.pitch,roll:p.roll,boost:p.boosting,smoke:p.hp<.34*p.maxHp})
 }
 for(const a of sim.events){
  SFX.event(sim,sea,a,KillCam.active);
  if(sim.localSeats)localEvent(a);
  if(a.type==='spawn'){arrivals[a.actor]=sim.time;trail[a.actor]=[];if(!a.actor&&ownPilot){focus=null;message('Back in the air',1.15);SFX.play('wave')}}
  if(a.type==='shot'&&!a.actor&&ownPilot){
    if(sim.time===flashAt)SFX.play('rocket');
    else{gunAt=sim.time;SFX.play('shoot')}
  }
  if(a.type==='burst'){
    const m=sim.planes[a.actor].missile||Missiles.current;
    effects.push({...a,t:.62,duration:.62,size:m.radius,pattern:m.style});
    const struck=sim.planes[a.target];
    if(aaa&&struck&&!struck.dead)Aftermath.add(a,struck,sim,false,true);
  }
  if(a.type==='hit'){
    if(!a.target&&ownPilot){SFX.play('hurt');flash=.23}
    if(!a.actor&&ownPilot){SFX.play('hit');fading=.17;lastTag[a.target]=sim.time}
    if(sim.localSeats||!a.actor||Math.random()<.25)effects.push({...a,t:.24,duration:.24,size:3.7});
  }
  if(a.type==='crash'){
    if(focus?.id===a.target)setTracking(false);
    if(centered?.id===a.target||!a.target)clearAim();
    lastTag[a.target]=undefined;
    if(!a.target&&ownPilot){chain=0;setTracking(false);rear(false)}
    const plane=sim.planes[a.target];
    if(['Collision','Naval fire'].includes(plane.down?.cause)){
      effects.push({...a,t:1.72,duration:1.72,size:27});
      if(aaa)Aftermath.add(a,plane,sim,true)
    }else{
      const hit=crashEffect(a,plane);
      if(aaa)Aftermath.add(hit,plane,sim);
      effects.push(hit)
    }
  }
  if(a.type==='kill'){
    if(tracking&&focus?.id===a.target)setTracking(false);
    if(centered?.id===a.target||!a.target)clearAim();
    if(a.actor===0&&ownPilot){SFX.play('pickup');message('Downed '+sim.planes[a.target].name+'  +100',1.42);chain++}
    else if(ownPilot&&a.target>=5&&sim.time-lastTag[a.target]<=6){assists++;SFX.play('ring');message('Team assist  +50',1.25)}
    lastTag[a.target]=undefined;
    if(!a.target&&ownPilot){chain=0;setTracking(false);rear(false)}
    const pilot=sim.planes[a.actor],other=sim.planes[a.target];
    feeds.unshift({first:pilot.name,second:other.name,team:pilot.team,t:3.4});feeds.length=Math.min(feeds.length,3);
    if(aaa)Aftermath.add(a,other,sim,true);
    effects.push({...a,t:.38,duration:.38,size:9});
  }
 }
 sim.events.length=0;
 for(let d of effects)d.t-=dt;
 for(let f of feeds)f.t-=dt;
 feeds=feeds.filter(f=>f.t>0);effects=effects.filter(d=>d.t>0);
 flash-=dt;fading-=dt;
}
// Analytic world-space crash particles: no per-frame random numbers or physics bodies.
function crashEffect(a,p){
 const cause=p.down?.cause || sim.surface?.(a.x,a.y,a.z,4) || 'Ground';
 const water=cause==='Water',scale=clamp(sim.flightModel?.(p)?.flightScale??1,.65,1.5);
 const speed=clamp(Math.hypot(p.vx||0,p.vy||0,p.vz||0)/150,.55,2);
 const energy=clamp(Math.sqrt(speed)*scale,.65,1.8);
 const yaw=p.yaw||0,dirX=Math.sin(yaw),dirZ=Math.cos(yaw);
 const plunge=clamp(Math.abs(p.vy||0)/Math.max(1,p.speed||150),.12,1);
 let y=water?.12:Math.max(.15,a.y-2.5*scale);
 if(cause==='Ground'&&flyMap<2){
   const c=drawCoast.chart(),ix=Math.floor(c.size/2+a.x/c.unit),iz=Math.floor(c.size/2+a.z/c.unit);
   if(ix>=0&&iz>=0&&ix<c.size&&iz<c.size)y=c.height[iz*c.size+ix]+.3;
 }
 if(flyMap===3&&(water||cause==='Ground'))y=Kanata.elevation(a.x,a.z)+.25;
 if(cause==='Ground'&&flyMap===2)y=.25;
 let seed=(Math.imul(Math.round(a.x*10),73856093)^Math.imul(Math.round(a.z*10),19349663)^p.id)>>>0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const particles=[],simple=lowMotion.matches,far=vec(sim.player,a).distance>350;
 const add=(kind,count)=>{
   for(let i=0;i<count;i++){
     const th=rand()*T, radial=(5+rand()*17)*energy;
     const drift=kind==='mist'||kind==='smoke'?4:12+16*(1-plunge);
     particles.push({kind,x:Math.cos(th)*radial+dirX*drift*energy,z:Math.sin(th)*radial+dirZ*drift*energy,
       vy:(kind==='smoke'||kind==='mist'||kind==='dust'?3+rand()*9:8+rand()*29)*energy*(water?.75+plunge*.6:1),
       size:(.55+rand()*1.1)*energy,delay:rand()*(kind==='smoke'||kind==='mist'?.45:.11),
       spin:rand()*T,life:1.15+rand()*1.55,color:rand()});
   }
 };
 const n=(far||simple) ? .48 : 1;
 const hard=aaa&&['Bridge','Building','Ship'].includes(cause);
 if(aaa&&!water){
   if(hard){add('debris',Math.ceil(25*n));add('ember',Math.ceil((cause==='Building'?6:32)*n))}
   else if(flyMap===1){add('dust',Math.ceil(29*n))}
   else{add('dust',Math.ceil(13*n));add('debris',Math.ceil(12*n))}
 }
 if(water){add('spray',Math.ceil(44*n));add('mist',Math.ceil(11*n));add('debris',Math.ceil(6*n))}
 else{add('dust',Math.ceil(15*n));add('smoke',Math.ceil(13*n));add('ember',Math.ceil(23*n));add('debris',Math.ceil(13*n))}
 return {...a,y,water,cause,energy,dirX,dirZ,plunge,particles,t:3,duration:3,size:27,crash:true};
}
function drawCrash(a){
 const age=clamp(a.duration-a.t,0,a.duration),fade=clamp(a.t/.55,0,1),e=a.energy;
 const q=projected(a),px=cam.f/Math.max(4,q.d);
 if(q.d<4||q.x< -W*1.5||q.x>W*2.5||q.y< -H*1.5||q.y>H*2.5)return;
 g.save();g.lineCap='round';g.lineJoin='round';
 // Rings and broken foam follow the horizontal water plane, including camera bank.
 if(a.water){
   for(let k=0;k<3;k++){
     const t=age-k*.16;if(t<0)continue;
     const r=(2+t*(17-k*3))*e;
     g.globalAlpha=fade*Math.max(0,1-t/3)*(.68-k*.11);
     g.strokeStyle=k===0?'#e7fcff':'#b2e4e9';g.lineWidth=clamp(px*(.34+k*.1),.6,5);
     g.beginPath();let open=false;
     for(let i=0;i<=48;i++){
       const th=i*T/48,noise=1+.045*Math.sin(th*9+k*2);
       const x=a.x+a.dirX*t*3+r*Math.cos(th)*noise,z=a.z+a.dirZ*t*3+r*Math.sin(th)*noise;
       const b=project(x,.22,z);
       if(b.d<4||i%11===10){open=false;continue}
       if(!open)g.moveTo(b.x,b.y);else g.lineTo(b.x,b.y);open=true;
     }
     g.stroke();
   }
 }else if(age<1.25){
   const r=clamp((4+age*13)*e*px,2,W*.26);
   if(aaa)FlightAir.burst(g,q.x,q.y,r*.73,age/1.25,a.target);
   g.globalAlpha=(1-age/1.25)*.75;
   const glow=g.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
   glow.addColorStop(0,'#fff5b6');glow.addColorStop(.22,'#ffba58');glow.addColorStop(.52,'#ed5928b0');glow.addColorStop(1,'#7b220000');
   circle(q.x,q.y,r,glow);
 }
 const drawList=[];
 for(const p of a.particles){
   const t=age-p.delay;if(t<0||t>p.life)continue;
   const cloud=p.kind==='smoke'||p.kind==='mist'||p.kind==='dust';
   const drag=cloud?1.65:1.05,dist=(1-Math.exp(-t*drag))/drag;
   const x=a.x+p.x*dist,z=a.z+p.z*dist;
   const height=cloud?(p.vy*dist+(p.kind==='smoke'?t*3:0)):(p.vy*t-(a.water?17:20)*t*t);
   // Do not let ballistic debris and spray sink below the original surface.
   if(!cloud&&height<0)continue;
   if(aaa&&a.cause==='Ground'&&!cloud&&flyMap!==2&&a.y+height<(flyMap===3?Kanata.elevation(x,z):drawCoast.groundAt(x,z)))continue;
   const b=project(x,a.y+Math.max(0,height),z);
   if(b.d<4||b.x< -160||b.x>W+160||b.y< -160||b.y>H+160)continue;
   drawList.push({p,b,t,cloud});
 }
 drawList.sort((u,v)=>v.b.d-u.b.d);
 for(const {p,b,t,cloud} of drawList){
   const alpha=fade*Math.min(1,(p.life-t)*1.5);
   const s=cam.f/b.d*p.size;
   if(cloud){
     const r=clamp(s*(2.2+t*4.5),1.2,Math.min(W,H)*.23);
     g.globalAlpha=alpha*(p.kind==='mist'?.40:p.kind==='smoke'?.62:.46);
     const col=p.kind==='dust'&&a.material?Aftermath.dust[a.material]||'154,124,89':p.kind==='mist'?'211,241,244':p.kind==='smoke'?(p.color>.5?'37,38,40':'69,65,62'):'154,124,89';
     const cloudPaint=g.createRadialGradient(b.x-r*.22,b.y-r*.28,0,b.x,b.y,r);
     cloudPaint.addColorStop(0,'rgba('+col+',.95)');cloudPaint.addColorStop(.5,'rgba('+col+',.63)');cloudPaint.addColorStop(1,'rgba('+col+',0)');
     circle(b.x,b.y,r,cloudPaint);
   }else if(p.kind==='spray'||p.kind==='ember'){
     const r=clamp(s*(p.kind==='spray'?.29:.17),.65,5);
     g.globalAlpha=alpha*.86;
     const tailX=clamp(p.x*cam.f/b.d*.026,-16,16),tailY=clamp((p.vy-36*t)*cam.f/b.d*.026,-20,20);
     line(b.x-tailX,b.y+tailY,b.x,b.y,p.kind==='spray'?'#e3faff':'#ffb14f',r);
     circle(b.x,b.y,r*.78,p.kind==='spray'?'#f5ffff':'#fff2af');
   }else{
     const r=clamp(s*.7,.8,12);
     g.globalAlpha=alpha;g.save();g.translate(b.x,b.y);g.rotate(p.spin+t*(3+p.color*6));
     g.fillStyle=p.color>.55?(aaa&&Aftermath.rubble[a.material]||'#a5a7a3'):'#373a3c';
     g.beginPath();g.moveTo(-r,-r*.36);g.lineTo(r*.8,-r*.57);g.lineTo(r*.55,r*.6);g.lineTo(-r*.46,r*.34);g.closePath();g.fill();
     g.strokeStyle='#d9dbd5';g.lineWidth=Math.max(.5,r*.11);g.stroke();g.restore();
   }
 }
 g.restore();
}
function burst(items=effects){
 for(const a of items){
  if(a.crash){drawCrash(a);continue}
  const q=projected(a);if(q.d<4)continue;
  const elapsed=1-a.t/a.duration,r=clamp(a.size*cam.f/q.d,3,W*.28)*(.34+Math.sqrt(elapsed));
  g.save();g.globalAlpha=(1-elapsed)**.6;
  if(a.pattern){
    g.lineWidth=Math.max(1,r*.027);
    g.strokeStyle=a.pattern==='Ripple'?'#7affed':a.pattern==='Starburst'?'#c3a4ff':'#ffce69';
    const waves=a.pattern==='Ripple'?3:1;
    for(let i=0;i<waves;i++){
      g.beginPath();g.arc(q.x,q.y,r*(1-i*.23),0,T);g.stroke()
    }
    if(a.pattern==='Starburst')for(let i=0;i<12;i++){
      const angle=T*i/12+elapsed,dx=r*Math.sin(angle),dy=r*Math.cos(angle);
      line(q.x+.45*dx,q.y+.45*dy,q.x+dx*1.4,q.y+dy*1.4,'#ceaaff',2)
    }
  }
  if(a.size>5){
    FlightAir.burst(g,q.x,q.y,r,elapsed,a.target);
    g.globalAlpha*=Math.max(0,1-elapsed*1.74)
  }
  let heat=g.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
  heat.addColorStop(0,'#ffffe9');heat.addColorStop(.23,'#fff299');heat.addColorStop(.44,'#ff9132da');heat.addColorStop(.8,'#cd440949');heat.addColorStop(1,'#7c210100');
  circle(q.x,q.y,r,heat);
  if(a.size>5&&(!aaa||r<=7))for(let i=0;i<21;i++){
    const b=i*2.123,l=r*(.32+.33*(i%5)+elapsed*.5);
    const x=Math.cos(b)*l,y=Math.sin(b)*l+elapsed*elapsed*r*.5;
    if(i%3===0)continue;
    else line(q.x+x,q.y+y,q.x+x*.7,q.y+y*.7,'#ffcd64',Math.max(1,r*.025))
  }
  g.restore();

 }
}
// Reserve space for the chosen pilot before adding secondary name tags.
const nameAreas=[];
function nameTag(p,q,y,r,hot){
 const text=p.name+(online()?(p.human?' · '+(PilotLog.rankName(p.pilotRank)||'Pilot'):' · AI'):(hot&&p.design&&W>625&&H>610?' · '+p.design.style:''))+
   (hot?'  '+Math.round(vec(sim.player,p).distance)+' m':'');
 const size=hot?14:13;
 g.font=size+'px round,sans-serif';
 const emblem=online()&&p.human&&p.badgeCode?PilotLog.badgeImage(p.badgeCode):null;
 const shift=emblem?11:0;
 const half=g.measureText(text).width/2+7+shift;
 const x=clamp(q.x,half+2,W-half-2);
 for(const sy of [q.y+y-26,q.y+r+26]){
   if(sy<16||sy>H-18)continue;
   if(sy<78&&(x-half<175||x+half>W-180))continue;
   if(Math.abs(x-W/2)<half+116&&sy<(H>550?106:72))continue;
   if(!hud.msg.hidden&&Math.abs(x-W/2)<half+188&&sy<(H>550?155:112))continue;
   if(!hot&&nameAreas.some(a=>Math.abs(x-a.x)<half+a.half&&Math.abs(sy-a.y)<20))continue;
   nameAreas.push({x,y:sy,half});
   if(emblem)g.drawImage(emblem,x-q.x-half+7,sy-q.y-10,20,20);
   label(text,x-q.x+shift,sy-q.y,hot?'white':p.team?'#ffe0d9':'#d7f2fa',size);break
 }
}
function markTarget(p,q,span){
 const hot=p===focus,hostile=p.team!==sim.player.team,r=clamp(span*.64,hot?19:10,96),c=teams[p.team];
 if(!hostile&&W<550&&q.d>820)return;
 labels.push({p,x:q.x,y:q.y,r});
 g.save();g.translate(q.x,q.y);g.lineCap='round';g.lineJoin='round';
 g.shadowColor='#000a';g.shadowBlur=2.5;
 if(hot||p.hurt>0){
   for(let i=0;i<4;i++){
    g.beginPath();g.arc(0,0,r,PI*.07,PI*.43);g.strokeStyle=p.hurt>.5?'#ffdaa3':hot&&tracking?'#ffd359':c;g.lineWidth=hot?2:1.25;g.stroke();g.rotate(PI*.5)
   }
 }
 const y=-Math.max(span*.34+5,r*.72)-4;
 if(hostile){
  g.beginPath();g.moveTo(0,y);g.lineTo(5,y-6);g.lineTo(0,y-12);g.lineTo(-5,y-6);g.closePath();
  if(hot){g.fillStyle=tracking?'#ffcf59':c;g.fill()}
  g.lineWidth=1.7;g.strokeStyle=hot?'#ffe7d9':c;g.stroke()
 }else{
  g.beginPath();g.moveTo(-7,y-10);g.lineTo(0,y-5);g.lineTo(7,y-10);g.strokeStyle=c;g.lineWidth=2;g.stroke();
 }
 g.shadowBlur=0;
 if(hot||(!hostile&&q.d<422&&W>520)||(hostile&&q.d<370&&W>500)){
  nameTag(p,q,y,r,hot);
 }
 if(hot||p.hurt>0){
  const length=hot?44:29;
  shadowBox(-length/2,r+7,length,4,1.5,'#0c1425d5');shadowBox(-length/2,r+7,length*p.hp/p.maxHp,4,1.5,c)
 }
 g.restore()
}
function offscreen(p,q){
 if(!p||p.dead)return;
 const v=vec(sim.player,p);
 const theta=q.d<5?Math.atan2(-q.u,(q.s||1)):Math.atan2(q.y-H*.5,q.x-W*.5);
 const x=Math.cos(theta),y=Math.sin(theta);
 const dist=Math.min((W*.5-31)/Math.max(Math.abs(x),.001),(H*.5-72)/Math.max(Math.abs(y),.001));
 let sx=W/2+x*dist,sy=H/2+y*dist;
 // Keep the arrow clear of the score, throttle, map and touch buttons.
 const small=H<500||W<680;
 const top=Math.abs(sx-W/2)<135?(small?88:122):small?78:91;
 const bottom=H-(small?89:122);
 sy=clamp(sy,Math.min(top,H*.45),Math.max(bottom,H*.55));
 if(sx<192&&sy<(small?165:210))sx=Math.min(W*.37,sy<150?196:130);
 if(sx<(small?129:194)&&sy>H-(small?146:203))sx=Math.min(W*.39,small?139:204);
 labels.push({x:sx,y:sy,p,r:18});
 g.save();g.translate(sx,sy);g.rotate(theta);
 circle(0,0,18,'#112235a1','#ffffff88',1.5);
 g.beginPath();g.moveTo(10,0);g.lineTo(-5,-8);g.lineTo(-2,0);g.lineTo(-5,8);g.closePath();g.fillStyle=tracking?'#ffdb49':teams[p.team];g.fill();g.restore();
 if(W>600&&sy+36<H-(small?70:98))label(Math.round(v.distance)+' m',sx,sy+30,'white',13);
}
function instruments(){
 const p=sim.player,compact=W<680||H<495,{x,y,r}=FlightChart.frame(W,H);
 if(!escapeBar.hidden&&!sim.localSeats)return;
 FlightChart.draw(g,x,y,r,sim,course,flyMap,focus,tracking);
 if(air&&!p.dead){
   const speed=Math.round(Math.hypot(air.wx,air.wz)),wet=air.wet;
   const cond=wet<.05?'CLEAR':wet<.26?'CLOUD':flyMap===1?'SNOW':wet>.7?'STORM':'RAIN';
   const text=(sim.climate.mode?'CRAZY  ·  ':'')+cond+(speed?'   '+speed+' m/s':'');
   const dy=compact?14:17,top=sim.localSeats?65:compact?(W<530?151:115):86;
   const cx=sim.localSeats?W-90:compact?W/2:W-134;
   const hurt=p.parts.some(Boolean);
   if(!compact&&!sim.localSeats)shadowBox(cx-113,top-12,226,hurt?42:24,5,'#101b24ac');
   label(text,cx,top,'#d9f1ff',compact?11:13);
   if(speed){
     g.save();g.translate(cx-g.measureText(text).width*.5-12,top);
     g.rotate(Math.atan2(air.wx,air.wz)-p.yaw);
     g.fillStyle='#b5eaff';g.beginPath();g.moveTo(0,-6);g.lineTo(-4,5);g.lineTo(0,3);g.lineTo(4,5);g.fill();g.restore()
   }
   const damage=p.parts.map((v,i)=>v?['L','R','TAIL','ENG','BODY'][i]+' '+v+'%':'').filter(Boolean);
   if(damage.length)label(damage.join('   '),cx,top+dy,p.parts.includes(100)?'#ff9872':'#ffd889',compact?10:12);
   if(p.stall>.36)label('STALL  ·  LOWER NOSE',cx,top+2*dy,'#ff9a61',compact?13:16)
 }
 if(!compact&&(!cockpit||behind)){
   label(Math.round(p.speed*3.6)+' km/h',x+r+18,y-16,'#ffffff',16,'left');
   label(Math.round(p.y)+' m ALT',x+r+18,y+9,'#fff',14,'left');
   label(course?(course.guided?'GUIDED':'SOLO'):p.kills+' DOWN',x+r+18,y+32,'#b4e9ff',13,'left');
 }else if(!cockpit||behind||W<680){
   label(Math.round(p.speed*3.6)+' km/h',x,y-r-19,'#fff',12);
   if(H>550)label(Math.round(p.y)+' m',x,y-r-37,'#e6f8ff',12)
 }
 // Correct the outside camera's offset on close passes without snapping
 // the sight across the screen when a new plane enters the field of view.
 let look=3.1;
 if(focus&&!focus.dead){
   const v=vec(p,focus);
   look+=(clamp(v.distance,66,510)/Math.max(1,p.speed)-look)*clamp((.48-v.error)/.34,0,1)
 }
 const a=project(p.x+p.vx*look,p.y+p.vy*look,p.z+p.vz*look);
 if(!p.dead&&!behind&&a.d>0&&!course){
    const ret=fading>0?'#ffdd9c':aimed?'#8affb2':'#fff';
    g.save();g.translate(a.x,a.y);g.shadowBlur=3;g.shadowColor='#06172a';
    const s=compact?11:15;
    circle(0,0,s,null,ret,1.45);circle(0,0,1.6,ret);
    for(let i=0;i<4;i++){line(0,-s-6,0,-s+3,ret,1.4);g.rotate(PI*.5)}
    if(auto&&centered){
      circle(0,0,s+7,null,'#0a203999',3.5);
      g.beginPath();g.arc(0,0,s+7,-PI/2,-PI/2+T*holdProgress);
      g.strokeStyle=aimed?'#8affb2':'#ffda68';g.lineWidth=2.8;g.stroke()
    }
    if(fading>0){g.rotate(PI*.25);for(let i=0;i<4;i++){line(0,-s-7,0,-s-14,ret,2.5);g.rotate(PI*.5)}}
    g.restore()
 }
 if(!compact&&!sim.localSeats)feeds.forEach((a,i)=>{
   let xx=W-W*.021,yy=87+26*i;
   g.globalAlpha=clamp(a.t,0,1);
   shadowBox(xx-172,yy-11,172,23,4,'#00152c92');
   label(a.first,xx-102,yy,teams[a.team],14,'right');label('×',xx-86,yy,'#eafaff',16);
   label(a.second,xx-70,yy,teams[1-a.team],14,'left');g.globalAlpha=1;
 });
 if(mousePoint&&!guiding()&&!p.dead&&!behind){
   const mx=mousePoint.x,my=mousePoint.y;
   if(pc?.enabled){
     const cx=W*.5,cy=neutralY(),d=Math.hypot(mx-cx,my-cy);
     if(d>16)line(cx,cy,mx,my,'#e9f8ff59',1);
     circle(cx,cy,2.5,'#fff','#072039bf',1.5)
   }
   circle(mx,my,9,'#06162429','#daf7ffbc',1.4);
 }
 if(manual&&pointer){
   const s=Math.min(88,.14*Math.min(W,H));
   circle(pointer.x,pointer.y,s,'#06162630','#f2ffff85',2);
   circle(pointer.x+pointer.dx,pointer.y+pointer.dy,21,'#e1f5ff85','#fff',2)
 }
 if(p.dead&&!(sim.localSeats&&p.rescue)){
   const downY=p.down?.crash?H*.82:H*.43;
   shadowBox(W*.5-126,downY-39,252,75,14,'#08172bdc','#ffffff6e');
   label('Returning in '+Math.ceil(p.respawn*(online()?1:100/pace)),W*.5,downY-9,'white',21,'center','block');
   label(p.down?.crash?'CRASH · '+p.down.cause.toUpperCase():'Your team is still flying',W*.5,downY+17,'#bee9ff',14)
 }else if(p.deckLaunch!=null){
   const phase=NavalFleet.launchStage(p,sim.time),ww=Math.min(W-22,310);
   shadowBox(W*.5-ww/2,H*.20-21,ww,46,8,'#0b2030d9','#abc4cb60');
   label(phase,W*.5,H*.20,'#ffe5a4',compact?13:16,'center','block');
   label('Automatic carrier launch',W*.5,H*.20+16,'#cce4ed',11)
 }else if(sim.fleet&&NavalFleet.warmup(sim)>0){
   const ww=Math.min(W-22,330),left=Math.ceil(NavalFleet.warmup(sim));
   shadowBox(W*.5-ww/2,H*.20-21,ww,46,8,'#0b2030d9','#abc4cb60');
   label('Combat starts in '+left+'s',W*.5,H*.20,'#ffe5a4',compact?14:17,'center','block');
   label(p.y<85&&p.vy< -4?'PULL UP · weapons safe':'Free flight · weapons safe',W*.5,H*.20+16,p.y<85&&p.vy< -4?'#ffb078':'#cce4ed',11)
 }else if(!course&&p.y<85&&p.vy< -4)label('PULL UP',W*.5,H*.25,'#ffb078',compact?15:21,'center','block');
 else if(p.returning)label(course?'Turning back to the course':'Turning back into the battle',W*.5,H*.25,'#ffe69e',compact?14:18);
 if(flash>0){
   const grd=g.createRadialGradient(W*.5,H*.5,H*.17,W*.5,H*.5,Math.hypot(W,H)*.56);
   grd.addColorStop(0,'#ff532000');grd.addColorStop(1,'rgba(255,44,18,'+flash*2.25+')');
   g.fillStyle=grd;g.fillRect(0,0,W,H)
 }
}
function scenery(time){
 const sky=skyLayer();
 if(flyMap===3){
   cam.y=Math.max(cam.y,Kanata.elevation(cam.x,cam.z)+1.5);
   Kanata.render(sky,cam,W,H);
 }
 else if(flyMap===2)Harbour.render(sky,cam,W,H,time);
 else {drawVista(sky,cam,W,H,time,false,flyMap,sim.fleet);drawAir(sky,cam,W,H,time,project,flyMap)}
 if(sky!==g)g.drawImage(skyBuffer,0,0,W,H);
 if(sim.fleet){NavalFleet.render(g,sim.fleet,time,project,cam,W,H,flyMap,drawCoast.chart(),sim.player.team,time===sim.time?sim.planes:[]);SeaRoles.render(g,sim.fleet,time,project,cam,W,H,false,sim.seaChart)}
 if(aaa)Aftermath.render(g,cam,project,W,H,time,lowMotion.matches);
 if(sim.climate)FlightAtmosphere.sky(g,cam,W,H,Dynamics.weather(sim.climate,time,cam.x,cam.y,cam.z),time,lowMotion.matches);
}
function drawSea(v){
 const a=SeaRoles.ppos(v,sim.time),sub=v.sub,scope=sub&&cockpit&&!behind&&v.hp>0,head=sub?SeaRoles.scopePose(v):null;
 const clearScope=scope&&SeaRoles.scopeAllowed(sim,v)&&head.y>.6;
 let follow=null;
 if(fishView){
   if(!sub||v.hp<=0||behind||scope)followFish(false);
   else{
     const shot=sim.fleet.torpedoes.filter(q=>q.owner===v.owner&&q.team===v.team&&
       (fishStart===null||Math.abs(sim.time-q.age-fishStart)<1)).sort((a,b)=>a.age-b.age)[0];
     if(shot){
       fishStart=sim.time-shot.age;
       follow=SeaRoles.chase(shot,sim.seaChart);
       if(follow)fishLast={eye:follow,t:sim.time,depth:-shot.y};
       else followFish(false)
     }else if(fishLast){
       if(sim.time-fishLast.t<.72)follow=fishLast.eye;
       else followFish(false)
     }
   }
 }
 const under=!!follow||sub&&(scope?!clearScope:v.y<-9);
 const tracked=!sub&&!behind?refreshContact(v):null;
 const heading=v.yaw+(behind?PI:0),close=cockpit&&!behind&&!sub,dist=close?-NavalFleet.types[v.type].length*.36:sub?70:Math.max(72,NavalFleet.types[v.type].length*.97);
 const side=close?0:sub?23:Math.max(36,NavalFleet.types[v.type].length*.58);let yaw=close?gunPan:scope?heading:heading-Math.atan2(side,dist);
 let pitch=close?gunTilt:scope?0:under?-.17:-.30;const f=Math.max(Math.min(.90*H,1.32*W),W*.56)*(scope?1.8:close?1.75:1);
 cam={x:a.x-Math.sin(heading)*dist+Math.cos(heading)*side,y:under?Math.min(-2,v.y+(close?2:16)):sub?Math.max(2,v.y+32):close?NavalFleet.types[v.type].deck+10:Math.max(33,NavalFleet.types[v.type].deck+NavalFleet.types[v.type].length*.39),z:a.z-Math.cos(heading)*dist-Math.sin(heading)*side,yaw,pitch,roll:0,cx:W/2,cy:H*.49,f};
 if(!sub&&!behind){const sight=NavalFleet.sightCamera(v,sim.time,missileMode,[gunPan,gunTilt],close,tracked?.focus);Object.assign(cam,sight);yaw=sight.yaw;pitch=sight.pitch}
 if(scope)Object.assign(cam,{x:head.x+Math.sin(heading)*.8,y:clearScope?head.y:Math.min(-.6,head.y),z:head.z+Math.cos(heading)*.8});
 if(!scope&&!close&&!follow){
   const anchor={x:a.x,y:sub?(under?v.y:Math.max(3,v.y+12)):NavalFleet.types[v.type].deck+5,z:a.z};
   const safe=SeaRoles.safeCamera(sim.seaChart,anchor,cam,under);
   if(safe.x!==cam.x||safe.y!==cam.y||safe.z!==cam.z){
     Object.assign(cam,safe);
     if(!sub&&!behind){
       const q=tracked?.focus||NavalFleet.sightPoint(v,sim.time,missileMode,[gunPan,gunTilt]);
       yaw=Math.atan2(q.x-cam.x,q.z-cam.z);pitch=Math.atan2(q.y-cam.y,Math.hypot(q.x-cam.x,q.z-cam.z));
     }else{
       yaw=Math.atan2(a.x-cam.x,a.z-cam.z);pitch=Math.atan2(anchor.y-cam.y,Math.hypot(a.x-cam.x,a.z-cam.z));
     }
     Object.assign(cam,{yaw,pitch})
   }
 }
 if(follow){Object.assign(cam,follow);yaw=cam.yaw;pitch=cam.pitch}
 view=basis(yaw,pitch,0);
 const waterDepth=follow?fishLast.depth:-v.y;
 if(under){SeaRoles.underwater(g,W,H,sim.time,waterDepth);drawCoast.underwater(g,cam,W,H,project,sim.time);if(ocean?.enabled)ocean.underwater(g,W,H,sim.time,waterDepth,cam);SeaRoles.render(g,sim.fleet,sim.time,project,cam,W,H,true,sim.seaChart)}
 else {
   scenery(sim.time);shots();
   if(sim.localSeats){ribbons();drawWisps();drawFlares();if(air)FlightAtmosphere.debris(g,cam,project,air,sim.time,W,H)}
   for(const p of sim.planes.filter(p=>!p.dead).sort((a,b)=>projected(b).d-projected(a).d)){
     const q=projected(p);if(q.d>14&&q.x>-100&&q.x<W+100&&q.y>-100&&q.y<H+100)aircraft(p,q,flightSpan(p,q.d))
   }
 }
 if(sim.localSeats&&!under){
   for(const pilot of sim.planes)if(pilot.rescue)drawEscape(pilot);
   burst();
   if(air)FlightAtmosphere.rain(g,cam,W,H,air,sim.time,flyMap,scope||close,lowMotion.matches)
 }
 if(ocean?.enabled)ocean.grade(g,W,H,flyMap);
 if(scope){
   const cx=W/2,cy=H*.49,r=Math.min(W,H)*.39;
   g.save();g.fillStyle='#071013';g.beginPath();g.rect(0,0,W,H);g.moveTo(cx+r,cy);g.arc(cx,cy,r,0,PI*2,true);g.fill('evenodd');
   const edge=g.createRadialGradient(cx,cy,r*.68,cx,cy,r);edge.addColorStop(0,'rgba(3,13,17,0)');edge.addColorStop(1,'rgba(3,13,17,.7)');g.fillStyle=edge;g.beginPath();g.arc(cx,cy,r,0,PI*2);g.fill();
   circle(cx,cy,r,'transparent','#405155',3);circle(cx,cy,r-5,'transparent','#8a9a941f',1);
   const col='#b8d3caac';line(cx-r*.73,cy,cx-13,cy,col,1);line(cx+13,cy,cx+r*.73,cy,col,1);line(cx,cy-16,cx,cy+16,col,1);
   for(let i=-4;i<=4;i++)if(i){const x=cx+i*r*.13;line(x,cy-5,x,cy+5,col,1)}
   label(clearScope?'OPTICAL VIEW':SeaRoles.scopeAllowed(sim,v)?'RAISING · GLASS BELOW WATER':SeaRoles.bridgeState(sim,v).deck?'MAST STOWED · BRIDGE':'ASCEND TO DEPTH 14',cx,cy+r*.53,'#def3e7',Math.min(13,r*.11));
   g.restore()
 }
 labels=[];nameAreas.length=0;
 const compact=W<650,ww=Math.min(W-28,330),remaining=NavalFleet.warmup(sim);
 if(follow){
   label('TORPEDO CAM   ·   '+Math.round(waterDepth)+' m',W*.5,H*.18,'#e4fcff',14);
   label(sim.localSeats?'Special · Return to submarine':'V  ·  Return to submarine',W*.5,H*.77,'#cff6f3',12);
   return
 }
 if(radarVisible)SeaRoles.sonar(g,sim,v,W,H,true,flyMap,cam.yaw);
 const aa=missileMode&&!sub,contacts=!sub?shipContacts(v):[],q=sub?SeaRoles.enemy(sim,v,'surface'):tracked?.q||contacts[0],ready=Math.max(0,(aa?v.aa||0:v.next||0)-sim.time);
 const aim=q&&q.v,range=sub?900:NavalFleet.sightRange(aa),clear=q&&(!sub||SeaRoles.waterLine(sim,a.x,a.z,SeaRoles.ppos(aim,sim.time).x,SeaRoles.ppos(aim,sim.time).z));
 const bridge=sub?SeaRoles.bridgeState(sim,v):null;
 const status=bridge?.deck?'Bridge · depth hold':seaTurnTarget!==null&&sub?'Turning…':remaining>0?'Weapons safe':ready?'Reload '+Math.ceil(ready)+'s':!sub?(tracked?(!tracked.clear?'Target blocked':!tracked.inRange?'Out of range':tracked.protected?'Target protected':'Tracking · Fire'):'Manual aim'):!q?'No contacts':q.d>range?'Out of range':!clear?'Island blocks target':sub?'Torpedo ready — aim bow':'Ready to fire';
 shadowBox(W/2-ww/2,(sim.localSeats?Math.max(55,H*.12):H*.14),ww,77,9,'#081c2dee','#abcdef60');
 label(v.hp<=0?'Vessel lost · Return in '+Math.max(0,Math.ceil(8-(sim.time-v.deadAt)))+'s':sub?'SUBMARINE COMMAND':'WARSHIP COMMAND',W/2,(sim.localSeats?Math.max(55,H*.12):H*.14)+14,'#def5ed',compact?13:16,'center','block');
 label(v.hp<=0?'Your fleet is still fighting':(sub?'D '+Math.round(-v.y)+' · HDG '+Math.round((v.yaw*180/PI+360)%360)+'°':'Heading '+Math.round((v.yaw*180/PI+360)%360)+'°')+' · Speed '+Math.round(v.speed||0)+' · '+status,W/2,(sim.localSeats?Math.max(55,H*.12):H*.14)+36,'#bbdce4',compact?10:12);
 if(q&&v.hp>0&&!scope){
   const pos=q.pos||(aim.sub?aim:aim.type!==undefined?NavalFleet.target(aim,sim.time):aim);
   const headingTo=sub?SeaRoles.heading(sim,v,aim):Math.atan2(pos.x-a.x,pos.z-a.z);
   const error=ang(headingTo-v.yaw),bearing=Math.round((Math.atan2(pos.x-a.x,pos.z-a.z)*180/PI+360)%360),hint=sub?(Math.abs(error)<.12?'Ahead':(error>0?'Turn right ':'Turn left ')+Math.round(Math.abs(error)*180/PI)+'°'):'BRG '+bearing+'°'+(aa?' · Alt '+Math.round(pos.y):'');
   label((aim.sub?'Submarine':aim.type!==undefined?NavalFleet.types[aim.type].name:'Aircraft')+' · '+Math.round(q.d)+' · '+hint,W/2,(sim.localSeats?Math.max(55,H*.12):H*.14)+59,'#ffdcaa',compact?10:12);
   const p=project(pos.x,pos.y??0,pos.z);
   if(sub){if(clear&&p.d>2&&p.x>10&&p.x<W-10&&p.y>10&&p.y<H-10){circle(p.x,p.y,13,'#0e243b44','#ffcd85',1.4);label(Math.round(q.d)+' · Torpedo',p.x,p.y-21,'#ffe2b1',11)}}
   else if(!behind){
     const cue=NavalFleet.contactCue(cam,view,pos,W,H);
     if(cue.visible){const col=tracked?(tracked.clear&&tracked.inRange&&!tracked.protected&&remaining<=0&&!ready?'#87f2be':'#ffcd85'):'#ffcd85';
       circle(cue.x,cue.y,tracked?23:14,'transparent',col,tracked?2:1.4);
       if(tracked){for(const side of [-1,1]){line(cue.x+side*23,cue.y-8,cue.x+side*23,cue.y+8,col,2)}}
       label((tracked?'TRACKED · ':'')+Math.round(q.d)+' · '+(aa?'Aircraft':'Ship'),cue.x,cue.y-29,col,11)}
     else {g.save();g.translate(cue.x,cue.y);g.rotate(cue.angle);g.fillStyle='#ffce83';g.strokeStyle='#472e1b';g.lineWidth=1.5;g.beginPath();g.moveTo(12,0);g.lineTo(-8,-7);g.lineTo(-4,0);g.lineTo(-8,7);g.closePath();g.fill();g.stroke();g.restore();label((aa?'AIR':'SHIP')+' · '+Math.round(q.d),cue.x,cue.y+19,'#ffdcaa',11)}
   }
 }
 if(v.hp>0&&sub&&!scope){const p=project(a.x+Math.sin(v.yaw)*160,v.y,a.z+Math.cos(v.yaw)*160);
   if(p.d>2){line(p.x-14,p.y,p.x+14,p.y,'#c9f4df99');line(p.x,p.y-14,p.x,p.y+14,'#c9f4df99')}}

 if(sim.localSeats){
   const seat=sim.localSeats[v.owner];
   const help=sub?(seat.throttle<0?'Reverse':'Ahead')+' · Special: chase cam':(aa?'Air':'Surface')+' · Special: switch · Track: cycle';
   label(remaining>0?'Combat in '+Math.ceil(remaining)+' s':help,W/2,H*.76,'#def4ff',compact?11:13)
 }
 if(sub&&!sim.localSeats)label(compact?'X · Reverse/Ahead    C · Scope    U · Turn    V · Torp Cam':'A / D: steer · W / S: depth · X: reverse/ahead · C: periscope · U: turn · V: torpedo cam',W*.50,H*.77,'#cce5df',compact?10:13);
 else if(!sub&&!behind&&v.hp>0){
   const pt=tracked?.point||NavalFleet.sightPoint(v,sim.time,aa,[gunPan,gunTilt]),p=project(pt.x,pt.y,pt.z);
   const visible=p.d>0&&p.x>45&&p.x<W-45&&p.y>45&&p.y<H-65;
   const cx=p.x,cy=p.y,col=tracked&&tracked.clear&&tracked.inRange&&!tracked.protected&&remaining<=0&&!ready?'#99f2bf':'#d7eaddd9';
   if(!visible)label('Aim outside view · C: gun sight',W/2,H*.68,col,12);
   else {
   if(aa){circle(cx,cy,28,'transparent',col,1.4);circle(cx,cy,13,'transparent',col,1);line(cx-36,cy,cx-18,cy,col);line(cx+18,cy,cx+36,cy,col);line(cx,cy-36,cx,cy-18,col)}
   else {line(cx-42,cy,cx-9,cy,col);line(cx+9,cy,cx+42,cy,col);line(cx,cy-19,cx,cy-5,col);line(cx,cy+5,cx,cy+19,col);for(const i of [-2,-1,1,2])line(cx+i*15,cy-4,cx+i*15,cy+4,col,1)}
   circle(cx,cy,1.7,col,'transparent');label((aa?'AA':'MAIN GUN')+' · '+(remaining>0?'SAFE':ready?'RELOADING':tracked&&!tracked.clear?'BLOCKED':tracked&&!tracked.inRange?'OUT OF RANGE':tracked?.protected?'PROTECTED':'READY'),cx,cy+50,col,11)
   }
 }
 if(!sub){
   label('SIGHT '+Math.round((gunPan*180/PI+360)%360)+'° · '+(gunTilt>=0?'+':'')+Math.round(gunTilt*180/PI)+'°',W*.50,H*.72,'#d7eadd',compact?11:13);
   if(!sim.localSeats)label(compact?'Tap to track · Drag to release · Fire to shoot':'Tap enemy / T: track · Drag / X: release · Space: fire · C: zoom',W*.50,H*.77,'#cce5df',compact?10:14)
 }
}
function draw(exportFrame){
 const sea=SeaRoles.vessel(sim,sim.player.id);if(sea&&!exportFrame){drawSea(sea);return}
 if(exportFrame||KillCam.active){
   const clip=exportFrame||KillCam.sample(sim.player.respawn);
   if(!exportFrame)SFX.replay(clip);
   cam=KillCam.camera(clip,W,H);
   view=basis(cam.yaw,cam.pitch,cam.roll);
   scenery(clip.time);shots(clip.bullets);
   const actors=clip.planes.filter(p=>!p.dead).map(p=>({p,q:projected(p)})).sort((a,b)=>b.q.d-a.q.d);
   for(const {p,q} of actors){
     if(q.d<4||q.x<-150||q.y<-150||q.x>W+150||q.y>H+150)continue;
     const span=flightSpan(p,q.d);
     if(p.id===clip.target)KillCam.outline(g,q,span,label,
       (ctx,c)=>aircraft(p,{x:c,y:c,d:q.d},span,clip.time,ctx),sim.localSeats?sim.planes[p.id].name:exportFrame?'':clip.winning?sim.planes[p.id].name:'YOU');
     else aircraft(p,q,span,clip.time)
   }
   if(sim.climate)FlightAtmosphere.rain(g,cam,W,H,Dynamics.weather(sim.climate,clip.time,cam.x,cam.y,cam.z),clip.time,flyMap,false,lowMotion.matches);
   if(clip.impact>=0)burst([{...clip.planes[clip.target],target:clip.target,t:1.72-clip.impact,duration:1.72,size:27}]);
   return
 }
 frameCamera();scenery(sim.time);
 if(flyMap===3)Kanata.landmarks(g,project,0,false,cam,W,H);
 labels=[];ribbons();drawWisps();drawFlares();shots();
 if(air)FlightAtmosphere.debris(g,cam,project,air,sim.time,W,H);
 if(course){
   course.draw(g,project,cam,W,H);
   const old=ghostOn&&course.ghost();
   if(old){
     const q=projected(old);
     if(q.d>32&&q.d<1100&&q.x>0&&q.x<W&&q.y>0&&q.y<H&&Math.hypot(old.x-sim.player.x,old.y-sim.player.y,old.z-sim.player.z)>38){
       const span=flightSpan(sim.player,q.d);
       g.save();g.globalAlpha=.38;
       ghostRenderer.render(g,model,q.x,q.y,span,viewMatrix(view,basis(old.yaw,old.pitch,old.roll)),sim.time,false,false,{view,map:Math.min(flyMap,1)});
       g.restore();label('Best',q.x,q.y+span*.28+11,'#a1f6ff',12)
     }
   }
 }
 const order=sim.planes.filter(p=>!p.dead).map(p=>({p,q:projected(p)})).sort((a,b)=>b.q.d-a.q.d);
 let visible=[];
 for(let {p,q} of order){
  if(q.d<14||q.x<-110||q.y<-100||q.x>W+110||q.y>H+120)continue;
  const sz=flightSpan(p,q.d);
  aircraft(p,q,sz);
  if((escapeBar.hidden||sim.localSeats)&&p.id!==sim.player.id&&q.x>10&&q.x<W-10&&q.y>18&&q.y<H-14)visible.push({p,q,sz})
 }
 for(const pilot of sim.planes)if(pilot.rescue)drawEscape(pilot);
 burst();
 if(ocean?.enabled&&(aaa||flyMap<2))ocean.grade(g,W,H,flyMap);
 if(!air||air.wet<.4)lensLight(cam,flyMap);
 if(cockpit&&!behind&&!sim.player.dead){
   drawCockpit(g,W,H,sim.player,sim.time,Math.min(flyMap,1),cam);
   visible=visible.filter(a=>a.q.y<H*.76);
 }
 if(air)FlightAtmosphere.rain(g,cam,W,H,air,sim.time,flyMap,cockpit&&!behind,lowMotion.matches);
 nameAreas.length=0;
 const marked=visible.find(a=>a.p===focus);
 if(marked)markTarget(marked.p,marked.q,marked.sz);
 for(const {p,q,sz} of visible)if(p!==focus)markTarget(p,q,sz);
 if(!behind&&focus&&!marked)offscreen(focus,projected(focus));
 instruments();
 if(course&&!behind)course.pointer(g,project,cam,W,H,sim.player,label)
}
function loop(now){
 // Queue the next frame before drawing. suspend() and change() cancel it.
 if(state!=='fly'&&state!=='victory'&&state!=='view')return;
 frame=requestAnimationFrame(loop);
 const span=(now-last)/1000;
 let dt=clamp(span,0,.135);last=now;
 if(state==='fly'&&sim.time>.4&&pixels>750000){
   late=span>.052?late+1:Math.max(0,late-2);
   if(late>=12){pixels=Math.floor(pixels*.63);late=0}
 }
 if(state==='victory'){
   // The result is final. Only the local replay clock runs from here.
   if(!KillCam.advanceVictory(dt)){KillCam.reset();finish();return}
   draw()
 }else if(state==='view'){if(!modal.open)display(Math.min(.18,Math.max(0,span)))}
 else if(state==='fly'){
  controller=WingPads.solo();
  if(controller.pause){pause();return}
  if(KillCam.active&&controller.fire)KillCam.skip();
  // One clock for both teams and their effects. Input still runs every frame.
  const elapsed=online()?dt:dt*pace/100;
  if(online())Online.update(input(dt),elapsed);
  else {sim.rescuePace=pace/100;sim.step(elapsed,input(dt))}
  if(!course&&!SeaRoles.vessel(sim,0))KillCam.update(sim,()=>{clearControls();manualDown=false});
  processEvents(elapsed);
  if(sim.climate){
    const p=sim.player;
    air=Dynamics.weather(sim.climate,sim.time,p.x,p.y,p.z);
    FlightAtmosphere.sample(sim,air)
  }
  if(course&&course.tick(sim.player,sim.time)){
    const split=course.best?.split[course.count-1],delta=course.last-split;
    SFX.play('ring');
    message(course.count+' / '+course.rings.length+' rings'+(Number.isFinite(delta)&&!course.guided?(delta<=0?' · Ahead by ':' · Behind by ')+Math.abs(delta).toFixed(2)+'s':''),.78);
  }
  updateHud();
  const v=SeaRoles.vessel(sim,0);if(!KillCam.active)SFX.frame(sim,v,v?(v.hp>0?clamp(.12+(v.speed||0)/120,.12,.40):0):sim.player.dead?0:clamp(.11+sim.player.speed/260,.15,.98),cockpit&&!behind,air,aimed&&missileMode,!$('#incoming').hidden,flyMap,propSound);
  draw();
  if(course?.complete){finishTraining();return}
  if(sim.winner!==null){
    if(!KillCam.active){finish();return}
    state='victory';SFX.engine(0)
  }
 }else return;
}
function back(){
 KillCam.reset();
 globalThis.PilotAccount?.presence?.('hangar');
 globalThis.PilotAccount?.cancel();
 if(online())Online.stop();
 const flight=state==='end'||state==='pause';
 manualDown=false;change('edit');
 if(flight){globalThis.Studio?.close();if(!course)reroll()}
}
function suspend(){
 cancelAnimationFrame(frame);SFX.reset();clearControls();manualDown=false;fireBtn.classList.remove("active")
}
function resume(){
 if(state!=='pause')return;
 modal.close();state='fly';SFX.play('tap');last=performance.now();frame=requestAnimationFrame(loop)
}
function standings(shared=online()){
 const stats=p=>globalThis.SeaRoles?.vessel(sim,p.id)||p;
 const label=p=>(shared&&p.human?PilotLog.badgeLabel(p.badgeCode):'')+String(p.name).replace(/[&<>"']/g,'')+(shared?(p.human?'<small class="pilotTitle">'+(PilotLog.rankName(p.pilotRank)||'Pilot')+'</small>':' · AI'):'');
 return '<div id="boardTable">'+[0,1].map(t=>'<div><b><span>'+(t?'Red':'Blue')+' · '+sim.score[t]+'</span><span>K / D</span></b>'+sim.planes.filter(p=>p.active&&p.team===t).sort((a,b)=>stats(b).kills-stats(a).kills).map(p=>'<div class="pilotLine '+(p.id?'':'myLine')+'"><span>'+label(p)+(stats(p)===p?'':stats(p).sub?' · Submarine':' · Warship')+'</span><span>'+stats(p).kills+' / '+stats(p).deaths+'</span></div>').join('')+'</div>').join('')+'</div>'
}
function beginDraft(){
 if(state!=='pause'||course||cur||online())return;
 // Keep an undoable draft separate from the live aircraft until relaunch.
 draft={actions:structuredClone(actions),future:structuredClone(future),mirror,color,erase};
 change('edit');hangar.classList.add('refitting');globalThis.Studio?.open();
 $('#refitNote').textContent='Battle paused · Blue '+sim.score[0]+' – '+sim.score[1]+' Red';
 tip('Draw your changes. <b>Your health percentage stays the same.</b>');
 SFX.play('draw')
}
function endDraft(apply){
 if(!draft||cur||modal.open)return;
 if(apply){
    if(!createModel())return;
    sim.player.missile=Missiles.current;
    sim.refit({...blueprint,ports:model.ports,armament:model.armament});
    initialCustom=initialCustom||visibleActions().some(a=>a.t==='hull'||a.pts&&a.t!=='erase');
    arrivals[0]=sim.time;
 }else{
    ({actions,future,mirror,color,erase}=draft);
    reflect();rebuild()
 }
 draft=null;hangar.classList.remove('refitting');
 propSound=isPropeller();change('fly');updateHud();SFX.play(apply?'launch':'tap');
 message(apply?'New design in flight':'Original design kept',1.2)
}
$('#cancelDraft').onclick=()=>endDraft(false);
$('#applyDraft').onclick=()=>endDraft(true);
function pause(){
 if(state!=='fly')return;
 state='pause';suspend();SFX.play('pause');
 const tally=course?'<div class="miniStats">'+course.route.name+' · '+course.count+' / '+course.rings.length+'</div>':standings();
 const role=SeaRoles.role(sim,0),naval=role!=='pilot';
 const tips=naval?assistTip(false,role):(course?'Choose Guide or press T to follow the gold rings. Steer to take over.':assistTip(auto))+(pc?.enabled?' Press N for the full map.':' Tap the map to expand it.');
 const options=toggle('ambient','Sound',sound)+(naval?'':toggle('easy','Gentle steering',gentle)+toggle('steady','Level horizon',steady)+(course?toggle('ghost','Race my best',ghostOn):toggle('assist','Auto fire',auto)+toggle('kcEnabled','Kill Cam',KillCam.enabled)));
 const alternate=online()||naval?'':course?'<button class="secondary retry">Restart</button>':'<button class="secondary refit"><i>'+icon('edit')+'</i>Redraw</button>';
 const head=online()?'<h2><span>Multiplayer</span></h2><p>The match continues while this menu is open.</p>':'<h2><span>Paused</span></h2>';
 showModal(head+tally+(online()?'':pacePicker())+'<p class="shorthelp">'+tips+'</p><div class="switches">'+options+'</div><button class="action resume">Resume</button><div class="pairBtn">'+alternate+'<button class="secondary quit">Quit flight</button></div>',resume);
 if(!online())$('.pace').onchange=e=>{
   const selected=Number(e.target.value);
   if(paceOptions.includes(selected)){
     pace=selected;save('battlePace',pace);SFX.play('tap');
     message('Speed set to '+pace+'%',.9);displayLocation()
   }
 };
 SFX.panel($('.resume'));
 $('#ambient').onchange=e=>{sound=e.target.checked;updateSound();save('sound',sound);if(sound){SFX.unlock();SFX.play('tap')}};
 if(!naval){$('#steady').onchange=e=>{steady=e.target.checked;save('steady',steady)};
 $('#easy').onchange=e=>{gentle=e.target.checked;save('gentle',gentle)};
 if(course){
    $('#ghost').onchange=e=>{ghostOn=e.target.checked;save('ghost',ghostOn)};
    $('.retry').onclick=()=>start(trainingId)
 }else{
    $('#kcEnabled').onchange=e=>KillCam.setEnabled(e.target.checked);
    $('#assist').onchange=e=>{
      setAuto(e.target.checked);save('autoMode',auto);$('.shorthelp').textContent=assistTip(auto);
      message(auto?(tracking?'Marked '+focus.name+' · Steer to aim':'Auto fire · Steer to aim'):'Manual fire',1.5)
    };
    if(!online())$('.refit').onclick=beginDraft;
 }}
 $('.resume').onclick=resume;
 $('.quit').onclick=()=>{
   const cancel=()=>{state='fly';pause()};
   showModal('<h2><span>End this flight?</span></h2><p>'+(online()?'AI will fill your spot. Your drawing stays in the hangar.':'You’ll keep your plane. This flight won’t count toward your pilot log.')+'</p><button class="action stay">Keep flying</button><button class="secondary leave">Quit to hangar</button>',cancel);
   $('.leave').onclick=back;$('.stay').onclick=resume
 }
}
function finishTraining(){
 globalThis.PilotAccount?.presence?.('hangar');
 state='end';suspend();SFX.play('win');
 const stars=course.star,elapsed=course.last;
 const reward=PilotLog.finish({sim,score:0,custom:initialCustom,planeName:currentPlaneName(),training:true,stars,elapsed,assists:0});
 const msg=course.guided?'Guided flight complete. Try flying solo to set a record.':course.personal?(course.unsaved?'Personal best · Storage unavailable':'New personal best!'):('Best solo time · '+course.best.t.toFixed(2)+'s');
 const more=course.index<Course.routes.length-1;
 showModal('<h2><span>'+course.route.name+'</span></h2><div class="rStars" aria-label="'+stars+(stars===1?' star':' stars')+'">'+[0,1,2].map(i=>icon('star').replace('<svg ','<svg class="'+(i<stars?'lit':'dim')+'" ')).join('')+'</div>'+
 '<div class="courseStats"><span>Rings<b>'+course.count+' / '+course.rings.length+'</b></span><span>Time<b>'+elapsed.toFixed(2)+'s</b></span><span>Gold<b>'+course.route.par+'s</b></span></div><p>'+msg+'</p>'+reward+
 '<button class="action again">Fly again</button><div class="pairBtn"><button class="secondary advance">'+(more?'Next course':'All courses')+'</button><button class="secondary edit">Hangar</button></div>',back);
 $('.again').onclick=()=>start(trainingId);$('.edit').onclick=back;
 $('.advance').onclick=()=>{if(more)start(trainingId+1);else{back();flightSchool()}}
}
// Re-render only the 3D scene. The HUD, room code, names and chat stay off video.
function renderHighlight(ctx,clip){
 const restore=[g,W,H,dpr,cam,view];
 try{
   g=ctx;W=720;H=1280;dpr=1;
   draw(clip);
   g.save();
   g.textAlign='center';g.shadowColor='#071f35';g.shadowBlur=10;g.fillStyle='#fff';
   g.font='italic 900 47px system-ui';g.fillText('SKETCH WINGS',360,151);
   g.font='bold 24px system-ui';g.fillText('S L O W   M O T I O N',360,194);
   g.fillText('kevin-apps.com/sketchwings',360,1100);
   g.restore()
 }finally{[g,W,H,dpr,cam,view]=restore}
}
function finish(){
 const shared=online();
 if(shared)Online.stop(true);
 else globalThis.PilotAccount?.presence?.('hangar');
 const sea=SeaRoles.vessel(sim,0);if(sea){sim.player.kills=sea.kills||0;sim.player.deaths=sea.deaths||0;assists=0}
 state='end';suspend();let won=sim.winner===0,tie=sim.winner===2,score=sim.player.kills*100+assists*50+(won?250:0);
 const record=score>best;
 updateBest(score);SFX.play(won?'win':tie?'wave':'lose');
 const reward=PilotLog.finish({sim,score,custom:initialCustom,planeName:currentPlaneName(),training:false,stars:0,elapsed:sim.time,assists});
 showModal('<h2><span>'+(won?'Blue victory!':tie?'Match drawn':'Red victory')+'</span></h2><div class="miniStats">'+score+' points'+(record?' · New best!':'')+'</div>'+
 '<div class="recordStrip">'+sim.player.kills+' down · '+assists+' assist'+(assists===1?'':'s')+' · '+sim.teamSize+'v'+sim.teamSize+' · '+maps[flyMap]+'</div><div id="rankSave" role="status"></div>'+reward+standings(shared)+'<button class="action again">'+(shared?'Multiplayer':'Fly again')+'</button><button class="secondary edit">Hangar</button>',back);
 globalThis.SWChallenge?.result(score,$('.again'));
 if(!sea)globalThis.HighlightShare?.prepare(KillCam.exportClip(),renderHighlight,$('.again'));
 globalThis.PilotAccount?.finish(sim,$('#rankSave'),assists,initialCustom,currentPlaneName());
 $('.again').onclick=()=>{if(shared){back();OnlineUI.open()}else start()};$('.edit').onclick=back
}
$('#pause').onclick=pause;
function openControls(){
 if(state==='fly'){
   state='pause';suspend();
   const role=SeaRoles.role(sim,0);
   if(role==='pilot')pc.open(course?'practice':'fly',resume);
   else showModal('<h2><span>'+ (role==='ship'?'Warship controls':'Submarine controls')+'</span></h2><p>'+assistTip(false,role)+'</p><button class="action" id="pcDone">Resume</button>',resume),$('#pcDone').onclick=resume
 }else if(state==='edit'||state==='view')pc.open(state)
}
if(pc)$('#flightKeys').onclick=openControls;
document.addEventListener('keydown',e=>{
 if(hangar.classList.contains('pairEdit')||globalThis.BodyEditor?.active||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
 if((state==='fly'||state==='victory')&&KillCam.active&&!modal.open&&e.code==='Space'){
   e.preventDefault();if(!e.repeat)KillCam.skip();return
 }
 if(pc&&!e.repeat){
   if(e.code==='KeyK'&&modal.open&&$('#pcDone')){e.preventDefault();$('#pcDone').click();return}
   if(!modal.open&&!cur){
     if(e.code==='KeyK'){e.preventDefault();openControls();return}
     if(e.code==='KeyG'){e.preventDefault();pc.fullscreen();return}
     // After Tab, Enter activates the focused button normally.
     const enter=e.code==='Enter'||e.code==='NumpadEnter';
     if(enter&&document.activeElement?.matches('button:focus-visible'))return;
     if(state==='edit'&&pc.editorKey(e.code)){e.preventDefault();return}
     if(state==='view'&&enter){e.preventDefault();start();return}
     if(state==='fly'&&e.code==='KeyM'){
       e.preventDefault();mousePoint=null;pc.setMouse(!pc.mouse);
       message(pc.mouse?'Mouse + keys':'Keyboard steering',1.3);return
     }
   }
 }
 if(state==='edit'&&draft&&e.code==='Escape'&&!modal.open){endDraft(false);return}
 if(state==='view'){
   if(modal.open)return;
   if(e.code==='KeyH'&&!e.repeat||e.code==='Escape'&&clearView){hideControls(!clearView);return}
   if(e.code==='Escape')back();
   if(e.key.startsWith('Arrow')){e.preventDefault();setView('');spin+=e.code==='ArrowLeft'?.14:e.code==='ArrowRight'?-.14:0;tilt=clamp(tilt+(e.code==='ArrowUp'?-.09:e.code==='ArrowDown'?.09:0),-PI*.5,PI*.49)}
   return
 }
 if(state==='pause'&&e.code==='KeyP'&&!e.repeat){resume();return}
 if(state!=='fly')return;
 if(['Escape','KeyP'].includes(e.code)&&!e.repeat){e.preventDefault();pause();return}
 if(e.code==='KeyE'&&!e.repeat){e.preventDefault();eject();return}
 if(e.code==='KeyN'&&!e.repeat){if(SeaRoles.vessel(sim,0)){e.preventDefault();toggleRadar();return}message(FlightChart.toggle()?'Full map':'Local map',.95);mousePoint=null}
 if(e.code==='KeyR'&&!e.repeat&&(SeaRoles.vessel(sim,0)?.hp>0||!sim.player.dead))rear(true);
 if(e.code==='KeyU'&&!e.repeat&&SeaRoles.vessel(sim,0)?.sub){e.preventDefault();turnAround();return}
 if(e.code==='KeyX'&&!e.repeat&&SeaRoles.role(sim,0)==='ship'){e.preventDefault();releaseContact();return}
 if(e.code==='KeyT'&&!e.repeat){if(SeaRoles.vessel(sim,0)){e.preventDefault();findContact();return}toggleTracking()}
 if(!course&&e.code==='KeyQ'&&!e.repeat){e.preventDefault();switchMode();return}
 if(!course&&e.code==='KeyF'&&!e.repeat){e.preventDefault();useFlares();return}
 if(e.code==='KeyV'&&!e.repeat&&SeaRoles.vessel(sim,0)?.sub){e.preventDefault();toggleFish();return}
 if(!course&&!SeaRoles.vessel(sim,0)&&e.code==='KeyV'&&!e.repeat){setAuto(!auto);save('autoMode',auto);message(auto?'Auto fire · Steer to aim':'Manual fire',1.5)}
 if(e.code==='KeyC'&&!e.repeat)swapCamera();
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')boostBtn.classList.add('active');
 if(e.code==='KeyB'){brakeBtn.classList.add('active');keys.add(e.code)}
 if(['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(e.code))power.value=clamp(+power.value+(['Equal','NumpadAdd'].includes(e.code)?5:-5),+power.min,100);
 const ship=SeaRoles.vessel(sim,0);
 if(ship?.sub&&e.code==='KeyX'){e.preventDefault();if(!e.repeat)power.value=+power.value<0?'100':'-100';return}
 if(ship&&!ship.sub&&['KeyW','KeyS'].includes(e.code)){e.preventDefault();power.value=e.code==='KeyW'?'100':'-100';return}
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Space','ShiftLeft','ShiftRight'].includes(e.code)){
   e.preventDefault();
   if(e.code==='Space'&&!e.repeat&&(SeaRoles.vessel(sim,0)?.hp>0||!sim.player.dead)&&!course){tapFire=true;fireBtn.classList.add('active')}
   if(guiding()&&!['Space','ShiftLeft','ShiftRight'].includes(e.code))setTracking(false);
   keys.add(e.code)
 }
});
document.addEventListener('keyup',e=>{
 keys.delete(e.code);
 if(e.code==='KeyR')rear(false);
 if(e.code==='KeyB'&&!braking)brakeBtn.classList.remove('active');
 if(!keys.has('ShiftLeft')&&!keys.has('ShiftRight')&&!boost)boostBtn.classList.remove('active');
 if(e.code==='Space'&&!mouseFire&&!manualDown)fireBtn.classList.remove('active')
});
function syncFlightSize(){
 if(!resize(true))return;
 if(state==='view')display(0);else draw()
}
window.addEventListener('resize',syncFlightSize);
// Mobile browser chrome can finish changing the canvas size after rotation.
if(window.ResizeObserver){
 const observer=new ResizeObserver(syncFlightSize);
 observer.observe(battle);
 observer.observe(orbit);
}else{
 window.visualViewport?.addEventListener('resize',syncFlightSize);
}
function lostFocus(){
 if(online()){clearControls();manualDown=false;Online.update({},0)}
 else pause()
}
window.addEventListener('blur',lostFocus);document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus()});
// Local slots borrow the regular studio while keeping its undo stack and disk draft isolated.
const cards=[...document.querySelectorAll('.pairCards>div')],pairMap=$('#pairMap'),pairFleet=$('#pairFleet');
const pairSlots=[0,1].map(i=>read('pairPlane'+i,null));
let editing=null,local=null;
maps.forEach(name=>pairMap.add(new Option(name)));
function pairWarning(text=''){
 const b=$('#padWarning');b.textContent=text;b.hidden=!text
}
function selectMap(){
 $('#pairSea').hidden=pairMap.selectedIndex>=2;
 $('#duelStart').disabled=false;pairWarning();
 if(pairMap.selectedIndex===3&&!Kanata.ready){
   $('#duelStart').disabled=true;pairWarning('Loading Kanata Lakes…');
   Kanata.load().then(()=>{if(pairMap.selectedIndex===3){pairWarning();$('#duelStart').disabled=false}})
   .catch(()=>{if(pairMap.selectedIndex===3)pairWarning('Kanata Lakes unavailable. Choose another map.')})
 }
}
pairMap.onchange=selectMap;
const matchMode=$('#pairMode'),sizePick=$('#pairSize'),skillPick=$('#pairSkill');
const rolePicks=cards.map(card=>card.querySelector('select'));
const coop=()=>matchMode.value==='coop';
let fleetChoice=false;
function configurePair(){
 const together=coop(),sea=rolePicks.some(el=>el.value!=='pilot');
 sizePick.options[0].disabled=together;
 if(together&&+sizePick.value<2)sizePick.value='2';
 const n=+sizePick.value;
 $('#padSetup').classList.toggle('cooperate',together);
 $('#pairTeams').textContent=together?'Blue · P1 + P2'+(n>2?' + '+(n-2)+' AI':'')+'   vs   Red · '+n+' AI':
   'Blue · P1'+(n>1?' + '+(n-1)+' AI':'')+'   vs   Red · P2'+(n>1?' + '+(n-1)+' AI':'');
 $('#duelStart').textContent='Start '+n+' vs '+n;
 cards.forEach((card,i)=>{
   const role=card.dataset.role=rolePicks[i].value;
   card.querySelector('strong').textContent='0'+(i+1)+' · '+(!i||together?'BLUE':'RED');
   card.querySelector('button').textContent='Draw '+(!i?'Blue':together?'P2':'Red');
   card.querySelector('.seaCard span').textContent=role==='ship'?'Steer left / right. Up or down changes speed. Track cycles contacts. Special switches mode.':'Steer left / right. Up or down changes depth. Cam toggles the periscope. Track reverses.'
 });
 for(const map of pairMap.options)map.disabled=sea&&map.index>=2;
 if(sea&&pairMap.selectedIndex>=2)pairMap.selectedIndex=0;
 pairFleet.disabled=sea;pairFleet.checked=sea||fleetChoice;
 $('#pairRules').textContent='First to '+Math.max(3,n*2)+' · 3 min'+(sea?' · Sea maps only':'')+(n>1?' · Open seats use AI aircraft':'');
 selectMap()
}
for(const field of [matchMode,sizePick,...rolePicks])field.onchange=configurePair;
pairFleet.onchange=()=>{fleetChoice=pairFleet.checked};

function slotArt(i){
 const slot=pairSlots[i];
 if(Array.isArray(slot)&&slot.length)return slot;
 return i?[{t:'starter',c:0,jet:true}]:blueprint?visibleActions():[starter]
}
function previewSlot(i){
 const card=cards[i],list=slotArt(i),src=document.createElement('canvas');
 src.width=1440;src.height=1000;
 const pen=src.getContext('2d',{willReadFrequently:true});pen.scale(2,2);paintDesign(pen,list);
 const bp=analyze(list,list[0]?.t==='starter',src);
 const ctx=card.querySelector('canvas').getContext('2d');
 ctx.clearRect(0,0,288,160);ctx.drawImage(src,29,0,230,160);
 card.querySelector('output').textContent=bp?bp.hp+' HP · Speed '+bp.speed:'Draw a plane';
 return bp
}
function preparePair(){
 pairMap.selectedIndex=place;$('#pairSky').selectedIndex=weatherMode;fleetChoice=fleetEnabled;skillPick.value=difficulty;
 configurePair();cards.forEach((_,i)=>previewSlot(i))
}
function storeSlot(i){
 if(!blueprint){pairWarning('Finish a plane first.');return false}
 pairSlots[i]=structuredClone(visibleActions());
 pairWarning(save('pairPlane'+i,pairSlots[i])?'':'Storage full. This plane is available for this session only.');
 return true
}
function editSlot(i){
 const next=structuredClone(slotArt(i));
 editing={i,actions,future,mirror,erase,color};
 $('#padPanel').close();hangar.classList.add('pairEdit');
 actions=next;future=[];mirror=true;syncColor();rebuild();
 $('#pairDone').textContent=i?(coop()?'Save P2':'Save Red'):'Save Blue';
 $('#toHangar span').textContent='Cancel';$('#toHangar').setAttribute('aria-label','Cancel drawing');
 Studio.open()
}
function finishSlot(accept){
 if(!editing||cur||Studio.shaping||modal.open)return;
 if(accept&&!blueprint){tip('Draw a plane to save, or choose Cancel.');return}
 const i=editing.i;
 if(accept)storeSlot(i);
 Studio.close();
 ({actions,future,mirror,erase,color}=editing);editing=null;
 reflect();rebuild();hangar.classList.remove('pairEdit');
 $('#toHangar span').textContent='Hangar';$('#toHangar').setAttribute('aria-label','Back to hangar');
 previewSlot(i);$('#padPanel').showModal()
}
cards.forEach((card,i)=>{
 const [edit,use]=card.querySelectorAll('button');
 edit.onclick=()=>editSlot(i);
 use.onclick=()=>{if(storeSlot(i))previewSlot(i)}
});
$('#pairDone').onclick=()=>finishSlot(true);
$('#toHangar').addEventListener('click',e=>{if(editing){e.stopImmediatePropagation();finishSlot(false)}},true);
window.addEventListener('keydown',e=>{
 if(editing&&e.code==='Escape'&&!modal.open&&!Studio.shaping){e.stopImmediatePropagation();e.preventDefault();finishSlot(false)}
},true);

function startDuel(){
 if(pairMap.selectedIndex===3&&!Kanata.ready)return false;
 const together=coop(),n=+sizePick.value;
 if(together&&n<2||rolePicks.some(el=>el.value!=='pilot')&&pairMap.selectedIndex>=2)return false;
 const seats=cards.map((_,i)=>{
   const id=i?(together?1:5):0,role=rolePicks[i].value;
   const seat={id,role,rig:null,cabin:false,track:false,throttle:1,launch:-10,gun:-10,wait:0,flash:0,hit:0,clip:null,was:{},warning:false};
   if(role!=='pilot')return {...seat,build:{},pan:0,tilt:0,aa:false,contact:null,life:null,fish:false,last:null,start:null};
   const bp=previewSlot(i),list=slotArt(i);
   if(!bp)return null;
   const mesh=makePlane(detailFor(polished,false),true,list,bp,polished);
   return {...seat,model:mesh,renderer:new PlaneRenderer(),build:{...bp,ports:mesh.ports,armament:mesh.armament},prop:list[0]?.t==='starter'&&!list[0].jet}
 });
 if(seats.some(s=>!s)){pairWarning('Both pilots need a plane.');return false}
 clearControls();KillCam.newMatch();course=null;flyMap=pairMap.selectedIndex;
 effects=[];feeds=[];lastTag=[];focus=null;tracking=false;flash=fading=0;skipLife=0;pilotClose=false;
 air=null;FlightAtmosphere.reset();escapeBar.hidden=true;
 local={seats,together,frames:[],time:-2,final:null,impact:0,scale:1,slow:0,fast:0};
 sim=new Dogfight({...seats[0].build,pilots,teamSize:n,goal:Math.max(3,n*2),duration:180,difficulty:skillPick.value});
 sim.setHuman(seats[1].id,together?'P2':'Red',seats[1].build);
 sim.localSeats=Object.fromEntries(seats.map(s=>[s.id,s]));
 sim.flightModel=p=>sim.localSeats[p.id]?.model||p.design;
 seats.forEach((s,i)=>{
   const p=s.p=sim.planes[s.id];p.name=together?'P'+(i+1):i?'Red':'Blue';p.missile=Missiles.current;sim.place(p,true);
   if(s.role!=='pilot')Object.assign(p,{dead:true,hp:0,respawn:0,deckLaunch:null});
 });
 sim.events.length=0;trail=sim.planes.map(()=>[]);arrivals=sim.planes.map(()=>0);
 sim.fleetEnabled=pairFleet.checked||seats.some(s=>s.role!=='pilot');sim.subEnabled=subEnabled||seats.some(s=>s.role==='sub');sim.roleRequest='pilot';
 sim.rescueEnabled=true;sim.rescuePace=pace/100;
 Dynamics.configure(sim,crazy,$('#pairSky').selectedIndex,Math.floor(Math.random()*4294967296));
 setBattleSurface(flyMap);if(sim.fleet)local.time=0;
 for(const [i,s] of seats.entries()){
   const pane=$('#duel').querySelectorAll('canvas')[i].parentElement;
   pane.querySelector('canvas').setAttribute('aria-label','Player '+(i+1)+' · '+s.role);
   pane.querySelector('[data-push=track]').hidden=s.role==='pilot';
   pane.querySelector('[data-push=track]').textContent=s.role==='sub'?'Reverse':'Track';
   if(s.role==='pilot')continue;
   if(!SeaRoles.assign(sim,s.id,s.role)){
     pairWarning('Could not reserve both vehicles. Select a sea map and try again.');local=null;sim=null;return false
   }
   const v=s.vessel=SeaRoles.vessel(sim,s.id);
   s.heading=s.pan=v.yaw;s.throttle=v.sub?.75:0;s.health=v.hp;
 }
 hangar.hidden=true;SFX.reset();SFX.takeoff(sim,flyMap,seats[0].role);
 return true
}
function localEvent(a){
 const from=sim.localSeats[a.actor],victim=sim.localSeats[a.target];
 if(a.type==='shot'&&from){
   const m=from.p.missileWait>from.wait+.04;
   if(m)from.launch=sim.time;else from.gun=sim.time;
   SFX.play(m?'rocket':'shoot')
 }
 if(a.type==='hit'){
   if(victim)victim.flash=.23;
   if(from)from.hit=.17;
   SFX.play('hit')
 }
 if(a.type==='kill')SFX.play('pickup');
 if(a.type==='spawn'&&from){from.rig=null;from.clip=null;from.track=false;from.wait=0}
}
// Keep one shared recording, with independent replay cursors for the two seats.
function recordPair(){
 if(!KillCam.enabled)return;
 const frames=local.frames,kills=sim.events.filter(e=>e.type==='kill'&&(sim.localSeats[e.target]||sim.winner!==null));
 if(!frames.length||sim.time-frames.at(-1).time>=1/25||kills.length)KillCam.record(sim,frames);
 for(const event of kills){
   const seat=sim.localSeats[event.target],winning=sim.winner!==null&&sim.score[sim.winner]>=sim.goal;
   const clip={actor:event.actor,target:event.target,winning,start:Math.max(frames[0].time,sim.time-(winning?1.6:5)),
     end:sim.time,frames:frames.slice(),duration:3.6,remaining:3.6};
   if(winning){local.final=clip;local.impact=.56}else if(seat)seat.clip=clip
 }
}
// Scope all sea-camera state to one player. Solo play and the other view keep their own values.
function withHelm(s,fn){
 const prev={gunPan,gunTilt,contactId,contactLife,missileMode,fishView,fishLast,fishStart,seaTurnTarget,radarVisible};
 gunPan=s.pan;gunTilt=s.tilt;contactId=s.contact;contactLife=s.life;missileMode=s.aa;
 fishView=s.fish;fishLast=s.last;fishStart=s.start;seaTurnTarget=null;radarVisible=true;
 try{return fn()}
 finally{
   Object.assign(s,{pan:gunPan,tilt:gunTilt,contact:contactId,life:contactLife,aa:missileMode,fish:fishView,last:fishLast,start:fishStart});
   ({gunPan,gunTilt,contactId,contactLife,missileMode,fishView,fishLast,fishStart,seaTurnTarget,radarVisible}=prev)
 }
}
function helmCommand(s,c,dt){
 const v=s.vessel;
 if(v.hp<=0){s.cabin=false;followFish(false);releaseContact(false);s.lost=true;return {}}
 if(s.lost){s.lost=false;s.heading=gunPan=v.yaw;gunTilt=0;s.throttle=v.sub?.75:0}
 const press=key=>c[key]&&!s.was[key];
 if(press('camera')){s.cabin=!s.cabin;followFish(false)}
 if(press('reverse')||v.sub&&(press('track')||press('flare')))s.throttle=s.throttle>0?-1:1;
 if(v.sub){
   if(press('special')){s.cabin=false;followFish(!fishView)}
   if(c.power)s.throttle=bound(s.throttle+c.power*dt);
 }else{
   if(Math.abs(c.climb)>.12)s.throttle=c.climb;
   if(c.power)s.throttle=bound(s.throttle+c.power*dt);
   if(press('special')){missileMode=!missileMode;releaseContact(false);gunTilt=0}
   if(press('track')||press('special')||press('flare')){
     const list=shipContacts(v);
     const at=list.findIndex(q=>q.v.id===contactId);
     const q=list[at+1];
     contactId=q?.v.id??null;contactLife=q?.v.life??null
   }
   if(c.pan||c.tilt)rotateShipSight((c.pan||0)*dt*1.45,(c.tilt||0)*dt*1.2);
   else if(contactId===null)gunPan=ang(gunPan+ang(v.yaw-s.heading));
 }
 const tracked=v.sub?null:refreshContact(v);
 s.heading=v.yaw;s.was={...c};
 return {turn:c.turn,climb:v.sub?c.climb:0,throttle:s.throttle,brake:c.brake,boost:c.boost,
   scope:!!(v.sub&&s.cabin),aim:v.sub?undefined:[gunPan,gunTilt],aimRange:tracked?.range,
   fire:!!c.fire,missile:missileMode}
}
function pairCommand(s,i,c,dt){
 if(s.vessel)return withHelm(s,()=>helmCommand(s,c,dt));
 const p=s.p,rivals=sim.planes.filter(q=>q.active&&!q.dead&&q.team!==p.team)
   .map(q=>({p:q,d:vec(p,q)})).sort((a,b)=>a.d.error-b.d.error||(a.d.distance-b.d.distance));
 const candidates=rivals.filter(r=>r.d.distance<=markRange);
 if(c.camera&&!s.was.camera)s.cabin=!s.cabin;
 if(c.flare&&!s.was.flare)sim.deploy(p.id);
 if(p.dead||!candidates.some(r=>r.p===s.focus))s.track=false;
 if(c.track&&!s.was.track&&!p.dead){
   const at=s.track?candidates.findIndex(r=>r.p===s.focus):-1;
   s.focus=candidates[at+1]?.p;s.track=!!s.focus
 }
 if(!s.track)s.focus=rivals[0]?.p;
 if(gentle){
   const curve=n=>n*(.48+.34*Math.abs(n));
   c.turn=curve(c.turn);c.climb=curve(c.climb)
 }
 s.throttle=clamp(s.throttle+(c.power||0)*dt*.65,.45,1);s.was={...c};
 const m=c.special?p.missile:null;
 const warm=sim.fleet&&NavalFleet.warmup(sim)>0;
 const lock=warm||p.dead||p.returning?null:rivals.find(r=>!r.p.shield&&r.d.distance<(m?m.range:642)&&r.d.error<(m?m.angle:.24)&&(!s.track||s.focus===r.p))?.p||null;
 if(lock&&!s.track)s.focus=lock;
 s.aim=!!lock;s.wait=p.missileWait;
 return {...c,throttle:s.throttle,fire:!warm&&!p.dead&&!!(c.fire||c.special),missile:!!m,lock,
   eject:c.eject&&Rescue.ready(p.rescue)?p.life:0}
}
function pairOverlay(s,i,clip){
 const player=s.p,p=s.vessel||player,c=teams[player.team],left=Math.ceil(sim.duration-sim.time);
 const health=s.vessel?SeaRoles.maxHp(p):p.maxHp;
 g.save();
 shadowBox(0,0,W,51,0,'#051928cc');
 g.fillStyle=c;g.fillRect(0,48,W*clamp(p.hp/health,0,1),3);
 label(player.name.toUpperCase()+'   '+sim.score[player.team]+' / '+sim.goal,W*.22,16,c,14);
 label(Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),W*.5,16,'#fff',14);
 label('VS   '+sim.score[1-player.team],W*.76,16,teams[1-player.team],14);
 const stats=s.vessel?Math.ceil(p.hp)+' HP   ·   '+(p.sub?'SUB':'SHIP')+'   ·   '+Math.round(s.throttle*100)+'%':Math.ceil(p.hp)+' HP   ·   '+Math.round(p.speed)+' m/s   ·   '+p.charges+' flares';
 label(stats,W/2,36,'#e3f0f6',12);
 if(s.vessel&&!clip){
   if(p.hp>0&&s.warning)label('INCOMING',W*.5,H*.67,'#ffb697',14);
   if(p.hp>0&&s.flash>0){
     g.strokeStyle='rgba(255,100,68,'+clamp(s.flash*2.5,0,1)+')';g.lineWidth=12;g.strokeRect(0,0,W,H)
   }
   g.restore();return
 }
 let msg='';
 if(local.time<0&&!sim.fleet)msg=String(Math.ceil(-local.time));
 else if(clip)msg=(clip.winning?'WINNING POINT':'KILL CAM')+'  ·  '+sim.planes[clip.actor].name;
 else if(Rescue.ready(p.rescue))msg='Eject · '+(i?'O':'E')+' / Fire';
 else if(p.dead)msg=p.rescue?.t>=0&&!p.rescue.land?'Steer parachute':'Returning in '+Math.ceil(p.respawn*100/pace);
 else if(s.warning)msg='INCOMING MISSILE';
 else if(feeds.length&&feeds[0].t>1.5)msg=feeds[0].first+' downed '+feeds[0].second;
 if(msg){
   shadowBox(W/2-105,88,210,27,8,'#091a30ce');
   label(msg,W/2,102,s.warning&&!clip?'#ffab91':'#fff',14)
 }
 g.restore()
}
// Only the view changes below. No event consumption, simulation or sound per camera.
function duelView(canvas,i){
 const s=local.seats[i],p=s.p,q=s.focus;
 W=canvas.clientWidth;H=canvas.clientHeight;if(!W||!H)return;
 dpr=Math.min(devicePixelRatio||1,1.6,Math.sqrt(940000/(W*H)))*local.scale;
 const cw=Math.round(W*dpr),ch=Math.round(H*dpr);
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
 g=canvas.getContext('2d',{alpha:false});g.setTransform(dpr,0,0,dpr,0,0);
 const world=sim;
 // Read-only perspective on the shared world. Keep the authoritative player unchanged.
 sim=Object.create(world);sim.player=p;
 try{
   cameraRig=s.rig;cockpit=s.cabin;air=s.weather;focus=q&&!q.dead?q:null;
   flash=s.flash;fading=s.hit;aimed=s.aim;tracking=s.track;
   let clip=local.impact>0?null:local.final;
   if(!local.final&&!clip&&s.clip&&p.dead&&(!p.rescue||p.rescue.ended&&p.rescue.t<0)){
     clip=s.clip;
     if(!clip.started){clip.started=true;clip.duration=Math.max(.1,p.respawn)}
     clip.remaining=p.respawn
   }
   if(s.vessel&&!clip)withHelm(s,()=>draw());
   else draw(clip?KillCam.sample(clip.remaining,clip,clip.frames):undefined);
   s.rig=cameraRig;
   if(local.together&&!clip&&(!s.vessel||W>380)){
     const mate=local.seats[1-i],unit=mate.vessel||mate.p;
     const status=unit.hp>0?Math.ceil(unit.hp)+' HP':'Returning';
     label(mate.p.name+' · '+status,Math.min(72,W*.21),s.vessel?H-18:65,'#9ceaff',11)
   }
   pairOverlay(s,i,clip)
 }finally{sim=world}
}
function stepDuel(dt,inputs,canvases){
 const end=()=>(local.together?['Co-op victory','AI wins','Draw']:['Blue wins','Red wins','Draw'])[sim.winner]+'  ·  '+sim.score.join(' – ');
 local.slow=dt>.055?local.slow+1:0;local.fast=dt<.028?local.fast+1:0;
 if(local.slow>=12){local.scale=Math.max(.62,local.scale-.09);local.slow=0}
 if(local.fast>=100){local.scale=Math.min(1,local.scale+.04);local.fast=0}
 local.time+=dt;
 if(local.final){
   if(local.impact>0){
     local.impact-=dt;
     for(const fx of effects)fx.t-=dt*.65;
     effects=effects.filter(fx=>fx.t>0)
   }else local.final.remaining-=dt;
   if(local.final.remaining<=0)return end()
 }else{
   const elapsed=local.time<0?0:dt*pace/100,commands=[];
   local.seats.forEach((s,i)=>{if(elapsed)commands[s.p.id]=pairCommand(s,i,inputs[i],dt)});
   if(elapsed)sim.step(elapsed,commands);
   recordPair();processEvents(elapsed);
   for(const s of local.seats)if(s.vessel){
     const v=s.vessel;
     if(v.hp<s.health){
       s.flash=.32;
       SFX.play('hurt');
       const pos=SeaRoles.ppos(v,sim.time),duration=v.hp>0?.38:1.72;
       if(!v.sub||v.y>=-7)effects.push({x:pos.x,z:pos.z,y:v.sub?1:NavalFleet.types[v.type].deck+1,
         t:duration,duration,size:v.hp>0?10:29,target:v.id})
     }
     s.health=v.hp
   }
   for(const s of local.seats){
     const p=s.vessel?SeaRoles.ppos(s.vessel,sim.time):s.p;s.weather=Dynamics.weather(sim.climate,sim.time,p.x,p.y,p.z);
     s.hit-=elapsed;s.flash-=elapsed;
     s.warning=s.vessel?!!SeaRoles.warn(sim,s.vessel):!p.dead&&sim.bullets.some(b=>sim.lockedOn(p,b))
   }
   const blue=local.seats[0],red=local.seats[1],p=blue.p;
   FlightAtmosphere.sample(sim,blue.weather);
   SFX.frame(sim,blue.vessel||null,blue.vessel?(blue.vessel.hp>0?.22:0):p.dead?0:clamp(.11+p.speed/260,.15,.98),blue.cabin,blue.weather,
     local.seats.some(s=>s.aim&&s.was.special),blue.warning||red.warning,flyMap,blue.prop);
   if(local.final)SFX.engine(0)
 }
 const saved={cockpit,auto,tracking,focus,cameraRig,air,aimed,flash,fading};
 try{auto=false;canvases.forEach(duelView)}
 finally{({cockpit,auto,tracking,focus,cameraRig,air,aimed,flash,fading}=saved)}
 return sim.winner!==null&&!local.final?end():null
}
WingPads.bind({busy:()=>state!=='edit'||modal.open||editing||draft||online(),flying:()=>state==='fly',
 resume:()=>{if(state==='pause'&&$('.resume'))resume()},prepare:preparePair,silence:()=>SFX.reset(),
 start:startDuel,step:stepDuel,leave(){local=null;sim=null;fxWorld=null;effects=[];trail=[];feeds=[];FlightAtmosphere.reset();change('edit')}});
})();
