// node tests/airframe.cjs from the checkout root. Uses the same canvas
// dependency as tests/sketches.cjs. Check freehand and built-in silhouettes.
'use strict';
const fs=require('fs'),vm=require('vm'),{createCanvas,Path2D,loadImage}=require('@napi-rs/canvas');
(async()=>{
 const root=require('node:path').resolve(__dirname, '..')+'/';
 const interceptor=await loadImage(root+'interceptor.png');
 const outline=[[360,21],[351,41],[326,132],[317,168],[318,225],[313,235],[212,321],[165,358],[188,353],[259,322],[326,284],[326,329],[293,354],[251,387],[250,416],[270,415],[354,410],[360,410]];
 const stroke=(pts,t='body')=>({pts,t,col:2,w:13,m:true});
 const design=[{t:'clear'},stroke(outline),stroke([[216,310],[211,267],[221,261],[231,304]],'gun'),stroke([[265,269],[260,231],[275,228],[282,257]],'gun'),stroke([[326,412],[321,445],[345,447],[349,412]],'engine')];
 const env={Math,Path2D,console,ink:'#213238',document:{createElement(){return createCanvas(10,10)}},blueprint:{x0:149,y0:5,x1:571,y1:496,guns:[],active:{engine:[[341,458],[379,458]]}},starterColor:()=>2,visibleActions:()=>[{t:'starter',jet:true,c:2}],clamp:(a,b,c)=>Math.max(b,Math.min(c,a)),interceptor,drawVista:{light:()=>[-.551,.195,.811]}};
 vm.createContext(env);
 for(const f of ['builder','plane','greenjet','finish','alloy','aircraft']){
   let src=fs.readFileSync(root+f+'.js','utf8');
   if(f==='greenjet')src=src.replace(/const interceptor=new Image\(\);[\s\S]*?function paintGreenJet/,'function paintGreenJet');
   if(f==='builder')src=src.slice(src.indexOf('const designCuts='),src.indexOf('function paintDesign('))+src.slice(src.indexOf('function parts('),src.indexOf('function renderStroke('));
   vm.runInContext(src,env)
 }

 const assert=require('node:assert/strict');
 const colors=[0,1,2,3,4,5], variants=[];
 for(const col of colors)variants.push([design.map(f=>({...f,col})),[158,14,562,454],[[321,445],[399,445]]]);
 variants.push([[{t:'starter',c:5}],[75,37,644,448],[]]);
 variants.push([[{t:'starter',jet:true,c:2}],[150,5,569,496],[[341,458],[379,458]]]);
 variants.push([[{t:'clear'},stroke([[360,32],[360,421]])],[350,25,370,426],[]]);
 variants.push([[{t:'clear'},stroke([[290,209],[358,211],[359,210]])],[284,202,436,218],[]]);
 variants.push([[{t:'clear'},stroke([[22,470],[254,118],[261,423]])],[14,112,706,476],[[251,421]]]);
 variants.push([[...design,{...stroke([[340,111],[350,223]],'erase'),w:28}],[158,14,562,454],[]]);
 let total=0,peak=0;
 for(const [list,[x0,y0,x1,y1],engine] of variants){
   env.visibleActions=()=>list;env.blueprint={x0,y0,x1,y1,guns:[],active:{engine}};
   for(const polish of [true,false]){
     const b=JSON.stringify(env.blueprint),l=JSON.stringify(list);
     const model=env.makePlane(128,polish);
     assert.equal(JSON.stringify(env.blueprint),b);
     assert.equal(JSON.stringify(list),l);
     assert(model.v.length>0);
     assert(model.v.every(Number.isFinite));
     assert(model.tri.every((v,i)=>i%4===3?v>=0&&v<=0xffffff:v>=0&&v<model.v.length/6));
     assert(model.pipes.length===engine.length);
     if(polish){
       const mesh=env.alloyMesh(model);assert(mesh.data.every(Number.isFinite));
       peak=Math.max(peak,mesh.data.length/12);
     }
     total++;
   }
 }
 console.log('Finite render vertices and triangles, intact drawing and blueprint, engines match',total,'models. Max vertices',peak);
})();
