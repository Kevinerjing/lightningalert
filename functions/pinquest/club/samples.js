const hash = async (key) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");

const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function onRequestPost({request:r,env}){
 const db=env.PINQUEST_DB;
 if(!db)return reply({error:"Storage unavailable"},503);
 if(r.headers.get("origin")!==new URL(r.url).origin||r.headers.get("content-type")!=="application/octet-stream")return reply({},403);
 const token=r.headers.get("cookie")?.match(/(?:^|; *)pq_session=([a-f0-9-]+)/)?.[1];
 if(!token)return reply({},401);
 const state=JSON.parse((await db.prepare("SELECT data FROM pinquest_pilot WHERE id=1").first())?.data||"{}");
 const session=state.sessions?.[await hash(token)];
 if(!session||!(session.until>Date.now())||!state.players?.[session.id])return reply({},401);
 const owner=await hash("training:"+session.id),q=new URL(r.url).searchParams;
 const admin=!!env.PINQUEST_REVIEW_ID&&env.PINQUEST_REVIEW_ID===session.id;
 const action=q.get("action"),key=q.get("key"),now=Date.now();
 const sql=(s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s);
 await sql("CREATE TABLE IF NOT EXISTS pq_samples (key TEXT PRIMARY KEY,owner TEXT,pin INTEGER,created INTEGER,approved INTEGER DEFAULT 0,rgb BLOB)").run();
 await sql("DELETE FROM pq_samples WHERE created<? AND approved=0",now-30*86400000).run();
 if(action==="list"){
 const {results}=await sql("SELECT key,pin,approved FROM pq_samples WHERE owner=? OR ?=1 ORDER BY approved,created DESC LIMIT 100",owner,+admin).all();
 return reply({results,admin,account:owner});
 }
 if(action==="remove"){
 await sql("DELETE FROM pq_samples WHERE key=? AND (owner=? OR ?=1)",key,owner,+admin).run();return reply({ok:true});
 }
 if(admin&&action==="approve"){
 await sql("UPDATE pq_samples SET approved=1 WHERE key=?",key).run();return reply({ok:true});
 }
 if(admin&&action==="preview"){
 const row=await sql("SELECT rgb FROM pq_samples WHERE key=?",key).first();
 if(!row)return reply({},404);
 return new Response(new Uint8Array(row.rgb),{headers:{"Cache-Control":"no-store","Content-Type":"application/octet-stream"}});
 }
 const pin=Number(q.get("pin"));
 if(action!=="upload"||!q.get("pin")||!Number.isInteger(pin)||pin<0||pin>=118||[6,7,8,12].includes(pin)||q.get("consent")!=="yes"||q.get("account")!==owner)return reply({},400);
 if(Number(r.headers.get("content-length"))!==110592)return reply({},413);
 const data=await r.arrayBuffer();
 if(data.byteLength!==110592)return reply({},400);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data))).join("-");
 const id=await hash(owner+digest);
 const result=await sql("INSERT OR IGNORE INTO pq_samples(key,owner,pin,created,rgb) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM pq_samples WHERE owner=?)<100 AND (SELECT count(*) FROM pq_samples)<2000",id,owner,pin,now,data,owner).run();
 return result.meta.changes?reply({ok:true}):reply({error:"Duplicate photo or storage limit reached."},409);
}