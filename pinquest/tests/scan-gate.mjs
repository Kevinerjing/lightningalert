import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const gate=runInNewContext('('+html.slice(html.indexOf('function strongPair('),html.indexOf('let autoTimer;'))+')');
const sample=(id,score=-0.6,next=-0.1)=>[{id,score},{id:'other',score:next}];
for(const id of ['31','0','32','15','1']){
  const first=sample(id);
  assert.ok(gate(first,sample(id)));
  assert.ok(!gate(first,sample(id,-0.1)));
  assert.ok(!gate(first,sample(id,-0.6,-0.55)));
  assert.ok(!gate(first,sample('other')));
  assert.ok(!gate(null,first));
}
console.log('Two-frame decision tests passed');
