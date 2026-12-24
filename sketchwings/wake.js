// Translucent slipstreams and drifting smoke use the match clock and the
// actual bank history of each plane. No new forces or gameplay randomness.
const FlightAir=(()=>{
 let soot=null,fire=null,haze=null;
 const tau=2*Math.PI;
 const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 function sprite(colours){
   const c=document.createElement('canvas');c.width=c.height=96;
   const g=c.getContext('2d');
   for(let i=0;i<20;i++){
     const a=i*2.4,d=21*Math.sqrt(i/20),x=48+Math.cos(a)*d,y=48+Math.sin(a)*d;
     const r=24+6*Math.sin(i*.81);
     const fog=g.createRadialGradient(x,y,0,x,y,r);
     fog.addColorStop(0,colours[0]);fog.addColorStop(.54,colours[1]);fog.addColorStop(1,colours[2]);
     g.fillStyle=fog;g.fillRect(0,0,96,96)
   }
   return c
 }
 function prepare(){
   if(soot)return;
   soot=sprite(['#3033387a','#39312e39','#5f524900']);
   fire=sprite(['#fff5b96f','#ff7d272b','#a7260e00']);
   haze=sprite(['#ffe9cf60','#ebf3fd27','#9ab8d900'])
 }
 function puffs(g,x,y,d,age,angle,grey=false){
   prepare();
   const r=d*(.48+.42*age);
   const dx=Math.sin(angle)*r*.27,dy=Math.cos(angle*1.23)*r*.26;
   g.drawImage(grey?soot:haze,x-r+dx,y-r+dy,2*r,2*r)
 }
 function wake(g,history,planes,cam,project,t,inside,model,W,H,flightModel,viewer=0){
   g.save();g.lineCap='round';g.lineJoin='round';
   for(const p of planes){
     const past=history[p.id];
     if(!past?.length||(p.id===viewer&&inside))continue;
     const scale=flightModel?.(p)?.flightScale??1;
     let lastA,lastB;
     for(let i=0;i<past.length;i++){
       const a=past[i],life=Math.max(0,a.t),age=1-life;
       const q=project(a.x,a.y+age*age*2,a.z);
       if(q.d<12||q.x< -90||q.x>W+90||q.y< -100||q.y>H+100){lastA=lastB=null;continue}
       const size=cam.f/q.d;
       if(a.smoke){
         g.globalAlpha=life*.64;
         puffs(g,q.x,q.y,Math.min(size*(4+age*10),W*.13),age,a.stamp*7+p.id,true);
         if(i%3===0){g.globalAlpha=life*.23;puffs(g,q.x-1,q.y-3,Math.min(size*(3+age*9),W*.11),age,a.stamp*3.4)}
       }
       const load=Math.min(1,Math.abs(a.roll)*1.28+(a.boost?.53:0));
       if(load<.16||reduce?.matches||size<.68){lastA=lastB=null;continue}
       const m=basis(a.yaw,a.pitch,a.roll);
       const pos=(side)=>{
         const tip=p.human?(flightModel?.(p)||model).beacons?.[side===1?1:0]:null;
         const width=p.design?p.design.width*p.design.normalizer*.45:9;
         const torn=p.parts?.[side<0?0:1]===100;
         const x=(tip?.[0]??side*width)*scale*(torn?.59:1),y=(tip?.[1]??.35)*scale,z=(tip?.[2]??-3)*scale+5;
         return project(a.x+m[0]*x+m[3]*y+m[6]*z,a.y+m[1]*x+m[4]*y+m[7]*z+age*age*4,a.z+m[2]*x+m[5]*y+m[8]*z)
       };
       const left=pos(-1),right=pos(1);
       const pen=Math.min(5,Math.max(.5,size*(.10+.38*age)));
       const alpha=Math.min(.38,load*life*.38);
       for(const [e,f] of [[lastA,left],[lastB,right]]){
         if(!e||e.d<10||f.d<10)continue;
         g.beginPath();g.moveTo(e.x,e.y);g.lineTo(f.x,f.y);
         g.strokeStyle='#e1f2ff';g.globalAlpha=alpha*.32;g.lineWidth=pen*2.5;g.stroke();
         g.globalAlpha=alpha;g.lineWidth=pen;g.stroke()
       }
       lastA=left;lastB=right
     }
   }
   g.restore()
 }
 // Deterministic, self-shaded smoke lobes. Reuse the same sprites in both views.
 const clouds=[];
 function plume(i){
   if(clouds[i])return clouds[i];
   const tile=document.createElement('canvas');tile.width=tile.height=144;
   const c=tile.getContext('2d');
   for(let j=0;j<72;j++){
     const angle=j*2.4+i,rad=42*Math.sqrt(1-j/72),x=72+Math.cos(angle)*rad,y=72+Math.sin(angle)*rad;
     const size=20+8*Math.sin(j*5+i),shade=44+Math.round((72-y)*.48+12*Math.sin(angle*8));
     const fog=c.createRadialGradient(x-size*.22,y-size*.35,0,x,y,size);
     fog.addColorStop(0,'rgba('+(shade+36)+','+(shade+32)+','+(shade+30)+',.57)');
     fog.addColorStop(.6,'rgba('+shade+','+shade+','+(shade+3)+',.51)');
     fog.addColorStop(1,'#24243300');c.fillStyle=fog;c.fillRect(x-size,y-size,2*size,2*size)
   }
   return clouds[i]=tile
 }
 function fireball(g,x,y,r,t,seed){
   const opacity=g.globalAlpha,calm=reduce?.matches;
   g.save();g.translate(x,y);
   const heat=Math.max(0,1-t*1.64);
   for(let i=0;i<(calm?5:10);i++){
     const a=i*2.4+seed*.62,d=r*(.17+.13*(i%5))*(.55+t);
     const u=Math.cos(a)*d+r*.42*t*t,v=Math.sin(a)*d-r*(.19*t+1.27*t*t);
     const s=r*(.38+.47*t+.12*Math.sin(a*3));
     g.globalAlpha=opacity*Math.min(.94,.12+3*t);
     g.drawImage(plume(i%4),u-s,v-s,2*s,2*s);
     if(heat>0){
       g.globalCompositeOperation='lighter';
       g.globalAlpha=opacity*heat;
       g.drawImage(fire,u-s,v-s+s*.21,2*s,2*s);
       g.globalCompositeOperation='source-over'
     }
   }
   if(!calm){
     if(t<.25){
       g.globalAlpha=opacity*.26*(1-4*t);g.strokeStyle='#fff5df';g.lineWidth=Math.max(1,r*.04);
       g.beginPath();g.arc(0,0,r*(.54+5*t),0,tau);g.stroke()
     }
     g.lineCap='round';
     for(let i=0;i<26;i++){
       const a=i*2.399+seed,k=r*(.66+(i%7)*.23),life=t/(.43+.09*(i%6));
       if(life>=1)continue;
       const trail=u=>[k*Math.cos(a)*(1-Math.exp(-5*u)),k*Math.sin(a)*(1-Math.exp(-5*u))+r*1.6*u*u];
       const [u,v]=trail(life),[b,c]=trail(Math.max(0,life-.062));
       g.globalAlpha=opacity*(1-life);g.strokeStyle=i%2?'#ff8b36':'#ffe39e';
       g.lineWidth=Math.max(.85,r*.014);g.beginPath();g.moveTo(b,c);g.lineTo(u,v);g.stroke()
     }
   }
   g.restore()
 }
 function burst(g,x,y,r,t,seed){
   prepare();
   if(globalThis.CinematicOcean?.aaa&&r>7)return fireball(g,x,y,r,t,Number(seed)||0);
   g.save();
   const opacity=g.globalAlpha;
   const heat=Math.max(0,1-t*1.65);
   for(let i=0;i<(reduce?.matches?4:11);i++){
     const a=i*2.399+seed*.62,extent=r*(.09+.27*(i%4))*(.68+.36*t);
     const u=x+Math.cos(a)*extent,v=y+Math.sin(a)*extent-r*.80*t*t;
     const radius=r*(.34+.28*t+.22*Math.sin(a*3));
     g.globalAlpha=opacity*Math.min(.91,t*3.4);
     puffs(g,u,v,radius*1.8,t,a,true);
     if(heat>0){
       g.globalAlpha=opacity*heat;
       g.drawImage(fire,u-radius,v-radius,2*radius,2*radius);
     }
     if(!reduce?.matches&&i<8&&t<.74){
       g.strokeStyle=i%2?'#ffe4a4':'#f48644';g.lineWidth=Math.max(1,r*.024);g.globalAlpha=opacity*.86;
       g.beginPath();g.moveTo(x+2.1*(u-x),y+2.1*(v-y)+2*r*t*t);
       g.lineTo(x+2.37*(u-x),y+2.37*(v-y)+2.3*r*t*t);g.stroke()
     }
   }
   g.restore()
 }
 return {wake,burst}
})();
