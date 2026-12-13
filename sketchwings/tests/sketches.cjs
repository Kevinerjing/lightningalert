// node tests/sketches.cjs   (uses @napi-rs/canvas@0.1.100 like collection.cjs)
'use strict';
const assert = require('node:assert/strict');
const {createCanvas} = require('@napi-rs/canvas');
const random = Math.random;
let seed = 220712;
Math.random = () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 2**32;
require('../chalkpilots.js');

const rosters = 64;
const styles = new Set(), repeats = [], within = [];
const art = createCanvas(144,144).getContext('2d');
const top = createCanvas(48,48).getContext('2d');
function check(d,i) {
  assert.equal(d.id, i);
  assert.equal(d.team, i > 4 ? 1 : 0);
  assert.ok(d.name.trim() && d.style.trim());
  for (const [key,min,max] of [['hp',78,122],['speed',96,130],['agility',1.2,1.78],['rate',3.5,6.4]]) {
    assert.ok(d[key]>=min && d[key]<=max, d.style+' '+key+'='+d[key]);
  }
  assert.ok(d.width>0 && d.depth>0 && d.normalizer>0);
  assert.ok(d.ports.length && d.ports.length<=6 && d.ports.every(a=>a.every(Number.isFinite)));
  assert.ok(d.engines.length && d.engines.length<=6 && d.engines.every(Number.isFinite));
  for (const {v,xy,faces} of [d.full,d.small]) {
    assert.ok(v.length>0 && v.length%3===0 && v.every(Number.isFinite));
    assert.equal(xy.length,v.length);
    assert.ok(faces.length && faces.every(f=>f.ix.length>=3 && f.ix.every(j=>
      Number.isInteger(j) && j>=0 && j%3===0 && j+2<v.length)));
  }
  // Project into the same bounds used by the roster thumbnail and the chalkboard.
  let length = 0;
  const scale = Math.min(625/(d.width+1),450/(d.depth+2.3));
  for (const s of d.strokes) {
    assert.equal(s.at,length);
    assert.ok(s.len>0 && s.len===s.line.length-1 && s.weight>0);
    length+=s.len;
    for (const [x,y] of s.line) {
      const dx=Math.abs(x),dy=Math.abs(y+d.center-.49);
      assert.ok(dx<(d.width+3)/2 && dy<(d.depth+4.5)/2, d.style+' exceeds its card');
      assert.ok(dx*scale<354 && dy*scale<244,d.style+' clips on the drawing board');
    }
  }
  assert.ok(length>0 && length===d.length);
}
function replay(d) {
  function frame(t) {
    art.clearRect(0,0,144,144);
    ChalkPilots.draw(art,d,144,144,t);
    return art.getImageData(0,0,144,144).data;
  }
  const sketch=frame(1),partial=frame(.47);
  assert.ok(sketch.some(Boolean) && partial.some(Boolean));
  assert.notDeepEqual(sketch,partial);
  assert.deepEqual(frame(1),sketch);
  assert.deepEqual(frame(.47),partial);
}
// Normalize the in-flight mesh to the same span. Color, labels, chalk flecks and
// interior markings cannot make two identical outlines look different here.
function silhouette(d) {
  const {v,faces}=d.small;
  top.clearRect(0,0,48,48);
  top.save();top.translate(24,24);top.scale(d.normalizer*1.8,-d.normalizer*1.8);
  for (const {ix} of faces) {
    top.beginPath();
    for (const j of ix) top.lineTo(v[j],v[j+2]);
    top.closePath();top.fill();
  }
  top.restore();
  const pixels=top.getImageData(0,0,48,48).data, mask=new Uint8Array(48*48);
  for (let i=0;i<mask.length;i++) mask[i]=pixels[i*4+3]>=86;
  const area=mask.reduce((a,b)=>a+b,0);
  assert.ok(area>100 && area<48*48*.76,d.style+' has an implausible footprint');
  return mask;
}
function overlap(a,b) {
  let intersection=0,union=0;
  for (let k=0;k<a.length;k++) {intersection+=a[k]&b[k];union+=a[k]|b[k]}
  return intersection/union;
}
let previous=[];
try {
  for (let r=0;r<rosters;r++) {
    const roster=ChalkPilots.roll().slice(1), shapes=[];
    assert.equal(roster.length,9);
    assert.equal(new Set(roster.map(d=>d.name)).size,9);
    assert.equal(new Set(roster.map(d=>d.style)).size,9);
    for (const [i,d] of roster.entries()) {
      check(d,i+1);
      styles.add(d.style);
      if (r<3) replay(d);
      const mask=silhouette(d);
      for (const other of shapes) within.push(overlap(mask,other));
      if (r) repeats.push(Math.max(...previous.map(other=>overlap(mask,other))));
      shapes.push(mask);
    }
    previous=shapes;
  }
} finally { Math.random=random }
const repeated=repeats.filter(v=>v>.8).length/repeats.length;
const median=repeats.sort((a,b)=>a-b)[repeats.length>>1];
console.log(rosters*9+' planes, '+styles.size+' names. Closest prior-roster silhouette, median '+median.toFixed(3)+
  ', above 80% overlap '+(100*repeated).toFixed(1)+'%. Highest same-roster overlap '+Math.max(...within).toFixed(3));
assert.ok(Math.max(...within)<.985,'Near-identical outlines in one team lineup');
// Old fixed nine profiles gave 84% near-repeats with this seed. Require a
// majority of planes to have different outlines across the tested redraws.
assert.ok(repeated<.5,'Too many silhouettes repeated across consecutive rosters');
assert.ok(styles.size>9,'Redraw keeps recycling the same list of plane names');

// Exercise both ways a player gets new pilots, including the reduced records
// carried across reloads. The signature doodle should stay on the same wing.
seed=392;
Math.random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32;
try {
 let roster=ChalkPilots.roll(),peak=0,sum=0,individual=0;
 for(let r=0;r<16;r++){
   const last=JSON.parse(JSON.stringify(roster.map(d=>d&&({id:d.id,style:d.style,wingprint:d.wingprint}))));
   const styles=last.slice(1).map(d=>d.style);
   roster=ChalkPilots.roll(last);
   const nextNames=roster.slice(1).map(d=>d.style);
   assert.equal(new Set([...styles,...nextNames]).size,18);
   for(let i=1;i<=9;i++){
     const prior=roster[i],old=roster.map(d=>d&&JSON.stringify([d.style,d.wingprint,d.length,d.hp,d.speed]));
     const next=ChalkPilots.fresh(i,roster);
     assert.deepEqual(roster.map(d=>d&&JSON.stringify([d.style,d.wingprint,d.length,d.hp,d.speed])),old);
     assert.equal(next.name,prior.name);assert.ok(!roster.some(d=>d?.style===next.style));
     assert.notDeepEqual(next.wingprint,prior.wingprint);
     check(next,i);
     const signature=d=>d.strokes.filter(s=>s.tint===2).map(s=>Math.sign(s.line[0][0]));
     assert.ok(signature(next).length>=2);
     assert.deepEqual(signature(next),signature(prior));
     assert.ok(next.speed>=106&&next.speed<=121&&next.hp>=89&&next.hp<=110);
     assert.ok(next.agility>=1.39&&next.agility<=1.6&&next.rate>=4.17&&next.rate<=4.9);
     const similarity=overlap(silhouette(prior),silhouette(next));
     peak=Math.max(peak,similarity);sum+=similarity;individual++;
     roster[i]=next;
   }
 }
 console.log(individual+' individual redraws. Mean overlap '+(sum/individual).toFixed(3)+', peak '+peak.toFixed(3));
 assert.ok(peak<.89);
} finally { Math.random=random }
