// Run with Node and @napi-rs/canvas. Exercise the actual paint code.
const {createCanvas}=require('@napi-rs/canvas'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
global.document={createElement:()=>createCanvas(1,1)};
require('../naval.js');require('../sea-roles.js');require('../chart.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
for(let i=0;i<5;i++)assert.deepEqual(NavalFleet.structureIssues(i),[]);
let runs=0;
for(const [W,H] of [[1366,768],[390,844],[667,320]]){
 const c=createCanvas(W,H),g=c.getContext('2d'),r=Math.min(51,W*.12,H*.12),cx=W-r-16,cy=H*.30+r+10;
 const text=[],arcs=[],saveText=g.fillText.bind(g),arc=g.arc.bind(g);
 g.fillText=(s,x,y)=>{text.push([s,x,y]);saveText(s,x,y)};
 g.arc=(x,y,r,...args)=>{if(r===3)arcs.push([x,y]);arc(x,y,r,...args)};
 const original=FlightChart.frame(W,H);
 for(const sub of [true,false])for(const degrees of [0,90,180,270,-90,359.9]){
   const yaw=degrees*Math.PI/180;
   const v={sub,mobile:true,x:260,z:40,y:0,hp:100,team:0,yaw,speed:-4};
   const foe={...v,x:v.x+600* Math.sin(yaw),z:v.z+600*Math.cos(yaw),team:1};
   const w={time:2,seaChart:drawCoast.chart(),fleet:{ships:sub?[]:[v,foe],subs:sub?[v,foe]:[],torpedoes:[]},planes:[]};
   text.length=arcs.length=0;g.clearRect(0,0,W,H);
   SeaRoles.sonar(g,w,v,W,H,true,0,yaw+Math.PI/2);
   const north=text.find(x=>x[0]==='N');
   assert(Math.abs(north[1]+Math.sin(yaw)*(r+3))<.01);
   assert(Math.abs(north[2]+Math.cos(yaw)*(r+3)-.3)<.01);
   assert.equal(text.at(-1)[0],String((Math.round(degrees)+360)%360).padStart(3,'0')+'°');
   assert.equal(arcs.length,1);assert(Math.abs(arcs[0][0])<.001&&arcs[0][1]<-10);
   assert(g.getImageData(Math.floor(cx),Math.floor(cy)-2,1,1).data[0]>240);
   assert.equal(g.getTransform().e,0);assert.equal(g.globalAlpha,1);
   assert.deepEqual(FlightChart.frame(W,H),original);runs++;
   if(process.env.SEA_SAMPLE&&W===1366&&degrees===90&&sub)fs.writeFileSync(process.env.SEA_SAMPLE,c.toBuffer('image/png'))
 }
}
console.log(runs,'ship and submarine navigation views passed');
