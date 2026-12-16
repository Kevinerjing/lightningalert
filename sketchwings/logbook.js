/* Signed-in pilots load totals from their account. Guest flights stay local. */
(() => {
  'use strict';
  const key='sw.log.v1';
  const ranks=[
    [0,'Cadet'],[80,'Pilot'],[250,'Wing leader'],[550,'Captain'],
    [1000,'Squadron ace'],[1750,'Commander'],[2750,'Sky legend'],
    [4000,'Air marshal'],[5500,'Sky guardian'],[7500,'Storm rider'],
    [10000,'Thunder ace'],[13000,'Star pilot'],[16500,'Comet rider'],
    [20500,'Orbit chief'],[25000,'Nova ace'],[30000,'Sky sovereign']
  ];
  const count=v=>Number.isFinite(v)?Math.min(1e9,Math.max(0,Math.floor(v))):0;
  const num=n=>n.toLocaleString();
  const html=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const mode=d=>d==='rookie'?'Rookie':d==='ace'?'Ace':'Normal';
  const badges=[
    ['wings','First flight','Finish a flight','flights',1,'#6eddfa','#0a4972',
    '<path fill="currentColor" d="M7 24l17 4 3-8q3-6 6 0l3 8 17-4-5 8-12 3-4 7 5 3-7 1-7-1 5-3-4-7-12-3Z"/><path d="M30 22v14" stroke="#114868"/>'],
    ['craft','Inventor','Fly a custom sketch','designs',1,'#fdb18a','#a1393a',
    '<path d="M17 43l3-10 19-19 8 8-19 19Zm3-10 8 8m6-22 8 8M16 16l1 5 5 1-5 1-1 5-1-5-5-1 5-1Zm26 17v10m-5-5h10"/><path fill="currentColor" d="M17 43l2-5 3 3Z"/>'],
    ['loop','Loop master','Finish training','runs',1,'#7ee7bf','#116955',
    '<ellipse cx="29" cy="30" rx="12" ry="17" transform="rotate(-28 29 30)"/><path d="M10 42q9 2 31-18l-7-2 15-4-6 14-2-8M21 26q-1-4 2-6"/>'],
    ['trio','Triple star','Earn 3 training stars','stars',3,'#ffdb77','#994b20',
    '<path fill="currentColor" d="M30 12l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1ZM16 31l2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1ZM44 31l2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z"/>'],
    ['cup','Blue ribbon','Win a battle','wins',1,'#92b7ff','#343f8a',
    '<path d="M20 17h20q0 19-10 19T20 17Zm0 3h-7q0 10 9 10m18-10h7q0 10-9 10m-8 6v6m-6 2h12M25 22q0 4 2 6"/>'],
    ['pair','Wingmate','Get 4 assists','assists',4,'#bda1ff','#623c95',
    '<path fill="currentColor" d="M20 15l-8 20 8-5 8 5Zm20 8-8 20 8-5 8 5Z"/><path d="M16 36v6m5-8v5m17-22 1-4m5 7 4-2"/>'],
    ['bolt','Hat trick','3 downs in a battle','peak',3,'#ff9485','#8e3039',
    '<path fill="currentColor" d="M29 13h13L31 26h11L20 48l7-16H16Z"/><path d="M14 18h7m-10 6h6m21 17h7m-2-6h6"/>'],
    ['ace','Top flight','Win on Ace','elite',1,'#ffdc69','#284150',
    '<path d="M14 19l9 7 7-12 7 12 9-7-5 17H19Zm7 22h18m-13 4h8"/><path fill="currentColor" d="M30 25l3 5-3 3-3-3Z"/>'],
    ['route','Frequent flyer','Finish 10 flights','flights',10,'#98eafa','#155372',
    '<circle cx="30" cy="30" r="15"/><path d="M37 18l-3 16-12 8 4-16Z" fill="currentColor"/><path d="M30 12v4m0 28v4M12 30h4m28 0h4"/>'],
    ['squad','Regular','Play 10 battles','matches',10,'#ffce86','#8a4332',
    '<path d="M15 20l15 9 15-9m-30 9 15 9 15-9m-26 11 11 6 11-6" stroke-width="4"/>'],
    ['pencil','Test pilot','Fly custom sketches 10 times','designs',10,'#ffb9ef','#773b73',
    '<path d="M13 27l34-12-11 31-7-12-16-7 34-12-18 19-5 8v-10"/>'],
    ['rings','In the groove','Finish 10 training runs','runs',10,'#93ffca','#135c54',
    '<ellipse cx="23" cy="30" rx="9" ry="15"/><ellipse cx="37" cy="30" rx="9" ry="15"/><path d="M11 37l38-14-7-3"/>'],
    ['spark','Firestarter','Get 25 total downs','downs',25,'#ffbb80','#943442',
    '<path d="M30 47Q10 42 20 22l4 8q7-8 4-17 12 7 10 17l4-5q7 16-12 22Z"/><path fill="currentColor" d="M30 45q-9-3 1-14 8 11-1 14Z"/>'],
    ['link','Perfect pair','Get 20 assists','assists',20,'#a3dfff','#3a438e',
    '<path d="M26 26l8-8a7 7 0 0 1 10 10l-8 8M34 34l-8 8a7 7 0 0 1-10-10l8-8m0 12 12-12" stroke-width="4"/>'],
    ['gold','Podium pro','Win 10 battles','wins',10,'#ffe586','#88511b',
    '<path d="M17 15l8 14m18-14-8 14M26 15l4 7 4-7"/><circle cx="30" cy="36" r="11"/><path d="M27 34l4-3v10m-4 0h8"/>'],
    ['meteor','Meteor','6 downs in a battle','peak',6,'#ffa598','#702855',
    '<path d="M14 32l18-17m-10 15 21-16-12 18 14-9-13 19"/><circle cx="23" cy="37" r="9"/><path d="M19 36q0 5 5 5"/>'],
    ['veteran','Veteran','Finish 100 flights','flights',100,'#d4eaff','#384e7a',
    '<path d="M12 21l18 7 18-7-5 10-13 8-13-8Zm6 18 12 7 12-7M30 13l3 5-3 5-3-5Z"/>'],
    ['blueprint','Architect','Fly custom sketches 50 times','designs',50,'#88e6ff','#1d4a98',
    '<path d="M30 13l16 9v16l-16 9-16-9V22Zm0 34V31L14 22m16 9 16-9m-24-4 16 9v15"/>'],
    ['orbit','Orbit','Finish 50 training runs','runs',50,'#c8aaff','#483280',
    '<circle cx="30" cy="30" r="13"/><ellipse cx="30" cy="30" rx="21" ry="6" transform="rotate(-35 30 30)"/><circle cx="16" cy="17" r="2"/>'],
    ['century','Century','Get 100 total downs','downs',100,'#ffc488','#a33828',
    '<path d="M14 26l4-3v14m-4 0h8M25 27a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0Zm12 0a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0ZM23 17h14M24 43h12"/>'],
    ['rescue','Team hero','Get 100 assists','assists',100,'#89ffe6','#04605c',
    '<path d="M30 44L16 30C6 16 24 10 30 22c6-12 24-6 14 8Z"/><path d="M23 29h14m-7-7v14" stroke-width="4"/>'],
    ['diamond','Diamond ace','Win 10 battles on Ace','elite',10,'#8fefff','#423883',
    '<path d="M13 25l9-10h16l9 10-17 21ZM13 25h34M30 15l-7 10 7 21 7-21Z"/>'],
    ['sun','Sun king','Win 50 battles','wins',50,'#ffe284','#973e19',
    '<circle cx="30" cy="30" r="9" fill="currentColor"/><path d="M30 12v5m0 26v5M12 30h5m26 0h5M17 17l4 4m18 18 4 4m0-26-4 4M21 39l-4 4"/>'],
    ['nova','Supernova','Earn 30,000 XP','xp',30000,'#fff19e','#523570',
    '<path fill="currentColor" d="M30 10l4 15 14 5-14 4-4 15-4-15-14-4 14-5Z"/><path d="M17 17l4 4m18 18 4 4m0-26-4 4M21 39l-4 4"/>']
  ];
  function badge(item){
    const [, , , , ,edge,field,art]=item;
    return '<svg class="swBadge" aria-hidden="true" viewBox="0 0 60 60" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.35" stroke="currentColor" style="color:'+edge+'">'+
      '<path d="M30 2L54 11V29Q54 47 30 58Q6 47 6 29V11Z" fill="'+field+'"/>'+
      '<path d="M30 6L50 14V29Q50 44 30 54Q10 44 10 29V14Z" stroke-dasharray="1 3" stroke-width="1.35"/>'+art+'</svg>';
  }
  let localOnly=false;
  function loadLog(source){
    if(source===undefined)try{source=JSON.parse(localStorage.getItem(key))}catch{}
    const d=source&&typeof source==='object'?source:{};
    const o={};
    for(const k of ['xp','flights','matches','runs','stars','wins','downs','assists','peak','designs','elite'])o[k]=count(d[k]);
    o.recent=Array.isArray(d.recent)?d.recent.filter(f=>f&&typeof f==='object').slice(0,8):[];
    // Preserve the equipped badge under the original save key.
    o.unlocks=Array.isArray(d.unlocks)?badges.filter(a=>d.unlocks.includes(a[0])).map(a=>a[0]):[];
    o.patch=badges.find(a=>a[0]===d.patch&&(o[a[3]]>=a[4]||o.unlocks.includes(a[0])))?.[0]||'';
    return o;
  }
  let log=loadLog(),accountXP=null,redraw;
  // Old device logs have no owner. Preserve a snapshot for explicit recovery.
  let legacy=read('legacyBook',null);
  if(legacy===null){
    legacy=log.flights||best?{...log,recent:[],best:count(best)}:false;
    save('legacyBook',legacy)
  }
  const xp=()=>accountXP??log.xp;
  const earned=a=>log.unlocks.includes(a[0])||(a[3]==='xp'?xp():log[a[3]])>=a[4];
  function setAccount(profile){
    accountXP=profile?.xp??null;
    log=profile?loadLog({...profile.log,xp:accountXP}):loadLog();
    if(profile&&!log.patch)log.patch=badges.find(earned)?.[0]||'';
    best=count(profile?profile.log?.best:read('teamBest',0));
    updateBest(0);localOnly=false;
    refresh();
    if($('#swBook'))redraw?.()
  }
  const worn=()=>badges.find(a=>a[0]===log.patch&&earned(a));
  const rank=()=>ranks.findLastIndex(([minimum])=>xp()>=minimum);
  const credited=new WeakMap();
  function saveLog(){
    if(accountXP!==null)return;
    try{localStorage.setItem(key,JSON.stringify(log));localOnly=false}
    catch{localOnly=true}
  }
  function refresh(){
    const equipped=worn();
    const role=$('#myRole'),button=$('#best');
    if(role){
      role.textContent=globalThis.PilotAccount?.checking?'Loading…':ranks[rank()][1];
      const row=role.closest('.you');
      row.querySelector('.swBadge')?.remove();
      if(equipped)row.insertAdjacentHTML('beforeend',badge(equipped));
    }
    if(button){
      button.title='Pilot log · Best score '+$('#best b').textContent;
      button.setAttribute('aria-label',button.title);
      if($('#best i'))$('#best i').innerHTML=equipped?badge(equipped):icon('cup');
    }
  }
  function finish({sim,score,custom=false,planeName,training=false,stars,elapsed,assists}){
    if(credited.has(sim))return credited.get(sim);
    const oldRank=rank(),locked=badges.filter(a=>!earned(a));
    const won=!training&&sim.winner===0;
    const starsNow=training?Math.min(count(stars),3):0;
    const downs=training?0:count(sim.player.kills),help=training?0:count(assists);
    const gain=training?20+starsNow*10:
      (sim.goal<12?25:40)+(won?25:0)+downs*10+help*5+(sim.player.rescued?10:0)+(sim.difficulty==='ace'?15:0);
    // Project the result in this flight's summary while the account saves.
    if(accountXP===null)log.xp+=gain;
    else accountXP+=gain;
    log.flights++;
    if(custom)log.designs++;
    if(training){
      log.runs++;
      log.stars=Math.max(log.stars,starsNow);
    }else{
      log.matches++;
      log.downs+=downs;
      log.assists+=help;
      log.peak=Math.max(log.peak,downs);
      if(won){
        log.wins++;
        if(sim.difficulty==='ace')log.elite++;
      }
    }
    log.recent.unshift({
      plane:String(planeName||'My plane').slice(0,48),training:!!training,
      difficulty:sim.difficulty,goal:count(sim.goal),stars:starsNow,time:count(Math.round(elapsed*10)),
      score:count(score),result:won?'W':sim.winner===2?'D':'L',xp:gain
    });
    log.recent.length=Math.min(8,log.recent.length);
    const awards=locked.filter(earned);
    if(!log.patch&&awards.length)log.patch=awards[0][0];
    saveLog();
    if(training&&accountXP!==null)globalThis.PilotAccount?.training(starsNow,{custom,plane:log.recent[0].plane,time:log.recent[0].time});
    const [ ,title]=ranks[rank()];
    const reward=awards.length ? 'New '+(awards.length>1?'badges':'badge')+' · '+awards.map(a=>a[1]).join(', ') :
      (ranks[rank()+1]?num(ranks[rank()+1][0]-xp())+' XP to '+ranks[rank()+1][1]:'Top rank reached');
    const out='<div class="swReward">'+(awards.length?awards.map(badge).join(''):worn()?badge(worn()):'')+
      '<div><b>+'+num(gain)+' XP</b> · '+(rank()>oldRank?'Promoted to ':'')+title+'<small>'+(!training&&sim.player.rescued?'Safe landing +10 XP · ':'')+reward+'</small>'+
      (training&&accountXP!==null?'<small id="trainingSave" role="status">Saving training XP…</small>':'')+
      (localOnly?'<small>Storage full or unavailable. Progress is temporary.</small>':'')+'</div></div>';
    if(accountXP!==null)accountXP-=gain;
    refresh();
    credited.set(sim,out);
    return out;
  }
  function rankPanel(){
    const i=rank(),[start,name]=ranks[i],next=ranks[i+1];
    const fill=next?100*(xp()-start)/(next[0]-start):100;
    return '<div class="swRank">'+(worn()?badge(worn()):'<i>'+icon('cup')+'</i>')+
      '<div><div><strong>'+name+'</strong><span>'+num(xp())+' XP</span></div>'+
      '<div class="swBar"><span style="width:'+fill+'%"></span></div>'+
      '<small>'+(next?num(next[0]-xp())+' XP to '+next[1]:'Top rank reached')+'</small></div></div>';
  }
  function rankList(){
    const current=rank();
    return '<ol class="swRanks">'+ranks.map(([xp,title],i)=>
      '<li '+(i===current?'aria-current="step"':'')+'><span>'+(i<current?'✓':i+1)+'</span><strong>'+title+
      '</strong><small>'+(i===current?'Current · ':'')+num(xp)+' XP</small></li>'
    ).join('')+'</ol>';
  }
  function badgeList(){
    return '<div class="swBadges">'+badges.map(a=>{
      const [code,title,goal,k,n]=a,can=earned(a),active=can&&code===log.patch;
      return '<button data-badge="'+code+'" aria-pressed="'+active+'" '+(can?'':'disabled')+'>'+badge(a)+
        '<span><strong>'+title+'</strong><small>'+goal+'</small><em>'+(active?'✓ Wearing':can?'Wear badge':num(k==='xp'?xp():log[k])+' / '+num(n))+'</em></span></button>';
    }).join('')+'</div>';
  }
  function recent(){
    if(!log.recent.length)return '<div class="swEmpty"><i>'+icon('plane')+'</i>Finish a battle or a training flight to start your log.</div>';
    return '<div class="swRuns">'+log.recent.map(f=>{
      const clock=count(f.time),minutes=Math.floor(clock/600),
        time=minutes+':'+String(Math.floor(clock/10)%60).padStart(2,'0')+'.'+clock%10;
      const result=f.training?'★'.repeat(Math.min(3,count(f.stars))):f.result==='W'?'Win':f.result==='D'?'Draw':'Loss';
      if(f.archived)return '<div><strong>'+result+'</strong><span>Battle<small>'+
        html(new Date(Number(f.finished)).toLocaleDateString())+' · '+num(count(f.score))+' pts</small></span>'+
        (Number.isInteger(f.xp)?'<b>+'+num(count(f.xp))+' XP</b>':'')+'</div>';
      return '<div><strong>'+result+'</strong><span><bdi>'+html(f.plane)+'</bdi><small>'+
        (f.training?'Training · '+time:html(mode(f.difficulty))+' · '+num(count(f.score))+' pts')+'</small></span>'+
        '<b>+'+num(count(f.xp))+' XP</b></div>';
    }).join('')+'</div>';
  }
  function syncLabel(){
    const status=$('#swSync');
    if(!status)return;
    const account=globalThis.PilotAccount;
    status.textContent=account?.status||'Guest log · This browser only';
    const restore=$('#swRestore');
    restore.hidden=!(accountXP!==null&&legacy);
    if(!restore.hidden)restore.textContent='Review older log · Best '+num(count(legacy.best))
  }
  function statsHTML(){
    return [['Flights',log.flights],['Wins',log.wins],['Downs',log.downs],['Assists',log.assists],['Best',count(best)]].map(([s,n])=>'<div><b>'+num(n)+'</b>'+s+'</div>').join('')
  }
  function open(){
    if(globalThis.PilotAccount?.checking){
      const button=$('#best');
      if(button.disabled)return;
      button.disabled=true;
      PilotAccount.loaded.finally(()=>{button.disabled=false;if(!modal.open&&!PilotAccount.checking)open()});
      return
    }
    SFX.play('tap');
    const close=()=>modal.close();
    const panels=['Badges · '+badges.filter(earned).length+'/'+badges.length,'Ranks','Recent'];
    showModal('<button class="close" aria-label="Close">'+icon('close')+'</button><h2><span>Pilot log</span></h2>'+
      '<div id="swBook"><small id="swSync" role="status"></small><button id="swRestore" hidden></button><div id="swLevel">'+rankPanel()+'</div>'+
      '<div class="swStats">'+statsHTML()+'</div>'+
      '<div class="swTabs">'+panels.map((label,i)=>'<button data-page="'+i+'">'+label+'</button>').join('')+'</div>'+
      '<div id="swPage"></div><small id="swHint" role="status"></small></div>',close);
    $('.close').onclick=close;
    $('#swRestore').onclick=()=>PilotAccount.recover();
    syncLabel();
    let active=0;
    redraw=()=>{
      syncLabel();
      $('#swLevel').innerHTML=rankPanel();
      $('#swBook .swStats').innerHTML=statsHTML();
      $('#swBook [data-page="0"]').textContent='Badges · '+badges.filter(earned).length+'/'+badges.length;
      page(active)
    };
    function page(n,hint){
      active=n;
      $$('#swBook [data-page]').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
      $('#swPage').innerHTML=[badgeList,rankList,recent][n]();
      $('#swHint').textContent=localOnly?'Couldn’t save on this device. Progress is temporary.':
        hint||(n===2?(accountXP===null?'Your last 8 flights on this device.':'Your latest 8 recorded flights. Older battles may lack XP details.'):n===1?'Earn XP in training and battles to move up.':'Earn a badge, then tap it to show it on your team card and in multiplayer.');
      $$('#swPage [data-badge]').forEach(b=>b.onclick=()=>{
        const item=badges.find(a=>a[0]===b.dataset.badge);
        if(!item||!earned(item))return;
        SFX.play('tap');
        log.patch=item[0];saveLog();refresh();
        if(accountXP!==null)PilotAccount.wear(item[0]).catch(()=>{
          if($('#swHint')&&log.patch===item[0])$('#swHint').textContent='Badge could not sync. Tap it to retry.'
        });
        $('#swLevel').innerHTML=rankPanel();
        page(0,'Wearing '+item[1]+' · Visible in multiplayer.');
        $('[data-badge="'+item[0]+'"]').focus({preventScroll:true});
      });
    }
    $$('#swBook [data-page]').forEach((b,i)=>b.onclick=()=>{SFX.play('tap');page(i)});
    page(0);modal.scrollTop=0;
    globalThis.PilotAccount?.syncBook();
  }
  // Only known badge IDs travel with a plane. Artwork stays local.
  const catalog=new Map(badges.map(item=>[item[0],item]));
  const images=new Map();
  function badgeImage(code){
    const item=catalog.get(code);
    if(!item)return null;
    if(!images.has(code)){
      const image=new Image();
      const svg=badge(item).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" ');
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      images.set(code,image);
    }
    const image=images.get(code);
    return image.complete&&image.naturalWidth?image:null;
  }
  function badgeLabel(code){
    const item=catalog.get(code);
    return item?'<span role="img" aria-label="'+item[1]+'" title="'+item[1]+'" style="display:inline-flex;width:20px;height:20px;vertical-align:middle;margin-right:4px">'+badge(item)+'</span>':'';
  }
  window.PilotLog={open,finish,refresh,setAccount,syncLabel,
    get signedIn(){return accountXP!==null},
    get legacy(){return legacy},
    imported(){legacy=false;save('legacyBook',false)},
    badgeImage,badgeLabel,
    get level(){return rank()},
    rankName:level=>Number.isInteger(level)?ranks[level]?.[1]||'':'',
    get equipped(){return log.patch},
    badgeCode:code=>catalog.has(code)?code:''
  };
  $('#best').onclick=open;
  refresh();
})();

