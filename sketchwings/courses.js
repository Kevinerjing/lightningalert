// World-space ring courses and an optional replay of the pilot's own best run.
(()=>{
'use strict';
const routes=[
 {name:'First wings',sky:0,par:14,r:68,hint:'Fly straight, then make two gentle turns.',
 gates:[[0,225,-386],[5,240,-85],[102,271,211],[189,281,475],[89,233,763]]},
 {name:'Glacier run',sky:1,par:22,r:58,hint:'Climb above the fjord and bank to the left.',
 gates:[[0,225,-420],[88,306,-146],[309,377,62],[419,401,339],[259,335,596],[-41,240,673],[-339,195,534],[-509,161,239]]},
 {name:'Cloudbreak',sky:0,par:30,r:49,hint:'Link steep climbs with tight turns. Brake to turn sooner.',
 gates:[[0,240,-416],[-142,300,-201],[-369,391,2],[-427,420,298],[-255,335,542],[59,214,622],[377,166,512],[531,223,258],[458,307,-19],[209,422,-245],[-84,385,-322],[-351,276,-513]]}
];
const tau=Math.PI*2;
function angle(a){return Math.atan2(Math.sin(a),Math.cos(a))}
const unit=n=>Math.max(-1,Math.min(n,1));
function pos(p){return {x:p.x,y:p.y,z:p.z}}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
class Course{
 constructor(index,p){
  this.index=index;
  this.route=routes[index];this.count=0;this.split=[];this.path=[];this.guided=false;
  this.was=pos(p);this.time=0;this.last=-10;this.star=0;
  let prev=this.was;
  this.rings=this.route.gates.map(([x,y,z],i)=>{
   const a=Math.atan2(x-prev.x,z-prev.z);
   const gate={x,y,z,i,r:this.route.r,cos:Math.cos(a),sin:Math.sin(a)};
   prev=gate;return gate
  });
  this.best=Course.record(index);
  this.record(p,0)
 }
 static record(index){
   const best=read('course1.'+index,null);
   return best&&Number.isFinite(best.t)&&Array.isArray(best.path)&&best.path.every(a=>Array.isArray(a)&&a.length===7&&a.every(Number.isFinite))&&Array.isArray(best.split)?best:null
 }
 get next(){return this.rings[this.count]}
 get complete(){return this.count===this.rings.length}
 record(p,t){
   if(t<=180&&(!this.path.length||t-this.path.at(-1)[0]/1000>=.095)){
    this.path.push([Math.round(t*1000),Math.round(p.x),Math.round(p.y),Math.round(p.z),Math.round(p.yaw*1000),Math.round(p.pitch*1000),Math.round(p.roll*1000)])
   }
 }
 guide(p){
   this.guided=true;
   const n=this.next,dx=n.x-p.x,dz=n.z-p.z;
   const error=angle(Math.atan2(dx,dz)-p.yaw);
   const climb=Math.atan2(n.y-p.y,Math.hypot(dx,dz));
   return {turn:unit((error-p.yawRate*.17)*2.5),climb:unit(climb/.67),throttle:Math.abs(error)>.8?.6:1};
 }
 tick(p,t){
   if(this.complete)return false;
   this.record(p,t);
   const n=this.next,b=this.was,a=p, signed=q=>(q.x-n.x)*n.sin+(q.z-n.z)*n.cos;
   const d0=signed(b),d1=signed(a);
   const k=d1!==d0?Math.max(0,Math.min(1,-d0/(d1-d0))):1;
   const at={x:b.x+(a.x-b.x)*k,y:b.y+(a.y-b.y)*k,z:b.z+(a.z-b.z)*k};
   // A small rim tolerance makes a near miss recoverable even when approaching side-on.
   const pass=Math.abs(signed(at))<6&&dist(at,n)<n.r+3;
   const before=this.time;this.time=t;this.was=pos(a);
   if(!pass)return false;
   this.last=before+(t-before)*k;
   this.split.push(this.last);this.count++;
   if(this.complete){
    this.star=this.guided?1:this.last<=this.route.par?3:2;
    this.personal=!this.guided&&(!this.best||this.last<this.best.t);
    if(this.personal)this.unsaved=save('course1.'+this.index,{t:this.last,path:this.path,split:this.split,star:this.star})===false
   }
   return true
 }
 // Replay uses simulated flight time so that a new speed setting stays fair.
 ghost(){
   const list=this.best?.path,t=this.time*1000;
   if(!list?.length||t>list.at(-1)[0])return;
   let i=this.cursor||0;
   while(i+1<list.length&&list[i+1][0]<t)i++;
   this.cursor=i;
   const a=list[i],b=list[i+1]||a,k=(t-a[0])/(b[0]-a[0]||1);
   const mix=j=>a[j]+(b[j]-a[j])*k;
   return {x:mix(1),y:mix(2),z:mix(3),yaw:mix(4)*.001,pitch:mix(5)*.001,roll:mix(6)*.001}
 }
 minimap(g,p,r,cs,sn){
  g.save();g.beginPath();g.arc(0,0,r-2,0,tau);g.clip();
  for(let i=this.rings.length-1;i>=this.count;i--){
   const n=this.rings[i],dx=n.x-p.x,dz=n.z-p.z,k=(r-7)/Math.max(1040,Math.hypot(dx,dz));
   const x=(cs*dx-sn*dz)*k,y=-(dx*sn+dz*cs)*k;
   g.beginPath();g.arc(x,y,i===this.count?5:2.8,0,tau);g.lineWidth=2.4;
   g.strokeStyle=i===this.count?'#ffdb53':'#a1e9ff9c';g.stroke()
  }
  g.restore()
 }
 draw(g,project,cam,w,h){
   g.save();g.lineCap='round';g.lineJoin='round';
   for(let i=Math.min(this.count+2,this.rings.length-1);i>=Math.max(0,this.count-1);i--){
    const n=this.rings[i],q=project(n.x,n.y,n.z),now=i===this.count,passed=i<this.count;
    if(passed&&this.time-this.last>.38)continue;
    if(q.d<2)continue;
    const r=n.r,f=cam.f*r/q.d;
    if(q.x< -2*f||q.y< -2*f||q.x>w+2*f||q.y>h+2*f)continue;
    const thickness=Math.max(now?4:2,Math.min(70,f*.067));
    const col=passed?'#64ffc1':now?'#ffd139':'#82e8ff';
    const pts=[];
    for(let j=0;j<96;j++){
      const a=tau*j/96,c=r*Math.cos(a);
      pts.push(project(n.x+n.cos*c,n.y+r*Math.sin(a),n.z-n.sin*c))
    }
    function loop(color,width,segments){
     g.beginPath();
     for(let j=0;j<96;j++){
       if(segments&&j%12>1)continue;
       const a=pts[j],b=pts[(j+1)%96];
       if(a.d<4||b.d<4)continue;
       g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)
     }
     g.strokeStyle=color;g.lineWidth=width;g.stroke()
    }
    g.globalAlpha=passed?Math.max(0,1-(this.time-this.last)/.38):now?1:i===this.count+1?.78:.37;
    loop('#072033ad',thickness*1.65);loop(col,thickness);
    if(now||passed){loop('#fff7cf',thickness*.32);loop('#fffce5',thickness*1.13,true)}
   }
   g.restore()
 }
 pointer(g,project,cam,w,h,p,label){
  const n=this.next;if(!n)return;
  const q=project(n.x,n.y,n.z),range=dist(p,n),size=Math.min(25,Math.max(15,w*.033));
  let x=q.x,y=q.y-Math.min(h*.47,cam.f*n.r/Math.max(1,q.d))-size;
  const behind=q.d<4;
  if(behind||q.x<18||q.x>w-18||q.y<h*.13||q.y>h*.86){
    const heading=angle(Math.atan2(n.x-p.x,n.z-p.z)-p.yaw);
    const a=behind?(heading<0?Math.PI:0):Math.atan2(q.y-h*.46,q.x-w*.5);
    const dx=Math.cos(a),dy=Math.sin(a);
    const d=Math.min((w*.5-35)/Math.max(.001,Math.abs(dx)),(h*.32-23)/Math.max(.001,Math.abs(dy)));
    x=w*.5+dx*d;y=h*.46+dy*d;
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#0b2037bf';g.beginPath();g.arc(0,0,size,0,tau);g.fill();
    g.beginPath();g.moveTo(size*.55,0);g.lineTo(-size*.35,-size*.53);g.lineTo(-size*.1,0);g.lineTo(-size*.35,size*.53);g.closePath();g.fillStyle='#ffda49';g.fill();g.restore();
    y+=size+14
  }else if(y<h*.16||range<115)return;
  label(Math.round(range)+' m',Math.max(31,Math.min(w-31,x)),y,'#fff8c9',w<550?13:16)
 }
}
Course.routes=routes;
globalThis.Course=Course;
})();
