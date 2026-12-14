'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8');
const noop=()=>{};
let next,box,shared,ended=false;
function element(){
 return {classList:{add:noop,remove:noop},style:{},getContext:()=>({}),firstChild:{},children:[],
   append(node){this.children.push(node)},isConnected:true,captureStream:()=>({getTracks:()=>[{stop:()=>ended=true}]})}
}
class Recorder{
 static isTypeSupported(type){return type.startsWith('video/mp4')}
 start(){this.state='recording'}
 stop(){this.state='inactive';this.ondataavailable({data:new Blob(['frame'])});this.onstop()}
}
const env=vm.createContext({$:element,document:{createElement:element},read:()=>true,save:noop,
 clamp:(n,a,b)=>Math.min(Math.max(n,a),b),MediaRecorder:Recorder,File,
 requestAnimationFrame:fn=>{next=fn},cancelAnimationFrame:noop,
 navigator:{share:data=>{shared=data},canShare:()=>true}});
const cam=vm.runInContext(read('killcam')+'\nKillCam',env);
vm.runInContext(read('highlight-share'),env);
const planes=[0,1].map(id=>({id,life:1,x:0,y:0,z:id*100,yaw:0,roll:0,pitch:0,name:'Test'}));
const world={planes,player:planes[0],bullets:[],winner:null,events:[],flightModel:()=>({})};
for(let i=0;i<50;i++){world.time=i/25;cam.update(world,noop)}
world.events=[{type:'kill',actor:1,target:0}];cam.update(world,noop);
assert.equal(cam.exportClip(),null);
world.events=[{type:'kill',actor:0,target:1}];world.time=2;cam.update(world,noop);
world.events=[];world.winner=1;cam.update(world,noop);
const sample=cam.exportClip();
assert.equal(sample(0).target,1);assert(sample(0).impact<0);assert(sample(3.5).impact>0);
let frames=0;
env.HighlightShare.prepare(sample,()=>frames++,{before:e=>box=e,closest:()=>true});
for(let i=0;i<=108;i++)next(i*1000/30);
assert(ended&&frames===109);assert(!shared);assert.equal(box.children.length,2);
box.children[0].onclick();assert.equal(shared.files[0].type,'video/mp4');
cam.newMatch();assert.equal(cam.exportClip(),null);
console.log('Highlight selection, slow motion, result retention, simulated encoder, tap-only share and reset passed.');
