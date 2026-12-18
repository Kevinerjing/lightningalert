const assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs');
for(const name of ['naval','sea-roles','dogfight'])require('../'+name+'.js');
vm.runInThisContext(fs.readFileSync(require.resolve('../coast.js'),'utf8'));
const chart=drawCoast.chart(),z0=chart.bridge[0][1],span=chart.crossing;
function drive(type,direction,x,reverse=false){
 const w=new Dogfight({teamSize:1});NavalFleet.configure(w,0,true);SeaRoles.configure(w,false);
 w.seaChart=chart;w.time=w.fleet.readyAt+1;
 const ship=w.fleet.ships.find(s=>s.team===0&&s.type===type);
 w.fleet.ships=[ship];
 Object.assign(ship,{owner:0,mobile:true,speed:0,x,z:z0-direction*112,yaw:direction*(reverse?-1:1)>0?0:Math.PI});
 for(let i=0;i<1200&&direction*(ship.z-z0)<112;i++){
   w.time+=1/30;SeaRoles.step(w,1/30,[{throttle:reverse?-1:1}])
 }
 return direction*(ship.z-z0)
}
for(const [i,d] of NavalFleet.types.entries()){
 assert(d.airDraft+1<span.under);
 for(const dir of [-1,1]){
   assert(drive(i,dir,15)>=112,d.name+' passage '+dir);
   for(const pier of span.towers)assert(drive(i,dir,pier)<-d.length/2,'pier collision');
 }
}
assert(drive(0,1,15,true)>=112,'astern');
assert.equal(drawCoast.impact(15,13.2,z0,1),null);
for(const x of [-113,15,122])assert.equal(drawCoast.impact(x,span.roadY(x),z0,1),'Bridge');
assert.equal(drawCoast.impact(-66,span.cap-1,z0,1),'Bridge');
const view=SeaRoles.safeCamera(chart,{x:15,y:17,z:-265},{x:15,y:58.4,z:z0},false);
assert(view.y<span.under);
console.log('All five ship classes through the main span in both directions, both piers blocked, carrier astern, aircraft collision and camera clearance passed.');
