// node tests/finish.cjs — exercise the production freehand finish without the UI.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require.resolve('../finish.js'),'utf8');
const flightStyle=vm.runInNewContext(source+'\n;flightStyle',{
  clamp:(n,a,b)=>Math.max(a,Math.min(n,b))
},{filename:'finish.js'});

// Coordinates run from -1 to 1 across the board and 0 to 1 nose to tail.
function jet(x,y){
  x=Math.abs(x);
  return x<Math.min(.19,y*.66) ||
    (y>.39+.33*x && y<.60+.15*x) ||
    (y>.76+.28*x && y<.97 && x<.54);
}
// One wing extends farther than the other. Its tip moves the bounding box,
// but the canopy should stay on the long, narrow part of the drawing.
function offset(x,y){
  x=Math.abs(x-.19);
  return x<Math.min(.16,.55*y+.01,.76*(1-y)+.01)||(y>.39+.25*x&&y<.64+.065*x);
}
function boxy(x,y){
  return Math.abs(x-.28)<.18||(y>.39+.22*Math.abs(x)&&y<.6+.10*Math.abs(x));
}
function sample(shape,w,h,detail,col){
  const gap=Math.max(w,h)/detail,nx=Math.ceil(w/gap)+4,ny=Math.ceil(h/gap)+4;
  const x0=360-w/2,y0=250-h/2,ox=x0-2*gap,oy=y0-2*gap;
  const guns=[[300,230],[420,230]];
  const bp={x0,y0,x1:x0+w,y1:y0+h,hp:54,speed:102,rate:3.6,guns,
    active:{gun:guns,engine:[[340,435],[380,435]],armor:[],rapid:[]}};
  const grid=new Uint8Array(nx*ny);
  for(let j=2;j<ny-2;j++)for(let i=2;i<nx-2;i++){
    grid[j*nx+i]=shape((2*i+1-nx)/(nx-4),(j-1.5)/(ny-4));
  }
  const before=structuredClone(bp),outline=grid.slice();
  const args=[grid,nx,ny,ox,oy,gap,bp,col];
  const style=flightStyle(...args);
  let total=0,diff=0,count=0;
  if(shape===jet||shape===offset||shape===boxy){
    assert.ok(style?.seat,'A complete plane should get a cockpit');
    const axis=360+w*(shape===offset ? .095 : shape===boxy ? .14 : 0);
    assert.ok(Math.abs(style.axis-axis)<gap*2,'The inferred spine missed the body');
    const {seat,badges,fins}=style;
    const onPlane=(x,y)=>grid[Math.floor((x-ox)/gap)+nx*Math.floor((y-oy)/gap)]===1;
    assert.ok(seat.rx>0&&seat.ry>0&&onPlane(seat.x,seat.y));
    for(let k=0;k<24;k++){
      const t=k*Math.PI/12;
      assert.ok(onPlane(seat.x+seat.rx*Math.cos(t),seat.y+seat.ry*Math.sin(t)),'Glass extends beyond the sketch');
    }
    assert.ok(fins.length&&fins.every(f=>onPlane(f.x,f.y)));
    assert.ok(badges.some(b=>b.x<axis)&&badges.some(b=>b.x>axis));
    assert.ok(badges.every(b=>b.r>0&&onPlane(b.x,b.y)));
  }
  if(style!==null){
    const again=flightStyle(...args);
    for(let j=2;j<ny-2;j+=2)for(let i=2;i<nx-2;i+=2){
      if(!grid[j*nx+i])continue;
      const x=ox+(i+.5)*gap,y=oy+(j+.5)*gap;
      // Exercise thin edges and thick sections, including the coordinates
      // sampled just beyond a vertex to compute shading.
      for(const [dx,d] of [[-.57,.2],[.57,.2],[0,4]]){
        const a=style.height(x+dx*gap,y,d);
        assert.ok(Number.isFinite(a)&&a>=0,'Invalid height at '+[i,j,detail,col]);
        if(dx)continue;
        assert.equal(a,again.height(x,y,d),'Reopening the same drawing changed its shape');
        if(shape===jet)diff+=Math.abs(a-style.height(720-x,y,d));
        total+=a;count++;
      }
    }
  }
  assert.deepEqual(grid,outline,'Finishing changed the outline');
  assert.deepEqual(bp,before,'Finishing changed the drawing stats or part locations');
  if(shape===jet){
    assert.ok(total>0 && diff/total<.08,'A mirrored drawing should have balanced left and right surfaces');
    return total/count;
  }
}
for(let col=0;col<6;col++){
  const battle=sample(jet,408,408,128,col),preview=sample(jet,408,408,188,col);
  assert.ok(Math.abs(battle-preview)/preview<.2,'Changing detail changed the overall profile');
}
for(const detail of [102,128,150,188]){
  sample(offset,381,408,detail,2);
  sample(boxy,381,422,detail,2);
}
// Off-centre cutout, loose chalk specks, thin line and a blank grid may
// legitimately use the original finish. They must still be safe to process.
sample((x,y)=>jet(x,y)&&!(x<-.08&&y<.58),305,448,102,2);
sample((x,y)=>Math.abs(x)>.92&&y>.83,680,29,150,1);
sample(()=>true,8,436,102,5);
sample(()=>false,8,8,102,3);
console.log('Finish passed · six colors, mirror balance, battle and preview, unusual outlines and unchanged stats');
