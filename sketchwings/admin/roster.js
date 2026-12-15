(()=>{
 'use strict';
 const by=id=>document.getElementById(id);
 const groups=by('groups'),stats=by('stats'),status=by('status'),button=by('refresh');
 const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
 function address(ip){
   const label=el('small','IP address · '+(ip||'Unavailable'));
   label.className='address';label.dir='ltr';return label
 }
 function clear(){filter.hidden=true;by("pages").hidden=true;by("note").textContent=liveNote;groups.replaceChildren();stats.replaceChildren();by('note').hidden=true}
 function render({players,now,more}){
   clear();
   const rooms=new Map(),other=new Map();
   let flying=0;
   for(const p of players){
     const room=p.mode==='quick'||p.mode==='friends';
     const name=room?(p.mode==='quick'?'Quick Match #':'With Friends · ')+p.room:
       ({hangar:'Hangar',training:'Training',battle:'Solo battle'})[p.mode];
     const list=room?rooms:other;
     if(room)flying++;
     if(!list.has(name))list.set(name,[]);
     list.get(name).push(p);
   }
   for(const [count,label] of [[players.length,'Online'],[flying,'Multiplayer'],[rooms.size,'Rooms']]){
     const div=el('div',label);div.prepend(el('b',count));stats.append(div)
   }
   for(const [title,rows] of [...rooms,...other]){
     const section=el('section',''),heading=el('h2',title);
     heading.append(el('small',rows.length+' pilot'+(rows.length===1?'':'s')));section.append(heading);
     for(const p of rows){
       const row=el('article',''),name=el('strong',p.nickname);
       name.dir='auto';
       if(p.account&&p.account!==p.nickname)name.append(el('small','Account · '+p.account));
       name.append(address(p.ip));
       row.append(name,el('span',(p.host?'Host · ':'')+(p.account?'Signed in':'Guest')),
         el('small',Math.max(0,Math.floor((now-p.seen)/1000))+'s ago'));
       section.append(row)
     }
     groups.append(section)
   }
   status.textContent=(more?'Showing the first 500 entries. ':players.length?'':'No players online. ')+
     'Updated '+new Date(now).toLocaleTimeString()+' · Refreshes every 10 seconds';
   by('note').hidden=false;
 }
 const liveNote=by('note').textContent,filter=by('filter');
 let historyMode=false,request,next=null;
 const cursors=[null];
 const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
 const locationName=p=>p.mode==='friends'?'With Friends · '+p.room:p.mode==='quick'?'Quick Match #'+p.room:
   ({training:'Training',battle:'Solo battle',hangar:'Hangar'})[p.mode];
 function narrow(){
   const term=filter.value.trim().toLowerCase();
   let count=0;
   groups.querySelectorAll('details').forEach(row=>{
     row.hidden=!row.textContent.toLowerCase().includes(term);
     if(!row.hidden)count++;
   });
   status.textContent=count+' visits on page '+cursors.length+' · Last 30 days · Local time';
 }
 filter.oninput=narrow;
 function renderVisits({visits,next:cursor}){
   clear();next=cursor;
   const section=el('section','');
   for(const v of visits){
     const row=el('details',''),summary=el('summary',''),who=el('span',''),when=el('span','');
     const rooms=[...new Set(v.timeline.filter(p=>p.room).map(locationName))];
     who.append(el('strong',v.nickname),el('small',v.account?'Account · '+v.account:'Guest'),
       address(v.ip),el('small',rooms.join(', ')||locationName(v.timeline.at(-1))));
     const seconds=Math.floor((v.seen-v.started)/1000);
     when.append(el('small',date.format(v.started)),el('small','Last seen '+date.format(v.seen)),
       el('span',(v.active?'Online · ':'')+(seconds?Math.floor(seconds/60)+'m '+seconds%60+'s':'One update')));
     summary.append(who,when);
     const list=el('ol','');
     for(const p of v.timeline)list.append(el('li',date.format(p.time)+' · '+locationName(p)+(p.host?' · Host':'')+(p.nickname?' · '+p.nickname:'')));
     row.append(summary,list);section.append(row);
   }
   if(visits.length)groups.append(section);
   else groups.append(el('p','No visits recorded yet.'));
   filter.hidden=false;by('pages').hidden=!cursor&&cursors.length===1;
   by('newer').disabled=cursors.length===1;by('older').disabled=!cursor;
   by('note').hidden=false;
   by('note').textContent='Expand a visit to see up to 100 recent activity changes. Duration runs from first to last update. Each game tab, change of account or return after 65 seconds of inactivity starts a new visit.';
   narrow();
 }
 function renderGrowth({today,rows}){
   clear();status.textContent='UTC · First source per browser per day · Includes training and multiplayer. Counts start at rollout. A dash means no data.';
   for(let i=0;i<7;i++){
     const list=rows.filter(r=>r.stamp===today-i);
     const total=list.reduce((n,r)=>n+r.visits,0), active=list.reduce((n,r)=>n+r.plays,0);
     const section=el('section','');
     section.append(el('h2',new Date((today-i)*86400000).toISOString().slice(0,10)+' · '+(total?active+' active / '+total+' visitors · '+Math.round(100*active/total)+'%':'—')));
     for(const row of list)section.append(el('p',row.source+' · '+row.plays+' took off / '+row.visits+' visited'));
     groups.append(section);
   }
 }
 function switchPage(history){
   by('growth').setAttribute('aria-pressed',history==='growth');
   request?.abort();request=null;historyMode=history;clear();
   by('live').setAttribute('aria-pressed',!history);by('history').setAttribute('aria-pressed',history===true);
   document.querySelector('h1').textContent=history==='growth'?'Growth · 7 days':history?'Visit history':'Online players';
   filter.value='';status.textContent='Loading…';refresh()
 }
 by('growth').onclick=()=>switchPage('growth');
 by('live').onclick=()=>switchPage(false);
 by('history').onclick=()=>{cursors.length=1;switchPage(true)};
 by('older').onclick=()=>{if(next){cursors.push(next);switchPage(true)}};
 by('newer').onclick=()=>{if(cursors.length>1){cursors.pop();switchPage(true)}};
 async function refresh(){
   if(request||document.hidden)return;
   const controller=request=new AbortController();
   const timer=setTimeout(()=>controller.abort(),8000);
   button.disabled=true;
   try{
     const cursor=cursors.at(-1);
     const route=historyMode==='growth'?'growth':historyMode?'visits'+(cursor?'?before='+cursor:''):'online';
     const response=await fetch('/sketchwings/api/admin/'+route,{cache:'no-store',signal:controller.signal});
     if(controller!==request)return;
     if(!response.ok){
       clear();status.textContent=response.status===403?'Admin access required. Sign in with your administrator account in the game, then return here.':'Player list unavailable. Try Refresh.';
       return
     }
     const data=await response.json();
     if(controller===request&&!controller.signal.aborted)(historyMode==='growth'?renderGrowth:historyMode?renderVisits:render)(data);
   }catch{if(controller!==request)return;clear();status.textContent='Could not load players. Try Refresh.'}
   finally{clearTimeout(timer);if(request===controller){request=null;button.disabled=false}}
 }
 button.onclick=refresh;
 document.addEventListener('visibilitychange',()=>{if(document.hidden){request?.abort();clear()}else refresh()});
 window.addEventListener('pagehide',()=>{request?.abort();clear()});
 window.addEventListener('pageshow',refresh);
 setInterval(()=>{if(!historyMode)refresh()},10000);refresh()
})();
