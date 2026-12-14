// Desktop controls work with the same flight, editor and saved drawings as touch.
globalThis.Computer=(()=>{
 'use strict';
 const root=document.documentElement,offline=root.hasAttribute('data-portable');
 const fine=matchMedia('(any-hover: hover) and (any-pointer: fine)');
 let enabled=false,mouse=read('mouseSteer',true)!==false;
 function detect(){
   enabled=fine.matches||location.hash==='#desktop'||offline;
   root.toggleAttribute('data-desktop',enabled);
   if(enabled)document.title='Sketch Wings • Desktop';
   else document.title='Sketch Wings • Chalk Squadron'
 }
 detect();fine.addEventListener?.('change',detect);window.addEventListener('hashchange',detect);
 const svg=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" fill="none">'+path+'</svg>';
 const keyboard=svg('<rect x="1" y="5" width="22" height="14" rx="2.5"/><path d="M5 9h.1M8.5 9h.1M12 9h.1M15.5 9h.1M19 9h.1M5 12h.1M8.5 12h.1M12 12h.1M15.5 12h.1M19 12h.1M8 15.4h8"/>');
 const arrow=d=>svg('<path d="M4 16v4h16v-4M12 '+(d?'3v12m-5-5 5 5 5-5':'15V3m-5 5 5-5 5 5')+'"/>');
 $$('.keyIcon').forEach(i=>i.innerHTML=keyboard);
 for(const [id,key] of Object.entries({see3d:'V',training:'L',fly:'Enter',flightKeys:'K',markTarget:'T',boost:'Shift',brake:'B',look:'R',flares:'F',weaponMode:'Q',fire:'Space',pause:'P',cam:'C'})){
   const btn=$('#'+id);
   btn.dataset.key=key;
   if(['see3d','training','fly'].includes(id))btn.title=btn.textContent.trim()+' ('+key+')'
 }
 const full=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
 const installed=matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
 const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 function syncScreen(){
   const active=full(),title=active?'Exit full screen':'Full screen';
   $$('.wideScreen').forEach(b=>{
     b.innerHTML='<i>'+svg('<path d="'+(active?'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5':'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5')+'"/>')+'</i>';
     b.hidden=!active&&(installed.matches||navigator.standalone===true);
     b.title=title+(enabled?' (G)':'');b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',active)
   })
 }
 function notice(msg){
   const note=$('#pcStatus');
   if(modal.open&&note){note.textContent=msg;note.hidden=false;note.scrollIntoView({block:"nearest"});return}
   if(!$('#hangar').hidden&&!msg.startsWith('Full screen')){tip(msg);return}
   let el=$('#pcToast');
   if(!el){el=document.createElement('span');el.id='pcToast';el.setAttribute('role','status');document.body.append(el)}
   el.textContent=msg;clearTimeout(el.timer);el.timer=setTimeout(()=>el.remove(),appleTouch&&msg.startsWith('Full screen')?9500:4000)
 }
 installed.addEventListener?.('change',syncScreen);
 async function fullscreen(){
   try{
     if(full())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
     else if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'});
     else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen();
     else throw new Error('Fullscreen unavailable')
   }catch{
     if(appleTouch)notice('Full screen in Safari · Share → Add to Home Screen → Open as Web App → Add. Launch Sketch Wings from that icon.');
     else notice(enabled?'Full screen is blocked here. Try F11 or choose Full Screen in your browser menu.':'Full screen unavailable. Try adding this game to your Home screen from the browser menu.')
   }
 }
 $$('.wideScreen').forEach(b=>b.onclick=fullscreen);
 ['fullscreenchange','webkitfullscreenchange'].forEach(e=>document.addEventListener(e,syncScreen));syncScreen();
 function setMouse(on){
   mouse=on;save('mouseSteer',mouse);reflectInput()
 }
 function reflectInput(){
   root.toggleAttribute('data-mouse',mouse);
   $$('.pcSteer button').forEach(b=>b.setAttribute('aria-pressed',String(mouse===(b.id==='pcMouse'))));
   const text=$('#pcMode');
   if(text)text.textContent=mouse?'Move the mouse to steer. Return to the small white dot to fly straight.':'Use WASD or the arrow keys to steer. Moving the mouse won’t turn your plane.'
 }
 reflectInput();
 const shortcuts=(label,rows)=>'<section class="keyList"><h3>'+label+'</h3>'+rows.map(([action,...keys])=>'<div><span>'+action+'</span>'+keys.map(key=>'<kbd>'+key+'</kbd>').join('')+'</div>').join('')+'</section>';
 const menu=[
   shortcuts('Flight',[['Steer','WASD','↑ ← ↓ →'],['Boost / Brake','Shift','B'],['Throttle','Wheel','+ −'],['Cockpit / Rear view','C','R'],['Switch steering','M'],['Pause / Resume','P']]),
   shortcuts('Battle',[['Fire','Left click','Space'],['Mark rival','Right click','T'],['Flares','F'],['Auto fire','V'],['Gun / Missile','Q']])+
   shortcuts('Display',[['Map size','N'],['Full screen','G'],['Controls','K']])
 ];
 const drawing=shortcuts('Drawing board',[['Chalk color','1 – 6'],['Eraser / Mirror','E','M'],['Undo','Ctrl / ⌘','Z']]);
 const launch=shortcuts('Launch',[['3D preview','V'],['Training','L'],['Battle','Enter']]);
 function open(where='edit',close=()=>modal.close()){
   if(cur)return;
   const edit=where==='edit'&&!$('#hangar').classList.contains('refitting');
   const view=where==='view',practice=where==='practice';
   const flight=where==='fly'||practice;
   const heading=edit?'Computer':view?'3D preview controls':'Flight controls';
   const downloads=edit&&!offline?'<section class="pcDownload"><h3>Play offline</h3><a id="getGame" href="Sketch-Wings-Desktop.zip?v=e4c727ecfd" download><i>'+arrow(true)+'</i>Download for computer</a><p class="pcIntro">Unzip and open <b>Sketch Wings.html</b> in your browser.</p></section>':'';
   const move=edit?'<section class="moveJet"><h3>Move a drawing</h3><p class="pcIntro">Export this plane as a .json file, then import it on your other device.</p><div class="pcRow"><button id="pcSave"><i>'+arrow(false)+'</i>Export plane</button><button id="pcOpen"><i>'+arrow(true)+'</i>Import plane</button></div></section>':'';
   const files=edit?'<div class="pcFiles">'+move+downloads+'</div>':'';
   const help=view?'<div class="pcGrid">'+shortcuts('Inspect',[['Rotate','Drag','Arrows'],['Zoom','Wheel'],['Hide controls','H']])+shortcuts('Navigation',[['Edit','Esc'],['Full screen','G'],['Battle','Enter']])+'</div>':
    '<div class="pcSteer pcRow"><button id="pcMouse">Mouse + keys</button><button id="pcKeyboard">Keyboard steering</button></div><p class="pcIntro" id="pcMode"></p><div class="pcGrid">'+menu[0]+'<div>'+(practice?shortcuts('Training',[['Guide','T'],['Map size','N'],['Full screen','G'],['Controls','K']]):menu[1])+'</div>'+(flight?'':drawing+launch)+'</div>';
   const hint=flight&&!practice?'<p class="pcIntro">Press T to highlight a rival. You control steering in both firing modes.</p>':'';
   showModal('<button class="close" aria-label="Close">'+icon('close')+'</button><h2><span>'+heading+'</span></h2><div id="pcPanel">'+(enabled?help+hint+files:files+help+hint)+'<p id="pcStatus" role="status" hidden></p></div><button id="pcDone" class="action">'+(flight?'Resume':'Done')+'</button>',close);
   $('.close').onclick=$('#pcDone').onclick=close;
   if(!view){
     $('#pcMouse').onclick=()=>setMouse(true);$('#pcKeyboard').onclick=()=>setMouse(false);reflectInput()
   }
   if(edit){
     $('#pcSave').onclick=()=>PlaneFile.save();$('#pcOpen').onclick=()=>PlaneFile.open()
   }
   SFX.play('tap')
 }
 $('#computer').onclick=()=>open();
 function editorKey(code){
   if(cur||modal.open)return false;
   const target={KeyE:'#eraser',KeyM:'#mirror',KeyV:'#see3d',KeyL:'#training',Enter:'#fly',NumpadEnter:'#fly'}[code];
   const b=target?$(target):/^Digit[1-6]$/.test(code)?$$('.chalk')[+code[5]-1]:null;
   if(!b||b.disabled||!b.getClientRects().length)return false;
   b.click();return true
 }
 return {get enabled(){return enabled},get mouse(){return mouse},notice,open,fullscreen,editorKey,setMouse}
})();
