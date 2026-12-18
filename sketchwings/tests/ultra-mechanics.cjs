'use strict';
// Run in a separate Node process with @napi-rs/canvas installed.
const fs=require('fs'),vm=require('vm'),{createCanvas,Path2D}=require('@napi-rs/canvas');
process.chdir(require('node:path').join(__dirname,'..'));
Object.assign(global,{Image:require('@napi-rs/canvas').Image,Path2D,document:{createElement:()=>createCanvas(720,500),getElementById:()=>null},read:(k,d)=>d,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),applyCut(){},paintDesign(c,list){for(const a of list)renderStroke(c,a)},board:null,openHull:new WeakSet(),ink:"#111",modelCuts:new WeakMap(),designCuts:new WeakMap(),parts:a=>a.pts?[a.pts]:[],starterColor:l=>l[0].c,mctx:createCanvas(360,250).getContext('2d')});mctx.scale(.5,.5)
for(let path of ['missiles','plane','greenjet','hull','hull-detail','finish','ultra/aircraft','ultra/alloy','dynamics','builder']){
let code=fs.readFileSync(path+'.js','utf8');
if(path==='builder')code=fs.readFileSync('chalk.js','utf8').split('\n')[2]+'\n'+code.slice(code.indexOf('function parts('),code.indexOf('function preview('))+code.slice(code.indexOf('function analyze('),code.indexOf('function position('))
vm.runInThisContext(code,{filename:path})
}
function build(jet=true,detail=188,ultra=true){
let l=[{t:'starter',c:jet?2:0,jet}],board=createCanvas(720,500);(jet?paintGreenJet:paintStarter)(board.getContext('2d'),l[0].c,true);
let bp=analyze(l,true,board);return makePlane(detail,true,l,bp,ultra)}
async function run(){
await interceptor.decode();
const m=build();
const assert=require('node:assert/strict'),hash=x=>require('crypto').createHash('sha256').update(Buffer.from(x.buffer)).digest('hex').slice(0,16);

const list=[m,build(true,152),build(true,268),build(false,188),build(true,128,false)];
for(const width of [45,138,278]){
 const strokes=[{t:'body',w:width===45?23:53,pts:[[360,50],[360,280],[360,433]],col:3},{t:'wing',w:33,pts:[[360,140],[360-width,290],[360,320],[360,140]],m:true,col:3},{t:'engine',w:11,pts:[[350,370],[350,423]],col:2}];
 const c=document.createElement('canvas');for(const a of strokes)renderStroke(c.getContext('2d'),a);
 const bp=analyze(strokes,false,c);
 list.push(makePlane(152,true,strokes,bp,true))
}
for(const model of list){
 const mesh=alloyMesh(model),stride=13;
 assert(mesh.data.every((x,i)=>i%stride===12||Number.isFinite(x)));
 assert(mesh.idx.every(i=>i<mesh.data.length/stride));
 const sizes=[hash(model.v),hash(model.tri.filter((x,i)=>i%4!==3)),model.ports,model.flightScale,Dynamics.profile(model)];
 assert(sizes[4].area>0);
 for(let mask=1;mask<8;mask++){
   let d=Dynamics.damaged(model,[mask&1?100:0,mask&2?100:0,mask&4?100:0]);
   assert(d.v.every(Number.isFinite));assert.equal(hash(model.v),sizes[0]);
 }
 if(model.rig&&model.jet)assert.deepEqual([...new Set(Array.from(model.rig.motion,x=>x&255))].sort((a,b)=>a-b),Array.from({length:14},(_,i)=>i));
 if(!model.ultra)assert.equal(model.rig,undefined)
}
global.drawVista={light:()=>[-.6,.0,.8]};
for(const model of [m,inspectionMesh(m,false),inspectionMesh(m,true),list[4]]){
 const mesh=alloyMesh(model),n=model.v.length/6,light=new Float32Array(n*2);
 softwareAlloy(model,basis(.2,-.3),basis(0),0,light);
 assert(light.every(Number.isFinite));
 for(let i=0;i<n;i++)for(let j=0;j<3;j++)assert.equal(model.normal[i*3+j],mesh.data[i*13+j+3]);
}
assert(inspectionMesh(m,true).tri.length>inspectionMesh(m,false).tri.length);
// Validate binding of geometry, animation and shadow passes without a window.
// Verify each physical rail, including both starboard slot IDs, and
// confirm an empty station changes exactly the corresponding image region.
global.drawVista={light:()=>[-.6,0,.8]};
const gpuDraw=AlloyRenderer.draw;AlloyRenderer.draw=()=>null;
const cpuRenderer=new PlaneRenderer(),ctx=createCanvas(740,740).getContext('2d');
document.querySelector=()=>({});
for(const model of [m,list[4]]){
 assert.equal(model.racks.rails.length,4);
 assert.equal(model.racks.guns.length,2);
 const ids=new Set(Array.from((model.rig||model.weaponRig).motion).filter(x=>(x&255)===11).map(x=>((x>>8)&255)/6));
 assert.deepEqual([...ids],[0,1,2,3]);
 const paint=(slot,travel)=>{
   ctx.clearRect(0,0,740,740);
   cpuRenderer.render(ctx,model,370,370,560,basis(0,Math.PI/2),0,false,true,{slot,travel});
   return ctx.getImageData(0,0,740,740).data
 };
 const full=paint(-1,0);
 for(let slot=0;slot<4;slot++){
   const empty=paint(slot,99),[x,y]=model.racks.rails[slot];
   const at=370+x*560/24*78/(78+y);
   let changed=0;
   for(let i=0;i<full.length;i+=4)if(full[i]!==empty[i]){
     assert(Math.abs((i/4)%740-at)<18);changed++
   }
   assert(changed>35);
   assert.equal(hash(paint(-1,0)),hash(full))
 }
}
const stock=Ordnance.round(Missiles.current,false),custom=Ordnance.round(Missiles.bot({style:'spire'},1),false);
assert.notDeepEqual(stock.verts,custom.verts);
assert.equal(Ordnance.view(Missiles.current,.45),Ordnance.view(Missiles.current,.45));
console.log('Standard and Ultra release and restore all four stations independently. Custom geometry and view cache passed.');
AlloyRenderer.draw=gpuDraw;
const calls=[],gl=new Proxy({
 FRAMEBUFFER_COMPLETE:1,COMPILE_STATUS:2,LINK_STATUS:3,
 checkFramebufferStatus:()=>1,getProgramParameter:()=>true,getShaderParameter:()=>true,
 isContextLost:()=>false,getUniformLocation:(_,name)=>name,
 drawElements:(mode,n)=>calls.push(['draw',n]),uniform4f:(key,...v)=>calls.push([key,...v]),
 bufferData:(k,b)=>calls.push(['upload',b.byteLength])
},{get:(o,k)=>k in o?o[k]:(()=>({}))});
global.drawVista={};
document.createElement=()=>({getContext:()=>gl,addEventListener(){}});
const craft={roll:.85,pitch:.2,braking:false,life:1,deckLaunch:0,y:15,parts:[0,0,0,0],missileWait:0};
for(let i=0;i<4;i++){
 if(i===1)Object.assign(craft,{deckLaunch:null,braking:true,parts:[40,0,0,30],mount:2,missileWait:2});
 assert(AlloyRenderer.draw(m,basis(.2,-.3),512,false,0,basis(0),.2,.25*i,false,{airframe:craft}))
}
const values=name=>calls.filter(x=>x[0]===name);
assert.equal(values('upload').length,2);
assert.equal(values('draw').length,8);
for(const name of ['controls','systems','wear']){
 const rows=values(name);
 assert.equal(rows.length,8);
 for(let i=0;i<8;i+=2){
   assert.deepEqual(rows[i],rows[i+1]);
   assert(rows[i].slice(1).every(Number.isFinite))
 }
}
assert.equal(values('systems')[0][2],1);
assert(values('systems').at(-1)[2]<.01);
assert.equal(values('systems').at(-1)[3],1);
assert(values('controls').at(-1)[3]>.99);
console.log('Eight airframes, seven damage masks each, retained buffers and matching shadow controls passed.');

}
run().catch(e=>{console.error(e);process.exitCode=1});
