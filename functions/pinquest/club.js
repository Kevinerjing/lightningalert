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
const valid = (i) =>
  Number.isInteger(i) && i >= 0 && i < 48 && ![6, 7, 8, 12].includes(i);
const list = (a, n = 44) =>
  Array.isArray(a) &&
  a.length <= n &&
  new Set(a).size === a.length &&
  a.every(valid);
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
    return reply({ready: !!row});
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
    if (["create", "signup"].includes(b.action)) await initialize(db);
    const { data, rev } = await db
      .prepare("SELECT data,rev FROM pinquest_pilot WHERE id=1")
      .first();
    const s = JSON.parse(data);
    s.players ??= {};
    s.sessions ??= {};
    s.codes ??= {};
    s.offers ??= [];
    s.reports ??= [];
    s.messages ??= [];
    let response;
    try {
      response = await act(s, b, auth, env.PINQUEST_PILOT);
    } catch (e) {
      return reply(
        {
          error:
            e instanceof TypeError ? "Check the submitted values." : e.message,
        },
        400,
      );
    }
    if (b.action !== "view") {
      const next = JSON.stringify(s);
      if (next.length > 800000)
        return reply({ error: "Pilot full. Ask the organizer for help." }, 409);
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
async function act(s, b, auth, pilot) {
  const a = b.action,
    P = s.players,
    t = now();
  for (const group of [s.codes, s.sessions])
    for (const [k, v] of Object.entries(group))
      if (v.until <= t) delete group[k];
  const login = async (id, adult) => {
    const token = uid();
    s.sessions[await hash(token)] = { id, adult, until: t + 90 * 86400000 };
    return { token };
  };
  if (a === "create" || a === "signup") {
    const simple = a === "signup";
    const key = simple ? await hash(b.code) : null;
    const invitation = s.codes[key];
    const inviter = invitation?.type === "invite" && P[invitation.id];
    const hasPilot = typeof pilot === "string" && pilot.length >= 16;
    const first = simple && typeof s.entry === "string" && s.entry.length === 32 && b.code === s.entry;
    const allowed = simple
      ? first || (hasPilot && b.code === pilot) || inviter?.simple === true
      : hasPilot && b.pilot === pilot;
    check(
      allowed && Object.keys(P).length < 50 && names.includes(b.name),
      simple ? "Check your invitation or group capacity." : "Check the family pilot key or capacity.",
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
    if (simple && inviter) {
      delete s.codes[key];
      inviter.requests.push(id);
    }
    const recovery = uid();
    P[id].recovery = await hash(recovery);
    return { ...(await login(id, !simple)), recovery, requested: !!inviter };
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
    v = P[b.peer],
    isFriend = (p) =>
      p &&
      u.friends.includes(p.id) &&
      p.friends.includes(id) &&
      !u.blocked.includes(p.id) &&
      !p.blocked.includes(id);
  const contacts = Object.values(P).filter(isFriend);
  check(!b.account || b.account === id, "Profile changed. Reload the page.");
  const remove = (x, y) => {
    for (const k of ["requests", "friends"])
      x[k] = x[k].filter((i) => i !== y.id);
  };
  const publicInfo = ({ id, name }) => ({ id, name });
  if (a === "view") {
    const pool = Object.values(P).filter((p) => p.share);
    const owners = {};
    if (pool.length >= 10)
      for (let i = 0; i < 48; i++) {
        const n = pool.filter((p) => p.bag[i] > 0).length;
        if (n >= 5 && pool.length - n >= 5) owners[i] = n;
      }
    return {
      adult,
      simple: !!u.simple,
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
      requests: adult || u.simple ? u.requests.map((k) => publicInfo(P[k])) : [],
      friends: contacts.map((p) => ({
        ...publicInfo(p),
        bag: p.bag,
        w: p.w,
        region: p.region,
        chat: p.chat && u.chat,
      })),
      reports: adult
        ? s.reports.filter((r) => r.by === id || r.peer === id)
        : [],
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
  if (a === "scan") {
    check(
      valid(b.pin) && typeof b.file === "string" && /^\d+-\d+$/.test(b.file),
    );
    check(
      !u.seen.includes(b.file),
      "Already scanned. Refresh your online album.",
    );
    {
      check(u.seen.length < 1500, "Album full.");
      u.lastScan = { file:b.file, pin:b.pin, until:t+30000, count:u.bag[b.pin] || 0 };
      u.seen.push(b.file);
      u.bag[b.pin] = (u.bag[b.pin] || 0) + 1;
    }
    return {};
  }
  if (a === "undoScan") {
    const last = u.lastScan;
    check(last && last.file === b.file && last.until > t &&
      u.bag[last.pin] === last.count + 1, "Scan changed or undo expired.");
    if (last.count) u.bag[last.pin] = last.count;
    else delete u.bag[last.pin];
    u.seen = u.seen.filter(x => x !== last.file);
    delete u.lastScan;
    for (const offer of s.offers)
      if (offer.status === "Pending" && offer.pair.includes(id) &&
          offer.items[offer.pair.indexOf(id)].includes(last.pin) && last.count < 2)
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
        b.files.length <= 300 &&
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
    s.codes[await hash(code)] = { id, type: a, until: t + 600000 };
    return { code };
  }
  if (a === "join") {
    const k = await hash(b.code),
      c = s.codes[k],
      p = P[c?.id];
    check(
      c?.type === "invite" &&
        p &&
        p !== u &&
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
    remove(u, v);
    remove(v, u);
    if (a === "approve") {
      check(!v.blocked.includes(id) && !u.blocked.includes(v.id));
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
        p.blocked = p.blocked.filter((x) => x !== id);
      }
      delete P[id];
      s.offers = s.offers.filter((o) => !o.pair.includes(id));
      s.messages = s.messages.filter((m) => ![m.from, m.to].includes(id));
      s.reports = s.reports.filter((r) => ![r.by, r.peer].includes(id));
    }
    return {};
  }
  if (a === "block" || a === "report" || a === "remove") {
    check(isFriend(v));
    if (a === "report")
      s.reports.unshift({
        by: id,
        peer: v.id,
        names: [u.name, v.name],
        at: t,
        last: s.messages
          .filter((m) => m.from === v.id && m.to === id)
          .slice(-5)
          .map((m) => phrases[m.text]),
      });
    remove(u, v);
    remove(v, u);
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
  if (a === "message") {
    check(
      isFriend(v) &&
        u.chat &&
        v.chat &&
        Number.isInteger(b.text) &&
        phrases[b.text],
    );
    check(
      !s.messages.some((m) => m.from === id && m.at > t - 2500),
      "Wait a moment before sending again.",
    );
    s.messages = s.messages.filter((m) => m.at > t - 7 * 86400000).slice(-499);
    s.messages.push({ from: id, to: v.id, text: b.text, at: t });
    return {};
  }
  const o = s.offers.find((x) => x.id === b.offer);
  if (a !== "offer")
    check(
      o?.pair.includes(id) &&
        o.status === "Pending" &&
        o.pair.every((k) => k === id || isFriend(P[k])),
      "This trade has changed.",
    );
  const stocked = (p, items) => items.every((i) => p.bag[i] >= 2);
  if (a === "offer" || a === "counter") {
    check(
      isFriend(v) &&
        list(b.give, 6) &&
        list(b.get, 6) &&
        b.give.length &&
        b.get.length &&
        !b.give.some((x) => b.get.includes(x)) &&
        stocked(u, b.give) &&
        stocked(v, b.get),
      "Choose available extras on both sides.",
    );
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
      yes: [],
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
  if (!o.pair.every((k, j) => stocked(P[k], o.items[j]))) {
    o.status = "Expired";
    return {};
  }
  o.yes.push(id);
  if (o.yes.length === 2) {
    o.pair.forEach((k, j) => {
      delete P[k].lastScan;
      for (const i of o.items[j]) {
        P[k].bag[i]--;
        const recipient = P[o.pair[1 - j]];
        recipient.bag[i] = (recipient.bag[i] || 0) + 1;
      }
    });
    o.status = "Completed";
    for (const x of s.offers)
      if (
        x.status === "Pending" &&
        !x.pair.every((k, j) => stocked(P[k], x.items[j]))
      )
        x.status = "Expired";
  }
  return {};
}
