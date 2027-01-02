const expected="6b2a35612fc60e335f778e2774d7ec6d4b9b4c944e938fd7c779217628a92c06";
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,"0")).join("");
const headers={"Cache-Control":"no-store","X-Frame-Options":"DENY","X-Robots-Tag":"noindex"};
export function onRequestGet(){
 return new Response(`<!doctype html><meta charset=utf-8><title>PinQuest · Award update</title><main style="max-width:540px;margin:60px auto;font:18px system-ui"><h1>PinQuest · Award update</h1><input type=file accept=".json"><p role=status>Select the prepared award.</p><div id="choices"></div><script>
 const pick=document.querySelector("input"),msg=document.querySelector("p");
 async function send(mode){
   document.getElementById("choices").replaceChildren();
   const r=await fetch(location.pathname+"?mode="+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:pick.files[0]});
   if(!r.ok){msg.textContent=await r.text();return}
   const data=await r.json();msg.textContent=data.message;
   for(const a of data.list){
     const item=document.createElement("div"),pic=new Image(),label=document.createElement("p");
     pic.src=a.art;pic.style="height:215px;width:200px;object-fit:contain;background:#333";
     label.textContent=a.label;item.append(label,pic);
     if(a.key){const btn=document.createElement("button");btn.textContent="Replace "+a.label;btn.onclick=()=>send(a.key);item.append(btn)}
     document.getElementById("choices").append(item);
   }
 }
 pick.onchange=()=>send("preview");
 </script></main>`,{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
}
export async function onRequestPost({request,env}){
 const say=(s,status=200)=>new Response(s,{status,headers});
 const url=new URL(request.url);
 if(request.headers.get("origin")!==url.origin||Number(request.headers.get("content-length"))!==227039)return say("Invalid file size or origin",400);
 const raw=await request.text();
 if(await hash(raw)!==expected)return say("Invalid import",403);
 const data=JSON.parse(raw),db=env.PINQUEST_DB;
 const sql=(q,...a)=>a.length?db.prepare(q).bind(...a):db.prepare(q);
 const state=JSON.parse((await sql("SELECT data FROM pinquest_pilot WHERE id=1").first()).data);
 const matches=Object.values(state.players).filter(p=>p.simple&&p.login&&p.name.toLowerCase()===data.name);
 const owner=env.PINQUEST_REVIEW_ID||(await sql("SELECT uid FROM pq_reviewer WHERE slot=1").first())?.uid;
 if(matches.length!==1||owner!==matches[0].id)return say("Account not confirmed",409);

 const rows=(await sql("SELECT id,info,rev,placement FROM pq_awards WHERE owner=? AND substr(source,1,1)!='{' ORDER BY created DESC LIMIT 5",owner).all()).results;
 const list=[];
 for(const row of rows){
   const {art}=await sql("SELECT art FROM pq_award_art WHERE id=?",row.id).first();
   const info=JSON.parse(row.info),label=[info.title,info.event,info.season].filter(Boolean).join(" · ");
   const key=await hash(row.id+":"+row.rev+":"+expected);
   if(url.searchParams.get("mode")===key){
     const [change]=await db.batch([
       sql("UPDATE pq_award_art SET art=? WHERE id=? AND EXISTS(SELECT 1 FROM pq_awards WHERE id=? AND owner=? AND rev=?)",data.art,row.id,row.id,owner,row.rev),
       sql("UPDATE pq_awards SET rev=rev+1 WHERE id=? AND owner=? AND rev=?",row.id,owner,row.rev)
     ]);
     const v=await sql("SELECT art,placement,info,rev FROM pq_awards JOIN pq_award_art USING(id) WHERE id=? AND owner=?",row.id,owner).first();
     if(change.meta.changes!==1||v.art!==data.art||v.info!==row.info||v.placement!==row.placement||v.rev!==row.rev+1)return say("Check update",409);
     return Response.json({message:"Verified display replacement · "+data.name+" · same award, details and placement",list:[{label,art:v.art}]},{headers});
   }
   list.push({key,label,art});
 }
 if(url.searchParams.get("mode")!=="preview")return say("Record changed",409);
 return Response.json({message:"Current awards · "+data.name,list},{headers});
}
