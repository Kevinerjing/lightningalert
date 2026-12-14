// Cosmetic layer only. Every position is derived from the pilot's filled
// silhouette. Board coordinates stay in the same space as the chalk strokes.
function flightStyle(grid,nx,ny,ox,oy,gap,bp,bodyColor){
 const {x0,x1,y0,y1}=bp,w=x1-x0,h=y1-y0,span=Math.max(w,h);
 if(!(gap>0&&w>12&&h>15&&nx>3&&ny>3))return null;
 const keep=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),sat=v=>keep(v,0,1);
 const smooth=t=>{t=sat(t);return t*t*(3-2*t)};
 const at=(x,y)=>{
   const j=Math.floor((y-oy)/gap),i=Math.floor((x-ox)/gap);
   return i>=0&&i<nx&&j>=0&&j<ny&&grid[i+j*nx]===1
 };
 // A long connected run down the page makes a better spine than a bounding
 // box center when one wingtip sticks out or there is an extra stroke.
 const mid=(x0+x1)*.5;
 let axis=mid,best=-1,area=0;
 for(let i=0;i<nx;i++){
   let length=0,longest=0,total=0;
   for(let j=0;j<ny;j++){
     if(grid[i+j*nx]){length++;total++;area++;longest=Math.max(longest,length)}
     else length=0
   }
   const x=ox+gap*(i+.5),shift=Math.abs(x-mid)/w;
   const score=(longest*.75+total*.25)/ny-1.7*shift;
   if(shift<.26&&score>best){best=score;axis=x}
 }
 if(!area)return null;
 // Where several long columns tie, recenter on the narrow rows of the
 // fuselage. A long asymmetric wing should not pull the glass to one side.
 const centers=[];
 const pivot=keep(Math.floor((axis-ox)/gap),0,nx-1);
 for(let j=1;j<ny-1;j++){
   if(!grid[j*nx+pivot])continue;
   let l=pivot,r=pivot;
   while(l>0&&grid[j*nx+l-1])l--;
   while(r<nx-1&&grid[j*nx+r+1])r++;
   if(r-l>=2&&(r-l+1)*gap<Math.min(.46*w,.32*h))centers.push(ox+(l+r+1)*gap*.5)
 }
 if(centers.length>=ny*.12){
   centers.sort((a,b)=>a-b);
   const k=centers.length>>1;
   const center=(centers[k]+centers[centers.length-1-k])/2;
   if(Math.abs(center-axis)<span*.145)axis=center
 }
 if(Math.abs(axis-mid)<gap*1.2)axis=mid;
 const thick=keep(Math.min(w*.22,h*.122),span*.022,span*.104);
 const runs=[];
 for(let j=0;j<ny;j++){
   const y=oy+gap*(j+.5),t=sat((y-y0)/h);
   let room=0;
   if(at(axis,y)){
     for(let k=.25;k<nx&&at(axis-gap*k,y)&&at(axis+gap*k,y);k+=.5)room=gap*k;
   }
   // Use the width the player actually drew from the tip to the
   // shoulders. Farther back, blend into the wing and tail roots.
   const body=thick*(.11+.89*Math.pow(smooth(t/.37),.50))*(1-.32*smooth((t-.6)/.39));
   const target=body+(Math.min(thick*1.26,room+gap*.4)-body)*(1-smooth((t-.165)/.21));
   runs.push({y,t,room,r:Math.min(room+gap*.4,target)})
 }
 // Ease the shoulder over neighboring rows so a single shaky dot cannot
 // produce a hard crease. Never change which parts of the board are solid.
 const width=runs.map((s,j)=>[1,2,3,2,1].reduce((v,k,i)=>v+k*runs[keep(j+i-2,0,ny-1)].r,0)/9);
 function radius(y){
   const a=keep((y-oy)/gap-.5,0,ny-1),i=Math.floor(a);
   return Math.max(.2*gap,width[i]+(width[Math.min(i+1,ny-1)]-width[i])*(a-i))
 }
 let seat=null,score=0;
 for(const row of runs){
   if(row.t<.18||row.t>.53||row.room<gap*1.25)continue;
   const rx=Math.min(thick*.54,span*.052,row.room*.80),ry=Math.min(rx*2.47,h*.142);
   // Fit the glass inside the body, including at both ends of the canopy.
   let fit=1;
   for(let k=-4;k<=4;k++){
     const y=row.y+k*.2*ry,s=runs[keep(Math.floor((y-oy)/gap),0,ny-1)];
     fit=Math.min(fit,s.room/(rx*Math.sqrt(1-k*k*.04)))
   }
   const s=rx*fit*(1-1.80*Math.abs(row.t-.339));
   if(s>score&&rx*fit>span*.012){score=s;seat={x:axis,y:row.y,rx:rx*fit*.92,ry:ry*fit*.94}}
 }
 const finRows=runs.filter(s=>s.t>.68&&s.t<.94&&s.room>Math.max(gap*1.15,span*.019));
 const tail=finRows.sort((a,b)=>Math.abs(a.t-.823)-Math.abs(b.t-.823))[0];
 const fins=[];
 if(tail&&h>span*.45&&w>span*.19){
   const dx=Math.min(tail.room*.58,span*.067);
   const paired=dx>span*.042&&at(axis-dx,tail.y-h*.055)&&at(axis+dx,tail.y-h*.055);
   for(const sign of paired?[-1,1]:[1])fins.push({x:axis+(paired?sign*dx:0),y:tail.y,sign:paired?sign:0,scale:keep(h/span*(paired?.91:1.06),.51,1.0)})
 }
 const bodyAmp=keep(thick/span*15.5,.38,1.54);
 // Thin cambered wings, a rounded tapered fuselage, a raised glass bubble,
 // and a little upward sweep toward each tip. Heights are in model units.
 function height(x,y,d,belly=false){
   const t=sat((y-y0)/h),u=Math.abs(x-axis),r=radius(y),l=u/r;
   const wing=.135+.195*smooth(d/2.7)+.46*smooth((u/w-.28)*5);
   const spine=Math.pow(Math.max(0,1-l*l),.72);
   const flare=.15+.85*smooth(t/.32)-.42*smooth((t-.68)/.34);
   const shoulder=.21*Math.max(0,1-(l-.94)**2*12)*smooth((t-.28)/.2)*(1-smooth((t-.86)/.14));
   const canopy=seat&&!belly?Math.pow(Math.max(0,1-((x-seat.x)/(seat.rx*1.22))**2-((y-seat.y)/(seat.ry*1.09))**2),.68):0;
   return (wing+bodyAmp*(spine*flare+shoulder)+canopy*1.21)*(.48+.52*smooth(d/1.30))
 }
 const schemes=[
   ['#a24840','#522e30','#dfa66e','#dad8c8'],['#c4974a','#654e32','#8f442f','#e2dbbf'],
   ['#617459','#26392f','#c89950','#c5c7bb'],['#466785','#263d52','#c99a57','#d5d8d1'],
   ['#776387','#40394b','#d4ad73','#d9d3ce'],['#a6afb1','#4c585d','#b65a39','#daddd6']
 ];
 const [paint,deep,accent,cream]=schemes[bodyColor]||schemes[2];
 const solid=color=>parseInt(color.slice(1),16);
 const finColors=[deep,paint,accent,cream].map(solid);
 // Find uninterrupted wing area on each side. Insignia never hang in thin air.
 const badges=[];
 for(const sign of [-1,1]){
   let winner=null,best=0;
   for(let i=0;i<nx;i++){
     const x=ox+(i+.5)*gap,u=sign*(x-axis)/w;
     if(u<.184||u>.329||sign*(x-axis)<thick*1.32)continue;
     let start=-1;
     for(let j=0;j<=ny;j++){
       if(j<ny&&grid[i+j*nx]){if(start<0)start=j;continue}
       if(start<0)continue;
       const y=oy+(start+j)*gap*.5;let r=Math.min(w*.035,(j-start)*gap*.31);
       for(let k=0;k<16;k++){
         const a=k*Math.PI/8;
         while(r>gap&&!at(x+Math.cos(a)*r*1.12,y+Math.sin(a)*r*1.12))r-=gap*.4
       }
       const score=r*(1-2.75*Math.abs(u-.256)-.76*Math.abs((y-y0)/h-.56));
       if(score>best&&r>span*.021){best=score;winner={x,y,r,sign}}
       start=-1;
     }
   }
   if(winner)badges.push(winner)
 }
 const front=t=>runs[keep(Math.floor((y0+h*t-oy)/gap),0,runs.length-1)].room;
 const pointed=front(.038)<front(.13)*.61&&front(.075)<front(.165)*.76;
 return {axis,w,h,span,y0,y1,x0,x1,seat,fins,runs,radius,pointed,height,belly:(x,y,d)=>height(x,y,d,true),paint,deep,accent,cream,badges,finColors}
}

// Paint the skin once at build time. Only the texture is composited. Erased
// areas and the editor's source layer remain untouched.
function paintFlightStyle(c,s,custom){
 const {axis,w,h,span,x0,x1,y0,y1,radius,runs,seat,paint,deep,accent,cream,badges}=s;
 const ink='#102638',steel='#9bafba',a=span/450;
 c.save();c.globalCompositeOperation='source-atop';c.lineJoin='round';c.lineCap='round';
 function gradient(x,y,u,v,stops){
   const g=c.createLinearGradient(x,y,u,v);
   for(const [n,color] of stops)g.addColorStop(n,color);
   return g
 }
 function line(pts,color,weight=1,fill=false){
   c.beginPath();for(let j=0;j<pts.length;j++){const [x,y]=pts[j];if(!j)c.moveTo(x,y);else c.lineTo(x,y)}
   if(fill){c.closePath();c.fillStyle=color;c.fill()}
   else{c.lineWidth=weight*a;c.strokeStyle=color;c.stroke()}
 }
 const field=(pts,color)=>line(pts,color,1,true);
 function oval(x,y,rx,ry,color){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
 }
 if(custom){
   // Broad satin paint, keeping enough of the original metal and chalk tint.
   c.fillStyle=paint+'f4';c.fillRect(x0,y0,w,h);
   c.fillStyle=gradient(0,y0,0,y1,[[0,'#1518193d'],[.23,'#dfdac815'],[.48,'#e4eceb0c'],[.72,'#1024370d'],[1,'#201f1f3e']]);
   c.fillRect(x0,y0,w,h);
   for(const sign of [-1,1]){
     const spanX=sign<0?axis-x0:x1-axis;
     c.save();c.translate(axis,y0);c.scale(sign,1);
     // Sloping panels and trailing edge accent colors describe the wing chord.
     for(let i=0;i<6;i++){
       const y=h*(.055+i*.174);
       const pts=[[0,y],[spanX,y+h*.29]];
       line(pts,'#1d242b6a',.62);
       line(pts.map(([x,y])=>[x,y+a]),'#e1e2de61',.48)
     }
     for(const f of [.27,.4,.61,.86]){
       const x=spanX*f;
       line([[x,0],[x,h]],'#1c232977',.61);
       for(let i=0;i<h;i+=6.6*a)oval(x+1.84*a,i,.54*a,.54*a,'#e4eeed74')
     }
     const inner=[[spanX*.155,0],[spanX*.38,h*.43],[spanX*.29,h],[0,h],[0,0]];
     field(inner,'#20292f36');line(inner,'#17242e63',.8);
     c.restore()
   }
 }
 // Broken-angle paint masks under the engraved panels and pilot's own ink.
 if(paint==='#617459'||paint==='#a6afb1'||paint==='#466785'){
   const forest=paint==='#617459',silver=paint==='#a6afb1';
   const colors=forest?['#202732','#939052','#404b38','#bd976b']:silver?
     ['#617282','#dee4e6','#91a4b6','#b4c5cd']:['#243b59','#96afc0','#35536d','#678eaa'];
   c.save();c.translate(x0,y0);c.scale(w,h);
   c.globalAlpha=forest?.73:silver?.23:.4;
   for(const [i,pts] of [
     [0,[[0,.28],[.34,.11],[.47,.28],[.3,.39],[.38,.55],[.19,.53],[.08,.74],[0,.69]]],
     [1,[[0,.45],[.19,.27],[.31,.42],[.21,.48],[.24,.61],[0,.7]]],
     [2,[[.24,.66],[.47,.38],[.68,.64],[.58,.85],[.4,.7],[.31,.83]]],
     [3,[[.04,.68],[.23,.59],[.11,.82],[0,.81]]],
     [0,[[.53,.13],[.79,.04],[1,.51],[.91,.68],[.77,.45],[.71,.55],[.56,.39]]],
     [1,[[.67,.31],[.84,.36],[.91,.51],[.73,.42],[.65,.56],[.61,.45]]],
     [0,[[.57,.71],[.81,.52],[.86,.68],[1,.73],[1,.82],[.83,.79],[.64,.96]]],
     [3,[[.65,.69],[.8,.58],[.82,.64],[.74,.74]]],
     [1,[[.28,.76],[.49,.85],[.46,1],[.11,1]]]
   ])field(pts,colors[i]);
   c.restore()
 }
 // Thin outboard identification stripes follow the local sweep.
 if(custom)for(const sign of [-1,1]){
   c.save();c.translate(axis,y0);c.scale(sign,1);
   const breadth=sign<0?axis-x0:x1-axis;
   function band(l,r,col){
     const offset=.112;
     field([[breadth*(l+offset),-2],[breadth*(r+offset),-2],[breadth*(r-offset*.41),h+2],[breadth*(l-offset*.41),h+2]],col)
   }
   if(breadth>span*.22){
     band(.86,1.15,deep+'90');band(.88,.898,cream+'b5');band(.906,.911,cream+'97');band(.969,1.15,accent+'9c')
   }
   c.restore()
 }
 if(custom){
   // Fitted spine and paired recesses. No fixed wing template is pasted on.
   for(const sign of [-1,1]){
     function panel(a,b,l,r,color){
       const rows=runs.filter(v=>v.t>=a&&v.t<=b);
       if(rows.length<2)return;
       const path=rows.map(({y})=>[axis+sign*radius(y,sign)*l,y]);
       for(const {y} of rows.reverse())path.push([axis+sign*radius(y,sign)*r,y]);
       field(path,color)
     }
     panel(.01,.998,0,1.05,paint);
     panel(.01,.998,.60,1.03,deep+'9f');
     panel(.17,.95,.93,.95,cream+'58');
     panel(.32,.87,.74,.79,ink+'e3');
     panel(.438,.717,.80,1.08,ink+'de');
     panel(.456,.54,.81,1.055,deep);
     panel(.52,.528,.81,1.055,cream+'85');
     panel(.70,.955,.47,.6,deep+'70');
     panel(.48,.83,.30,.34,deep+'d6');
     panel(.073,.118,0,1.2,deep+'94');
     panel(.0,.082,0,1.65,ink+'e5');
     panel(.119,.124,0,1.12,deep+'d6');
     panel(.124,.126,0,1.08,cream+'94');
     for(let i=0;i<6;i++){
       const y=y0+h*(.59+i*.018),x=axis+sign*radius(y,sign);
       const pts=[[axis+(x-axis)*.83,y],[axis+(x-axis)*1.04,y-h*.012]];
       line(pts,steel,1.8)
     }
     const spine=runs.filter(v=>v.t>.17&&v.t<.9).map(({y})=>[axis+radius(y,sign)*sign*.62,y]);
     line(spine,sign<0?'#edf3ef55':'#09213a70',1.15);
   }
   const r=radius(y0+h*.46);
   c.fillStyle=gradient(axis-r,0,axis+r,0,[[0,'#06152649'],[.12,'#ffffff0f'],[.3,'#ecf0ee24'],[.47,'#d4ffff15'],[.74,'#13283730'],[1,'#0013216b']]);
   c.fillRect(axis-r,y0,2*r,h);
   for(const t of [.19,.515,.765,.85,.92]){
     const y=y0+t*h,v=radius(y);
     line([[axis-v*.61,y],[axis,y+h*.017],[axis+v*.61,y]],deep+'b5',.71);
   }
   // Narrow vent over the centerline.
   const yy=y0+.653*h,ww=radius(yy)*.185;
   c.fillStyle=ink+'c3';c.fillRect(axis-ww,yy-h*.028,2*ww,h*.056);
   for(let i=-2;i<=2;i++){
     const y=yy+i*.011*h;
     line([[axis-ww*.8,y],[axis+ww*.8,y]],steel,.83)
   }
   if(seat){
     const {x,y,rx,ry}=seat;
     oval(x,y+ry*.04,rx*1.24,ry*1.12,'#08141980');
     oval(x,y,rx*1.158,ry*1.057,'#202428');
     oval(x,y,rx*1.087,ry*1.025,'#868a80');
     oval(x,y,rx*1.025,ry,'#0e1417');
     const glass=gradient(x-rx,y-ry*.13,x+rx,y+ry*.22,[
       [0,'#5a6768'],[.12,'#2e3f48'],[.34,'#475661'],[.48,'#273541'],
       [.57,'#263138'],[.75,'#15222b'],[1,'#5d6970']]);
     oval(x,y,rx*.96,ry*.973,glass);
     c.save();
     c.beginPath();c.ellipse(x,y,rx*.943,ry*.965,0,0,Math.PI*2);c.clip();
     // Recessed headrest, harness rails, visor and coaming below the glazing.
     c.fillStyle='#0b1216bf';c.fillRect(x-rx*.69,y-ry*.42,rx*1.38,ry*1.08);
     for(const side of [-1,1]){
       c.fillStyle='#a3a4948b';c.fillRect(x+side*rx*.59,y-ry*.29,rx*.055,ry*.88)
       c.fillStyle='#817a6399';c.fillRect(x+side*rx*.38,y-ry*.15,rx*.08,ry*.52)
     }
     oval(x,y-.84*ry,.87*rx,.44*ry,'#141b23');
     oval(x,y+.18*ry,.59*rx,.21*ry,'#171c1b');
     oval(x,y-.046*ry,.414*rx,.196*ry,'#0a1419');
     oval(x,y,.379*rx,.157*ry,'#757b72');
     oval(x-rx*.105,y-.014*ry,.217*rx,.109*ry,'#99a39f');
     field([[x-rx,y-ry*.2],[x+rx,y-ry*.88],[x+rx,y-ry*.51],[x-rx,y+ry*.30]],'#eaf7ff20');
     c.fillStyle=gradient(x-rx,y,x+rx,y,[[0,'#b8d4e599'],[.14,'#a9c2db52'],[.21,'#bdd6ea6b'],[.37,'#6793b446'],[.63,'#37536e22'],[.88,'#87acbd28'],[1,'#ccdefc7e']]);
     c.fillRect(x-rx,y-ry,2*rx,2*ry);
     for(const f of [-.41,.64]){
       c.beginPath();c.moveTo(x-rx,y+ry*f);c.quadraticCurveTo(x,y+ry*(f-.23),x+rx,y+ry*f);
       c.strokeStyle='#16191b';c.lineWidth=rx*.113;c.stroke();
       c.strokeStyle='#a1998a';c.lineWidth=rx*.032;c.stroke()
     }
     c.restore()
   }
 }
 // A small winged chevron on the broadest free panel, like the AI markings.
 if(custom)for(const {x,y,r,sign} of badges){
   c.save();c.globalAlpha=.83;
   oval(x,y,r,r,deep);oval(x,y,r*.90,r*.90,accent);oval(x,y,r*.78,r*.78,'#214764');
   c.save();c.translate(x,y);c.scale(r,r);
   field([[0,-.69],[.63,.29],[0,.08],[-.63,.29]],cream);
   field([[0,.21],[.38,.37],[0,.63],[-.38,.37]],cream);
   c.restore();c.restore()
 }
 c.restore()
}

// Follow the location and length of short colored marks. These are purely
// decorative fairings on the existing mesh, including on mirrored sketches.
function paintFairings(c,s,list){
 const {span}=s,handled=new Set(),fittings=[];
 c.save();c.globalCompositeOperation='source-atop';
 for(const stroke of list){
   if(!stroke.pts||!['engine','gun'].includes(stroke.t))continue;
   for(const pts of parts(stroke)){
     let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
     for(const [x,y] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
     const w=Math.max(stroke.w+6,x1-x0+stroke.w+6),h=y1-y0+stroke.w+5;
     if(w>span*.15||h>span*.36||h<span*.04)continue;
     const x=(x0+x1)*.5,y=(y0+y1)*.5;
     const color=(stroke.col===2?s.paint:metalPalette[stroke.col])||s.paint;
     handled.add(stroke);
     if(fittings.length<12)fittings.push({x,y,u:2/w,v:2/h,rise:Math.min(.72,w/span*7)});
     c.save();c.translate(x,y);
     c.fillStyle='#071a28ab';c.beginPath();c.roundRect(-w*.54,-h*.51,w*1.12,h*1.09,w*.4);c.fill();
     const body=c.createLinearGradient(-w*.5,0,w*.5,0);
     for(const [a,col] of [[0,'#132e39'],[.11,color],[.32,color],[.68,color],[1,'#0b2530']])body.addColorStop(a,col);
     c.beginPath();c.roundRect(-w*.5,-h*.52,w,h*1.037,w*.42);c.fillStyle=body;c.fill();c.clip();
     const sheen=c.createLinearGradient(-w*.5,0,w*.5,0);
     for(const [a,col] of [[0,'#000d1740'],[.19,'#fcfff943'],[.39,'#dcffff24'],[.44,'#08172d0d'],[.86,'#051b309f'],[1,'#8ec1ba55']])sheen.addColorStop(a,col);
     const motor=stroke.t==='engine';
     c.fillStyle=motor?'#71838a':s.deep;c.fillRect(-w,-h,w*2,h*(motor?1.72:.72));
     c.fillStyle='#0c2431';c.fillRect(-w,motor?h*.16:-h*.265,w*2,h*.069);
     c.fillStyle=motor?'#919899':s.deep;c.fillRect(-w,motor?h*.16:-h*.265,w*2,h*.048);
     c.fillStyle=s.cream+'6d';c.fillRect(-w,-h*.30,w*2,h*.017);
     c.fillStyle=sheen;c.fillRect(-w*.5,-h*.6,w,h*1.2);
     if(motor){
       c.fillStyle='#0e233488';for(let j=-2;j<=2;j++)c.fillRect(w*j*.16,-h*.2,w*.026,h*.33)
     }
     c.restore()
   }
 }
 c.restore();
 if(fittings.length){
   s.fairings=fittings;
   const height=s.height;
   s.height=(x,y,d)=>{
     let extra=0;
     for(const f of fittings){
       const dx=(x-f.x)*f.u,dy=(y-f.y)*f.v;
       if(Math.abs(dx)<1&&Math.abs(dy)<1)extra=Math.max(extra,f.rise*Math.sqrt(1-dx*dx)*(1-dy**4))
     }
     return height(x,y,d)+extra
   }
 }
 return handled
}

// Standalone comparison card rendered from both real 3D models. It does
// not need a server, an account, or a copy of the pilot's name.
function comparisonCard(current,polished,pose,place){
 const canvas=document.createElement('canvas'),w=1440,h=754;
 canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d',{alpha:false});
 const sky={x:80,y:275,z:0,yaw:.59,pitch:-.153,roll:0,f:910,cx:w/2,cy:h/2};
 drawVista(g,sky,w,h,0,true,place);
 const tint=g.createLinearGradient(0,0,0,h);
 tint.addColorStop(0,'#0618248c');tint.addColorStop(.32,'#081d3419');tint.addColorStop(1,'#0d253c35');
 g.fillStyle=tint;g.fillRect(0,0,w,h);
 const other=makePlane(188,!polished);
 const view=new PlaneRenderer();
 for(let i=0;i<2;i++){
   const x=w*(i?.75:.25);
   g.save();g.shadowColor='#02122275';g.shadowBlur=19;g.shadowOffsetY=10;
   view.render(g,i===Number(polished)?current:other,x,402,564,pose,1.28,false,true,{map:place});
   g.restore();
   const title=i?'POLISHED':'ORIGINAL';
   g.fillStyle=i?'#ffda68':'#112b39ec';
   g.beginPath();g.roundRect(x-116,33,232,58,15);g.fill();
   g.font='30px block,sans-serif';g.fillStyle=i?'#162b37':'#f4fafb';
   g.textAlign='center';g.textBaseline='middle';g.fillText(title,x,63)
 }
 return canvas.toDataURL('image/jpeg',.96)
}
