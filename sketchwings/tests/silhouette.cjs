// node tests/silhouette.cjs   (same canvas dependency as airframe.cjs)
// Cut across the 3D triangles in drawing coordinates. Comparing the printed
// texture alone would miss any shape that changed after UVs were assigned.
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

// Join the pencil samples with the same six-unit maximum spacing as addPoints.
function outline(nose,{body=48,wing=175,tail=95,asym=false}={}){
  const half=(w,t)=>{
    const front=nose==='round'?Array.from({length:16},(_,i)=>{
      const theta=i*Math.PI/30;
      return [360-body*Math.sin(theta),32+body*(1-Math.cos(theta))];
    }):[[360,32],[360-body,nose==='sharp'?135:32]];
    return [...front,[360-body,180],[360-w,233],[360-w,276],[360-body,299],
      [360-body,360],[360-t,398],[360-t,430],[360-body,430],[360-body,459],[360,459]];
  };
  const line=half(wing,tail);
  if(asym)line.push(...half(wing-65,tail+41).reverse().slice(1).map(([x,y])=>[720-x,y]));
  const pts=[line[0]];
  for(let i=1;i<line.length;i++){
    const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y;
    const steps=Math.ceil(Math.hypot(dx,dy)/6);
    for(let j=1;j<=steps;j++)pts.push([Math.round(x+dx*j/steps),Math.round(y+dy*j/steps)]);
  }
  return {t:'body',pts,col:2,w:13,m:!asym};
}

const rows={nose:42,body:155,wing:255,waist:330,tail:415};
function chalkEdges(y){
  const pixels=$('#design').getContext('2d').getImageData(0,2*y,1440,1).data;
  const xs=[];
  for(let i=0;i<1440;i++)if(pixels[i*4+3]>80)xs.push((i+.5)/2);
  assert(xs.length,'Missing drawing at y='+y);
  return [xs[0],xs.at(-1)];
}
function section({v,tri},bp,y){
  const scale=Math.max(bp.x1-bp.x0,bp.y1-bp.y0)/24;
  const mid=(bp.x1+bp.x0)/2,z=((bp.y1+bp.y0)/2-y)/scale;
  let left=Infinity,right=-Infinity,solid=false;
  for(let f=0;f<tri.length;f+=4){
    let a=tri[f+2]*6,lo=Infinity,hi=-Infinity;
    for(let j=0;j<3;j++){
      const b=tri[f+j]*6;
      if((v[a+2]<z)!==(v[b+2]<z)){
        const t=(z-v[a+2])/(v[b+2]-v[a+2]);
        const x=mid+scale*(v[a]+t*(v[b]-v[a]));
        lo=Math.min(lo,x);hi=Math.max(hi,x);
      }
      a=b;
    }
    left=Math.min(left,lo);right=Math.max(right,hi);
    if(lo<=360&&hi>=360)solid=true;
  }
  assert(solid,'Closed outline must have a solid center at y='+y);
  return [left,right];
}

const checks=[],width=([l,r])=>Math.round(r-l),summary=[];
const cases=[['point','sharp'],['round','round'],['flat','square'],
  ['thin flat','square',{body:17}],['slim','sharp',{body:27,wing:134,tail:70}],
  ['wide','square',{body:69,wing:210,tail:141}],
  ['unequal','round',{asym:true}]];
for(const [name,nose,params] of cases){
  env.stroke=outline(nose,params);
  run("commit({t:'clear'});stroke.t=recognize(stroke,blueprint);commit(stroke)");
  const bp=run('blueprint'),before=run('JSON.stringify([blueprint,visibleActions()])');
  const ink=Object.fromEntries(Object.entries(rows).map(([part,y])=>[part,chalkEdges(y)]));
  const result={name,drawn:width(ink.nose)};
  for(const detail of [128,188])for(const polished of [false,true]){
    const model=env.makePlane(detail,polished),mode=(polished?'polished':'original')+detail;
    assert.equal(before,run('JSON.stringify([blueprint,visibleActions()])'));
    assert.equal(model.polished,polished);
    // Allow the difference between the chalk and metal brush radii plus
    // the grid sampling and rim smoothing at the current model resolution.
    const cell=Math.max(bp.x1-bp.x0,bp.y1-bp.y0)/detail;
    const tolerance=(env.stroke.w+6)/2-(env.stroke.w-1)/2+2*cell;
    const cuts={};
    for(const [part,y] of Object.entries(rows)){
      const edges=cuts[part]=section(model,bp,y);
      if(part==='nose')result[mode]=width(edges);
      for(const i of [0,1]){
        const error=Math.abs(edges[i]-ink[part][i]);
        if(error>tolerance)checks.push(name+' '+mode+' '+part+' '+['left','right'][i]+
          ': chalk '+ink[part][i].toFixed(1)+', mesh '+edges[i].toFixed(1)+', tolerance '+tolerance.toFixed(1));
      }
    }
    // Flat noses and straight sides have the same width from the tip to
    // the shoulders. The chalk radius cancels when comparing the two cuts.
    // Allow one cell per edge of each cut for bevel and grid placement.
    if(nose==='square'&&Math.abs(width(cuts.body)-width(cuts.nose))>4*cell){
      checks.push(name+' '+mode+' should stay square from nose to body, measured widths '+
        width(cuts.nose)+' vs '+width(cuts.body));
    }
  }
  summary.push(result);
}
console.table(summary);
assert.equal(checks.length,0,checks.join('\n'));
console.log('Whole-plane geometry passed for '+cases.length*4+' meshes across mirrored and asymmetric outlines.');
// Draw a complete outline using separate strokes, as on a phone or tablet.
// Joining the short tail segments must never create automatic extra parts.
const drawing=[[360,38],[340,43],[318,102],[320,174],[125,292],[140,323],[331,282],[330,362],[263,413],[265,446],[360,428]];
run("commit({t:'clear'})");
for(let i=1;i<drawing.length;i++){
  const a=drawing[i-1],b=drawing[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/6);
  env.part={t:'body',w:9,m:true,col:2,pts:Array.from({length:n+1},(_,k)=>a.map((q,j)=>Math.round(q+(b[j]-q)*k/n)))};
  assert.equal(run('part.t=recognize(part,blueprint);commit(part);part.t'),'body','Unexpected part at '+i);
}
assert.equal(run('openHull.has(blueprint)'),false,'contour is closed');
assert.equal(run('recognize({t:"body",w:9,m:true,col:2,pts:[[350,421],[350,455]]},blueprint)'),'engine');
const tips={point:[[318,113],[360,25],[402,113]],flat:[[318,113],[318,43],[402,43],[402,113]],round:[[318,113],[318,83],[324.5,57.5],[337,42],[360,33],[383,42],[395.5,57.5],[402,83],[402,113]]};
const caps={},wingWidth=[];
for(const [name,pts] of Object.entries(tips)){
 env.pts=pts;
 run('commit({t:"nose",w:3,m:false,col:2,pts})');
 const model=env.makePlane(128,true);
 caps[name]=width(section(model,run('blueprint'),52));
 wingWidth.push(width(section(model,run('blueprint'),255)));
 $('#undo').onclick();
 assert.equal(run('visibleActions().at(-1).t'),'body');
}
assert(Math.max(...wingWidth)-Math.min(...wingWidth)<8);assert(caps.flat>caps.round&&caps.round>caps.point);
console.log('10-stroke outline, detail detection and nose replacements passed',caps);
