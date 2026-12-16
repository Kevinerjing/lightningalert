import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../../functions/sketchwings/api/[[route]].js',import.meta.url));
const {onRequest}=await import('data:text/javascript;base64,'+source.toString('base64'));
const sql=new DatabaseSync(':memory:');
// Start with a database from before the directory migration.
sql.exec(readFileSync(new URL('../accounts-schema.sql',import.meta.url),'utf8').replace(', listing TEXT',''));
sql.exec('DROP TABLE lobby_chat');
const db={batch:async statements=>Promise.all(statements.map(s=>s.run())),prepare(query){
 const statement=sql.prepare(query);
 let values=[];
 return {bind(...args){values=args;return this},all:()=>({results:statement.all(...values)}),
   first:()=>statement.get(...values),run:()=>statement.run(...values)}
}};
const origin='https://example.org',token='b'.repeat(64);
const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
sql.exec("INSERT INTO pilots VALUES('one','Lark','x','y',1)");
sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash,'one',Date.now()+60000);
async function call(route,body,status=200,login=false){
 const headers={Origin:origin,'Content-Type':'application/json'};
 if(login)headers.Cookie='__Secure-sw_session='+token;
 const request=new Request(origin+'/sketchwings/api/'+route,{method:body?'POST':'GET',headers,body:JSON.stringify(body)});
 const r=await onRequest({request,env:{SKETCHWINGS_DB:db,SKETCHWINGS_AUTH_PEPPER:'a'.repeat(40)}});
 const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data
}
const tab='1'.repeat(32),host={mode:'friends',nickname:'Pilot',room:'ABC',tab,host:true,
 listing:{players:3,locked:true,seed:7,pin:'SECRET'}};
await call('presence',host);
assert.deepEqual((await call('rooms')).rooms,[{mode:'friends',room:'ABC',name:'Pilot',players:3,locked:1,seed:7,teamSize:5}]);
await call('presence',{...host,listing:{...host.listing,players:11}},400);
const duel={...host,mode:'quick',room:'1-1',listing:{players:2,locked:false,seed:8,teamSize:1}};
await call('presence',duel);
assert.deepEqual((await call('rooms')).rooms,[{mode:'quick',room:'1-1',name:'Pilot',players:2,locked:0,seed:8,teamSize:1}]);
await call('presence',{...duel,listing:{...duel.listing,players:3}},400);
await call('presence',{...duel,listing:{...duel.listing,teamSize:2}},400);
await call('presence',host);
sql.prepare('INSERT INTO matches(id,pilot,started,finished,kills,outcome,points) VALUES(?,?,?,?,?,?,?)').run('duel','one',1,2,2,1,450);
sql.prepare('INSERT INTO matches(id,pilot,started,finished,kills,outcome,points) VALUES(?,?,?,?,?,?,?)').run('old','one',1,2,1,1,350);
sql.prepare('INSERT INTO flight_details VALUES(?,?,?,?,?,?)').run('one','duel',2,0,0,JSON.stringify({teamSize:1}));
assert.equal((await call('leaderboard?teamSize=1')).players[0].points,450);
assert.equal((await call('leaderboard?teamSize=5')).players[0].points,350);
assert.equal((await call('leaderboard')).players[0].points,800);
await call('leaderboard?teamSize=6',undefined,400);
await call('chat',{message:'Hi'},401);
await call('chat',{message:'https://example.org'},400,true);
for(let i=0;i<4;i++)await call('chat',{message:'一起玩 '+i,name:'Fake'},200,true);
await call('chat',{message:'Hi'},429,true);
assert.deepEqual((await call('rooms')).messages.at(-1),{name:'Lark',message:'一起玩 3',id:4});
sql.exec('UPDATE lobby_chat SET sent=0');
await call('presence',{mode:'leave',tab});
assert.deepEqual(await call('rooms'),{rooms:[],messages:[]});
console.log('Directory migration, public fields, leave, chat identity, rate limit and expiry passed.');
