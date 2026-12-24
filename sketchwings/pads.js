/* Browser gamepads and local two-seat air battles. No changes to network seats. */
window.WingPads=(()=>{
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
   if(side===0)return {turn:a[1]||0,climb:a[0]||0,fire:b[14]||b[15],special:b[12],boost:b[4],flare:hit(13),pause:hit(8)};
   if(side===1)return {turn:-a[3]||0,climb:-a[2]||0,fire:b[0]||b[3],special:b[1],boost:b[5],flare:hit(2),pause:hit(9)};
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
     keys:'Blue · WASD + Space / Q / Shift / F     •     Red · Arrows + Enter / M / N / J',
     mixed:'Blue · WASD + Space / Q / Shift / F     •     Red · Controller 1',
     two:'Blue · Controller 1     •     Red · Controller 2',
     split:'Hold each Joy-Con sideways, rail up. Blue · ← or → fires, ↑ special. Red · B or X fires, A special. L / R boost.'
   }[mode.value];
   find('#padGuide').title='Steer · Fire / Special / Boost / Flares';
   find('#padTest').textContent=pads.slice(0,2).map(p=>p.axes.slice(0,4).map(v=>v.toFixed(1)).join('  ')).join('   |   ');
 }
 button.onclick=()=>{
   if(match||engine.busy())return;
   delete mode.dataset.manual;panel.showModal();refresh();
 };
 mode.onchange=()=>{mode.dataset.manual='1';refresh()};
 find('#padClose').onclick=()=>panel.close();
 setup.onsubmit=e=>{
   e.preventDefault();refresh();
   if(!engine.start()){find('#padWarning').hidden=false;return}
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
   cancelAnimationFrame(token);reset();paused=true;finished=end;pauseBox.hidden=false;
   find('#duelTitle').textContent=title;find('#duelResume').textContent=end?'Rematch':'Resume';
   find('#duelResume').focus({preventScroll:true});
 }
 function leave(){
   cancelAnimationFrame(token);reset();arena.hidden=true;match=null;engine.leave();
 }
 find('#duelLeave').onclick=leave;
 find('#duelResume').onclick=()=>{
   if(!match||!paused)return;
   if(finished){engine.start();finished=false}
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
     boost:c.boost||k(i?'KeyN':'ShiftLeft'),brake:c.brake,flare:c.flare||k(i?'KeyJ':'KeyF'),pause:c.pause};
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
   if(panel.open){e.stopImmediatePropagation();return}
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
 setInterval(()=>{
   if(match){
     if(paused&&poll().some(p=>p.hit(9)||p.hit(8)))toggle();
   }else if(engine&&!engine.flying()){
     refresh();if(!panel.open&&devices.some(p=>p.hit(9)))engine.resume();
   }
 },100);
 return {bind(api){engine=api},solo(){return read(poll()[0])}};
})();
