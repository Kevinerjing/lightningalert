// Positions are stored in the chalkboard's 720 x 500 space. A section is
// defined by four independent distances from the spine, plus glass and fin.
// Reuse those sections for the painted outline, the flight mesh and the editor.
globalThis.Hull=(()=>{
 'use strict';
 const limit=(a,b,c)=>Math.max(b,Math.min(a,c)),quarter=x=>Math.round(x*4)/4;
 const rows=f=>Array.from({length:101},(_,i)=>f(i));
 const pos=(p,y)=>(y-p.top)*100/(p.bottom-p.top);
 const at=(a,i)=>{
   i=limit(i,0,100);
   const j=Math.floor(i);return a[j]+(a[Math.min(j+1,100)]-a[j])*(i-j)
 };
 const Y=(p,i)=>p.top+(p.bottom-p.top)*i/100;
 function copy(p){
   const out={...p};
   for(const key of ['left','right','up','down','glass','fin'])out[key]=p[key].slice();
   if(p.section)out.section={upper:p.section.upper.slice(),lower:p.section.lower.slice()};
   return out
 }
 function profile(cx,top,bottom,col,left,right,twins=false){
   const len=bottom-top,half=i=>(left[i]+right[i])/2;
   // Derive cross-section depth from the drawing itself. No fixed width
   // or standard tapered cylinder runs under the wing roots.
   const thick=i=>Math.min(.172*len,95,half(i)*.54+Math.sqrt(half(i))*.61);
   const seat=limit(32+Math.round(6*(half(42)-half(24))/Math.max(6,half(33))),24,43);
   const canopy=i=>Math.max(0,1-((i-seat)/12)**2)**.72;
   return {t:'hull',cx,top,bottom,col,twins,left,right,
     up:rows(i=>quarter(Math.max(1,thick(i)))),
     down:rows(i=>quarter(Math.max(1,thick(i)*.79))),
     glass:rows(i=>quarter(Math.min(len*.051,half(i)*.68)*canopy(i))),
     fin:rows(i=>quarter(Math.min(84,len*.16)*limit(Math.min((i-69)/19,(96-i)/3),0,1)))}
 }
 function blank(col){
   const d=rows(i=>quarter(Math.min(45,1+i*1.7,24+(100-i)*.63)));
   return profile(360,36,462,col,d,d.slice())
 }
 // Use just the contiguous run around the spine. A detached wingtip or
 // a loop outboard must never make the central tube wider.
 function measure(list){
   const c=document.createElement('canvas');c.width=720;c.height=500;
   const g=c.getContext('2d',{willReadFrequently:true});
   paintDesign(g,list);
   const buf=g.getImageData(0,0,720,500),ink=buf.data;
   const air=new Uint8Array(720*500),queue=new Int32Array(air.length);
   let n=0;
   function seed(i){if(!air[i]&&ink[4*i+3]<55){air[i]=1;queue[n++]=i}}
   for(let i=0;i<720;i++){seed(i);seed(499*720+i)}
   for(let j=0;j<500;j++){seed(j*720);seed(j*720+719)}
   for(let j=0;j<n;j++){
     const i=queue[j];if(i%720)seed(i-1);if(i%720<719)seed(i+1);
     if(i>=720)seed(i-720);if(i<499*720)seed(i+720)
   }
   const mask=new Uint8Array(air.length);
   let x0=720,x1=0,y0=500,y1=0;
   for(let i=0;i<air.length;i++)if(!air[i]){
     mask[i]=1;
     const x=i%720,y=i/720|0;
     x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
   }
   const started=list[0]?.t==='starter',col=started?starterColor(list):list.find(a=>a.t==='body')?.col??2;
   if(y1-y0<15||x1-x0<6)return {c,mask,p:null};
   let cx=360,best=-1;
   // Find a long axis even on an asymmetric or off-centre drawing.
   const mid=list.some(a=>a.m)||started?360:(x0+x1)/2;
   for(let x=x0;x<=x1;x++){
     let sum=0;
     for(let i=y0*720+x;i<=y1*720+x;i+=720)sum+=mask[i];
     const score=sum-.39*Math.abs(x-mid);
     if(score>best){best=score;cx=x}
   }
   if(Math.abs(cx-360)<6||started)cx=360;
   cx=limit(cx,4,715);
   const widths=(y,s)=>{
     let d=0;
     while(cx+s*d>=0&&cx+s*d<720&&mask[y*720+cx+s*d])d++;
     return d
   };
   let top=y0,bottom=y1;
   while(top<=bottom&&!mask[top*720+cx])top++;
   while(bottom>top&&!mask[bottom*720+cx])bottom--;
   if(started&&list[0].jet)bottom=Math.min(418,bottom);
   if(bottom-top<15)return {c,mask,p:null};
   const len=bottom-top,cap=Math.min(245,cx-1,719-cx);
   // Bridge sudden sideways excursions between a wing's leading and
   // trailing edges. Retain broad, tapered, pinched or boxy body sections.
   function side(s){
     const raw=rows(i=>widths(Math.round(top+len*i/100),s));
     const base=raw.slice(7,87).filter(Boolean).sort((a,b)=>a-b);
     const normal=base[Math.floor(base.length*.29)]||len*.08;
     const maxBody=Math.max(normal*1.45,normal+len*.053);
     let a=0;
     while(a<101){
       if(raw[a]&&raw[a]<=maxBody){a++;continue}
       let b=a+1;while(b<=100&&(!raw[b]||raw[b]>maxBody))b++;
       // Walk back to the start of the sweep. Otherwise the inner
       // portion of a steep wing would be mistaken for a bulging spine.
       while(a>2&&raw[a-1]>normal*.98&&raw[a-1]-raw[a-2]>len*.005)a--;
       while(b<99&&raw[b]>normal*.98&&raw[b]-raw[b+1]>len*.005)b++;
       const start=raw[a-1]??raw[b]??normal,end=raw[b]??start;
       for(let i=a;i<b;i++)raw[i]=start+(end-start)*(i-a+1)/(b-a+1);
       a=b
     }
     const step=len*.007;
     for(let i=1;i<=100;i++)if(i>18)raw[i]=Math.min(raw[i],raw[i-1]+step);
     for(let i=99;i>=20;i--)raw[i]=Math.min(raw[i],raw[i+1]+step);
     return rows(i=>quarter(limit(.25*(at(raw,i-1)+2*raw[i]+at(raw,i+1))-1,1,cap)))
   }
   const p=profile(cx,top,bottom,col,side(-1),side(1),!!list[0].jet);
   return {p,c,mask}
 }
 function withCap(input,a){
   const p=copy(input),pts=a.pts,base=pts[0][1];
   const top=limit(Math.floor(Math.min(...pts.map(pt=>pt[1]))),0,p.bottom-15);
   p.top=top;
   for(let i=0;i<=100;i++){
     const y=Y(p,i),j=pos(input,y);
     for(const key of ['left','right','up','down','glass','fin'])p[key][i]=quarter(at(input[key],j));
     if(y>=base)continue;
     let l=Infinity,r=-Infinity;
     for(let j=1;j<pts.length;j++){
       const [x0,y0]=pts[j-1],[x1,y1]=pts[j];
       if(y<Math.min(y0,y1)||y>Math.max(y0,y1))continue;
       const x=y0===y1?x0:x0+(x1-x0)*(y-y0)/(y1-y0);
       l=Math.min(l,x);r=Math.max(r,x)
     }
     const cap=Math.min(245,p.cx-1,719-p.cx);
     p.left[i]=quarter(limit(p.cx-l,1,cap));p.right[i]=quarter(limit(r-p.cx,1,cap));
     const ratio=limit((p.left[i]+p.right[i])/Math.max(4,at(input.left,j)+at(input.right,j)),.04,1.5);
     for(const key of ['up','down'])p[key][i]=quarter(limit(at(input[key],j)*ratio,1,110))
   }
   return p
 }
 function last(list){
   const i=list.findLastIndex(a=>a.t==='hull');
   if(i<0)return null;
   const cap=list.slice(i+1).findLast(a=>a.t==='nose');
   return cap?withCap(list[i],cap):list[i]
 }
 function infer(list){
   const explicit=last(list);
   if(explicit)return explicit;
   const starter=list[0]?.t==='starter';
   let strokes=starter?list:list.filter(a=>['body','nose','erase','clear'].includes(a.t));
   // A body drawn first is authoritative under later, overlapping wings.
   // The outer sketch is still used as-is for the actual planform.
   const i=strokes.findIndex(a=>a.t==='body');
   if(!starter&&i>=0&&i<strokes.length-1){
     const a=strokes[i],pts=a.pts,[x,y]=pts[0],[u,v]=pts.at(-1);
     const closed=Math.hypot(x-u,y-v)<20||a.m&&Math.abs(x-360)+Math.abs(u-360)<=25;
     if(closed&&pts.length>5){
       let lo=500,hi=0,front=500,end=0,min=720,max=0;
       for(const s of strokes)if(s.t==='body')for(const [x,y] of s.pts){
         front=Math.min(front,y);end=Math.max(end,y);
         if(s===a){lo=Math.min(lo,y);hi=Math.max(hi,y);min=Math.min(min,x);max=Math.max(max,x)}
       }
       if(hi-lo>=(end-front)*.73&&(max-min)*(a.m?2:1)<(hi-lo)*.69){
         strokes=strokes.filter((q,j)=>j<=i||q.t==='nose')
       }
     }
   }
   return measure(strokes).p
 }
 function edit(list,col){
   const p=copy(infer(list)||blank(col));
   if(list[0]?.t==='starter')p.col=starterColor(list);
   return p
 }
 // A long freehand mark through the body of an existing plane is an
 // edit to the spine. Ordinary wing extensions and short details stay chalk.
 function fromLine(a,list,bp){
   if(!bp||a.t!=='body'||openHull.has(bp)||a.pts.length<5)return null;
   const h=bp.y1-bp.y0,w=bp.x1-bp.x0;
   let lo=500,hi=0,left=720,right=0;
   for(const [x,y] of a.pts){lo=Math.min(lo,y);hi=Math.max(hi,y);left=Math.min(left,x);right=Math.max(right,x)}
   if(hi-lo<Math.max(46,h*.27)||lo<bp.y0-10||hi>bp.y1+9||w<h*.35)return null;
   if(right-left>(hi-lo)*.86||Math.max(Math.abs(left-360),Math.abs(right-360))>Math.min(w*.36,h*.305))return null;
   const base=infer(list);if(!base||base.cx!==360)return null;
   const p=copy(base),cap=Math.min(245,p.cx-1,719-p.cx);
   const sides={left:new Map(),right:new Map()};
   for(let j=1;j<a.pts.length;j++){
     const [x,y]=a.pts[j-1],[u,v]=a.pts[j];if(y===v)continue;
     for(let i=limit(Math.ceil(pos(p,Math.min(y,v))),0,100);i<=Math.min(100,pos(p,Math.max(y,v)));i++){
       const dx=(x-360)+(u-x)*(Y(p,i)-y)/(v-y);
       const key=dx<0?'left':'right',value=limit(Math.abs(dx),2,cap);
       sides[key].set(i,Math.max(sides[key].get(i)||0,value));
       if(a.m)sides[dx<0?'right':'left'].set(i,value)
     }
   }
   if(Math.max(sides.left.size,sides.right.size)<15)return null;
   for(const key of ['left','right']){
     const samples=sides[key];if(!samples.size)continue;
     const start=Math.min(...samples.keys()),end=Math.max(...samples.keys());
     for(const [i,v] of samples){
       const weight=Math.min(1,start<3?1:(i-start+1)/3,end>97?1:(end-i+1)/3);
       p[key][i]=quarter(at(base[key],i)*(1-weight)+weight*v)
     }
   }
   for(let i=0;i<=100;i++){
     const ratio=(p.left[i]+p.right[i])/Math.max(2,base.left[i]+base.right[i]);
     for(const key of ['up','down'])p[key][i]=quarter(limit(p[key][i]*Math.pow(ratio,.68),1,Math.min(110,(p.bottom-p.top)*.26)))
   }
   return p
 }
 // Cut out the old body once. Each subsequent edit reuses the original
 // outboard layer, so a wide body can be narrowed again without losing wings.
 const layers=new WeakMap();
 function wingLayer(list,key,paint){
   // A fresh body has no underlying wing paint. A live preview can reuse
   // this same profile while switching between a starter and a blank board.
   if(!list.length||list.length===1&&list[0].t==='clear')return {empty:true};
   const cached=layers.get(key);
   if(cached&&cached.paint===paint&&cached.prefix.length===list.length&&
     list.every((a,i)=>a===cached.prefix[i]))return cached;
   const drawing=measure(list);
   const {p,c,mask}=drawing;
   if(!p)return {c,empty:true};
   const g=c.getContext('2d'),img=g.getImageData(0,0,720,500),data=img.data;
   const rgb=parseInt(chalkColors[paint].slice(1),16);
   const steel=document.createElement('canvas');steel.width=720;steel.height=500;
   const mc=steel.getContext('2d'),sheet=mc.createImageData(720,500),plate=sheet.data;
   const starter=list[0]?.t==='starter';
   for(let y=p.top;y<=p.bottom;y++){
     const j=pos(p,y);
     for(const s of [-1,1]){
       const d=at(s<0?p.left:p.right,j),r=Math.floor(d);
       let width=0;
       while(width<Math.min(p.cx,719-p.cx)&&mask[y*720+p.cx+width*s])width++;
       // Keep the original wingtips, spars and horizontal tail surfaces.
       // Only rows with a real extension get a thin root through the spine.
       const wing=width>d+Math.max(6,d*.13);
       // Complete the wing all the way to the new body even when its
       // original sketch was an unfilled outline. The drawing uses a light
       // wash. The 3D texture must be fully opaque at the exact same join.
       if(wing){
         for(let a=0;a<width;a++){
           const i=4*(y*720+p.cx+s*a);
           if(data[i+3]<60){
             data[i]=rgb>>16;data[i+1]=(rgb>>8)&255;data[i+2]=rgb&255;data[i+3]=89
           }
         }
       }
       const cut=wing?Math.max(0,r-2):Math.max(width,Math.ceil(d+3));
       for(let a=0;a<=cut;a++){
         const i=4*(y*720+p.cx+s*a);
         if(wing&&a<width){
           data[i]=rgb>>16;data[i+1]=(rgb>>8)&255;data[i+2]=rgb&255;data[i+3]=89
         }else data[i+3]=0
       }
     }
   }
   for(let i=3;i<data.length;i+=4)if(data[i]>52)plate[i]=255;
   if(starter&&list[0].jet){
     // Exhaust strokes belong on the slate only. The flying model emits
     // its own animated exhaust at the engine outlets.
     for(let y=448;y<500;y++)for(let x=319;x<=401;x++)plate[4*(y*720+x)+3]=0
   }
   mc.putImageData(sheet,0,0);
   g.putImageData(img,0,0);
   const layer={c,paint,steel,prefix:list};
   // A weak cache of only the active drawing, not one bitmap per undo.
   layers.set(key,layer);
   return layer
 }
 function contour(p){
   const path=new Path2D();
   path.moveTo(p.cx-p.left[0],p.top);
   for(let i=1;i<=100;i++)path.lineTo(p.cx-p.left[i],Y(p,i));
   for(let i=100;i>=0;i--)path.lineTo(p.cx+p.right[i],Y(p,i));
   path.closePath();return path
 }
 // When wings were drawn after the first body, pin their inner endpoints
 // to the latest shoulders. A repeated edit uses the original coordinates,
 // avoiding accumulated stretch at the tips.
 function anchor(pts,old,p,w){
   if(old===p||pts.length<2)return pts;
   const shifts=[];
   for(const endpoint of [0,pts.length-1]){
     const [x,y]=pts[endpoint],s=x<old.cx?-1:1;
     const key=s<0?'left':'right',i=pos(old,y),j=pos(p,y);
     if(i<0||i>100||j<0||j>100)continue;
     const was=at(old[key],i),now=at(p[key],j);
     const r=s*(x-old.cx);
     if(r>was+w*1.32||r<now-w*.3)continue;
     if(!pts.some(([u])=>s*(u-old.cx)>was+12))continue;
     shifts.push({endpoint,x,y,delta:p.cx+s*Math.max(0,now-2)-x})
   }
   if(!shifts.length)return pts;
   const out=pts.map(pt=>pt.slice());
   for(const {x,y,delta,endpoint} of shifts){
     let length=0;
     const dir=endpoint===0?1:-1;
     for(let i=endpoint;i>=0&&i<out.length;i+=dir){
       if(i!==endpoint)length+=Math.hypot(pts[i][0]-pts[i-dir][0],pts[i][1]-pts[i-dir][1]);
       const f=1-length/Math.max(26,Math.abs(delta)*.9);
       if(f<=0)break;
       out[i][0]+=delta*f
     }
   }
   return out
 }
 function paint(c,list,metal=false){
   const first=list.findIndex(a=>a.t==='hull'),lastIndex=list.findLastIndex(a=>a.t==='hull');
   const prefix=list.slice(0,first),p=list[lastIndex],starter=prefix[0]?.t==='starter';
   const col=starter?starterColor(list):p.col,ink=metal?metalPalette[col]:chalkColors[col];
   const layer=wingLayer(prefix,list[first],col);
   c.save();c.lineJoin='round';c.lineCap='round';
   if(!layer.empty){
     c.drawImage(metal?layer.steel:layer.c,0,0,720,500);
     if(metal){
       c.save();c.globalCompositeOperation='source-in';c.fillStyle=ink;c.fillRect(0,0,720,500);c.restore()
     }
   }
   const path=contour(p);
   c.fillStyle=metal?ink:'#1c393a';c.fill(path);
   c.fillStyle=metal?ink:ink+'56';c.fill(path);
   c.lineWidth=metal?1.2:3.3;c.strokeStyle=ink;c.stroke(path);
   if(!metal){
     c.save();c.clip(path);c.lineWidth=1;c.strokeStyle=ink+'52';c.beginPath();
     for(let y=p.top-90;y<p.bottom+110;y+=5){c.moveTo(p.cx-250,y+76);c.lineTo(p.cx+250,y-76)}
     c.stroke();c.restore();
     c.lineWidth=1.1;c.strokeStyle='#fbffffed';c.stroke(path);
     // Chalk outlines of the canopy and the footprints of the fin(s).
     const detail=(kind,sign)=>{
       const values=p[kind];let section=[];
       function close(){
         if(section.length>=2){
           const d=new Path2D();
           for(const [x,y,r] of section)d.lineTo(x-r,y);
           for(const [x,y,r] of section.reverse())d.lineTo(x+r,y);
           d.closePath();c.fillStyle=kind==='glass'?'#7dd9f975':'#132834a8';c.fill(d);
           c.strokeStyle=kind==='glass'?'#c8f4ff':'#ffe594';c.lineWidth=1.7;c.stroke(d)
         }
         section=[]
       }
       for(let i=0;i<=100;i++){
         if(values[i]<=0){close();continue}
         const r=Math.min(p.left[i],p.right[i]);
         const extent=kind==='glass'?(globalThis.HullDetail?.glassRadius(p,i)??r*.54):Math.min(3,r*.23);
         section.push([p.cx+sign*r*.63,Y(p,i),extent])
       }
       close()
     };
     detail('glass',0);
     for(const s of p.twins?[-1,1]:[0])detail('fin',s)
   }
   c.restore();
   // Keep all later chalk, erasing and color edits in drawing order.
   let original=list[first];
   for(let i=first+1;i<list.length;i++){
     const a=list[i];
     if(a.t==='hull'){original=a;continue}
     if(!a.pts||a.t==='nose'&&i<lastIndex)continue;
     for(const pts of parts(a)){
       const line=['body','wing','tail'].includes(a.t)?anchor(pts,original,p,a.w):pts;
       // Join the two roots through the spine before painting. The filled
       // surface accepts paint anywhere between the leading and trailing edges.
       if((a.t==='wing'||a.t==='tail')&&line.length>2){
         const joins=([x,y])=>{
           const j=pos(p,y);
           return j>=0&&j<=100&&Math.abs(x-p.cx)<=at(x<p.cx?p.left:p.right,j)+a.w
         };
         if(joins(line[0])&&joins(line.at(-1))){
           c.save();c.globalCompositeOperation='destination-over';
           c.beginPath();for(const xy of line)c.lineTo(...xy);
           c.lineTo(p.cx,line.at(-1)[1]);c.lineTo(p.cx,line[0][1]);c.closePath();
           c.fillStyle=metal?metalPalette[a.col]:'#1b3739';c.fill();
           if(!metal){
             c.globalCompositeOperation='source-atop';c.fillStyle=chalkColors[a.col]+'4d';c.fill()
           }
           c.restore()
         }
       }
       trace(c,line,a.t==='nose'?{...a,col}:a,false,metal)
     }
   }
 }
 // A front view spans the two shoulders from left to right. Sample each
 // half in its own width so moving one shoulder keeps the spine at 50.
 function section(p,key,index){
   if(index<0||index>100)return 0;
   return p.section?at(p.section[key],index):Math.max(0,1-((index-50)/50)**2)**.61
 }
 // Sample in board space, even when the preview and flight meshes have
 // different resolutions. The rim rounds over without forcing a pointed end.
 function station(p,y){
   const i=pos(p,y);
   if(i<0||i>100)return null;
   const gr=HullDetail.glassRadius(p,Math.floor(i)),gr2=HullDetail.glassRadius(p,Math.min(100,Math.floor(i)+1));
   return {l:at(p.left,i),r:at(p.right,i),u:at(p.up,i),d:at(p.down,i),glass:at(p.glass,i),gr:gr+(gr2-gr)*(i%1),section:p.section}
 }
 function loft(row,x,cx,k,airfoil,extra=0){
   if(!row)return [airfoil+extra,-airfoil*.82-extra*.75];
   const dx=x-cx,r=Math.max(1,dx<0?row.l:row.r),index=50+50*dx/r;
   const upper=section(row,'upper',index),lower=row.section?section(row,'lower',index):upper;
   const canopy=row.gr>0?Math.sqrt(Math.max(0,1-(dx/row.gr)**2))*row.glass*k:0;
   return [airfoil*(1-upper*upper)+row.u*k*upper+canopy+extra,
           -airfoil*(1-lower*lower)*.82-row.d*k*lower-extra*.75]
 }
 function style(s,p){
   if(!s)return;
   s.axis=p.cx;s.seat=null;s.fins=[];s.pointed=false;
   s.radius=(y,sign=0)=>{
     if(y<p.top||y>p.bottom)return .1;
     const i=pos(p,y),l=at(p.left,i),r=at(p.right,i);
     return Math.max(.1,sign<0?l:sign>0?r:(l+r)/2)
   };
   s.badges=s.badges.filter(a=>Math.abs(a.x-p.cx)>s.radius(a.y,a.sign)+a.r)
 }
 return {paint,station,loft,style,edit,infer,fromLine,blank,profile,section,at,Y,last}
})();
