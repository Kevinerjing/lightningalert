const assert=require('node:assert/strict');
for(const file of ['rescue','dogfight','online-state'])require('../'+file+'.js');
function setup(){
 const w=new Dogfight();w.rescueEnabled=true;
 w.planes.forEach(p=>p.human=true);
 const p=w.planes[5],enemy=w.player;
 Object.assign(p,{x:0,y:240,z:0,yaw:0});
 w.damage(enemy,p,999);
 return {p,w,enemy}
}
{
 const {p,w,enemy}=setup(),guest=new Dogfight(),cmd=[];
 cmd[5]={eject:p.life,turn:1};
 w.step(.66,cmd);
 const c=p.rescue;
 assert(c.t>.5&&c.x>0);assert(p.dead);
 const shot=(y,team=0)=>w.collide({x:c.x,y:c.y+y,z:c.z-9,vx:0,vy:0,vz:1000,team,life:1,owner:0,lock:-1},.018);
 assert(shot(0));assert(shot(10,1));assert.equal(c.holes,0);
 const before=c.y;
 assert(!shot(10));assert.equal(c.holes,1);
 assert(OnlineState.receive(guest,OnlineState.pack(w),5));
 assert.equal(guest.player.rescue.holes,1);
 w.step(.1,cmd);
 assert(before-c.y>c.fall*.11);
 const packet=OnlineState.pack(w);packet.rescues[5][10]=999;
 assert(!OnlineState.receive(guest,packet,5));
 w.step(3.3,cmd);assert(p.rescued&&p.dead&&p.rescue.land);
 assert(OnlineState.receive(guest,OnlineState.pack(w),5));assert(guest.player.rescued);
 assert.deepEqual(w.score,[1,0]);assert.equal(p.deaths,1);assert.equal(enemy.kills,1);
 w.step(1,cmd);assert(!p.dead&&!p.rescue&&p.rescued);
 w.damage(enemy,p,999);w.step(.3,cmd);assert.equal(p.rescue.t,-1);
 cmd[5].eject=p.life;w.step(4,cmd);assert.equal(p.rescue.bonus,false);
}
{
 const {p,w}=setup();w.step(2.05);assert(!Rescue.ready(p.rescue));w.step(1);assert(!p.dead)
}
{
 const {p,w}=setup();p.human=false;w.surface=()=>null;w.step(1);assert(p.rescue.t>0);
 const c=p.rescue;Object.assign(w.player,{x:c.x+6,y:c.y+6,z:c.z,speed:125});
 Rescue.tick(w,p,{},.02);assert(c.kick<0);
}
console.log('Ejection, seat remap, canopy-only hits, wake, timeout, respawn and reward cap passed');
for(const rate of [.4,.6,.8,1]){
 const {p,w}=setup(),cmd=[];
 w.rescuePace=rate;
 cmd[5]={eject:p.life};
 w.step(.7,cmd);
 for(let i=0;i<3;i++)Rescue.hit(p.rescue);
 while(p.dead&&!p.rescue.land)w.step(1/60,cmd);
 assert(p.dead&&p.rescue.land);
 assert(p.respawn<=Math.max(3-w.time,.95*rate)+.02);
 while(p.dead&&w.time<5)w.step(1/60,cmd);
 assert(w.time>=3-1e-6&&p.life===2&&!p.dead&&!p.rescue&&p.hp===p.maxHp);
}
console.log('Respawn at all four solo speeds passed');
