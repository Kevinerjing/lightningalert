// Accounts are optional. Guest play never depends on the account service.
globalThis.PilotAccount=(()=>{
 'use strict';
 const portable=document.documentElement.hasAttribute('data-portable');
 const apiBase='/sketchwings/api/';
 let profile=null,history=[],match=null,available=false,revision=0;
 const toolbar=document.createElement('div');
 toolbar.id='accountToolbar';
 toolbar.innerHTML='<button type="button" id="pilotLogin">Log in</button><button type="button" id="pilotSignup">Sign up</button><button type="button" id="pilotAccount" hidden>My account</button><button type="button" id="pilotLeaderboard">Leaderboard</button><span id="pilotIdentity"></span>';
 $('#hangar header').after(toolbar);
 const by=id=>document.getElementById(id);
 const close=()=>modal.close();
 async function api(route,body){
   const r=await fetch(apiBase+route,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   let data;try{data=await r.json()}catch{throw Error('Accounts are not available on this deployment yet. Guest play is available.')}
   if(!r.ok)throw Error(data.error||'Account service unavailable.');
   return data;
 }
 function toolbarState(){
   by('pilotLogin').hidden=by('pilotSignup').hidden=!!profile;
   by('pilotAccount').hidden=!profile;
   by('pilotIdentity').textContent=profile?'Signed in: '+profile.name:'Guest play available';
 }
 async function refresh(){
   if(portable)return;
   const generation=++revision;
   try{
     const d=await api('me');if(generation!==revision)return;
     profile=d.pilot;history=d.history||[];available=true;
   }catch{if(generation!==revision)return;available=false;profile=null;history=[]}
   toolbarState();
 }
 function show(title,content){
   if(portable){window.open('https://www.kevin-apps.com/sketchwings/','_blank','noopener');return false}
   showModal('<section class="pilotAccountPanel"><button type="button" class="close" aria-label="Close">'+icon('close')+'</button><h2><span>'+title+'</span></h2>'+content+'<p id="accountMessage" role="status" aria-live="polite"></p></section>',close);
   $('.pilotAccountPanel .close').onclick=close;return true;
 }
 function message(text){const el=by('accountMessage');if(el)el.textContent=text}
 function field(id,label,type='text',auto='off'){
   return '<label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" autocomplete="'+auto+'" required '+(type==='password'?'minlength="12" maxlength="128"':'minlength="3" maxlength="16" pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,15}"')+'>';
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
   if(!show(signup?'Create pilot account':'Log in','<p>Save your Quick Match career across devices. No email needed.</p><form id="pilotAuth">'+field('pilotNameField','Pilot name','text','username')+field('pilotPassField','Password (12–128 characters)','password',signup?'new-password':'current-password')+(signup?field('pilotConfirmField','Confirm password','password','new-password')+'<p class="accountNote">Use a nickname, not your real name. Your pilot name and match stats are public. Use a unique password. Without email, lost passwords cannot be recovered.</p>':'')+'<button type="submit" class="action">'+(signup?'Create account':'Log in')+'</button></form><button type="button" class="secondary" id="accountSwitch">'+(signup?'Already registered? Log in':'New pilot? Sign up')+'</button>'))return;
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
   if(!show('Global leaderboard','<p>Community Quick Match rankings · casual, not cheat-verified. Registered players only.</p><div id="pilotRanking" class="accountTable">Loading…</div><button type="button" class="secondary" id="leaderClose">Close</button>'))return;
   const target=by('pilotRanking');by('leaderClose').onclick=close;
   try{
     const d=await api('leaderboard');if(!target.isConnected)return;
     if(!d.players.length){target.textContent='No completed matches yet. Be the first pilot!';return}
     table(target,['Rank','Pilot','Points','Kills','Wins','Matches'],d.players.map((p,i)=>[i+1,p.name,p.points,p.kills,p.wins,p.matches]));
   }catch(e){if(target.isConnected)target.textContent=e.message}
 }
 function account(){
   if(!profile){auth(false);return}
   if(!show('My pilot account','<p id="accountName"></p><div id="accountStats" class="accountStats"></div><p class="accountNote">Your global career records completed Quick Matches only. Scores are casual and client-reported. Aircraft drawings remain on this device.</p><h3>Recent matches</h3><div id="accountHistory" class="accountTable"></div><button type="button" class="secondary" id="accountBoard">Leaderboard</button><button type="button" class="secondary" id="accountPassword">Change password</button><button type="button" class="secondary" id="accountLogout">Log out</button><button type="button" class="secondary" id="accountDelete">Delete account</button>'))return;
   const render=()=>{
     if(!profile||!by('accountStats'))return;
     by('accountName').textContent=profile.name;
     const values=[['Global rank',profile.rank?'#'+profile.rank:'Unranked'],['Wins',profile.wins],['Points',profile.points],['Kills',profile.kills],['Matches',profile.matches],['Win rate',profile.matches?Math.round(profile.wins/profile.matches*100)+'%':'—']];
     by('accountStats').replaceChildren(...values.map(([label,value])=>{const el=document.createElement('div'),b=document.createElement('b');b.textContent=value;el.append(b,document.createTextNode(label));return el}));
     const target=by('accountHistory');
     if(history.length)table(target,['Date','Result','Kills','Points'],history.map(m=>[new Date(m.finished).toLocaleDateString(),m.outcome===1?'Win':m.outcome===0?'Draw':'Loss',m.kills,m.points]));
     else target.textContent='No recorded matches yet.';
   };render();refresh().then(render);
   by('accountBoard').onclick=leaderboard;
   by('accountPassword').onclick=()=>manage(false);
   by('accountDelete').onclick=()=>manage(true);
   by('accountLogout').onclick=async()=>{try{await api('logout',{});profile=null;history=[];match=null;++revision;toolbarState();close()}catch(e){message(e.message)}};
 }
 function manage(remove){
   if(!show(remove?'Delete account':'Change password','<p>'+(remove?'This permanently removes your account, public rank and online match history. Local aircraft are not deleted.':'Changing your password signs out other devices.')+'</p><form id="accountManage">'+field('managePass','Current password','password','current-password')+(remove?'<label><input id="deleteConfirm" type="checkbox" required> I understand this cannot be undone.</label>':field('manageNext','New password','password','new-password')+field('manageConfirm','Confirm new password','password','new-password'))+'<button class="action" type="submit">'+(remove?'Permanently delete':'Save password')+'</button></form><button type="button" class="secondary" id="manageBack">Back</button>'))return;
   by('manageBack').onclick=account;
   wire('accountManage',async()=>{
     const pass=by('managePass').value,next=remove?undefined:by('manageNext').value;
     if(!remove&&next!==by('manageConfirm').value)throw Error('Passwords do not match.');
     await api(remove?'delete':'password',{pass,next});match=null;await refresh();
     if(remove)close();else account()
   });
 }
 function begin(room){
   match=null;if(room||!profile||!available)return;
   // Never hold up flight on the network. Match tickets are single-use.
   const entry={name:profile.name,id:api('start',{}).then(d=>d.id).catch(()=>null)};
   match=entry;
 }
 function cancel(){match=null}
 async function finish(sim){
   const entry=match;match=null;
   if(!entry||!profile||profile.name!==entry.name)return;
   const id=await entry.id;if(!id)return;
   try{await api('finish',{id,kills:sim.player.kills,outcome:sim.winner===0?1:sim.winner===2?0:-1});await refresh()}
   catch(e){console.warn('Pilot career result not saved:',e.message)}
 }
 by('pilotLogin').onclick=()=>auth(false);by('pilotSignup').onclick=()=>auth(true);
 by('pilotAccount').onclick=account;by('pilotLeaderboard').onclick=leaderboard;
 toolbarState();refresh();
 return {get name(){return profile?.name||''},begin,cancel,finish,refresh};
})();
