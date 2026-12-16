// Only Browse rooms polls the directory. Peer connections start on submit.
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
 const lock=document.createElement('button');
 lock.id='roomLock';lock.type='button';lock.hidden=true;
 lock.onpointerdown=e=>e.stopPropagation();
 lock.onclick=e=>{e.stopPropagation();Online.toggleLock();lock.blur()};
 badge.firstChild.after(lock);
 function host(enabled,pin,label){
   lock.hidden=!enabled;
   if(!enabled)return;
   lock.textContent=pin?'Unlock':'Lock room';
   lock.setAttribute('aria-pressed',String(!!pin));
   badge.lastChild.textContent=pin?'Invite '+pin:label;
 }
 $('.hpCard').after(badge);
 let form=null,connecting=false,attempt=0,lastRoom=invitation;
 const current=()=>form&&modal.open&&form.isConnected;
 function close(){
   if(!current())return;
   const cancel=connecting;
   stopPolling();connecting=false;attempt++;form=null;modal.close();
   if(cancel)globalThis.Online?.cancel()
 }
 function note(message,warning=false){
   const el=$('#onlineMessage');
   el.textContent=message;el.classList.toggle('warning',warning)
 }
 function busy(on){
   connecting=on;
   $('#onlineFields').disabled=on;
   $('#onlineJoin').hidden=on||$('#onlineBrowse').checked;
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
   $('#onlineJoin').textContent='Try again';($('#onlineBrowse').checked?$('#roomPin'):$('#onlineJoin')).focus()
 }
 let poll;
 function stopPolling(){clearInterval(poll)}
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
       <p class="onlineIntro">Choose 1v1 to 5v5. AI pilots fill open spots. Rooms start public.</p>
       <fieldset id="onlineFields">
         <div class="onlineLabel"><label for="onlineName">Pilot name</label><small>No account needed</small></div>
         <input id="onlineName" autocomplete="off" spellcheck="false" maxlength="16" dir="auto" placeholder="Enter a nickname" required>
         <div class="onlineModes" role="radiogroup" aria-label="Match type">
           <label><input type="radio" name="match" id="onlineQuick" checked><span>Quick match</span></label>
           <label><input type="radio" name="match" id="onlineFriends"><span>With friends</span></label>
           <label><input type="radio" name="match" id="onlineBrowse"><span>Browse rooms</span></label>
         </div>
         <label id="teamSizeLabel"><small>Team size · Host sets size for an existing room</small><select id="onlineTeamSize" aria-label="Team size"><option value="1">1v1</option><option value="2">2v2</option><option value="3">3v3</option><option value="4">4v4</option><option value="5">5v5</option></select></label>
         <div id="directory" hidden>
           <div class="onlineLabel"><small>Live rooms · Updates every 5s</small><button id="refreshRooms" type="button">Refresh</button></div>
           <div id="roomRows"></div>
           <section id="lobbyChat">
             <div class="onlineLabel"><strong>Lobby chat</strong><button type="button" id="muteChat">Mute</button></div>
             <div id="chatBody">
               <small>Public · Last 5 minutes · Keep personal details and invite codes private.</small>
               <div id="chatLines" role="log" aria-label="Public lobby messages"></div>
               <div id="chatCompose" class="onlineShare" hidden>
                 <input id="chatInput" maxlength="120" aria-label="Lobby message" placeholder="Message everyone…">
                 <button type="button" id="chatSend">Send</button>
               </div>
               <small id="chatStatus" role="status"></small>
             </div>
           </section>
         </div>
         <div id="onlineInvite" hidden>
           <div class="onlineLabel"><label for="onlineRoom">Room code</label><button type="button" id="onlineNew">New code</button></div>
           <div class="onlineShare">
             <input id="onlineRoom" maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="e.g. SKY42">
             <button type="button" id="onlineCopy">Copy link</button>
           </div>
           <p>Enter a friend’s code or share your own. Use 3–12 letters or digits.</p>
         </div>
         <label id="pinLabel" hidden><small>Invite code for locked rooms</small>
           <input id="roomPin" maxlength="6" autocomplete="off" spellcheck="false" placeholder="Only if locked">
         </label>
       </fieldset>
       <p id="onlineMessage" role="status" aria-live="polite"></p>
       <button type="submit" class="action" id="onlineJoin">Join match</button>
       <button type="button" class="secondary" id="onlineCancel" hidden>Cancel</button>
       <p class="onlinePrivacy">Admins can view 30 days of visits, pilot names and rooms. PeerJS helps players connect. A direct connection can reveal your IP address to other players.</p>
     </form>`,close);
   form=$('#onlineLobby');connecting=false;
   $('.modalContent .close').onclick=$('#onlineCancel').onclick=close;
   const name=$('#onlineName'),code=$('#onlineRoom'),friends=$('#onlineFriends');
   const stored=read('nickname','');
   if(typeof stored==='string'&&nickname.test(clean(stored)))name.value=clean(stored);
   if(globalThis.PilotAccount?.name){name.value=PilotAccount.name;name.readOnly=true;$('.onlineLabel small').textContent='Registered pilot'}
   const browse=$('#onlineBrowse'),rows=$('#roomRows'),pin=$('#roomPin');
   let selected=null,pending=false,previous='';
   const size=$('#onlineTeamSize');size.value=String(read('onlineTeamSize',read('teamSize',5)));if(!size.value)size.value='5';
   const lines=$('#chatLines'),input=$('#chatInput'),send=$('#chatSend'),chatStatus=$('#chatStatus');
   const mute=$('#muteChat'),chatBody=$('#chatBody');
   let lastChat='';
   function setMuted(value){
     chatBody.hidden=value;mute.textContent=value?'Unmute':'Mute';
     if(value){lines.replaceChildren();lastChat=''}
   }
   setMuted(read('muteLobby',false)===true);
   mute.onclick=()=>{setMuted(!chatBody.hidden);save('muteLobby',chatBody.hidden);if(!chatBody.hidden)refresh()};
   function showChat(messages){
     if(chatBody.hidden)return;
     const signed=!!globalThis.PilotAccount?.name;
     $('#chatCompose').hidden=!signed;
     if(!signed)chatStatus.textContent='Log in from the hangar to send messages.';
     else if(chatStatus.textContent.startsWith('Log in'))chatStatus.textContent='';
     const key=JSON.stringify(messages);
     if(key===lastChat)return;
     const bottom=!lastChat||lines.scrollHeight-lines.scrollTop-lines.clientHeight<12;
     lastChat=key;lines.replaceChildren();
     if(!messages.length)lines.textContent='No messages yet.';
     for(const m of messages){
       const line=document.createElement('div'),author=document.createElement('b');
       author.textContent=m.name+'  ';line.append(author,document.createTextNode(m.message));lines.append(line)
     }
     if(bottom)lines.scrollTop=lines.scrollHeight
   }
   input.onkeydown=e=>{
     if(e.key==='Enter'&&!e.isComposing){e.preventDefault();send.click()}
   };
   send.onclick=async()=>{
     const message=input.value.trim();if(!message||send.disabled)return;
     send.disabled=true;
     try{
       const r=await fetch('/sketchwings/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify({message}),signal:AbortSignal.timeout(8000)});
       const result=await r.json();
       if(!r.ok){chatStatus.textContent=result.error||'Could not send.';return}
       if(input.value.trim()===message)input.value='';
       chatStatus.textContent='';lastChat='';if(input.isConnected){input.focus();refresh()}
     }catch{chatStatus.textContent='Could not send. Check your connection.'}
     finally{send.disabled=false}
   };
   async function refresh(){
     if(!browse.isConnected)return;
     if(!current()){stopPolling();return}
     if(pending||connecting||!browse.checked||document.hidden)return;
     pending=true;
     try{
       const response=await fetch('/sketchwings/api/rooms',{cache:'no-store',signal:AbortSignal.timeout(8000)});
       const {rooms,messages=[]}=await response.json();
       if(!response.ok||!Array.isArray(rooms))throw Error();
       if(!browse.isConnected||!browse.checked||connecting)return;
       showChat(messages);
       const key=JSON.stringify(rooms);
       if(key===previous)return;
       previous=key;
       const top=rows.scrollTop;
       rows.replaceChildren();
       if(!rooms.length)rows.textContent='No live rooms yet. Start a quick match or create a room with friends.';
       for(const r of rooms){
         const row=document.createElement('div'),label=document.createElement('div');
         const title=document.createElement('strong'),info=document.createElement('small'),button=document.createElement('button');
         const n=[1,2,3,4,5].includes(r.teamSize)?r.teamSize:5,capacity=n*2;
         title.textContent=(r.mode==='quick'?'Quick ':'Room ')+r.room+' · '+n+'v'+n+' · '+r.name;
         info.textContent=r.players+'/'+capacity+' pilots · '+(r.players>=capacity?'Full':r.locked?'Locked':'Open');
         label.append(title,info);row.append(label,button);rows.append(row);
         button.type='button';button.disabled=r.players>=capacity;
         button.textContent=button.disabled?'Full':r.locked?'Enter code':'Join';
         button.onclick=()=>{
           if(r.locked&&!pin.value.trim()){note('Enter the host’s invite code below, then select this room again.');pin.focus();return}
           selected=r;form.requestSubmit();selected=null
         }
       }
       rows.scrollTop=top
     }catch{
       lines.replaceChildren();lastChat='';previous='';rows.textContent='Room list unavailable. Retry or use Quick match.'
     }finally{pending=false}
   }
   $('#refreshRooms').onclick=refresh;
   const mode=()=>{
     stopPolling();
     $('#directory').hidden=!browse.checked;$('#teamSizeLabel').hidden=browse.checked;
     $('#pinLabel').hidden=!(friends.checked||browse.checked);
     if(browse.checked){if(!rows.childNodes.length)rows.textContent='Looking for rooms…';refresh();poll=setInterval(refresh,5000)}
     $('#onlineJoin').hidden=browse.checked;
     $('#onlineInvite').hidden=!friends.checked;
     $('#onlineJoin').textContent=friends.checked?'Join room':'Join match';
     note('')
   };
   $('#onlineQuick').onchange=friends.onchange=browse.onchange=mode;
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
     const target=selected;
     if(browse.checked&&!target){note('Choose a room from the list.');return}
     const id=target?(target.mode==='friends'?target.room:''):readRoom();if(id===null)return;
     const options={target:target?.seed,index:target?.mode==='quick'?Number(String(target.room).split('-').at(-1)):1,
       teamSize:target?.teamSize??Number(size.value),
       pin:friends.checked||target?.locked?pin.value.trim().toUpperCase():''};
     name.value=player;save('nickname',player);save('onlineTeamSize',Number(size.value));
     const request=++attempt;
     busy(true);status('Connecting…');$('#onlineCancel').focus();
     try{await globalThis.Online.join(player,id,options)}
     catch{if(request===attempt&&connecting)error('Couldn’t connect. Check your internet connection and try again.')}
   };
   name.focus({preventScroll:true});name.select()
 }
 function count(n,offline=false,capacity=10){
   badge.classList.toggle('offline',offline);
   if(offline)badge.lastChild.textContent='Offline';
   const people=clamp(Math.round(Number(n)||1),1,capacity);
   const value=people+' pilot'+(people===1?'':'s')+' · '+(capacity-people)+' AI';
   if(badge.firstChild.textContent!==value)badge.firstChild.textContent=value
 }
 function playing(name,room){
   stopPolling();lastRoom=room||undefined;
   connecting=false;attempt++;
   if(current())modal.close();
   form=null;badge.title=name;
   badge.lastChild.textContent=roomCode.test(room||'')?room:'';
   badge.hidden=false;count(1)
 }
 function hide(){
   lock.hidden=true;badge.hidden=true;badge.title='';badge.lastChild.textContent=''
 }
 if(!portable&&(location.hash==='#online'||invitation!==undefined))open();
 return {host,open,status,error,playing,count,hide}
})();
