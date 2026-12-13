// Node 20+, npm install --no-save @napi-rs/canvas@0.1.100
// Run with node tests/transfer.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const src=n=>fs.readFileSync(require.resolve('../'+n+'.js'),'utf8');
const store=new Map([['sw.hangar','[]']]),nodes=new Map([['#design',createCanvas(1440,1000)]]);
let picker,download,urlFile,notice;
const noop=()=>{},localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
class Element {
  classList={toggle:noop,add:noop};setAttribute=noop;focus=noop;append=noop;remove=noop;
  showModal(){this.open=true}
  close(){this.open=false}
  click(){
    if(this.type==='file')picker=this;
    else if(this.download)download={name:this.download,file:urlFile}
  }
}
const $=s=>{if(!nodes.has(s))nodes.set(s,new Element());return nodes.get(s)};
const document={addEventListener:noop,documentElement:{style:{setProperty:noop}},
 createElement:t=>t==='canvas'?createCanvas(360,250):new Element()};
const scope=vm.createContext({Path2D,document,localStorage,$,$$:()=>[],SFX:{set:noop,play:noop},
  window:{},icon:()=>'',pic:()=>'',ink:'#192c43',Blob,setTimeout:cb=>cb(),
  URL:{createObjectURL(file){urlFile=file;return 'blob:test'},revokeObjectURL(){urlFile=null}},
  Computer:{notice:msg=>notice=msg}});
const run=code=>vm.runInContext(code,scope);
run(src('plane'));run(src('chalk'));run('reroll=drawMini=()=>{}');
run(src('hull-detail'));run(src('hull'));run(src('builder'));
run(src('chalkpilots'));run(src('transfer'));
const modal=$('#modal'),snapshot=()=>run('JSON.stringify([currentPlaneName(),visibleActions().length,blueprint])');
function exportPlane(){
 modal.showModal();download=null;scope.PlaneFile.save();
 assert.ok(download,notice);assert.match(download.name,/\.json$/);
 assert.ok(modal.open);assert.equal(urlFile,null);
 return download.file
}
function load(file){
 modal.showModal();picker=null;scope.PlaneFile.open();picker.files=[file];notice=null;
 return picker.onchange()
}
const row=(v)=>Array.from({length:101},(_,i)=>typeof v==='function'?v(i):v);
const hull={t:'hull',cx:360.25,top:21.5,bottom:436.75,col:2,twins:true,
 left:row(i=>Math.min(i*2,42.75)),right:row(i=>Math.min(i*3,37.5)),
 up:row(23.5),down:row(11.75),glass:row(i=>Math.max(0,19-Math.abs(31-i)*1.75)),
 fin:row(i=>Math.max(0,37-Math.abs(86-i)*4.5))};
async function roundTrip(){
 const before=snapshot(),file=exportPlane();
 run('commit({t:"clear"})');const empty=snapshot();
 await load(file);
 assert.ok(!modal.open,notice);assert.equal(snapshot(),before);
 $('#undo').onclick();assert.equal(snapshot(),empty);
 $('#redo').onclick();assert.equal(snapshot(),before);
 assert.deepEqual(JSON.parse(await exportPlane().text()),JSON.parse(await file.text()));
 return file
}
(async()=>{
 const first=await roundTrip();
 run("commit({t:'nose',w:3,m:false,col:2,pts:[[340,88],[342.25,36],[360,14],[377.75,36],[380,88]]})");
 await roundTrip();
 run("commit({t:'color',c:1});commit({t:'body',w:13,m:true,col:2,pts:[[450,100],[455,110]]});commit({t:'erase',w:32,m:false,col:3,pts:[[450,100]]})");
 await roundTrip();
 scope.profile=hull;
 run('commit(profile)');
 const profileFile=await roundTrip();
 assert.deepEqual(JSON.parse(await profileFile.text()).actions.at(-1),hull);
 run('commit({t:"clear"});commit(Hull.blank(4))');
 assert.ok(run('blueprint'),'A fuselage can be saved before any wings are added');
 await roundTrip();
 run('commit({t:"clear"});commit({t:"body",w:9,m:true,col:1,pts:[[360,24],[314,114],[290,205],[305,415],[360,455]]});commit(profile);commit({...profile,twins:false,fin:Array(101).fill(0)})');
 await roundTrip();
 run('commit(borrowSketch(ChalkPilots.roll()[1]))');await roundTrip();
 const original=snapshot(),payload=JSON.parse(await first.text());
 const data=d=>new Blob([JSON.stringify({...payload,...d})]);
 const stroke={t:'body',w:13,m:false,col:3,pts:[[0,0],[719,499]]};
 // Even an invalid profile in the middle of a valid plane must abort import.
 const badProfiles=[
   {cx:3.75},{cx:715.25},{cx:'360'},{cx:360.1},{top:-.25},{bottom:499.25},{top:42,bottom:56.75},
   {twins:1},{twins:undefined},{col:6},{hp:200},{pts:[[360,12]]},
   {left:row(245.25)},{right:row(-.25)},{left:row(25).slice(1)},{right:row(13).concat(13)},
   {cx:701,left:row(8),right:row(20)},{up:row(110.25)},{down:row(.1)},
   {glass:row(i=>i===100?null:3)},{fin:row(135.25)},{down:undefined},{fin:'0'.repeat(101)}
 ];
 for(const patch of badProfiles){
   await load(data({actions:[...payload.actions,{...hull,...patch},stroke]}));
   assert.ok(notice);assert.ok(modal.open);assert.equal(snapshot(),original)
 }
 // The same rules protect export. A malformed profile cannot be downloaded.
 scope.badHull={...hull,undeclared:1};
 run('actions.push(badHull)');download=null;scope.PlaneFile.save();
 assert.equal(download,null);assert.match(notice,/export/);run('actions.pop()');
 for(const file of [new Blob(['{']),new Blob(['x'.repeat(1024*1024+1)]),data({version:2}),
  data({stats:{hp:999}}),data({actions:[]}),data({actions:[{t:'clear'}]}),data({actions:[hull]}),
  data({actions:[{t:'old',saved:payload.actions}]}),data({actions:[{...stroke,pts:[[720,500]]}]}),
  data({actions:[{...stroke,col:6}]}),data({actions:[{...stroke,w:500}]}),
  data({actions:[{...stroke,pts:Array(20001).fill([1,1])}]}),data({actions:Array(1025).fill(stroke)})]){
   await load(file);assert.ok(notice);assert.ok(modal.open);assert.equal(snapshot(),original)
 }
 const job=load(first);modal.close();await job;assert.equal(snapshot(),original);
 await load(first);$('#undo').onclick();assert.equal(snapshot(),original);
 run("commit({t:'clear'})");download=null;scope.PlaneFile.save();assert.ok(!download);assert.match(notice,/draw/i);
 assert.equal(store.get('sw.hangar'),'[]');
 console.log('Plane transfer passed. Starter, freehand strokes, body profiles, eraser, borrowed sketch, undo, saved slots, stale dialog, invalid files and size limits.')
})().catch(e=>{console.error(e);process.exitCode=1})
