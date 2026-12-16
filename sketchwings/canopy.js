// World-space rescue rig. Project the same seams, suspension points and
// articulated joints through both the chase camera and other pilots' cameras.
globalThis.drawRescueRig=function(g,p,project,cam,W,H,night,steady){
 const c=p.rescue,{sin,cos,PI,abs,min,max,hypot}=Math,t=c.t;
 const origin=project(c.x,c.y+5,c.z);
 if(origin.d<9||origin.d>1300)return;
 const unit=cam.f/max(8,project(c.x,c.y+1.5,c.z).d),near=unit>6,detail=unit>11;
 if(origin.x< -12*unit||origin.x>W+12*unit||origin.y< -12*unit||origin.y>H+12*unit)return;
 const open=min(1,max(0,(t-.12)/.33)),lift=1-(1-open)**3;
 const roll=c.land?0:(steady?.025:.075)*sin(t*3.6)+.23*c.kick;
 const yaw=p.yaw+.13*sin(t*1.7),a=cos(yaw),b=sin(yaw);
 function at(x,y,z){
   const u=x*cos(roll)+y*sin(roll),v=y*cos(roll)-x*sin(roll);
   return project(c.x+a*u+b*z,c.y+v,c.z-b*u+a*z)
 }
 function path(points){
   g.beginPath();g.moveTo(points[0].x,points[0].y);
   for(let j=1;j<points.length;j++)g.lineTo(points[j].x,points[j].y)
 }
 function line(v,w,color,width){
   path([v,w]);g.strokeStyle=color;g.lineWidth=max(.45,width*unit);g.stroke()
 }
 function fill(points,color,edge,width=.016){
   path(points);g.closePath();g.fillStyle=color;g.fill();
   if(edge){g.lineWidth=max(.38,width*unit);g.strokeStyle=edge;g.stroke()}
 }
 function oval(q,r,h,color,angle=0){
   g.beginPath();g.ellipse(q.x,q.y,r*unit,h*unit,angle,0,2*PI);g.fillStyle=color;g.fill()
 }
 function gradient(v,w,colors){
   const grad=g.createLinearGradient(v.x,v.y,w.x,w.y);
   colors.forEach((s,i)=>grad.addColorStop(i/(colors.length-1),s));return grad
 }
 const team=p.team;
 const ink='#111c29',web='#25333a',silver='#dce7e8',accent=team?'#ff6738':'#31c6ef';
 g.save();g.lineJoin=g.lineCap='round';
 // Avoid stitching, buckles and individual gores at subpixel sizes.
 if(unit<3.5){
   const harness=at(0,1.75,0);
   if(open>.01&&!c.land){
     const rim=Array.from({length:13},(_,j)=>{
       const theta=j*PI/12;
       const side=open*6.4*cos(theta);
       return at(side*cos(cam.yaw-yaw),2.45+lift*(5.25+5.6*sin(theta)),-side*sin(cam.yaw-yaw))
     });
     const u=at(0,2.45+lift*5.25,0),v=at(0,2.45+lift*10.85,0);
     fill(rim,gradient(u,v,p.team?['#892628','#ff9065']:['#10315e','#80daff']),'#102e5288');
     for(const j of [0,2,10,12])line(rim[j],harness,'#f0ecdab3',.035);
   }
   line(harness,at(0,.42,0),web,.65);oval(at(0,2.16,0),.32,.34,silver);
   if(c.land===2)oval(at(0,.15,0),2.3,.42,'#ed9316');
   g.restore();return
 }
 const total=near?24:12,step=2*PI/total;
 const radius=6.35*open*(1+.035*sin(9*t)*Math.exp(-t));
 function cloth(i,h){
   const theta=i*step,s=h*1.47+.1;
   const billow=sin(PI*(i-Math.floor(i))),wave=.06*sin(theta*3+t*4)+.045*sin(theta*7+t*3);
   const r=radius*sin(s)*(1+.029*billow+.012*sin(t*3+theta*3));
   return at(r*cos(theta),2.45+lift*(5.25+5.6*cos(s)+wave+.13*billow*h),r*sin(theta))
 }
 const riser=s=>at(.55*s,2.62+.065*s*sin(t*5),.13);
 const airborne=!c.land&&open>.01;
 if(airborne){
   const ribs=Array.from({length:total},(_,i)=>({i,v:cloth(i,1),mid:cloth(i+.5,.7)}));
   const skirt=ribs.map(r=>r.v);
   // The shaded interior is visible to observers passing below the skirt.
   fill(skirt,team?'#622a29':'#102e52');
   for(const {i,v} of ribs){
     const s=cos(i*step)>=0?1:-1;
     const root=riser(s),join=at(s*(1.05+.22*abs(cos(i*step))),3.55,.45*sin(i*step));
     const back=v.d>origin.d;
     if(detail)line(join,v,'#0b1c3466',.046);
     line(join,v,back?'#bdcdd58a':'#fbf3dbe0',.023);
     line(root,join,back?'#a6b0b998':'#ddd9c8',.028)
   }
   const layers=near?12:4;
   const arc=(i,lo=0,hi=1)=>Array.from({length:layers+1},(_,j)=>cloth(i,lo+(hi-lo)*j/layers));
   for(const {i,v,mid} of ribs.sort((l,r)=>r.mid.d-l.mid.d)){
     const u=cloth(i,.8),w=cloth(i+1,.8);
     const front=mid.d<cloth(i+.5+total/2,.7).d;
     if(!front&&cam.y<c.y+8&&open>.9)continue;
     const light=.5+.5*cos((i+.5)*step+yaw+2.45);
     const white=(i%12===3||i%12===4||i%12===9||i%12===10);
     const trim=i%6===2;
     const colors=white?['#8094a8','#e7e8df','#fff9e6','#d2d5d4','#889aa9']:
       team?(trim?['#872819','#e76d23','#ffa646','#ca4e20','#7e2115']:['#6f2023','#d53f25','#ff6540','#db3e2b','#821e25']):
       trim?['#105578','#179bc6','#56def3','#21accb','#135173']:['#09284c','#105794','#237fc4','#145d9c','#092f5f'];
     const outline=[...arc(i),cloth(i+.5,1),...arc(i+1).reverse(),cloth(i+.5,0)];
     fill(outline,gradient(u,w,colors),'#12263f9c');
     fill(outline,gradient(cloth(i,0),v,['#fff2cd4a','#ffffff00','#071b385e']));
     g.save();g.globalAlpha=(1-light)*.32+(night?.095:0);fill(outline,'#021530');g.restore();
     fill([...arc(i,.91,1),cloth(i+.5,1),...arc(i+1,.91,1).reverse()],'#0a213975');
     if(detail){
       for(const f of [.24,.61,.83]){path(arc(i+f,.24,.96));g.lineWidth=.52;g.strokeStyle='#ffffff21';g.stroke()}
       for(const h of [.54,.91,.965]){
         path([cloth(i,h),cloth(i+.5,h),cloth(i+1,h)]);g.strokeStyle='#08203c4f';g.lineWidth=.67;g.stroke()
       }
     }
     line(v,cloth(i+.5,1),'#d5e6e2aa',.024);
     line(cloth(i+.5,1),cloth(i+1,1),'#d5e6e2aa',.024)
   }
   const vent=Array.from({length:total},(_,i)=>cloth(i,0));
   if(vent[0].y<origin.y&&cam.y>c.y+13)fill(vent,'#11223c','#b4c2cb',.034);
   if(cam.y<c.y+7.7&&open>.9){
     const center=at(0,7.72,0);
     for(let i=0;i<total;i++){
       fill([center,skirt[i],cloth(i+.5,1),skirt[(i+1)%total]],
         gradient(center,skirt[i],['#101a28',i%3===0?'#657383':team?'#823028':'#21456a']),'#142031');
     }
     for(const {i,v} of ribs){
       const s=cos(i*step)>=0?1:-1;
       line(riser(s),v,'#e9efede0',.025)
     }
   }
   for(let j=0;j<c.holes;j++){
     const i=[15.6,20.8,18.2][j]*total/24,h=[.73,.77,.58][j],q=cloth(i,h);
     if(q.d>cloth(i+total/2,h).d)continue;
     const tear=Array.from({length:15},(_,l)=>{
       const r=l%2?.53:1,th=l*2*PI/15;
       return cloth(i+.28*r*cos(th),h+.066*r*sin(th))
     });
     fill(tear,'#0c1726','#d6b790',.032);
     line(q,cloth(i+.18,h+.093),'#1b2530',.05)
   }
 }
 const raft=c.land===2;
 const seated=raft||(!c.land&&t<.3);
 if(raft){
   oval(at(0,.04,0),2.7,.78,'#b8ebff66');
   oval(at(0,.17,0),2.25,.71,'#a84f0e');
   oval(at(0,.33,0),2.23,.64,'#ffb935');
   oval(at(0,.36,0),1.75,.44,'#4d3925')
 }
 // Joint positions use a seated harness pose, with independent knee motion.
 const hip=raft?.67:c.land?1.13:1.27,lean=c.land?0:-.24;
 const back=cam.z*cos(yaw)+cam.x*sin(yaw)<c.z*cos(yaw)+c.x*sin(yaw);
 const suit=['#203024','#4e6041','#85936a','#526544','#222b21'];
 const rubber=['#07151e','#28333b','#101a22'];
 function segment(v,w,r,colors=suit){
   const d=hypot(w.x-v.x,w.y-v.y)||1,dx=(w.y-v.y)*unit*r/d,dy=(v.x-w.x)*unit*r/d;
   const fade=gradient({x:v.x-dx,y:v.y-dy},{x:v.x+dx,y:v.y+dy},colors);
   line(v,w,'#111a26',r*2+.042);line(v,w,fade,2*r)
 }
 // Folded nylon narrows at the cuffs and gathers around each joint.
 function sleeve(v,w,r,ankle=false){
   const len=hypot(w.x-v.x,w.y-v.y);
   if(len<unit*.09){segment(v,w,r);return}
   g.save();g.translate(v.x,v.y);g.rotate(Math.atan2(v.x-w.x,w.y-v.y));
   g.scale(unit,unit);
   const L=len/unit;
   const grad=g.createLinearGradient(-r,0,r,0);
   suit.forEach((color,i)=>grad.addColorStop(i/4,color));
   const edge=[[0,.83],[.1,1],[.24,1.12],[.32,.91],[.42,1.07],[.57,1],[.69,.85],[.74,.98],[.8,.82],[.87,.91],[1,.7]];
   g.beginPath();
   for(const [y,x] of edge)g.lineTo(-x*r,L*y);
   for(const [y,x] of edge.reverse())g.lineTo(x*r,L*y);
   g.closePath();g.fillStyle=grad;g.fill();g.strokeStyle='#15251e';g.lineWidth=.015;g.stroke();
   for(const [y,s] of [[.28,1],[.44,-1],[.69,1],[.82,-1]]){
     g.beginPath();g.moveTo(-r*.85*s,L*y);g.quadraticCurveTo(0,L*(y-.05),r*.64*s,L*(y+.07));
     g.lineWidth=.014;g.strokeStyle='#1b221a99';g.stroke();
     g.strokeStyle='#c4bd854d';g.translate(0,-.016);g.stroke();g.translate(0,.016)
   }
   g.fillStyle=ankle?'#1e2522':'#2a3226';g.fillRect(-r*.8,L*.86,r*1.6,L*.17);
   g.restore()
 }
 const sides=[-1,1].sort((l,r)=>at(r,hip,0).d-at(l,hip,0).d);
 if(!c.land&&t<.42){
   const seat=at(0,hip-.15,-.56);
   segment(seat,at(0,hip+.83,-.62),.43,rubber);
   line(seat,at(0,hip-.77,-.84),'#ffce86',.16)
 }
 for(const s of sides){
   const swing=c.land?0:.13*sin(4*t+s*1.9);
   const knee=at(.31*s,hip-(seated?.14:c.land?.48:.32)+swing,c.land&&!raft?.09:.56);
   const foot=at((.34+swing)*s,hip-(seated?.46:c.land?.99:.94)+swing,raft?.85:c.land?0:.25+swing);
   segment(at(.17*s,hip,0),knee,.181);
   sleeve(knee,foot,.16,true);
   oval(knee,.15,.129,'#253028');
   oval(knee,.123,.106,'#3a4437');
   for(const m of [-1,0,1])line({x:knee.x-unit*.091,y:knee.y+m*.047*unit},{x:knee.x+unit*.091,y:knee.y+m*.047*unit},'#212b25',.019);
   g.save();g.translate(foot.x,foot.y);g.rotate(.15*s+roll);g.scale(unit*s,unit);
   const hide=g.createLinearGradient(-.13,0,.18,0);
   ['#151917','#473729','#302b25','#101414'].forEach((color,i)=>hide.addColorStop(i/3,color));
   g.fillStyle=hide;g.beginPath();g.moveTo(-.128,-.18);g.lineTo(.124,-.18);
   g.lineTo(.135,-.017);g.quadraticCurveTo(.27,.01,.26,.129);
   g.lineTo(-.144,.129);g.closePath();g.fill();g.lineWidth=.018;g.strokeStyle='#101414';g.stroke();
   g.fillStyle='#151919';g.fillRect(-.15,.094,.42,.067);
   for(let j=0;j<4;j++){
     g.strokeStyle='#9e8561';g.lineWidth=.012;g.beginPath();g.moveTo(-.068,-.148+j*.048);g.lineTo(.082,-.132+j*.048);g.stroke();
     g.fillStyle='#373831';g.fillRect(-.13+j*.1,.136,.055,.03)
   }
   g.restore();
   line(at(.2*s,hip-.08,.08),at(.32*s,hip-.18,.29),ink,.083)
 }
 const neck=hip+.93;
 
 for(const s of sides){
   const shoulder=at(s*.34,neck-.17,lean),elbow=at(s*.71,neck-(c.land?.55:.075),.04);
   const hand=c.land?at(s*.48,hip+.1,.33):riser(s);
   if(airborne)line(shoulder,at(s*.53,2.74,.07),web,.067);
   segment(shoulder,elbow,.13);sleeve(elbow,hand,.125);
   oval(hand,.096,.116,ink);oval(hand,.076,.099,'#33392e');
   for(let i=-1;i<=1;i++)line({x:hand.x-unit*.06,y:hand.y+unit*i*.035},{x:hand.x+unit*.06,y:hand.y+unit*i*.035},'#141b1b',.011);
   if(airborne)line(hand,at(.54*s,2.73,.13),'#ffc55c',.056);
   if(detail){
     const patch=at(.52*s,neck-(c.land?.34:.125),lean*.5);
     oval(patch,.098,.111,ink);oval(patch,.082,.092,team?'#9e3e2a':'#224877');
     oval(patch,.045,.045,'#edbc55');line({x:patch.x-unit*.069,y:patch.y},{x:patch.x+unit*.069,y:patch.y},'#f7e8bb',.021);
     for(const f of [.17,.25,.74,.79]){
       const v={x:elbow.x+(hand.x-elbow.x)*f,y:elbow.y+(hand.y-elbow.y)*f};
       line({x:v.x-unit*.08,y:v.y-unit*.019},{x:v.x+unit*.082,y:v.y+unit*.019},'#242c218c',.021)
     }
   }
 }
 // The jacket follows the chest, independently of the leg and arm joints.
 const waist=at(0,hip,0),top=at(0,neck,lean);
 const metal=['#596065','#dbd6bb','#ffffea','#828984'];
 function uniform(){
   g.save();g.translate(waist.x,waist.y);
   g.rotate(Math.atan2(top.x-waist.x,waist.y-top.y));
   const height=hypot(top.x-waist.x,top.y-waist.y);
   const turn=sin(cam.yaw-yaw),sign=back?-1:1;
   g.scale(unit*(1-.21*abs(turn)),height/.93);
   const cloth=g.createLinearGradient(-.46,0,.46,0);
   ['#223229','#526041','#849069','#626e4d','#35432f','#232f23'].forEach((v,i)=>cloth.addColorStop(i/5,v));
   const rect=(x,y,w,h,r,color,edge)=>{
     g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill();
     if(edge){g.lineWidth=.009;g.strokeStyle=edge;g.stroke()}
   };
   const seam=(x,y,X,Y,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()};
   const poly=(color,...pts)=>{g.fillStyle=color;g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fill()};
   const shift=turn*sign*.12;
   g.beginPath();g.moveTo(-.28,.04);g.quadraticCurveTo(-.47,-.07,-.39,-.24);
   g.bezierCurveTo(-.34,-.4,-.47,-.74,-.4,-.81);
   g.quadraticCurveTo(0,-1.04,.4,-.81);
   g.bezierCurveTo(.47,-.74,.34,-.4,.39,-.24);
   g.quadraticCurveTo(.47,-.07,.28,.04);g.closePath();
   g.fillStyle=cloth;g.fill();g.strokeStyle='#19241d';g.lineWidth=.018;g.stroke();
   rect(-.345,-.092,.69,.154,.045,'#273222');
   if(!back){
     seam(shift,-.83,shift,-.08,'#2f3a24',.061);
     seam(shift,-.83,shift,-.08,'#b0ac83',.015);
     rect(shift-.02,-.735,.04,.093,.009,'#dfd2ad','#343627');
   }
   for(const s of [-1,1]){
     g.save();g.scale(s,1);
     for(let i=0;i<4;i++){
       seam(.38,-.18-i*.06,.16+i*.04,-.13-i*.065,'#26331f80',.018);
       seam(.37,-.19-i*.06,.16+i*.04,-.145-i*.065,'#b2b18469',.009)
     }
     rect(.072,-.59,.208,.219,.02,'#475639','#273420');
     rect(.071,-.592,.21,.067,.01,'#68734e','#36412e');
     rect(.154,-.556,.031,.025,.012,'#ccc3a1');
     rect(.076,-.7,.192,.07,.009,s===1?'#2b3832':'#653524');
     seam(.102,-.665,.24,-.665,s===1?'#d7c6a0':'#fbb980',.014);
     poly('#232817',[.019,-.77],[.14,-.976],[.318,-.869],[.19,-.683]);
     poly('#b7a680',[.019,-.80],[.13,-.985],[.29,-.88],[.18,-.742]);
     poly('#e1cd9e',[.019,-.80],[.13,-.985],[.16,-.96],[.054,-.8]);
     // Woven shoulder straps, stitching and rectangular adjusters.
     seam(.335,-.81,.218,-.06,'#17221d',.098);
     seam(.335,-.81,.218,-.06,'#655f43',.071);
     seam(.352,-.81,.235,-.06,'#ada177',.008);
     rect(.208,-.381,.119,.102,.019,'#a7a792','#222722');
     rect(.229,-.361,.08,.057,.005,'#3e402e');
     seam(.224,-.333,.312,-.333,'#d5ccad',.012);
     g.restore()
   }
   const belt=g.createLinearGradient(0,-.105,0,.074);
   ['#2b170f','#93582d','#55311e','#321c12'].forEach((v,i)=>belt.addColorStop(i/3,v));
   rect(-.376,-.11,.752,.158,.037,belt,'#171b15');
   for(let i=-8;i<9;i++)seam(i*.04,-.089,i*.04+.018,-.089,'#d19d62',.007);
   for(const s of [-1,1]){
     rect(s*.226-.033,-.127,.066,.194,.012,'#49321e','#211c13');
     rect(s*.226-.016,-.107,.032,.018,.009,'#bea679')
   }
   const buckle=g.createLinearGradient(0,-.12,.05,.08);
   metal.forEach((v,i)=>buckle.addColorStop(i/3,v));
   rect(shift-.11,-.12,.22,.18,.028,buckle,'#222524');
   rect(shift-.075,-.086,.15,.11,.014,'#46311f');
   seam(shift-.077,-.032,shift+.046,-.032,'#dfd3ae',.021);
   rect(.286,-.09,.125,.197,.021,'#453321','#282016');
   rect(.29,-.088,.119,.068,.01,'#755436');
   g.restore()
 }
 uniform();
 if(back){
   segment(at(0,hip+.4,-.39),at(0,neck-.26,lean-.34),.298,['#172535','#48545e','#5e6c74','#202a34']);
   for(const s of sides){
     line(at(.21*s,hip+.25,-.59),at(.21*s,neck-.14,lean-.55),web,.074);
     oval(at(.21*s,hip+.26,-.67),.05,.043,silver)
   }
   line(at(-.13,neck-.27,lean-.64),at(.13,neck-.27,lean-.64),accent,.055)
 }
 if(!raft){
   for(const s of sides){
     line(at(s*.23,hip+.11,-.26),at(s*.31,hip-.075,.02),'#ab996e',.047);
     if(airborne)line(at(s*.25,neck-.12,lean-.1),riser(s),'#948776',.032)
   }
 }
 const head=at(0,neck+.172,lean+.025);
 const shell=g.createRadialGradient(head.x-unit*.109,head.y-unit*.155,.01,head.x,head.y,unit*.282);
 shell.addColorStop(0,'#ffffef');shell.addColorStop(.58,'#b1c2ca');shell.addColorStop(1,'#324051');
 oval(head,.258,.277,ink);oval(head,.243,.261,shell);
 if(!back){
   const visor=g.createLinearGradient(head.x,head.y-unit*.107,head.x,head.y+unit*.108);
   ['#090e15','#455969','#b67536','#251e1d','#0b1920'].forEach((x,i)=>visor.addColorStop(i/4,x));
   oval(head,.255,.132,ink);oval(head,.238,.115,visor);
   line({x:head.x-.16*unit,y:head.y-.046*unit},{x:head.x-.045*unit,y:head.y-.067*unit},'#edead6',.015);
   const mask={x:head.x,y:head.y+.138*unit};
   oval(mask,.14,.128,'#1b282a');oval(mask,.117,.113,'#475550');oval(mask,.065,.065,'#212927');
   for(let i=0;i<10;i++)oval({x:mask.x+unit*.15*sin(i*.28),y:mask.y+unit*i*.039},.041,.034,i%2?'#243130':'#4c5753');
 }
 else line(at(-.105,neck+.2,lean-.2),at(.105,neck+.2,lean-.2),web,.056);
 for(const s of sides)oval(at(.222*s,neck+.1,lean),.057,.09,web);
 if(raft)oval(at(0,.23,-1.15),1.49,.142,'#f9a51c');
 g.restore()
};
