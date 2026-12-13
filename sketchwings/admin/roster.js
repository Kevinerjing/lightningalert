(()=>{
 'use strict';
 const by=id=>document.getElementById(id);
 const groups=by('groups'),stats=by('stats'),status=by('status'),button=by('refresh');
 const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
 function clear(){groups.replaceChildren();stats.replaceChildren();by('note').hidden=true}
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
 let request;
 async function refresh(){
   if(request||document.hidden)return;
   const controller=request=new AbortController();
   const timer=setTimeout(()=>controller.abort(),8000);
   button.disabled=true;
   try{
     const response=await fetch('/sketchwings/api/admin/online',{cache:'no-store',signal:controller.signal});
     if(!response.ok){
       clear();status.textContent=response.status===403?'Admin access required. Sign in with your administrator account in the game, then return here.':'Player list unavailable. Retrying shortly.';
       return
     }
     const data=await response.json();
     if(!controller.signal.aborted)render(data);
   }catch{clear();status.textContent='Could not load players. Retrying shortly.'}
   finally{clearTimeout(timer);request=null;button.disabled=false}
 }
 button.onclick=refresh;
 document.addEventListener('visibilitychange',()=>{if(document.hidden){request?.abort();clear()}else refresh()});
 window.addEventListener('pagehide',()=>{request?.abort();clear()});
 window.addEventListener('pageshow',refresh);
 setInterval(refresh,10000);refresh()
})();
