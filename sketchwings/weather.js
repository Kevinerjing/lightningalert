// Visuals use simulation time, so weather and debris stop when play pauses.
globalThis.FlightAtmosphere=(()=>{
 'use strict';
 const {sin,cos,PI,min,max,abs,floor,hypot}=Math;
 const sat=x=>max(0,min(1,x)),frac=x=>x-floor(x);
 let seed=324992;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const drops=Array.from({length:440},()=>[rnd(),rnd(),rnd(),rnd()]);
 let cloud,smoke,lastThunder=-1;
 const records=new Map(),bits=[],trail=[];
 function reset(){lastThunder=-1;records.clear();bits.length=trail.length=0}
 function sprite(){
   smoke=document.createElement('canvas');smoke.width=smoke.height=80;
   const ctx=smoke.getContext('2d');
   for(let i=0;i<17;i++){
     const a=rnd()*6.28,d=rnd()*20,x=40+d*cos(a),y=40+d*sin(a),r=11+rnd()*10;
     const halo=ctx.createRadialGradient(x,y,0,x,y,r);
     halo.addColorStop(0,'#302d30b5');halo.addColorStop(1,'#24223100');
     ctx.fillStyle=halo;ctx.fillRect(0,0,80,80)
   }
 }
 function bank(){
   cloud=document.createElement('canvas');cloud.width=512;cloud.height=192;
   const ctx=cloud.getContext('2d'),img=ctx.createImageData(512,192),noise=new Float32Array(512*192);
   for(let k=64;k>=2;k>>=1){
     const n=512/k,a=Float32Array.from({length:n*(192/k+1)},rnd);
     for(let y=0,j=0;y<192;y++)for(let x=0;x<512;x++,j++){
       const u=floor(x/k),i=floor(y/k)*n+u,l=i-u+(u+1)%n;
       let f=x/k-u,h=frac(y/k);f*=f*(3-2*f);h*=h*(3-2*h);
       noise[j]+=(a[i]*(1-f)*(1-h)+a[l]*f*(1-h)+a[i+n]*(1-f)*h+a[l+n]*f*h)*Math.pow(k/64,.6)
     }
   }
   for(let j=0;j<noise.length;j++){
     const i=j*4,y=floor(j/512)/192,v=noise[j],f=55+78*y-28*v+32*(v-noise[max(j-1024,0)]);
     img.data[i]=f;img.data[i+1]=f+14;img.data[i+2]=f+31;img.data[i+3]=240*sat((1-y)*3.1+v*.5-.9)*sat((1-y)*5)
   }
   ctx.putImageData(img,0,0)
 }
 function sky(g,cam,W,H,w,t,reduced){
   if(!w||w.wet<.012)return;
   if(!cloud)bank();
   const wet=w.wet;
   g.save();
   g.fillStyle='rgba(38,54,74,'+wet*.34+')';g.fillRect(0,0,W,H);
   const f=cam.f,h=f*Math.tan(cam.pitch),r=hypot(W,H);
   g.translate(cam.cx,cam.cy);g.rotate(-(cam.roll||0));
   const width=max(W*2.1,4.7*f);
   const x=-frac(cam.yaw/(2*PI)-t*.0019+w.phase*.06)*width;
   g.globalAlpha=wet*.87;
   for(let u=x-width;u<r;u+=width)g.drawImage(cloud,u,h-f*1.18,width+1,f*1.26);
   const age=w.thunder;
   if(age<.34&&wet>.65&&!reduced){
     const bolt=f*Math.tan(.32*sin(floor(t/12.8)*31+w.phase));
     g.globalAlpha=.86*sat(1-age/.34);g.strokeStyle='#daf6ff';g.shadowColor='#c1eaff';g.shadowBlur=12;
     for(let j=0;j<3;j++){
       g.lineWidth=j?.7:1.6;g.beginPath();
       for(let i=j*6;i<=29-j*3;i++){
         const a=bolt+f*(.026*sin(i*2.34)+.041*cos(i*.47)+.008*i+(j===1?-.014:j?.017:0)*(i-6*j));
         g.lineTo(a,h+f*(-.62+.021*i))
       }g.stroke()
     }
     g.shadowBlur=0;g.globalAlpha=.11*(1-age/.34);g.fillStyle='#e4faff';g.fillRect(-r,-r,2*r,2*r)
   }
   g.restore()
 }
 function rain(g,cam,W,H,w,t,map,inside,reduced){
   if(!w||w.wet<.035)return;
   const snow=map===1,wind=(w.wx*cos(cam.yaw)-w.wz*sin(cam.yaw))/38;
   const count=min(drops.length,roundCount(W,H))*w.wet*(reduced?.32:1);
   const roll=cam.roll||0;
   g.save();g.strokeStyle=snow?'#eff9ff':'#d2eaff';
   for(let i=0;i<count;i++){
     const [a,b,k,n]=drops[i],u=t*(snow?.19:1.36)*(.51+k);
     const x=(frac(a+frac(b+u)*wind*.62+.009*sin(n*52+t*2))-.5)*1.14*W;
     const y=(frac(b+u)-.5)*1.14*H;
     const len=(snow?2.3:14)*(k+.43),dx=wind*len+x*.017,dy=len+y*.017;
     const px=x+W/2,py=y+H/2;
     g.globalAlpha=(snow?.59:.33)*(.3+k*.67);g.lineWidth=(snow?2.15:1)*(.42+k);
     g.beginPath();g.moveTo(px,py);g.lineTo(px+dx*cos(roll)+dy*sin(roll),py+dy*cos(roll)-dx*sin(roll));g.stroke()
   }
   if(inside&&!snow&&!reduced){
     for(let i=0;i<42*w.wet;i++){
       const [a,b,k]=drops[i],age=frac(t*(.32+.15*k)+b);
       const x=W*a+age*wind*43,y=H*b-age*age*H*.28;
       if(abs(x-W*.5)<W*.17&&abs(y-H*.45)<H*.18)continue;
       g.globalAlpha=.55*sin(age*PI);g.fillStyle='#283c5299';g.lineWidth=.8;
       g.beginPath();g.ellipse(x,y,1.2+k*2,2+k*3+age*3,wind,0,PI*2);g.fill();
       g.beginPath();g.arc(x,y+1,1+k*2,0,2.2);g.stroke()
     }
   }
   g.restore()
 }
 function roundCount(W,H){return Math.ceil(W*H/2400)+90}
 function point(p,x,y,z){
   const m=basis(p.yaw,p.pitch,p.roll);
   return {x:p.x+x*m[0]+y*m[3]+z*m[6],y:p.y+x*m[1]+y*m[4]+z*m[7],z:p.z+x*m[2]+y*m[5]+z*m[8]}
 }
 function sample(world,w){
   const now=world.time;
   const epoch=floor((now+(world.climate.seed%621)*.01)/12.8);
   if(w.wet>.65&&w.thunder>1.24&&w.thunder<1.6&&lastThunder!==epoch){lastThunder=epoch;SFX.play('thunder')}
   for(const p of world.planes){
     if(p.dead||!p.parts)continue;
     let rec=records.get(p.id);
     if(rec?.life!==p.life){rec={life:p.life,levels:[0,0,0,0,0],next:0};records.set(p.id,rec)}
     const model=world.flightModel(p),shape=Dynamics.profile(model),size=model?.flightScale??1;
     for(let i=0;i<5;i++){
       const amount=p.parts[i];if(!amount)continue;
       const s=i===0?-1:1;
       const pos=point(p,i<2?s*size*(i?shape.right:shape.left)*(amount===100?.57:.78):0,
          (i===2?1.35:.46)*size,size*(i<2?(i?shape.wr:shape.wl):i===2?-shape.tail*.8:i===3?-shape.tail*.52:1.4));
       const broken=amount===100&&rec.levels[i]<100&&i<3;
       if(amount>rec.levels[i]){
         if(broken&&!p.id)SFX.play('tear');
         for(let j=0;j<(broken?9:3);j++){
           const large=broken&&j===0;
           bits.push({...pos,start:now,vx:p.vx+(rnd()-.5)*48,vy:p.vy+12*rnd(),vz:p.vz+(rnd()-.5)*48,
             size:large?size*3.4:.12+.25*rnd(),life:large?2.4:.32+rnd()*.32,spin:rnd()*12+6,large})
         }
         rec.levels[i]=amount
       }
       if(amount>=22&&now>=rec.next)trail.push({...pos,t:now,a:amount*.01,k:rnd(),vx:p.vx,vy:p.vy,vz:p.vz})
     }
     if(now>=rec.next)rec.next=now+.045
   }
   while(bits.length>96)bits.shift();
   while(trail.length&&(trail.length>240||now-trail[0].t>1.35))trail.shift()
 }
 function debris(g,cam,project,w,time,W,H){
   if(!smoke)sprite();
   g.save();
   for(const f of trail){
     const u=time-f.t,lift=u*(4+8*f.a),a=.135*(1-Math.exp(-7*u));
     const q=project(f.x+f.vx*a+w.wx*u,f.y+f.vy*a+lift,f.z+f.vz*a+w.wz*u);
     if(q.d<5||q.x< -120||q.x>W+120||q.y< -120||q.y>H+120)continue;
     const r=min(110,(.9+u*(7+f.k*5))*cam.f/q.d);
     g.globalAlpha=.84*f.a*sat(1-u/1.35);g.drawImage(smoke,q.x-r,q.y-r,r*2,r*2);
     if(f.a>.59&&u<.19){
       const radius=r*(.48+.45*f.k);
       const glow=g.createRadialGradient(q.x,q.y,0,q.x,q.y,radius);
       glow.addColorStop(0,'#fff3b2');glow.addColorStop(.22,'#ff9c29');glow.addColorStop(.55,'#ef471991');glow.addColorStop(1,'#95190800');
       g.globalAlpha*=1-u/.19;g.fillStyle=glow;g.fillRect(q.x-radius,q.y-radius,2*radius,2*radius)
     }
   }
   for(let i=bits.length-1;i>=0;i--){
     const f=bits[i],u=time-f.start;
     if(u>=f.life){bits.splice(i,1);continue}
     const glide=(1-Math.exp(-1.35*u))/1.35;
     const q=project(f.x+f.vx*glide+w.wx*u,f.y+f.vy*glide-11*u*u,f.z+f.vz*glide+w.wz*u);
     if(q.d<4)continue;
     const r=min(80,cam.f*f.size/q.d);
     g.save();g.globalAlpha=sat(2-2*u/f.life);g.translate(q.x,q.y);g.rotate(u*f.spin);
     if(f.large){
       const tilt=cos(u*f.spin*.6);
       g.scale(r,r);
       const shape=[[-.94,-.51],[-.66,-.4],[-.71,-.28],[-.57,-.17],[-.75,.04],[-.66,.09],[-.82,.33],[.87,.39],[.98,.17]];
       const metal=g.createLinearGradient(0,-.55,0,.44);
       metal.addColorStop(0,'#354053');metal.addColorStop(.32,tilt>.35?'#e6f3f9':'#738497');
       metal.addColorStop(.4,'#8c9bae');metal.addColorStop(.88,'#46556a');metal.addColorStop(1,'#c1d0df');
       g.beginPath();for(const [x,y] of shape)g.lineTo(x,y*tilt);
       g.closePath();g.lineWidth=.07;g.strokeStyle='#253041';g.stroke();
       g.fillStyle=metal;g.fill();g.clip();
       g.scale(1,tilt||.001);g.fillStyle='#983c24';g.fillRect(.64,-.5,.13,1);
       g.fillStyle='#192335';g.fillRect(-1,-.6,.4,1.2);g.fillRect(-.6,.24,1.6,.02);
       for(let n=0;n<13;n++)g.fillRect(-.52+n*.11,.21,.013,.013)
     }else{
       g.fillStyle='#ffc165';g.fillRect(-r,-r*.2,2*r,.46*r)
     }
     g.restore()
   }
   g.restore()
 }
 return {sample,debris,rain,sky,reset}
})();
