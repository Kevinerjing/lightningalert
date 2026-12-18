// No GPU required. Exercise the client-only surface layer and its fallbacks.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const run=f=>vm.runInThisContext(fs.readFileSync(require.resolve('../'+f+'.js'),'utf8'));
const ops=[];
const g={drawImage(){ops.push(1)},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(96*96*4)}},save(){},restore(){},beginPath(){},ellipse(){},arc(){},fill(){ops.push(1)},fillRect(){ops.push(1)},closePath(){},moveTo(){},lineTo(){},createLinearGradient(){return {addColorStop(){}}}};
global.document={createElement(){return {getContext(type){return type==='2d'?g:null}}}};
global.NavalFleet={pos:s=>s,types:[{length:70,width:12}]};
run('ocean');
const sea=CinematicOcean,cam={x:0,y:14,z:-120,f:450,yaw:0,pitch:-.2};
assert.equal(sea.enabled,false);
sea.enabled=true;
assert.equal(sea.draw(g,cam,400,300,0,0,[0,1,0]),false);
assert.equal(sea.backend,'Canvas');
const ship={x:0,z:0,yaw:0,speed:14,hp:100,type:0};
const sub={...ship,sub:true,y:-15};
function frame(fleet,t){
 const before=JSON.stringify(fleet);ops.length=0;
 sea.wakes(g,cam,t,fleet,400,300);
 assert.equal(JSON.stringify(fleet),before);
 return ops.length
}
assert.equal(frame({ships:[],subs:[sub]},0),0);
sub.y=-2;assert(frame({ships:[],subs:[sub]},1)>0);
const fleet={ships:[ship]};
for(let i=0;i<120;i++){
 ship.speed=i<60?14:-8;ship.yaw=i*.025;ship.z+=ship.speed*.1;
 assert(frame(fleet,i*.1)>0);assert(ops.length<=484)
}
ship.speed=0;assert.equal(frame(fleet,20),0);
ship.hp=0;assert.equal(frame(fleet,21),0);
sea.underwater(g,800,600,2,30,cam);assert(ops.length>70);
sea.enabled=false;
console.log('Cinematic fallback, surface visibility, reverse wakes, bounded history, particles and fleet immutability passed');
