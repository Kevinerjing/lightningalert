import {auth} from "./catalog.js";

export async function onRequestGet({env,request}){
  const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","X-Robots-Tag":"noindex"};
  let status=503;
  try{
    const user=await auth(env.PINQUEST_DB,request,env);
    status=!user?401:user.admin?200:403;
  }catch{}
  const message={401:"Sign in to PinQuest with your admin account, then open Pins.",403:"Full admin access is required to manage pins.",503:"Pin management is temporarily unavailable."};
  return new Response(status===200?page:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>PinQuest</title><link rel="stylesheet" href="/pinquest/admin-theme.css?v=1"><script src="/pinquest/admin-theme.js?v=1"></script><main style="font:18px system-ui;margin:12vh auto;padding:1rem;max-width:32rem"><h1>PinQuest</h1><p>'+message[status]+'</p><a href="/pinquest/">Back to PinQuest</a></main>',{status,headers});
}

const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pins · PinQuest</title><link rel="stylesheet" href="/pinquest/admin-theme.css?v=1"><script src="/pinquest/admin-theme.js?v=1"></script>
<style>
*{box-sizing:border-box}body{margin:0;color:#182535;background:#f6f7f9;font:15px system-ui}header,nav,.row,.hero,.actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between;padding:14px max(4%,(100vw - 1150px)/2);border-bottom:1px solid #ddd;background:white}a{color:#9e311b;font-weight:650;text-underline-offset:3px;overflow-wrap:anywhere}header a{text-decoration:none}.brand{display:flex;align-items:center;font-size:20px;color:#17273a;gap:8px}main{max-width:1180px;padding:20px 16px;margin:auto}h1{margin:0 0 12px;font-size:30px}h2{margin:4px 0 8px;font-size:21px;overflow-wrap:anywhere}small,p,#count{color:#526177;font-size:14px;line-height:1.45}p{margin:7px 0}.layout{display:grid;grid-template-columns:minmax(290px,2fr) minmax(0,3fr);gap:20px;align-items:start}aside,form{padding:20px;background:white;border:1px solid #dde2e9;border-radius:18px}input,select,textarea,button{font:inherit;border-radius:10px;color:inherit;border:1px solid #c5cfda;background:white;padding:11px;max-width:100%;min-height:44px}input,textarea,select{width:100%;margin:5px 0 10px;font-size:16px}button{cursor:pointer;font-weight:650}button:disabled{opacity:.55;cursor:default}button:hover:enabled{background:#fbeee9}button.primary,button.primary:hover:enabled{background:#b8381b;color:white;border-color:#b8381b}.filters{display:flex;gap:6px;flex-wrap:wrap}.filters button{font-size:13px;padding:7px 10px;min-height:36px;border-radius:20px}.filters [aria-pressed=true]{background:#182535;color:white}#list{overflow-y:auto;max-height:65vh}.item{display:flex;text-align:left;width:100%;gap:14px;align-items:center;padding:10px;border:1px solid transparent;border-bottom-color:#eef1f4;overflow-wrap:anywhere}.item[aria-current=true]{background:#fff5ef;border-color:#eea58d}.item small{display:block;font-weight:400}.item img{width:64px;height:62px;object-fit:contain;flex:none}.hero img{width:118px;height:112px;object-fit:contain}.hero div{flex:1;min-width:130px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}label{display:block;font-weight:600;font-size:14px}label input,textarea,select{font-weight:400}.wide{grid-column:1/-1}details{padding:14px;background:#eef5fb;border-radius:14px;margin:14px 0}summary{font-weight:700;cursor:pointer;color:#164877}.actions{position:sticky;bottom:0;background:white;border-top:1px solid #ddd;padding:12px 0}.actions span{flex:1;font-size:14px}#draft label{display:flex;gap:9px;align-items:flex-start;padding:8px 0;overflow-wrap:anywhere}input[type=checkbox]{width:20px;height:20px;min-height:0;margin:0;flex:none}#draft a{display:block;padding:5px 0}#msg{color:#08644d}#msg.error,#error{color:#a32a17}button:focus-visible,input:focus,select:focus,textarea:focus{outline:3px solid #5299d8} [hidden]{display:none!important}
@media(max-width:740px){.layout{display:block}#list{max-height:245px}form{margin-top:14px}header{padding:12px 16px}aside,form{padding:14px}.hero img{width:96px;height:94px}main{padding:16px 10px}.grid{gap:0 8px}.actions{padding-bottom:max(12px,env(safe-area-inset-bottom))}.actions span{flex-basis:100%}}
#pinAuditPanel{margin:12px 0;padding:12px 14px;background:#f1f5fa;border-radius:10px}#pinAuditPanel details{margin:0;padding:6px 0;background:transparent}#related:empty{display:none}.flag{font-size:12px;font-weight:600;color:#954620;margin-top:4px}.flag.done{color:#16644c}.filters{gap:5px}.filters button{padding:5px 9px;min-height:33px}.filters button[aria-pressed=true]:hover{background:#182535}#extra{margin:8px 0;background:#f6f7f9;padding:10px}#extra .filters{margin-top:8px}</style>
<header><a class="brand" href="/pinquest/"><img alt="" src="/pinquest/logo-pq.png" width="38">PinQuest</a><nav><b>Pins</b><a href="./users">Users</a><a href="../training/">Pin Lab</a></nav></header>
<main><div class="row" style="justify-content:space-between;margin-bottom:12px"><h1>Manage pins</h1><button class="primary" id="add" disabled>＋ Add pin</button></div><p id="error" role="alert"></p><div class="layout"><aside>
<input type="search" id="search" placeholder="Search by ID, name, city or event" aria-label="Search pins">
<div class="filters"><button data-mode="all"></button><button data-mode="needs"></button><button data-mode="story"></button><button data-mode="unassigned"></button><button data-mode="both"></button></div>
<details id="extra"><summary>More filters</summary><div class="filters"><button data-mode="none"></button><button data-mode="shared"></button><button data-mode="automatic"></button><button data-mode="unknown"></button><button data-mode="location"></button><button data-mode="identity"></button><button data-mode="unmapped"></button><button data-mode="city"></button><button data-mode="year"></button><button data-mode="event"></button><button data-mode="source"></button><button data-mode="edited"></button></div>
<p>Needs review includes missing countries, flagged names, missing or shared stories, and rarity without a manual rating. City, source, year and event are separate checks.</p>
<p>Story + rarity missing means no individual story and no manual rating. Counts follow your search.</p></details>
<p id="count" role="status">Loading pins…</p><div id="list"></div></aside>
<form id="edit" hidden><div class="hero"><img id="photo" alt=""><div><small id="number"></small><h2 id="title"></h2><small id="place"></small></div></div>
<section id="pinAuditPanel" hidden><strong id="auditLine"></strong><p id="related"></p><details id="original"><summary>Read existing story</summary><div id="existing"></div></details></section>
<section id="upload" hidden>
<label>Upload image<input type="file" id="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
<div id="tools" hidden>
<canvas id="imageCanvas" style="display:block;max-width:100%;max-height:390px;margin:auto;cursor:crosshair;touch-action:manipulation"></canvas>
<p>Use Auto outline on a plain background, or select Trace and tap around the pin in order. Use Full image for a ready-made cutout.</p>
<div class="row"><button type="button" id="rotate">Rotate ↻</button><button type="button" id="auto">Auto outline</button><button type="button" id="whole">Full image</button><button type="button" id="trace">Trace</button><button type="button" id="undo">Undo point</button><button type="button" id="preview">Preview</button></div>
</div>
<p id="cropNote" role="status"></p>
<label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="confirmPhoto" checked>The preview shows one pin with no personal information. I can share it publicly.</label>
<div id="matches" style="margin:14px 0;font-size:14px"></div></section>
<details id="research"><summary>✦ AI · Research &amp; fill</summary>
<p>Check the pin preview and your clue against web sources using OpenAI. Do not include personal information.</p>
<label>Optional clue<input id="hint" maxlength="160" placeholder="Tournament, team or season"></label>
<button type="button" id="ask">Research pin</button><p id="note" role="status"></p><div id="draft"></div>
<button type="button" id="apply" hidden>Apply selected fields</button></details>
<div class="grid">
<label class="wide">Pin name &amp; edition<input required id="name" maxlength="90"></label>
<label>City / province<input id="city" maxlength="60" placeholder="Ottawa"></label>
<label>Province / state code<input id="region" maxlength="40" placeholder="ON"></label>
<label>City latitude<input id="lat" maxlength="14" placeholder="45.42"></label>
<label>City longitude<input id="lng" maxlength="14" placeholder="-75.70"></label>
<p>Public city centres only. Leave coordinates blank if uncertain. <a id="geoRef" target="_blank" rel="noopener noreferrer" hidden>Location source</a></p>
<label>Country<input id="country" maxlength="60" placeholder="Canada"></label>
<label>Season or year<input id="year" maxlength="15" placeholder="2026–27"></label>
<label>Rarity<select id="tier"><option value="Default">Use estimate if available</option><option>Common</option><option>Uncommon</option><option>Rare</option><option>Epic</option><option>Insane</option><option>Legendary</option><option>Mythic</option><option>Godly</option></select></label>
<label class="wide">Tournament / event<input id="event" maxlength="85"></label>
<label class="wide">Public description / pin story<textarea id="description" rows="3" maxlength="420"></textarea></label>
<label class="wide">Source link<input type="url" id="source" maxlength="600" placeholder="https://"></label></div>
<p>Saved changes are public. The pin ID, photo and collections stay the same.</p>
<div class="actions"><span role="status" id="msg"></span><button type="button" id="reset">Discard</button><button class="primary" id="save">Save changes</button></div>
</form></div></main>
  <script src="/pinquest/catalog.js?v=f0944e9af"></script>
  <script src="/pinquest/series2.js?v=e3cd9c588"></script>
  <script src="/pinquest/series3.js?v=13fe508f6"></script>
  <script src="/pinquest/perth.js"></script>
  <script src="/pinquest/catalog-detail.js?v=hawks-profile-4"></script>
  <script src="/pinquest/series4.js?v=3d69fd2b7"></script>
  <script src="/pinquest/series5.js?v=841afce3f"></script>
  <script src="/pinquest/catalog-20270101-1.js"></script>
  <script src="/pinquest/catalog-20270101-2.js?v=2"></script>
<script src="/pinquest/locations.js"></script><script src="/pinquest/discover-story.js?v=stories20270101a"></script>
<script>
delete catalog[117];
function photoURL(id,jpeg){return jpeg?'data:image/jpeg;base64,'+jpeg:'/pinquest/club/catalog?image='+Number(id)}
const el=id=>document.getElementById(id), api='/pinquest/club/catalog',fields=['name','city','country','year','event','description','source','region','lat','lng'];
const labels=['Name','City','Country','Year','Event','Description','Source','Region','Latitude','Longitude'];
let info={},ratings={},mode='all',selected=null,baseline='',saving=false,ticket=0;
const read=()=>Object.fromEntries(fields.map(k=>[k,el(k).value.trim()]));
const snapshot=()=>JSON.stringify([read(),el('tier').value]);
const dirty=()=>selected!==null&&(baseline!==snapshot()||(selected==='new'&&!!original));
function status(t,bad=false){el('msg').textContent=t;el('msg').className=bad?'error':''}
function refresh(){
 el('save').disabled=saving||!dirty();el('reset').disabled=saving||(selected!=='new'&&!dirty());
 if(!saving)status(dirty()?'Unsaved changes':'');
}
async function post(action,args){
 const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...args})});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Request failed');return data;
}
let audit={};
const auditFilters={all:'All',needs:'Needs review',story:'No individual story',none:'No story',shared:'Shared only',unassigned:'No manual rarity',automatic:'Estimated rarity',unknown:'Unknown rarity',both:'Story + rarity missing',unmapped:'No city marker',location:'Missing country',identity:'Check name',city:'Missing city',source:'Missing source',year:'Missing year',event:'Missing event',edited:'Edited'};
function pinValues(id){
 const [name,city,country]=catalog[id];
 return {name,city,country,...([26,28,30,37,39].includes(+id)?{event:"Bell Capital Cup",year:({"30":"2026–27","39":"2022"})[id]||""}:{}),...info[id]};
}
function auditCatalog(){
 audit=window.pinAudit(catalog,info,ratings);
 for(const [id,r] of Object.entries(audit)){
  const v=pinValues(id);r.unmapped=!v.lat||!v.lng;r.year=!v.year;r.event=!v.event;r.all=true;
 }
}
function auditText(id){
 const a=audit[id];
 return [a.identity?'Check name':'',a.location?'No country':'',a.storyLabel,'Rarity: '+a.rateLabel].filter(Boolean).join(' · ');
}
function displayAudit(id){
 const a=audit[id],panel=el('pinAuditPanel');panel.hidden=false;
 el('auditLine').textContent=auditText(id)+(a.reason?' — '+a.reason+' Production count unverified.':'');
 el('related').textContent=a.shared?'Shared text with '+a.others.map(i=>'#'+i).join(', ')+'. Add a story specific to this pin below.':a.none?'Add a verified story below. The year and event alone do not count.':'';
 el('original').hidden=!a.slides.length;
 el('existing').replaceChildren();
 for(const [heading,body] of a.slides){
  const p=document.createElement('p');p.textContent=heading+' — '+body;el('existing').append(p);
 }
}
function show(id){
 if(saving)return;
 ticket++;selected=id;loadToken++;compareToken++;original=null;prepared=null;
 el('photo').hidden=false;el('upload').hidden=true;el('save').textContent='Save changes';el('reset').textContent='Discard';
 const [name,city,country]=catalog[id];
 const v=pinValues(id);displayAudit(id);
 el('photo').src=photoURL(id,catalog[id][6]);el('photo').alt=name;
 el('number').textContent='PIN #'+id;el('title').textContent=name;
 el('geoRef').hidden=!v.geoSource;if(v.geoSource)el('geoRef').href=v.geoSource;
 el('place').textContent=[city,country].filter(Boolean).join(' · ')||'Location pending';
 fields.forEach(k=>el(k).value=v[k]||'');el('tier').value=ratings[id]||'Default';
 el('edit').hidden=false;el('research').open=false;el('hint').value='';el('draft').replaceChildren();
 el('apply').hidden=true;el('ask').disabled=false;el('note').textContent='';
 baseline=snapshot();refresh();
 for(const item of el('list').children)item.setAttribute('aria-current',String(item.dataset.id===id));
}
function render(){
 const q=el('search').value.trim().toLowerCase().replace(/^#/,'');
 const all=Object.keys(catalog),pool=all.filter(id=>{
  const [n,c,t]=catalog[id],v=pinValues(id);
  return [id,n,c,t,v.event,v.year,v.description].join(' ').toLowerCase().includes(q);
 });
 for(const btn of document.querySelectorAll('[data-mode]')){
  const key=btn.dataset.mode;
  btn.textContent=auditFilters[key]+' ('+pool.filter(id=>audit[id][key]).length+')';
  btn.setAttribute('aria-pressed',String(mode===key));
 }
 const matches=pool.filter(id=>audit[id][mode]
 ).sort((a,b)=>Number(b===q)-Number(a===q)||catalog[a][0].localeCompare(catalog[b][0]));
 el('count').textContent=auditFilters[mode]+' · '+matches.length+' of '+all.length+(all.length===1?' pin':' pins');
 const list=el('list');list.replaceChildren();
 for(const id of matches){
  const [n,c,t]=catalog[id],button=document.createElement('button'),img=document.createElement('img'),text=document.createElement('span'),small=document.createElement('small');
  button.type='button';button.className='item';button.dataset.id=id;button.setAttribute('aria-current',String(selected===id));
  img.loading='lazy';img.alt='';img.src=photoURL(id,catalog[id][6]);
  text.textContent=n;small.textContent='#'+id+' · '+([c,t].filter(Boolean).join(', ')||'Location pending');text.append(small);
  const tag=document.createElement('small');tag.className=audit[id].needs?'flag':'flag done';tag.textContent=auditText(id);text.append(tag);button.append(img,text);
  button.onclick=()=>{
   if(saving)return;
   if(selected!==id){if(dirty()&&!confirm('Discard unsaved changes?'))return;show(id)}
   if(matchMedia('(max-width:740px)').matches)el('edit').scrollIntoView({block:'start'});
  };list.append(button);
 }
 if(!matches.length)list.textContent='No results. Try a different search or filter.';
 if(!saving&&selected!=='new'&&!dirty()&&!matches.includes(selected)){
  if(matches.length)show(matches[0]);else{selected=null;ticket++;el('edit').hidden=true}
 }
}
el('search').oninput=render;
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>{
 mode=button.dataset.mode;
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b===button));render();
};
el('edit').oninput=refresh;
el('reset').onclick=()=>{
 if(selected!=='new')return show(selected);
 if(dirty()&&!confirm('Discard this new pin?'))return;
 loadToken++;compareToken++;ticket++;selected=null;original=prepared=null;el('edit').hidden=true;render()
};
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});
function link(url){
 const a=document.createElement('a');a.href=url;if(a.protocol!=='https:')return;
 a.textContent=a.hostname+' ↗';a.target='_blank';a.rel='noopener noreferrer';el('draft').append(a)
}
async function decodePhoto(src){const im=new Image();im.src=src;await im.decode();return im}
// Estimate a silhouette locally when the edge background is consistent.
// Flood from the perimeter, then walk the largest closed foreground boundary.
function traceLocal(im,alpha=false){
 const n=144,c=document.createElement("canvas");c.width=c.height=n;
 const g=c.getContext("2d");g.drawImage(im,0,0,n,n);
 const pixels=g.getImageData(0,0,n,n).data,edge=[];
 for(let k=0;k<n;k++)edge.push(k,n*k,n*k+n-1,n*(n-1)+k);
 if(alpha)for(let i=0;i<pixels.length;i+=4)pixels[i]=pixels[i+1]=pixels[i+2]=pixels[i+3]>100?255:0;
 const bg=[0,1,2].map(j=>edge.map(i=>pixels[4*i+j]).sort((a,b)=>a-b)[edge.length/2]);
 const diff=i=>Math.max(...bg.map((v,j)=>Math.abs(pixels[i*4+j]-v)));
 const limit=edge.map(diff).sort((a,b)=>a-b)[Math.floor(edge.length*.88)]+14;
 if(!alpha&&limit>80)return [];
 const seen=new Uint8Array(n*n),q=[];
 function visit(i){if(i>=0&&i<seen.length&&!seen[i]&&(alpha?pixels[i*4]===0:diff(i)<Math.max(21,limit))){seen[i]=1;q.push(i)}}
 edge.forEach(visit);
 for(let k=0;k<q.length;k++){const i=q[k];if(i%n)visit(i-1);if(i%n<n-1)visit(i+1);visit(i-n);visit(i+n)}
 const lines=new Map(),m=n+1;
 for(let i=0;i<n*n;i++)if(!seen[i]){
  const x=i%n,y=Math.floor(i/n),p=y*m+x;
  if(!y||seen[i-n])lines.set(p,p+1);
  if(x===n-1||seen[i+1])lines.set(p+1,p+m+1);
  if(y===n-1||seen[i+n])lines.set(p+m+1,p+m);
  if(!x||seen[i-1])lines.set(p+m,p);
 }
 let best=[],area=n*n*.16;
 while(lines.size){
  let p=lines.keys().next().value,start=p,a=0,path=[];
  while(lines.has(p)){
   const b=lines.get(p);lines.delete(p);path.push([p%m,Math.floor(p/m)]);
   a+=(p%m)*Math.floor(b/m)-(b%m)*Math.floor(p/m);p=b;
  }
  if(p===start&&a>area&&a<1.85*n*n){best=path;area=a}
 }
 return best.filter((_,i)=>i%Math.ceil(best.length/110)===0).map(([x,y])=>[Math.round(x*im.width/n),Math.round(y*im.height/n)]);
}
const fingerprints=new Map();
function signature(im){
 const c=document.createElement("canvas");c.width=c.height=12;const g=c.getContext("2d");
 g.imageSmoothingQuality="high";g.drawImage(im,0,0,12,12);
 return g.getImageData(0,0,12,12).data;
}
let prepared=null,original=null,outline=[],loadToken=0,compareToken=0;
const canvas=el('imageCanvas');
function clearPreview(){
 prepared=null;ticket++;compareToken++;el('ask').disabled=false;el('draft').replaceChildren();el('note').textContent='';
 el('apply').hidden=true;el('confirmPhoto').checked=true;el('photo').hidden=true;el('matches').replaceChildren();refresh()
}
function startAdd(){
 if(saving||dirty()&&!confirm('Discard unsaved changes?'))return;
 el('pinAuditPanel').hidden=true;selected='new';loadToken++;original=null;outline=[];
 el('edit').hidden=false;el('upload').hidden=false;el('tools').hidden=true;el('hint').value='';el('file').value='';
 el('number').textContent='NEW PIN';el('title').textContent='Add a pin';
 el('place').textContent='One collectible per photo';
 el('save').textContent='Publish pin';el('reset').textContent='Cancel';el('research').open=false;el('cropNote').textContent='';
 el('geoRef').hidden=true;fields.forEach(k=>el(k).value='');el('tier').value='Default';baseline=snapshot();clearPreview();
 for(const item of el('list').children)item.setAttribute('aria-current','false');
 el('edit').scrollIntoView({block:'start'});
}
el('add').onclick=startAdd;
function paint(){
 canvas.width=original.width;canvas.height=original.height;
 const g=canvas.getContext('2d');g.drawImage(original,0,0);
 if(!outline.length)return;
 const width=Math.max(canvas.width,canvas.height)/250;
 g.beginPath();outline.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 g.strokeStyle='#00f6b4';g.lineWidth=width;g.stroke();
 for(const [x,y] of outline){g.beginPath();g.arc(x,y,width,0,Math.PI*2);g.fillStyle='#07456c';g.fill()}
}
function setShape(points){
 clearPreview();outline=points;paint();
 el('cropNote').textContent=points.length<3?'Tap around the outer edge, then choose Preview.':'Choose Preview to check this outline.';
}
async function compareImages(photo){
 const job=++compareToken;
 try{
  const sample=signature(await decodePhoto(photo)),scores=[];
  for(const [id,v] of Object.entries(catalog)){
   if(job!==compareToken)return;
   if(!fingerprints.has(id))fingerprints.set(id,signature(await decodePhoto(photoURL(id,v[6]))));
   const a=fingerprints.get(id);let d=0;for(let i=0;i<a.length;i++)d+=Math.abs(a[i]-sample[i]);
   scores.push({id,d});
  }
  if(job!==compareToken)return;
  el('matches').textContent='Closest images · check for duplicates';
  for(const {id} of scores.sort((a,b)=>a.d-b.d).slice(0,3)){
   const v=catalog[id],line=document.createElement('div'),pic=document.createElement('img');
   line.className='row';pic.src=photoURL(id,v[6]);pic.width=52;pic.height=52;pic.style.objectFit='contain';pic.alt='';
   line.append(pic,document.createTextNode('#'+id+' '+v[0]));el('matches').append(line);
  }
 }catch{if(job===compareToken)el('matches').textContent='Image comparison unavailable. Check the list manually.'}
}
function preview(){
 clearPreview();
 const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...ys);
 const w=Math.max(...xs)-left,h=Math.max(...ys)-top;
 if(outline.length<3||Math.min(w,h)<32){el('cropNote').textContent='Select a larger area with at least three points.';return}
 const out=document.createElement('canvas'),scale=Math.min(1,768/Math.max(w,h));
 out.width=Math.round(w*scale);out.height=Math.round(h*scale);
 const points=outline.map(([x,y])=>[Math.round((x-left)*scale),Math.round((y-top)*scale)]);
 const area=points.reduce((n,[x,y],i)=>{const [a,b]=points[(i+1)%points.length];return n+x*b-y*a},0);
 if(Math.min(out.width,out.height)<32||Math.abs(area)<out.width*out.height*.1){el('cropNote').textContent='Outline too narrow. Trace around the pin in order.';return}
 const g=out.getContext('2d');g.fillStyle='white';g.fillRect(0,0,out.width,out.height);
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
 g.drawImage(original,left,top,w,h,0,0,out.width,out.height);
 let photo=out.toDataURL('image/jpeg',.91);
 for(const quality of [.82,.7,.55])if(photo.length>625000)photo=out.toDataURL('image/jpeg',quality);
 if(photo.length>625000){el('cropNote').textContent='Choose a smaller image.';return}
 prepared={photo,points:points.join(' '),w:out.width,h:out.height};
 el('photo').src=photo;el('photo').alt='Public pin preview';el('photo').hidden=false;
 el('cropNote').textContent='Preview above · '+out.width+' × '+out.height+'. Check the edges before publishing.';
 compareImages(photo);refresh()
}
function autoOutline(){
 const p=traceLocal(original);setShape(p);if(p.length>=3)preview()
}
el('file').onchange=async()=>{
 const file=el('file').files[0];if(!file)return;
 const t=++loadToken;original=null;clearPreview();el('tools').hidden=true;
 if(file.size>25000000||!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)){
  el('cropNote').textContent='Choose a JPG, PNG or WebP up to 25 MB.';return
 }
 const url=URL.createObjectURL(file);el('cropNote').textContent='Reading photo…';
 try{
  const img=await decodePhoto(url);if(t!==loadToken)return;
  const c=document.createElement('canvas'),s=Math.min(1,2000/Math.max(img.width,img.height));
  c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
  const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  original=c;el('tools').hidden=false;autoOutline()
 }catch{if(t===loadToken)el('cropNote').textContent='Cannot read this photo. Try JPG or PNG.'}
 finally{URL.revokeObjectURL(url)}
};
canvas.onclick=e=>{
 if(!original||saving)return;
 const r=canvas.getBoundingClientRect();
 if(outline.length>=150){el('cropNote').textContent='Maximum 150 points.';return}
 setShape([...outline,[Math.round((e.clientX-r.left)*canvas.width/r.width),Math.round((e.clientY-r.top)*canvas.height/r.height)]])
};
el('auto').onclick=autoOutline;
el('trace').onclick=()=>setShape([]);
el('undo').onclick=()=>setShape(outline.slice(0,-1));
el('preview').onclick=preview;
el('whole').onclick=()=>{const {width:w,height:h}=original;setShape([[0,0],[w,0],[w,h],[0,h]]);preview()};
el('rotate').onclick=()=>{
 const c=document.createElement('canvas');c.width=original.height;c.height=original.width;
 const g=c.getContext('2d');g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(original,0,0);original=c;autoOutline()
};
function readyPhoto(){
 if(!prepared||!el('confirmPhoto').checked){status('Preview the pin and confirm the photo first.',true);return false}
 return true
}

el('ask').onclick=async()=>{
 if(selected==='new'&&!readyPhoto())return;
 const request=++ticket,id=selected;
 el('ask').disabled=true;el('note').textContent='Checking the pin and sources…';
 el('draft').replaceChildren();el('apply').hidden=true;
 try{
  const {draft,note,links,supported}=await post(id==='new'?'pinSuggestNew':'pinSuggest',{...(id==='new'?{...prepared,confirmIsolated:true}:{pin:+id,revision:info[id]?.revision||''}),hint:el('hint').value});
  if(ticket!==request)return;
  el('note').textContent=(supported?'Check the source before saving. ':'Unverified match. Check each suggestion. ')+note;
  const changes=[];
  if(draft.source)link(draft.source);links.forEach(link);
  fields.forEach((k,i)=>{
   if(!draft[k]||draft[k]===el(k).value.trim())return;
   const label=document.createElement('label'),box=document.createElement('input');
   box.type='checkbox';box.checked=supported&&!el(k).value.trim();
   label.append(box,document.createTextNode(labels[i]+': '+draft[k]));el('draft').append(label);
   changes.push([box,k,el(k).value]);
  });
  if(!changes.length)el('note').textContent+=' No new fields to apply.';
  el('apply').hidden=!changes.length;
  el('apply').onclick=()=>{
   const checked=changes.filter(([box])=>box.checked);
   if(!checked.length){el('note').textContent='Select at least one field.';return}
   if(checked.some(([,k,old])=>el(k).value!==old)&&!confirm('Replace your recent edits in the selected fields?'))return;
   checked.forEach(([,k])=>el(k).value=draft[k]);refresh();el('research').open=false;
   status('Draft applied. Review and save.');
  };
 }catch(e){if(ticket===request)el('note').textContent=e.message}
 finally{if(ticket===request)el('ask').disabled=false}
};
el('edit').onsubmit=async e=>{
 e.preventDefault();if(saving||!dirty())return;
 let id=selected;const values=read(),tier=el('tier').value;
 if(id==='new'&&!readyPhoto())return;
 if(!values.name)return status('Enter a name.',true);
 if(values.source&&!values.source.startsWith('https://'))return status('Use an HTTPS source.',true);
 if(!confirm(id==='new'?'Publish '+values.name+' as a new pin for everyone?':'Publish changes to pin #'+id+' · '+values.name+'?'))return;
 saving=true;ticket++;status('Saving…');
 for(const control of el('edit').elements)control.disabled=true;
 try{
  const saved=id==='new'?await post('pinCreate',{...prepared,confirmIsolated:true,info:values,tier}):await post('pinSave',{pin:+id,revision:info[id]?.revision||'',info:values,tier,oldTier:ratings[id]||'Default'});
  if(id==='new'){
   id=String(saved.id);catalog[id]=[values.name,values.city,values.country,prepared.w,prepared.h,prepared.points,prepared.photo.slice(23)];
   el('search').value='#'+id;mode='all';
   for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  }
  info[id]=saved.info;ratings[id]=tier;catalog[id].splice(0,3,saved.info.name,saved.info.city,saved.info.country);
  saving=false;auditCatalog();show(id);render();status('Published #'+id);
  el('count').textContent+=' · Saved #'+id;
 }catch(err){status(err.message,true)}
 finally{saving=false;for(const control of el('edit').elements)control.disabled=false;el('reset').disabled=el('save').disabled=!dirty()}
};
(async()=>{
 try{
  const r=await fetch(api+'?compact=1',{cache:'no-store'});if(!r.ok)throw Error();
  const data=await r.json();Object.assign(catalog,data.designs);info=data.info||{};ratings=data.rarities||{};
  applyLocations(data,catalog,info);
  for(const [id,v] of Object.entries(info))if(catalog[id])catalog[id].splice(0,3,v.name,v.city,v.country);
  auditCatalog();el('add').disabled=false;render();
 }catch{el('count').textContent='';el('error').textContent='Could not load the catalog. Reload to try again.'}
})();
</script></html>`;
