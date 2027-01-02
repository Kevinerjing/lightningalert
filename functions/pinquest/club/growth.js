import {auth} from "./catalog.js";
export async function onRequestGet({env,request}){
  const access=await auth(env.PINQUEST_DB,request,env);
  const headers={"Cache-Control":"private, no-store"};
  if(!access?.admin)return Response.json({error:"Admin access required."},{status:403,headers});
  const totals={scans:0,links:0,signups:0,connections:0};
  const rows=[];
  for(const p of Object.values(access.players)){
    const row={name:p.name,scans:p.qrScans||0,links:p.qrLinks||0,signups:p.qrSignups||0,connections:p.qrConnections||0};
    for(const k of Object.keys(totals))totals[k]+=row[k];
    if(row.signups||row.connections)rows.push(row);
  }
  return Response.json({...totals,top:rows.sort((a,b)=>b.signups-a.signups||b.connections-a.connections).slice(0,10)},{headers});
}
