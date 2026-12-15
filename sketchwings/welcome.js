// Cinematic welcome and optional trailer. Independent of game state and controls.
(()=>{
 'use strict';
 if(document.documentElement.hasAttribute('data-portable'))return;

 const seenKey='sw.welcome.v1';
 const initialHash=location.hash;
 const initialRoom=new URLSearchParams(location.search).has('room');
 const loopURL='media/welcome-loop-v1.mp4';
 const trailerURL='media/trailer-v1.mp4';
 const posterURL='media/welcome-poster-v1.jpg';
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 let remembered=false;
 try{remembered=localStorage.getItem(seenKey)==='1'}catch{}

 const welcome=document.createElement('dialog');
 welcome.id='swWelcome';welcome.hidden=true;
 welcome.setAttribute('aria-labelledby','swWelcomeTitle');
 welcome.innerHTML=`
  <div class="swWelcomeLayout">
   <div class="swWelcomeCopy">
    <div class="swWelcomeMessage">
     <p class="swWelcomeBrand">SKETCH <span>WINGS</span></p>
     <h1 id="swWelcomeTitle">Your design.<br>Your sky.</h1>
     <p class="swWelcomeLead">Draw a plane. Shape its stats. <br>Take it into battle.</p>
    </div>
    <div class="swWelcomeActions">
     <button id="swWelcomeEnter" class="swWelcomePrimary" type="button" autofocus>PLAY NOW <svg class="swWelcomeArrow" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18 18 6M6 6h12v12"/></svg></button>
     <button id="swWelcomeWatch" class="swWelcomeSecondary" type="button"><svg class="swWelcomePlayIcon" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="m4 2 10 6-10 6Z"/></svg> Watch trailer <span class="swWelcomeDuration">44 sec</span></button>
     <p class="swWelcomeNote"><a href="challenge/?utm_source=challenge" style="color:inherit;text-decoration:underline">Daily challenge</a> · <a href="guide/" style="color:inherit;text-decoration:underline">How to play &amp; FAQ</a></p>
    </div>
   </div>
   <div class="swWelcomeVisual">
    <div class="swWelcomeVideoShell"><video id="swWelcomePreview" muted playsinline loop preload="none" aria-label="Sketch Wings cinematic preview"></video></div>
    <div class="swWelcomePreviewControls">
     <button id="swWelcomePreviewToggle" type="button" aria-pressed="false">Play preview</button>
     <span id="swWelcomePreviewStatus" role="status">12 sec · silent preview</span>
    </div>
   </div>
  </div>`;
 const trailer=document.createElement('dialog');
 trailer.id='swTrailer';trailer.hidden=true;
 trailer.setAttribute('aria-labelledby','swTrailerTitle');
 trailer.innerHTML=`
  <div class="swTrailerHeader"><h2 id="swTrailerTitle">Sketch Wings <span>Official trailer</span></h2><button id="swTrailerClose" type="button" aria-label="Close trailer">✕</button></div>
  <video id="swTrailerVideo" controls playsinline preload="none" aria-label="Sketch Wings full trailer"></video>
  <p id="swTrailerStatus" role="status">44 seconds · Sound on</p>`;
 document.body.append(welcome,trailer);

 const by=id=>document.getElementById(id);
 const preview=by('swWelcomePreview'),previewToggle=by('swWelcomePreviewToggle');
 const previewStatus=by('swWelcomePreviewStatus'),movie=by('swTrailerVideo'),movieStatus=by('swTrailerStatus');
 preview.muted=true;preview.defaultMuted=true;preview.playsInline=true;
 movie.playsInline=true;
 let previewWanted=false,previewManual=false,previewEpoch=0,movieEpoch=0;
 let welcomeSession=false,movieSession=false,returnFocus=null,hangarButton=null;
 const active=()=>welcome.open||trailer.open;
 const anotherDialog=()=>Array.from(document.querySelectorAll('dialog[open]')).some(d=>d!==welcome&&d!==trailer);
 const mayPreview=()=>welcome.open&&!trailer.open&&!document.hidden&&previewWanted;
 const autoPreview=()=>!motion.matches&&!connection?.saveData&&navigator.onLine!==false;
 const hangarAvailable=()=>{
  const hangar=by('hangar');
  return !hangar||(!hangar.hidden&&!hangar.classList.contains('refitting'));
 };
 function syncPreviewButton(){
  previewToggle.textContent=previewWanted?'Pause preview':'Play preview';
  previewToggle.setAttribute('aria-pressed',String(previewWanted));
 }
 function clearMedia(video){
  video.pause();
  if(video.hasAttribute('src')){video.removeAttribute('src');video.load()}
 }
 function stopPreview(release=false){
  ++previewEpoch;preview.pause();
  if(release){previewWanted=false;previewManual=false;clearMedia(preview)}
  syncPreviewButton();
 }
 function playPreview(manual=false){
  if(!welcome.open||trailer.open||document.hidden)return;
  if(navigator.onLine===false){previewWanted=false;previewStatus.textContent='Preview unavailable offline.';syncPreviewButton();return}
  if(manual)previewManual=true;
  if(!previewManual&&!autoPreview())return;
  previewWanted=true;syncPreviewButton();
  const request=++previewEpoch;
  if(!preview.hasAttribute('src'))preview.src=loopURL;
  previewStatus.textContent='12 sec · silent preview';
  let playing;
  try{playing=preview.play()}catch{playing=Promise.reject()}
  Promise.resolve(playing).then(()=>{
   // A stale play promise must never pause a newer open session.
   if(!mayPreview())preview.pause();
  },()=>{
   if(request!==previewEpoch||!welcome.open)return;
   previewWanted=false;syncPreviewButton();previewStatus.textContent='Press play to preview.';
  });
 }
 function finishWelcome(){
  if(welcome.open||!welcomeSession)return;
  welcomeSession=false;welcome.hidden=true;stopPreview(true);
 }
 function focusHangar(){
  const hangar=by('hangar');
  if(!hangar)return;
  if(!hangar.hasAttribute('tabindex'))hangar.setAttribute('tabindex','-1');
  hangar.focus({preventScroll:true});
 }
 function enterHangar(){
  remembered=true;
  try{localStorage.setItem(seenKey,'1')}catch{}
  closeTrailer(false,false);
  previewWanted=false;
  if(welcome.open)welcome.close();
  finishWelcome();
  if(location.hash==='#welcome')try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
  if(by('hangar'))focusHangar();else document.addEventListener('DOMContentLoaded',focusHangar,{once:true});
 }
 function showWelcome(){
  if(active()||anotherDialog()||!hangarAvailable())return false;
  preview.poster=posterURL;
  welcome.hidden=false;
  try{welcome.showModal()}catch{welcome.hidden=true;return false}
  welcomeSession=true;
  previewWanted=false;previewManual=false;syncPreviewButton();
  by('swWelcomeEnter').focus({preventScroll:true});
  if(autoPreview())playPreview();
  else previewStatus.textContent=navigator.onLine===false?'Preview unavailable offline.':connection?.saveData?'Preview paused to save data.':'Play preview when ready.';
  return true;
 }
 function finishTrailer(resume=true,restore=true){
  if(trailer.open||!movieSession)return;
  movieSession=false;++movieEpoch;clearMedia(movie);trailer.hidden=true;
  if(restore&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  returnFocus=null;
  if(resume&&welcome.open&&previewWanted&&(previewManual||autoPreview()))playPreview();
 }
 function closeTrailer(resume=true,restore=true){
  if(trailer.open)trailer.close();
  finishTrailer(resume,restore);
 }
 function openTrailer(){
  if(trailer.open||anotherDialog()||!hangarAvailable())return false;
  returnFocus=document.activeElement;
  stopPreview();
  trailer.hidden=false;
  try{trailer.showModal()}catch{trailer.hidden=true;return false}
  movieSession=true;
  const request=++movieEpoch;
  movieStatus.textContent=navigator.onLine===false?'You are offline. Close to return to your hangar.':'44 seconds · Sound on';
  movie.poster=posterURL;
  movie.preload='metadata';movie.src=trailerURL;
  by('swTrailerClose').focus({preventScroll:true});
  let playing;
  try{playing=movie.play()}catch{playing=Promise.reject()}
  Promise.resolve(playing).then(()=>{
   if(!trailer.open||document.hidden)movie.pause();
  },()=>{
   if(request!==movieEpoch||!trailer.open)return;
   movieStatus.textContent=navigator.onLine===false?'You are offline. Close to return to your hangar.':'Press play to watch · 44 seconds';
  });
  return true;
 }

 by('swWelcomeEnter').addEventListener('click',enterHangar);
 by('swWelcomeWatch').addEventListener('click',openTrailer);
 by('swTrailerClose').addEventListener('click',()=>closeTrailer());
 previewToggle.addEventListener('click',()=>{
  if(previewWanted){previewWanted=false;stopPreview();previewStatus.textContent='Preview paused.'}
  else playPreview(true);
 });
 preview.addEventListener('play',()=>{if(!mayPreview())preview.pause()});
 preview.addEventListener('error',()=>{
  if(!welcome.open||!preview.hasAttribute('src'))return;
  previewWanted=false;stopPreview();previewStatus.textContent='Preview unavailable. You can still play.';
 });
 movie.addEventListener('play',()=>{
  if(!trailer.open||document.hidden){movie.pause();return}
  movieStatus.textContent='44 seconds · Sound on';
 });
 movie.addEventListener('error',()=>{
  if(trailer.open&&movie.hasAttribute('src'))movieStatus.textContent='Trailer unavailable. Close to return to your hangar.';
 });
 welcome.addEventListener('cancel',event=>{event.preventDefault();enterHangar()});
 trailer.addEventListener('cancel',event=>{event.preventDefault();closeTrailer()});
 welcome.addEventListener('close',finishWelcome);
 trailer.addEventListener('close',()=>finishTrailer());

 // The game has document/window shortcuts even while background DOM is inert.
 // Stop their propagation before registration; preserve native Tab, buttons,
 // video controls and other browser default actions.
 window.addEventListener('keydown',event=>{
  if(!active())return;
  event.stopImmediatePropagation();
  if(event.key==='Escape'){
   event.preventDefault();
   if(trailer.open)closeTrailer();else enterHangar();
  }
 },true);
 window.addEventListener('keyup',event=>{if(active())event.stopImmediatePropagation()},true);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopPreview();movie.pause()}
  else if(welcome.open&&!trailer.open&&previewWanted&&(previewManual||autoPreview()))playPreview();
 });
 window.addEventListener('pagehide',()=>{stopPreview(true);++movieEpoch;clearMedia(movie)});
 const reconsider=()=>{
  if(welcome.open&&!previewManual&&!autoPreview()){
   previewWanted=false;stopPreview();previewStatus.textContent='Play preview when ready.';
  }
 };
 motion.addEventListener?.('change',reconsider);connection?.addEventListener?.('change',reconsider);
 window.addEventListener('offline',()=>{if(welcome.open){previewWanted=false;stopPreview();previewStatus.textContent='Preview unavailable offline.'}});
 function ready(){
  hangarButton=by('watchTrailer');
  if(hangarButton){hangarButton.hidden=false;hangarButton.addEventListener('click',openTrailer)}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 window.addEventListener('hashchange',()=>{
  if(location.hash==='#welcome'&&!new URLSearchParams(location.search).has('room'))showWelcome();
  else if(welcome.open)enterHangar();
 });
 globalThis.SketchWelcome={get active(){return active()},show:showWelcome,openTrailer,enter:enterHangar};
 // Read the initial route before existing editors/lobbies consume it.
 if(!initialRoom&&(!initialHash||initialHash==='#welcome')&&(!remembered||initialHash==='#welcome'))showWelcome();
})();
