// Shared approved-catalog registry. Private review photos never enter these reads.
export const BASE_COUNT=147, MAX_CATALOG=5000, FIRST_NEW=10000;
export const basePin=i=>Number.isInteger(i)&&i>=0&&i<152&&![6,7,8,12,117].includes(i);
export async function initCatalog(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_catalog_designs (id INTEGER PRIMARY KEY, source TEXT NOT NULL UNIQUE, name TEXT NOT NULL, city TEXT NOT NULL, country TEXT NOT NULL, norm TEXT NOT NULL UNIQUE, w INTEGER NOT NULL,h INTEGER NOT NULL, points TEXT NOT NULL, jpeg TEXT NOT NULL, created INTEGER NOT NULL)").run();
}
export async function approvedIds(db){
 await initCatalog(db);
 const {results}=await db.prepare("SELECT id FROM pq_catalog_designs ORDER BY id").all();
 return new Set(results.map(r=>r.id));
}
export async function approvedCatalog(db,compact=false){
 await initCatalog(db);
 const {results}=await db.prepare("SELECT id,name,city,country,w,h,points"+(compact?"":",jpeg")+" FROM pq_catalog_designs ORDER BY id").all();
 return Object.fromEntries(results.map(r=>[r.id,[r.name,r.city,r.country,r.w,r.h,r.points,r.jpeg??null]]));
}
export async function initReviews(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_catalog_reviews (id TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL, photo TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(owner,digest))").run();
 await db.prepare("DELETE FROM pq_catalog_reviews WHERE created<?").bind(Date.now()-30*86400000).run();
}
export const normalized=(name,city,country)=>[name,city,country].map(x=>x.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase()).join("|");

export async function initPinInfo(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_pin_info(pin INTEGER PRIMARY KEY,norm TEXT NOT NULL UNIQUE,info TEXT NOT NULL,revision TEXT NOT NULL)").run();
}
export async function pinInfo(db,baseOnly=false){
 await initPinInfo(db);
 const {results}=await db.prepare("SELECT pin,info,revision FROM pq_pin_info"+(baseOnly?" WHERE pin<10000":"")).all();
 return Object.fromEntries(results.filter(r=>r.pin!==117).map(r=>[r.pin,{...JSON.parse(r.info),revision:r.revision}]));
}

// Independent fixed minute windows. No IP, calendar-day or site-wide quotas.
export async function allowMinute(db,account,action){
 const minute=Math.floor(Date.now()/60000);
 await db.prepare("CREATE TABLE IF NOT EXISTS pq_action_minute(account TEXT,action TEXT,minute INTEGER,hits INTEGER,PRIMARY KEY(account,action))").run();
 return !!await db.prepare(`INSERT INTO pq_action_minute VALUES(?,?,?,1)
 ON CONFLICT(account,action) DO UPDATE SET minute=excluded.minute,
 hits=CASE WHEN minute=excluded.minute THEN hits+1 ELSE 1 END
 WHERE minute<>excluded.minute OR hits<50 RETURNING hits`).bind(account,action,minute).first();
}

// Retain stable design IDs. Reapplying to an already merged album is a no-op.
export function mergeBlues(state){
 let changed=false;
 for(const p of Object.values(state.players||{})){
  if(p.bag && Object.hasOwn(p.bag,117)){
   const total=(p.bag[14]||0)+p.bag[117];
   if(!Number.isSafeInteger(total)||total<0)throw Error("Invalid pin count");
   if(total)p.bag[14]=total;
   delete p.bag[117];
   if(p.lastScan?.pin===14)delete p.lastScan;
   changed=true;
  }
  if(p.lastScan?.pin===117){delete p.lastScan;changed=true}
  if(p.w?.includes(117)){
   p.w=[...new Set(p.w.map(i=>i===117?14:i))];
   changed=true;
  }
  for(const [k,i] of Object.entries(p.interest||{})){
   if(i===117){p.interest[k]=14;changed=true}
  }
  if(p.sharedPhotos?.[117]){
   if(p.bag?.[14])p.sharedPhotos[14]??=p.sharedPhotos[117];
   delete p.sharedPhotos[117];
   changed=true;
  }
 }
 for(const o of state.offers||[]){
  if(!o.items.some(side=>side.includes(117)))continue;
  changed=true;
  o.items=o.items.map((side,j)=>{
   const key=j?"getQty":"giveQty", totals=new Map();
   side.forEach((id,k)=>{
    const pin=id===117?14:id;
    totals.set(pin,(totals.get(pin)||0)+(o[key]?.[k]??1));
   });
   if(o[key]||totals.size!==side.length)o[key]=[...totals.values()];
   return [...totals.keys()];
  });
  if(o.status==="Pending"&&o.items.every(side=>side.includes(14)))o.status="Expired";
 }
 return changed;
}
