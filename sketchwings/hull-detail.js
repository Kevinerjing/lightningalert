// Raised details are sampled in the same nose-to-tail order as the side
// drawing. A gap in a curve separates pieces, including split canopies.
globalThis.HullDetail=(()=>{
 'use strict';
 const sat=t=>Math.min(1,Math.max(0,t));
 const yAt=(p,i)=>p.top+(p.bottom-p.top)*i/100;

 // The glazing follows the drawn height, with a metal sill left on each
 // shoulder. Keep this calculation shared between the loft and the texture.
 function glassRadius(p,i){
   const h=p.glass[i],room=Math.min(p.left[i],p.right[i]);
   if(!(h>0&&room>0))return 0;
   return Math.min(room*.73,h*.60+Math.sqrt(h*(p.bottom-p.top))*.075)
 }

 function panes(p){
   const list=[];
   for(let i=0;i<=100;){
     if(!glassRadius(p,i)){i++;continue}
     const a=i,rows=[];
     let rx=0,area=0;
     if(i)rows.push([yAt(p,i-1),0]);
     while(i<=100){
       const r=glassRadius(p,i);
       if(!r)break;
       rows.push([yAt(p,i),r]);rx=Math.max(rx,r);area+=r;i++
     }
     if(i<=100)rows.push([yAt(p,i),0]);
     const start=yAt(p,Math.max(0,a-1)),end=yAt(p,Math.min(100,i));
     list.push({x:p.cx,y:(start+end)*.5,rx,ry:(end-start)*.5,area,rows})
   }
   return list
 }

 // Bounding uniform for the reflection shader. Do not stretch it across
 // painted metal between separate panes.
 function glass(p){
   const primary=panes(p).sort((a,b)=>b.area-a.area)[0];
   if(!primary)return null;
   const {x,y,rx,ry}=primary;
   return {x,y,rx,ry}
 }

 function paintGlass(c,p){
   for(const {x,y,rx,ry,rows} of panes(p)){
     if(rx<=0||ry<=0)continue;
     const s=Math.min(rx,ry*.7,(p.bottom-p.top)*.044);
     c.save();
     c.globalCompositeOperation='source-atop';
     c.translate(x,y);c.lineJoin='round';c.lineCap='round';
     const gradient=(x0,y0,x1,y1,stops)=>{
       const paint=c.createLinearGradient(x0,y0,x1,y1);
       for(const [t,col] of stops)paint.addColorStop(t,col);
       return paint
     };
     // Continuous hand-drawn boundary, including flat tops and corners.
     c.beginPath();
     for(let i=0;i<rows.length;i++){
       const [v,r]=rows[i];if(i)c.lineTo(-r,v-y);else c.moveTo(-r,v-y)
     }
     for(let i=rows.length-1;i>=0;i--)c.lineTo(rows[i][1],rows[i][0]-y);
     c.closePath();
     const rim=(color,width)=>{c.strokeStyle=color;c.lineWidth=s*width;c.stroke()};
     const metal=gradient(-rx,0,rx,0,[[0,'#879599'],[.21,'#e4d8b8'],[.65,'#535d61'],[1,'#899da6']]);
     rim('#081624ab',.35);rim('#22282a',.32);rim(metal,.24);rim('#081420',.14);
     c.clip();
     c.fillStyle=gradient(0,-ry,0,ry,[[0,'#587689'],[.24,'#1e343e'],[.33,'#0c1826'],[.71,'#223340'],[1,'#081523']]);
     c.fillRect(-rx,-ry,rx*2,ry*2);
     // Visible coaming, instrument strip, seat, rails, cushion and harness.
     const rect=(a,b,w,h,f)=>{c.fillStyle=f;c.fillRect(a*s,b*ry,w*s,h*ry)};
     const oval=(a,b,w,h,f)=>{c.fillStyle=f;c.beginPath();c.ellipse(a*s,b*ry,w*s,h*ry,0,0,Math.PI*2);c.fill()};
     oval(0,-.93,1.12,.58,'#0a1520');
     rect(-.45,-.69,.9,.22,'#39434a');
     rect(-.39,-.66,.78,.175,'#18262c');
     for(let j=0;j<4;j++)rect(-.31+j*.17,-.62,.11,.048,j===1?'#b09f65':'#7da5a0');
     rect(-.61,-.31,1.22,1.04,'#0b151c');
     rect(-.54,-.26,1.08,.84,'#333a3f');
     for(const sign of [-1,1]){
       rect(.665*sign-.051,-.6,.102,1.3,'#778381');
       rect(.67*sign-.02,-.56,.04,1.18,'#3d4745');
       rect(.324*sign-.066,-.28,.132,.74,'#857252');
       rect(.324*sign-.035,-.29,.07,.7,'#ae9874')
     }
     oval(0,.127,.52,.235,'#0a1a21');oval(0,.055,.39,.192,'#737972');
     oval(0,.016,.34,.113,'#2b4756');oval(-.075,-.025,.245,.044,'#91a7a6');
     rect(-.37,.33,.74,.25,'#142029');rect(-.28,.35,.56,.09,'#55594d');
     // Blue/amber tint and grazing highlights on the outer glazing.
     c.fillStyle=gradient(-rx,0,rx,0,[[0,'#accbdbba'],[.12,'#628a9d78'],[.22,'#c6d6d976'],
       [.37,'#7d949466'],[.63,'#10294872'],[.85,'#26334d83'],[1,'#d5b781b0']]);
     c.fillRect(-rx,-ry,rx*2,ry*2);
     c.fillStyle='#f4fbfe31';c.beginPath();c.moveTo(-rx,-ry*.04);
     c.lineTo(rx,-ry*.78);c.lineTo(rx,-ry*.68);c.lineTo(-rx,ry*.19);c.fill();
     for(const f of [-.416,.65]){
       c.beginPath();c.moveTo(-rx,f*ry);c.quadraticCurveTo(0,(f-.2)*ry,rx,f*ry);
       rim('#0b151d',.154);rim(metal,.051)
     }
     c.restore();
     // Small fasteners follow each side of the traced sill.
     c.save();c.globalCompositeOperation='source-atop';c.fillStyle='#d3d6c7bd';
     for(let i=1;i<rows.length-1;i+=2){
       const [v,r]=rows[i];
       if(r>s*.32)for(const sign of [-1,1]){
         c.beginPath();c.arc(x+sign*(r+.10*s),v,.031*s,0,Math.PI*2);c.fill()
       }
     }
     c.restore()
   }
 }

 function tint(color,brightness){
   const scale=shift=>Math.min(255,Math.round(((color>>shift)&255)*brightness));
   return ((scale(16)<<16)|(scale(8)<<8)|scale(0))||0x010101
 }

 function fins(p,{v,q,convert,k,span,base,colors,solid}){
   if(!p.fin.some(h=>h>0))return;
   const [deep,paint,accent,cream]=colors;
   // Pick a stable pair of roots from the usable part of the body. The
   // offset can move in on a narrow tail, even for an asymmetric outline.
   const widths=p.fin.map((h,i)=>h>0?Math.min(p.left[i],p.right[i]):0).filter(Boolean).sort((a,b)=>a-b);
   const offset=Math.min(span*.081,.57*(widths[widths.length>>2]||0));
   for(const dir of p.twins?[-1,1]:[0]){
     const sections=p.fin.map((raw,i)=>{
       const y=yAt(p,i),room=dir<0?p.left[i]:p.right[i];
       const shift=dir*Math.min(room*.65,offset);
       const x=p.cx+shift;
       if(!solid(x,y))return null;
       const [X,Z]=convert([x,y]),surface=base(x,y),h=k*raw;
       // A twin pair touches the curved shoulders but keeps the tip at
       // the height seen in the drawing from the side.
       const rise=dir?Math.max(0,base(p.cx,y)-surface)*sat(h/.36):0;
       const top=surface+h+rise;
       return {X,Z,top,h,root:surface-Math.min(.15,Math.max(.016,surface*.32)),room:k*Math.min(p.left[i],p.right[i])}
     });
     let i=0;
     while(i<=100){
       if(!sections[i]?.h){i++;continue}
       let a=i;
       while(i<=100&&sections[i]?.h)i++;
       let b=i-1;
       if(sections[a-1])a--;
       if(sections[i])b++;
       if(b>a)blade(sections.slice(a,b+1),dir)
     }
   }

   function blade(rows,dir){
     const n=rows.length-1,peak=Math.max(...rows.map(r=>r.h));
     const chord=Math.abs(rows[0].Z-rows[n].Z);
     const gauge=Math.min(.178,.063*chord,.049*peak+.022);
     // Additional seam stations keep the swept outline exact while making
     // room for the leading edge and a narrow hinge at the trailing edge.
     const stations=Array.from(new Set([...rows.map((r,i)=>i/n),.044,.70,.716,.952])).sort((a,b)=>a-b);
     const steps=[0,.045,.115,.28,.294,.56,.77,.827,.907,.968,1];
     function sample(u){
       const a=Math.min(n-1,Math.floor(u*n)),f=u*n-a;
       const at=key=>rows[a][key]*(1-f)+rows[a+1][key]*f;
       return {x:at('X'),z:at('Z'),root:at('root'),top:at('top'),height:at('h'),room:at('room')}
     }
     function point(u,s,t,extra=0){
       const {x,z,root,top,height,room}=s;
       const chordCurve=Math.sqrt(Math.max(0,4*u*(1-u)));
       const neck=.13+.87*chordCurve;
       const thickness=Math.min(gauge,room*.33+.014)*neck*(1-.55*t)*(.42+.58*sat(height/.28));
       const fillet=gauge*chordCurve*Math.max(0,1-t*6)**2;
       const bevel=t>.968?.59:1;
       return [x+dir*.19*t*height+(thickness*bevel+fillet+extra),root+t*(top-root),z]
     }
     const strips=stations.map(u=>{
       const s=sample(u);
       const sides=[-1,1].map(sign=>steps.map(t=>{
         const [X,Y,Z]=point(u,s,t);
         return v(sign===1?X:2*(s.x+dir*.19*t*s.height)-X,Y,Z)
       }));
       return {s,sides}
     });
     for(let i=1;i<strips.length;i++){
       const left=strips[i-1],right=strips[i];
       const u=stations[i],u0=stations[i-1];
       for(let j=1;j<steps.length;j++){
         const t=steps[j];
         const stripe=t>.77&&t<=.827;
         const color=t===1?0x505e62:u<=.044?0x85918e:u0>=.70&&u<=.716?0x141f26:
           u>.952?0x344249:t<.10?deep:t===.294?0x202e32:t>.91?accent:stripe?cream:paint;
         const shade=(.58+.41*sat(t*2.4))*(u>.716?.75:1)*(.89+.10*Math.sin(u*3.14));
         const coat=tint(color,shade);
         const [A,B]=left.sides,[C,D]=right.sides;
         q(A[j-1],A[j],C[j],C[j-1],coat);
         q(B[j-1],D[j-1],D[j],B[j],coat);
         // Seal leading/trailing cuts, including any intentional gaps.
         if(i===1)q(A[j-1],B[j-1],B[j],A[j],0x748585);
         if(i===strips.length-1)q(C[j-1],C[j],D[j],D[j-1],0x364449)
       }
       const [A,B]=left.sides,[C,D]=right.sides;
       q(A.at(-1),B.at(-1),D.at(-1),C.at(-1),0x8b9997);
       q(A[0],C[0],D[0],B[0],deep)
     }
     // Small hinge plates on the trailing panel follow the local curvature.
     if(chord>1.15&&sample(.71).height>.8){
       for(const sgn of [-1,1])for(const t of [.18,.42,.665]){
         const pin=(u,t)=>{
           const s=sample(u),[X,Y,Z]=point(u,s,t,.014);
           return v(sgn>0?X:2*(s.x+dir*.19*t*s.height)-X,Y,Z)
         };
         q(pin(.675,t),pin(.742,t),pin(.742,t+.033),pin(.675,t+.033),0x98a19c)
       }
     }
   }
 }
 return {glassRadius,glass,paintGlass,fins}
})();
