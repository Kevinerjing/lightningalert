/* Personal flight log. Patch criteria are calculated from saved totals so a
   result, its XP and any unlocks are committed in one small local write. */
(() => {
  'use strict';
  const key='sw.log.v1';
  const ranks=[
    [0,'Cadet'],[80,'Pilot'],[250,'Wing leader'],[550,'Captain'],
    [1000,'Squadron ace'],[1750,'Commander'],[2750,'Sky legend']
  ];
  const count=v=>Number.isFinite(v)?Math.min(1e9,Math.max(0,Math.floor(v))):0;
  const num=n=>n.toLocaleString();
  const html=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const mode=d=>d==='rookie'?'Rookie':d==='ace'?'Ace':'Normal';
  const patches=[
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
    '<path d="M14 19l9 7 7-12 7 12 9-7-5 17H19Zm7 22h18m-13 4h8"/><path fill="currentColor" d="M30 25l3 5-3 3-3-3Z"/>']
  ];
  function badge(item){
    const [, , , , ,edge,field,art]=item;
    return '<svg class="swPatch" aria-hidden="true" viewBox="0 0 60 60" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.35" stroke="currentColor" style="color:'+edge+'">'+
      '<path d="M30 2L54 11V29Q54 47 30 58Q6 47 6 29V11Z" fill="'+field+'"/>'+
      '<path d="M30 6L50 14V29Q50 44 30 54Q10 44 10 29V14Z" stroke-dasharray="1 3" stroke-width="1.35"/>'+art+'</svg>';
  }
  let localOnly=false;
  function loadLog(){
    let source;
    try{source=JSON.parse(localStorage.getItem(key))}catch{}
    const d=source&&typeof source==='object'?source:{};
    const o={};
    for(const k of ['xp','flights','matches','runs','stars','wins','downs','assists','peak','designs','elite'])o[k]=count(d[k]);
    o.recent=Array.isArray(d.recent)?d.recent.filter(f=>f&&typeof f==='object').slice(0,8):[];
    o.patch=patches.find(a=>a[0]===d.patch&&o[a[3]]>=a[4])?.[0]||'';
    return o;
  }
  const log=loadLog();
  const earned=a=>log[a[3]]>=a[4];
  const worn=()=>patches.find(a=>a[0]===log.patch&&earned(a));
  const rank=()=>ranks.findLastIndex(([minimum])=>log.xp>=minimum);
  const credited=new WeakMap();
  function saveLog(){
    try{localStorage.setItem(key,JSON.stringify(log));localOnly=false}
    catch{localOnly=true}
  }
  function refresh(){
    const patch=worn();
    const role=$('#myRole'),button=$('#best');
    if(role){
      role.textContent=ranks[rank()][1];
      const row=role.closest('.you');
      row.querySelector('.swPatch')?.remove();
      if(patch)row.insertAdjacentHTML('beforeend',badge(patch));
    }
    if(button){
      button.title='Pilot log · Best score '+$('#best b').textContent;
      button.setAttribute('aria-label',button.title);
      if($('#best i'))$('#best i').innerHTML=patch?badge(patch):icon('cup');
    }
  }
  function finish({sim,score,custom=false,planeName,training=false,stars,elapsed,assists}){
    if(credited.has(sim))return credited.get(sim);
    const oldRank=rank(),locked=patches.filter(a=>!earned(a));
    const won=!training&&sim.winner===0;
    const starsNow=training?Math.min(count(stars),3):0;
    const downs=training?0:count(sim.player.kills),help=training?0:count(assists);
    const gain=training?20+starsNow*10:
      (sim.goal<12?25:40)+(won?25:0)+downs*10+help*5+(sim.difficulty==='ace'?15:0);
    log.xp+=gain;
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
    saveLog();refresh();
    const [ ,title]=ranks[rank()];
    const reward=awards.length ? 'New '+(awards.length>1?'patches':'patch')+' · '+awards.map(a=>a[1]).join(', ') :
      (ranks[rank()+1]?num(ranks[rank()+1][0]-log.xp)+' XP to '+ranks[rank()+1][1]:'Top rank reached');
    const out='<div class="swReward">'+(awards.length?awards.map(badge).join(''):worn()?badge(worn()):'')+
      '<div><b>+'+num(gain)+' XP</b> · '+(rank()>oldRank?'Promoted to ':'')+title+'<small>'+reward+'</small>'+
      (localOnly?'<small>Storage full or unavailable. Progress is temporary.</small>':'')+'</div></div>';
    credited.set(sim,out);
    return out;
  }
  function rankPanel(){
    const i=rank(),[start,name]=ranks[i],next=ranks[i+1];
    const fill=next?100*(log.xp-start)/(next[0]-start):100;
    return '<div class="swRank">'+(worn()?badge(worn()):'<i>'+icon('cup')+'</i>')+
      '<div><div><strong>'+name+'</strong><span>'+num(log.xp)+' XP</span></div>'+
      '<div class="swBar"><span style="width:'+fill+'%"></span></div>'+
      '<small>'+(next?num(next[0]-log.xp)+' XP to '+next[1]:'Top rank reached')+'</small></div></div>';
  }
  function patchList(){
    return '<div class="swPatches">'+patches.map(a=>{
      const [code,title,goal,k,n]=a,active=code===log.patch,can=earned(a);
      return '<button data-patch="'+code+'" aria-pressed="'+active+'" '+(can?'':'disabled')+'>'+badge(a)+
        '<span><strong>'+title+'</strong><small>'+goal+'</small><em>'+(active?'✓ Wearing':can?'Wear patch':log[k]+' / '+n)+'</em></span></button>';
    }).join('')+'</div>';
  }
  function recent(){
    if(!log.recent.length)return '<div class="swEmpty"><i>'+icon('plane')+'</i>Finish a battle or a training flight to start your log.</div>';
    return '<div class="swRuns">'+log.recent.map(f=>{
      const clock=count(f.time),minutes=Math.floor(clock/600),
        time=minutes+':'+String(Math.floor(clock/10)%60).padStart(2,'0')+'.'+clock%10;
      const result=f.training?'★'.repeat(Math.min(3,count(f.stars))):f.result==='W'?'Win':f.result==='D'?'Draw':'Loss';
      return '<div><strong>'+result+'</strong><span><bdi>'+html(f.plane)+'</bdi><small>'+
        (f.training?'Training · '+time:html(mode(f.difficulty))+' · '+num(count(f.score))+' pts')+'</small></span>'+
        '<b>+'+num(count(f.xp))+' XP</b></div>';
    }).join('')+'</div>';
  }
  function open(){
    SFX.play('tap');
    const close=()=>modal.close();
    const panels=['Patches · '+patches.filter(earned).length+'/'+patches.length,'Recent flights'];
    showModal('<button class="close" aria-label="Close">'+icon('close')+'</button><h2><span>Pilot log</span></h2>'+
      '<div id="swBook"><div id="swLevel">'+rankPanel()+'</div>'+
      '<div class="swStats">'+[['Flights',log.flights],['Wins',log.wins],['Downs',log.downs],['Assists',log.assists],['Best',count(best)]].map(([s,n])=>'<div><b>'+num(n)+'</b>'+s+'</div>').join('')+'</div>'+
      '<div class="swTabs">'+panels.map((label,i)=>'<button data-page="'+i+'">'+label+'</button>').join('')+'</div>'+
      '<div id="swPage"></div><small id="swHint" role="status"></small></div>',close);
    $('.close').onclick=close;
    function page(n,hint){
      $$('#swBook [data-page]').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
      $('#swPage').innerHTML=n?recent():patchList();
      $('#swHint').textContent=localOnly?'Couldn’t save on this device. Progress is temporary.':
        hint||(n?'Your last 8 flights on this device.':'Earn a patch, then tap it to wear it on your team card.');
      $$('#swPage [data-patch]').forEach(b=>b.onclick=()=>{
        const item=patches.find(a=>a[0]===b.dataset.patch);
        if(!item||!earned(item))return;
        SFX.play('tap');
        log.patch=item[0];saveLog();refresh();
        $('#swLevel').innerHTML=rankPanel();
        page(0,'Wearing '+item[1]+' on your team card.');
        $('[data-patch="'+item[0]+'"]').focus({preventScroll:true});
      });
    }
    $$('#swBook [data-page]').forEach((b,i)=>b.onclick=()=>{SFX.play('tap');page(i)});
    page(0);modal.scrollTop=0;
  }
  window.PilotLog={open,finish,refresh};
  $('#best').onclick=open;
  refresh();
})();
