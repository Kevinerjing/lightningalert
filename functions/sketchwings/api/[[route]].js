// Sketch Wings account API. Requires a dedicated D1 binding and secret.
const enc=new TextEncoder(), cookieName='__Secure-sw_session', day=86400000;
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g)||[],v=>parseInt(v,16));
const random=(n=32)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const validName=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{2,15}$/.test(s);
// Existing credentials may predate the shorter maximum.
const validPass=(s,max=128)=>typeof s==='string'&&s.length>=8&&s.length<=max;
const validNewPass=s=>validPass(s,64);
const same=(a,b)=>{if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0};
async function password(p,s,pepper){
 const key=await crypto.subtle.importKey('raw',enc.encode(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const material=await crypto.subtle.sign('HMAC',key,enc.encode(p));
 const k=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(s),iterations:100000},k,256));
}
function json(data,status=200,cookie){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(cookie)headers['Set-Cookie']=cookie;
 return new Response(JSON.stringify(data),{status,headers});
}
const fail=(message,status=400)=>json({error:message},status);
const cookie=(token,seconds)=>cookieName+'='+token+'; Path=/sketchwings/api; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds;
async function limit(db,key,max,period,now){
 const bucket=Math.floor(now/period);
 const row=await db.prepare('INSERT INTO limits(key,bucket,hits) VALUES(?,?,1) ON CONFLICT(key,bucket) DO UPDATE SET hits=hits+1 RETURNING hits').bind(key,bucket).first();
 return row.hits<=max;
}
export async function onRequest({request,env}){
 const db=env.SKETCHWINGS_DB,pepper=env.SKETCHWINGS_AUTH_PEPPER;
 if(!db||typeof pepper!=='string'||pepper.length<32)return fail('Accounts are not configured yet. Guest play is available.',503);
 const url=new URL(request.url),route=url.pathname.replace(/^\/sketchwings\/api\/?/,'').replace(/\/$/,'');
 const now=Date.now(),method=request.method;
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 try{
  if(method!=='GET'&&method!=='POST')return fail('Method not allowed.',405);
  let body={};
  if(method==='POST'){
   if(request.headers.get('Origin')!==url.origin)return fail('Invalid origin.',403);
   if(!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('JSON required.',415);
   const reader=request.body?.getReader();if(!reader)return fail('Missing body.');
   let bytes=0,parts=[];
   while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>4096){await reader.cancel();return fail('Request too large.',413)}parts.push(value)}
   const buffer=new Uint8Array(bytes);let offset=0;for(const part of parts){buffer.set(part,offset);offset+=part.length}
   try{body=JSON.parse(new TextDecoder().decode(buffer));if(!body||typeof body!=='object'||Array.isArray(body))throw Error()}catch{return fail('Invalid request.')}
  }
  if(method==='GET'&&route==='leaderboard'){
   // Older databases have no titles until the first signed-in pilot syncs.
   const titles=await q("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pilot_titles'").first();
   const {results}=await q(`SELECT s.name,s.points,RANK() OVER (ORDER BY s.points DESC) AS rank,
     ${titles?'t.level':'NULL'} AS pilotRank FROM standings s
     ${titles?'LEFT JOIN pilot_titles t ON t.pilot=s.id':''}
     WHERE s.matches>0 ORDER BY s.points DESC,s.name COLLATE NOCASE LIMIT 100`).all();
   return json({players:results,verified:false});
  }
  const raw=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Secure-sw_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const token=raw?await digest(raw):null;
  const pilot=token?await q('SELECT p.* FROM sessions s JOIN pilots p ON p.id=s.pilot WHERE s.token=? AND s.expires>?',token,now).first():null;
  const session=async id=>{
   const raw=random();await q('INSERT INTO sessions VALUES(?,?,?)',await digest(raw),id,now+30*day).run();
   return json({ok:true},200,cookie(raw,30*86400));
  };
  if(method==='POST'&&(route==='signup'||route==='login')){
   const ip=request.headers.get('CF-Connecting-IP')||'unknown';
   const key=await digest(pepper+':ip:'+ip);
   if(!await limit(db,'auth:'+key,12,600000,now))return fail('Too many attempts. Try again later.',429);
   await q('DELETE FROM limits WHERE bucket<?',Math.floor(now/600000)-2).run();
   const {name,pass}=body;
   if(!validName(name)||!(route==='signup'?validNewPass(pass):validPass(pass)))return fail('Use a 3–16 character pilot name and a password of 8–64 characters.');
   const existing=await q('SELECT * FROM pilots WHERE name=? COLLATE NOCASE',name).first();
   if(route==='signup'){
    if(existing)return fail('That pilot name is taken.',409);
    const id=random(16),salt=random(16),hash=await password(pass,salt,pepper);
    try{await q('INSERT INTO pilots VALUES(?,?,?,?,?)',id,name,salt,hash,now).run()}catch{return fail('Unable to register that pilot name.',409)}
    if(token)await q('DELETE FROM sessions WHERE token=?',token).run();
    return session(id);
   }
   const hash=await password(pass,existing?.salt||'00'.repeat(16),pepper);
   if(!existing||!same(hash,existing.digest))return fail('Incorrect pilot name or password.',401);
   if(token)await q('DELETE FROM sessions WHERE token=?',token).run();
   await q('DELETE FROM sessions WHERE pilot=? AND expires<=?',existing.id,now).run();
   return session(existing.id);
  }
  if(method==='GET'&&route==='me'){
   if(!pilot)return json({pilot:null});
   const stats=await q('SELECT name,matches,kills,wins,points FROM standings WHERE id=?',pilot.id).first();
   if(stats.matches){const rank=await q('SELECT COUNT(*)+1 AS rank FROM standings WHERE matches>0 AND points>?',stats.points).first();stats.rank=rank.rank}else stats.rank=null;
   const history=(await q('SELECT finished,kills,outcome,points FROM matches WHERE pilot=? AND finished IS NOT NULL ORDER BY finished DESC LIMIT 20',pilot.id).all()).results;
   return json({pilot:stats,history});
  }
  if(method==='POST'&&route==='logout'){
   if(token)await q('DELETE FROM sessions WHERE token=?',token).run();
   return json({ok:true},200,cookie('',0));
  }
  if(!pilot)return fail('Please log in.',401);
  if(method==='POST'&&route==='title'){
   // Cosmetic, client-reported Pilot Log level. Never affects standings.
   const level=body.level;
   if(body.name!==pilot.name||!Number.isInteger(level)||level<0||level>15)return fail('Invalid pilot rank.');
   if(!await limit(db,'title:'+pilot.id,40,600000,now))return fail('Try again later.',429);
   await db.prepare('CREATE TABLE IF NOT EXISTS pilot_titles (pilot TEXT PRIMARY KEY REFERENCES pilots(id) ON DELETE CASCADE, level INTEGER NOT NULL CHECK(level BETWEEN 0 AND 15))').run();
   await q('INSERT INTO pilot_titles(pilot,level) VALUES(?,?) ON CONFLICT(pilot) DO UPDATE SET level=excluded.level WHERE excluded.level>pilot_titles.level',pilot.id,level).run();
   const row=await q('SELECT level FROM pilot_titles WHERE pilot=?',pilot.id).first();
   return json({pilotRank:row.level});
  }
  if(method==='POST'&&(route==='password'||route==='delete')){
   if(!await limit(db,'manage:'+pilot.id,6,600000,now))return fail('Too many attempts. Try again later.',429);
   if(!validPass(body.pass)||!same(await password(body.pass,pilot.salt,pepper),pilot.digest))return fail('Incorrect password.',401);
   if(route==='delete'){
    const result=await q('DELETE FROM pilots WHERE id=? AND digest=?',pilot.id,pilot.digest).run();
    if(!result.meta.changes)return fail('Account changed. Log in again.',409);
    return json({ok:true},200,cookie('',0));
   }
   if(!validNewPass(body.next))return fail('New password must be 8–64 characters.');
   const salt=random(16),hash=await password(body.next,salt,pepper);
   const result=await q('UPDATE pilots SET salt=?,digest=? WHERE id=? AND digest=?',salt,hash,pilot.id,pilot.digest).run();
   if(!result.meta.changes)return fail('Account changed. Log in again.',409);
   await q('DELETE FROM sessions WHERE pilot=?',pilot.id).run();
   return session(pilot.id);
  }
  if(method==='POST'&&route==='start'){
   if(!await limit(db,'match:'+pilot.id,10,600000,now))return fail('Too many match starts.',429);
   const id=random(16);
   await db.batch([q('DELETE FROM matches WHERE pilot=? AND finished IS NULL AND started<?',pilot.id,now-10*60000),q('INSERT INTO matches(id,pilot,started) VALUES(?,?,?)',id,pilot.id,now)]);
   return json({id});
  }
  if(method==='POST'&&route==='finish'){
   const {id,kills,assists=0,outcome}=body;
   if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||!Number.isInteger(kills)||kills<0||!Number.isInteger(assists)||assists<0||kills+assists>12||![-1,0,1].includes(outcome))return fail('Invalid match result.');
   const points=kills*100+assists*50+(outcome===1?250:0);
   const result=await q('UPDATE matches SET finished=?,kills=?,outcome=?,points=? WHERE id=? AND pilot=? AND finished IS NULL AND started BETWEEN ? AND ?',now,kills,outcome,points,id,pilot.id,now-10*60000,now-15000).run();
   if(!result.meta.changes)return fail('Match expired, too short, or already recorded.',409);
   return json({ok:true,points,verified:false});
  }
  return fail('Not found.',404);
 }catch{return fail('Account service is temporarily unavailable. Guest play is available.',503)}
}
