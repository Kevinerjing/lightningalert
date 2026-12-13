// Run with node tests/chart.cjs. Draw with the real terrain and flight chart.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const context=vm.createContext({document:{createElement:()=>createCanvas(1,1)},read:(_,v)=>v});
for(const file of ['coast','dogfight','courses','chart']){
  vm.runInContext(fs.readFileSync(require.resolve('../'+file+'.js'),'utf8'),context,{filename:file+'.js'});
}
const {FlightChart:chart,Dogfight,Course,drawCoast}=context;
const coast=drawCoast.chart();
assert(coast.height.some(v=>v>30)&&coast.lights.length>0);
assert.strictEqual(drawCoast.chart(),coast,'Share the existing terrain bake');
const c=createCanvas(420,420),g=c.getContext('2d'),sim=new Dogfight();
const p=sim.player,q=sim.planes[5];
const draw=(id=0,course=null)=>{
  g.clearRect(0,0,420,420);chart.draw(g,210,210,92,sim,course,id,null,false)
};
const at=(x,y)=>Array.from(g.getImageData(210+x,210+y,1,1).data);
const red=(x,y)=>{const [r,g,b]=at(x,y);return r>205&&g<169&&b<154};
for(const plane of sim.planes)if(plane.id)plane.dead=plane!==q;
Object.assign(p,{x:0,z:0,yaw:0});
Object.assign(q,{x:0,z:400});
assert(!chart.contains(210,210));
draw();
assert(chart.contains(210,210)&&!chart.contains(210,12));
assert(!chart.tap(10,5));
assert(red(0,-40)&&!red(-40,0));
p.yaw=Math.PI*.5;draw();assert(red(-40,0)&&!red(0,-40));
p.yaw=Math.PI;draw();assert(red(0,40)&&!red(-40,0));
q.dead=true;draw();assert(!red(0,40));
// The west lighthouse is on land in both palettes. The origin is open water.
p.yaw=0;draw();
const [x,,z]=coast.lights[0],a=at(Math.round(x*.1),Math.round(-z*.1)),b=at(6,6);
assert(a[1]>b[1]+20,'Land should be lighter than the surrounding water');
draw(1);
assert.notDeepEqual(at(Math.round(x*.1),Math.round(-z*.1)),a,'The fjord uses its own chart');
const sizes=[[320,618],[375,812],[414,896],[667,375],[768,1024],[1024,768],[1280,720],[1600,900]];
for(const [w,h] of sizes){
  const local=chart.frame(w,h);
  assert(chart.tap(210,210));
  const full=chart.frame(w,h);
  assert(full.r>local.r);
  assert(full.x-full.r>=12&&full.y+full.r<h-11&&full.y-full.r>156);
  assert(!chart.toggle());
}
const training=new Course(0,p);draw(0,training);
assert(chart.toggle());draw(1,training);
assert(at(0,0)[0]>190&&at(-130,0)[3]===0);
assert.deepEqual([g.getTransform().a,g.getTransform().d,g.getTransform().e,g.getTransform().f],[1,1,0,0]);
console.log('Flight chart passed. Terrain, heading, markers, both maps, courses, tap/resize, phone, tablet and desktop.');
