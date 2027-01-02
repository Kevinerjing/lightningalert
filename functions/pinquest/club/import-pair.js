const expected="d91786040bfa468502c1f928577502358459dc2048c071b49ccfb07386ead23b";
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,"0")).join("");
const headers={"Cache-Control":"no-store","X-Frame-Options":"DENY","X-Robots-Tag":"noindex"};
export function onRequestGet(){
 return new Response(`<!doctype html><meta charset=utf-8><title>PinQuest · Award import</title><main style="max-width:540px;margin:60px auto;font:18px system-ui"><h1>PinQuest · Award import</h1><input type=file accept=".json"><p role=status>Select the prepared award.</p><button disabled>Place in locker</button><script>
 const pick=document.querySelector("input"),msg=document.querySelector("p"),place=document.querySelector("button");
 async function send(mode){
   place.disabled=true;
   const r=await fetch(location.pathname+"?mode="+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:pick.files[0]});
   msg.textContent=await r.text();place.disabled=!r.ok||mode!=="preview";
 }
 pick.onchange=()=>send("preview");place.onclick=()=>send("place");
 </script></main>`,{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
}
export async function onRequestPost({request,env}){
 const say=(s,status=200)=>new Response(s,{status,headers});
 const url=new URL(request.url);
 if(request.headers.get("origin")!==url.origin||Number(request.headers.get("content-length"))!==1055585)return say("Invalid file size or origin",400);
 const raw=await request.text();
 if(await hash(raw)!==expected)return say("Invalid import",403);
 const data=JSON.parse(raw),db=env.PINQUEST_DB;
 const sql=(q,...a)=>a.length?db.prepare(q).bind(...a):db.prepare(q);
 const state=JSON.parse((await sql("SELECT data FROM pinquest_pilot WHERE id=1").first()).data);
 const matches=Object.values(state.players).filter(p=>p.simple&&p.login&&p.name.toLowerCase()===data.name);
 const owner=env.PINQUEST_REVIEW_ID||(await sql("SELECT uid FROM pq_reviewer WHERE slot=1").first())?.uid;
 if(matches.length!==1||owner!==matches[0].id)return say("Account not confirmed",409);
 const list=async()=> (await sql("SELECT id,info,placement,digest FROM pq_awards WHERE owner=?",owner).all()).results;
 const rows=await list();
 const digest=await hash(data.original);
 const existing=rows.find(r=>r.digest===digest||/most driven/i.test(JSON.parse(r.info).title));
 const check=async()=>{
   const record=await sql("SELECT info,source,art,placement FROM pq_awards JOIN pq_award_art USING(id) WHERE owner=? AND digest=?",owner,digest).first();
   if(!record||!record.placement)return say("Existing award found. No changes.",409);
   const art=JSON.parse(record.art),source=JSON.parse(record.source);
   if(art.front!==data.front||art.back!==data.back||source.front!==data.original||source.back!==data.reverse)return say("Photo mismatch",409);
   return say("Verified both display images and both private originals for "+data.name+" · "+JSON.parse(record.info).title+" · "+record.placement+" · "+(await list()).length+" awards.");
 };
 if(existing)return check();
 if(!rows.some(r=>/U12 Champions/i.test(JSON.parse(r.info).title)))return say("Previous trophy not confirmed.",409);
 const used=rows.filter(r=>r.placement).map(r=>JSON.parse(r.placement));
 const size=28;
 const place=[2,50].flatMap(y=>[68,36,4].map(x=>({x,y,size}))).find(a=>used.every(u=>a.x>=u.x+u.size+1||a.x+size+1<=u.x||a.y>=u.y+1.5*u.size+1||a.y+1.5*size+1<=u.y));
 if(!place)return say("No free spot.",409);
 if(url.searchParams.get("mode")!=="place")return say("Confirmed "+data.name+" · U12 Champions present · "+rows.length+" current awards · No duplicate. Ready to place "+data.title+" · "+data.event+" · "+data.team+" · "+JSON.stringify(place));
 const id=crypto.randomUUID();
 const info=JSON.stringify({title:data.title,event:data.event,team:data.team,season:data.season,story:""});
 await db.batch([
 sql("INSERT OR IGNORE INTO pq_awards(id,owner,created,info,placement,source,digest) VALUES(?,?,?,?,?,?,?)",id,owner,Date.now(),info,JSON.stringify(place),JSON.stringify({front:data.original,back:data.reverse}),digest),
 sql("INSERT INTO pq_award_art SELECT id,? FROM pq_awards WHERE id=?",JSON.stringify({front:data.front,back:data.back}),id)
 ]);
 return check();
}
