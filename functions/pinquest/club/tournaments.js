import {auth} from "./catalog.js";
import {approvedIds,basePin} from "./catalog-data.js";
import {seeds} from "../../../lib/tournament-seeds.js";

const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const error=(message,status=400)=>reply({error:message},status);
const label=(s,n=110)=>typeof s==="string" && !!s.trim() && s.length<=n && !/[|\u0000-\u001f]/.test(s);
const date=s=>typeof s==="string" && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
function link(s){
 if(s==="")return true;
 try{return typeof s==="string" && s.length<=600 && new URL(s).protocol==="https:"}catch{return false}
}
async function read(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_tournaments(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL)").run();
 const events=new Map(seeds.map(e=>[e.id,{...e,rev:0}]));
 for(const r of (await db.prepare("SELECT id,rev,data FROM pq_tournaments").all()).results){
  events.set(r.id,{...JSON.parse(r.data),id:r.id,rev:r.rev});
 }
 return events;
}
export async function onRequestGet({env}){
 const events=await read(env.PINQUEST_DB);
 return reply({events:[...events.values()].filter(e=>!e.hidden)});
}
export async function onRequestPost({env,request}){
 if(request.headers.get("origin")!==new URL(request.url).origin || !request.headers.get("content-type")?.startsWith("application/json"))return error("Invalid origin or type.",403);
 const db=env.PINQUEST_DB;
 if(!(await auth(db,request,env))?.admin)return error("Full admin only.",403);
 if(+request.headers.get("content-length")>125000)return error("Import too large.",413);
 const b=await request.json().catch(()=>null);
 const events=await read(db);
 if(b?.action==="list")return reply({events:[...events.values()]});
 if(b?.action!=="save"||!b.event)return error("Invalid request.");
 const {id,rev,name,city,edition,start,end,logo,source,hidden,teams}=b.event;
 if(!label(name)||!label(city)||!label(edition,24)||!date(start)||!date(end)||start>end||!link(logo)||!link(source))return error("Check event dates, name and HTTPS links.");
 if(!Array.isArray(teams)||!teams.length||teams.length>1000)return error("Enter 1–1,000 team entries.");
 const valid=await approvedIds(db), seen=new Set();
 for(const row of teams){
  if(!Array.isArray(row)||![2,3].includes(row.length)||!label(row[0],50)||!label(row[1]))return error("Check division and team names.");
  const key=row.slice(0,2).map(s=>s.trim().toLowerCase()).join("|");
  if(seen.has(key))return error("Duplicate team in "+row[0]+": "+row[1]);
  seen.add(key);
  if(row.length===3&&(!Array.isArray(row[2])||row[2].some(i=>!basePin(i)&&!valid.has(i))))return error("Unknown pin ID for "+row[1]);
 }
 const data=JSON.stringify({name,city,edition,start,end,logo,source,hidden:!!hidden,teams});
 if(new TextEncoder().encode(data).length>120000)return error("Import too large.",413);
 const conflict=()=>error("Event changed. Reopen management before editing.",409);
 if(id?events.get(id)?.rev!==rev:rev!==0)return conflict();
 const key=id||crypto.randomUUID();
 const result=rev===0?
  await db.prepare("INSERT OR IGNORE INTO pq_tournaments(id,rev,data) VALUES(?,1,?)").bind(key,data).run():
  await db.prepare("UPDATE pq_tournaments SET data=?,rev=rev+1 WHERE id=? AND rev=?").bind(data,key,rev).run();
 if(!result.meta.changes)return conflict();
 return reply({id:key,rev:rev+1});
}
