// Local visual history only. All poses are functions of match time, so both
// cameras see the same wreck and a replay cannot advance or duplicate it.
globalThis.Aftermath=(()=>{
 'use strict';
 const {sin,cos,min,max,hypot,abs,exp}=Math,tau=2*Math.PI;
 const clamp=(a,b=0,c=1)=>min(c,max(b,a));
 const scenes=[];
 let map=0;
 function reset(id){map=id;scenes.length=0}
 function terrain(x,z){
   if(map===3)return Kanata.elevation(x,z);
   if(map===2)return 0;
   return drawCoast.groundAt(x,z)
 }
 function material(x,z,cause){
   if(cause==='Water')return 'water';
   if(cause==='Ship'||cause==='Bridge')return 'steel';
   if(cause==='Building')return 'glass';
   if(map===2)return 'concrete';
   if(map===1)return 'snow';
   if(map===3)return 'soil';
   const c=drawCoast.chart(),k=Math.round(x/c.unit+c.size/2)+Math.round(z/c.unit+c.size/2)*c.size;
   if(c.verge[k])return 'concrete';
   if(terrain(x,z)<3.5)return 'sand';
   return hypot(terrain(x+2,z)-terrain(x-2,z),terrain(x,z+2)-terrain(x,z-2))>2?'rock':'soil'
 }
 const dust={soil:'123,91,59',sand:'235,200,137',rock:'134,129,119',snow:'221,237,246',concrete:'167,162,151',glass:'174,194,201',steel:'95,103,106'};
 const rubble={soil:'#654730',sand:'#bc9059',rock:'#898079',snow:'#c4d9e2',concrete:'#98948c',glass:'#a9e7ef',steel:'#b7c5cc'};
 function surface(x,z){
   if(map===2)return abs(x)<210?'Water':'Ground';
   if(map===3)return Kanata.impact(x,terrain(x,z),z);
   return drawCoast.seabed(x,z)<=0?'Water':'Ground'
 }
 function height(site,x,z){
   if(site.deck)return site.deck;
   if(site.bridge)return map===2?18:drawCoast.roadAt(x);
   return terrain(x,z)
 }
 function add(a,p,world,fall=false,minor=false){
   const yaw=p.yaw||0,dx=sin(yaw),dz=cos(yaw);
   let {x,y,z,cause}=a;
   let delay=0;
   if(minor){
     const gap=y-terrain(x,z);
     if(gap>9||gap< -2||surface(x,z)==='Water')return;
     cause='Ground'
   }
   if(fall){
     // Detached fragments lose horizontal momentum before they settle.
     delay=clamp(Math.sqrt(max(0,y-terrain(x,z))/12),.25,7);
     for(let k=0;k<3;k++){
       const run=32*(1-exp(-delay));
       x=a.x+dx*run;z=a.z+dz*run;
       delay=clamp(Math.sqrt(max(0,y-terrain(x,z))/12),.25,7)
     }
     cause=surface(x,z)
   }
   const type=material(x,z,cause),site={x,z,type,dx,dz,delay,minor,born:world.time,source:a,energy:a.energy||1};
   if(cause==='Bridge'){
     site.bridge=true;
     if(map<2){site.z=clamp(z,-124,-116);site.x=clamp(x,-128,167)}
     else site.z=[-1020,-30,990].reduce((u,v)=>abs(z-u)<abs(z-v)?u:v)
   }
   if(cause==='Ship'){
     let closest=Infinity;
     for(const s of world.fleet?.ships||[]){
       const o=NavalFleet.pos(s,world.time),spec=NavalFleet.types[s.type],u=x-o.x,v=z-o.z;
       const across=u*cos(s.yaw)-v*sin(s.yaw),along=u*sin(s.yaw)+v*cos(s.yaw);
       if(s.hp<=0||abs(across)>spec.width*.5+6||abs(along)>spec.length*.5+6||hypot(u,v)>=closest)continue;
       closest=hypot(u,v);
       Object.assign(site,{ship:s,across:clamp(across,-spec.width*.27,spec.width*.27),along:clamp(along,-spec.length*.35,spec.length*.35),heading:yaw-s.yaw,deck:spec.deck+(s.type===0?.4:.08)})
     }
     if(!site.ship)return
   }
   if(cause==='Building'){
     // A facade strike drops fragments to the street. A roof strike stays on top.
     const hit=map===3?Kanata.impact:Harbour.impact;
     if(hit(x,y-1,z,0)==='Building'){
       let lo=y-1,hi=y+320;
       for(let i=0;i<12;i++){const m=(lo+hi)/2;if(hit(x,m,z,0)==='Building')lo=m;else hi=m}
       site.deck=hi
     }else site.delay=Math.sqrt(max(0,y-terrain(x,z))/14)
   }
   if(!fall&&!minor){
     a.material=type;
     if(cause==='Ground')a.y=terrain(x,z)+.12
   }
   let seed=(Math.imul(Math.round(x*100),73939)^Math.imul(Math.round(z*100),23761)^p.id)>>>0;
   const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const spread=(site.bridge||site.deck) ? .37 : 1;
   site.parts=Array.from({length:24},(_,i)=>{
     const theta=random()*tau,length=i<4?[0,5.4,6.1,4.4][i]:3+random()*12;
     return {u:(i<4?[0,-5.4,5.3,1.6][i]:cos(theta)*length)*spread,
       v:(i<4?[0,1,-1,-5][i]:sin(theta)*length+3)*spread,
       size:(i<4?1:.17+random()*.64)*Math.sqrt(spread),turn:i===0?.16:random()*tau,
       wait:random()*.38,shape:i%3}
   });
   site.edge=Array.from({length:32},()=>.78+random()*.33);
   if(site.minor&&scenes.some(s=>s.minor&&hypot(x-s.x,z-s.z)<6))return;
   scenes.push(site);
   if(scenes.length>24){
     const expired=scenes.findIndex(s=>s.type==='water'&&world.time-s.born>s.delay+10);
     scenes.splice(max(0,expired),1)
   }
 }
 function render(g,cam,project,w,h,time,calm){
   for(const site of scenes){
     const age=time-site.born;if(age<0)continue;
     const t=age-site.delay,wet=site.type==='water';
     if(wet&&t>10)continue;
     let {x,z,dx,dz}=site;
     if(site.ship){
       if(site.ship.hp<=0)continue;
       const o=NavalFleet.pos(site.ship,time),a=site.ship.yaw;
       x=o.x+site.across*cos(a)+site.along*sin(a);z=o.z-site.across*sin(a)+site.along*cos(a);
       dx=sin(a+site.heading);dz=cos(a+site.heading)
     }
     const y=height(site,x,z)+.14;
     if(t<0){
       const f=age/site.delay,from=site.source,along=(1-exp(-age))/(1-exp(-site.delay));
       const X=from.x+(x-from.x)*along,Z=from.z+(z-from.z)*along,Y=from.y+(y-from.y)*f*f;
       const q=project(X,Y,Z);if(q.d<5||q.d>850)continue;
       g.save();g.translate(q.x,q.y);g.rotate(calm?0:age*4);g.scale(cam.f/q.d,cam.f/q.d);
       g.fillStyle='#302c29';g.fillRect(-2,-.55,4,1.1);g.fillStyle='#ff9734';g.fillRect(-2,-.6,1,.7);g.restore();continue
     }
     const q=project(x,y,z);
     if(q.d<3||q.d>670||q.x< -320||q.x>w+320||q.y< -320||q.y>h+320)continue;
     let hidden=false;
     const steps=min(60,Math.ceil(q.d/5));
     for(let j=1;j<steps;j++){
       const f=j/steps,X=x+(cam.x-x)*f,Z=z+(cam.z-z)*f,Y=y+(cam.y-y)*f+1.4;
       if(map<2?terrain(X,Z)>Y:(map===2?Harbour:Kanata).impact(X,Y,Z,0)){hidden=true;break}
     }
     if(hidden)continue;
     const scale=(site.minor?.46:clamp(site.energy,.72,1.32))*((site.bridge||site.deck) ? .63 : 1);
     const at=(u,v,b=0)=>{
       const X=x+(u*dz+v*dx)*scale,Z=z+(v*dz-u*dx)*scale;
       return project(X,height(site,X,Z)+.14+b*scale,Z)
     };
     const fade=clamp((670-q.d)/180)*(wet?clamp((10-t)/4):1);
     g.save();
     function face(points,c,alpha=1,stroke=false){
       if(points.some(p=>p.d<1.2))return;
       g.globalAlpha=fade*alpha;g.beginPath();
       points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();
       if(stroke){g.strokeStyle=c;g.lineWidth=clamp(cam.f/q.d*.095,.7,3);g.stroke()}
       else{g.fillStyle=c;g.fill()}
     }
     if(!wet){
       const skid=site.minor?0:(1-(site.source.plunge||.65))*(site.deck||site.bridge?4:18);
       for(const u of [-1.1,1.1])for(let j=0;j<6;j++){
         const a=-j*skid/6,b=a-skid/6;
         face([at(u-.39,a),at(u+.39,a),at(u+.29,b),at(u-.29,b)],'#2d2019',.58-j*.08)
       }
       for(const [size,color,alpha] of [[8,'#594534',.34],[6.5,'#2a211c',.58],[4.7,'#1b1919',.91],[2.6,'#101215',.96]]){
         face(site.edge.map((r,i)=>at(cos(i*tau/32)*size*r,sin(i*tau/32)*size*r*1.17)),color,alpha)
       }
     }else for(let j=0;j<3;j++){
       const r=3+((t+j*1.3)%4)*3;
       face(site.edge.map((e,i)=>at(cos(i*tau/32)*(r+e),sin(i*tau/32)*(r+e))), '#e0ffff',.5*(1-r/16),true)
     }
     const pieces=[];
     // Charred chunks mixed into the burn edge, fixed across camera changes.
     if(!wet&&q.d<200)site.edge.forEach((r,i)=>{
       const u=cos(i*1.72)*r*5,v=sin(i*1.72)*r*6;
       face([at(u-.52,v),at(u+.64,v-.41),at(u+r,v+.64),at(u-.15,v+.58)],i%3?'#201f1b':'#756350',.55)
     });
     for(const [i,p] of site.parts.entries()){
       if(site.minor&&(i<4||i>14))continue;
       if(t<p.wait||q.d>330&&i>4||wet&&t>7.5+p.size)continue;
       const flight=clamp((t-p.wait)/(.7+p.size*.58)),run=1-(1-flight)**2;
       const u=p.u*run+(wet?t*.32:0),v=p.v*run;
       const a=p.turn+(calm?0:(1-flight)*5),s=p.size;
       const up=4*flight*(1-flight)*(1.4+s*2)+(wet?.24*sin(t*2+i)-max(0,t-7)*.33:0);
       const P=(l,m,n)=>at(u+s*(l*cos(a)+m*sin(a)),v+s*(m*cos(a)-l*sin(a)),up+s*n);
       const poly=(pts,color)=>pieces.push({pts:pts.map(pt=>P(...pt)),color});
       if(i===0){
         // Torn fuselage with a hollow cross section and a broken vertical fin.
         const ring=(j,end)=>[cos(j*tau/8)*(end?.74:1.18),end?3.4:-3.1+.39*sin(j*3),1.04+sin(j*tau/8)*(end?.72:1.13)];
         for(let j=0;j<8;j++)poly([ring(j,0),ring(j+1,0),ring(j+1,1),ring(j,1)],['#58534d','#8c8881','#626669','#373b3e','#18191b','#20232a','#352f2c','#484744'][j]);
         poly(Array.from({length:8},(_,j)=>ring(j,0)),'#161414');
         // Exposed frame hoops and blackened metal bands.
         for(const z0 of [-2.4,-.7,1.7]){
           const edge=(j,v)=>[cos(j*tau/8)*(1.24-(v+3)*.07),v,1.055+sin(j*tau/8)*(1.19-(v+3)*.064)];
           for(let j=0;j<4;j++)poly([edge(j,z0),edge(j+1,z0),edge(j+1,z0+.15),edge(j,z0+.15)],j%2?'#393431':'#242325')
         }
         poly([[-.1,-2.9,2],[.1,-3.8,4.45],[.09,-2.3,4.1],[0,.65,1.9]],'#4e575e');
         poly([[0,-3.64,4.1],[.1,-3.8,4.45],[.09,-2.3,4.1],[.08,-2.05,3.77]],'#ba5727')
       }else if(i<3){
         poly([[-3,-1,.18],[2.9,.4,.43],[2.4,1.2,.52],[-2.4,1.7,.24]],i===1?'#777b7a':'#545a5b');
         poly([[-2.95,-.92,.21],[2.7,.42,.46],[2.5,.52,.49],[-2.75,-.66,.22]],'#322e2b');
         poly([[-2.36,1.55,.26],[2.36,1.10,.54],[2.44,1.20,.55],[-2.40,1.72,.27]],'#171c21');
         poly([[-3,-1,.18],[2.9,.4,.43],[2.9,.4,.08],[-3,-1,0]],'#232126');
         poly([[1.7,.14,.42],[2.6,.35,.49],[2.2,1.22,.54],[1.45,1.3,.49]],'#bb6b32')
       }else{
         poly([[-1,-.6,0],[1,-.2,.1],[.42,.8,.21],[-.38,.24,.94]],i%2?rubble[site.type]||'#737676':'#424344');
         poly([[-1,-.6,0],[.42,.8,.21],[-.4,.28,.95]],'#272321')
       }
     }
     pieces.forEach(p=>p.depth=p.pts.reduce((n,v)=>n+v.d,0)/p.pts.length);
     pieces.sort((a,b)=>b.depth-a.depth);
     for(const part of pieces)face(part.pts,part.color,wet?.78:1);
     if(!wet&&t<32&&!site.minor){
       for(let j=0;j<10;j++){
         const u=(t*.21+j*.1)%1;if(u>t*.21)continue;
         const b=at(u*u*9+sin(j*13+t*.6)*u,1.2*u,1+u*19);
         if(b.d<2)continue;
         const r=clamp(cam.f/b.d*(2.2+u*6.8),.5,135);
         const puff=g.createRadialGradient(b.x,b.y,0,b.x,b.y,r);
         puff.addColorStop(0,'#282525');puff.addColorStop(1,'#35343900');
         g.fillStyle=puff;g.globalAlpha=fade*.79*(1-u)*clamp((32-t)/17);g.fillRect(b.x-r,b.y-r,r*2,r*2)
       }
       if(t<16)for(let j=0;j<12;j++){
         const phase=calm?.35:(t*1.3+j*.387)%1;
         const b=at(sin(j*17)*1.46+phase*.64,cos(j*7)*2,.85+phase*2.22);
         if(b.d<2)continue;
         const r=clamp(cam.f/b.d*(.86+.21*cos(j*7))*(1-phase*.7),.5,75);
         g.save();g.translate(b.x,b.y);g.rotate(-cam.roll+.23*sin(j*36+phase));g.scale(1,1.65);
         const flame=g.createRadialGradient(0,r*.17,0,0,0,r);
         flame.addColorStop(0,'#fff1a2');flame.addColorStop(.35,'#ff8a18');flame.addColorStop(.73,'#c94409aa');flame.addColorStop(1,'#ed320000');
         g.fillStyle=flame;g.globalAlpha=fade*(1-phase*.67)*clamp((16-t)/9);
         g.beginPath();g.moveTo(0,-r*1.4);g.bezierCurveTo(r*.3,-r*.36,r*1.4,r*.6,0,r);
         g.bezierCurveTo(-r*1.5,r*.7,-r*.29,-r*.52,0,-r*1.4);g.fill();g.restore()
       }
     }
     g.restore()
   }
 }
 return {reset,add,render,dust,rubble}
})();
