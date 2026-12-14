// The frame, painted metal, polycarbonate, screws and dial graduations are
// baked once per layout. Only moving instruments and reflections need updates.
const drawCockpit=(()=>{
 'use strict';
 const pi=Math.PI,tau=2*pi,clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
 let plate=null;
 function bank(roll,w,h,steady,reduced){
   if(steady&&reduced)return 0;
   const scale=Math.min(1,1.35*w/h,2*h/w);
   return clamp(roll,-1.12,1.12)*scale*(steady?.09:.18)
 }
 function stops(g,colors){
   for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
   return g
 }
 const paint=(g,x,y,v,w,...c)=>stops(g.createLinearGradient(x,y,v,w),c);
 function disc(g,x,y,r,c){
   g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()
 }
 function line(g,x,y,u,v,c,w){
   g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function box(g,x,y,w,h,r,c){
   g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
 }
 function text(g,t,x,y,h,c){
   g.textAlign='center';g.textBaseline='middle';g.font='bold '+h+'px monospace';g.fillStyle=c;g.fillText(t,x,y)
 }
 function panel(g,pts,color,edge,width){
   g.beginPath();
   for(let i=0;i<pts.length;i+=2)if(i)g.lineTo(pts[i],pts[i+1]);else g.moveTo(pts[i],pts[i+1]);
   g.closePath();g.fillStyle=color;g.fill();
   if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}
 }
 function screw(g,x,y,r,slit){
   disc(g,x,y+.12*r,r*1.18,'#80909677');
   disc(g,x,y,r*1.19,'#050b10');
   disc(g,x,y,r*.90,paint(g,x-r,y-r,x+r,y+r,'#e5efe9','#75868b','#354448','#161f22'));
   const a=.79*r*Math.cos(slit),b=.79*r*Math.sin(slit);
   line(g,x-a,y-b,x+a,y+b,'#132029',.39*r)
 }
 // Reserve the actual touch row and map. On narrow screens the panel sits
 // above the buttons, so a fingertip cannot cover an instrument dial.
 function layout(w,h,d,night,training){
   const narrow=w<680||h<495;
   const buttons=document.getElementById('flightBtns')?.getBoundingClientRect();
   const left=narrow?116:Math.max(172,w*.023+146);
   const right=(buttons?.width?buttons.left:w-(w>820?360:277))-6;
   const avail=Math.max(0,right-left),mid=w/2;
   let size=Math.min(h,w*.92),x=mid,bottom=h;
   const offset=Math.max(0,mid+.252*size-right);
   if(avail>=.475*size&&offset<.105*w){
     size=Math.min(size,avail/.51);
     x=clamp(mid,left+.252*size,right-.252*size)
   }else{
     const raised=Math.max(buttons?.height?h-buttons.top+3:81,narrow?107:161);
     bottom-=Math.min(raised,h*.195);
     size=Math.min(w*1.16,Math.max(h*.59,(h*.319-raised)/.252))
   }
   // Leave room for the lower dial on the inside of a turn.
   bottom=Math.min(bottom,h-size*.045);
   const sheet=document.createElement('canvas');
   // Cache the extra area exposed by a bank once, including the lower panel.
   const angle=bank(1.12,w,h,false,false);
   const px=Math.ceil(.55*h*Math.sin(angle))+2,py=Math.ceil(.5*w*Math.sin(angle))+2;
   const sw=w+2*px,sh=h+2*py;
   sheet.width=Math.round(sw*d);sheet.height=Math.round(sh*d);
   const g=sheet.getContext('2d');
   g.scale(sheet.width/sw,sheet.height/sh);g.translate(px,py);
   const o={sheet,w,h,d,x,bottom,px,py,sw,sh,night,training,s:size/1000};
   frame(g,o);consolePlate(g,o);texture(g,o);glass(g,o);return o
 }
 // A fixed seed for the tiny nicks in the paint and polish marks on the
 // windshield. Redrawing the layout must not perturb any simulation RNG.
 function pickRandom(seed){
   return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 }
 function texture(g,o){
   const {w,h,night}=o,rand=pickRandom(7503);
   // Material grain at two frequencies. Composite before fitting glass so
   // the open view is clean, with no animated film noise over the scenery.
   const tile=document.createElement('canvas');
   tile.width=tile.height=164;
   const t=tile.getContext('2d'),run=t.createImageData(164,164),px=run.data;
   for(let i=0;i<px.length;i+=4){
     const n=rand()+rand()-1,white=n>0;
     px[i]=white?232:1;px[i+1]=white?235:5;px[i+2]=white?238:8;
     px[i+3]=(white?30:74)*Math.abs(n)
   }
   t.putImageData(run,0,0);
   for(let i=0;i<311;i++){
     const x=rand()*164,y=rand()*164;
     line(t,x,y,x+rand()**4*7,y+rand()*2,rand()<.54?'#fff7d850':'#02040477',.12+rand()*.58)
   }
   g.save();g.globalCompositeOperation='source-atop';
   g.fillStyle=g.createPattern(tile,'repeat');
   g.globalAlpha=.52;g.fillRect(-o.px,-o.py,o.sw,o.sh);
   g.scale(.55,.61);g.globalAlpha=.72;g.fillRect(-2*o.px,-2*o.py,2*o.sw,2*o.sh);
   g.restore();
   // Tinted skylight and a warm grazing reflection across upper surfaces.
   g.save();g.globalCompositeOperation='source-atop';
   g.fillStyle=paint(g,0,h*.37,w*.87,h*.71,...(night?
     ['#658dca41','#476ca822','#16305925','#07162644']:
     ['#fff2be3d','#c7965e13','#35435819','#394e5626']));
   g.fillRect(-o.px,-o.py,o.sw,o.sh);g.restore()
 }
 function frame(g,o){
   const {w,h,night,x,bottom,s}=o,rand=pickRandom(661251);
   const high=night?'#849db5':'#ebd7b0',rim=night?'#39566c':'#797e79';
   const size=Math.min(1.3,h/710,w/960);
   for(const sign of [-1,1]){
     const width=sign<0?x:w-x,start=width*.245,k=size;
     g.save();g.translate(x,bottom);g.scale(sign,1);
     // Curve the bow in normal space so that the cross section and its
     // tubular harness keep their width around the bend.
     const point=t=>{
       const a=1-t;
       return [a*a*a*start+3*t*a*a*width*.76+3*t*t*a*width*.86+t*t*t*width*1.09,
         -a*a*a*83*s-3*t*a*a*bottom*.30-3*t*t*a*bottom*.39-t*t*t*bottom*1.13]
     };
     const border=[];
     for(let i=0;i<=80;i++){
       const t=i/80,[u,v]=point(t),[j,l]=point(t+.0001);
       const r=k*(1.42-.57*t)/Math.hypot(l-v,j-u);
       border.push([u,v,(v-l)*r,(j-u)*r])
     }
     const pos=(i,l)=>{
       const [u,v,a,b]=border[i];return [u+l*a,v+l*b]
     };
     const wedge=(l,r,c,begin=0,end=80)=>{
       const path=[];
       for(let i=begin;i<=end;i++)path.push(...pos(i,l));
       for(let i=end;i>=begin;i--)path.push(...pos(i,r));
       panel(g,path,c)
     };
     const dark=paint(g,0,0,0,-bottom,'#060a0e','#181c1d','#262b2c','#101619');
     const steel=paint(g,0,0,0,-bottom,'#0b1216','#202627','#474a45','#272d30','#101417');
     // Side window and gasket, folded flange and dark neoprene insert.
     wedge(20,600,'#1e353e36');
     wedge(-26,27,'#040608');
     wedge(-25.5,-23,sign<0?high:rim);
     wedge(-22,-18,dark);wedge(-21.7,-21.1,'#adb3b285');
     wedge(-18.3,-12,'#090d10');wedge(-16.5,-14.5,'#464d4e');
     wedge(-13,13,steel);
     wedge(-12.9,-10.2,sign<0?'#a79d82':'#687377');
     wedge(-10.2,-8.2,'#64645e');wedge(-8.2,-7.5,'#a9b0a793');
     wedge(-4,1,'#07131853');wedge(7,14,'#03050480');
     wedge(12,22,dark);wedge(13.4,14.3,'#e6ebed85');wedge(18,22,'#0507097c');
     wedge(22,24,'#3a474a');wedge(24,25,'#858a86');
     // Twin cable loom and metal retainers on the starboard side.
     const cable=(a,r)=>{
       wedge(a-r,a+r,'#05080a');
       wedge(a-r*.65,a+r*.83,'#282d2d');
       wedge(a-r*.47,a-r*.08,'#545957');
       wedge(a+r*.34,a+r*.9,'#161819')
     };
     cable(14,3.3);if(sign>0)cable(7.3,3.9);
     for(let i=10;i<74;i+=13){
       wedge(-14,19,'#00060aff',i,i+1);
       wedge(2,20,'#010203',i+1,i+3);
       wedge(2,19,'#373b3b',i+1,i+2);
       wedge(7,11,rim,i+1,i+2);
       wedge(12,15,'#141817',i+1,i+2);
       wedge(16,17,high,i+1,i+2);
       const [a,b]=pos(i+2,1);
       screw(g,a,b,k*3.3,rand()*pi)
     }
     for(let i=6;i<75;i+=6){
       const [u,v]=pos(i,-3.2);
       screw(g,u,v,k*(5.1-i*.023),rand()*pi)
     }
     for(let i=0;i<110;i++){
       const p=5+(rand()*68|0),f=rand()<.55?-11-rand()*2:rand()*30-14;
       line(g,...pos(p,f),...pos(p+1,f+.27*rand()),rand()<.72?'#d2d1bd59':'#06090dbf',k*rand()**2+.1)
     }
     // A stamped service label sits along one jamb, above the side vent.
     if(sign===1){
       const [u,v,a,b]=border[48];
       g.save();g.translate(u,v);g.rotate(Math.atan2(-a,b));g.scale(k, k);
       box(g,-42,-9,88,13,1,'#080b0e');
       for(let i=0;i<6;i++)line(g,-36+4*i,3,-34+4*i,-8,'#ba9555',1.65);
       text(g,'CABIN   02',14,-2.1,8,'#cabfa2');g.restore()
     }
     const y=-.165*bottom;
     const edge=width+o.px,base=h+o.py-bottom+4;
     const sill=[edge,0,edge,y,width,y,width*.57,y*.59,0,-45*s,0,base,edge,base];
     panel(g,sill,paint(g,0,y,0,0,'#2d3232','#11171b','#090e0e'),'#080d0f',12*k);
     line(g,width,y-3*k,width*.57,y*.59-3*k,'#8b919088',4*k);
     for(const [at,len,color] of [[7,4,'#020607'],[14,3,'#080b0e'],[18,1.2,'#5a5b52'],[29,9,'#11151a']]){
       line(g,width,y+at*k,width*.57,y*.59+at*k,color,len*k)
     }
     for(let i=0;i<9;i++)screw(g,width*(.612+i*.046),y*(.629+i*.043)+29*k,4.6*k,i*.24);
     g.restore()
   }
 }
 function glass(g,o){
   const {w,h,x,s,night,bottom}=o,rand=pickRandom(781021);
   const shade=g.createRadialGradient(w/2,h*.42,h*.18,w/2,h*.42,Math.hypot(w,h)*.54);
   stops(shade,['#142b3300','#142b3301','#071a2314','#020c145e']);
   g.fillStyle=shade;g.fillRect(-o.px,-o.py,o.sw,o.sh);
   for(const side of [-1,1]){
     // A shifted double image from the rim, visible along the side glass.
     g.save();g.translate(w*.5,bottom);g.scale(side,1);
     const wid=w*.5;
     g.strokeStyle=night?'#a2d1ef0d':'#ffedc40e';
     for(const m of [1,.972]){
       g.lineWidth=m===1?Math.min(h,w)*.029:1.4;
       g.beginPath();g.moveTo(wid*.14,-190*s);
       g.bezierCurveTo(wid*.59*m,-bottom*.355,wid*.81*m,-bottom*.54,wid*.98*m,-bottom*1.18);g.stroke()
     }
     g.restore()
   }
   const r=Math.min(w,h);
   // Delicate arcing wipe marks and sparse specks at the periphery only.
   const flecks=clamp(w*h*.00067,130,580);
   for(let i=0;i<flecks;i++){
     const a=rand()*tau,rho=.24+rand()*.28,b=.3+rand()*.9;
     const px=w*(.5+Math.sin(a)*rho),py=h*(.46+Math.cos(a)*rho);
     if(py>h*.73)continue;
     line(g,px,py,px+b,py+.15,b<.85?'#ffece13a':'#171b2434',b*.97);
     if(i%9===0){
       g.beginPath();g.arc(px-Math.sin(a)*r*.47,py-Math.cos(a)*r*.47,r*.47,pi/2-a,pi/2-a+.12*rand()**2);
       g.lineWidth=.28+rand()*.43;g.strokeStyle='#ffffff29';g.stroke()
     }
   }
   // A laminated combiner, connected to the instrument coaming at both
   // corners. Match the adjusted instrument position in portrait layouts.
   const cx=w*.5,cy=h*.455,rx=Math.min(w*.255,h*.247),ry=Math.min(h*.193,w*.255);
   const y2=Math.min(cy+ry*1.14,bottom-s*217),y1=cy-ry;
   const edge=[cx-rx*.82,y1,cx+rx*.82,y1,cx+rx,y1+.23*ry,cx+rx*.88,y2-.21*ry,cx+rx*.71,y2,cx-rx*.71,y2,cx-rx*.88,y2-.21*ry,cx-rx,y1+.23*ry];
   o.glass={cx,cy,rx,ry,y1,y2};
   g.save();g.translate(0,2.3);
   panel(g,edge,'#11483204','#0015144d',2.1);
   g.restore();
   panel(g,edge,paint(g,cx,y1,cx,y2,'#85fed114','#52d4a004','#406e6911','#27857023'),'#b9efdc8e',1.3);
   line(g,cx-rx*.77,y1+2.5,cx+rx*.81,y1+2.5,'#d2fae178',.69);
   for(const side of [-1,1]){
     const anchor=clamp(108+side*(cx-x)/s,105,251);
     const u=x+side*s*anchor,v=bottom-s*(206-.106*(anchor-108)),m=cx+side*rx*.77;
     const pad=clamp(s*10,2,12);
     // Each mount follows the bezel to the edge of the glass.
     if(v>y2+pad){
       line(g,u,v,m,y2-pad*.55,'#020509',pad*1.59);
       line(g,u,v,m,y2-pad*.7,'#252c2d',pad*1.10);
       line(g,u+pad*.23,v,m+pad*.23,y2-pad*.76,'#797f81',pad*.15)
     }
     line(g,m+side*pad,y2-1.59*pad,m-side*1.4*pad,y2+.23*pad,'#030607',pad*1.6);
     line(g,m+side*pad,y2-1.86*pad,m-side*1.4*pad,y2+.03*pad,'#3b4446',pad*1.25);
     screw(g,m,y2-pad*.87,pad*.41,side)
   }
 }
 // Gauge collars are recessed below the casting. The lip reflects the
 // upper sky while the lower inside rim catches bounced light.
 function housing(g,x,y,r){
   g.save();g.translate(x,y);g.scale(r/80,r/80);
   const boxFace=paint(g,-60,-84,28,88,'#3f4648','#21292d','#121517');
   box(g,-82,-80,164,167,20,'#020404');
   box(g,-81,-83,162,166,19,paint(g,0,-82,0,82,'#788080','#151a1c','#373a39'));
   box(g,-79,-80,158,159,17,boxFace);
   for(const a of [-1,1])for(const b of [-1,1])screw(g,a*65,b*65,6.1,a*.4+b*.86);
   disc(g,0,3,80,'#040607');
   disc(g,0,0,79,paint(g,-32,-72,37,70,'#a6aca9','#31373b','#060809','#474946'));
   disc(g,0,1,76,paint(g,20,-69,-49,67,'#141718','#05070a','#6f797b'));
   disc(g,0,0,73,'#06080a');
   disc(g,0,-1,71,paint(g,10,-60,-20,67,'#080b0f','#384145','#858b89'));
   disc(g,0,0,69,paint(g,0,-69,0,69,'#010304','#0c1214','#070d0f'));
   for(let i=0;i<88;i++){
     const a=pi*i/44;
     line(g,75*Math.cos(a),75*Math.sin(a),78*Math.cos(a),78*Math.sin(a),i%2?'#010406b5':'#9aa5a276',1)
   }
   g.restore()
 }
 function ticks(g,x,y,cap){
   g.save();g.translate(x,y);
   for(let n=0;n<=40;n++){
     const a=pi*(.75+1.5*n/40),X=Math.cos(a),Y=Math.sin(a),major=n%5===0;
     const col=n>35?'#ce7f48':'#c4d7ca';
     line(g,64*X,64*Y,X*(major?52:58),Y*(major?52:58),col,major?2.8:1.5);
     if(n>0&&n<40&&n%10===0)text(g,''+n/10*cap/4,X*41,Y*41,13,col)
   }
   g.restore()
 }
 function rotary(g,x,y,a,r){
   g.save();g.translate(x,y);g.scale(r,r);
   disc(g,1,4,21,'#030609');
   disc(g,0,0,20,paint(g,-10,-16,12,21,'#777977','#2b3032','#000303','#171a1c'));
   disc(g,0,0,16,'#070c10');
   for(let j=0;j<20;j++){
     const a=j*pi/10;
     line(g,11*Math.cos(a),11*Math.sin(a),17*Math.cos(a),17*Math.sin(a),'#485152',1.9)
   }
   g.rotate(a);
   disc(g,0,0,13,paint(g,0,-12,0,16,'#525552','#232827','#151a1a'));
   box(g,-2,-14,4,11,.8,'#cec6ad');g.restore()
 }
 function consolePlate(g,o){
   const {w,x,bottom,s,h,night}=o;
   g.save();g.translate(x,bottom);g.scale(s,s);
   const extra=(h+o.py-bottom)/s,shoulder=(Math.max(x,w-x)+o.px)/s,rand=pickRandom(8123);
   const base=paint(g,-24,-211,17,0,'#020405','#13191a','#040708');
   // Compound rubber glare shield with a rolled, worn front seam.
   const surround=[-shoulder,extra+8,-shoulder,-33,-448,-65,-372,-132,-316,-176,-267,-200,-107,-218,-85,-247,85,-247,107,-218,267,-200,316,-176,372,-132,448,-65,shoulder,-33,shoulder,extra+8];
   g.lineJoin='round';
   panel(g,surround,base,'#050708',24);
   panel(g,surround,base,paint(g,-351,-190,425,-140,night?'#456073':'#85817a','#242828','#536368','#182124'),17);
   panel(g,surround,base,'#111417',11);
   for(const sign of [-1,1]){
     g.save();g.scale(sign,1);
     const end=extra+8;
     panel(g,[0,end,0,-191,253,-181,306,-155,381,-80,412,end],paint(g,-75,-192,6,14,'#030608','#252a2a','#0b0d0e'),'#020608',6);
     panel(g,[78,end,83,-184,249,-172,278,-140,278,end],paint(g,-12,-188,43,-25,'#101514','#333a38','#171c1f'),'#373d3e',3);
     panel(g,[108,-209,258,-194,314,-163,331,-134,252,-166,101,-184],paint(g,80,-200,112,-176,'#454a48','#232b2b','#030507'));
     line(g,108,-209,258,-194,'#73757491',2.5);
     // Sun-bleached stitching and intermittent wear.
     for(let i=0;i<16;i++){
       const X=112+i*9;
       line(g,X,-214+i*.94,X+4.5,-213.6+i*.94,'#a3a09b7f',1.8);
       if(rand()>.4)line(g,X,-211+i*.94,X+rand()*9,-210+i*.94,'#bbb49f96',1.6)
     }
     for(let i=0;i<8;i++){
       box(g,288,-124+i*7,41+i*2,5,2,'#575d5a');
       box(g,288,-125+i*7,40+i*2,4.5,2,'#020607')
     }
     for(let i=0;i<3;i++){
       const X=300+i*25;
       box(g,X-11,-55,23,22,2,'#434844');box(g,X-11,-56,23,21,2,'#050607');
       box(g,X-8,-53,17,15,1,'#242c29')
     }
     screw(g,264,-146,5.2,.3);screw(g,263,-26,5.2,-.94);
     rotary(g,266,-83,sign*1.18,.64);
     for(let n=0;n<10;n++)screw(g,391+n*36,-57+n*1.02,4.5,rand()*pi);
     panel(g,[358,extra+6,363,-80,383,-78,402,extra+6],paint(g,362,0,396,0,'#0d1215','#414542','#0c0f11'));
     g.restore();
     housing(g,sign*170,-89,77);
     ticks(g,sign*170,-89,sign===1?600:800);
     text(g,'FLIGHT',sign*325,-65,10,'#b9c0ae');
     const glyphs=['PWR','BRK','DMG'];
     for(let i=0;i<3;i++)text(g,glyphs[i],sign*(300+i*25),-27,9,'#daceb4')
   }
   panel(g,[-89,extra+4,-89,-178,-71,-235,71,-235,89,-178,89,extra+4],base,'#090e10',4);
   housing(g,0,-92,85);
   box(g,-78,-242,156,55,6,'#06090b');
   box(g,-74,-238,148,47,6,'#384042');
   box(g,-72,-236,144,41,5,'#030506');
   box(g,-69,-233,138,36,5,'#091314');
   for(let dir of [-1,1])screw(g,dir*98,-198,5,.85*dir);
   if((h-bottom)/s>6){
     // Portrait layouts have additional apron visible below the gauges.
     line(g,-381,6,381,6,'#020507',7);
     for(const sign of [-1,1]){
       const x=sign*168;
       box(g,x-81,16,162,136,8,'#020609');
       box(g,x-78,18,156,132,7,paint(g,x,16,x,137,'#333a3c','#13191a'));
       for(let j=-1;j<=1;j++){
         text(g,sign<0?['DIM','PANEL','MAP'][j+1]:['RANGE','SET','MODE'][j+1],x+j*48,38,9.4,'#cdd0c7');
         rotary(g,x+j*48,72,j*.93-sign*.31,.96);
         box(g,x+j*48-17,107,34,15,2,'#090c0d');
         box(g,x+j*48-9,111,18,6,1,'#567068')
       }
     }
     box(g,-77,15,154,110,7,'#353c3c');box(g,-73,19,146,100,5,'#070d0e');
     for(let j=-1;j<=1;j++){
       text(g,['SYS','NAV','COM'][j+1],j*44,39,11,'#99ad9f');
       for(let i=0;i<5;i++)box(g,j*44-13,56+i*9,26,5,1,i===0&&j>0?'#203c39':'#529382')
     }
   }
   g.restore()
 }
 function dial(g,x,unit,value,ratio,size){
   g.save();g.translate(x,-89);
   const a=pi*(.75+1.5*clamp(ratio,0,1));
   g.save();g.rotate(a);
   panel(g,[-12,-3,42,-2.8,60,0,42,2.8,-12,3],'#efcf89','#24404d',1.2);
   line(g,9,-1,48,-1,'#fff1cb',1.3);
   g.restore();disc(g,0,0,8,'#060e15');disc(g,0,0,5.2,'#859493');
   const fs=clamp(15/size,24,32);
   box(g,-36,7,72,fs+4,5,'#071416');
   text(g,String(Math.round(value)),0,10+fs/2,fs,'#afffd7');
   text(g,unit,0,53,clamp(9/size,12,18),'#d4dfdd');
   g.restore()
 }
 function globe(g,p){
   g.save();g.translate(0,-92);
   g.beginPath();g.arc(0,0,71,0,tau);g.clip();
   g.save();g.rotate(-p.roll);g.translate(0,p.pitch*90);
   g.fillStyle=paint(g,0,-100,0,0,'#0f2b39','#2773a1','#6ba7ba');g.fillRect(-163,-163,326,163);
   g.fillStyle=paint(g,0,0,0,100,'#855531','#79422c','#472d21');g.fillRect(-163,0,326,163);
   line(g,-145,0,145,0,'#e6f9ff',2.5);
   for(let i=-8;i<=8;i++)if(i){
     const dx=i%2?10:26,y=15.71*i;
     line(g,-dx,y,dx,y,'#f1fcfbda',1.8);
     if(i%2===0&&Math.abs(i)<=4)text(g,''+Math.abs(i*10),-39,y,11,'#ebfbf7')
   }
   panel(g,[-6,-70-p.pitch*90,0,-58-p.pitch*90,6,-70-p.pitch*90],'#fcf0c6');
   g.restore();
   for(let i=-4;i<=4;i++){
     const a=pi*(1.5+i/12),x=Math.cos(a),y=Math.sin(a),r=i%2?65:60;
     line(g,70*x,70*y,r*x,r*y,'#f6f6db',2.4)
   }
   for(const sign of [-1,1]){
     line(g,sign*61,0,sign*19,0,'#1a1e25',7);
     line(g,sign*61,0,sign*19,0,'#ffda51',4);
     line(g,sign*19,0,sign*19,8,'#ffda51',4);
   }
   disc(g,0,0,5.3,'#071117');disc(g,0,0,3.4,'#ffe160');
   g.restore()
 }
 function compass(g,p,s){
   const deg=p.yaw*180/pi,logical=Math.floor(deg/5);
   g.save();g.beginPath();g.rect(-69,-232,138,35);g.clip();
   for(let i=logical-5;i<=logical+5;i++){
     const x=(5*i-deg)*3.85;
     line(g,x,-231,x,i%2?-225:-221,'#a9c3ba',2);
     if(!(i%2)){
       const heading=(i*5%360+360)%360;
       const textValue=heading%90?''+heading/10:'NESW'[heading/90];
       text(g,textValue,x,-208,14,'#b1cbbe')
     }
   }
   box(g,-33,-232,66,35,3,'#081216');
   const heading=(Math.round(deg)%360+360)%360;
   text(g,String(heading).padStart(3,'0')+'°',1,-213,clamp(12/s,19,26),'#afffd7');
   panel(g,[-4,-232,0,-227,4,-232],'#ffe484');
   g.restore()
 }
 // Sky-referenced pitch graduations stay aligned with the rendered horizon,
 // including the level-camera preference. Keep the central view clear.
 function flightGlass(g,o,p,cam){
   const {cx,cy,rx,ry,y1,y2}=o.glass;
   const roll=cam?.roll??p.roll,pitch=cam?.pitch??p.pitch;
   const f=cam?.f??Math.max(.88*o.h,.56*o.w);
   const c=Math.cos(roll),t=Math.sin(roll);
   const label=clamp(rx*.076,10.5,13),day=!o.night;
   g.save();g.beginPath();g.rect(cx-rx*.79,y1+10,rx*1.58,y2-y1-19);g.clip();
   g.translate(cx,cy);g.rotate(-roll);
   const center=Math.round(36*pitch/pi);
   for(let i=center-4;i<=center+4;i++){
     const y=f*Math.tan(pitch-i*pi/36);
     if(Math.abs(y)>ry*1.4)continue;
     const major=i%2===0;
     if(!major&&(rx<106||f*.085<26))continue;
     const wide=i===0?.69:major?.585:.504;
     const inside=Math.max(29,rx*.316),outer=rx*wide;
     if(outer<inside+3)continue;
     for(const side of [-1,1]){
       const X=side*inside,X1=side*outer;
       const u=(X+X1)*.5,edge=cy+y*c-u*t;
       const a=clamp(Math.min(edge-y1,y2-edge)/(ry*.22),0,1);
       if(!a)continue;
       g.globalAlpha=(major?.87:.68)*a;
       const tone=day?'#b6ffcb':'#8dffd3';
       const dash=major&&i<0;
       for(let j=0;j<2;j++){
         g.strokeStyle=j?tone:'#082b26a6';
         g.lineWidth=(j?1.25:2.8)*(major?1:.82);
         g.beginPath();g.moveTo(X,y);
         if(dash){g.lineTo(u-side*2,y);g.moveTo(u+side*2,y)}
         g.lineTo(X1,y);
         if(major&&i)g.lineTo(X1,y+Math.sign(i)*4);
         g.stroke()
       }
       if(major&&rx>111&&side<0&&i!==0){
         const mark=String(Math.abs(i*5));
         text(g,mark,X1-12,y+1,label,'#001c15a1');
         text(g,mark,X1-12,y,label,tone)
       }
     }
   }
   g.restore()
 }
 function light(g,o,p,cam){
   const {w,h,night,x,s,bottom}=o;
   const source=typeof drawVista!=='undefined'?drawVista.light?.(night):null;
   const [sx,sy,sz]=source||[-.59,.076,.797];
   const yaw=cam?.yaw??p.yaw,roll=cam?.roll??p.roll,pitch=cam?.pitch??p.pitch;
   const u=sx*Math.cos(yaw)-sz*Math.sin(yaw),v=sx*Math.sin(yaw)+sz*Math.cos(yaw);
   const z=v*Math.cos(pitch)+sy*Math.sin(pitch),up=sy*Math.cos(pitch)-v*Math.sin(pitch);
   const a=u*Math.cos(roll)-up*Math.sin(roll),b=u*Math.sin(roll)+up*Math.cos(roll);
   g.save();g.translate(x,bottom);g.scale(s,s);
   // The dial cover reflects the sky as one curved panel. Each dial has
   // its own offset and a narrow inner shadow cast by the bezel.
   for(const dir of [-1,0,1]){
     const X=dir*170,Y=dir?-89:-92,R=dir?66:71;
     const shadow=g.createRadialGradient(X,Y+6,R*.61,X,Y,R);
     shadow.addColorStop(0,'#01050700');shadow.addColorStop(.78,'#01050716');shadow.addColorStop(1,'#010304aa');
     disc(g,X,Y,R,shadow);
     g.save();g.translate(X,Y);g.beginPath();g.arc(0,0,R,0,tau);g.clip();
     g.rotate(-roll*.52+dir*.18);
     const layer=-4+16*pitch;
     const relief=paint(g,0,layer-78,0,layer+37,'#eaf7fd09','#b7e4fc36','#b2daf416','#75abc201');
     panel(g,[-80,-100,80,-100,80,layer-8,0,layer+6,-80,layer-3],relief);
     const alpha=clamp(z*.7+.23,0,1);
     g.globalAlpha=alpha;
     const gx=58*a-7*dir,gy=-b*46-14;
     const spark=stops(g.createRadialGradient(gx,gy,0,gx,gy,21),[night?'#d4eeff84':'#fff6dccb','#fff0bb28','#ffbe6e00']);
     disc(g,gx,gy,21,spark);
     g.beginPath();g.arc(0,0,R-2,pi*(1.19+.27*a),pi*(1.46+.27*a));g.strokeStyle='#fffae56e';g.lineWidth=2.1;g.stroke();
     g.restore()
   }
   for(const sign of [-1,1])for(let i=0;i<3;i++){
     const active=i===0?p.boosting:i===1?p.braking:p.hp<p.maxHp*.3;
     const X=sign*(300+i*25);
     const col=['#96ffda','#ffc368','#ff622b'][i];
     if(active){
       const amber=stops(g.createRadialGradient(X,-46,0,X,-46,23),[col+'ba',col+'25',col+'00']);
       disc(g,X,-46,23,amber)
     }
     box(g,X-7,-51,14,10,1,active?col:i===0?'#2e564b':'#141d1f');
     line(g,X-5,-50,X+5,-50,active?'#fffed9ad':'#768b8d33',1.2)
   }
   g.restore();
   // Grazing light slides across the canopy without tracking the camera.
   // The game handles direct glare separately, so keep this reflection soft.
   const visibility=clamp((z-.28)*1.7,0,1);
   if(visibility>0){
     const r=Math.min(h*.26,w*.27),f=cam?.f??w*.56;
     const gx=w*.5+a*f/z,gy=h*.455-b*f/z;
     if(gx> -r&&gx<w+r&&gy> -r&&gy<h+r){
       g.save();g.globalAlpha=visibility*(night?.105:.255);
       const sheen=stops(g.createRadialGradient(gx,gy,0,gx,gy,r),[night?'#90cfff8d':'#ffe9b0cc','#e3f3ff32','#e6f5ff00']);
       g.fillStyle=sheen;g.fillRect(gx-r,gy-r,2*r,2*r);
       g.restore()
     }
   }
   flightGlass(g,o,p,cam)
 }
 function drawCockpit(g,w,h,p,time,night=0,cam){
   if(w<1||h<1)return;
   const d=Math.min(2,Math.sqrt(2670000/(w*h)),g.getTransform().a);
   const training=!!document.getElementById('arena')?.classList.contains('training');
   if(!plate||plate.w!==w||plate.h!==h||plate.d!==d||plate.night!==night||plate.training!==training)plate=layout(w,h,d,night,training);
   const {sheet,s,x,bottom}=plate;
   const tilt=cam?.cabinRoll||0;
   g.save();
   g.translate(w*.5,h*.455);g.rotate(tilt);g.translate(-w*.5,-h*.455);
   g.drawImage(sheet,-plate.px,-plate.py,plate.sw,plate.sh);
   g.save();g.translate(x,bottom);g.scale(s,s);
   const speed=p.speed*3.6;
   dial(g,-170,'KM/H',speed,speed/800,s);
   dial(g,170,'M',p.y,p.y/600,s);
   globe(g,p);
   compass(g,p,s);
   g.restore();
   light(g,plate,p,tilt?{...cam,roll:cam.roll+tilt}:cam);
   g.restore()
 }
 drawCockpit.bank=bank;
 return drawCockpit;
})();
// A scan from chalk to metal in the same top view, then the plane banks away.
function chalkLift(g,board,bp,x,y,span,t){
 const dim=Math.max(8,bp.x1-bp.x0,bp.y1-bp.y0)*2,k=span/dim;
 const slice=(.5-t)*span;
 g.save();g.translate(x,y);
 g.beginPath();g.rect(-span*.58,-span*.6,span*1.16,Math.max(0,span*.6+slice));g.clip();
 g.globalAlpha=.96;g.drawImage(board,-(bp.x1+bp.x0)*k,-(bp.y1+bp.y0)*k,board.width*k,board.height*k);
 g.restore();
 g.save();g.translate(x,y);g.globalAlpha=Math.min(1,(1-t)*4);g.globalCompositeOperation='lighter';
 for(let j=0;j<93;j++){
  const f=(j*.83456+4*t)%1;
  const cx=(j/93-.5)*span+f*Math.cos(j)*9;
  const cy=slice+f*f*55+Math.sin(j)*5;
  g.fillStyle=j%5?'#bcffea7e':'#ffdfb688';g.fillRect(cx,cy,1+f*1.6,1+f*1.6)
 }
 g.restore()
}

