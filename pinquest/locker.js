const Locker = (() => {
  const milestones = [[0,"Rookie Locker"],[6,"Jersey Studio"],[25,"LED lights & six slots"],
    [50,"Glass showcase"],[100,"Pro Locker Room"],[150,"Gold trim"],
    [250,"All-Star Locker Room"],[500,"Hall of Fame"]];
  const colors = ["#087e83","#bf223d","#2257bc","#7743bc","#cb510c","#263240"];
  const lights = ["#ffe0a8","#46edff","#ff94cb","#aaff89"];
  let room, draft, ids, n, limit, editing;
  const style = document.createElement("style");
  style.textContent = `
    dialog:has(.locker){width:min(96vw,540px);padding:14px;background:#fff;color:#11253b}
    .locker {text-align:left}
    .locker .stage{position:relative;aspect-ratio:480/322;margin:10px 0;border-radius:16px;overflow:hidden;background:#112439}
    .locker .stage>svg,.locker .stage>img.roomPrint{display:block;width:100%;height:100%;max-width:none;max-height:none;margin:0;filter:none}
    .locker .stage svg,.locker .stage .slot{filter:none!important}
    .locker .stage>img.roomPrint{pointer-events:none}
    .locker .stage.printed .slot svg{visibility:hidden}
    .locker .stage.printed button.slot:focus-visible{outline:2px solid white}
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

    const frame=n>=500?"#efbf61":n>=150?"#d8ac5f":n>=60?"#688696":"#985938";
    const shown=[...draft.featured,...ids.filter(i=>!draft.featured.includes(i))].slice(0,limit);
    return `<svg viewBox="0 0 480 322" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lrWood" x2="0" y2="1"><stop stop-color="${frame}"/><stop offset="1" stop-color="#321f20"/></linearGradient>
        <radialGradient id="lrLamp" cx=".5" cy="0" r=".84"><stop stop-color="${glow}" stop-opacity=".58"/><stop offset="1" stop-color="#06121f" stop-opacity=".3"/></radialGradient>
        <pattern id="lrSlats" width="24" height="240" patternUnits="userSpaceOnUse"><path stroke="#140b0c" opacity=".45" stroke-width="2" d="M1 0V240"/></pattern>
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
      <path d="M33 80L36 111M58 240H83" stroke="${n>=60?'#ffca56':'white'}" stroke-width="11"/>
      <g transform="translate(35 74) scale(.47)">${Jersey.art(draft,draft.jersey?.back??true,color)}</g>
      <g text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" fill="white">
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
      </g></svg>`+(!editing && n>=6?'<button class="jsZoom" aria-label="Open jersey" onclick="Locker.studio()"></button>':"")+shown.map((i,j)=>`<button class="slot" style="left:${49+j%3*15.8}%;top:${21+Math.floor(j/3)*28}%" aria-label="View pin ${i}" onclick="showPinStory(${i})">${badge(i)}</button>`).join("");
  }
  function palette(key,values,names){
    return '<div class="palette">'+values.map((c,i)=>`<button style="background:${c}" aria-label="${names[i]}" aria-pressed="${draft[key]===i}" onclick="Locker.color(this,'${key}',${i})"></button>`).join("")+'</div>';
  }
  function editor(){
    return `<div class="actions"><button onclick="Locker.cancel()">Cancel</button><button class="cta" onclick="Locker.save()">Save locker</button></div>
      ${!draft.jersey?.skin?"<b>Team colour</b>"+palette("color",colors,["Teal","Red","Blue","Purple","Orange","Black"]):""}
      ${n>=6?`<div class="line"><label>Jersey nickname<input maxlength="12" value="${draft.label}" placeholder="Nickname" oninput="Locker.text(this,'label')"></label><label>Number<input inputmode="numeric" maxlength="2" placeholder="00" value="${draft.number}" oninput="Locker.text(this,'number')"></label></div>`:""}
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
        ${n>=6?`<button class="full jsLaunch" onclick="Locker.studio()">${room.own?"Jersey Studio":"View jersey"} →</button>`:""}
        <div class="actions">${room.own?'<button class="cta" onclick="Locker.edit()">Customize</button>':`<button class="cta" onclick="Locker.like()">${room.liked?"♥ Liked":"♡ Like locker"}</button><button onclick="Locker.open()">My Locker</button>`}</div>
        <div class="journeyRoom"></div>
        ${room.own?`<div class="caption">${room.private?"Private · Only you can visit":"Visible to your friends"}</div>
        ${friends.length?`<details><summary>Visit a friend</summary>${friends.map(p=>`<button class="full" onclick="Locker.open('${p.id}')">${esc(p.name)} →</button>`).join("")}</details>`:""}`:""}
        <details><summary>Trading Bag · ${extras.length}</summary>${extras.map(i=>`<div class="line"><button class="spare" onclick="showPinStory(${i})">${badge(i)}${titleOf(i)} · ${room.bag[i]-1} spare${room.bag[i]===2?"":"s"}</button>${!room.own&&club?.privacy!=="private"?`<button onclick="Locker.trade(${i})">Trade</button>`:""}</div>`).join("")||"<p>No duplicates yet.</p>"}</details>
        <details><summary>Collection milestones · ${milestones.filter(([m])=>n>=m).length}/8</summary>${milestones.map(([m,t])=>`<div class="line"><span>${m} · ${t}</span><b>${n>=m?"✓":"Locked"}</b></div>`).join("")}</details>
        ${showcase(room.showcase,false,true)}
        ${Passport.preview(null,room.own?null:room)}
      `}</div>`);
    modal.scrollTop=0;
    paintStars(modal);
    printScene(modal.querySelector(".locker .stage"));
    if(editing)schedulePinImages();
    else Journey.mount(modal.querySelector(".journeyRoom"),room,()=>show(room));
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
  // Keep the live SVG until the complete high-DPI preview is decoded. The
  // slot buttons stay in the DOM so taps and keyboard focus still work.
  async function printScene(stage){
    const live=stage?.querySelector(":scope > svg");
    if(!live)return;
    try{
      const svg=live.cloneNode(true);
      const scale=Math.min(3,Math.max(1,Math.ceil(window.devicePixelRatio||1)));
      svg.setAttribute("width",480*scale);svg.setAttribute("height",322*scale);
      for(const slot of stage.querySelectorAll("button.slot")){
        const pin=slot.querySelector("svg")?.cloneNode(true);
        if(!pin)return;
        pin.setAttribute("x",parseFloat(slot.style.left)*4.8+3);
        pin.setAttribute("y",parseFloat(slot.style.top)*3.22+3);
        pin.setAttribute("width","66");pin.setAttribute("height","61.62");
        svg.append(pin);
      }
      for(const node of svg.querySelectorAll("svg"))node.style.filter="none";
      const urls=new Map();
      await Promise.all(Array.from(svg.querySelectorAll("image"),async node=>{
        const href=node.getAttribute("href")||"";
        if(href.startsWith("data:image/"))return;
        if(!/^\/pinquest\/club\/catalog\?image=\d+$/.test(href))throw Error();
        if(!urls.has(href))urls.set(href,fetch(href).then(r=>{
          if(!r.ok)throw Error();return r.blob()
        }).then(blob=>new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
        })));
        node.setAttribute("href",await urls.get(href));
      }));
      if(!live.isConnected)return;
      const image=new Image();
      image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await image.decode();
      if(!live.isConnected)return;
      const canvas=document.createElement("canvas");
      canvas.width=480*scale;canvas.height=322*scale;
      const ctx=canvas.getContext("2d");
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      if(!ctx.getImageData(canvas.width/2,20*scale,1,1).data[3])return;
      const print=new Image();print.className="roomPrint";print.alt="";
      print.src=canvas.toDataURL("image/png");await print.decode();
      if(live.isConnected){live.replaceWith(print);stage.classList.add("printed")}
    }catch{ /* Keep the unfiltered vector scene on browsers without image decoding. */ }
  }
  function preview(){const stage=modal.querySelector(".locker .stage");stage.classList.remove("printed");stage.innerHTML=scene();printScene(stage);$("#feedback").textContent=""}
  return {
    open(peer){run(async()=>{if(!peer&&club?.id===user().account)warmStars(club?.showcase);const data=await api("locker",{peer});show(data)})},
    studio(){
      if(n<6)return;
      Jersey.open(room,ids,colors,()=>show(room),payload=>run(async()=>{
        show(await api("decorate",payload));
      }));
    },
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
        applyView(next);selectedPeer=room.id;modal.close();go(3);showBundle();
        const input=main.querySelector('input[name=get][value="'+i+'"]');
        if(input){input.checked=true;input.dispatchEvent(new Event("change"))}
        $("#bundle")?.scrollIntoView();
      });
    }
  };
})();
