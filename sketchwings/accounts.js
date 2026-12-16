// Accounts are optional. Guest play never depends on the account service.
globalThis.PilotAccount=(()=>{
 'use strict';
 const portable=document.documentElement.hasAttribute('data-portable');
 const apiBase='/sketchwings/api/';
 let checking=!portable;
 let profile=null,history=[],match=null,available=false,revision=0;
 const toolbar=document.createElement('div');
 toolbar.id='accountToolbar';
 toolbar.innerHTML='<button type="button" id="pilotLogin">Log in</button><button type="button" id="pilotSignup">Sign up</button><button type="button" id="pilotAccount" hidden>My account</button><button type="button" id="pilotLeaderboard">Leaderboard</button><span id="pilotIdentity"></span>';
 $('#hangar header').after(toolbar);
 const by=id=>document.getElementById(id);
 const close=()=>modal.close();
 async function api(route,body,signal){
   const r=await fetch(apiBase+route,{signal,keepalive:route==='book'||route==='finish'||route==='training'||route==='presence',method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   let data;try{data=await r.json()}catch{throw Error('Accounts are not available on this deployment yet. Guest play is available.')}
   if(!r.ok)throw Error(data.error||'Account service unavailable.');
   return data;
 }
 // A random per-page handle separates concurrent players and never appears in the roster.
 const tab=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
 let mode='hangar',hidden=false,previous='',lastSent=0;
 let sent='',playedDay=-1;
 const params=new URLSearchParams(location.search);
 const source=params.has('room')?'invite':params.get('utm_source')||'direct';
 function dailyID(day){
   try{
     const key='sw.day', value=localStorage.getItem(key)||'';
     if(value.startsWith(day+'.'))return value.slice(value.indexOf('.')+1);
     localStorage.setItem(key,day+'.'+tab);
   }catch{}
   return tab
 }
 window.addEventListener('sw-takeoff',()=>{playedDay=Math.floor(Date.now()/86400000);lastSent=0;presence()});
 function presence(next){
   if(next)mode=next;
   if(portable||!available)return;
   const data=hidden?{mode:'leave'}:globalThis.Online?.presence||{mode};
   const key=JSON.stringify([profile?.name,data]);
   if(key===previous&&Date.now()-lastSent<20000)return;
   previous=key;lastSent=Date.now();
   const day=Math.floor(Date.now()/86400000), play=playedDay===day, token=day+'.'+play;
   const growth=!hidden&&!document.hidden&&!navigator.webdriver&&!profile?.admin&&sent!==token?
      {id:dailyID(day),source,play}:undefined;
   api('presence',{tab,...data,growth}).then(()=>{if(growth)sent=token}).catch(()=>{});
 }
 if(!portable){
   setInterval(()=>{if(!hidden)presence()},5000);
   window.addEventListener('pagehide',()=>{hidden=true;presence()});
   window.addEventListener('pageshow',()=>{hidden=false;presence()});
   document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastSent=0;presence();if(!checking&&!match&&(!available||profile||by('swBook')))syncBook()}});
 }
 function toolbarState(){
   presence();
   by('pilotLogin').hidden=by('pilotSignup').hidden=!!profile;
   by('pilotAccount').hidden=!profile;
   by('pilotIdentity').textContent=checking?'Loading pilot…':profile?'Signed in: '+profile.name:available||portable?'Guest play available':'Account unavailable · Guest play';
   if(checking){
     by('best').setAttribute('aria-busy','true');
     $('#best b').textContent='…';
     by('best').title='Loading Pilot Log';
     by('best').setAttribute('aria-label','Loading Pilot Log')
   }else by('best').removeAttribute('aria-busy');
 }
 function publicLevel(){return profile?.pilotRank??PilotLog.level}
 function training(stars,detail){
   if(!profile)return;
   const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
   const name=profile.name;
   saving=api('training',{id,stars,name,...detail}).then(async()=>{
     await refresh();
     return 'Training XP saved';
   }).catch(e=>'XP not confirmed · '+e.message);
   queueMicrotask(()=>{
     const status=by('trainingSave');
     saving.then(text=>{if(status)status.textContent=text});
   });
 }
 async function refresh(){
   if(portable)return;
   const generation=++revision;
   try{
     const timeout=globalThis.AbortSignal?.timeout?.(12000);
     const d=await api('me',undefined,timeout);if(generation!==revision)return;
     if(d.pilot&&!d.pilot.log)throw Error('Incomplete Pilot Log');
     profile=d.pilot;if(profile)profile.admin=!!d.admin;history=d.history||[];available=true;
     checking=false;PilotLog.setAccount(profile);
   }catch{
     if(generation!==revision)return;
     if(checking){checking=false;PilotLog.setAccount(null)}
     available=false
   }
   toolbarState();PilotLog.syncLabel();
   return available
 }
 function show(title,content){
   if(portable){window.open('https://www.kevin-apps.com/sketchwings/','_blank','noopener');return false}
   showModal('<section class="pilotAccountPanel"><button type="button" class="close" aria-label="Close">'+icon('close')+'</button><h2><span>'+title+'</span></h2>'+content+'<p id="accountMessage" role="status" aria-live="polite"></p></section>',close);
   $('.pilotAccountPanel .close').onclick=close;return true;
 }
 function message(text){const el=by('accountMessage');if(el)el.textContent=text}
 function field(id,label,type='text',auto='off'){
   const max=auto==='new-password'?64:128;
   return '<label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" autocomplete="'+auto+'" required '+(type==='password'?'minlength="8" maxlength="'+max+'"':'minlength="3" maxlength="16" pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,15}"')+'>';
 }
 function wire(id,action){
   const form=by(id);if(!form)return;
   form.onsubmit=async e=>{
     e.preventDefault();const button=form.querySelector('button[type=submit]');if(button.disabled)return;
     button.disabled=true;message('');
     try{await action()}catch(e){if(form.isConnected)message(e.message)}finally{button.disabled=false}
   }
 }
 function auth(signup){
   if(!show(signup?'Create pilot account':'Log in','<p>Save your Pilot Log, badges, XP, rank and battle points across devices. No email needed.</p><form id="pilotAuth">'+field('pilotNameField','Pilot name','text','username')+field('pilotPassField',signup?'Password (8–64 characters)':'Password','password',signup?'new-password':'current-password')+(signup?field('pilotConfirmField','Confirm password','password','new-password')+'<p class="accountNote">Use a nickname, not your real name. Your pilot name and match stats are public. Use a unique password. Without email, lost passwords cannot be recovered.</p>':'')+'<button type="submit" class="action">'+(signup?'Create account':'Log in')+'</button></form><button type="button" class="secondary" id="accountSwitch">'+(signup?'Already registered? Log in':'New pilot? Sign up')+'</button>'))return;
   by('accountSwitch').onclick=()=>auth(!signup);
   wire('pilotAuth',async()=>{
     const form=by('pilotAuth'),name=by('pilotNameField').value.trim(),pass=by('pilotPassField').value;
     if(signup&&pass!==by('pilotConfirmField').value)throw Error('Passwords do not match.');
     await api(signup?'signup':'login',{name,pass});await refresh();
     if(!profile)throw Error('Signed-in session could not be confirmed.');
     if(form.isConnected)account();
   });
   if(!available)message('Account service may be unavailable. Guest play is always available.');
 }
 function cell(row,value,tag='td'){const c=document.createElement(tag);c.textContent=String(value);row.append(c)}
 function table(target,headers,rows){
   const t=document.createElement('table'),head=t.createTHead().insertRow();
   for(const h of headers)cell(head,h,'th');
   const body=t.createTBody();for(const values of rows){const r=body.insertRow();for(const value of values)cell(r,value)}
   target.replaceChildren(t);
 }
 async function leaderboard(){
   if(!show('Global leaderboard','<p>Battle, Quick Match and With Friends · 100 points per kill + 50 per assist + 250 per win. Ties share a place. Pilot rank comes from account XP.</p><label>Team size <select id="rankingMode"><option value="">All modes</option><option value="1">1v1</option><option value="2">2v2</option><option value="3">3v3</option><option value="4">4v4</option><option value="5">5v5</option></select></label><div id="pilotRanking" class="accountTable">Loading…</div><button type="button" class="secondary" id="leaderClose">Close</button>'))return;
   const target=by('pilotRanking'),filter=by('rankingMode');by('leaderClose').onclick=close;
   let request=0;
   const update=async()=>{
     const n=++request,value=filter.value;target.textContent='Loading…';
     try{
       await saving;await ready;const d=await api('leaderboard'+(value?'?teamSize='+value:''));if(!target.isConnected||n!==request)return;
       if(!d.players.length){target.textContent='No completed matches in this mode yet.';return}
       table(target,['Place','Pilot','Pilot rank','Points'],d.players.map(p=>[p.rank,p.name,PilotLog.rankName(p.pilotRank)||'Cadet',p.points]));
     }catch(e){if(target.isConnected&&n===request)target.textContent=e.message}
   };
   filter.onchange=update;await update();
 }
 function account(){
   if(!profile){auth(false);return}
   if(!show('My pilot account','<p id="accountName"></p><div id="accountStats" class="accountStats"></div><p class="accountNote">Battle, Quick Match and With Friends count after 15 seconds of play. Finish the match to save points and XP. Training earns XP only. Scores are casual and client-reported. Aircraft drawings remain on this device.</p><button type="button" class="secondary" id="recoverLog" hidden>Restore badges and best from this browser</button><h3>Recent matches</h3><div id="accountHistory" class="accountTable"></div><button type="button" class="secondary" id="accountAdmin" hidden>Admin · Online players</button><button type="button" class="secondary" id="accountBoard">Leaderboard</button><button type="button" class="secondary" id="accountPassword">Change password</button><button type="button" class="secondary" id="accountLogout">Log out</button><button type="button" class="secondary" id="accountDelete">Delete account</button>'))return;
   const render=()=>{
     if(!profile||!by('accountStats'))return;
     by('recoverLog').hidden=!PilotLog.legacy;
     by('accountAdmin').hidden=!profile.admin;
     by('accountName').textContent=profile.name+' · '+PilotLog.rankName(publicLevel())+' · '+profile.xp.toLocaleString()+' XP';
     const values=[['Global rank',profile.rank?'#'+profile.rank:'Unranked'],['Wins',profile.wins],['Points',profile.points],['Kills',profile.kills],['Matches',profile.matches],['Win rate',profile.matches?Math.round(profile.wins/profile.matches*100)+'%':'—']];
     by('accountStats').replaceChildren(...values.map(([label,value])=>{const el=document.createElement('div'),b=document.createElement('b');b.textContent=value;el.append(b,document.createTextNode(label));return el}));
     const target=by('accountHistory');
     if(history.length)table(target,['Date','Result','Kills','Points'],history.map(m=>[new Date(m.finished).toLocaleDateString(),m.outcome===1?'Win':m.outcome===0?'Draw':'Loss',m.kills,m.points]));
     else target.textContent='No recorded matches yet.';
   };render();refresh().then(render);
   by('recoverLog').onclick=recover;
   by('accountAdmin').onclick=()=>location.assign('/sketchwings/admin/');
   by('accountBoard').onclick=leaderboard;
   by('accountPassword').onclick=()=>manage(false);
   by('accountDelete').onclick=()=>manage(true);
   by('accountLogout').onclick=async()=>{try{await api('logout',{});profile=null;history=[];match=null;++revision;PilotLog.setAccount(null);toolbarState();close()}catch(e){message(e.message)}};
 }
 function recover(){
     if(!profile||!PilotLog.legacy)return;
     const {xp,recent,...legacy}=PilotLog.legacy,name=profile.name;
     if(!show('Restore Pilot Log','<p id="mergeInfo"></p><p>Only import your own log. This keeps the higher totals and restores your equipped badge. Account XP, rank and leaderboard points stay unchanged.</p><button id="mergeBook" class="action">Restore badges and best</button><button id="backBook" class="secondary">Cancel</button>'))return;
     by('mergeInfo').textContent='Merge this browser’s old log ('+legacy.flights+' flights, best '+legacy.best.toLocaleString()+') into '+name+'?';
     by('backBook').onclick=account;
     by('mergeBook').onclick=async event=>{
       const button=event.currentTarget;button.disabled=true;
       try{
         await api('book',{name,patch:legacy.patch||'',legacy});
         const fetched=await refresh();
         if(!fetched||profile?.name!==name||profile.log.best<legacy.best||profile.log.flights<legacy.flights)
           throw Error('Could not verify the restored log. Try again.');
         PilotLog.imported();
         if(button.isConnected){account();message('Pilot Log restored.')}
       }catch(e){button.disabled=false;message(e.message)}
     }
   };
 function manage(remove){
   if(!show(remove?'Delete account':'Change password','<p>'+(remove?'This permanently removes your account, public rank and online match history. Local aircraft are not deleted.':'Changing your password signs out other devices.')+'</p><form id="accountManage">'+field('managePass','Current password','password','current-password')+(remove?'<label><input id="deleteConfirm" type="checkbox" required> I understand this cannot be undone.</label>':field('manageNext','New password (8–64 characters)','password','new-password')+field('manageConfirm','Confirm new password','password','new-password'))+'<button class="action" type="submit">'+(remove?'Permanently delete':'Save password')+'</button></form><button type="button" class="secondary" id="manageBack">Back</button>'))return;
   by('manageBack').onclick=account;
   wire('accountManage',async()=>{
     const pass=by('managePass').value,next=remove?undefined:by('manageNext').value;
     if(!remove&&next!==by('manageConfirm').value)throw Error('Passwords do not match.');
     await api(remove?'delete':'password',{pass,next});match=null;await refresh();
     if(remove)close();else account()
   });
 }
 // Capture the session at launch, including games started during initial sign-in.
 const ready=refresh();
 let saving=Promise.resolve();
 function begin(){
   if(portable)return;
   match=ready.then(async()=>{
     if(!available)return {error:'Account service unavailable.'};
     if(!profile)return {error:'Guest flight · Sign in before playing to earn points.'};
     const name=profile.name;
     try{return {name,id:(await api('start',{})).id}}
     catch(e){return {error:'Points and XP not saved · '+e.message}}
   });
 }
 function cancel(){match=null}
 function finish(sim,status,assists=0,custom=false,plane){
   const ticket=match;match=null;
   if(!ticket)return;
   const result={rescue:!!sim.player.rescued,custom,plane,time:Math.round(sim.time*10),kills:sim.player.kills,assists,goal:sim.goal,teamSize:sim.teamSize??5,difficulty:sim.difficulty,outcome:sim.winner===0?1:sim.winner===2?0:-1};
   status.textContent='Saving points and XP…';
   saving=(async()=>{
     const entry=await ticket;
     if(entry.error){status.textContent=entry.error;return}
     if(profile?.name!==entry.name){status.textContent='Points and XP not saved · Session changed.';return}
     const {points,xp}=await api('finish',{id:entry.id,...result});
     status.textContent='Leaderboard · +'+points+' points and +'+xp+' XP saved';
     await refresh();
   })().catch(e=>{status.textContent='Points and XP not saved · '+e.message});
   return saving;
 }
 by('pilotLogin').onclick=()=>auth(false);by('pilotSignup').onclick=()=>auth(true);
 by('pilotAccount').onclick=account;by('pilotLeaderboard').onclick=leaderboard;
 toolbarState();
 let pending=Promise.resolve();
 function wear(patch){
   const name=profile.name;
   ++revision;
   pending=pending.catch(()=>{}).then(()=>api('book',{name,patch}));
   return pending
 }
 function syncBook(){
   if(portable)return;
   return Promise.allSettled([pending,saving]).then(refresh)
 }
 return {presence,training,wear,syncBook,recover,loaded:ready,
   get checking(){return checking},
   get status(){
     if(checking)return 'Loading Pilot Log…';
     if(portable)return 'Guest log · This browser only';
     if(!available)return 'Account sync unavailable · Reopen to retry';
     return profile?'Account · '+profile.name:'Guest log · This browser only'
   },
   get level(){return publicLevel()},get name(){return profile?.name||''},begin,cancel,finish,refresh};
})();
