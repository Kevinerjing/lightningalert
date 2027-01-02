const Locker = (() => {
  const milestones = [[0,"Rookie Locker"],[10,"Custom jersey"],[25,"LED lights & six slots"],
    [50,"Glass showcase"],[100,"Pro Locker Room"],[150,"Gold cup"],
    [250,"All-Star Locker Room"],[500,"Hall of Fame"]];
  const colors = ["#087e83","#bf223d","#2257bc","#7743bc","#cb510c","#263240"];
  const lights = ["#ffe0a8","#46edff","#ff94cb","#aaff89"];
  let room, draft, ids, n, limit, editing;
  const style = document.createElement("style");
  style.textContent = `
    dialog:has(.locker){width:min(96vw,540px);padding:14px;background:#fff;color:#11253b}
    .locker {text-align:left}
    .locker .stage{position:relative;isolation:isolate;margin:10px 0;border-radius:16px;overflow:hidden;background:#112439}
    .locker .stage>svg{width:100%;max-width:none;height:auto;display:block}
    .locker button.slot{position:absolute;width:15%;height:21%;min-height:0;padding:2px;border:0;background:none;box-shadow:none;filter:drop-shadow(0 3px 2px #0009)}
    .locker .slot svg,.locker .pick svg{display:block;width:100%;height:100%}
    .locker .slot:is(:hover,:focus-visible){transform:scale(1.1)}
    .locker .actions,.locker .palette{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
    .locker .actions button{flex:1;white-space:nowrap}
    .locker .palette button{width:39px;height:39px;min-height:0;border:3px solid white;border-radius:50%;padding:0;box-shadow:0 0 0 1px #bdcbd8}
    .locker .palette button[aria-pressed=true]{box-shadow:0 0 0 3px #10263e}
    .locker .pick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;max-height:30dvh;overflow:auto;padding:4px}
    .locker .pick button{background:white;color:#192d45;padding:5px;font-size:11px;line-height:1.2;border:2px solid #e6edf2;overflow-wrap:anywhere}
    .locker .pick button[aria-pressed=true]{border-color:teal;background:#e1f9fa}
    .locker .pick svg{height:48px}
    .locker progress{width:100%;accent-color:#008689;display:block;height:9px}
    .locker details{margin:10px 0;padding:11px;background:#f1f6fa;border-radius:12px}
    .locker summary{cursor:pointer;font-weight:700}
    .locker .line{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:5px 0;font-size:14px}
    .locker .line input{width:100%;margin:4px 0;text-transform:uppercase}
    .locker .line label:last-child{width:25%}
    .locker .caption{font-size:13px;color:#526880;margin:7px 0}
    .locker .spare{display:flex;align-items:center;gap:8px;width:100%;margin:5px 0;text-align:left}
    .locker .spare svg{width:42px;height:42px;flex:none}
  `;
  document.head.append(style);
  function scene(){
    const color=colors[draft.color], glow=lights[draft.light];
    const title=milestones.filter(([m])=>m<=n && [0,100,250,500].includes(m)).at(-1)[1];
    const name=esc(draft.label || room.name.slice(0,12).toUpperCase());
    const frame=n>=500?"#efbf61":n>=250?"#9ecaff":n>=100?"#688696":"#985938";
    const shown=[...draft.featured,...ids.filter(i=>!draft.featured.includes(i))].slice(0,limit);
    return `<svg viewBox="0 0 480 322" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lrWood" x2="0" y2="1"><stop stop-color="${frame}"/><stop offset="1" stop-color="#321f20"/></linearGradient>
        <linearGradient id="lrCloth"><stop stop-color="#0006"/><stop offset=".44" stop-color="#fff2"/><stop offset=".73" stop-color="#0001"/><stop offset="1" stop-color="#0006"/></linearGradient>
        <radialGradient id="lrLamp" cx=".5" cy="0" r=".84"><stop stop-color="${glow}" stop-opacity=".58"/><stop offset="1" stop-color="#06121f" stop-opacity=".3"/></radialGradient>
        <pattern id="lrSlats" width="24" height="240" patternUnits="userSpaceOnUse"><path stroke="#140b0c" opacity=".45" stroke-width="2" d="M1 0V240"/></pattern>
        <path id="lrShirt" d="M74 94L107 80Q130 92 153 80L186 94L211 180L178 192L168 159L171 232Q130 242 89 232L92 159L82 192L49 180Z"/>
      </defs>
      <rect width="480" height="322" fill="#101c29"/>
      <rect x="8" y="9" width="464" height="287" rx="8" fill="url(#lrWood)"/>
      <rect x="20" y="44" width="198" height="216" fill="#422c28"/>
      <rect x="20" y="44" width="198" height="216" fill="url(#lrSlats)"/>
      <rect x="20" y="44" width="198" height="216" fill="url(#lrLamp)"/>
      <path stroke="#b7c4c9" stroke-width="5" d="M20 57H218M86 91L130 67L174 91M130 68V57" fill="none"/>
      <rect x="230" y="44" width="230" height="216" fill="#142233"/>
      <rect x="230" y="44" width="230" height="216" fill="url(#lrLamp)"/>
      <path stroke="${glow}" stroke-width="${n>=25?6:2}" d="M25 45H213M235 45H455"/>
      <path d="M33 82L47 240H84" stroke="#101a2d" stroke-width="11" stroke-linejoin="round" fill="none"/>
      <path d="M33 80L36 111M58 240H83" stroke="${n>=100?'#ffca56':'white'}" stroke-width="11"/>
      <use href="#lrShirt" fill="${color}" stroke="#0005" stroke-width="3"/>
      <path d="M57 151L88 162M172 162L203 151M90 210Q130 219 170 210" stroke="white" stroke-width="12" fill="none"/>
      <path d="M55 161L85 172M175 172L205 161M90 221Q130 230 170 221" stroke="#102138" stroke-width="6" fill="none"/>
      <use href="#lrShirt" fill="url(#lrCloth)"/>
      <g text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" fill="white">
        <text x="130" y="118" font-size="${name.length>8?11:15}">${name}</text>
        <text x="130" y="187" font-size="64" stroke="#142234" stroke-width="1">${draft.number||"00"}</text>
        <text x="120" y="31" font-size="14" letter-spacing="1">${title.toUpperCase()}</text>
        <text x="345" y="31" font-size="14" letter-spacing="2">${n>=50?"SHOWCASE":"PIN WALL"}</text>
        ${n>=50?'<path fill="#ffffff14" stroke="#baeaff" stroke-width="3" d="M232 48H458V258H232Z"/><path fill="#ffffff12" d="M330 48H385L285 258H232Z"/>':""}
        <path d="M230 148H460M230 238H460" stroke="${frame}" stroke-width="8"/>
        ${n<25?'<text x="345" y="201" font-size="14" fill="#c2d0dc">6 slots at 25 pins</text>':""}
        ${!n?'<text x="345" y="109" font-size="14">Scan your first pin</text>':""}
        <path d="M18 260H462L480 286H0Z" fill="${frame}"/>
        <path stroke="#0004" stroke-width="2" d="M13 268H467M7 277H473"/>
        <rect y="286" width="480" height="14" fill="url(#lrWood)"/>
        <text x="240" y="283" font-size="16" letter-spacing="3">${n>=250?"★ ★ ★   ":""}${n} PIN${n===1?"":"S"}${n>=250?"   ★ ★ ★":""}</text>
        ${n>=150?'<text x="423" y="280" font-size="38">🏆</text>':""}
      </g></svg>`+shown.map((i,j)=>`<button class="slot" style="left:${49+j%3*15.8}%;top:${21+Math.floor(j/3)*28}%" aria-label="View pin ${i}" onclick="showPinStory(${i})">${badge(i)}</button>`).join("");
  }
  function palette(key,values,names){
    return '<div class="palette">'+values.map((c,i)=>`<button style="background:${c}" aria-label="${names[i]}" aria-pressed="${draft[key]===i}" onclick="Locker.color(this,'${key}',${i})"></button>`).join("")+'</div>';
  }
  function editor(){
    return `<div class="actions"><button onclick="Locker.cancel()">Cancel</button><button class="cta" onclick="Locker.save()">Save locker</button></div>
      <b>Team colour</b>${palette("color",colors,["Teal","Red","Blue","Purple","Orange","Black"])}
      ${n>=10?`<div class="line"><label>Jersey nickname<input maxlength="12" value="${draft.label}" placeholder="Nickname" oninput="Locker.text(this,'label')"></label><label>Number<input inputmode="numeric" maxlength="2" placeholder="00" value="${draft.number}" oninput="Locker.text(this,'number')"></label></div>`:""}
      ${n>=25?"<b>Lighting</b>"+palette("light",lights,["Warm","Ice","Pink","Green"]):""}
      <b>Choose up to ${limit} pins</b><div class="caption">Tap in display order. Rare pins fill empty slots.</div>
      <div class="pick">${ids.map(i=>`<button aria-pressed="${draft.featured.includes(i)}" onclick="Locker.pick(this,${i})">${badge(i,true)}${titleOf(i)}</button>`).join("")}</div>`;
  }
  function draw(){
    const next=milestones.find(([m])=>m>n), extras=ids.filter(i=>room.bag[i]>1);
    const friends=club?.friends?.filter(p=>!p.private)||[];
    openPanel(room.own?"My Locker Room":esc(room.name)+"’s Locker",`<div class="locker">
      <div class="line"><b>${esc(room.name)} · ${n} pin${n===1?"":"s"}</b><span>♥ ${room.likes}</span></div>
      <div class="stage">${scene()}</div>
      ${editing?editor():`
        ${next?`<progress value="${n}" max="${next[0]}"></progress><div class="caption">${next[0]-n} more pin${next[0]-n===1?"":"s"} to unlock ${next[1]}</div>`:"Hall of Fame · All rewards unlocked"}
        <div class="actions">${room.own?'<button class="cta" onclick="Locker.edit()">Customize</button>':`<button class="cta" onclick="Locker.like()">${room.liked?"♥ Liked":"♡ Like locker"}</button><button onclick="Locker.open()">My Locker</button>`}</div>
        ${room.own?`<div class="caption">${room.private?"Private · Only you can visit":"Visible to your friends"}</div>
        ${friends.length?`<details><summary>Visit a friend</summary>${friends.map(p=>`<button class="full" onclick="Locker.open('${p.id}')">${esc(p.name)} →</button>`).join("")}</details>`:""}`:""}
        <details><summary>Trading Bag · ${extras.length}</summary>${extras.map(i=>`<div class="line"><button class="spare" onclick="showPinStory(${i})">${badge(i)}${titleOf(i)} · ${room.bag[i]-1} spare${room.bag[i]===2?"":"s"}</button>${!room.own&&club?.privacy!=="private"?`<button onclick="Locker.trade(${i})">Trade</button>`:""}</div>`).join("")||"<p>No duplicates yet.</p>"}</details>
        <details><summary>Trophy shelf · ${milestones.filter(([m])=>n>=m).length}/8</summary>${milestones.map(([m,t])=>`<div class="line"><span>${m} · ${t}</span><b>${n>=m?"🏆":"Locked"}</b></div>`).join("")}</details>
        ${Passport.preview(null,room.own?null:room)}
      `}</div>`);
    modal.scrollTop=0;
    if(editing)schedulePinImages();
    const map=modal.querySelector(".ppPreview");
    if(map)map.onclick=()=>{if(!room.own)selectedPeer=room.id;Passport.open(null,!room.own)};
  }
  function show(data){
    room=data;editing=false;
    n=Object.keys(room.bag).length;limit=n>=25?6:3;
    ids=Object.keys(room.bag).map(Number).filter(known).sort((a,b)=>tiers.indexOf(rarity(b))-tiers.indexOf(rarity(a)));
    draft={...room,featured:room.featured.filter(known)};
    draw();
  }
  function preview(){modal.querySelector(".stage").innerHTML=scene();$("#feedback").textContent=""}
  return {
    open(peer){run(async()=>{const data=await api("locker",{peer});show(data)})},
    edit(){editing=true;draw()},
    cancel(){show(room)},
    color(el,key,i){
      draft[key]=i;
      for(const b of el.parentNode.children)b.setAttribute("aria-pressed",b===el);
      preview();
    },
    text(el,key){
      draft[key]=el.value=el.value.toUpperCase().replace(key==="label"?/[^A-Z0-9_ -]/g:/\D/g,"").slice(0,key==="label"?12:2);preview();
    },
    pick(el,i){
      const remove=draft.featured.includes(i);
      if(!remove&&draft.featured.length>=limit){$("#feedback").textContent="Deselect a pin first.";return}
      draft.featured=remove?draft.featured.filter(x=>x!==i):[...draft.featured,i];
      el.setAttribute("aria-pressed",!remove);preview();
    },
    save(){
      const {color,label,number,light,featured}=draft;
      run(async()=>show(await api("decorate",{color,label,number,light,featured})));
    },
    like(){run(async()=>show(await api("lockerLike",{peer:room.id,like:!room.liked})))},
    trade(i){
      run(async()=>{
        const next=await api("view");
        if(next.privacy==="private")throw Error("Your collection must be visible to friends to trade.");
        if(!next.friends.some(p=>p.id===room.id&&p.bag[i]>1))throw Error("This spare is no longer available.");
        applyView(next);selectedPeer=room.id;modal.close();go(3);
        const input=main.querySelector('input[name=get][value="'+i+'"]');
        if(input){input.checked=true;input.dispatchEvent(new Event("change"))}
        $("#bundle")?.scrollIntoView();
      });
    }
  };
})();
