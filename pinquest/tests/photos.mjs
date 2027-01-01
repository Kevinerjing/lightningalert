// Node 24+; local D1 mock, no API services or real user uploads.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost as club } from "../../functions/pinquest/club.js";
import { onRequestPost as photos, stripPhotoMetadata } from "../../functions/pinquest/club/photos.js";
import { parseCatalog,photoOK } from "../../functions/pinquest/club/vision.js";
const db=new DatabaseSync(":memory:");
const env={PINQUEST_DB:{prepare(sql){const st=db.prepare(sql);let a=[];return {
 bind(...args){a=args;return this},run(){return {meta:st.run(...a)}},first(){return st.get(...a)},all(){return {results:st.all(...a)}}
}}}};
const files=["catalog.js","series2.js","series3.js","perth.js","catalog-detail.js"];
const refs=parseCatalog(files.map(f=>readFileSync(new URL("../"+f,import.meta.url),"utf8")));
const photo="data:image/jpeg;base64,"+refs[0][6];
assert(photoOK(photo));assert(photoOK(stripPhotoMetadata(photo)));
const origin="https://example.invalid";
function device(){
 let cookie="";
 return async(action,body={},status=200,endpoint=club)=>{
  const r=await endpoint({env,request:new Request(origin+"/pinquest/club"+(endpoint===photos?"/photos":""),{
   method:"POST",headers:{origin,cookie,"content-type":"application/json"},body:JSON.stringify({action,...body})})});
  if(r.headers.has("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];
  const data=await r.json();assert.equal(r.status,status,action+" "+JSON.stringify(data).slice(0,150));return data;
 }
}
const a=device(),b=device(),c=device(),guest=device();
const proof="ab".repeat(32);
await a("register",{username:"PhotoOwner",proof,listed:true,discover:true});
await b("register",{username:"PhotoViewer",proof,listed:true});
await c("register",{username:"BlockedUser",proof,listed:true});
const owner=(await a("view")).id;
const viewer=(await b("view")).id;
await a("scan",{pin:1,file:"1-1",automatic:true});
assert.equal((await b("find",{pin:1})).results[0].photoShared,false);
await b("get",{owner,pin:1},404,photos);
await guest("get",{owner,pin:1},401,photos);
await b("put",{pin:1,photo},403,photos);
await a("put",{pin:1,photo:"invalid"},400,photos);
await a("put",{pin:1,photo},200,photos);
assert.deepEqual((await a("view")).sharedPhotos,[1]);
assert.equal((await b("find",{pin:1})).results[0].photoShared,true);
assert(photoOK((await b("get",{owner,pin:1},200,photos)).photo));
await c("block",{peer:owner});
await c("get",{owner,pin:1},404,photos);
await a("delete",{pin:1},200,photos);
await b("get",{owner,pin:1},404,photos);
assert.equal(db.prepare("SELECT count(*) n FROM pq_shared_photos").get().n,0);
await a("put",{pin:1,photo},200,photos);
await a("profile",{city:"",icon:"🏒",listed:false,discover:true});
await b("get",{owner,pin:1},404,photos);
assert.equal(db.prepare("SELECT count(*) n FROM pq_shared_photos").get().n,0);
await a("profile",{city:"",icon:"🏒",listed:true,discover:true});
await b("get",{owner,pin:1},404,photos);
await a("put",{pin:1,photo},200,photos);
await a("correctPin",{pin:1,previous:1,to:null});
await b("get",{owner,pin:1},404,photos);
assert.equal(db.prepare("SELECT count(*) n FROM pq_shared_photos").get().n,0);
await a("scan",{pin:1,file:"1-2",automatic:true});
await a("put",{pin:1,photo},200,photos);
await a("undoScan",{file:"1-2"});
await b("get",{owner,pin:1},404,photos);
await a("scan",{pin:1,file:"1-3",automatic:true});
await a("put",{pin:1,photo},200,photos);
await a("erase");
await b("get",{owner,pin:1},404,photos);
assert.equal(db.prepare("SELECT count(*) n FROM pq_shared_photos").get().n,0);
console.log("Photo sharing: opt-in, auth, ownership, blocked users, unshare, private profile, reset, undo and delete passed.");
