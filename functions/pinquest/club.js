import { mergeBlues, MAX_CATALOG, basePin, approvedIds } from "./club/catalog-data.js";
// Private family pilot. One versioned record for atomic inventory and offer updates.
const uid = () => crypto.randomUUID(),
  now = () => Date.now();
const hash = async (key) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
const check = (ok, msg = "This action is unavailable.") => {
  if (!ok) throw new Error(msg);
};
const hiddenPlayer=p=>p?.name?.toLowerCase()==="pinquestqa_47";
function privacyOf(p){
  if(p.privacy==="private")return "private";
  if(p.listed && p.discover)return "public";
  return p.listed || p.discover ? "custom" : "friends";
}
function setVisibility(p,b){
  if(b.privacy===undefined){
    // Preserve choices submitted by older clients.
    p.listed=b.listed===true;
    p.discover=b.discover===true && b.action!=="signup";
    if(p.listed || p.discover || p.privacy!=="private"){
      delete p.privacy;
      p.privacy=privacyOf(p);
    }
    return;
  }
  check(["public","friends","private"].includes(b.privacy),"Choose a privacy setting.");
  p.privacy=b.privacy;
  p.listed=p.discover=b.privacy==="public";
}
function chatText(text){
  check(typeof text==="string","Type a message.");
  const value=text.trim().normalize("NFKC");
  check(value.length>0 && value.length<=240 && !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value),"Use 1–240 characters on one line.");
  check(!/(?:https?:|www\.|@|[\p{L}\d-]+\.[a-z]{2,}\b|(?:\p{Nd}[ .()+-]*){7})/iu.test(value),"Keep links, contact details and phone numbers out of chat.");
  return value;
}
const phrases = [
  "Want to trade?",
  "Yes, please!",
  "No thanks",
  "Can we change the offer?",
  "Ask our parents first",
  "I handed over the pins",
  "Thanks for trading!",
  "Great collection!",
];
const regions = [
  "",
  "Ontario",
  "Quebec",
  "Other Canada",
  "United States",
  "International",
];
const names = ["Fox", "Hawk", "Otter", "Moose", "Wolf", "Bear", "Lynx", "Owl"];
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const cities = ["", "Ottawa", "Gatineau", "Montreal", "Toronto", "Kingston", "Oshawa", "Hamilton", "London", "Vancouver", "Calgary", "Edmonton", "Quebec City", "Winnipeg", "Halifax", "Boston", "Buffalo", "New York", "Detroit"];
const icons = ["🏒","🦊","🐻","🦅","🐺","🦉","🐧","🥅"];
async function credential(proof, salt) {
  check(typeof proof === "string" && /^[a-f0-9]{64}$/.test(proof), "Invalid sign-in.");
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", bytes.encode(proof), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:bytes.encode(salt),iterations:100000,hash:"SHA-256"},
    key, {name:"HMAC",hash:"SHA-256",length:256}, false, ["sign","verify"]);
}
async function setLogin(player,b) {
  const salt = uid(), key = await credential(b.proof,salt);
  const sig = await crypto.subtle.sign("HMAC",key,new TextEncoder().encode("PinQuest v1"));
  player.login = {salt, sig:Array.from(new Uint8Array(sig))};
  player.name = b.username;
}
async function limit(db,request,action) {
  const bucket = Math.floor(Date.now()/600000);
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const k = await hash(bucket + ":" + ip + ":" + action);
  await db.prepare("CREATE TABLE IF NOT EXISTS pq_limits (k TEXT PRIMARY KEY, bucket INTEGER, hits INTEGER)").run();
  await db.prepare("DELETE FROM pq_limits WHERE bucket < ?").bind(bucket-1).run();
  const row = await db.prepare("INSERT INTO pq_limits VALUES(?,?,1) ON CONFLICT(k) DO UPDATE SET hits=hits+1 RETURNING hits").bind(k,bucket).first();
  return row.hits <= (action==="register" ? 8 : action==="qrOpen" ? 180 : 30);
}
async function initialize(db) {
  try {
    if (await db.prepare("SELECT rev FROM pinquest_pilot WHERE id=1").first()) return;
  } catch (error) {
    if (!String(error).includes("no such table")) throw error;
  }
  await db.prepare("CREATE TABLE IF NOT EXISTS pinquest_pilot (id INTEGER PRIMARY KEY, rev INTEGER, data TEXT)").run();
  // Only a database operator can retrieve the single-use first invitation.
  await db.prepare("INSERT OR IGNORE INTO pinquest_pilot VALUES(1,0,json_object('entry',lower(hex(randomblob(16)))))").run();
}
export async function onRequestGet({ env }) {
  const db = env.PINQUEST_DB;
  if (!db) return reply({ready:false});
  try {
    await initialize(db);
    const row = await db.prepare("SELECT rev FROM pinquest_pilot WHERE id=1").first();
    return reply({ready: !!row, cities, icons});
  } catch {
    return reply({ready:false}, 503);
  }
}
export async function onRequestPost({ env, request }) {
  const db = env.PINQUEST_DB;
  if (!db)
    return reply({ error: "Online albums are offline." }, 503);
  if (
    request.headers.get("origin") !== new URL(request.url).origin ||
    !request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length")) > 8192
  )
    return reply({}, 403);
  try {
    const raw = await request.text();
    if (raw.length > 8192) return reply({}, 413);
    const b = JSON.parse(raw),
      auth = await hash(
        request.headers
          .get("cookie")
          ?.match(/(?:^|; *)pq_session=([a-f0-9-]+)/)?.[1] || "",
      );
    if (["qrOpen","register","signin","claim","recover"].includes(b.action) && !await limit(db,request,b.action))
      return reply({error:"Too many attempts. Try again in ten minutes."},429);
    if (["create", "signup","register","signin"].includes(b.action)) await initialize(db);
    const { data, rev } = await db
      .prepare("SELECT data,rev FROM pinquest_pilot WHERE id=1")
      .first();
    const s = JSON.parse(data);
    s.players ??= {};
    s.sessions ??= {};
    s.codes ??= {};
    s.offers ??= [];
    s.practice = (s.practice || []).filter(d=>d.until>Date.now());
    s.reports ??= [];
    s.messages ??= [];
    const merged=mergeBlues(s);
    const photoOwner=s.sessions[auth]?.id;
    const priorPhotos=["correctPin","undoScan","profile","erase"].includes(b.action) ? {...s.players[photoOwner]?.sharedPhotos} : {};
    const photosToCheck = [];
    if (b.action === "confirm") {
      const offer = s.offers.find(o => o.id === b.offer && o.status === "Pending" && o.pair.includes(photoOwner));
      offer?.pair.forEach((owner,j) => {
        for (const pin of offer.items[j]) {
          const token = s.players[owner]?.sharedPhotos?.[pin];
          if (token) photosToCheck.push({owner,pin,token});
        }
      });
    }
    let response;
    const changes = {};
    try {
      response = await act(s, b, auth, env.PINQUEST_PILOT, ["inbox","readChat","readLocker"].includes(b.action) ? new Set() : await approvedIds(db), changes);
    } catch (e) {
      return reply(
        {
          error:
            e instanceof TypeError ? "Check the submitted values." : e.message,
        },
        400,
      );
    }
    if (merged || changes.visit || !["qrMine","qrPreview","view","find","thread","inbox","locker"].includes(b.action)) {
      const next = JSON.stringify(s);
      if (next.length > 800000)
        return reply({ error: "Storage capacity reached. Please contact support." }, 409);
      const r = await db
        .prepare(
          "UPDATE pinquest_pilot SET data=?,rev=rev+1 WHERE id=1 AND rev=?",
        )
        .bind(next, rev)
        .run();
      if (r.meta.changes !== 1)
        return reply(
          { error: "Another change arrived. Refresh before retrying." },
          409,
        );
      if(b.action==="erase"&&photoOwner){try{await db.prepare("DELETE FROM pq_catalog_reviews WHERE owner=?").bind(photoOwner).run()}catch{}}
      // Deleting blobs is best effort; the committed album map is the authoritative access check.
      for(const [pin,token] of Object.entries(priorPhotos)) photosToCheck.push({owner:photoOwner,pin,token});
      for(const {owner,pin,token} of photosToCheck){
        if(s.players[owner]?.sharedPhotos?.[pin]!==token){
          try{await db.prepare("DELETE FROM pq_shared_photos WHERE token=? AND owner=?").bind(token,owner).run()}catch{}
        }
      }
    }
    const token = response.token;
    delete response.token;
    const result = reply(response);
    if (token || ["logout", "erase"].includes(b.action))
      result.headers.set(
        "Set-Cookie",
        "pq_session=" +
          (token || "") +
          "; Path=/pinquest/club; HttpOnly; Secure; SameSite=Strict; Max-Age=" +
          (token ? 7776000 : 0),
      );
    return result;
  } catch {
    return reply({ error: "Connection failed. Refresh your album." }, 500);
  }
}
async function act(s, b, auth, pilot, approved, changes = {}) {
  const valid=i=>basePin(i)||approved.has(i);
  const list=(a,n=MAX_CATALOG)=>Array.isArray(a)&&a.length<=n&&new Set(a).size===a.length&&a.every(valid);
  const a = b.action,
    P = s.players,
    t = now();
  // Apply the directory default on reads too. The next successful write
  // persists it with the same revision guard as other account changes.
  for(const player of Object.values(P)){
    if(player.simple && player.login && !hiddenPlayer(player) &&
       player.joinedAt==null && player.privacy==null){
      setVisibility(player,{privacy:"public"});
    }
  }
  for (const group of [s.codes, s.sessions])
    for (const [k, v] of Object.entries(group))
      if (!(group === s.codes && v.type === "invite" && v.until === null) && v.until <= t) delete group[k];
  const login = async (id, adult) => {
    delete s.sessions[auth];
    const sessions = Object.entries(s.sessions).filter(([,x])=>x.id===id && x.adult===adult);
    if (sessions.length>=8) delete s.sessions[sessions[0][0]];
    const token = uid();
    s.sessions[await hash(token)] = { id, adult, until: t + 90 * 86400000 };
    return { token };
  };
  const qrPlayer=()=>{
    const p=typeof b.qr==="string" && /^[a-f0-9]{32}$/.test(b.qr) &&
      Object.values(P).find(x=>x.qr===b.qr);
    check(p?.simple && p.login && !hiddenPlayer(p),"Invitation unavailable. Ask for a new QR code.");
    return p;
  };
  const card=p=>{
    const shared=privacyOf(p)==="public";
    const pins=shared?Object.keys(p.bag).map(Number).filter(i=>valid(i)&&p.bag[i]>0):[];
    return {name:p.name,shared,pins,stars:shared&&p.qrStars?(p.showcase||[]).filter(i=>pins.includes(i)).slice(0,3):[]};
  };
  function queue(p,from,signup=false){
    check(from.simple && !hiddenPlayer(from) && from!==p && !p.blocked.includes(from.id) && !from.blocked.includes(p.id),"Invitation unavailable.");
    check(!p.friends.includes(from.id)&&!from.requests.includes(p.id)&&!p.requests.includes(from.id),"Already friends or awaiting approval.");
    check((p.cooldowns?.[from.id]||0)<t && p.requests.length<20 && (!from.lastRequest||t-from.lastRequest>3000),"Request unavailable. Try again later.");
    p.requests.push(from.id);
    (p.qrPending??={})[from.id]=true;
    from.lastRequest=t;
    if(signup)p.qrSignups=(p.qrSignups||0)+1;
  }
  if(a==="qrOpen" || a==="qrPreview"){
    const p=qrPlayer(), viewer=P[s.sessions[auth]?.id];
    check(!viewer||(!viewer.blocked.includes(p.id)&&!p.blocked.includes(viewer.id)),"Invitation unavailable.");
    const status=viewer===p?"You":viewer?.friends.includes(p.id)?"Friends":p.requests.includes(viewer?.id)?"Request sent":viewer?.requests.includes(p.id)?"Incoming request":"";
    if(a==="qrOpen" && viewer!==p){
      const field=b.channel==="qr"?"qrScans":"qrLinks";
      p[field]=(p[field]||0)+1;
    }
    return {...card(p),status};
  }
  if (["register","signin","claim"].includes(a)) {
    check(typeof b.username==="string" && /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(b.username), "Use 3–20 letters, digits or underscores. Start with a letter.");
    const found=Object.values(P).find(p=>p.login && p.name.toLowerCase()===b.username.toLowerCase());
    if (a==="signin") {
      const key=await credential(b.proof,found?.login.salt || uid());
      const validLogin=await crypto.subtle.verify("HMAC",key,new Uint8Array(found?.login.sig || 32),new TextEncoder().encode("PinQuest v1"));
      check(found && validLogin,"Check your username and password.");
      return login(found.id,false);
    }
    check(!found,"Username unavailable.");
  }
  if (a === "create" || a === "signup" || a==="register") {
    const simple = a !== "create";
    const key = a==="signup" ? await hash(b.code) : null;
    const invitation = s.codes[key];
    const inviter = invitation?.type === "invite" && !hiddenPlayer(P[invitation.id]) && P[invitation.id];
    const hasPilot = typeof pilot === "string" && pilot.length >= 16;
    const first = a==="signup" && typeof s.entry === "string" && s.entry.length === 32 && b.code === s.entry;
    const allowed = simple
      ? first || (hasPilot && b.code === pilot) || inviter?.simple === true
      : hasPilot && b.pilot === pilot;
    check(
      a==="register" || (allowed && names.includes(b.name)),
      simple ? "Check your invitation." : "Check the family pilot key.",
    );
    if (first) delete s.entry;
    const id = uid();
    P[id] = {
      id,
      name: b.name + " " + id.slice(0, 5),
      simple,
      chat: simple,
      region: "",
      friends: [],
      requests: [],
      blocked: [],
      bag: {},
      w: [],
      seen: [],
      share: false,
    };
    // Older forms promised private enrollment. Only honor submitted choices.
    if (simple) {
      check(cities.includes(b.city ?? ""), "Choose a city from the list.");
      P[id].city = b.city ?? "";
      setVisibility(P[id],b);
      P[id].joinedAt=t;
    }
    if (a==="register") {
      await setLogin(P[id],b);
      if(b.qr)queue(qrPlayer(),P[id],true);
    }
    if (simple && inviter) {
      delete s.codes[key];
      inviter.requests.push(id);
    }
    const recovery = uid();
    P[id].recovery = await hash(recovery);
    return { ...(await login(id, !simple)), recovery, requested: !!inviter || (a==="register" && !!b.qr) };
  }
  if (a === "recover") {
    const secret = await hash(b.code),
      p = Object.values(P).find((p) => p.recovery === secret);
    check(p, "Check your recovery key.");
    for (const [k, c] of Object.entries(s.sessions))
      if (c.id === p.id && (p.simple || c.adult)) delete s.sessions[k];
    return login(p.id, !p.simple);
  }
  if (a === "link") {
    const k = await hash(b.code),
      c = s.codes[k];
    check(c?.type === "device", "Pairing code expired or invalid.");
    delete s.codes[k];
    return login(c.id, false);
  }
  const session = s.sessions[auth];
  check(session, "Sign in again. This device may have been disconnected.");
  const { id, adult } = session,
    u = P[id],
    v = typeof b.peer==="string" && Object.hasOwn(P,b.peer) ? P[b.peer] : undefined,
    isFriend = (p) =>
      p && !hiddenPlayer(p) && !hiddenPlayer(u) &&
      u.friends.includes(p.id) &&
      p.friends.includes(id) &&
      !u.blocked.includes(p.id) &&
      !p.blocked.includes(id);
  const contacts = Object.values(P).filter(isFriend);
  check(!b.account || b.account === id, "Profile changed. Reload the page.");
  const visible = p => u.simple && p?.simple && !hiddenPlayer(p) && !hiddenPlayer(u) && p !== u && !p.blocked.includes(id) && !u.blocked.includes(p.id);
  const recentLocker = e => e.at > t - 7 * 86400000;
  const showcaseOf = p => (p.showcase || []).filter(i=>valid(i) && p.bag[i]>0).slice(0,3);
  if(a==="qrMine" || a==="qrSet"){
    check(u.simple && u.login && !hiddenPlayer(u),"A username and password are required.");
    if(a==="qrSet"){
      check(["enable","rotate","disable","stars"].includes(b.mode));
      if(b.mode==="disable"){delete u.qr;delete u.qrStars}
      else if(b.mode==="stars"){check(u.qr);u.qrStars=b.stars===true}
      else if(!u.qr||b.mode==="rotate")u.qr=uid().replaceAll("-","");
    }
    return {...card(u),qr:u.qr||"",showStars:!!u.qrStars};
  }
  if(a==="qrJoin"){
    queue(qrPlayer(),u);
    return {};
  }
  if (a === "showcase") {
    check(list(b.pins,3) && b.pins.every(i=>Number.isSafeInteger(i) && u.bag[i]>0),
      "Choose up to three different pins you currently own.");
    u.showcase = b.pins;
    return {showcase:showcaseOf(u)};
  }
  if (a === "readLocker") {
    const event = u.lockerEvents?.find(e=>e.from===v?.id && e.at===b.at && e.kind===b.kind);
    check(event && recentLocker(event) && isFriend(v), "This notification is no longer available.");
    event.read = true;
    return {name:v.name, canVisit:v.privacy!=="private"};
  }
  if (["locker","decorate","lockerLike"].includes(a)) {
    const owner = b.peer === undefined || b.peer === id ? u : v;
    check(owner === u || (isFriend(owner) && owner.privacy !== "private"),
      "This locker is private or unavailable.");
    const designs = Object.keys(owner.bag).map(Number).filter(i =>
      valid(i) && Number.isSafeInteger(owner.bag[i]) && owner.bag[i] > 0);
    const n = designs.length;
    if (a === "decorate") {
      check(owner === u);
      const {color, label, number, featured, light} = b;
      check(Number.isInteger(color) && color >= 0 && color < 6);
      check(Number.isInteger(light) && light >= 0 && light < 4 && (!light || n >= 25));
      check(typeof label === "string" && /^[A-Z0-9_ -]{0,12}$/.test(label) &&
        typeof number === "string" && /^\d{0,2}$/.test(number) &&
        (n >= 6 || (!label && !number)), "Check your jersey name and number.");
      check(list(featured, n >= 25 ? 6 : 3) && featured.every(i=>designs.includes(i)),
        "Choose pins from your current collection.");
      // Older clients save the locker without sending jersey settings.
      let jersey = u.locker?.jersey;
      if (b.jersey !== undefined) {
        check(n >= 6, "Collect 6 different pins to unlock Jersey Studio.");
        const {skin, patches, back} = b.jersey || {};
        check(Number.isInteger(skin) && skin >= 0 && skin < 9 && typeof back === "boolean",
          "Choose a jersey style and side.");
        check(Array.isArray(patches) && patches.length === 3 &&
          patches.every(i=>i===null || designs.includes(i)),
          "Choose chest and shoulder pins from your current collection.");
        jersey = {skin, patches, back};
      }
      u.locker = {color, label, number, light, featured, jersey};
    }
    // Keep one recent item per friend and action. Only new visits require a write.
    function recordLocker(kind, active=true) {
      const other = (owner.lockerEvents || []).filter(e=>recentLocker(e) &&
        !(e.from===id && e.kind===kind));
      if (active) other.unshift({from:id,kind,at:t});
      owner.lockerEvents=other.slice(0,24);
    }
    if (a==="locker" && owner!==u && !owner.lockerEvents?.some(e=>
        e.kind==="visit" && e.from===id && e.at>t-30*60000)) {
      recordLocker("visit");
      changes.visit=true;
    }
    if (a === "lockerLike") {
      check(owner !== u && typeof b.like === "boolean");
      const likes = new Set(u.likedLockers);
      if(likes.has(owner.id)!==b.like) recordLocker("like",b.like);
      if(b.like) likes.add(owner.id);
      else likes.delete(owner.id);
      u.likedLockers = [...likes];
    }
    const style = owner.locker || {};
    return {
      id:owner.id, name:owner.name, own:owner===u, private:owner.privacy==="private",
      bag:Object.fromEntries(designs.map(i=>[i,owner.bag[i]])),
      jersey:n>=6 && style.jersey ? {...style.jersey,
        patches:style.jersey.patches.map(i=>designs.includes(i)?i:null)} : null,
      color:style.color || 0, label:n>=6 ? style.label || "" : "",
      number:n>=6 ? style.number || "" : "", light:n>=25 ? style.light || 0 : 0,
      showcase:showcaseOf(owner),
      featured:(style.featured || []).filter(i=>designs.includes(i)).slice(0,n>=25?6:3),
      liked:!!u.likedLockers?.includes(owner.id),
      likes:owner.friends.filter(k=>P[k]?.likedLockers?.includes(owner.id)).length
    };
  }
  if(a==="claim"){
    check(u.simple && !u.login);
    await setLogin(u,b);
    return {};
  }
  if(a==="profile"){
    check(u.simple && cities.includes(b.city) && icons.includes(b.icon));
    u.city=b.city; u.icon=b.icon; setVisibility(u,b);
    if(u.privacy==="private"){
      for(const o of s.offers)
        if(o.status==="Pending" && o.pair.includes(id))o.status="Cancelled";
    }
    if(!u.listed)delete u.sharedPhotos;
    return {};
  }
  if(a==="find"){
    check(u.simple);
    const pinSearch=valid(b.pin);
    const browse=!pinSearch && b.query==="" && b.pin===undefined;
    const offset=b.offset??0;
    check(!browse || (Number.isSafeInteger(offset)&&offset>=0));
    check(browse || pinSearch || (typeof b.query==="string" && /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(b.query)));
    const players=Object.values(P);
    // Older records lack timestamps. Their UUID keys retain insertion order.
    const order=new Map(players.map((p,i)=>[p.id,i]));
    const results = players.filter(p=>visible(p) && (pinSearch
      ? p.listed && p.bag[b.pin] && (!b.city || p.city===b.city) && (!b.spare || p.bag[b.pin]>1)
      : p.discover && (browse ? p.listed && p.login : p.name.toLowerCase()===b.query.toLowerCase())))
      .map(p=>({id:p.id,name:p.name,icon:p.icon||icons[0],city:p.listed?p.city||"":"",friend:isFriend(p),
        pending:p.requests.includes(id),incoming:u.requests.includes(p.id),
        total:!pinSearch&&p.listed ? Object.entries(p.bag).reduce((sum,[i,n])=>valid(Number(i))&&Number.isSafeInteger(n)&&n>0?sum+n:sum,0) : undefined,
        pins:p.listed ? Object.keys(p.bag).filter(i=>p.bag[i]>0).map(Number) : null,
        copies:p.listed ? Object.fromEntries(Object.entries(p.bag).filter(([i,n])=>valid(+i)&&Number.isSafeInteger(n)&&n>1)) : undefined,
        showcase:p.listed && isFriend(p) && p.privacy!=="private" ? showcaseOf(p) : [],
        wishes:p.listed ? p.w : null,
        spares:browse?Object.keys(p.bag).filter(i=>valid(+i)&&p.bag[i]>1).map(Number):undefined,
        extras:pinSearch ? p.bag[b.pin]-1 : undefined,
        photoShared:!!(pinSearch&&p.sharedPhotos?.[b.pin]),
        match:!!(p.listed && p.w.some(i=>u.bag[i]>0) && u.w.some(i=>p.bag[i]>0))}))
      .sort((x,y)=>Number(!!u.city && y.city===u.city)-Number(!!u.city && x.city===u.city) || Number(y.match)-Number(x.match) || (y.extras||0)-(x.extras||0));
    if(browse){
      // Ordering and filters only narrow the shared profiles visible above.
      const groups=b.groups??[];
      check(Array.isArray(groups)&&groups.length<=10&&groups.every(group=>Array.isArray(group)&&group.every(Number.isSafeInteger)));
      const ranks=new Map();
      groups.forEach((group,index)=>group.forEach(pin=>ranks.set(pin,index+1)));
      const rank=p=>p.pins.reduce((best,pin)=>Math.max(best,ranks.get(pin)||0),0);
      const scored=results.map(p=>({p,rank:rank(p)})).filter(({p,rank})=>{
        if(b.mode==="trade")return p.spares.length>0;
        if(b.mode==="match")return p.match;
        return !groups.length || rank>0;
      });
      scored.sort((x,y)=>{
        if(b.mode==="new")return (P[y.p.id].joinedAt||0)-(P[x.p.id].joinedAt||0)||order.get(y.p.id)-order.get(x.p.id);
        if(b.mode==="trade" && x.p.spares.length!==y.p.spares.length)return y.p.spares.length-x.p.spares.length;
        return y.rank-x.rank||y.p.total-x.p.total||x.p.name.localeCompare(y.p.name,"en",{sensitivity:"base"});
      });
      return {results:scored.slice(offset,offset+20).map(x=>x.p),more:offset+20<scored.length};
    }
    return {results};
  }
  if(a==="request"){
    check(visible(v) && !isFriend(v) && (v.discover || (v.listed && valid(b.pin) && v.bag[b.pin])),"Player unavailable.");
    check(!v.requests.includes(id) && !u.requests.includes(v.id),"A request already exists.");
    check(!u.lastRequest || t-u.lastRequest>3000,"Please wait a moment.");
    check((v.cooldowns?.[id]||0)<t && v.requests.length<20,"Request unavailable.");
    if(b.trade) {
      check(valid(b.pin) && v.listed && v.bag[b.pin]>0);
      (v.interest ??= {})[id]=b.pin;
    }
    v.requests.push(id);
    u.lastRequest=t;
    return {};
  }
  const remove = (x, y) => {
    if(x.qrPending)delete x.qrPending[y.id];
    if(x.lockerEvents) x.lockerEvents=x.lockerEvents.filter(e=>e.from!==y.id);
    if(x.likedLockers) x.likedLockers=x.likedLockers.filter(k=>k!==y.id);
    if(x.readChat) delete x.readChat[y.id];
    if(x.interest) delete x.interest[y.id];
    for (const k of ["requests", "friends"])
      x[k] = x[k].filter((i) => i !== y.id);
  };
  const publicInfo = ({ id, name }) => ({ id, name });
  if (a === "readChat") {
    check(isFriend(v) && u.chat && v.chat, "Chat is unavailable.");
    check(s.messages.some(m => m.from === v.id && m.to === id && m.at === b.at &&
      m.at > t - 7 * 86400000), "Refresh this conversation.");
    u.readChat ??= {};
    u.readChat[v.id] = Math.max(u.readChat[v.id] || 0, b.at);
    return {};
  }
  function notifications() {
    const chats = new Map();
    const peers = new Map(contacts.filter(p => p.chat).map(p => [p.id,p]));
    if (u.chat) for (const m of s.messages) {
      if (m.to !== id || !peers.has(m.from) || m.at <= t - 7 * 86400000) continue;
      const row = chats.get(m.from) || {...publicInfo(peers.get(m.from)), unread:0};
      if (m.at > (u.readChat?.[m.from] || 0)) row.unread++;
      row.last = m;
      chats.set(m.from,row);
    }
    const requests = adult || u.simple ? u.requests.filter(k => P[k] && !hiddenPlayer(P[k])).map(k => publicInfo(P[k])) : [];
    const trades = [];
    for (const o of s.offers) {
      if (o.status !== "Pending" || !o.pair.includes(id) || o.yes.includes(id)) continue;
      const peer = P[o.pair.find(k => k !== id)];
      if (isFriend(peer)) trades.push({id:o.id,name:peer.name,at:o.at});
    }
    const locker=(u.lockerEvents||[]).filter(e=>recentLocker(e) && isFriend(P[e.from]))
      .map(e=>({...publicInfo(P[e.from]),at:e.at,kind:e.kind,unread:!e.read}));
    return {locker,chats:[...chats.values()].sort((a,b)=>b.last.at-a.last.at),requests,trades};
  }
  if (a === "inbox") {
    const alerts = notifications();
    return {id, alerts, friends:alerts.chats.map(publicInfo), messages:alerts.chats.map(c=>c.last)};
  }
  if (a === "view") {
    const pool = Object.values(P).filter((p) => p.share && !hiddenPlayer(p));
    const owners = {};
    if (pool.length >= 10)
      for (const i of [...Array.from({length:152},(_,i)=>i).filter(basePin),...approved]) {
        const n = pool.filter((p) => p.bag[i] > 0).length;
        if (n >= 5 && pool.length - n >= 5) owners[i] = n;
      }
    return {
      adult,
      alerts: notifications(),
      showcase:showcaseOf(u),
      shirt:u.locker?.jersey && Object.keys(u.bag).length>=6 ? {
        jersey:{skin:u.locker.jersey.skin,patches:u.locker.jersey.patches.map(i=>u.bag[i]?i:null)},
        number:u.locker.number,label:u.locker.label,
        team:["#087e83","#bf223d","#2257bc","#7743bc","#cb510c","#263240"][u.locker.color]
      }:null,
      simple: !!u.simple,
      hasLogin:!!u.login, city:u.city||"", icon:u.icon||icons[0],
      privacy:privacyOf(u), listed:!!u.listed, discover:!!u.discover, sharedPhotos:Object.keys(u.sharedPhotos||{}).map(Number),
      id,
      name: u.name,
      chat: u.chat,
      region: u.region,
      share: u.share,
      bag: u.bag,
      w: u.w,
      owners,
      sample: pool.length >= 10 ? pool.length : null,
      devices: adult
        ? Object.values(s.sessions).filter((x) => x.id === id && !x.adult)
            .length
        : undefined,
      requests: adult || u.simple ? u.requests.filter(k=>P[k]&&!hiddenPlayer(P[k])).map((k) => ({...publicInfo(P[k]), interest:u.interest?.[k]})) : [],
      friends: contacts.map((p) => ({
        ...publicInfo(p),
        ...(p.privacy==="private" ? {private:true,bag:{},w:[],region:""} :
          {showcase:showcaseOf(p),bag:p.bag,w:p.w,region:p.city || p.region}),
        icon:p.icon||icons[0],
        chat: p.chat && u.chat,
        freeChat:!!(p.chat&&u.chat&&p.simple&&u.simple&&p.login&&u.login),
      })),
      reports: adult
        ? s.reports.filter((r) => r.by === id || r.peer === id)
        : [],
      practice: s.practice.filter(d=>d.pair.includes(id) && d.pair.every(k=>k===id || isFriend(P[k])))
        .map(d=>({...d.offers[0],inventory:d.players[id].bag})),
      offers: s.offers.filter(
        (o) =>
          o.pair.includes(id) &&
          (o.status !== "Pending" ||
            o.pair.every((k) => k === id || isFriend(P[k]))),
      ),
      messages: s.messages.filter(
        (m) =>
          m.at > t - 7 * 86400000 &&
          u.chat &&
          [m.from, m.to].includes(id) &&
          isFriend(P[m.from === id ? m.to : m.from]) &&
          P[m.from].chat &&
          P[m.to].chat,
      ),
    };
  }
  if (a === "logout") {
    delete s.sessions[auth];
    return {};
  }
  if (a === "quantity" || a === "correctPin") {
    check(valid(b.pin) && u.bag[b.pin]>0 && b.previous===u.bag[b.pin],"Collection changed. Refresh and try again.");
    if(a==="correctPin"){
      if(u.sharedPhotos)delete u.sharedPhotos[b.pin];
      if(b.to!==null){
        check(valid(b.to)&&b.to!==b.pin);
        u.bag[b.to]=(u.bag[b.to]||0)+1;
        if(u.lastScan?.pin===b.to) delete u.lastScan;
      }
      b.total=b.to===null?0:b.previous-1;
    }else check(Number.isSafeInteger(b.total) && b.total>=1 && b.total<=b.previous+1500,"Invalid quantity.");
    if(b.total) u.bag[b.pin]=b.total; else delete u.bag[b.pin];
    if(u.lastScan?.pin===b.pin) delete u.lastScan;
    for(const offer of s.offers)
      if(offer.status==="Pending" && offer.pair.includes(id) && !hasTradeStock(offer,offer.pair.indexOf(id),u))
        offer.status="Expired";
    return {};
  }
  if (a === "scan") {
    check(
      valid(b.pin) && typeof b.file === "string" && /^\d+-\d+$/.test(b.file),
    );
    check(
      !u.seen.includes(b.file),
      "Already scanned. Refresh your online album.",
    );
    {
      check(!b.automatic || !u.bag[b.pin], "Already collected. Confirm extra copies manually.");
      check(u.seen.length < MAX_CATALOG * 2, "Album full.");
      const before=u.bag[b.pin] || 0;
      const total=b.total===undefined ? before+1 : b.total;
      check(b.total===undefined || b.previous===before,"Collection changed. Refresh and try again.");
      check(Number.isSafeInteger(total) && total>before && total-before<=1500 && (!b.automatic || total===1),"Invalid quantity.");
      u.lastScan = { total, file:b.file, pin:b.pin, until:t+30000, count:u.bag[b.pin] || 0 };
      u.seen.push(b.file);
      u.bag[b.pin] = total;
    }
    return {};
  }
  if (a === "undoScan") {
    const last = u.lastScan;
    check(last && last.file === b.file && last.until > t &&
      u.bag[last.pin] === (last.total ?? last.count + 1), "Scan changed or undo expired.");
    if (last.count) u.bag[last.pin] = last.count;
    else {delete u.bag[last.pin];if(u.sharedPhotos)delete u.sharedPhotos[last.pin]}
    u.seen = u.seen.filter(x => x !== last.file);
    delete u.lastScan;
    for (const offer of s.offers)
      if (offer.status === "Pending" && offer.pair.includes(id) &&
          !hasTradeStock(offer,offer.pair.indexOf(id),u))
        offer.status = "Expired";
    return {};
  }
  if (a === "wish") {
    check(list(b.w));
    u.w = b.w;
    return {};
  }
  if (a === "initial") {
    check(
      (adult || u.simple) &&
        !u.initial &&
        !Object.keys(u.bag).length &&
        list(b.w) &&
        Object.entries(b.bag).every(
          ([k, n]) =>
            String(+k) === k &&
            valid(+k) &&
            Number.isInteger(n) &&
            n > 0 &&
            n <= 999,
        ),
    );
    check(
      Array.isArray(b.files) &&
        b.files.length <= MAX_CATALOG &&
        b.files.every((x) => typeof x === "string" && /^\d+-\d+$/.test(x)),
    );
    u.bag = b.bag;
    u.w = b.w;
    u.seen = b.files;
    u.initial = true;
    return {};
  }
  if (
    [
      "device",
      "invite",
      "join",
      "approve",
      "decline",
      "settings",
      "revoke",
      "erase",
    ].includes(a)
  )
    check(adult || (u.simple && ["invite", "join", "approve", "decline", "erase"].includes(a)), "Parent access required.");
  if (a === "device" || a === "invite") {
    for (const [k, c] of Object.entries(s.codes))
      if (c.id === id && c.type === a) delete s.codes[k];
    const code = uid().replaceAll("-", "").slice(0, 16);
    s.codes[await hash(code)] = { id, type: a, until: a === "invite" ? null : t + 600000 };
    return { code };
  }
  if (a === "join") {
    const k = await hash(b.code),
      c = s.codes[k],
      p = P[c?.id];
    check(
      c?.type === "invite" &&
        p &&
        !hiddenPlayer(p) && !hiddenPlayer(u) && p !== u &&
        !!p.simple === !!u.simple &&
        !isFriend(p) &&
        !p.blocked.includes(id) &&
        !u.blocked.includes(p.id),
      "Invitation unavailable.",
    );
    delete s.codes[k];
    if (!p.requests.includes(id)) p.requests.push(id);
    return {};
  }
  if (a === "approve" || a === "decline") {
    check(v && u.requests.includes(v.id));
    if(a==="approve" && u.qrPending?.[v.id])u.qrConnections=(u.qrConnections||0)+1;
    if(a==="decline") (u.cooldowns ??= {})[v.id]=t+86400000;
    remove(u, v);
    remove(v, u);
    if (a === "approve") {
      check(!hiddenPlayer(v)&&!hiddenPlayer(u)&&!v.blocked.includes(id) && !u.blocked.includes(v.id));
      u.friends.push(v.id);
      v.friends.push(id);
    }
    return {};
  }
  if (a === "statistics") {
    check(u.simple && typeof b.share === "boolean");
    u.share = b.share;
    return {};
  }
  if (a === "settings") {
    check(regions.includes(b.region));
    u.region = b.region;
    u.chat = b.chat === true;
    u.share = b.share === true;
    return {};
  }
  if (a === "revoke" || a === "erase") {
    for (const [k, c] of Object.entries(s.sessions))
      if (c.id === id && (a === "erase" || !c.adult)) delete s.sessions[k];
    for (const [k, c] of Object.entries(s.codes))
      if (c.id === id) delete s.codes[k];
    if (a === "erase") {
      for (const p of Object.values(P)) {
        remove(p, u);
        if(p.cooldowns) delete p.cooldowns[id];
        p.blocked = p.blocked.filter((x) => x !== id);
      }
      s.practice=s.practice.filter(d=>!d.pair.includes(id));
      delete P[id];
      s.offers = s.offers.filter((o) => !o.pair.includes(id));
      s.messages = s.messages.filter((m) => ![m.from, m.to].includes(id));
      s.reports = s.reports.filter((r) => ![r.by, r.peer].includes(id));
    }
    return {};
  }
  if (a === "block" || a === "report" || a === "remove") {
    check(isFriend(v) || (a!=="remove" && visible(v) && (u.requests.includes(v.id) || v.listed || v.discover)));
    if (a === "report")
      s.reports.unshift({
        by: id,
        peer: v.id,
        names: [u.name, v.name],
        at: t,
        last: s.messages
          .filter((m) => m.from === v.id && m.to === id)
          .slice(-5)
          .map((m) => typeof m.text==="string"?m.text:phrases[m.text]),
      });
    remove(u, v);
    remove(v, u);
    s.practice=s.practice.filter(d=>!d.pair.includes(id)||!d.pair.includes(v.id));
    if (a !== "remove") u.blocked.push(v.id);
    for (const o of s.offers)
      if (
        o.pair.includes(id) &&
        o.pair.includes(v.id) &&
        o.status === "Pending"
      )
        o.status = "Cancelled";
    return {};
  }
  if (a === "message" || a === "thread") {
    check(isFriend(v)&&u.chat&&v.chat,"Chat is unavailable.");
    const thread=()=>s.messages.filter(m=>m.at>t-7*86400000 &&
      ((m.from===id&&m.to===v.id)||(m.from===v.id&&m.to===id))).slice(-60);
    if(a==="thread")return {messages:thread()};
    const preset=Number.isInteger(b.text)&&!!phrases[b.text];
    check(preset||(u.simple&&v.simple&&u.login&&v.login),"Use a quick reply.");
    const text=preset?b.text:chatText(b.text);
    check(
      !s.messages.some((m) => m.from === id && m.at > t - 2500),
      "Wait a moment before sending again.",
    );
    s.messages = s.messages.filter((m) => m.at > t - 7 * 86400000).slice(-499);
    s.messages.push({ from: id, to: v.id, text, at: t });
    return {messages:thread()};
  }
  if (a==="practice") {
    check(isFriend(v) && u.simple && v.simple);
    let d=s.practice.find(x=>x.pair.includes(id) && x.pair.includes(v.id));
    if(b.step==="offer"){
      check(!d || d.offers[0].status!=="Pending","Finish your current practice swap first.");
      if(d) s.practice.splice(s.practice.indexOf(d),1);
      d={pair:[id,v.id],until:t+3600000,offers:[],players:{
        [id]:{id,name:u.name,bag:{31:2,0:2}},
        [v.id]:{id:v.id,name:v.name,bag:{15:2,1:2}}
      }};
      s.practice.push(d);
    } else {
      check(d && ["counter","confirm","cancel"].includes(b.step) && d.offers[0].id===b.offer,
        "Practice changed. Refresh first.");
    }
    const result=trade(d,b,id,d.players,p=>p && isFriend(P[p.id]),t,b.step,list);
    d.offers=d.offers.slice(0,1);
    return result;
  }
  if(a==="offer" || a==="counter")
    check(u.privacy!=="private" && v?.privacy!=="private","Both collections must be visible to friends to trade.");
  return trade(s,b,id,P,isFriend,t,a,list);
}
// Each quantity array follows its own item list. Missing quantities mean one copy.
function tradeQuantity(offer, side, index) {
  return (side === 0 ? offer.giveQty : offer.getQty)?.[index] ?? 1;
}
function hasTradeStock(offer, side, player) {
  return offer.items[side].every((pin,i)=>player?.bag[pin] >= tradeQuantity(offer,side,i));
}
function trade(s,b,id,P,isFriend,t,a,list){
  const u=P[id], v=Object.hasOwn(P,b.peer)?P[b.peer]:undefined;
  const o = s.offers.find((x) => x.id === b.offer);
  if (a !== "offer")
    check(
      o?.pair.includes(id) &&
        o.status === "Pending" &&
        o.pair.every((k) => k === id || isFriend(P[k])),
      "This trade has changed.",
    );
  if (a === "offer" || a === "counter") {
    check(
      isFriend(v) &&
        list(b.give, 6) &&
        list(b.get, 6) &&
        b.give.length &&
        b.get.length &&
        !b.give.some(pin => b.get.includes(pin)),
      "Select 1–6 different pins per side. A pin cannot appear on both sides.",
    );
    const quantities = {};
    for (const [side, owner] of [["give", u], ["get", v]]) {
      const pins = b[side], key = side + "Qty";
      const amounts = b[key] === undefined ? pins.map(()=>1) : b[key];
      check(Array.isArray(amounts) && amounts.length === pins.length &&
        amounts.every((q,i)=>Number.isSafeInteger(q) && q>=1 && q<=owner.bag[pins[i]]),
        "Check the quantities in both collections.");
      if (b.action === "practice") check(pins.length === 1 && amounts[0] === 1);
      if (amounts.some(q=>q>1)) quantities[key] = amounts;
    }
    // Older clients promise a second confirmation, so require the new UI for real offers.
    if (b.action !== "practice") check(b.acceptOnSend === true, "Reload PinQuest to use the new trading rules.");
    if (a === "counter") {
      check(o.pair.includes(v.id));
      o.status = "Replaced";
    }
    check(
      s.offers.filter((x) => x.status === "Pending" && x.pair.includes(id))
        .length < 12,
      "Close a pending trade first.",
    );
    s.offers.unshift({
      id: uid(),
      pair: [id, v.id],
      names: [u.name, v.name],
      items: [b.give, b.get],
      ...quantities,
      yes: [id],
      acceptOnSend: true,
      status: "Pending",
      at: t,
    });
    return {};
  }
  if (a === "cancel") {
    o.status = "Cancelled";
    return {};
  }
  check(a === "confirm" && !o.yes.includes(id), "Already confirmed.");
  // A stale client may have displayed just one copy. Require the exact counts it showed.
  for (const key of ["giveQty","getQty"]) {
    if (o[key]) check(Array.isArray(b[key]) && b[key].length===o[key].length &&
      o[key].every((q,i)=>q===b[key][i]), "Refresh to review both trade quantities.");
  }
  if (!o.pair.every((k, j) => hasTradeStock(o,j,P[k]))) {
    o.status = "Expired";
    return {};
  }
  o.yes.push(id);
  if (o.yes.length === 2) {
    o.pair.forEach((k, j) => {
      delete P[k].lastScan;
      for (const [index,i] of o.items[j].entries()) {
        const amount = tradeQuantity(o,j,index);
        P[k].bag[i] -= amount;
        if (P[k].bag[i] === 0) {
          delete P[k].bag[i];
          if (P[k].sharedPhotos) delete P[k].sharedPhotos[i];
        }
        const recipient = P[o.pair[1 - j]];
        recipient.bag[i] = (recipient.bag[i] || 0) + amount;
      }
    });
    o.status = "Completed";
    for (const x of s.offers)
      if (
        x.status === "Pending" &&
        !x.pair.every((k, j) => hasTradeStock(x,j,P[k]))
      )
        x.status = "Expired";
  }
  return {};
}

