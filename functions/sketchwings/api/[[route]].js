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
const readyPresence=new WeakSet();
async function ensurePresence(db){
 if(readyPresence.has(db))return;
 await db.prepare(`CREATE TABLE IF NOT EXISTS live_pilots (
 tab TEXT PRIMARY KEY, pilot TEXT REFERENCES pilots(id) ON DELETE CASCADE,
 nickname TEXT NOT NULL, mode TEXT NOT NULL, room TEXT NOT NULL,
 host INTEGER NOT NULL, seen INTEGER NOT NULL
)`).run();
 await db.prepare('CREATE INDEX IF NOT EXISTS live_seen ON live_pilots(seen)').run();
 await db.prepare(`CREATE TABLE IF NOT EXISTS pilot_visits (
 id INTEGER PRIMARY KEY AUTOINCREMENT, tab TEXT UNIQUE,
 pilot TEXT REFERENCES pilots(id) ON DELETE CASCADE, nickname TEXT NOT NULL,
 started INTEGER NOT NULL, seen INTEGER NOT NULL, activity TEXT NOT NULL,
 timeline TEXT NOT NULL, ip TEXT
)`).run();
 await db.prepare('CREATE INDEX IF NOT EXISTS visits_seen ON pilot_visits(seen)').run();
 // Upgrade existing databases, including simultaneous first requests.
 const hasIP=async()=>(await db.prepare('PRAGMA table_info(pilot_visits)').all()).results.some(c=>c.name==='ip');
 if(!await hasIP()){
   try{await db.prepare('ALTER TABLE pilot_visits ADD COLUMN ip TEXT').run()}
   catch(error){if(!await hasIP())throw error}
 }
 const hasListing=async()=>(await db.prepare('PRAGMA table_info(live_pilots)').all()).results.some(c=>c.name==='listing');
 if(!await hasListing()){
   try{await db.prepare('ALTER TABLE live_pilots ADD COLUMN listing TEXT').run()}
   catch(error){if(!await hasListing())throw error}
 }
 await db.prepare(`CREATE TABLE IF NOT EXISTS lobby_chat (
 id INTEGER PRIMARY KEY AUTOINCREMENT, pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 message TEXT NOT NULL, sent INTEGER NOT NULL
)`).run();
 readyPresence.add(db);
}
// Keep these thresholds aligned with the Pilot Log. Titles are derived from
// account XP, so a missed client notification cannot drop a promotion.
const thresholds=[0,80,250,550,1000,1750,2750,4000,5500,7500,10000,13000,16500,20500,25000,30000];
const levelFor=xp=>thresholds.findLastIndex(min=>xp>=min);
const xpReady=new WeakSet();
async function ensureXP(db){
 if(xpReady.has(db))return;
 await db.batch([
  db.prepare(`CREATE TABLE IF NOT EXISTS pilot_books (
 pilot TEXT PRIMARY KEY REFERENCES pilots(id) ON DELETE CASCADE,
 patch TEXT NOT NULL DEFAULT '', extra TEXT NOT NULL DEFAULT '{}'
)`),
  db.prepare(`CREATE TABLE IF NOT EXISTS flight_details (
 pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 flight TEXT NOT NULL, finished INTEGER NOT NULL, custom INTEGER NOT NULL,
 elite INTEGER NOT NULL, detail TEXT NOT NULL, PRIMARY KEY(pilot,flight)
)`),
  db.prepare('CREATE TABLE IF NOT EXISTS pilot_titles (pilot TEXT PRIMARY KEY REFERENCES pilots(id) ON DELETE CASCADE, level INTEGER NOT NULL CHECK(level BETWEEN 0 AND 15))'),
  db.prepare(`CREATE TABLE IF NOT EXISTS flight_xp (
 pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 flight TEXT NOT NULL, xp INTEGER NOT NULL CHECK(xp BETWEEN 20 AND 200),
 PRIMARY KEY(pilot,flight)
)`)
 ]);
 await db.prepare("CREATE INDEX IF NOT EXISTS recent_details ON flight_details(pilot,finished DESC)").run();
 xpReady.add(db);
}
// Before flight_xp, points/10 captured exactly the kill, assist and win
// bonuses. Only the short-match base is guaranteed. Never sum a historical
// title and the old matches that earned it. New flights count exactly once.
const accountXP=`MAX(
 COALESCE((SELECT CASE level ${thresholds.map((xp,i)=>'WHEN '+i+' THEN '+xp).join(' ')} ELSE 0 END
   FROM pilot_titles WHERE pilot=s.id),0),
 COALESCE((SELECT SUM(25+m.points/10) FROM matches m
   WHERE m.pilot=s.id AND m.finished IS NOT NULL AND NOT EXISTS
   (SELECT 1 FROM flight_xp f WHERE f.pilot=s.id AND f.flight=m.id)),0)
 )+COALESCE((SELECT SUM(xp) FROM flight_xp WHERE pilot=s.id),0)`;
// Rebuild badge progress from accepted flights, including pre-sync matches.
async function pilotBook(q,id){
 const battle=await q(`SELECT COUNT(*) AS matches,COALESCE(SUM(kills),0) AS downs,
   COALESCE(SUM(outcome=1),0) AS wins,COALESCE(MAX(kills),0) AS peak,COALESCE(MAX(points),0) AS best,
   COALESCE(SUM(MAX(0,(points-kills*100-CASE WHEN outcome=1 THEN 250 ELSE 0 END)/50)),0) AS assists
   FROM matches WHERE pilot=? AND finished IS NOT NULL`,id).first();
 const training=await q(`SELECT COUNT(*) AS runs,COALESCE(MAX((xp-20)/10),0) AS stars
   FROM flight_xp WHERE pilot=? AND flight LIKE 'training:%'`,id).first();
 const more=await q('SELECT COALESCE(SUM(custom),0) AS designs,COALESCE(SUM(elite),0) AS elite FROM flight_details WHERE pilot=?',id).first();
 const saved=await q('SELECT patch,extra FROM pilot_books WHERE pilot=?',id).first();
 const extra=JSON.parse(saved?.extra||'{}');
 const totals={...battle,...training,...more,flights:battle.matches+training.runs};
 for(const k of Object.keys(totals)){
   if(['peak','stars','best'].includes(k))totals[k]=Math.max(totals[k],extra[k]||0);
   else totals[k]+=extra[k]||0
 }
 // Older battles have a score and outcome but no detail row. Keep their
 // real values without inventing a plane, difficulty or XP award.
 const rows=await q(`SELECT finished,detail,NULL AS points,NULL AS outcome,NULL AS xp
   FROM flight_details WHERE pilot=?
   UNION ALL
   SELECT m.finished,NULL,m.points,m.outcome,f.xp FROM matches m
   LEFT JOIN flight_xp f ON f.pilot=m.pilot AND f.flight=m.id
   WHERE m.pilot=? AND m.finished IS NOT NULL AND NOT EXISTS
     (SELECT 1 FROM flight_details d WHERE d.pilot=m.pilot AND d.flight=m.id)
   ORDER BY finished DESC LIMIT 8`,id,id).all();
 const recent=rows.results.map(r=>r.detail?JSON.parse(r.detail):{
   archived:true,finished:r.finished,score:r.points,xp:r.xp,result:r.outcome===1?'W':r.outcome===0?'D':'L'
 });
 return {log:{...totals,unlocks:extra.unlocks||[],patch:saved?.patch||'',recent},extra}
}
function detail(body,data){
 return JSON.stringify({plane:typeof body.plane==='string'?body.plane.slice(0,48):'My plane',
   time:Number.isSafeInteger(body.time)?Math.min(864000,Math.max(0,body.time)):0,...data})
}
function isAdmin(env,pilot){
 if(!pilot)return false;
 // Limit named grants to the original accounts, even after deletion and re-registration.
 if(pilot.name.toLowerCase()==='kevinj'&&pilot.created<=1797207672722)return true;
 if(env.SKETCHWINGS_ADMIN_ID)return pilot.id===env.SKETCHWINGS_ADMIN_ID;
 return pilot.name.toLowerCase()==='ericj'&&pilot.created<=1797205708949;
}
async function growthTable(db){
 await db.prepare(`CREATE TABLE IF NOT EXISTS sw_growth (
 stamp INTEGER NOT NULL, browser TEXT NOT NULL, source TEXT NOT NULL, played INTEGER NOT NULL,
 PRIMARY KEY(stamp,browser)) WITHOUT ROWID`).run();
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
  if(method==='GET'&&route==='rooms'){
   await ensurePresence(db);
   // Only current hosts advertise. Never return tab handles, visit data or credentials.
   const {results}=await q(`WITH rooms AS (
     SELECT mode, room, nickname AS name, json_extract(listing,'$.players') AS players,
       json_extract(listing,'$.locked') AS locked, json_extract(listing,'$.seed') AS seed,
       COALESCE(json_extract(listing,'$.teamSize'),5) AS teamSize,
       row_number() OVER (PARTITION BY mode,room ORDER BY seen DESC) AS priority
     FROM live_pilots WHERE host=1 AND listing IS NOT NULL AND seen>?
   ) SELECT mode,room,name,players,locked,seed,teamSize FROM rooms WHERE priority=1
     ORDER BY (players>=teamSize*2),locked,players DESC,name LIMIT 100`,now-35000).all();
   const {results:messages}=await q(`SELECT p.name,c.message,c.id FROM lobby_chat c JOIN pilots p ON p.id=c.pilot
     WHERE c.sent>? ORDER BY c.id DESC LIMIT 30`,now-300000).all();
   return json({rooms:results,messages:messages.reverse()});
  }
  if(method==='GET'&&route==='leaderboard'){
   await ensureXP(db);
   const size=url.searchParams.get('teamSize');
   if(size!==null&&!/^[1-5]$/.test(size))return fail('Invalid team size.');
   const {results}=size===null?await q(`SELECT s.name,s.points,RANK() OVER (ORDER BY s.points DESC) AS rank,
     ${accountXP} AS xp FROM standings s
     WHERE s.matches>0 ORDER BY s.points DESC,s.name COLLATE NOCASE LIMIT 100`).all():
     await q(`WITH mode_scores AS (
       SELECT m.pilot AS id,SUM(m.points) AS points FROM matches m
       LEFT JOIN flight_details d ON d.pilot=m.pilot AND d.flight=m.id
       WHERE m.finished IS NOT NULL AND COALESCE(json_extract(d.detail,'$.teamSize'),5)=? GROUP BY m.pilot
     ) SELECT s.name,m.points,RANK() OVER (ORDER BY m.points DESC) AS rank,${accountXP} AS xp
     FROM mode_scores m JOIN pilots s ON s.id=m.id ORDER BY m.points DESC,s.name COLLATE NOCASE LIMIT 100`,Number(size)).all();
   for(const row of results){row.pilotRank=levelFor(row.xp);delete row.xp}
   return json({players:results,verified:false});
  }
  const raw=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Secure-sw_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const token=raw?await digest(raw):null;
  const pilot=token?await q('SELECT p.* FROM sessions s JOIN pilots p ON p.id=s.pilot WHERE s.token=? AND s.expires>?',token,now).first():null;
  if(method==='POST'&&route==='chat'){
   if(!pilot)return fail('Log in to chat.',401);
   const message=typeof body.message==='string'?body.message.normalize('NFC').trim().replace(/\s+/gu,' '):'';
   if(!message||message.length>120||/[\p{Cc}\p{Cf}]/u.test(message))return fail('Write 1–120 characters.');
   if(/https?:|www\.|\b[\w-]+\.[a-z]{2,}\b|@|(?:\d[ .()+-]*){7}/i.test(message))
     return fail('Keep links and contact details out of public chat.');
   if(!await limit(db,'chat:'+pilot.id,4,15000,now))return fail('Please wait a few seconds before sending again.',429);
   await ensurePresence(db);
   await q('DELETE FROM lobby_chat WHERE sent<=?',now-300000).run();
   await q('INSERT INTO lobby_chat(pilot,message,sent) VALUES(?,?,?)',pilot.id,message,now).run();
   return json({ok:true});
  }
  if(method==='GET'&&route==='admin/growth'){
   if(!isAdmin(env,pilot))return fail('Administrator access required.',403);
   await growthTable(db);
   const today=Math.floor(now/day);
   const {results}=await q(`SELECT stamp,source,count(*) AS visits,sum(played) AS plays
     FROM sw_growth WHERE stamp>=? GROUP BY stamp,source ORDER BY stamp DESC,plays DESC`,today-6).all();
   return json({today,rows:results});
  }
  if(method==='GET'&&route==='admin/visits'){
   if(!isAdmin(env,pilot))return fail('Administrator access required.',403);
   const before=Number(url.searchParams.get('before')||Number.MAX_SAFE_INTEGER);
   if(!Number.isSafeInteger(before)||before<1)return fail('Invalid page.');
   await ensurePresence(db);
   await q('DELETE FROM pilot_visits WHERE seen<=?',now-30*day).run();
   const {results}=await q(`SELECT v.id,v.ip,v.nickname,p.name AS account,v.started,v.seen,v.timeline,
     (v.tab IS NOT NULL AND v.seen>?) AS active
     FROM pilot_visits v LEFT JOIN pilots p ON p.id=v.pilot
     WHERE v.id<? AND v.seen>? ORDER BY v.id DESC LIMIT 51`,now-65000,before,now-30*day).all();
   const visits=results.slice(0,50).map(v=>({...v,timeline:JSON.parse(v.timeline)}));
   return json({now,visits,next:results.length>50?visits.at(-1).id:null});
  }
  if(method==='GET'&&route==='admin/online'){
   if(!isAdmin(env,pilot))return fail('Administrator access required.',403);
   await ensurePresence(db);
   await q('DELETE FROM live_pilots WHERE seen<=?',now-65000).run();
   const {results}=await q(`SELECT v.ip,l.nickname,l.mode,l.room,l.host,l.seen,p.name AS account
     FROM live_pilots l LEFT JOIN pilots p ON p.id=l.pilot
     LEFT JOIN pilot_visits v ON v.tab=l.tab AND v.pilot IS l.pilot
     WHERE l.seen>? ORDER BY l.mode,l.room,l.host DESC,l.nickname COLLATE NOCASE LIMIT 501`,now-65000).all();
   return json({now,players:results.slice(0,500),more:results.length>500});
  }
  if(method==='POST'&&route==='presence'){
   const {tab,mode,room='',nickname='',host=false}=body;
   if(typeof tab!=='string'||!/^[a-f0-9]{32}$/.test(tab))return fail('Invalid tab.');
   const group=mode==='friends'||mode==='quick';
   if(!['leave','hangar','training','battle','quick','friends'].includes(mode)||
     typeof room!=='string'||typeof host!=='boolean'||typeof nickname!=='string'||
     (group?!/^[\p{L}\p{N} _-]{1,16}$/u.test(nickname):!!room||!!nickname||host)||
     (mode==='quick'&&!/^(?:[1-4]-)?[1-8]$/.test(room))||(mode==='friends'&&!/^[A-Z0-9]{3,12}$/.test(room)))return fail('Invalid presence.');
   let listing=null;
   if(host&&body.listing){
     const {players,locked,seed,teamSize=5}=body.listing;
     if(!Number.isInteger(teamSize)||teamSize<1||teamSize>5||mode==='quick'&&(room.includes('-')?Number(room[0]):5)!==teamSize)return fail('Invalid team size.');
     if(!Number.isInteger(players)||players<1||players>teamSize*2||typeof locked!=='boolean'||
       !Number.isInteger(seed)||seed<0||seed>4294967295)return fail('Invalid listing.');
     listing=JSON.stringify({players,locked,seed,teamSize});
   }
   const address=request.headers.get('CF-Connecting-IP')||null;
   const ip=await digest(pepper+':presence:'+(address||'local'));
   if(!await limit(db,ip,1200,600000,now))return fail('Try again later.',429);
   await ensurePresence(db);
   await q('DELETE FROM live_pilots WHERE seen<=?',now-65000).run();
   // Each tab has one open visit. End it on sign-out, account changes or timeout.
   await q('DELETE FROM pilot_visits WHERE seen<=?',now-30*day).run();
   await q('UPDATE pilot_visits SET tab=NULL WHERE tab=? AND (pilot IS NOT ? OR seen<=? OR ?=1)',
     tab,pilot?.id??null,now-65000,mode==='leave'?1:0).run();
   if(mode==='leave'){
     await q('DELETE FROM live_pilots WHERE tab=?',tab).run();
   }else{
     await q(`INSERT INTO live_pilots(tab,pilot,nickname,mode,room,host,seen,listing) VALUES(?,?,?,?,?,?,?,?)
       ON CONFLICT(tab) DO UPDATE SET pilot=excluded.pilot,nickname=excluded.nickname,mode=excluded.mode,
       room=excluded.room,host=excluded.host,listing=excluded.listing,seen=excluded.seen WHERE excluded.seen>=live_pilots.seen`,
       tab,pilot?.id??null,nickname||pilot?.name||'Guest',mode,room,host?1:0,now,listing).run();
     const activity=JSON.stringify([mode,room,host]);
     const entry=JSON.stringify({time:now,mode,room,host,nickname:nickname||null});
     await q(`INSERT INTO pilot_visits(tab,pilot,nickname,started,seen,activity,timeline,ip)
       VALUES(?,?,?,?,?,?,json_array(json(?)),?)
       ON CONFLICT(tab) DO UPDATE SET seen=excluded.seen,ip=COALESCE(excluded.ip,pilot_visits.ip),
       nickname=CASE WHEN ? THEN excluded.nickname ELSE pilot_visits.nickname END,
       timeline=CASE WHEN activity=excluded.activity THEN timeline
         ELSE json_insert(CASE WHEN json_array_length(timeline)>=100 THEN json_remove(timeline,'$[0]') ELSE timeline END,
           '$[#]',json(?)) END,
       activity=excluded.activity WHERE excluded.seen>=pilot_visits.seen AND pilot_visits.pilot IS excluded.pilot`,
       tab,pilot?.id??null,nickname||pilot?.name||'Guest',now,now,activity,entry,address,group?1:0,entry).run();
     const g=body.growth;
     if(g && typeof g.id==='string' && /^[a-f0-9]{32}$/.test(g.id) && !isAdmin(env,pilot)
        && !/bot|crawler|spider|headless/i.test(request.headers.get('User-Agent')||'')){
       // Analytics must never block gameplay if storage is unavailable.
       try{
         const stamp=Math.floor(now/day);
         const source=['challenge','invite','reddit','youtube','instagram','tiktok','itch','discord','github','crazygames','slowden','webbrowser','webgamefans','gggames','direct'].includes(g.source)?g.source:'direct';
         await growthTable(db);
         await q('DELETE FROM sw_growth WHERE stamp<?',stamp-29).run();
         await q(`INSERT INTO sw_growth(stamp,browser,source,played) VALUES(?,?,?,?)
           ON CONFLICT(stamp,browser) DO UPDATE SET played=max(played,excluded.played)`,
           stamp,await digest(pepper+':daily:'+stamp+':'+g.id),source,g.play===true?1:0).run();
       }catch{console.warn('Growth update unavailable')}
     }
   }
   return json({ok:true});
  }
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
   await ensureXP(db);
   const stats=await q(`SELECT name,matches,kills,wins,points,${accountXP} AS xp FROM standings s WHERE s.id=?`,pilot.id).first();
   stats.pilotRank=levelFor(stats.xp);
   stats.log=(await pilotBook(q,pilot.id)).log;
   if(stats.matches){const rank=await q('SELECT COUNT(*)+1 AS rank FROM standings WHERE matches>0 AND points>?',stats.points).first();stats.rank=rank.rank}else stats.rank=null;
   const history=(await q('SELECT finished,kills,outcome,points FROM matches WHERE pilot=? AND finished IS NOT NULL ORDER BY finished DESC LIMIT 20',pilot.id).all()).results;
   return json({pilot:stats,history,admin:isAdmin(env,pilot)});
  }
  if(method==='POST'&&route==='logout'){
   if(token)await q('DELETE FROM sessions WHERE token=?',token).run();
   return json({ok:true},200,cookie('',0));
  }
  if(!pilot)return fail('Please log in.',401);
  if(method==='POST'&&route==='book'){
   const {name,patch,legacy}=body;
   if(name!==pilot.name||typeof patch!=='string'||!/^[a-z]{0,20}$/.test(patch))return fail('Invalid pilot log.');
   await ensureXP(db);
   if(legacy){
     // Import only the missing portion. A repeated import cannot add flights twice.
     const {log,extra}=await pilotBook(q,pilot.id);
     for(const k of ['flights','matches','downs','wins','peak','best','assists','runs','stars','designs','elite']){
       const value=legacy[k];
       if(!Number.isSafeInteger(value)||value<0||value>1e9)return fail('Invalid pilot totals.');
       if(value>log[k])extra[k]=['peak','stars','best'].includes(k)?value:(extra[k]||0)+value-log[k]
     }
     await q(`INSERT INTO pilot_books(pilot,patch,extra) VALUES(?,?,?)
       ON CONFLICT(pilot) DO UPDATE SET extra=excluded.extra,patch=COALESCE(NULLIF(excluded.patch,''),pilot_books.patch)`,
       pilot.id,patch,JSON.stringify(extra)).run();
   }else{
     await q('INSERT INTO pilot_books(pilot,patch) VALUES(?,?) ON CONFLICT(pilot) DO UPDATE SET patch=excluded.patch',pilot.id,patch).run()
   }
   return json({ok:true})
  }
  if(method==='POST'&&route==='title'){
   // Cached clients can still read their rank, but cannot upload a device's level.
   await ensureXP(db);
   const row=await q(`SELECT ${accountXP} AS xp FROM pilots s WHERE s.id=?`,pilot.id).first();
   return json({pilotRank:levelFor(row.xp)});
  }
  if(method==='POST'&&route==='training'){
   const {id,stars,name}=body;
   if(name!==pilot.name||typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||!Number.isInteger(stars)||stars<0||stars>3)return fail('Invalid training result.');
   if(!await limit(db,'training:'+pilot.id,40,600000,now))return fail('Try again later.',429);
   await ensureXP(db);
   const gain=20+10*stars;
   const flight='training:'+id;
   await db.batch([
     q(`INSERT INTO flight_details SELECT ?,?,?,?,0,? WHERE NOT EXISTS
       (SELECT 1 FROM flight_xp WHERE pilot=? AND flight=?)`,pilot.id,flight,now,body.custom===true?1:0,
       detail(body,{training:true,stars,xp:gain}),pilot.id,flight),
     q('INSERT INTO flight_xp(pilot,flight,xp) VALUES(?,?,?) ON CONFLICT(pilot,flight) DO NOTHING',pilot.id,flight,gain)
   ]);
   return json({ok:true});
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
   const {goal=6,difficulty='normal',teamSize=5}=body;
   if(!Number.isInteger(teamSize)||teamSize<1||teamSize>5)return fail('Invalid team size.');
   if(![6,12].includes(goal)||!['rookie','normal','ace'].includes(difficulty))return fail('Invalid match settings.');
   const gain=(goal===6?25:40)+points/10+(difficulty==='ace'?15:0)+(body.rescue===true?10:0);
   await ensureXP(db);
   const eligible='id=? AND pilot=? AND finished IS NULL AND started BETWEEN ? AND ?';
   const args=[id,pilot.id,now-10*60000,now-15000];
   // One D1 transaction for both awards. A retry sees a finished match.
   const [,,result]=await db.batch([
    q(`INSERT INTO flight_details SELECT pilot,id,?,?,?,? FROM matches WHERE ${eligible}`,
      now,body.custom===true?1:0,difficulty==='ace'&&outcome===1?1:0,
      detail(body,{training:false,difficulty,goal,teamSize,score:points,result:outcome===1?'W':outcome===0?'D':'L',xp:gain}),...args),
    q(`INSERT INTO flight_xp(pilot,flight,xp) SELECT pilot,id,? FROM matches WHERE ${eligible}`,gain,...args),
    q(`UPDATE matches SET finished=?,kills=?,outcome=?,points=? WHERE ${eligible}`,now,kills,outcome,points,...args)
   ]);
   if(!result.meta.changes)return fail('Match expired, too short, or already recorded.',409);
   return json({ok:true,points,xp:gain,verified:false});
  }
  return fail('Not found.',404);
 }catch{return fail('Account service is temporarily unavailable. Guest play is available.',503)}
}
