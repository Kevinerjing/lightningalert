// Run from repo root: node pinquest/tests/vision.mjs (Node 24+).
// No real OpenAI API calls or credentials.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { onRequestPost, parseCatalog, photoOK, parseResult, usageOf } from "../../functions/pinquest/club/vision.js";
const files=["catalog.js","series2.js","series3.js","perth.js","catalog-detail.js"];
const sources=Object.fromEntries(files.map(f=>[f,readFileSync(new URL("../"+f,import.meta.url),"utf8")]));
const refs=parseCatalog(files.map(f=>sources[f]));
assert.equal(Object.keys(refs).length,115);
const photo="data:image/jpeg;base64,"+refs[1][6];
assert(photoOK(photo));assert(!photoOK("data:image/jpeg;base64,AAAA"));
const ids=Object.keys(refs).map(Number).sort((a,b)=>a-b);
const db=new DatabaseSync(":memory:");
db.exec("CREATE TABLE pinquest_pilot(id INTEGER PRIMARY KEY,data TEXT)");
const token=crypto.randomUUID();
const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,"0")).join("");
db.prepare("INSERT INTO pinquest_pilot VALUES(1,?)").run(JSON.stringify({players:{test:{id:"test"}},sessions:{[hash]:{id:"test",until:Date.now()+3600000}}}));
const env={OPENAI_API_KEY:"fake-test-secret",PINQUEST_DB:{prepare(sql){
  const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},run(){return {meta:st.run(...args)}},first(){return st.get(...args)},all(){return {results:st.all(...args)}}};
}},ASSETS:{fetch(url){return new Response(sources[url.pathname.split("/").at(-1)])}}};
const origFetch=globalThis.fetch,origNow=Date.now;
const fixed=Date.now();Date.now=()=>fixed;
let calls=0,mode="match";
globalThis.fetch=async(url,init)=>{
  assert.equal(url,"https://api.openai.com/v1/responses");assert.equal(init.headers.Authorization,"Bearer fake-test-secret");
  const b=JSON.parse(init.body);
  assert.equal(b.store,false);assert.equal(b.model,"gpt-6-luna");
  assert.equal(b.input[0].content.filter(x=>x.type==="input_image").length,116);
  assert.equal(b.input[0].content.at(-1).image_url,photo);
  assert.equal(b.input[0].content[2].image_url,"data:image/jpeg;base64,"+refs[ids[0]][6]);
  assert.deepEqual(b.text.format.schema.properties.id.anyOf[0].enum,ids);
  assert.equal(b.input[0].content.filter(x=>x.type==="input_text"&&x.text.startsWith("Candidate ID ")).length,115);
  calls++;
  if(mode==="provider")return Response.json({error:{code:"invalid_api_key",message:"do not expose"}},{status:401});
  return Response.json({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify({id:mode==="match"?1:null,confidence:mode==="match"?"high":"uncertain"})}]}],
    usage:{input_tokens:10000,output_tokens:50,input_tokens_details:{cached_tokens:100}}});
};
const origin="https://example.invalid";
async function ask(data={},auth=true,source=origin) {
  return onRequestPost({env,request:new Request(origin+"/pinquest/club/vision",{method:"POST",headers:{origin:source,
    "content-type":"application/json",cookie:auth?"pq_session="+token:""},body:JSON.stringify(data)})});
}
try{
  assert.equal((await ask({photo,ids},false)).status,401);
  assert.equal((await ask({photo,ids},true,"https://invalid.example")).status,403);
  assert.equal((await ask({photo,ids:[...ids,1]})).status,400);
  assert.equal((await ask({photo,ids:[1,1]})).status,400);
  assert.equal((await ask({photo,ids:[999]})).status,400);
  assert.equal((await ask({photo:"invalid",ids})).status,400);
  assert.equal(calls,0);
  let r=await ask({photo});assert.equal(r.status,200);
  let result=await r.json();assert.equal(result.match,1);assert.equal(result.candidates,115);
  assert.equal(result.usage.estimatedUSD,.001016);
  mode="none";r=await ask({photo,ids:[9]});assert.equal((await r.json()).match,null);
  mode="provider";r=await ask({photo,ids});assert.equal(r.status,424);
  result=await r.json();assert.equal(result.providerStatus,401);assert.equal(result.providerCode,"invalid_api_key");
  assert(!JSON.stringify(result).includes("do not expose"));
  assert.equal((await ask({photo,ids})).status,429);assert.equal(calls,3);
  assert.throws(()=>parseResult({status:"completed",output:[{content:[{type:"output_text",text:'{"id":999,"confidence":"high"}'}]}]},ids));
  assert.equal(usageOf({}),null);
  console.log("Vision tests passed: auth, origin, JPEG, 115+1 (including legacy subset ignored), no match, token cost, provider failure and rate limit.");
} finally { globalThis.fetch=origFetch;Date.now=origNow;db.close(); }
