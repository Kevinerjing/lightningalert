// Shared simulation. Distances use the arena's world units. The aerodynamic
// coefficients are tuned for short rounds and normalized to each craft's cruise.
globalThis.Dynamics=(()=>{
 'use strict';
 const {sin,cos,abs,min,max,sqrt,hypot,round}=Math;
 const bound=(v,a=0,b=1)=>min(b,max(a,v)),smooth=v=>(v=bound(v),v*v*(3-2*v));
 const profiles=new WeakMap(),variants=new WeakMap();
 const standard={left:10,right:10,tail:10,area:1,aspect:1,bias:0,drag:1,root:3,wl:0,wr:0};
 // Integrate horizontal strips of the actual drawing instead of counting
 // vertices (the cockpit and bevels have a much denser tessellation).
 function profile(model){
   if(!model)return standard;
   if(profiles.has(model))return profiles.get(model);
   const mesh=model.full||model,v=mesh.v,scale=model.normalizer||1;
   if(!v?.length)return standard;
   const bins=Array.from({length:33},()=>[Infinity,-Infinity]);
   let left=0,right=0,tail=0,nose=0,wl=0,wr=0;
   for(let i=0;i<v.length;i+=mesh.tri?6:3){
     const x=v[i]*scale,z=v[i+2]*scale;
     if(!Number.isFinite(x+z)||abs(x)>16||abs(z)>16)continue;
     const row=bins[round(z)+16];row[0]=min(row[0],x);row[1]=max(row[1],x);
     if(-x>left){left=-x;wl=z}
     if(x>right){right=x;wr=z}
     tail=max(tail,-z);nose=max(nose,z)
   }
   const width=left+right,length=tail+nose;
   if(width<.2||length<.2)return standard;
   let area=0,moment=0,prev;
   bins.forEach(([l,r],i)=>{
     if(l>r)return;
     const w=r-l,m=w*(r+l)*.5;
     if(prev){
       const dz=i-prev.i;area+=.5*dz*(prev.w+w);moment+=.5*dz*(prev.m+m)
     }
     prev={i,w,m}
   });
   const size=bound(model.flightScale??1,.3,1.5);
   const result={left,right,tail,wl,wr,root:max(.68,width*.145),
     area:bound(area/189*size**.32,.44,1.78),
     aspect:bound(width*width/max(20,area)/2.6,.46,2.2),
     bias:bound(moment/max(1,area)/width*4,-.75,.75),
     drag:bound(width/max(1,length)*.46+area/380+.12,.58,1.85)};
   profiles.set(model,result);return result
 }
 function configure(w,mode,weather,seed){
   w.climate={mode:!!mode,weather,seed:seed>>>0}
 }
 // A traveling pressure front. Local gusts are sampled in world space so
 // adjacent pilots experience correlated turbulence even at different FPS.
 function weather(cfg,time,x=0,y=0,z=0){
   if(!cfg||!cfg.weather)return {wet:0,wx:0,wz:0,up:0,gust:0,phase:0,thunder:0};
   const phase=(cfg.seed%621)*.01,a=phase+.37*sin(time*.062);
   const cycle=time*.098+(x*cos(phase)+z*sin(phase))*.0012;
   const front=smooth((.5-.5*cos(cycle)-.13)/.69);
   const wet=cfg.weather===2?.76+.24*front:front;
   const gust=.57*sin(x*.014+time*2+phase)+.43*sin(z*.027-time*3.6+y*.014);
   const speed=(2+wet*12)*(1+.24*gust)*bound(.58+y*.002,.6,1.2);
   return {wet,wx:speed*cos(a),wz:speed*sin(a),up:wet*(4.6*gust+2.8*sin(.019*x+.008*z+time)),
     gust:gust*wet,phase:a,thunder:(time+phase)%12.8}
 }
 // Primary impact in aircraft coordinates. The same basis is used by the
 // swept collision test. Blast-only damage keeps its original health cost.
 function strike(w,p,b,t,dt,amount){
   const m=basis(p.yaw,p.pitch,p.roll),model=w.flightModel?.(p)??p.design;
   const size=model?.flightScale??1,shape=profile(model);
   const x=b.x+b.vx*t*dt-p.x,y=b.y+b.vy*t*dt-p.y,z=b.z+b.vz*t*dt-p.z;
   const u=(x*m[0]+y*m[1]+z*m[2])/size,v=(x*m[6]+y*m[7]+z*m[8])/size;
   const part=v<-.62*shape.tail&&abs(u)<shape.root*1.55?2:abs(u)>shape.root?(u<0?0:1):v<-.16*shape.tail?3:4;
   const d=p.parts;
   d[part]=min(100,d[part]+max(1,round(100*amount/(p.maxHp*(part<2?.29:part===4?.72:.38)))));
 }
 // Cache damaged copies. Never modify a saved design or rebuild the mesh
 // every frame. Physics and the two renderers share the same torn edge.
 function damaged(model,parts){
   if(!model||!parts)return model;
   const mask=(parts[0]>=100?1:0)|(parts[1]>=100?2:0)|(parts[2]>=100?4:0);
   if(!mask)return model;
   if(!variants.has(model))variants.set(model,[]);
   const cache=variants.get(model);
   if(cache[mask])return cache[mask];
   const shape=profile(model),n=model.normalizer||1;
   function cut(mesh){
     if(!mesh?.v)return mesh;
     const v=mesh.v.slice(),stride=mesh.tri?6:3;
     for(let i=0;i<v.length;i+=stride){
       const x=v[i]*n,z=v[i+2]*n,side=x<0?1:2;
       const edge=max(shape.root,(side===1?shape.left:shape.right)*.59+.24*sin(z*6)+.11*cos(13*z));
       if((mask&side)&&abs(x)>edge){
         v[i]=Math.sign(x)*edge/n;v[i+1]*=.24;
       }
       if(mask&4&&z<-.68*shape.tail&&v[i+1]*n>1)v[i+1]=(.83+.16*sin(x*8+z*2))/n;
     }
     return {...mesh,v,normal:null,...(mesh.xy?{xy:new Float32Array(v.length)}:{})}
   }
   let copy;
   if(model.full)copy={...model,full:cut(model.full),small:cut(model.small)};
   else{
     copy=cut(model);
     if(model.beacons)copy.beacons=model.beacons.filter(pt=>pt&&!(mask&(pt[0]<0?1:2)));
   }
   cache[mask]=copy;return copy
 }
 function loads(w,p,dt,turn,climb){
   const cfg=w.climate,wx=weather(cfg,w.time,p.x,p.y,p.z),d=p.parts;
   const l=d[0]*.01,r=d[1]*.01,tail=d[2]*.01,engine=d[3]*.01;
   const shape=cfg.mode?profile(w.flightModel?.(p)??p.design):standard;
   const area=shape.area*(1-.165*(l+r)-.087*((l===1)+(r===1)));
   const speed=p.speed/p.cruise,bank=max(.48,cos(p.roll));
   const loading=bound((p.maxHp/100)**.3,.8,1.22);
   const stallSpeed=.51*sqrt(loading/(area*bank))*(1+.12*max(0,climb));
   const margin=speed/stallSpeed;
   const target=cfg.mode?1-smooth((margin-.76)/.36):0;
   p.stall+=(target-p.stall)*(1-Math.exp(-dt*(target>p.stall?5:2.6)));
   const balance=(r-l)*.31-shape.bias*.38;
   const roll=(turn*(1-.19*(l+r)-.38*p.stall)+balance+wx.gust*.055+.09*p.stall*sin(w.time*16+p.id));
   const authority=(1-tail*.37)*(1-.62*p.stall);
   const induced=cfg.mode?.064*(1/bank**2-1)/shape.aspect+.05*max(0,1/area-1):0;
   return {wx,turn:bound(p.returning?turn:roll,-1,1),climb:bound(p.returning?climb:climb*authority-.58*p.stall-.035*tail+wx.gust*.029,-1,1),
     response:bound(1+.31*tail+.13*(l+r)+.21*(shape.aspect-1),.75,1.8),
     lift:bound(1+.22*(sqrt(area)-1)-.35*p.stall,.58,1.12),
     drag:bound(induced+.13*(shape.drag-1)*speed**2+.061*(l+r)+.035*d[4]/100,-.085,.32),
     thrust:1-.31*engine,glide:cfg.mode?bound(sqrt(area*shape.aspect),.65,1.56):1}
 }
 function pack(w){
   const {mode,weather,seed}=w.climate;
   return [Number(mode),weather,seed,w.planes.map(p=>[...p.parts,round(p.stall*100)])]
 }
 function valid(a){
   return Array.isArray(a)&&a.length===4&&[0,1].includes(a[0])&&[0,1,2].includes(a[1])&&Number.isInteger(a[2])&&a[2]>=0&&a[2]<=4294967295&&
     Array.isArray(a[3])&&a[3].length===10&&Array.from(a[3]).every(r=>Array.isArray(r)&&r.length===6&&Array.from(r).every(n=>Number.isInteger(n)&&n>=0&&n<=100))
 }
 return {profile,damaged,configure,weather,loads,strike,pack,valid}
})();
