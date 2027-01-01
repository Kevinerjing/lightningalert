// Offline transactional D1 mock. No production catalog writes or provider calls.
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {onRequestPost as club} from "../../functions/pinquest/club.js";
import {onRequestPost as review,onRequestGet as publicCatalog} from "../../functions/pinquest/club/catalog.js";
import {onRequestPost as vision,parseCatalog} from "../../functions/pinquest/club/vision.js";
import {onRequestPost as photos} from "../../functions/pinquest/club/photos.js";
const db=new DatabaseSync(":memory:");
const adapter={prepare(sql){const stmt=db.prepare(sql);let a=[];return {bind(...args){a=args;return this},run(){return{meta:stmt.run(...a)}},first(){return stmt.get(...a)},all(){return{results:stmt.all(...a)}}}},async batch(stmts){db.exec("BEGIN");try{const r=stmts.map(x=>x.run());db.exec("COMMIT");return r}catch(e){db.exec("ROLLBACK");throw e}}};
const filenames=["catalog.js","series2.js","series3.js","perth.js","catalog-detail.js"];
const source=Object.fromEntries(filenames.map(f=>[f,readFileSync(new URL("../"+f,import.meta.url),"utf8")]));
const refs=parseCatalog(filenames.map(f=>source[f])),photo="data:image/jpeg;base64,"+refs[64][6];
const env={PINQUEST_DB:adapter,OPENAI_API_KEY:"mock-secret",ASSETS:{fetch(url){return new Response(source[url.pathname.split("/").at(-1)])}}};
const origin="https://example.invalid";
const endpoint="/pinquest/club/catalog";
function device(){
 let cookie="";
 return async(fn,b,status=200)=>{
  const r=await fn({env,request:new Request(origin+endpoint,{method:"POST",headers:{origin,"Content-Type":"application/json",cookie},body:JSON.stringify(b)})});
  const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));const token=r.headers.get("Set-Cookie");if(token)cookie=token.split(";")[0];return d;
 };
}
const admin=device(),kid=device(),other=device(),guest=device();
const register=(d,name)=>d(club,{action:"register",username:name,proof:"a".repeat(64),listed:true,discover:true});
const initial=await(await publicCatalog({env})).json();assert.deepEqual(initial.designs,{});
await register(admin,"ericj");await register(kid,"PhotoKid");await register(other,"OtherKid");
await guest(review,{action:"submit",photo,consent:true},401);
await kid(review,{action:"submit",photo,consent:false},400);
await kid(review,{action:"submit",photo,consent:true});
await kid(review,{action:"submit",photo,consent:true}); // exact duplicates not queued
const own=(await kid(review,{action:"mine"})).results;assert.equal(own.length,1);
const id=own[0].id;
assert.deepEqual((await (await publicCatalog({env})).json()).designs,{});
await other(review,{action:"preview",id},403);
await other(review,{action:"remove",id},404);
await kid(review,{action:"approve",id},403);
assert.equal((await admin(review,{action:"list"})).results.length,1);
assert((await admin(review,{action:"preview",id})).photo.startsWith("data:image/jpeg;base64,")); // no metadata
const [w,h]=refs[64].slice(3,5),points=`0,0 ${w},0 ${w},${h} 0,${h}`;
const metadata={id,photo,points,name:"Offline QA distinct variant",city:"Ottawa",country:"Canada",confirmIsolated:true};
await admin(review,{action:"approve",...metadata,confirmIsolated:false},400);
await admin(review,{action:"approve",...metadata,points:"0,0 1,1 2,2"},400);
await admin(review,{action:"approve",...metadata,name:refs[64][0],city:refs[64][1],country:refs[64][2]},409);
await kid(club,{action:"scan",pin:10000,file:"100-100"},400);
const a=await admin(review,{action:"approve",...metadata});assert.equal(a.id,10000);
assert.equal((await kid(review,{action:"mine"})).results.length,0);
await admin(review,{action:"preview",id},404);
await admin(review,{action:"approve",...metadata},404); // repeated review cannot publish
const catalog=(await(await publicCatalog({env})).json()).designs;
assert.equal(Object.keys(catalog).length,1);assert.equal(catalog[10000][0],metadata.name);assert.equal(catalog[10000].length,7);
assert(!JSON.stringify(catalog).includes(id));
await kid(club,{action:"scan",pin:10000,file:"100-100",automatic:true});
const view=await kid(club,{action:"view"});assert.equal(view.bag[10000],1);
await other(club,{action:"wish",w:[10000]});assert.deepEqual((await other(club,{action:"view"})).w,[10000]);
const result=await other(club,{action:"find",pin:10000});assert.equal(result.results.length,1);
await kid(photos,{action:"put",pin:10000,photo});assert((await other(photos,{action:"get",pin:10000,owner:view.id})).photo);
await kid(club,{action:"scan",pin:10000,file:"101-101"});
const otherView=await other(club,{action:"view"});
await other(club,{action:"initial",bag:{1:2},w:[10000],files:[]});
await other(club,{action:"request",peer:view.id,pin:10000,trade:true});
await kid(club,{action:"approve",peer:otherView.id});
await kid(club,{action:"offer",peer:otherView.id,give:[10000],get:[1]});
const offer=(await kid(club,{action:"view"})).offers[0].id;
await kid(club,{action:"confirm",offer});await other(club,{action:"confirm",offer});
assert.equal((await other(club,{action:"view"})).bag[10000],1);
assert.equal((await kid(club,{action:"view"})).bag[10000],1);
const original=globalThis.fetch;
globalThis.fetch=async(_url,init)=>{
 const body=JSON.parse(init.body),imgs=body.input[0].content.filter(x=>x.type==="input_image");
 assert.equal(imgs.length,117);assert(body.text.format.schema.properties.id.anyOf[0].enum.includes(10000));
 assert.equal(imgs.at(-2).image_url,"data:image/jpeg;base64,"+catalog[10000][6]);
 return Response.json({status:"completed",output:[{content:[{type:"output_text",text:'{"id":10000,"confidence":"high"}'}]}],usage:{input_tokens:100,output_tokens:10}});
};
try{const match=await other(vision,{photo});assert.equal(match.match,10000);assert.equal(match.candidates,116)}finally{globalThis.fetch=original}
await other(review,{action:"submit",photo,consent:true});const pending=(await other(review,{action:"mine"})).results;assert.equal(pending.length,1);
await other(review,{action:"remove",id:pending[0].id});assert.equal((await other(review,{action:"mine"})).results.length,0);
await other(review,{action:"submit",photo,consent:true});await other(club,{action:"erase"});assert.equal(db.prepare("SELECT count(*) n FROM pq_catalog_reviews").get().n,0);
assert.equal(db.prepare("SELECT count(*) n FROM pq_catalog_designs").get().n,1);
console.log("Catalog review tests passed: consent, privacy, role permissions, duplicate, publish, collection, wish, Discover, shared photo, AI 116 refs, removal and erase.");
db.close();
