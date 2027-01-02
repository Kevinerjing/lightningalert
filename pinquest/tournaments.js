const Tournaments=(()=>{
 const clean=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\bjunior\b/g,"jr").replace(/[^a-z0-9]/g,"");
 const aliases={
  nydynamo:"newyorkdynamo",njcolonials:"newjerseycolonials",apraiders:"ajaxpickeringraiders",
  gobblueshockey:"gobblues",gihakorea31:"gihakorea",ottawajr67saaa:"ottawajr67s",
  oswegobucs:"oswegobuccaneers",kazakhstanselect:"kazakhstanselects",ottawamyers:"ottawamyersautomotive",
  njdevilselite:"newjerseyyouthdevilselite",ottawavalleysilver7:"ottawavalleysilverseven",
  silverseven:"ottawavalleysilverseven",valleyeagles:"syracusevalleyeagles"
 };
 function key(s){
  const k=clean(s.split(" · ")[0].replace(/\s+(?:U1[0-3] )?(?:AAA|AA|A[12]|B[1-5]|C[12]|T[12]|White|Black|Silver|Blue|Team A)$/i,""));
  return aliases[k]||k;
 }
 const qty=(n,noun)=>n+" "+noun+(n===1?"":"s");
 const unique=rows=>[...new Set(rows.flatMap(t=>t.pins))];
 const have=i=>linked()&&count(i)>0;
 function match(e){
  const index=new Map();
  for(const [i,p] of Object.entries(catalog)){
   const k=key(p[0]);
   if(!index.has(k))index.set(k,[]);
   index.get(k).push(+i);
  }
  return e.teams.map(([division,name,override])=>({division,name,pins:override?.filter(i=>catalog[i])??index.get(key(name))??[]}));
 }
 // Rasterize once per pin so scrolling never depends on SVG clip IDs or filtered inline spans.
 const thumbs=new Map();
 async function thumbnail(id,gray){
  const [, , ,w,h,points,jpeg]=catalog[id],art=window.pinRestorations?.[id];
  const restored=art&&jpeg?.length===art[3];
  const src=restored?"data:image/webp;base64,"+art[2]:photoURL(id,jpeg);
  const img=new Image();
  for(let attempt=0;attempt<2;attempt++){
   try{
    await new Promise((resolve,reject)=>{
     img.onload=resolve;img.onerror=reject;
     img.src=attempt&&!src.startsWith("data:")?src+"&retry=1":src;
    });
    break;
   }catch(err){if(attempt)throw err}
  }
  const c=document.createElement("canvas");c.width=c.height=144;
  const ctx=c.getContext("2d"),width=restored?img.naturalWidth:w,height=restored?img.naturalHeight:h;
  const scale=140/Math.max(width,height);
  ctx.translate((144-width*scale)/2,(144-height*scale)/2);
  ctx.scale(scale,scale);
  if(!restored){
   const xy=points?.trim?.().split(/[ ,]+/).map(Number);
   if(xy?.length>=6&&xy.length%2===0&&xy.every(Number.isFinite)){
    ctx.moveTo(xy[0],xy[1]);
    for(let j=2;j<xy.length;j+=2)ctx.lineTo(xy[j],xy[j+1]);
    ctx.closePath();
   }else ctx.ellipse(width/2,height/2,width/2,height/2,0,0,Math.PI*2);
   ctx.clip();
  }
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(img,0,0,width,height);
  if(gray){
   const data=ctx.getImageData(0,0,144,144),p=data.data;
   for(let j=0;j<p.length;j+=4){
    p[j]=p[j+1]=p[j+2]=.299*p[j]+.587*p[j+1]+.114*p[j+2];
    p[j+3]*=.72;
   }
   ctx.putImageData(data,0,0);
  }
  return c.toDataURL();
 }
 function fillThumb(slot){
  const id=+slot.parentNode.dataset.pin,gray=linked()&&!have(id),k=id+":"+gray;
  if(!thumbs.has(k)){
   if(thumbs.size>=300)thumbs.delete(thumbs.keys().next().value);
   thumbs.set(k,thumbnail(id,gray).catch(err=>{thumbs.delete(k);throw err}));
  }
  thumbs.get(k).then(url=>{
   if(!slot.isConnected)return;
   const pic=new Image();pic.alt="";pic.src=url;slot.replaceChildren(pic);
  }).catch(()=>{slot.textContent="◇";slot.title="Open pin details"});
 }
 const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting&&entry.target.isConnected){
   observer.unobserve(entry.target);fillThumb(entry.target);
  }
 },{rootMargin:"600px"}):null;
 const styles=document.createElement("style");
 styles.textContent=`
 #tour{--ink:#153653;--paper:#edf5fa;--blue:#155ba5;line-height:1.4;padding-bottom:44px}
 .night #tour{--ink:#eff7ff;--paper:#1c2a38;--blue:#93caff}
 #tour :is(button,input,select,textarea){font:inherit;min-height:44px;max-width:100%;box-sizing:border-box}
 #tour button{font-weight:700;cursor:pointer}
 #tour .cover{display:block;width:100%;text-align:left;padding:18px;margin:14px 0;border-radius:20px;background:linear-gradient(120deg,#102c51,#136491)!important;color:white!important;border:0;overflow:hidden}
 #tour .cover.bell{background:linear-gradient(120deg,#151e39,#514571)!important}
 #tour .cover :is(b,small,strong){display:block;color:white!important}
 #tour .cover strong{font-size:clamp(20px,5vw,30px);line-height:1.1;margin:9px 0}
 #tour .crest{float:right;width:68px;height:68px;object-fit:contain;background:white;border-radius:15px;padding:5px;margin:0 0 6px 8px}
 #tour .stamp{float:right;border:2px solid #ffda8b;border-radius:50%;width:60px;height:60px;display:grid;place-items:center;color:#ffda8b;margin-left:6px}
 #tour progress{display:block;width:100%;height:10px;margin:15px 0 8px;accent-color:#ffc452}
 #tour a{color:var(--blue);font-weight:700}
 #tour .filters{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0}
 #tour .filters>*{width:100%;min-width:0;margin:0}
 #tour .filters input{grid-column:1/-1}
 #tour .entry{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 2px;border-bottom:1px solid #8299ad55;color:var(--ink);overflow-wrap:anywhere}
 #tour .entry small{display:block;color:var(--blue)}
 #tour .art{display:flex;flex-wrap:wrap;justify-content:flex-end;max-width:58%;flex-shrink:0;row-gap:6px}
 #tour .art button{width:46px;padding:1px;flex:0 0 46px;background:transparent!important;border:none;margin:0}
 #tour .thumb{display:grid;place-items:center;height:46px;width:44px;overflow:hidden;color:var(--blue)}
 #tour .thumb img{display:block;width:44px;height:44px;object-fit:contain;margin:0;filter:none;border-radius:0}
 #tour .art small{font-size:10px;letter-spacing:0;white-space:nowrap}
 #tour .summary{padding:12px;background:var(--paper);color:var(--ink);border-radius:14px;margin:10px 0}
 #tour #preview,#tour #directory{max-height:220px;overflow:auto;white-space:pre-line;font-size:14px} #tour label{display:block;margin:10px 0;font-weight:650}
 #tour form :is(input:not([type=checkbox]),textarea,select){width:100%;display:block;font-weight:400}
 #tour textarea{height:240px;white-space:pre;overflow:auto}
 #tour [type=checkbox]{width:22px;vertical-align:middle}
 #tour .actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between}
 `;
 document.head.append(styles);
 let root,events,admin,session=0;
 const el=s=>root.querySelector(s);
 const btn=(s,f)=>{const b=document.createElement("button");b.textContent=s;b.onclick=f;return b};
 const home=()=>go(0);
 const day=s=>new Date(s+"T12:00Z").toLocaleDateString("en-CA",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
 async function api(body){
  const r=await fetch("./club/tournaments",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
  const d=await r.json().catch(()=>({error:"Tournaments unavailable."}));
  if(!r.ok||d.error)throw Error(d.error||"Could not load events.");
  return d;
 }
 async function open(mode){
  const ticket=++session;
  admin=mode==="admin";
  main.innerHTML='<div id="tour"><p>Loading tournaments…</p></div>';
  root=main.querySelector("#tour");
  try{
   const [data]=await Promise.all([api(admin?{action:"list"}:null),refreshCatalog().catch(()=>{})]);
   if(session!==ticket||!root.isConnected)return;
   events=data.events.sort((a,b)=>b.start.localeCompare(a.start));
   const event=events.find(e=>e.id===mode);
   if(event&&!admin)passport(event);else list();
  }catch(e){if(ticket===session){root.textContent=e.message;root.append(btn("Try again",()=>open(mode)),btn("Back",home))}}
 }
 function cover(e,rows,clickable){
  const now=new Date().toLocaleDateString("sv-SE",{timeZone:"America/Toronto"});
  const days=Math.round((Date.parse(e.start)-Date.parse(now))/86400000);
  const state=e.hidden?"Hidden":days>0?"Starts in "+days+(days===1?" day":" days"):now>e.end?"Completed":"Live";
  const all=unique(rows),n=all.filter(have).length;
  const box=document.createElement(clickable?"button":"div");
  box.className="cover"+(e.id==="bell-2026"?" bell":"");
  box.innerHTML=`<span class=stamp>${esc(e.edition)}</span><small>${esc(state)} · ${qty(rows.length,"team")}</small><strong>${esc(e.name)}</strong><small>${esc(e.city)} · ${day(e.start)} – ${day(e.end)}</small><progress value="${n}" max="${all.length||1}"></progress><b>${linked()?n+" / "+qty(all.length,"pin")+" collected":qty(all.length,"matching pin")} ${clickable?"→":""}</b>`;
  if(e.logo){
   const image=new Image();image.className="crest";image.alt=e.name+" · "+e.edition+" edition";image.referrerPolicy="no-referrer";
   image.onload=()=>box.querySelector(".stamp")?.replaceWith(image);image.src=e.logo;
  }
  if(clickable)box.onclick=()=>admin?edit(e):passport(e);
  return box;
 }
 function list(){
  root.innerHTML='<div class=actions><button id=back>‹ Back</button><h1>'+(admin?"Manage tournaments":"Tournaments")+'</h1></div>';
  el("#back").onclick=admin?()=>open():home;
  if(admin)root.append(btn("+ New tournament",()=>edit({rev:0,teams:[]})));
  if(!events.length)root.append("No tournaments yet.");
  for(const e of events)root.append(cover(e,match(e),true));
  scrollTo(0,0);
 }
 function passport(e){
  const rows=match(e),all=unique(rows),got=all.filter(have).length;
  root.replaceChildren(btn("‹ Tournaments",list),cover(e,rows,false));
  const nav=document.createElement("div");nav.className="actions";root.append(nav);
  if(e.source){const a=document.createElement("a");a.href=e.source;a.textContent="Official teams ↗";a.rel="noopener noreferrer";a.target="_blank";nav.append(a)}
  if(e.id==="quebec-2027"&&!e.logo){const a=document.createElement("a");a.href="https://www.tournoipee-wee.qc.ca/fr/page/nos_logos/nos_logos.html";a.target="_blank";a.rel="noopener noreferrer";a.textContent="Official logo ↗";nav.append(a)}
  if(linked())nav.append(btn("Trading",()=>go(4)));
  const body=document.createElement("div");root.append(body);
  body.innerHTML=`<h2>Team passport</h2><div class=summary>${rows.filter(r=>r.pins.length).length} of ${rows.length} ${rows.length===1?"team entry has":"team entries have"} matching club pins. Each pin counts once across divisions.${linked()?"<br>Milestones · "+[1,5,10,25,50].filter(k=>k<=all.length).map(k=>(got>=k?"🏅":"○ ")+k).join("　"):""}</div><div class=filters><input type=search aria-label="Find a team" placeholder="Find a team"><select aria-label="Division"><option value="">All divisions</option>${[...new Set(rows.map(r=>r.division))].map(d=>"<option>"+esc(d)+"</option>").join("")}</select><select aria-label="Collection status"><option>All teams</option><option>Matched</option><option>Unmatched</option>${linked()?"<option>Collected</option><option>Missing pins</option><option>Spare pins</option>":""}</select></div><small role=status></small><div id=teamsList></div>`;
  const [search,division,status]=body.querySelectorAll("input,select");
  function render(){
   const q=clean(search.value);
   const show=rows.filter(t=>(!division.value||division.value===t.division)&&clean(t.name).includes(q)&&[true,t.pins.length,!t.pins.length,t.pins.some(have),t.pins.some(i=>!have(i)),t.pins.some(i=>count(i)>1)][status.selectedIndex]);
   el("[role=status]").textContent=qty(show.length,"team")+" · "+qty(unique(show).length,"distinct pin");
   el("#teamsList").innerHTML=show.map(t=>`<div class=entry><div><b>${esc(t.name)}</b><small>${esc(t.division)}${t.pins.length?"":" · No match yet"}</small></div><div class=art>${t.pins.map(i=>`<button data-pin="${i}" aria-label="Pin ${i}"><span class=thumb aria-hidden=true>·</span><small>${have(i)?"✓ "+count(i):"#"+i}</small></button>`).join("")}</div></div>`).join("")||"<p>No teams match these filters.</p>";
   observer?.disconnect();
   for(const slot of el("#teamsList").querySelectorAll(".thumb"))observer?observer.observe(slot):fillThumb(slot);
  }
  search.oninput=division.onchange=status.onchange=render;
  el("#teamsList").onclick=ev=>{const b=ev.target.closest("[data-pin]");if(b){detail(+b.dataset.pin);modal.addEventListener("close",()=>{if(body.isConnected&&page===5){const y=scrollY;passport(e);const controls=root.querySelectorAll("input,select");controls[0].value=search.value;controls[1].value=division.value;controls[2].selectedIndex=status.selectedIndex;controls[0].oninput();scrollTo(0,y)}},{once:true})}};
  render();scrollTo(0,0);
 }
 function edit(e){
  root.replaceChildren(btn("‹ Manage tournaments",list));
  const f=document.createElement("form");root.append(f);
  const fields={name:"Event name",city:"Location",edition:"Edition",start:"First day",end:"Last day",source:"Official teams URL",logo:"Authorized logo URL"};
  for(const [k,title] of Object.entries(fields)){
   const l=document.createElement("label"),i=document.createElement("input");
   l.textContent=title;i.name=k;i.value=e[k]||"";
   i.type=["start","end"].includes(k)?"date":["logo","source"].includes(k)?"url":"text";
   i.required=i.type!=="url";l.append(i);f.append(l);
  }
  const box=document.createElement("div");f.append(box);
  box.innerHTML='<label><input type=checkbox name=hidden> Hide from public listing</label><label>Teams · one per line<textarea required name=teams placeholder="U12 B/A | Kanata Blazers"></textarea></label><p>Division | Team | optional pin IDs separated by commas. Leave IDs blank for automatic matching or enter – to block a match.</p><details><summary>Pin directory</summary><div id=directory></div></details><details open><summary>Check matches</summary><input type=search placeholder="Filter by team"><div id=preview></div></details><p role=alert></p><button class="full cta">Save tournament</button>';
  el("#directory").innerText=Object.entries(catalog).map(([id,p])=>id+" · "+p[0]).join("\n");
  const area=f.elements.teams,filter=el("input[type=search]"),message=el("[role=alert]");
  f.elements.hidden.checked=!!e.hidden;
  area.value=e.teams.map(([d,t,a])=>d+" | "+t+(a?" | "+(a.join(",")||"-"):"")).join("\n");
  function parse(){
   return area.value.split("\n").filter(s=>s.trim()).map((s,i)=>{
    const [d,t,v,extra]=s.split("|").map(s=>s.trim());
    if(!d||!t||extra!==undefined)throw Error("Check team line "+(i+1));
    if(!v)return [d,t];
    if(/^[-–]$/.test(v))return [d,t,[]];
    const ids=v.split(",").map(n=>n.trim());
    if(ids.some(n=>!/^\d+$/.test(n)||!catalog[+n]))throw Error("Check pin IDs on line "+(i+1));
    return [d,t,[...new Set(ids.map(Number))]];
   });
  }
  function preview(){
   try{
    const rows=match({teams:parse()});
    el("#preview").innerText=qty(unique(rows).length,"distinct pin")+" · "+rows.filter(t=>!t.pins.length).length+" unmatched\n"+rows.filter(t=>clean(t.name).includes(clean(filter.value))).map(t=>t.division+" · "+t.name+" → "+(t.pins.join(", ")||"—")).join("\n");
   }catch(err){el("#preview").textContent=err.message}
  }
  area.oninput=filter.oninput=preview;preview();
  f.onsubmit=async ev=>{
   ev.preventDefault();
   const submit=f.querySelector(".cta");submit.disabled=true;
   try{
    const data=Object.fromEntries(new FormData(f));
    await api({action:"save",event:{...data,id:e.id,rev:e.rev,hidden:f.elements.hidden.checked,teams:parse()}});
    if(f.isConnected){notify("Tournament saved.");open("admin")}
   }catch(err){message.textContent=err.message}finally{submit.disabled=false}
  };
  scrollTo(0,0);
 }
 return {open};
})();
