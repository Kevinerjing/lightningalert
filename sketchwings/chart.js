// Flight chart. The local view follows the pilot, the wide view fits the entire
// flight area. Both stay heading-up and project the same shoreline as the scene.
globalThis.FlightChart=(()=>{
 'use strict';
 const {min,max,PI,cos,sin,hypot}=Math,tau=2*PI;
 let wide=false,hit=null;
 const charts=[];
 function frame(w,h){
   const compact=w<680||h<495,phone=w<510;
   const regular=compact?min(44,w*.125):min(87,max(66,min(w*.071,h*.097)));
   const lift=wide&&phone&&h>=465?69:0;
   let r=wide?max(regular,min(149,h*.18,w*(compact?.205:.14),(h-lift-193)*.5)):regular;
   if(phone&&!lift)r=min(r,max(35,(w-(w<360?198:266)-29)*.5));
   r=Math.round(r);
   return {x:r+max(16,w*.023),y:h-r-(compact?16:25)-lift,r}
 }
 function contains(x,y){
   return !!hit&&(hypot(x-hit.x,y-hit.y)<=hit.r+4||hypot(x-hit.bx,y-hit.by)<=hit.touch)
 }
 function toggle(){wide=!wide;return wide}
 function tap(x,y){if(!contains(x,y))return false;toggle();return true}

 // Bake small shaded-relief charts only once. Average the flight mesh's
 // elevation samples. A two-pass shore distance gives water depth bands.
 function bake(id){
   if(id===3)return Kanata.chart();
   if(id===2)return Harbour.chart();
   const data=globalThis.drawCoast?.chart?.();
   if(!data)return null;
   const {size,height:H,unit,lights}=data,n=size>>1,step=unit*2;
   const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
   const c=canvas.getContext('2d'),im=c.createImageData(n,n),out=im.data;
   const relief=new Float32Array(n*n),d=new Float32Array(n*n);
   for(let j=0,k=0;j<n;j++)for(let i=0,h=j*2*size;i<n;i++,k++,h+=2){
     const v=relief[k]=(H[h]+H[h+1]+H[h+size]+H[h+size+1])*.25;
     d[k]=v>.25?0:100;
     if(i&&j)d[k]=min(d[k],d[k-1]+1,d[k-n]+1,d[k-n-1]+1.41,d[k-n+1]+1.41)
   }
   for(let j=n-2;j>0;j--)for(let i=n-2,k=j*n+i;i>0;i--,k--){
     d[k]=min(d[k],d[k+1]+1,d[k+n]+1,d[k+n-1]+1.41,d[k+n+1]+1.41)
   }
   for(let k=0;k<n*n;k++){
     const z=relief[k],off=k*4;
     let r,g,b;
     if(d[k]>0){
       const shoal=max(0,1-d[k]*.065),foam=max(0,1-d[k]*.4);
       const band=(d[k]<5?5:d[k]<12?2:0)+shoal*shoal*18;
       r=(id?12:13)+band*.52+foam*49;g=(id?30:46)+band*1.33+foam*61;b=(id?55:63)+band*1.38+foam*55
     }else{
       const rim=max(0,1-z*.31)*34;
       const dx=relief[k+1]-relief[k-1],dz=relief[k+n]-relief[k-n];
       const shade=min(19,max(-23,(dx-dz)*1.32))+rim;
       const tier=min(1,z*.021)+(z%12<1?.06:0);
       r=(id?57+93*tier:83+65*tier)+shade;
       g=(id?96+82*tier:119+25*tier)+shade;
       b=(id?125+71*tier:101+10*tier)+shade
     }
     out[off]=r;out[off+1]=g;out[off+2]=b;out[off+3]=255
   }
   c.putImageData(im,0,0);
   return {canvas,lights,bridge:data.bridge,span:size*unit,origin:-size*unit*.5-unit*.5}
 }
 function disk(g,x,y,r,fill,stroke,w=1){
   g.beginPath();g.arc(x,y,r,0,tau);
   if(fill){g.fillStyle=fill;g.fill()}
   if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
 }
 function coast(g,id,cx,cz,yaw,scale,r,returning,sea=false){
   const map=charts[id]??(charts[id]=bake(id));
   g.save();g.rotate(-yaw);g.scale(scale,-scale);g.translate(-cx,-cz);
   if(map)g.drawImage(map.canvas,map.origin,map.origin,map.span,map.span);
   const side=r/scale;
   g.beginPath();
   for(let i=Math.ceil((cx-side)/250)*250;i<cx+side;i+=250){g.moveTo(i,cz-side);g.lineTo(i,cz+side)}
   for(let j=Math.ceil((cz-side)/250)*250;j<cz+side;j+=250){g.moveTo(cx-side,j);g.lineTo(cx+side,j)}
   g.lineWidth=.6/scale;g.strokeStyle='#d2fff622';g.stroke();
   // The flight return circle does not constrain naval movement.
   if(!sea){
   // The dashed line follows the same return boundary used in flight.
   g.beginPath();g.rect(cx-side,cz-side,side*2,side*2);if(id===3)g.rect(-9750,-9750,19500,19500);else{g.moveTo(977,0);g.arc(0,0,977,0,tau)}
   g.fillStyle='#04152a58';g.fill('evenodd');
   }
   if(map?.bridge){
     const [[x0,z0],[x1,z1]]=map.bridge;
     g.beginPath();g.moveTo(x0,z0);g.lineTo(x1,z1);
     g.lineWidth=2.5/scale;g.strokeStyle='#142b3d';g.stroke();
     g.lineWidth=1.1/scale;g.strokeStyle='#dde3d3';g.stroke()
   }
   if(!sea&&wide&&map?.lights)for(const [x,,z] of map.lights)disk(g,x,z,1.4/scale,'#ffdc9d','#554638',.6/scale);
   if(!sea){
   g.setLineDash([4/scale,3/scale]);
   if(id===3){g.lineWidth=1.3/scale;g.strokeStyle=returning?'#ffcd66':'#efdfb38c';g.strokeRect(-9750,-9750,19500,19500)}
   else disk(g,0,0,977,null,returning?'#ffcd66':'#efdfb38c',(returning?1.75:1)/scale);
   }
   g.restore()
 }
 function rim(g,r,yaw){
   disk(g,0,0,r,null,'#0a1f2bea',4);
   disk(g,0,0,r-.75,null,'#d4f2f5c7',1.3);
   g.save();g.rotate(-yaw);g.strokeStyle='#d3f3f5b8';g.lineWidth=1;
   const count=r<55?12:24;
   g.beginPath();
   for(let i=0;i<count;i++){
     g.moveTo(0,-r+2);g.lineTo(0,-r+(i%(count/4)?4:6));g.rotate(tau/count)
   }
   g.stroke();g.restore();
   const nx=-sin(yaw)*(r+3),ny=-cos(yaw)*(r+3);
   disk(g,nx,ny,r<54?6.5:7.5,'#142f42','#cce4e8bd',1);
   g.font='bold 10px sans-serif';g.textAlign='center';g.textBaseline='middle';
   g.fillStyle='#fff';g.fillText('N',nx,ny+.3)
 }
 // Fan out only the clipped edge pointers. Positions inside the map retain
 // their exact projection, and a close formation needn't collapse to one dot.
 function separate(edge,spacing){
   if(edge.length<2)return;
   edge.sort((a,b)=>a.angle-b.angle);
   let first=0,gap=0;
   for(let i=0;i<edge.length;i++){
     const prev=i?edge[i-1].angle:edge.at(-1).angle-tau;
     if(edge[i].angle-prev>gap){gap=edge[i].angle-prev;first=i}
   }
   const unrolled=edge.slice(first).concat(edge.slice(0,first));
   for(const e of unrolled)if(e.angle<unrolled[0].angle)e.angle+=tau;
   for(let i=0;i<unrolled.length;){
     let j=i+1,mean=unrolled[i].angle;
     while(j<unrolled.length&&unrolled[j].angle-mean<spacing*(j-i+1)*.5){
       mean+=(unrolled[j].angle-mean)/(j-i+1);j++
     }
     for(let k=i;k<j;k++)unrolled[k].angle=mean+(k-(i+j-1)*.5)*spacing;
     i=j
   }
 }
 function draw(g,x,y,r,sim,course,id,focus,tracking){
   const p=sim.player,yaw=p.yaw,s=sin(yaw),c=cos(yaw);
   const small=r<=54,br=small?9:11,b=(r+br*2.08)*.7071;
   hit={x,y,r,bx:x+b,by:y+b,touch:br+7};
   const range=wide?(id===3?14200:1230):870,scale=(r-5)/range;
   const cx=wide?0:p.x,cz=wide?0:p.z;
   const project=q=>{
     const a=q.x-cx,b=q.z-cz;
     return {x:(c*a-s*b)*scale,y:-(s*a+c*b)*scale}
   };
   const me=project(p);
   g.save();g.translate(x,y);g.lineJoin='round';
   g.save();disk(g,0,0,r,id?'#0c1e37':'#0d2e3f');g.clip();
   coast(g,id,cx,cz,yaw,scale,r,p.returning);
   // A short translucent wedge distinguishes the forward direction.
   const fan=g.createLinearGradient(0,me.y-r*.83,0,me.y);
   fan.addColorStop(0,'#c1fcff00');fan.addColorStop(1,'#eefbff45');
   g.beginPath();g.moveTo(me.x,me.y);g.lineTo(me.x-r*.55,me.y-r*.83);g.lineTo(me.x+r*.55,me.y-r*.83);
   g.closePath();g.fillStyle=fan;g.fill();
   if(id===3)Kanata.landmarks(g,project,r,wide);
   if(course&&!course.complete){
     const gates=course.rings.slice(course.count).map(project);
     g.save();g.beginPath();g.moveTo(me.x,me.y);
     for(const a of gates)g.lineTo(a.x,a.y);
     g.lineWidth=1.6;g.setLineDash([3,3]);g.strokeStyle='#ffdf84c9';g.stroke();g.restore();
     for(let j=gates.length-1;j>=0;j--){
       let {x,y}=gates[j];const d=hypot(x,y);
       if(d>r-10){
         if(j)continue;
         x*=(r-10)/d;y*=(r-10)/d
       }
       disk(g,x,y,j?2.7:5,'#0c253799',j?'#afe8ff':'#ffdf66',j?1.4:2.5)
     }
   }
   if(sim.fleet)for(const ship of sim.fleet.ships){
     if(ship.hp<=0)continue;
     const a=project(NavalFleet.pos(ship,sim.time));
     if(hypot(a.x,a.y)>r-5)continue;
     const n=ship.type===0?5:3;
     g.save();g.translate(a.x,a.y);
     g.fillStyle=ship.team?'#ff937c':'#82d9ff';g.strokeStyle='#09202d';g.lineWidth=1;
     g.beginPath();g.moveTo(0,-n);g.lineTo(n*.65,0);g.lineTo(n*.65,n);g.lineTo(-n*.65,n);g.lineTo(-n*.65,0);g.closePath();g.fill();g.stroke();g.restore();
   }
   const list=[],edge=[],size=small?3.6:wide?5.4:4.35,limit=r-(small?10:12);
   for(const q of sim.planes){
     if(q.id===p.id||q.dead)continue;
     const o=project(q);o.team=q.team;o.hostile=q.team!==p.team;o.hot=q===focus;
     if(!wide&&hypot(o.x,o.y)>limit){o.angle=Math.atan2(o.y,o.x);edge.push(o)}
     list.push(o)
   }
   separate(edge,(size*2+.6)/limit);
   list.sort((a,b)=>Number(a.hot)-Number(b.hot));
   for(const o of list){
     g.save();
     if(o.angle!=null){
       g.rotate(o.angle);g.translate(limit,0);g.rotate(PI*.5);
       g.beginPath();g.moveTo(0,-size-1);g.lineTo(size,2.7);g.lineTo(-size,2.7)
     }else{
       g.translate(o.x,o.y);g.beginPath();
       if(o.hostile){
         g.moveTo(0,-size-1);g.lineTo(size,0);g.lineTo(0,size+1);g.lineTo(-size,0)
       }else{
         g.moveTo(-size-1,-size*.58);g.lineTo(0,-.8);g.lineTo(size+1,-size*.58);
         g.lineTo(size+1,1);g.lineTo(0,size);g.lineTo(-size-1,1)
       }
     }
     g.closePath();g.fillStyle=o.team?'#ff796a':'#7fddff';g.strokeStyle='#081d2b';g.lineWidth=1.3;g.fill();g.stroke();
     if(o.hot)disk(g,0,0,size+2.7,null,tracking?'#ffda61':'#fff2cb',tracking?2:1.2);
     g.restore()
   }
   g.restore();rim(g,r,yaw);
   ownship(g,me.x,me.y,small);
   // A visible handle advertises that tapping the map changes its scale.
   g.translate(b,b);disk(g,0,0,br,'#102938','#cce6eecc',1.15);
   g.strokeStyle='#fff';g.lineWidth=1.8;g.lineCap='round';g.beginPath();
   g.moveTo(-4,0);g.lineTo(4,0);if(!wide){g.moveTo(0,-4);g.lineTo(0,4)}g.stroke();g.restore()
 }
 function ownship(g,x,y,small){
   g.save();g.translate(x,y);
   const a=small?6:8;
   g.beginPath();g.moveTo(0,-a-2);g.lineTo(a*.78,a);g.lineTo(0,a*.58);g.lineTo(-a*.78,a);g.closePath();
   g.fillStyle='#fff';g.strokeStyle='#081a2c';g.lineWidth=1.65;g.fill();g.stroke();g.restore();
 }
 return Object.freeze({draw,frame,contains,tap,toggle,rim,coast,ownship})
})();
