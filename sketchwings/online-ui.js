// The lobby makes no connections until the player submits the form.
globalThis.OnlineUI=(()=>{
 'use strict';
 const portable=document.documentElement.hasAttribute('data-portable');
 const roomCode=/^[A-Z0-9]{3,12}$/;
 const nickname=/^[\p{L}\p{N}_ -]{1,16}$/u;
 const clean=s=>s.normalize('NFC').trim().replace(/ +/g,' ');
 const invitation=new URLSearchParams(location.search).get('room')?.trim().toUpperCase();
 const launch=document.createElement('button');
 launch.id='multiplayer';launch.type='button';launch.setAttribute('aria-label','Multiplayer');
 launch.title=portable?'Play multiplayer on the website':'Play online';
 launch.innerHTML='<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1q0-5 7-5t7 5v1M16 5a3 3 0 0 1 0 6m2 4q4 .7 4 5"/></svg></i><span>Multiplayer</span>';
 const fly=$('#fly');
 fly.before(launch);
 launch.onclick=open;
 if(!portable){
   const sync=()=>{launch.disabled=fly.disabled};
   new MutationObserver(sync).observe(fly,{attributes:true,attributeFilter:['disabled']});sync()
 }
 const badge=document.createElement('div');
 badge.id='onlineBadge';badge.hidden=true;badge.setAttribute('role','status');
 badge.innerHTML='<span></span><b dir="ltr"></b>';
 $('.hpCard').after(badge);
 let form=null,connecting=false,attempt=0,lastRoom=invitation;
 const current=()=>form&&modal.open&&form.isConnected;
 function close(){
   if(!current())return;
   const cancel=connecting;
   connecting=false;attempt++;form=null;modal.close();
   if(cancel)globalThis.Online?.cancel()
 }
 function note(message,warning=false){
   const el=$('#onlineMessage');
   el.textContent=message;el.classList.toggle('warning',warning)
 }
 function busy(on){
   connecting=on;
   $('#onlineFields').disabled=on;
   $('#onlineJoin').hidden=on;
   $('#onlineCancel').hidden=!on;
   form.setAttribute('aria-busy',String(on))
 }
 function status(message){
   if(current()&&connecting)note(message)
 }
 function error(message){
   if(!current()){
     if(!badge.hidden||modal.open||$('#hangar').hidden||portable)return;
     open();
     if(!current())return
   }
   busy(false);note(message||'Couldn’t connect. Please try again.',true);
   $('#onlineJoin').textContent='Try again';$('#onlineJoin').focus()
 }
 function open(){
   const room=$('#hangar');
   if(room.hidden||modal.open||cur||!badge.hidden||room.classList.contains('refitting')||globalThis.Studio?.shaping)return;
   if(portable){window.open('https://www.kevin-apps.com/sketchwings/#online','_blank','noopener');return}
   if(!blueprint){tip('Draw or choose a plane before joining multiplayer.');return}
   SFX.play('tap');
   showModal(`
     <button class="close" type="button" aria-label="Close multiplayer">${icon('close')}</button>
     <h2 id="onlineTitle"><span>Multiplayer</span></h2>
     <form id="onlineLobby" aria-labelledby="onlineTitle" novalidate>
       <p class="onlineIntro">Fly 5 v 5. AI pilots fill open spots.</p>
       <fieldset id="onlineFields">
         <div class="onlineLabel"><label for="onlineName">Pilot name</label><small>No account needed</small></div>
         <input id="onlineName" autocomplete="off" spellcheck="false" maxlength="16" dir="auto" placeholder="Enter a nickname" required>
         <div class="onlineModes" role="radiogroup" aria-label="Match type">
           <label><input type="radio" name="match" id="onlineQuick" checked><span>Quick match</span></label>
           <label><input type="radio" name="match" id="onlineFriends"><span>With friends</span></label>
         </div>
         <div id="onlineInvite" hidden>
           <div class="onlineLabel"><label for="onlineRoom">Room code</label><button type="button" id="onlineNew">New code</button></div>
           <div class="onlineShare">
             <input id="onlineRoom" maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="e.g. SKY42">
             <button type="button" id="onlineCopy">Copy link</button>
           </div>
           <p>Enter a friend’s code or share your own. Use 3–12 letters or digits.</p>
         </div>
       </fieldset>
       <p id="onlineMessage" role="status" aria-live="polite"></p>
       <button type="submit" class="action" id="onlineJoin">Join match</button>
       <button type="button" class="secondary" id="onlineCancel" hidden>Cancel</button>
       <p class="onlinePrivacy">PeerJS helps players connect. A direct connection can reveal your IP address to other players.</p>
     </form>`,close);
   form=$('#onlineLobby');connecting=false;
   $('.modalContent .close').onclick=$('#onlineCancel').onclick=close;
   const name=$('#onlineName'),code=$('#onlineRoom'),friends=$('#onlineFriends');
   const stored=read('nickname','');
   if(typeof stored==='string'&&nickname.test(clean(stored)))name.value=clean(stored);
   if(globalThis.PilotAccount?.name){name.value=PilotAccount.name;name.readOnly=true;$('.onlineLabel small').textContent='Registered pilot'}
   const mode=()=>{
     $('#onlineInvite').hidden=!friends.checked;
     $('#onlineJoin').textContent=friends.checked?'Join room':'Join match';
     note('')
   };
   $('#onlineQuick').onchange=friends.onchange=mode;
   if(lastRoom!==undefined){
     friends.checked=true;mode();
     if(roomCode.test(lastRoom))code.value=lastRoom;
     else note('That invitation needs a room code of 3–12 letters or digits.',true)
   }
   name.oninput=()=>note('');
   code.oninput=()=>{if(!/[a-z]/.test(code.value)){note('');return}
     const start=code.selectionStart,end=code.selectionEnd;
     code.value=code.value.toUpperCase();code.setSelectionRange(start,end);note('')
   };
   $('#onlineNew').onclick=()=>{
     const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
     code.value=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>letters[n%letters.length]).join('');
     code.select();note('')
   };
   function readRoom(){
     if(!friends.checked)return '';
     const id=code.value.trim().toUpperCase();
     if(roomCode.test(id))return id;
     note('Use 3–12 letters A–Z or digits 0–9 for your room code.',true);
     code.focus();return null
   }
   $('#onlineCopy').onclick=async()=>{
     const id=readRoom();if(!id)return;
     const link=new URL(location.pathname,location.origin);
     link.searchParams.set('room',id);
     const valid=()=>current()&&!connecting&&code.isConnected&&friends.checked&&code.value.trim().toUpperCase()===id;
     try{
       await navigator.clipboard.writeText(link.href);
       if(valid())note('Invite link copied.')
     }catch{
       if(valid()){code.select();note('Copy the selected room code and share it with friends.')}
     }
   };
   form.onsubmit=async e=>{
     e.preventDefault();if(connecting||!current())return;
     const player=globalThis.PilotAccount?.name||clean(name.value);
     if(!nickname.test(player)||!/[\p{L}\p{N}]/u.test(player)){
       note('Enter a name with 1–16 letters or numbers. Spaces, hyphens and underscores are allowed.',true);
       name.focus();return
     }
     const id=readRoom();if(id===null)return;
     name.value=player;save('nickname',player);
     const request=++attempt;
     busy(true);status('Connecting…');$('#onlineCancel').focus();
     try{await globalThis.Online.join(player,id)}
     catch{if(request===attempt&&connecting)error('Couldn’t connect. Check your internet connection and try again.')}
   };
   name.focus({preventScroll:true});name.select()
 }
 function count(n,offline=false){
   badge.classList.toggle('offline',offline);
   if(offline){badge.lastChild.textContent='Offline';globalThis.PilotAccount?.cancel()}
   const people=clamp(Math.round(Number(n)||1),1,10);
   const value=people+' pilot'+(people===1?'':'s')+' · '+(10-people)+' AI';
   if(badge.firstChild.textContent!==value)badge.firstChild.textContent=value
 }
 function playing(name,room){
   lastRoom=room||undefined;
   globalThis.PilotAccount?.begin(room);
   connecting=false;attempt++;
   if(current())modal.close();
   form=null;badge.title=name;
   badge.lastChild.textContent=roomCode.test(room||'')?room:'';
   badge.hidden=false;count(1)
 }
 function hide(){
   badge.hidden=true;badge.title='';badge.lastChild.textContent=''
 }
 if(!portable&&(location.hash==='#online'||invitation!==undefined))open();
 return {open,status,error,playing,count,hide}
})();
