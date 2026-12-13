// Run with node tests/logbook.cjs. No dependencies or browser needed.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../logbook.js'),'utf8');
function setup(saved=null,fails=false){
  const elements={};
  const el=(s)=>elements[s]??={textContent:'',innerHTML:'',setAttribute(){},focus(){}};
  const pages=[el('patches'),el('recent')],patch={dataset:{patch:'trio'}};
  let modalHTML;
  const scope={
    window:{},best:0,localStorage:{getItem:()=>saved,setItem:(k,v)=>{assert.equal(k,'sw.log.v1');if(fails)throw Error('quota');saved=v}},
    $:s=>s==='#myRole'?null:el(s),$$:s=>s.includes('data-page')?pages:[patch],
    icon:()=>'',SFX:{play(){}},showModal:html=>modalHTML=html,modal:{scrollTop:0}
  };
  vm.runInNewContext(src,scope);
  return {...scope.window.PilotLog,stored:()=>saved,stats:()=>JSON.parse(saved),
    page:n=>{pages[n].onclick();return el('#swPage').innerHTML},wear:()=>patch.onclick(),modal:()=>modalHTML}
}
const p=setup();
p.open();
assert.match(p.modal(),/Patches · 0\/8/);
assert.match(p.page(1),/Finish a battle/);
const first={sim:{},training:true,stars:3,elapsed:71.46,planeName:'<script>bad</script>'};
const ribbon=p.finish(first);
assert.match(ribbon,/First flight/);assert.match(ribbon,/Triple star/);
assert.equal(p.finish(first),ribbon);
assert.equal(p.stats().xp,50);assert.equal(p.stats().flights,1);assert.equal(p.stats().matches,0);
assert.equal(p.stats().patch,'wings');
p.open();
assert.match(p.page(1),/1:11.5/);
assert.match(p.page(1),/&lt;script&gt;bad/);
assert.doesNotMatch(p.page(1),/<script/);
p.page(0);p.wear();assert.equal(p.stats().patch,'trio');
const match=(winner=0)=>({sim:{winner,difficulty:'ace',goal:12,player:{kills:3}},custom:true,assists:4,score:550});
assert.match(p.finish(match()),/Promoted/);
const q=setup(p.stored());
q.open();
assert.match(q.modal(),/Patches · 8\/8/);assert.equal(q.stats().patch,'trio');
for(let i=0;i<30;i++)q.finish(match(1));
assert.equal(q.stats().recent.length,8);
assert.equal(q.stats().wins,1);assert.equal(q.stats().downs,93);assert.equal(q.stats().assists,124);
q.open();assert.match(q.modal(),/Top rank/);assert.match(q.page(1),/Loss/);
const blocked=setup('unreadable',true);
assert.match(blocked.finish(match(2)),/temporary/);
blocked.open();assert.match(blocked.page(1),/Draw/);
console.log('Pilot log passed · training, battle, promotion, all 8 patches, equipping, reload, escaping, retention, write failure and duplicate results');
