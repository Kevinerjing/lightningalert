// Optional per-pin sharing. Original collection photos remain on the collector's device.
import { photoOK } from "./vision.js";
import {basePin,approvedIds} from "./catalog-data.js";
const MAX_BODY=100000, MAX_PHOTO=90000;
const reply=(data,status=200)=>Response.json(data,{status,headers:{
  "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"
}});
async function hash(v){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),
    x=>x.toString(16).padStart(2,"0")).join("");
}
async function readBody(request){
  const reader=request.body?.getReader();if(!reader)return null;
  const chunks=[];let n=0;
  while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;
    if(n>MAX_BODY){await reader.cancel();return null}chunks.push(value)}
  const all=new Uint8Array(n);let offset=0;
  for(const c of chunks){all.set(c,offset);offset+=c.length}
  try{return JSON.parse(new TextDecoder().decode(all))}catch{return null}
}
// Browser canvas already removes metadata. Also strip APP/COM segments on the server
// so a custom client cannot expose EXIF GPS, comments or embedded thumbnails.
export function stripPhotoMetadata(photo){
  const data=atob(photo.slice(23)),parts=[data.slice(0,2)];let p=2;
  while(p+4<=data.length){
    const start=p;if(data.charCodeAt(p++)!==255)throw Error("Invalid JPEG");
    let marker=data.charCodeAt(p++);while(marker===255)marker=data.charCodeAt(p++);
    if(marker===218){parts.push(data.slice(start));return "data:image/jpeg;base64,"+btoa(parts.join(""));}
    if(marker===217||marker===0)throw Error("Invalid JPEG");
    const len=data.charCodeAt(p)*256+data.charCodeAt(p+1);
    if(len<2||p+len>data.length)throw Error("Invalid JPEG");
    if(!(marker>=224&&marker<=239)&&marker!==254)parts.push(data.slice(start,p+len));
    p+=len;
  }
  throw Error("Invalid JPEG");
}
async function init(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS pq_shared_photos (token TEXT PRIMARY KEY, owner TEXT NOT NULL, pin INTEGER NOT NULL, photo TEXT NOT NULL)").run();
}
async function remove(db,token,owner) {
  if(token)try{await db.prepare("DELETE FROM pq_shared_photos WHERE token=? AND owner=?").bind(token,owner).run()}catch{}
}
async function reserve(db,id){
  const day=Math.floor(Date.now()/86400000);
  await db.prepare("CREATE TABLE IF NOT EXISTS pq_photo_limits (k TEXT PRIMARY KEY,day INTEGER,hits INTEGER)").run();
  await db.prepare("DELETE FROM pq_photo_limits WHERE day<?").bind(day-2).run();
  for(const [key,max] of [[id+":"+day,30],["site:"+day,300]]){
    const row=await db.prepare("INSERT INTO pq_photo_limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits").bind(key,day,max).first();
    if(!row)return false;
  }
  return true;
}
export async function onRequestPost({env,request}){
  const db=env.PINQUEST_DB;
  if(!db)return reply({error:"Photo sharing unavailable."},503);
  if(request.headers.get("origin")!==new URL(request.url).origin||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Invalid request."},403);
  if(Number(request.headers.get("content-length"))>MAX_BODY)return reply({error:"Photo too large."},413);
  const token=request.headers.get("cookie")?.match(/(?:^|; *)pq_session=([a-f0-9-]{36})(?:;|$)/)?.[1];
  if(!token)return reply({error:"Sign in to view collector photos."},401);
  try{
    const record=await db.prepare("SELECT data,rev FROM pinquest_pilot WHERE id=1").first();
    const state=JSON.parse(record?.data||"{}");
    const session=state.sessions?.[await hash(token)],user=state.players?.[session?.id];
    if(!user||session.until<=Date.now())return reply({error:"Sign in again."},401);
    if(!user.simple)return reply({error:"Photo sharing is not available for this album."},403);
    const b=await readBody(request);
    const ids=await approvedIds(db);const valid=i=>basePin(i)||ids.has(i);
    if(!b||!valid(b.pin)||!["get","put","delete"].includes(b.action))return reply({error:"Invalid photo request."},400);
    if(b.action==="get"){
      // The live album is the ACL. A stale photo row cannot bypass listing, ownership or blocking.
      const owner=typeof b.owner==="string"&&Object.hasOwn(state.players,b.owner)?state.players[b.owner]:null;
      if(!owner?.simple||!owner.listed||!owner.bag[b.pin]||!owner.sharedPhotos?.[b.pin]||
          owner.blocked?.includes(user.id)||user.blocked?.includes(owner.id))return reply({error:"No shared photo."},404);
      await init(db);
      const result=await db.prepare("SELECT photo FROM pq_shared_photos WHERE token=? AND owner=? AND pin=?")
        .bind(owner.sharedPhotos[b.pin],owner.id,b.pin).first();
      return result?.photo?reply({photo:result.photo}):reply({error:"No shared photo."},404);
    }
    const old=user.sharedPhotos?.[b.pin];
    if(b.action==="put"&&(!user.listed||!user.bag[b.pin]))return reply({error:"Share your collection and collect this pin first."},403);
    if(b.action==="put"&&(typeof b.photo!=="string"||b.photo.length>MAX_PHOTO||!photoOK(b.photo)))
      return reply({error:"Use a smaller JPEG of one pin."},400);
    if(b.action==="delete"&&!old)return reply({ok:true});
    await init(db);
    let next;
    if(b.action==="put"){
      if(!await reserve(db,user.id))return reply({error:"Daily photo sharing limit reached."},429);
      next=crypto.randomUUID();
      let clean;try{clean=stripPhotoMetadata(b.photo)}catch{return reply({error:"Use a valid JPEG."},400)}
      await db.prepare("INSERT INTO pq_shared_photos VALUES(?,?,?,?)").bind(next,user.id,b.pin,clean).run();
      (user.sharedPhotos??={})[b.pin]=next;
    }else delete user.sharedPhotos[b.pin];
    const serialized=JSON.stringify(state);
    if(serialized.length>800000){await remove(db,next,user.id);return reply({error:"Album storage limit reached."},409)}
    const update=await db.prepare("UPDATE pinquest_pilot SET data=?,rev=rev+1 WHERE id=1 AND rev=?").bind(serialized,record.rev).run();
    if(update.meta.changes!==1){await remove(db,next,user.id);return reply({error:"Album changed. Please try again."},409)}
    await remove(db,old,user.id);
    return reply({ok:true});
  }catch{return reply({error:"Photo sharing temporarily unavailable."},503)}
}
