// Node 20+. Install with npm install --no-save @napi-rs/canvas@0.1.100
// Run: node tests/collection.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const src=n=>fs.readFileSync(require.resolve('../'+n+'.js'),'utf8');
const store=new Map(),nodes=new Map([['#design',createCanvas(1440,1000)]]);
let blocked=false,training=false;
const noop=()=>{},localStorage={getItem:k=>store.get(k),setItem(k,v){if(blocked)throw Error('quota');store.set(k,v)}};
// Only the collection's interactive elements are needed. Run the actual
// chalk painter, stroke recognition, saved sketch parser and stat calculator.
class Element {
  children=[];classList={toggle:noop,add:noop};setAttribute=noop;focus=noop;
  append(child){this.children.push(child)}
  showModal(){this.open=true}
  close(){this.open=false}
  set innerHTML(html){
    if(this===nodes.get('.modalContent')){
      for(const k of ['#slots','#defaults','#callSign','.fleetNote'])nodes.delete(k);
      nodes.set('#planeCheck canvas',createCanvas(324,225));
      nodes.set('.storeRow canvas',createCanvas(216,150));
    } else {
      this.firstChild=html.startsWith('<canvas')?createCanvas(324,225):new Element();
      this.lastElementChild=this.lastChild=new Element()
    }
  }
}
const $=s=>{if(!nodes.has(s))nodes.set(s,new Element());return nodes.get(s)};
const document={addEventListener:noop,documentElement:{hasAttribute:()=>false,style:{setProperty:noop}},
  createElement:t=>t==='canvas'?createCanvas(360,250):new Element()};
const scope=vm.createContext({Path2D,document,localStorage,$,$$:()=>[],SFX:{set:noop,play:noop},
  window:{startTraining(){training=true}},icon:()=>'',pic:()=>'',ink:'#192c43'});
const run=code=>vm.runInContext(code,scope);
run(src('plane'));run(src('chalk'));run('reroll=drawMini=()=>{}');run(src('builder'));
const fleet=()=>JSON.parse(store.get('sw.hangar')),stats=()=>run('JSON.stringify(blueprint)');
const slot=()=>$('#slots').children[0].children;
const click=s=>$(s).onclick(),save=name=>{$('#callSign').value=name;$('#storePlane').onsubmit({preventDefault:noop})};
const name='<b>A</b>',initial=stats();
click('#starter');save(name);
assert.equal($('#nameTag').textContent,name);assert.equal(slot()[0].lastChild.textContent,name);
$('#defaults').children[1].onclick();assert.equal(run('currentPlaneName()'),'Classic');
click('#starter');slot()[0].onclick();assert.equal(stats(),initial);
click('#undo');assert.equal(run('currentPlaneName()'),'Classic');
click('#redo');assert.equal(run('currentPlaneName()'),name);
run("const stroke={t:'body',w:13,m:true,col:1,pts:[[393,410],[393,431],[393,451]]};stroke.t=recognize(stroke,blueprint);commit(stroke)");
const changed=stats();assert.notEqual(changed,initial);
click('#starter');$('#modal').scrollTop=250;save(name);assert.equal($('#modal').scrollTop,0);
click('.fleetConfirm .cancel');assert.equal(fleet()[0].list.length,1);
save(name);click('.fleetConfirm .accept');assert.equal(fleet()[0].list.length,2);
$('#defaults').children[2].onclick();assert.equal(run('blueprint'),null);
for(const id of ['#fly','#training','#see3d'])assert.equal($(id).disabled,true);
click('#starter');slot()[0].onclick();assert.equal(stats(),changed);assert.equal($('#training').disabled,false);
click('#starter');for(let i=2;i<=7;i++)save('Plane '+i);
assert.equal(fleet().length,6);assert.match($('.fleetNote').textContent,/full/);
slot()[1].lastChild.onclick();click('.fleetConfirm .cancel');assert.equal(fleet().length,6);
slot()[1].lastChild.onclick();click('.fleetConfirm .accept');assert.equal(fleet().length,5);
blocked=true;save('Oops');assert.match($('.fleetNote').textContent,/storage/);assert.equal(fleet().length,5);
click('#help');click('#trainNow');assert.equal(training,true);
console.log('Hangar passed · save, load, stats, undo, replace, delete, quota, slot limit, text names, training and dialog reset');
run(src('chalkpilots'));
for(let i=0;i<4;i++)for(const d of run('ChalkPilots.roll()').slice(1)){
  scope.design=d;
  run("commit(borrowSketch(design));syncColor()");
  assert.equal(run('currentPlaneName()'),d.style);
  const b=JSON.parse(stats());assert.equal(b.active.engine.length,d.engines.length);assert.equal(b.guns.length,d.ports.length);
  assert.ok(b.x0>0&&b.x1<720&&b.y0>0&&b.y1<500);
}
console.log('Reused 36 pilot drawings with intact outlines and matching parts.')
