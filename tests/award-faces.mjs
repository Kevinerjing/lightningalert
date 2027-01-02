// Run with Node 22.13+ using node --test tests/award-faces.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

// Read the deployed handler without importing Cloudflare-only dependencies.
// This test only exercises reads, so no vision calls or upload mocks are needed.
const code=readFileSync(new URL('../lib/awards.js',import.meta.url),'utf8');
const awards=new Function(code.replace(/^import .*$/gm,'').replace('export async function awards','async function awards')+'; return awards')();
test('locker returns one image per face, preserves single trophies and protects originals',async()=>{
  const conn=new DatabaseSync(':memory:');
  const db={
    prepare(query){
      const stmt=conn.prepare(query);let args=[];
      return {bind(...params){args=params;return this},first(){return stmt.get(...args)},all(){return {results:stmt.all(...args)}},run(){return stmt.run(...args)}};
    },
    batch(stmts){return stmts.map(s=>s.run())}
  };
  const players={a:{id:'a',friends:['b']},b:{id:'b',friends:['a']},c:{id:'c',friends:[]}};
  const call=(owner,op,id='medal',side='front')=>awards(db,{},{
    account:owner,peer:'a',op,id,side
  },{owner,players},(data,status=200)=>({data,status}));
  await call('a','list');
  for(const id of ['medal','cup']){
    const image=label=>id==='medal'?JSON.stringify({front:label+'1',back:label+'2'}):label;
    conn.prepare("INSERT INTO pq_awards(id,owner,info,placement,source,digest) VALUES(?,'a','{}','{}',?,?)").run(id,image('private'),id);
    conn.prepare("INSERT INTO pq_award_art VALUES(?,?)").run(id,image('public'));
  }
  for(const who of ['a','b']){
    const {items}=(await call(who,'list')).data;
    assert.deepEqual(items.filter(x=>x.twoSided).map(x=>x.id),['medal']);
    assert.equal((await call(who,'image')).data.art,'public1');
    assert.equal((await call(who,'image','medal','back')).data.art,'public2');
    assert.equal((await call(who,'image','cup')).data.art,'public');
  }
  assert.deepEqual((await call('a','original')).data,{source:'private1',reverse:'private2'});
  assert.equal((await call('b','original')).status,403);
  assert.equal((await call('c','image')).status,403);
  conn.exec("UPDATE pq_awards SET placement=NULL WHERE id='medal'");
  assert.equal((await call('b','image','medal','back')).status,404);
  conn.close();
});
