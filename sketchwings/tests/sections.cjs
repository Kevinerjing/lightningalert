// node tests/sections.cjs — Check the drawn front view in both 3D meshes.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const noop=()=>{},nodes=new Map([['#design',createCanvas(1440,1000)]]);
let picker,download,notice;
function element(){
  return {setAttribute:noop,append:noop,remove:noop,classList:{toggle:noop,add:noop,contains:()=>false},
    click(){if(this.type==='file')picker=this},close(){this.open=false}}
}
function $(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)}
const env=vm.createContext({
  Path2D,icon:()=>'', $,$$:()=>[],SFX:{set:noop,play:noop},ink:'#192c43',window:{},
  Blob,URL:{createObjectURL(file){download=file;return 'blob:drawing'},revokeObjectURL:noop},
  Computer:{notice:text=>notice=text},setTimeout:noop,
  localStorage:{getItem:()=>null,setItem:noop},document:{addEventListener:noop,
    documentElement:{style:{setProperty:noop}},createElement:t=>t==='canvas'?createCanvas(360,250):element()}
});
const run=s=>vm.runInContext(s,env);
for(const file of ['plane','chalk','hull','hull-detail','freehand','builder','finish','alloy','aircraft','transfer']){
  run(fs.readFileSync(require.resolve('../'+file+'.js'),'utf8'));
  if(file==='chalk')run('reroll=drawMini=()=>{}')
}
const {Hull}=env;
const row=f=>Array.from({length:101},(_,i)=>f(i));
const add=action=>{env.action=action;run('commit(action)')};
const read=()=>run('Hull.edit(visibleActions(),2)');
const matches=p=>assert.deepEqual(structuredClone(read()),structuredClone(p));

const {Freehand}=env;
assert.equal(Freehand.outline([[0,100],[2,104]],true,0),null);
const traced=Freehand.outline([[0,113],[85,181],[25,301],[0,301]],true,2);
assert.equal(traced.top,113);assert.equal(traced.bottom,301);
assert.deepEqual(traced.left,traced.right);assert.ok(Math.max(...traced.right)>82);
assert.ok(!traced.glass.some(Boolean)&&!traced.fin.some(Boolean));
const asymmetric=Freehand.outline([[-30,20],[-30,180],[65,180],[65,20]],false,4);
assert.equal(asymmetric.left[50],30);assert.equal(asymmetric.right[50],65);
const pen={before:structuredClone(asymmetric)};
Freehand.section(asymmetric,50,.82,pen,true);
Freehand.section(asymmetric,90,.22,pen,true);
assert.equal(asymmetric.section.upper[70],.52);
assert.equal(asymmetric.section.upper[30],.52);

// The smallest supported drawing keeps its own nose and tail, even without
// a template, cockpit, fin, or wings.
const half=row(i=>Math.round(6*Math.sin(Math.PI*i/100)));
const small=Hull.profile(360,212,227,3,half,half.slice());
small.glass.fill(0);small.fin.fill(0);
// A single preview profile can be sketched over either starter or alone.
// Reusing it must not carry the previous wings onto a blank drawing.
function paintOver(base,profile){
  const g=createCanvas(720,500).getContext('2d');
  Hull.paint(g,[base,profile]);
  return g.getImageData(0,0,300,500).data
}
const jet={t:'starter',jet:true,c:3},classic={t:'starter',jet:false,c:3};
assert.ok(paintOver(jet,small).some(Boolean));
assert.ok(!paintOver({t:'clear'},small).some(Boolean));
assert.deepEqual(paintOver(classic,small),paintOver(classic,structuredClone(small)));
add({t:'clear'});add(small);
matches(small);
assert.ok(env.makePlane(128,false).v.every(Number.isFinite));

const p=Hull.profile(360,60,410,2,row(()=>80),row(()=>60));
p.up.fill(62);p.down.fill(42);p.glass.fill(0);p.fin.fill(0);
assert.equal(Hull.section(p,'upper',50),1);
assert.equal(Hull.section(p,'lower',25),.75**.61);
add({t:'clear'});add(p);
const next=read();
next.section={upper:row(i=>Math.min(1,(125+i*12)/1000)),lower:row(i=>(1000-i*9)/1000)};
add(next);
const slice=Hull.station(next,235);
assert.equal(Hull.section(next,'upper',25.5),.431);
for(const [x,i] of [[280,0],[320,25],[360,50],[390,75],[420,100]]){
  const [u,d]=Hull.loft(slice,x,360,1,0);
  assert.equal(u,62*next.section.upper[i]);assert.equal(d,-42*next.section.lower[i])
}
assert.equal(Hull.loft(slice,421,360,1,.2)[0],.2);
const edit=read();edit.section.upper[50]=0;
assert.notEqual(read().section.upper[50],0);
$('#undo').onclick();assert.equal(read().section,undefined);$('#redo').onclick();
matches(next);

// Different shoulder widths map to the same fractions of the section.
// Check the resulting vertex heights after the renderer's bevel and smoothing.
for(const [resolution,polish] of [[128,false],[128,true],[188,false],[188,true]]){
  const {v}=env.makePlane(resolution,polish),bp=run('blueprint');
  const scale=(bp.y1-bp.y0)/24;
  for(const [x,i] of [[320,25],[390,75]]){
    let top=-Infinity,bottom=Infinity;
    for(let j=0;j<v.length;j+=6){
      if(Math.abs(v[j+2]*scale)>3||Math.abs(v[j]*scale+(bp.x0+bp.x1)/2-x)>2)continue;
      top=Math.max(top,v[j+1]*scale);bottom=Math.min(bottom,v[j+1]*scale)
    }
    assert.ok(Math.abs(top-next.section.upper[i]*62)<6,'Upper section at '+x);
    assert.ok(Math.abs(-bottom-next.section.lower[i]*42)<6,'Lower section at '+x)
  }
}
(async()=>{
  const modal=$('#modal');
  async function load(file){
    modal.open=true;env.PlaneFile.open();picker.files=[file];notice=null;
    await picker.onchange()
  }
  env.PlaneFile.save();assert.ok(download,notice);
  add({t:'clear'});await load(download);
  assert.equal(modal.open,false);matches(next);
  const payload=JSON.parse(await download.text());
  for(const section of [null,{}, {...next.section,extra:1},{...next.section,upper:[1]},
    ...[-.01,1.001,.2345,'0',null].map(n=>({...next.section,lower:row(i=>i===73?n:1)}))]){
    payload.actions.at(-1).section=section;
    await load(new Blob([JSON.stringify(payload)]));
    assert.ok(modal.open&&notice);matches(next)
  }
  console.log('Front view passed: short hull, asymmetry, flight and preview meshes, undo and transfer.')
})().catch(e=>{console.error(e);process.exitCode=1});
