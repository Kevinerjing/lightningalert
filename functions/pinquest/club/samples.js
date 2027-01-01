import {basePin,approvedIds} from "./catalog-data.js";
// Incremental 1-NN classifier. Keep descriptors and comparisons private.
function describe(bytes){
 const rgb=new Uint8Array(bytes), v=[];
 for(let y=24;y<168;y+=18)for(let x=24;x<168;x+=18){
  const sums=[0,0,0];
  for(let j=y;j<y+18;j+=2)for(let i=x;i<x+18;i+=2)
   for(let c=0;c<3;c++)sums[c]+=rgb[(j*192+i)*3+c];
  for(const s of sums)v.push(Math.round(s/81));
 }
 return Uint8Array.from(v);
}
function predict(v,rows){
 const scores=new Map();
 for(const {pin,vec} of rows){
  const w=new Uint8Array(vec);
  if(w.length!==v.length)continue;
  let d=0;
  for(let i=0;i<v.length;i++)d+=(v[i]-w[i])**2;
  scores.set(pin,Math.min(scores.get(pin)??Infinity,Math.sqrt(d/v.length)));
 }
 const ranked=[...scores].sort((a,b)=>a[1]-b[1]);
 return ranked.length&&ranked[0][1]<18&&(!ranked[1]||ranked[1][1]-ranked[0][1]>6)?ranked[0][0]:null;
}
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
 const reviewers=Object.entries(state.players).filter(([id,p])=>p.login&&p.simple&&p.name?.toLowerCase()==="ericj"&&id===p.id);
 let reviewer=env.PINQUEST_REVIEW_ID;
 if(!reviewer){
  // Snapshot once. A later registration cannot inherit a deleted user's privileges.
  await db.prepare("CREATE TABLE IF NOT EXISTS pq_reviewer(slot INTEGER PRIMARY KEY,uid TEXT NOT NULL)").run();
  await db.prepare("INSERT OR IGNORE INTO pq_reviewer VALUES(1,?)").bind(reviewers.length===1?reviewers[0][0]:"").run();
  reviewer=(await db.prepare("SELECT uid FROM pq_reviewer WHERE slot=1").first())?.uid;
 }
 const admin=!!reviewer&&reviewer===session.id&&reviewers.length===1&&reviewers[0][0]===reviewer;
 const action=q.get("action"),key=q.get("key"),now=Date.now();
 const sql=(s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s);
 await sql("CREATE TABLE IF NOT EXISTS pq_samples (key TEXT PRIMARY KEY,owner TEXT,pin INTEGER,created INTEGER,approved INTEGER DEFAULT 0,rgb BLOB)").run();
 await sql("DELETE FROM pq_samples WHERE created<? AND approved=0",now-30*86400000).run();
 if(action==="miss"||action==="list"){
 await sql("CREATE TABLE IF NOT EXISTS pq_misses(day INTEGER PRIMARY KEY,n INTEGER)").run();
 if(action==="miss"){
 await sql("INSERT INTO pq_misses VALUES(?,1) ON CONFLICT(day) DO UPDATE SET n=n+1",Math.floor(now/86400000)).run();
 return reply({ok:true});
 }}
 const ids=await approvedIds(db),valid=i=>basePin(i)||ids.has(i);
 const rejected=action==="reject", guesses=q.get("guesses")||"";
 if(rejected&&(!/^\d{1,5}(,\d{1,5})?$/.test(guesses)||guesses.split(",").some(v=>!valid(+v))))return reply({},400);
 if(!admin&&!rejected&&action!=="unmatched"&&action!=="remove")return reply({error:"Admin only"},403);
 if(action==="list"){
 const {results}=await sql("SELECT key,pin,approved,CASE WHEN key LIKE 'reject:%' THEN substr(key,8,instr(substr(key,8),':')-1) END AS rejected FROM pq_samples WHERE owner=? OR ?=1 ORDER BY approved,created DESC LIMIT 100",owner,+admin).all();
 return reply({misses:(await sql("SELECT SUM(n) AS n FROM pq_misses").first()).n||0,results,admin,account:owner});
 }
 await sql("CREATE TABLE IF NOT EXISTS pq_features (key TEXT PRIMARY KEY,vec BLOB)").run();
 if(action==="remove"){
 await sql("DELETE FROM pq_features WHERE key IN (SELECT key FROM pq_samples WHERE key=? AND (owner=? OR ?=1))",key,owner,+admin).run();
 await sql("DELETE FROM pq_samples WHERE key=? AND (owner=? OR ?=1)",key,owner,+admin).run();return reply({ok:true});
 }
 if(admin&&action==="preview"){
 const row=await sql("SELECT rgb FROM pq_samples WHERE key=?",key).first();
 if(!row)return reply({},404);
 return new Response(new Uint8Array(row.rgb),{headers:{"Cache-Control":"no-store","Content-Type":"application/octet-stream"}});
 }
 const unmatched=rejected||action==="unmatched";
 const pin=unmatched?-1:Number(q.get("pin"));
 if(!unmatched&&(!q.get("pin")||!valid(pin)))return reply({},400);
 if(action==="label"){
 const row=await sql("SELECT rgb FROM pq_samples WHERE key=?",key).first();
 if(!row)return reply({},404);
 const [updated]=await db.batch([sql("UPDATE pq_samples SET pin=?,approved=1 WHERE key=?",pin,key),
 sql("INSERT OR REPLACE INTO pq_features SELECT key,? FROM pq_samples WHERE key=?",describe(row.rgb).buffer,key)]);
 return reply({ok:!!updated.meta.changes},updated.meta.changes?200:404);
 }
 if((!unmatched&&(action!=="upload"||q.get("account")!==owner)))return reply({},400);
 if(Number(r.headers.get("content-length"))!==110592)return reply({},413);
 const data=await r.arrayBuffer();
 if(data.byteLength!==110592)return reply({},400);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data))).join("-");
 const id=(rejected?"reject:"+guesses+":":"")+await hash(owner+digest);
 const vec=describe(data);
 let alternative=null;
 if(unmatched){
  const {results}=await sql("SELECT s.pin,f.vec FROM pq_features f JOIN pq_samples s USING(key) WHERE s.approved=1").all();
  const suggestion=predict(vec,results);
  if(suggestion!==null&&!rejected)return reply({suggestion});
  if(rejected&&!guesses.split(",").map(Number).includes(suggestion))alternative=suggestion;
 }
 const insert=sql("INSERT OR IGNORE INTO pq_samples(key,owner,pin,created,rgb,approved) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM pq_samples WHERE owner=? AND approved=0)<100 AND (SELECT count(*) FROM pq_samples)<2000",id,owner,pin,now,data,+!unmatched,owner);
 const result=unmatched?await insert.run():(await db.batch([insert,
 sql("INSERT OR REPLACE INTO pq_features SELECT key,? FROM pq_samples WHERE key=? AND approved=1",vec.buffer,id)]))[0];
 if(rejected&&!result.meta.changes&&await sql("SELECT key FROM pq_samples WHERE key=?",id).first())return reply({ok:true,suggestion:alternative});
 return result.meta.changes?reply({ok:true,suggestion:alternative}):reply({error:"Duplicate photo or storage limit reached."},409);
}