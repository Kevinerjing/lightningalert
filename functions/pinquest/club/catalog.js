// Public approved cutouts; private submitted scans; authorized moderation only.
import {basePin,approvedCatalog,initCatalog,initReviews,normalized,MAX_CATALOG,BASE_COUNT,FIRST_NEW} from "./catalog-data.js";
import {photoOK,staticCatalog} from "./vision.js";
import {stripPhotoMetadata} from "./photos.js";
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-PinQuest-Catalog":"1"}});
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,"0")).join("");
const MAX_BODY=650000;
async function body(request){
 const reader=request.body?.getReader();if(!reader)return null;
 let n=0;const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>MAX_BODY){await reader.cancel();return null}chunks.push(value)}
 const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length;}
 try{return JSON.parse(new TextDecoder().decode(bytes))}catch{return null}
}
async function auth(db,request,env){
 const token=request.headers.get("cookie")?.match(/(?:^|; *)pq_session=([a-f0-9-]{36})(?:;|$)/)?.[1];if(!token)return null;
 const state=JSON.parse((await db.prepare("SELECT data FROM pinquest_pilot WHERE id=1").first())?.data||"{}");
 const sess=state.sessions?.[await hash(token)],u=state.players?.[sess?.id];if(!u||sess.until<=Date.now())return null;
 const reviewers=Object.entries(state.players).filter(([id,p])=>p.login&&p.simple&&p.name?.toLowerCase()==="ericj"&&id===p.id);
 let reviewer=env.PINQUEST_REVIEW_ID;
 if(!reviewer){
  await db.prepare("CREATE TABLE IF NOT EXISTS pq_reviewer(slot INTEGER PRIMARY KEY,uid TEXT NOT NULL)").run();
  await db.prepare("INSERT OR IGNORE INTO pq_reviewer VALUES(1,?)").bind(reviewers.length===1?reviewers[0][0]:"").run();
  reviewer=(await db.prepare("SELECT uid FROM pq_reviewer WHERE slot=1").first())?.uid;
 }
 return {players:state.players,owner:u.id,admin:!!reviewer&&reviewer===u.id&&reviewers.length===1&&reviewers[0][0]===reviewer};
}
function dimensions(photo){
 const bytes=atob(photo.slice(23));let p=2;
 while(p+8<bytes.length){if(bytes.charCodeAt(p++)!==255)return null;let m=bytes.charCodeAt(p++);while(m===255)m=bytes.charCodeAt(p++);
  if(m===218||m===217)return null;const len=bytes.charCodeAt(p)*256+bytes.charCodeAt(p+1);
  if(len<2||p+len>bytes.length)return null;
  if([192,193,194].includes(m))return [bytes.charCodeAt(p+5)*256+bytes.charCodeAt(p+6),bytes.charCodeAt(p+3)*256+bytes.charCodeAt(p+4)];
  p+=len;
 }return null;
}
const clean=(s,max)=>typeof s==="string"&&s.trim().length<=max&&!/[\x00-\x1f<>]/.test(s)?s.trim().replace(/\s+/g," "):null;
function polygon(s,w,h){
 if(typeof s!=="string"||s.length>2500||!/^\d+,\d+( \d+,\d+){2,149}$/.test(s))return false;
 const pts=s.split(" ").map(t=>t.split(",").map(Number));
 if(pts.some(([x,y])=>x<0||y<0||x>w||y>h))return false;
 let area=0;for(let i=0;i<pts.length;i++){const [x,y]=pts[i],[a,b]=pts[(i+1)%pts.length];area+=x*b-a*y}
 return Math.abs(area)>=w*h*.1;
}
async function reserve(db,owner){
 const day=Math.floor(Date.now()/86400000);
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_catalog_limits(k TEXT PRIMARY KEY, day INTEGER,hits INTEGER)").run();
 await db.prepare("DELETE FROM pq_catalog_limits WHERE day<?").bind(day-2).run();
 for(const [k,cap] of [[owner+":"+day,20],["site:"+day,200]]){
  const row=await db.prepare("INSERT INTO pq_catalog_limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits").bind(k,day,cap).first();
  if(!row)return false;
 }return true;
}
const tiers=["Common","Uncommon","Rare","Epic","Legendary","Mythic"];
async function initRarity(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_pin_rarity(pin INTEGER PRIMARY KEY, tier TEXT NOT NULL)").run();
}
async function ratings(db){
 await initRarity(db);
 const {results}=await db.prepare("SELECT pin,tier FROM pq_pin_rarity").all();
 return Object.fromEntries(results.map(r=>[r.pin,r.tier]));
}
export async function onRequestGet({env}){
 if(!env.PINQUEST_DB)return reply({error:"Catalog unavailable."},503);
 try{return reply({designs:await approvedCatalog(env.PINQUEST_DB),rarities:await ratings(env.PINQUEST_DB)})}catch{return reply({error:"Catalog unavailable."},503)}
}
export async function onRequestPost({env,request}){
 const db=env.PINQUEST_DB;if(!db)return reply({error:"Review unavailable."},503);
 if(request.headers.get("origin")!==new URL(request.url).origin||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Invalid request."},403);
 if(Number(request.headers.get("content-length"))>MAX_BODY)return reply({error:"Photo too large."},413);
 try{
  const who=await auth(db,request,env);if(!who)return reply({error:"Sign in again."},401);
  const b=await body(request);if(!b)return reply({error:"Invalid request."},400);
  const sql=(s,...a)=>db.prepare(s).bind(...a);
  if(["access","list","rarity","ratingAdmin"].includes(b.action)){
   await db.prepare("CREATE TABLE IF NOT EXISTS pq_rating_admin(uid TEXT PRIMARY KEY)").run();
   const self=who.players[who.owner];
   const allowed=who.admin||!!(self.simple&&self.login&&await sql("SELECT uid FROM pq_rating_admin WHERE uid=?",who.owner).first());
   if(b.action==="access")return reply({canRate:allowed});
   if(b.action==="ratingAdmin"){
    if(!who.admin)return reply({error:"Owner only."},403);
    const name=typeof b.username==="string"?b.username.trim().toLowerCase():"";
    const player=Object.values(who.players).find(p=>p.simple&&p.login&&p.name.toLowerCase()===name);
    if(!player||player.id===who.owner||typeof b.grant!=="boolean")return reply({error:"Choose another registered player by exact username."},400);
    await sql(b.grant?"INSERT OR IGNORE INTO pq_rating_admin(uid) VALUES(?)":"DELETE FROM pq_rating_admin WHERE uid=?",player.id).run();
    return reply({ok:true});
   }
   if(!allowed)return reply({error:"Admin only."},403);
   if(!who.admin&&b.action==="list")return reply({results:[],owner:false});
  }
  await initReviews(db);await initCatalog(db);
  if(b.action==="submit"){
   if(b.consent!==true||!photoOK(b.photo))return reply({error:"Permission and valid JPEG required."},400);
   const photo=stripPhotoMetadata(b.photo),digest=await hash(photo),now=Date.now(),id=crypto.randomUUID();
   if(await sql("SELECT id FROM pq_catalog_reviews WHERE owner=? AND digest=?",who.owner,digest).first())return reply({ok:true,duplicate:true});
   if(!await reserve(db,who.owner))return reply({error:"Review limit reached."},429);
   const result=await sql("INSERT OR IGNORE INTO pq_catalog_reviews SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM pq_catalog_reviews WHERE owner=?)<50 AND (SELECT count(*) FROM pq_catalog_reviews)<500",id,who.owner,digest,photo,now,who.owner).run();
   return result.meta.changes?reply({ok:true}):reply({error:"Review queue full or duplicate."},409);
  }
  if(b.action==="mine"){
   const {results}=await sql("SELECT id,created FROM pq_catalog_reviews WHERE owner=? ORDER BY created DESC",who.owner).all();
   return reply({results,admin:who.admin});
  }
  if(b.action==="remove"){
   if(typeof b.id!=="string")return reply({error:"Invalid submission."},400);
   const r=await sql("DELETE FROM pq_catalog_reviews WHERE id=? AND (owner=? OR ?=1)",b.id,who.owner,+who.admin).run();
   return r.meta.changes?reply({ok:true}):reply({error:"Submission not found."},404);
  }
  if(!who.admin&&b.action!=="rarity")return reply({error:"Admin only."},403);
  if(b.action==="rarity"){
   if(!Number.isSafeInteger(b.pin) || (!basePin(b.pin) && !await sql("SELECT id FROM pq_catalog_designs WHERE id=?",b.pin).first()) ||
      !(tiers.includes(b.tier)||b.tier==="Unknown"))return reply({error:"Invalid pin or rarity."},400);
   await initRarity(db);
   if(b.tier==="Unknown")await sql("DELETE FROM pq_pin_rarity WHERE pin=?",b.pin).run();
   else await sql("INSERT INTO pq_pin_rarity(pin,tier) VALUES(?,?) ON CONFLICT(pin) DO UPDATE SET tier=excluded.tier",b.pin,b.tier).run();
   return reply({ok:true});
  }
  if(b.action==="list"){
   const {results}=await sql("SELECT id,created FROM pq_catalog_reviews ORDER BY created DESC LIMIT 500").all();
   const roles=await db.prepare("SELECT uid FROM pq_rating_admin").all();
   return reply({results,owner:true,admins:roles.results.map(r=>who.players[r.uid]?.name).filter(Boolean)});
  }
  if(b.action==="preview"){
   const row=await sql("SELECT photo FROM pq_catalog_reviews WHERE id=?",b.id).first();return row?reply({photo:row.photo}):reply({error:"Submission not found."},404);
  }
  if(b.action==="approve"){
   const name=clean(b.name,90),city=clean(b.city??"",60),country=clean(b.country,60);
   if(!name||city===null||!country||b.confirmIsolated!==true||!photoOK(b.photo))return reply({error:"Name, country, cropped JPEG and privacy confirmation required."},400);
   const photo=stripPhotoMetadata(b.photo),dim=dimensions(photo);
   if(!dim||!polygon(b.points,...dim))return reply({error:"Trace the isolated pin outline."},400);
   const [w,h]=dim,norm=normalized(name,city,country),statics=await staticCatalog(env,request.url);
   if(Object.values(statics).some(v=>normalized(...v.slice(0,3))===norm))return reply({error:"This design already exists. Reject duplicate or use a distinct edition name."},409);
   if(!await sql("SELECT id FROM pq_catalog_reviews WHERE id=?",b.id).first())return reply({error:"Submission not found."},404);
   if(await sql("SELECT id FROM pq_catalog_designs WHERE norm=?",norm).first())return reply({error:"Design already exists."},409);
   // Atomic publication and removal of the private source. Never reuse an ID.
   const [insert]=await db.batch([
    sql("INSERT INTO pq_catalog_designs SELECT (SELECT COALESCE(MAX(id),?)+1 FROM pq_catalog_designs),?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM pq_catalog_reviews WHERE id=?) AND (SELECT count(*) FROM pq_catalog_designs)<?",FIRST_NEW-1,b.id,name,city,country,norm,w,h,b.points,photo.slice(23),Date.now(),b.id,MAX_CATALOG-BASE_COUNT),
    sql("DELETE FROM pq_catalog_reviews WHERE id=? AND EXISTS(SELECT 1 FROM pq_catalog_designs WHERE source=?)",b.id,b.id)
   ]);
   if(!insert.meta.changes)return reply({error:"Catalog limit reached or submission already reviewed."},409);
   return reply({ok:true,id:(await sql("SELECT id FROM pq_catalog_designs WHERE source=?",b.id).first()).id});
  }
  return reply({error:"Unknown action."},400);
 }catch{return reply({error:"Review service unavailable. Retry or refresh."},503)}
}
