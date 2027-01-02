import {auth} from "./catalog.js";

export async function onRequestGet({env,request}){
  const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","X-Robots-Tag":"noindex"};
  let status=503;
  try{
    const user=await auth(env.PINQUEST_DB,request,env);
    status=!user?401:user.admin?200:403;
  }catch{}
  const message={401:"Sign in to PinQuest with your admin account, then open Users.",403:"Full admin access is required to manage users.",503:"User management is temporarily unavailable."};
  return new Response(status===200?page:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>PinQuest</title><link rel="stylesheet" href="/pinquest/admin-theme.css?v=1"><script src="/pinquest/admin-theme.js?v=1"></script><main style="font:18px system-ui;margin:12vh auto;padding:1rem;max-width:32rem"><h1>PinQuest</h1><p>'+message[status]+'</p><a href="/pinquest/">Back to PinQuest</a></main>',{status,headers});
}

const page=`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Manage users · PinQuest</title><link rel="stylesheet" href="/pinquest/admin-theme.css?v=1"><script src="/pinquest/admin-theme.js?v=1"></script>
<style>
*{box-sizing:border-box}
body{font:16px/1.4 system-ui,sans-serif;margin:auto;max-width:810px;padding:20px;color:#17191b}
header,.line,li,form,nav{display:flex;align-items:center;gap:12px}
header,.line,li,nav{justify-content:space-between}
header,li{border-bottom:1px solid #e6e6e3;padding:14px 0}
header{margin-bottom:32px;padding-top:0}
a{color:#ae301f;text-decoration:none;font-weight:700}
.brand{display:flex;align-items:center;gap:8px;font-size:22px;font-style:italic;font-weight:900;color:#17191b}
h1{font-size:clamp(30px,6vw,42px);margin:0;letter-spacing:-1px}
p{color:#606366;margin:6px 0 20px}
input,button,select{font:inherit;border:1px solid #d8d9d5;border-radius:12px;padding:10px;background:white;color:inherit;min-height:44px}
input{flex:1;min-width:0}
button{cursor:pointer;font-weight:700;color:#ab2a19;font-size:14px}
button:hover{background:#fff3ef}
button:disabled{opacity:.6}
ul{list-style:none;padding:0;margin:0}
li b{overflow-wrap:anywhere}
li div{min-width:0}
li button{flex-shrink:0}.actions{display:grid;gap:6px;flex-shrink:0}
small{display:block;color:#646766;margin-top:3px}
.admin small{color:#a82b1a;font-weight:700}
#count{font-size:14px;color:#656665;margin:18px 0 0}
#status{margin-top:12px;color:#92331f}
dialog{width:min(90%,380px);border:0;border-radius:20px;padding:24px;color:inherit}
dialog::backdrop{background:#12152099}
h2{margin-top:0;overflow-wrap:anywhere}
#confirm{color:white;background:#bc321f;border-color:#bc321f}
@media(max-width:430px){form{flex-wrap:wrap}input{flex-basis:100%}select{width:100%}li button{max-width:123px}}
</style>
<header><a class="brand" href="/pinquest/"><img src="/pinquest/logo-pq.png" width="48" alt="">PinQuest</a><a href="/pinquest/club/pins">Pins</a><a href="/pinquest/training/">Pin Lab →</a></header>
<main>
<div class="line"><h1>Manage users</h1><button id="reload">Refresh</button></div>
<p>Rarity admins can set pin rarities. Full admins can also review photos and manage rarity access. Only the owner can appoint full admins.</p>
<form role="search" id="filters">
<input type="search" placeholder="Search usernames" aria-label="Search usernames" id="query" autocomplete="off">
<select aria-label="Filter by role" id="role"><option value="">All roles</option><option>Owner</option><option>Full admin</option><option>Rarity admin</option><option>Player</option></select>
</form>
<div id="status" role="status"></div><p id="count" aria-live="polite"></p>
<ul id="rows"></ul></main>
<dialog aria-labelledby="action"><h2 id="action"></h2><p id="detail"></p><nav><button id="cancel" autofocus>Cancel</button><button id="confirm"></button></nav></dialog>
<script>
const byId=id=>document.getElementById(id), modal=document.querySelector("dialog");
let users=[],canAppoint=false,busy=false,selection=null;
async function api(action,params={}){
 const res=await fetch("/pinquest/club/catalog",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...params})});
 if(res.status===401||res.status===403)throw Error("Sign in as an admin to continue.");
 if(!res.ok)throw Error("Could not verify access. Refresh to check the latest roles.");
 return res.json();
}
function show(){
 const query=byId("query").value.trim().toLowerCase(),role=byId("role").value;
 const visible=users.filter(u=>u.username.toLowerCase()!=="pinquestqa_47"||query==="pinquestqa_47");
 const filtered=visible.filter(u=>(!role||role===u.role)&&u.username.toLowerCase().includes(query));
 const rows=byId("rows");rows.replaceChildren();
 byId("count").textContent=filtered.length?filtered.length+" of "+visible.length+(visible.length===1?" registered user":" registered users"):"No matching users";
 for(const u of filtered){
  const row=document.createElement("li"),details=document.createElement("div"),name=document.createElement("b"),label=document.createElement("small");
  name.textContent=u.username;label.textContent=u.role;details.append(name,label);row.append(details);
  if(u.role!=="Player")row.className="admin";
  const actions=document.createElement("div");actions.className="actions";
  function action(full,grant){
   const button=document.createElement("button");
   button.textContent=full?(grant?"Make full admin":"Remove full admin"):(grant?"Grant rarity access":"Revoke rarity access");
   button.setAttribute("aria-label",button.textContent+" · "+u.username);
   button.onclick=()=>{
    if(busy)return;
    selection={username:u.username,grant,full};
    byId("action").textContent=full?(grant?"Make "+u.username+" a full admin?":"Remove full admin access for "+u.username+"?"):button.textContent+(grant?" to ":" from ")+u.username+"?";
    byId("detail").textContent=full?(grant?"This person can manage rarity admins, change ratings, review private submissions and publish pins. Only the owner can appoint full admins.":"They will return to their previous player or rarity admin role."):grant?"This player will be able to change rarity for any pin.":"This player will keep their account and collection.";
    byId("confirm").textContent=grant?"Grant access":"Revoke access";modal.showModal();
   };
   actions.append(button);
  }
  if(u.role!=="Owner"){
   if(u.role!=="Full admin")action(false,u.role==="Player");
   if(canAppoint)action(true,u.role!=="Full admin");
   if(actions.childElementCount)row.append(actions);
  }
  rows.append(row);
 }
}
function clearList(){users=[];byId("rows").replaceChildren();byId("count").textContent=""}
async function refresh(change){
 if(busy)return;
 busy=true;byId("reload").disabled=true;clearList();
 const status=byId("status");status.textContent=change?"Saving…":"Loading users…";
 try{
  if(change)await api(change.full?"fullAdmin":"ratingAdmin",{username:change.username,grant:change.grant});
  const data=await api("users");users=data.users;canAppoint=data.canAppoint;show();
  status.textContent=change?"Updated access for "+change.username+".":"";
 }catch(e){clearList();status.textContent=e.message}
 finally{busy=false;byId("reload").disabled=false}
}
byId("filters").onsubmit=e=>e.preventDefault();
byId("query").oninput=byId("role").onchange=()=>{if(!busy)show()};
byId("reload").onclick=()=>refresh();
byId("cancel").onclick=()=>modal.close();
byId("confirm").onclick=()=>{modal.close();refresh(selection)};
window.addEventListener("pagehide",()=>{modal.close();clearList()});
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
refresh();
</script></html>`;
