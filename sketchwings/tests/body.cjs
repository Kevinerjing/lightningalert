// Run with node tests/body.cjs. Exercise the same drawing and renderer as the game.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const noop=()=>{},nodes=new Map([['#design',createCanvas(1440,1000)]]);
const $=key=>{
  if(!nodes.has(key))nodes.set(key,{setAttribute:noop,classList:{toggle:noop,add:noop,contains:()=>false}});
  return nodes.get(key);
};
const env=vm.createContext({
  Path2D,icon:()=>'',$,$$:()=>[],SFX:{set:noop,play:noop},ink:'#192c43',window:{},
  localStorage:{getItem:()=>null,setItem:noop},document:{addEventListener:noop,
    documentElement:{style:{setProperty:noop}},createElement:()=>createCanvas(360,250)}
});
const run=s=>vm.runInContext(s,env);
for(const file of ['plane','chalk','hull','hull-detail','builder','finish','alloy','aircraft']){
  run(fs.readFileSync(require.resolve('../'+file+'.js'),'utf8'));
  if(file==='chalk')run('reroll=drawMini=()=>{}');
}

// Cut along the center and across the wings in real mesh coordinates.
function probe(model,bp,x,y){
 const k=24/Math.max(bp.x1-bp.x0,bp.y1-bp.y0);
 const X=(x-(bp.x0+bp.x1)/2)*k,Z=((bp.y0+bp.y1)/2-y)*k;
 let upper=-Infinity,lower=Infinity;
 const {v,tri}=model;
 for(let i=0;i<tri.length;i+=4){
   const a=tri[i]*6,b=tri[i+1]*6,c=tri[i+2]*6;
   const dx=v[b]-v[a],dy=v[b+2]-v[a+2],du=v[c]-v[a],dv=v[c+2]-v[a+2];
   const det=dx*dv-dy*du;if(Math.abs(det)<1e-9)continue;
   const s=((X-v[a])*dv-(Z-v[a+2])*du)/det,t=(dx*(Z-v[a+2])-dy*(X-v[a]))/det;
   if(s<-.00001||t<-.00001||s+t>1.00001)continue;
   const h=(v[a+1]*(1-s-t)+v[b+1]*s+v[c+1]*t)/k;
   upper=Math.max(upper,h);lower=Math.min(lower,h)
 }
 return {upper,lower}
}
function stroke(points,m=true){
 const pts=[points[0]];
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/5);
   for(let j=1;j<=n;j++)pts.push(a.map((v,k)=>Math.round(v+(b[k]-v)*j/n)))
 }
 return {t:'body',w:9,m,col:2,pts}
}
const add=s=>{env.s=s;run('commit(s)')};
const blank=()=>add({t:'clear'}),read=()=>run('Hull.edit(visibleActions(),2)');
function test(p,detail,polish){
 const bp=run('blueprint');
 const before=run('JSON.stringify(visibleActions())');
 const m=env.makePlane(detail,polish);
 assert.equal(before,run('JSON.stringify(visibleActions())'));
 assert.ok(m.v.every(Number.isFinite));
 assert.ok(m.tri.every((a,i)=>i%4===3?a>=0&&a<=0xffffff:a>=0&&a<m.v.length/6));
 const y=env.Hull.Y(p,50);
 const mid=probe(m,bp,360,y);
 assert.ok(Math.abs(mid.upper-p.up[50])<3,'Back '+mid.upper+' v '+p.up[50]);
 assert.ok(Math.abs(-mid.lower-p.down[50])<3,'Belly '+mid.lower+' v '+p.down[50]);
 for(const x of [202,268,296,319,340,380,404,470,515]){
   const row=probe(m,bp,x,y);
   assert.ok(row.upper>0&&row.lower<0,'Wing disconnected at '+x);
   const tx=4*(Math.floor(y*2)*1440+2*x);
   assert.ok(m.pixels[tx+3]>=105,'Translucent wing root at '+x);
 }
 return [mid,probe(m,bp,310,y),probe(m,bp,360,env.Hull.Y(p,33)),probe(m,bp,360,env.Hull.Y(p,84))]
}
const outline=stroke([[360,30],[313,108],[313,174],[172,224],[172,267],[313,306],[313,377],[275,426],[315,446],[360,450]]);
blank();add(outline);
const base=read(),narrow=read(),wide=read();
for(let i=19;i<=82;i++){
 const f=Math.min(1,(i-19)/5,(82-i)/5);
 for(const [p,r,u,d] of [[narrow,17,13,10],[wide,86,57,43]]){
   p.left[i]=p.right[i]=Math.round((1-f)*base.left[i]+f*r);
   p.up[i]=Math.round((1-f)*base.up[i]+f*u);
   p.down[i]=Math.round((1-f)*base.down[i]+f*d)
 }
}
narrow.fin.fill(0);narrow.glass.fill(0);
wide.fin=wide.fin.map((_,i)=>Math.max(0,90-8*Math.abs(i-84)));
wide.glass=wide.glass.map((_,i)=>Math.max(0,42-3*Math.abs(i-33)));
for(const [detail,polish] of [[128,false],[128,true],[188,true],[188,false]]){
 add(narrow);const a=test(narrow,detail,polish);
 add(wide);const b=test(wide,detail,polish);
 assert.ok(b[0].upper-a[0].upper>34&&b[1].upper-a[1].upper>23,'Side shape did not change');
 assert.ok(b[2].upper-a[2].upper>55,'Canopy was not raised');
 assert.ok(b[3].upper-a[3].upper>60,'Fin was not raised');
 $('#undo').onclick();assert.deepEqual(read(),narrow);
 $('#redo').onclick();assert.deepEqual(read(),wide)
}
// Adding wings over a drawn fuselage must not change its cross section.
blank();add(stroke([[360,24],[330,100],[328,365],[345,445],[360,450]]));
const body=read();
const wing=stroke([[330,170],[164,222],[170,274],[330,304]]);
add(wing);
assert.deepEqual(read(),body);
const pen=stroke([[338,107],[329,162],[318,211],[328,275],[332,365]]);
const edit=env.Hull.fromLine(pen,run('visibleActions()'),run('blueprint'));
assert.ok(edit&&edit.left[42]>body.left[42],'Direct central redraw should be recognized');
blank();const fresh=env.Hull.blank(2);
add(fresh);add(wing);
const slim=read();slim.left.fill(12);slim.right.fill(12);add(slim);
test(slim,128,true);
const one=read();one.left.fill(70);one.right.fill(12);one.twins=true;add(one);
const m=env.makePlane(128,true),bp=run('blueprint'),y=env.Hull.Y(one,52);
assert.ok(probe(m,bp,314,y).upper>probe(m,bp,406,y).upper+9);
assert.ok(env.alloyMesh(m).data.every(Number.isFinite));
console.log('Fuselage passed: direct redraw, body first, wing roots, side sections, asymmetric shoulders, canopy and fins, Undo and Redo.');
