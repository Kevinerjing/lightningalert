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
          return st.get(...args);
        },
        all(){return {results:st.all(...args)}},
      };
    },
  },
  PINQUEST_PILOT: crypto.randomUUID(),
};
assert.deepEqual(await (await onRequestGet({ env: {} })).json(), { ready: false });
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

const host = device(), guest = device(), stranger = device();
await host("signup", { name: "Fox", code: env.PINQUEST_PILOT });
await host("initial", { bag: {0:2}, w:[1], files:[] });
await host("device", {}, 400);
await host("settings", {chat:true, region:""}, 400);
await guest("signup", { name:"Wolf", code:"invalid" }, 400);
const invite = await host("invite");
const saved = await guest("signup", { name:"Wolf", ...invite });
await stranger("signup", { name:"Hawk", ...invite }, 400);
await guest("initial", { bag:{1:2}, w:[], files:[] });
const h = (await host("view")).id, g = (await guest("view")).id;
assert.equal((await host("view")).requests[0].id, g);
assert.equal((await guest("view")).friends.length, 0);
await guest("message", {peer:h,text:0}, 400);
await host("approve", {peer:g});
await guest("message", {peer:h,text:"free text"}, 400);
await guest("message", {peer:h,text:0});
assert.equal((await host("view")).messages.length, 1);
await host("offer", {peer:g,give:[0],get:[1]});
await guest("remove", {peer:h});
assert.equal((await host("view")).offers[0].status, "Cancelled");
await guest("join", await host("invite"));
await host("approve", {peer:g});
await host("block", {peer:g});
await guest("join", await host("invite"), 400);
await stranger("recover", {code:saved.recovery});
await guest("view", {}, 400);
assert.equal((await stranger("view")).adult, false);
await stranger("erase");
console.log("Friends tests passed");

delete env.PINQUEST_PILOT;
assert.equal((await (await onRequestGet({env})).json()).ready,true);
const entry = db.prepare("SELECT json_extract(data,'$.entry') AS code FROM pinquest_pilot").get().code;
const firstAlbum=device(), nextAlbum=device();
await firstAlbum("create",{name:"Fox"},400);
await firstAlbum("signup",{name:"Fox"},400);
await firstAlbum("signup",{name:"Fox",code:entry});
await nextAlbum("signup",{name:"Fox",code:entry},400);
await nextAlbum("signup",{name:"Hawk",...await firstAlbum("invite")});
const peer=(await nextAlbum("view")).id;
await firstAlbum("approve",{peer});
await firstAlbum("statistics",{share:true});
assert.equal((await firstAlbum("view")).share,true);
await firstAlbum("scan",{pin:1,file:"1-1"});
await firstAlbum("scan",{pin:1,file:"1-2"});
await nextAlbum("initial",{bag:{2:2},w:[],files:[]});
await firstAlbum("offer",{peer,give:[1],get:[2]});
await firstAlbum("undoScan",{file:"1-1"},400);
await firstAlbum("undoScan",{file:"1-2"});
assert.equal((await nextAlbum("view")).offers[0].status,"Expired");
await firstAlbum("undoScan",{file:"1-2"},400);
await firstAlbum("scan",{pin:1,file:"1-2"});
await firstAlbum("offer",{peer,give:[1],get:[2]});
const swap=(await firstAlbum("view")).offers[0].id;
await firstAlbum("confirm",{offer:swap});
await nextAlbum("confirm",{offer:swap});
await firstAlbum("undoScan",{file:"1-2"},400);
assert.deepEqual((await firstAlbum("view")).bag,{1:1,2:1});
console.log("D1 bootstrap, opt-in stats, scan undo and mutual swap passed");

const pat=device(), sam=device(), other=device(), proof="a".repeat(64);
await pat("register",{username:"Puck21",proof});
await sam("register",{username:"puck21",proof},400);
await sam("register",{username:"Hawk42",proof});
await other("signin",{username:"Puck21",proof:"b".repeat(64)},400);
await other("signin",{username:"puck21",proof});
const who=(await sam("view")).id, mine=(await pat("view")).id;
assert.equal((await other("view")).id,mine);
await sam("initial",{bag:{1:2},w:[0],files:[]});
assert.deepEqual((await pat("find",{pin:1})).results,[]);
await pat("request",{peer:who},400);
await sam("profile",{city:"Ottawa",icon:"🏒",listed:true,discover:false});
assert.deepEqual((await pat("find",{query:"Hawk42"})).results,[]);
assert.equal((await pat("find",{pin:1,city:"Ottawa",spare:true})).results[0].extras,1);
await sam("profile",{city:"",icon:"🏒",listed:false,discover:true});
assert.equal((await pat("find",{query:"hawk42"})).results[0].pins,null);
await sam("profile",{city:"Toronto",icon:"🏒",listed:true,discover:true});
await pat("request",{peer:who,pin:1,trade:true});
assert.equal((await sam("view")).requests[0].interest,1);
await pat("message",{peer:who,text:0},400);
await sam("approve",{peer:mine});
await pat("message",{peer:who,text:0});
await sam("block",{peer:mine});
assert.deepEqual((await pat("find",{pin:1})).results,[]);
await pat("request",{peer:who,pin:1},400);
await firstAlbum("claim",{username:"OldAlbum",proof});
await other("signin",{username:"OldAlbum",proof});
assert.equal((await other("view")).id,(await firstAlbum("view")).id);
console.log("Accounts, privacy, city, trade interest, block, migration passed");

const shared=device(), hidden=device();
await shared("register",{username:"CityPuck",proof,city:"Ottawa",listed:true,discover:true});
await shared("initial",{bag:{3:2},w:[1],files:[]});
assert.equal((await pat("find",{pin:3,city:"Ottawa"})).results[0].name,"CityPuck");
assert.equal((await pat("find",{query:"CityPuck"})).results[0].city,"Ottawa");
await hidden("register",{username:"QuietFox",proof,city:"",listed:false,discover:false});
assert.deepEqual((await pat("find",{query:"QuietFox"})).results,[]);
await shared("profile",{city:"",icon:"🏒",listed:false,discover:false});
assert.deepEqual((await pat("find",{pin:3})).results,[]);
assert.equal((await pat("view")).listed,false);
console.log("Enrollment sharing and privacy overrides passed");

// Start at 50 existing profiles so this test does not trip the per-IP throttle.
const prior=JSON.parse(db.prepare("SELECT data FROM pinquest_pilot WHERE id=1").get().data);
while(Object.keys(prior.players).length<50){
  const id=crypto.randomUUID();
  prior.players[id]={id,name:"Fixture",blocked:[],friends:[],requests:[],bag:{},w:[],share:false};
}
db.prepare("UPDATE pinquest_pilot SET data=? WHERE id=1").run(JSON.stringify(prior));
const newcomer=device();
await newcomer("register",{username:"Puck51",proof});
const clean=await newcomer("view");
assert.deepEqual(clean.bag,{});
assert.deepEqual(clean.w,[]);
assert.equal(db.prepare("SELECT count(*) AS n FROM pinquest_pilot,json_each(data,'$.players')").get().n,51);
console.log("Account 51 registered with empty collection and wishlist");

const player1=(await shared("view")).id, player2=(await newcomer("view")).id;
await newcomer("join",await shared("invite"));
await shared("approve",{peer:player2});
const drill=(step,offer,peer,give=[31],get=[15])=>({step,offer,peer,give,get});
await shared("practice",drill("offer",null,player2));
let firstTest=(await newcomer("view")).practice[0];
assert.deepEqual(firstTest.items,[[31],[15]]);
await newcomer("confirm",{offer:firstTest.id},400);
await newcomer("practice",drill("counter",firstTest.id,player1,[15],[0]));
await shared("practice",drill("confirm",firstTest.id,player2),400);
const newTest=(await shared("view")).practice[0].id;
await shared("practice",drill("confirm",newTest,player2));
await newcomer("practice",drill("confirm",newTest,player1));
const end=await shared("view");
assert.deepEqual(end.bag,{3:2});
assert.equal(end.practice[0].inventory[15],1);
assert.equal(end.practice[0].status,"Completed");
assert.deepEqual((await newcomer("view")).bag,{});
console.log("Practice counteroffer, confirmation and real inventory isolation passed");

await newcomer("scan",{pin:31,file:"200-1",automatic:true});
await newcomer("scan",{pin:31,file:"200-2",automatic:true},400);
assert.equal((await newcomer("view")).bag[31],1);
await newcomer("undoScan",{file:"200-1"});
assert.deepEqual((await newcomer("view")).bag,{});
console.log("Automatic first copy, duplicate prevention and undo passed");

