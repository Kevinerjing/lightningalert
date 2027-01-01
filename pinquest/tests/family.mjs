// Run from the repository root with Node 24. No live services or real accounts.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestPost, onRequestGet } from "../../functions/pinquest/club.js";
const db = new DatabaseSync(":memory:");
const env = {
  PINQUEST_DB: {
    prepare(sql) {
      const st = db.prepare(sql);
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        run() {
          return { meta: st.run(...args) };
        },
        first() {
          return st.get();
        },
      };
    },
  },
  PINQUEST_PILOT: crypto.randomUUID(),
};
assert.deepEqual(await onRequestGet({ env: {} }).json(), { ready: false });
const origin = "https://example.invalid";
function device() {
  let cookie = "";
  return async (action, body = {}, status = 200) => {
    const request = new Request(origin + "/pinquest/club", {
      method: "POST",
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify({ action, ...body }),
    });
    const r = await onRequestPost({ request, env });
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const data = await r.json();
    assert.equal(r.status, status, action + " " + (data.error || ""));
    return data;
  };
}
const a = device(),
  b = device(),
  c = device();
await a("create", { name: "Fox", pilot: "wrong" }, 400);
const { recovery } = await a("create", {
  name: "Fox",
  pilot: env.PINQUEST_PILOT,
});
await b("create", { name: "Hawk", pilot: env.PINQUEST_PILOT });
await a("initial", { bag: { 0: 2, 1: 2 }, w: [3], files: [] });
await b("initial", { bag: { 3: 2, 4: 2 }, w: [0], files: [] });
const pair = await a("device");
await c("link", pair);
await b("link", pair, 400);
await c("invite", {}, 400);
await b("join", await a("invite"));
assert.equal((await b("view")).friends.length, 0);
const x = (await a("view")).id,
  y = (await b("view")).id;
await a("approve", { peer: y });
await c("message", { peer: y, text: 0 }, 400);
for (const d of [a, b])
  await d("settings", { region: "", chat: true, share: true });
await c("message", { peer: y, text: 0 });
assert.equal((await b("view")).messages.length, 1);
assert.deepEqual((await b("view")).owners, {});
await c("offer", { peer: y, give: [0, 1], get: [3, 4] });
const first = (await b("view")).offers[0].id;
await c("confirm", { offer: first });
await b("counter", { offer: first, peer: x, give: [3, 4], get: [0, 1] });
await a("confirm", { offer: first }, 400);
const offer = (await c("view")).offers[0].id;
await a("confirm", { offer });
await c("confirm", { offer }, 400);
assert.equal((await a("view")).bag[0], 2);
await b("confirm", { offer });
await b("confirm", { offer }, 400);
for (const d of [a, b, c])
  assert.deepEqual((await d("view")).bag, { 0: 1, 1: 1, 3: 1, 4: 1 });
await c("scan", { pin: 1, file: "101-123" });
await c("scan", { pin: 1, file: "101-123" }, 400);
await b("report", { peer: x });
assert.equal((await a("view")).reports.length, 1);
await c("message", { peer: y, text: 0 }, 400);
await a("revoke");
await c("view", {}, 400);
await c("recover", { code: recovery });
await a("view", {}, 400);
await c("erase");
await c("view", {}, 400);
console.log("Family pilot tests passed");
