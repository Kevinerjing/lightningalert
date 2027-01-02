// Front and back share the same panel geometry. Coordinates are from the wearer's perspective.
const Jersey = (() => {
 const kits=[
  ["Classic","#087e83","#112940","#fffaf0"],
  ["Blazers","#f35b19","#14161c","#ffffff"],
  ["Arctic Ice","#d8f5ff","#114578","#27bae8"],
  ["Inferno","#ad1222","#200d1a","#ff952c"],
  ["Blackout","#1e222b","#070910","#b5bfce"],
  ["Golden Elite","#171923","#30222a","#ebbf60"],
  ["Aurora","#102d53","#301257","#59ffc2"],
  ["Galaxy","#3b206b","#100e33","#ef93ff"],
  ["Hall of Fame","#fffaf0","#d29a38","#fff1a9"]
 ];
 const positions=["Chest","Left shoulder","Right shoulder"];
 let uid=0;
 function art(d,back,team,unwrap=false){
  const j=d.jersey||{skin:0,patches:[]},k=j.skin;
  const [,base,yoke,trim]=kits[k],body=k?base:team;
  const ink=k===8?"#583411":k===2?"#0e4164":k===5||k===4?trim:"#fff";
  const id="shirt"+ ++uid, ref=x=>"url(#"+id+x+")";
  const name=esc(d.label||d.name.slice(0,12).toUpperCase());
  const num=d.number||"00";
  const sleeve="M136 32 Q94 38 83 55 Q65 80 51 129 L36 175 L31 183 L32 191 L9 260 Q26 278 76 286 L106 205 L120 162Z";
  const torso="M149 23 Q127 29 96 45 L110 149 Q114 168 109 205 L102 295 L99 329 Q200 350 301 329 L298 295 L291 205 Q286 168 290 149 L304 45 Q273 29 251 23Z";
  const stops=(xs)=>xs.map(([o,c,a=1])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("");
  const metal=k===5||k===8;
  const band=metal?ref("gold"):trim;
  const lines=k===1?3:k===4?1:2;
  const stitch='fill="none" stroke="#fff" stroke-dasharray="2 2" opacity=".42"';
  const patch=(slot,x,y,size,angle=0)=>{
   const i=j.patches[slot];
   if(!Number.isInteger(i)||!known(i))return "";
   const img=badge(i).replace("<svg ",`<svg x="${-size/2}" y="${-size/2}" width="${size}" height="${size}" style="width:${size}px;height:${size}px;max-width:none;filter:drop-shadow(0 2px 1px #0009)" `);
   return `<g transform="translate(${x} ${y}) rotate(${angle})">${img}</g>`;
  };
  const motif=[
   '',
   '<path d="M80 207L200 247L320 207V225L200 265L80 225" fill="#12141b"/><path d="M75 197L200 239L325 197" stroke="white" stroke-width="4" fill="none"/>',
   '<path d="M80 88L172 204L118 175L204 270L136 248L100 185M312 60L220 205L277 159L188 269L278 227" fill="#fff" opacity=".53"/><path d="M100 205L155 255L124 186L187 241L157 252M306 92L256 228L300 196" fill="none" stroke="#479dc9" opacity=".55"/>',
   '<path fill="#ff7c1d" d="M90 287V118Q115 221 145 230Q122 188 160 154Q148 194 201 242Q243 212 236 164Q278 199 253 237Q286 204 306 122V289Z"/><path fill="#ffdc57" d="M99 292L103 200Q137 263 171 255L155 219L205 267Q265 246 290 207L301 295Z"/>',
   `<rect width="400" height="360" fill="${ref("carbon")}"/>`,
   '<path fill="none" stroke="#ffd88c" stroke-width="2" d="M95 114L124 187L122 278M305 114L276 187L278 278M95 123L119 188L117 278M305 123L281 188L283 278"/>',
   `<path class="jsAurora" fill="${ref("north")}" d="M78 80Q139 290 214 158T341 102V259Q310 163 241 239T73 192Z"/><path d="M80 138Q140 294 215 193T313 123" fill="none" stroke="#92ffe9" stroke-width="3" opacity=".5"/>`,
   `<ellipse cx="195" cy="174" rx="180" ry="75" transform="rotate(-35 195 174)" fill="${ref("nebula")}"/>`,
   `<path fill="${band}" d="M80 207L200 254L320 207V244L200 283L80 244Z"/><path d="M80 205L200 250L320 205" stroke="#784515" stroke-width="3" fill="none"/>`
  ][k];
  const arm=flip=>`<g transform="${flip?'translate(400 0) scale(-1 1)':''}">
   <use href="#${id}s" fill="${body}"/>
   <g clip-path="${ref("arm")}">
    <path d="M40 0H162L132 125Q88 122 37 95Z" fill="${yoke}"/>
    <path d="M43 99Q91 122 133 123" fill="none" stroke="${band}" stroke-width="5"/>
    <g transform="rotate(19 65 204)">
     <rect x="4" y="178" width="116" height="47" fill="${yoke}"/>
     ${Array.from({length:lines},(_,i)=>`<rect x="4" y="${178+i*34/(lines===1?1:lines-1)}" width="116" height="12" fill="${band}"/>`).join("")}
     <rect x="4" y="252" width="116" height="40" fill="${yoke}"/>
     <path d="M5 256H118M5 275H118" ${stitch}/>
    </g>
    <path d="M25 175L86 207L38 188M26 234L75 225L19 246M48 131L86 166L49 141" fill="#000" opacity=".2"/>
    <path d="M48 111L92 157L48 122M28 194L77 213L30 190" fill="white" opacity=".21"/>
    <rect width="150" height="320" fill="${ref("sleeveShade")}"/>
    <rect width="150" height="320" fill="${ref("mesh")}"/>
   </g></g>`;
  // The flat preview uses front/back artwork. For the simulated jersey each
  // sleeve gets its own continuous print, with its seam on the inside of the arm.
  if(unwrap)return [-1,1].map((side,index)=>`<g transform="translate(${index*200} 0)">
   <defs><pattern id="${id}knit${index}" width="4" height="6" patternUnits="userSpaceOnUse"><path d="M0 1L1 0M2 4L3 3" stroke="white" opacity=".14"/><circle cx="1" cy="2" r=".72" opacity=".24"/><circle cx="3" cy="5" r=".72" opacity=".24"/></pattern></defs>
   <rect width="200" height="360" fill="${body}"/>
   <rect width="200" height="115" fill="${yoke}"/>
   <rect y="109" width="200" height="7" fill="${trim}"/>
   <rect y="204" width="200" height="72" fill="${yoke}"/>
   ${Array.from({length:lines},(_,i)=>`<rect y="${204+i*54/Math.max(1,lines-1)}" width="200" height="18" fill="${trim}"/>`).join("")}
   <rect y="321" width="200" height="39" fill="${yoke}"/>
   <path d="M0 104H200M0 326H200M0 351H200" ${stitch}/>
   <g text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="47" stroke-width="4" stroke="${yoke}" fill="${ink}" paint-order="stroke">
    <text x="51" y="178">${num}</text><text x="149" y="178">${num}</text>
   </g>
   <rect width="200" height="360" fill="url(#${id}knit${index})"/>
   ${patch(side>0?1:2,100-side*17,65,52)}
   </g>`).join("");
  return `<defs>
    <path id="${id}s" d="${sleeve}"/><path id="${id}t" d="${torso}"/>
    <clipPath id="${id}arm"><use href="#${id}s"/></clipPath>
    <clipPath id="${id}body"><use href="#${id}t"/></clipPath>
    <linearGradient id="${id}gold">${stops([[0,"#a36a21"],[.29,"#f9ce66"],[.48,"#fff8c1"],[.75,"#cc8c28"],[1,"#ffe496"]])}</linearGradient>
    <linearGradient id="${id}north" x2=".3" y2="1">${stops([[0,"#00abf3",0],[.5,"#00ffbc",.85],[.84,"#928aff",.9],[1,"#e55bff",0]])}</linearGradient>
    <radialGradient id="${id}nebula">${stops([[0,"#fff"],[.21,"#ff8af8",.96],[.58,"#6c51ec",.8],[1,"#4426ea",0]])}</radialGradient>
    <linearGradient id="${id}sleeveShade" x1="0" y1=".3" x2=".85" y2=".6">${stops([[0,"black",.34],[.25,"white",.22],[.49,"black",0],[.75,"black",.42],[1,"black",.7]])}</linearGradient>
    <linearGradient id="${id}folds">${stops([[0,"black",.52],[.06,"white",.16],[.11,"black",.27],[.18,"black",0],[.35,"white",.08],[.6,"black",.02],[.72,"black",.14],[.8,"white",.08],[.88,"black",.24],[.94,"white",.13],[1,"black",.51]])}</linearGradient>
    <pattern id="${id}mesh" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1L1 0M2 3L3 2" stroke="white" opacity=".14"/><circle cx="1" cy="2" r=".68" opacity=".27"/><circle cx="3" r=".68" opacity=".27"/></pattern>
    <pattern id="${id}carbon" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0L6 6L12 0" stroke="#778497" stroke-width="4" opacity=".24" fill="none"/></pattern>
   </defs>
   ${arm(false)}${arm(true)}
   <use href="#${id}t" fill="${body}"/>
   <g clip-path="${ref("body")}">
    ${motif}
    ${[6,7].includes(k)?Array.from({length:68},(_,i)=>`<circle cx="${106+(i*43)%187}" cy="${70+(i*i*7+i*23)%201}" r="${i%7===0?1.9:.84}" fill="#fff" opacity=".8"/>`).join(""):""}
    <path d="M80 280Q200 306 320 280V360H80" fill="${yoke}"/>
    <path d="M83 279Q200 304 317 279M83 310Q200 335 317 310" fill="none" stroke="${band}" stroke-width="10"/>
    <path d="M83 321Q200 346 317 321" ${stitch}/>
    <path d="M82 29L135 0H265L318 29V104Q252 64 200 73Q148 64 82 104Z" fill="${yoke}"/>
    <path d="M82 104Q148 64 200 73Q252 64 318 104" fill="none" stroke="${band}" stroke-width="5"/>
    <path d="M89 96Q148 61 200 68Q252 61 311 96" ${stitch}/>
    <path d="M107 164L143 232L110 201M287 150L257 216L287 182M99 299L133 245L113 302M298 306L270 229L278 297" opacity=".14"/>
    <rect x="99" width="202" height="345" fill="${ref("folds")}"/>
    <path d="M103 46Q133 97 112 171L106 330M297 46Q267 97 288 171L294 330" ${stitch}/>
    <rect width="400" height="360" fill="${ref("mesh")}"/>
   </g>
   <path d="M149 24Q200 1 251 24Q200 79 149 24" fill="#111825" stroke="${band}" stroke-width="5"/>
   <path d="${back?'M151 22Q200 54 249 22':'M151 22Q157 49 200 73Q243 49 249 22'}" fill="none" stroke="${yoke}" stroke-width="16"/>
   <path d="${back?'M151 24Q200 56 249 24':'M151 24Q157 51 200 75Q243 51 249 24'}" fill="none" stroke="${band}" stroke-width="4"/>
   ${back?"":'<path d="M191 57L209 65M209 57L191 65M191 65L209 73M209 65L191 73" stroke="#fff" stroke-linecap="round" stroke-width="3"/>'}
   <g text-anchor="middle" font-family="Impact,Arial Black,Arial,sans-serif" font-weight="1000" fill="${ink}" stroke="${k===8?'#fff':yoke}" paint-order="stroke">
    ${back?`<text x="200" y="116" font-size="${Math.min(28,181/Math.max(1,name.length))}" stroke-width="3" letter-spacing="1">${name}</text>
     <text x="200" y="254" font-size="146" stroke-width="12" stroke="${band}">${num}</text>
     <text x="200" y="254" font-size="146" stroke-width="7">${num}</text>`:
     patch(0,200,181,138)||`<text x="200" y="206" font-size="82" stroke-width="6">${num}</text>`}
    <text transform="translate(74 159) rotate(19)" font-size="30" stroke-width="3">${num}</text>
    <text transform="translate(326 159) rotate(-19)" font-size="30" stroke-width="3">${num}</text>
   </g>
   <g data-flat-shoulders="">${patch(back?1:2,88,84,46,18)}${patch(back?2:1,312,84,46,-18)}</g>`;
 }
 const css=document.createElement("style");
 css.textContent=`
 .locker .jsLaunch{background:#122a43;color:white;margin:10px 0 0;border:none}
 .locker .jsZoom{position:absolute;inset:20% 54% 21% 6%;background:none;border:0;box-shadow:none}
 .jersey .jsStage{background:radial-gradient(ellipse at 50% -10%,#57748b,#1c3248 58%,#091728);border-radius:16px;perspective:1050px;touch-action:pan-y;cursor:grab;position:relative;overflow:hidden}
 .jersey .jsSpin{margin:auto;position:relative;width:min(100%,39dvh);aspect-ratio:400/360;transform-style:preserve-3d;transition:transform .58s cubic-bezier(.2,.68,.24,1)}
 .jersey .jsSpin>svg{position:absolute;inset:0;width:100%;max-width:none;height:100%;backface-visibility:hidden;-webkit-backface-visibility:hidden;filter:drop-shadow(1px 9px 7px #0008)}
 .jersey .jsSpin>svg+svg{transform:rotateY(180deg)}
 .jsStage small{position:absolute;bottom:9px;left:12px;letter-spacing:1px;font-size:10px;color:#d9eeff}
 .jersey .jsOrbit{display:none}
 .jersey .jsStage[data-cloth]+.jsOrbit{display:flex;align-items:center;white-space:nowrap;gap:12px;color:#304964;font-size:12px;padding:4px 0}
 .jersey .jsOrbit input{flex:1;width:auto;accent-color:#122a43;min-height:24px;padding:0;margin:0}
 .jsStage[data-cloth]::after{content:"3D · Drag the fabric";position:absolute;bottom:8px;right:10px;color:white;background:#0c213bd9;border-radius:8px;font-size:11px;padding:3px 7px;pointer-events:none}
 .jersey .jsBar{display:flex;gap:6px;margin:8px 0;align-items:stretch}
 .jersey .jsBar button,.jersey .jsKits button{flex:1;min-width:0;font-size:13px;padding:7px 3px;line-height:1.15;min-height:40px;overflow-wrap:normal}
 .jersey button[aria-pressed=true]{background:#132f49;color:white;border-color:#132f49}
 .jersey .jsKits{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px}
 .jsKits i{display:block;width:80%;margin:0 auto 6px;height:10px;border-radius:3px;border:1px solid #ffffff47}
 .jersey .jsKits button{font-size:12px;border-radius:10px}
 .jersey .pick button{display:flex;flex-direction:column;align-items:center}
 .jersey .pick button[aria-pressed=true]{color:#11253b}
 .jersey .pick{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:6px}
 .jersey .pick button[hidden]{display:none}
 .jersey input{width:100%;min-width:0}
 .jersey .jsFoot{position:sticky;bottom:-14px;z-index:2;background:white;padding:6px 0 12px;border-top:1px solid #d7e3ec;margin-bottom:0}
 .jersey .jsFoot button{font-size:15px}
 .jersey .jsFoot button:last-child{flex:1.65}
 .jersey .jsFeedback{color:#9b2919;font-size:13px}
 @media(prefers-reduced-motion:no-preference){
  .jsAurora{animation:jsRipple 3.5s ease-in-out infinite alternate}
  @keyframes jsRipple{from{opacity:.58}to{opacity:1;transform:translateY(-9px)}}
 }
 @media(prefers-reduced-motion:reduce){.jersey .jsSpin{transition:none}}
 `;
 document.head.append(css);
 function open(room,ids,colors,cancel,save){
  const d={...room,jersey:room.jersey?{...room.jersey,patches:[...room.jersey.patches]}:{skin:0,patches:[null,null,null],back:false}};
  const j=d.jersey;
  let slot=0,angle=j.back?180:0;
  const own=room.own;
  openPanel(own?"Jersey Studio":esc(room.name)+"’s Jersey",`<div class="locker jersey">
    <div class="jsStage"><div class="jsSpin"></div><small></small></div>
    <label class="jsOrbit">360° <input type="range" min="0" max="360" step="1" aria-label="Rotate jersey"></label>
    <div class="jsBar"><div class="jsBar jsSides" style="flex:2;margin:0"><button>Front</button><button>Back</button></div>${own?'<button id="jsJump">Add pins ↓</button>':""}</div>
    ${own?`<div class="jsKits">${kits.map(([name,b,y,t])=>`<button><i style="background:linear-gradient(115deg,${y} 0 28%,${t} 28% 41%,${b} 41% 100%)"></i>${name}</button>`).join("")}</div>
      <div class="palette">${colors.map((c,i)=>`<button aria-label="${["Teal","Red","Blue","Purple","Orange","Black"][i]}" style="background:${c}"></button>`).join("")}</div>
      <div class="line"><label>Nickname<input id=jsName placeholder="Nickname" maxlength="12" autocomplete="off"></label><label>Number<input id=jsNo placeholder="00" maxlength="2" inputmode="numeric"></label></div>
      <b>Pin placement</b>
      <div class="jsBar jsPositions">${positions.map(p=>`<button>${p}</button>`).join("")}</div>
      <div class="caption jsChosen"></div>
      <input type="search" id=jsSearch placeholder="Search your pins" aria-label="Search your pins">
      <div class="pick"><button>Clear</button>${ids.map(i=>`<button>${badge(i,true)}${titleOf(i)}</button>`).join("")}</div>
      <div class="caption">The side you save faces out in your locker.</div>`:
      `<b>${kits[j.skin][0]}</b>${positions.map((name,i)=>known(j.patches[i])?`<button class="spare" onclick="showPinStory(${j.patches[i]})">${badge(j.patches[i])}${name} · ${titleOf(j.patches[i])}</button>`:"").join("")}`}
    <div class="jsBar jsFoot"><button id=jsExit>${own?"Cancel":"Back to locker"}</button>${own?'<button class="cta" id=jsSave>Save jersey</button>':""}</div>
   </div>`);
  modal.scrollTop=0;
  const root=modal.querySelector(".jersey"), one=s=>root.querySelector(s);
  const stage=one(".jsStage"),spin=one(".jsSpin");
  let sim;
  try{sim=window.JerseyCloth?.mount(stage,spin,angle*Math.PI/180)}catch{}
  const buttons=s=>Array.from(one(s).querySelectorAll("button"));
  const mark=(s,i)=>buttons(s).forEach((b,k)=>b.setAttribute("aria-pressed",k===i));
  const bind=(s,fn)=>buttons(s).forEach((b,k)=>b.onclick=()=>fn(k));
  const orbit=one(".jsOrbit input");
  orbit.oninput=()=>{
   const deg=orbit.valueAsNumber;
   angle=deg+360*Math.round((angle-deg)/360);
   rotate(deg>90&&deg<270,0);
  };
  function rotate(back,dir=1){
   if(dir){
    const desired=back?180:0;
    angle=desired+360*Math.round((angle-desired)/360);
    orbit.value=desired;
   }
   j.back=back;
   spin.style.transform="rotateY("+angle+"deg)";
   sim?.rotate(angle*Math.PI/180);
   mark(".jsSides",+back);
   one(".jsStage small").textContent=angle%180?orbit.value+"°":back?"BACK":"FRONT";
  }
  function paint(){
   spin.innerHTML=[false,true].map(back=>`<svg viewBox="0 0 400 360" aria-hidden="true">${art(d,back,colors[d.color])}</svg>`).join("");
   sim?.paint(j.skin?kits[j.skin][1]:colors[d.color],art(d,false,colors[d.color],true));
   if(own){
    mark(".jsKits",j.skin);mark(".palette",d.color);
    one(".palette").style.display=j.skin?"none":"flex";
    mark(".jsPositions",slot);
    const pin=j.patches[slot];
    one(".jsChosen").textContent=positions[slot]+" · "+(known(pin)?catalog[pin][0]:"Empty");
    mark(".pick",ids.indexOf(pin)+1);
   }
  }
  bind(".jsSides",i=>rotate(!!i,i?1:-1));
  let start=null;
  stage.onpointerdown=e=>{
   if(!e.isPrimary)return;
   start=e.clientX;stage.setPointerCapture(e.pointerId);
  };
  stage.onpointerup=e=>{
   if(start===null)return;
   const dx=e.clientX-start;start=null;
   rotate(!j.back,dx<0?-1:1);
  };
  stage.onpointercancel=()=>start=null;
  one("#jsExit").onclick=cancel;
  if(own){
   one("#jsJump").onclick=()=>{rotate(false);one(".jsPositions").scrollIntoView({block:"center"})};
   bind(".jsKits",i=>{j.skin=i;paint()});
   bind(".palette",i=>{d.color=i;paint()});
   bind(".jsPositions",i=>{slot=i;rotate(false);paint()});
   bind(".pick",i=>{
    j.patches[slot]=i?ids[i-1]:null;
    rotate(false);paint();
    stage.scrollIntoView({block:"nearest"});
   });
   one("#jsSearch").oninput=e=>{
    const q=e.target.value.trim().toLowerCase();
    buttons(".pick").forEach((b,i)=>b.hidden=i>0&&!b.textContent.toLowerCase().includes(q));
    one(".pick").scrollTop=0;schedulePinImages();
   };
   for(const [s,key] of [["#jsName","label"],["#jsNo","number"]]){
    const el=one(s);el.value=d[key];el.onfocus=()=>rotate(true);
    el.oninput=()=>{d[key]=el.value=el.value.toUpperCase().replace(key==="label"?/[^A-Z0-9_ -]/g:/\D/g,"").slice(0,el.maxLength);paint()};
   }
   one("#jsSave").onclick=()=>{
    const {color,label,number,light,featured,jersey}=d;
    save({color,label,number,light,featured,jersey});
   };
   schedulePinImages();
  }
  spin.style.transition="none";rotate(j.back);paint();
  requestAnimationFrame(()=>{spin.style.transition=""});
 }
 return {open,art};
})();
