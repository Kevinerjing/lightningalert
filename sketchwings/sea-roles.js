/* Original arcade sea roles. Host owns vessel motion, damage and torpedoes;
   no real-world navigation/weapon systems are modeled. */
globalThis.SeaRoles=(()=>{
 'use strict';
 const {sin,cos,atan2,hypot,PI}=Math,T=2*PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),angle=x=>atan2(sin(x),cos(x));
 const finite=Number.isFinite,validRole=r=>['pilot','ship','sub'].includes(r);
 const shipOrder=[1,2,3,0,4],mix=(a,b,t)=>a+(b-a)*t;
 const vessel=(w,id=0)=>w.fleet?.ships.find(s=>s.owner===id)||w.fleet?.subs?.find(s=>s.owner===id)||null;
 const role=(w,id=0)=>{const v=vessel(w,id);return v?v.sub?'sub':'ship':'pilot'};
 const maxHp=v=>v.sub?180:NavalFleet.types[v.type].hp;
 function configure(w,enabled){
   const f=w.fleet;if(!f)return;
   globalThis.Marine?.start();
   if(f.subs!==undefined)return;
   f.subs=[];f.torpedoes=[];f.splashes=[];
   if(!enabled)return;
   for(const team of [0,1]){
     const carrier=f.ships.find(s=>s.team===team&&s.type===0),a=NavalFleet.pos(carrier,w.time);
     for(let i=0;i<2;i++){
       const side=i?1:-1,dx=cos(carrier.yaw)*side*120,dz=-sin(carrier.yaw)*side*120;
       const x=a.x+dx+sin(carrier.yaw)*210,z=a.z+dz+cos(carrier.yaw)*210;
       f.subs.push({id:10+team*2+i,team,sub:true,x,z,y:-18-i*8,yaw:carrier.yaw,hp:180,speed:0,lastHit:-100,deadAt:-1,next:12+i*4,owner:-1,kills:0,deaths:0,home:[x,z,carrier.yaw]});
     }
   }
 }
 function available(w,id,r){
   if(r==='pilot')return true;
   if(!validRole(r)||!w.fleet||!w.planes[id]?.active)return false;
   const team=w.planes[id].team;
   return (r==='ship'?w.fleet.ships:w.fleet.subs||[]).some(v=>v.team===team&&v.hp>0&&(v.owner==null||v.owner<0||v.owner===id));
 }
 function assign(w,id,r){
   if(!validRole(r)||!available(w,id,r))return false;
   const old=vessel(w,id);if(old)old.owner=-1;
   if(r==='pilot')return true;
   const team=w.planes[id].team,list=r==='sub'?w.fleet.subs:shipOrder.map(type=>w.fleet.ships.find(s=>s.team===team&&s.type===type));
   const v=list.find(s=>s&&s.team===team&&s.hp>0&&(s.owner==null||s.owner<0));
   if(!v)return false;
   v.owner=id;v.kills=0;v.deaths=0;
   if(w.time<.1){v.next=w.fleet.readyAt||0;if(!v.sub)v.aa=v.next}
   if(!v.sub&&!v.mobile){const a=NavalFleet.pos(v,w.time);Object.assign(v,{x:a.x,z:a.z,mobile:true,speed:0,home:[a.x,a.z,v.yaw]})}
   return true
 }
 function release(w,id){const v=vessel(w,id);if(v)v.owner=-1}
 const ppos=(v,t)=>v.sub?{x:v.x,y:v.y,z:v.z,vx:sin(v.yaw)*v.speed,vz:cos(v.yaw)*v.speed}:NavalFleet.pos(v,t);
 function water(w,x,z){
   if(hypot(x,z)>1110)return false;
   // The coast chart's positive heights are land. Sample with a margin.
   const c=w.seaChart;if(!c)return true;
   if(c.bridge){
     const [[west,z0],[east]]=c.bridge;
     if(Math.abs(z-z0)<17&&[west+64,east-73].some(p=>Math.abs(p-x)<14))return false
   }
   for(const [dx,dz] of [[0,0],[13,0],[-13,0],[0,13],[0,-13]]){
     const i=Math.floor(c.size/2+(x+dx)/c.unit),j=Math.floor(c.size/2+(z+dz)/c.unit);
     if(i<0||j<0||i>=c.size||j>=c.size||c.height[j*c.size+i]>0)return false;
   }
   return true
 }
 // Shared arcade coastal navigation. Routes are cached locally; positions remain
 // authoritative and replicated, so migration simply rebuilds the route.
 function waterLine(w,x,z,a,b){
   const n=Math.max(1,Math.ceil(hypot(a-x,b-z)/26));
   for(let i=1;i<=n;i++)if(!water(w,mix(x,a,i/n),mix(z,b,i/n)))return false;
   return true
 }
 const grids=new WeakMap(),routes=new WeakMap(),gridSize=31,cell=72,offset=15;
 function navigationGrid(w){
   if(!w.seaChart)return null;
   let g=grids.get(w.seaChart);if(g)return g;
   g=[];for(let j=0;j<gridSize;j++)for(let i=0;i<gridSize;i++){
     const x=(i-offset)*cell,z=(j-offset)*cell;if(water(w,x,z))g[j*gridSize+i]={x,z,i,j}
   }
   grids.set(w.seaChart,g);return g
 }
 function heading(w,v,target){
   const a=ppos(v,w.time),b=target&&ppos(target,w.time);
   if(!b)return v.yaw;
   const direct=atan2(b.x-a.x,b.z-a.z);
   if(!w.seaChart||waterLine(w,a.x,a.z,b.x,b.z))return direct;
   const cache=routes.get(v);if(cache&&cache.until>w.time&&hypot(cache.x-a.x,cache.z-a.z)>30&&waterLine(w,a.x,a.z,cache.x,cache.z))return atan2(cache.x-a.x,cache.z-a.z);
   const g=navigationGrid(w),nearest=(x,z,from)=>{let best=Infinity,k=-1;for(let i=0;i<g.length;i++){const n=g[i];if(!n)continue;const d=hypot(n.x-x,n.z-z);if(d<best&&(!from||waterLine(w,x,z,n.x,n.z))){best=d;k=i}}return k};
   const start=nearest(a.x,a.z,true),end=nearest(b.x,b.z,false);
   if(start>=0&&end>=0){
     const prev=new Int32Array(gridSize*gridSize);prev.fill(-2);prev[start]=-1;const queue=[start];
     for(let k=0;k<queue.length&&prev[end]===-2;k++){
       const i=queue[k],n=g[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
         const x=n.i+dx,z=n.j+dz,j=z*gridSize+x,m=g[j];
         if(x<0||z<0||x>=gridSize||z>=gridSize||!m||prev[j]!==-2||!waterLine(w,n.x,n.z,m.x,m.z))continue;
         prev[j]=i;queue.push(j)
       }
     }
     if(prev[end]!==-2){
       const path=[];for(let i=end;i>=0;i=prev[i])path.push(i);
       let route=g[start];for(const i of path){const n=g[i];if(waterLine(w,a.x,a.z,n.x,n.z)){route=n;break}}
       routes.set(v,{x:route.x,z:route.z,until:w.time+3});
       if(hypot(route.x-a.x,route.z-a.z)>18)return atan2(route.x-a.x,route.z-a.z)
     }
   }
   for(const off of [0,PI/6,-PI/6,PI/3,-PI/3,PI/2,-PI/2,PI]){
     const h=angle(direct+off);if(waterLine(w,a.x,a.z,a.x+sin(h)*75,a.z+cos(h)*75))return h
   }
   return v.yaw
 }
 // The bridge's deck is above the sea, but the two supporting piers extend
 // through it. Test the submarine's entire length, not only its center.
 function bridgeState(w,v,x=v.x,z=v.z,yaw=v.yaw){
   if(!v.sub||!w.seaChart?.bridge)return {deck:false,pier:false};
   const [[west,z0],[east]]=w.seaChart.bridge,piers=[west+64,east-73];
   let deck=false,pier=false;
   for(let j=-31;j<=31;j+=6.2){
     const a=x+sin(yaw)*j,b=z+cos(yaw)*j;
     if(a>=west-7&&a<=east+7&&Math.abs(b-z0)<=15)deck=true;
     if(Math.abs(b-z0)<=14&&piers.some(p=>Math.abs(a-p)<=11))pier=true
   }
   return {deck,pier}
 }
 // Oriented hulls and their actual vertical extents. Boats may pass above
 // a safely submerged submarine, but bow/stern, side and surfacing contact
 // need a solid hull, not just a circle around each vessel's center.
 const dimensions=v=>v.sub?{l:34,b:6,below:7,above:12.3}:{l:NavalFleet.types[v.type].length/2,b:NavalFleet.types[v.type].width/2,below:NavalFleet.types[v.type].draft,above:NavalFleet.types[v.type].deck};
 const pose=(w,v)=>({...ppos(v,w.time),yaw:v.yaw});
 function overlap(a,va,b,vb){
   const A=dimensions(va),B=dimensions(vb),dx=b.x-a.x,dz=b.z-a.z;
   const vertical=Math.min(a.y+A.above,b.y+B.above)-Math.max(a.y-A.below,b.y-B.below);
   if(vertical<=0||hypot(dx,dz)>A.l+B.l+A.b+B.b)return 0;
   const ax=sin(a.yaw),az=cos(a.yaw),bx=sin(b.yaw),bz=cos(b.yaw);
   let depth=vertical;
   for(const [x,z] of [[ax,az],[az,-ax],[bx,bz],[bz,-bx]]){
     const ra=A.l*Math.abs(x*ax+z*az)+A.b*Math.abs(x*az-z*ax);
     const rb=B.l*Math.abs(x*bx+z*bz)+B.b*Math.abs(x*bz-z*bx);
     const d=ra+rb-Math.abs(dx*x+dz*z);
     if(d<=0)return 0;depth=Math.min(depth,d)
   }
   return depth
 }
 function hullCollision(w,v,before,after){
   for(const o of [...w.fleet.ships,...(w.fleet.subs||[])]){
     if(o===v||o.hp<=0)continue;
     // Cheap broad phase before crossing the JS/WASM boundary. Exact SAT
     // depth resolves grazing contact and permits separation after migration.
     if((o.sub||o.mobile)&&(Math.abs(o.x-after.x)>190||Math.abs(o.z-after.z)>190))continue;
     const q=pose(w,o),A=dimensions(v),B=dimensions(o);
     if((after.x-q.x)**2+(after.z-q.z)**2>(A.l+A.b+B.l+B.b)**2)continue;
     if(globalThis.Marine?.ready&&!Marine.intersects(after,A,q,B))continue;
     const d=overlap(after,v,q,o);
     if(d>1e-5&&d>=overlap(before,v,q,o)-1e-6)return true
   }
   return false
 }
 function bedAt(w,x,z){
   const c=w.seaChart;if(!c?.bed)return -90;
   const u=c.size/2+x/c.unit,v=c.size/2+z/c.unit,i=Math.floor(u),j=Math.floor(v);
   if(i<0||j<0||i>=c.size-1||j>=c.size-1)return -90;
   const k=j*c.size+i,fx=u-i,fz=v-j,a=c.bed;
   return (a[k]*(1-fx)+a[k+1]*fx)*(1-fz)+(a[k+c.size]*(1-fx)+a[k+c.size+1]*fx)*fz
 }
 // Each lattice point conservatively covers its adjacent half-cell.
 // Cache the maximum elevation per block to reject deep/open-water contacts
 // cheaply, then check every lattice point touching the oriented hull.
 const terrainCache=new WeakMap(),tile=16;
 function terrainGrid(c){
   let g=terrainCache.get(c);if(g)return g;
   const n=c.size,cols=Math.ceil(n/tile),heights=new Float32Array(n*n),maxima=new Float32Array(cols*cols);maxima.fill(-Infinity);
   const stride=c.landStep||4,land=c.landMesh;
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const k=j*n+i;let y=c.bed?.[k]??(c.height?.[k]||-90);
     if(land){
       const x0=Math.floor(i/stride)*stride,z0=Math.floor(j/stride)*stride,x1=Math.min(n-1,x0+stride),z1=Math.min(n-1,z0+stride);
       const u=(i-x0)/stride,v=(j-z0)/stride,a=land[z0*n+x0],b=land[z0*n+x1],d=land[z1*n+x0],e=land[z1*n+x1];
       const mesh=u+v<=1?a+(b-a)*u+(d-a)*v:e+(d-e)*(1-u)+(b-e)*(1-v);
       if(mesh>.01)y=Math.max(y,mesh);
     }
     heights[k]=y;const t=Math.floor(j/tile)*cols+Math.floor(i/tile);maxima[t]=Math.max(maxima[t],y)
   }
   g={n,cols,heights,maxima};terrainCache.set(c,g);return g
 }
 function terrainAt(c,x,z){
   if(!c?.bed)return -90;
   const g=terrainGrid(c),u=c.size/2+x/c.unit,v=c.size/2+z/c.unit,i=Math.floor(u),j=Math.floor(v);
   if(i<0||j<0||i>=g.n-1||j>=g.n-1)return -90;
   const k=j*g.n+i,a=g.heights,fx=u-i,fz=v-j;
   return (a[k]*(1-fx)+a[k+1]*fx)*(1-fz)+(a[k+g.n]*(1-fx)+a[k+g.n+1]*fx)*fz
 }
 function rectDepth(p,d,x,z,hx,hz){
   const dx=x-p.x,dz=z-p.z,cs=cos(p.yaw),sn=sin(p.yaw);
   return Math.max(0,Math.min(d.b*Math.abs(cs)+d.l*Math.abs(sn)+hx-Math.abs(dx),
     d.b*Math.abs(sn)+d.l*Math.abs(cs)+hz-Math.abs(dz),
     d.b+hx*Math.abs(cs)+hz*Math.abs(sn)-Math.abs(dx*cs-dz*sn),
     d.l+hx*Math.abs(sn)+hz*Math.abs(cs)-Math.abs(dx*sn+dz*cs)))
 }
 function terrainPenetration(w,v,p){
   const d=dimensions(v),cs=cos(p.yaw),sn=sin(p.yaw);
   let bad=0;
   for(const b of [-d.b,d.b])for(const l of [-d.l,d.l])bad=Math.max(bad,hypot(p.x+cs*b+sn*l,p.z-sn*b+cs*l)-1110);
   const c=w.seaChart;if(!c)return bad;
   const g=terrainGrid(c),u=c.unit,pad=u*Math.SQRT1_2,mid=c.size/2,limit=p.y-d.below-1;
   const bx=d.b*Math.abs(cs)+d.l*Math.abs(sn)+pad,bz=d.b*Math.abs(sn)+d.l*Math.abs(cs)+pad;
   const i0=Math.max(0,Math.ceil(mid+(p.x-bx)/u)),i1=Math.min(g.n-1,Math.floor(mid+(p.x+bx)/u));
   const j0=Math.max(0,Math.ceil(mid+(p.z-bz)/u)),j1=Math.min(g.n-1,Math.floor(mid+(p.z+bz)/u));
   for(let tj=Math.floor(j0/tile);tj<=Math.floor(j1/tile);tj++)for(let ti=Math.floor(i0/tile);ti<=Math.floor(i1/tile);ti++){
     if(g.maxima[tj*g.cols+ti]<=limit+bad)continue;
     for(let j=Math.max(j0,tj*tile);j<=Math.min(j1,(tj+1)*tile-1);j++)for(let i=Math.max(i0,ti*tile);i<=Math.min(i1,(ti+1)*tile-1);i++){
       const y=g.heights[j*g.n+i];if(y<=limit+bad)continue;
       const dx=(i-mid)*u-p.x,dz=(j-mid)*u-p.z;
       if(Math.abs(dx*cs-dz*sn)<=d.b+pad&&Math.abs(dx*sn+dz*cs)<=d.l+pad)bad=Math.max(bad,y-limit);
     }
   }
   if(c.bridge){
     const [[west,z0],[east]]=c.bridge;
     for(const x of [west+64,east-73])bad=Math.max(bad,rectDepth(p,d,x,z0,7,10));
     // Clear the main span, but protect the sloping approaches from tall masts.
     if(!v.sub&&Math.abs(p.z-z0)<=d.l+d.b+7){
       const top=p.y+NavalFleet.types[v.type].airDraft+1;
       if(!c.crossing)bad=Math.max(bad,rectDepth(p,d,(west+east)/2,z0,(east-west)/2,6));
       else for(const span of c.crossing.roadway){
         if(top<=Math.min(span.y,span.Y)-1.45)continue;
         bad=Math.max(bad,rectDepth(p,d,(span.x+span.X)/2,z0,(span.X-span.x)/2,6.7))
       }
     }
   }
   return bad
 }
 function blocked(w,v,a,b){
   const d=dimensions(v),turn=angle(b.yaw-a.yaw),distance=hypot(b.x-a.x,b.z-a.z,b.y-a.y)+Math.abs(turn)*hypot(d.l,d.b);
   const n=Math.max(1,Math.ceil(distance/1.5));let before=a,old=terrainPenetration(w,v,a);
   for(let i=1;i<=n;i++){
     const t=i/n,next=i===n?b:{x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),yaw:angle(a.yaw+turn*t)};
     const value=terrainPenetration(w,v,next);
     if(value>1e-5&&value>=old-1e-6||hullCollision(w,v,before,next))return true;
     before=next;old=value
   }
   return false
 }
 // Ray tests share the same conservative ground surface as navigation.
 // Sample at most one height-field cell apart, not just at the hull centre.
 function terrainVisible(c,cam,x,y,z){
   if(!c?.bed)return true;
   const dx=x-cam.x,dz=z-cam.z,dy=y-cam.y,n=Math.max(1,Math.ceil(hypot(dx,dz,dy)/(c.unit*.5)));
   const g=terrainGrid(c),mid=g.n/2;
   for(let i=1;i<n;i++){
     const t=i/n,yy=cam.y+dy*t;if(yy>70)continue;
     const xx=cam.x+dx*t,zz=cam.z+dz*t,u=mid+xx/c.unit,v=mid+zz/c.unit,ix=Math.floor(u),iz=Math.floor(v);
     if(ix<0||iz<0||ix>=g.n-1||iz>=g.n-1)continue;
     const tx=ix>>4,tz=iz>>4,TX=(ix+1)>>4,TZ=(iz+1)>>4;
     if(Math.max(g.maxima[tz*g.cols+tx],g.maxima[tz*g.cols+TX],g.maxima[TZ*g.cols+tx],g.maxima[TZ*g.cols+TX])<=yy+.25)continue;
     if(terrainAt(c,xx,zz)>yy+.25)return false
   }
   return true
 }
 // Pull the camera toward its focal vessel before the first terrain contact.
 // This prevents a cliff appearing as a see-through wall in chase view.
 function safeCamera(c,anchor,cam,under=false){
   if(!c?.bed)return cam;
   if(!under&&c.crossing){
     // Keep the high carrier chase camera below the deck as it follows the hull.
     const [[west,z0],[east]]=c.bridge;
     if(cam.x>=west&&cam.x<=east){
       const blend=clamp((44-Math.abs(cam.z-z0))/34,0,1);
       const ceiling=c.crossing.roadY(cam.x)-5;
       if(blend&&cam.y>ceiling)cam={...cam,y:mix(cam.y,ceiling,blend*blend*(3-2*blend))}
     }
   }
   const n=Math.max(1,Math.ceil(hypot(cam.x-anchor.x,cam.y-anchor.y,cam.z-anchor.z)/2));
   for(let i=1;i<=n;i++){
     const t=i/n,x=mix(anchor.x,cam.x,t),y=mix(anchor.y,cam.y,t),z=mix(anchor.z,cam.z,t);
     if(terrainAt(c,x,z)+2>y){
       const k=Math.max(0,(i-2)/n);
       return {...cam,x:mix(anchor.x,cam.x,k),y:mix(anchor.y,cam.y,k),z:mix(anchor.z,cam.z,k)}
     }
   }
   return cam
 }
 // Only repair already-invalid states (old snapshots, spawn or migration).
 // A flat bank can have identical peak height over several metres. Search
 // outward for the closest clear footprint without crossing a higher ridge,
 // a pier or another hull. Never relocate a legal vessel on coast contact.
 const retry=new WeakMap();
 function recover(w,v,a){
   const depth=terrainPenetration(w,v,a);
   if(depth<=1e-5||w.time<(retry.get(v)??-1))return a;
   retry.set(v,w.time+.5);
   const dirs=[];
   for(let i=0;i<16;i++){
     const h=a.yaw+Math.PI+i*Math.PI/8;dirs.push([sin(h),cos(h)])
   }
   for(let r=1;r<=48&&dirs.length;r++){
     for(let i=dirs.length-1;i>=0;i--){
       const [dx,dz]=dirs[i],p={x:a.x+dx*r,z:a.z+dz*r,y:a.y,yaw:a.yaw};
       const d=terrainPenetration(w,v,p);
       if(d>depth+1e-5||bridgeState(w,v,p.x,p.z,p.yaw).pier||hullCollision(w,v,p,p)){
         dirs.splice(i,1);continue
       }
       if(d<=1e-5){
         v.x=p.x;v.z=p.z;v.speed=0;retry.delete(v);return p
       }
     }
   }
   return a
 }
 // Arcade steering remains responsive at low speed; each axis is checked
 // separately so a stopped hull can reverse course or safely change depth.
 function steer(w,v,dt,cmd){
   const max=(v.sub?20:26)*.75,rate=v.sub?.90:.27;
   let a=recover(w,v,pose(w,v));
   const throttle=clamp(cmd.throttle??.75,-1,1);
   const desired=cmd.brake?0:throttle*max*(throttle<0?.45:cmd.boost?1.12:1);
   v.speed=mix(v.speed||0,desired,1-Math.exp(-dt*.62));
   if(Math.abs(v.speed)<.025&&desired===0)v.speed=0;
   const turn=clamp(cmd.turn||0,-1,1);
   const nextYaw=angle(a.yaw+turn*rate*dt*(v.sub?.78+.22*Math.abs(v.speed)/max:.4+.6*Math.abs(v.speed)/max));
   let next={...a,yaw:nextYaw};
   if(!turn||!blocked(w,v,a,next)){v.yaw=nextYaw;a=next}
   else if(turn&&(v.sub||terrainPenetration(w,v,next)>0)){
     // When the centre pivot is obstructed, try swinging around either end.
     // Sweep the entire hull and apply the same bridge limits as propulsion.
     const {l,b}=dimensions(v);
     for(const offset of [l,-l,0]){
       const relief=(offset<0?1:-1)*(b+4)*Math.abs(angle(nextYaw-a.yaw));
       const x=a.x+offset*(sin(a.yaw)-sin(nextYaw))+relief*sin(a.yaw);
       const z=a.z+offset*(cos(a.yaw)-cos(nextYaw))+relief*cos(a.yaw);
       const bridge=bridgeState(w,v,x,z,nextYaw);
       if(bridge.pier)continue;
       next={x,z,y:bridge.deck?Math.min(a.y,-6):a.y,yaw:nextYaw};
       if(!blocked(w,v,a,next)){v.x=x;v.z=z;v.yaw=nextYaw;if(v.sub)v.y=next.y;a=next;break}
     }
   }
   if(v.sub){
     let y=clamp(v.y+(cmd.climb||0)*7*dt,-60,-2);
     if(bridgeState(w,v,a.x,a.z,a.yaw).deck)y=Math.min(y,-6);
     next={...a,y};
     if(y!==a.y&&!blocked(w,v,a,next)){v.y=y;a=next}
   }
   next={...a,x:a.x+sin(a.yaw)*v.speed*dt,z:a.z+cos(a.yaw)*v.speed*dt};
   const bridge=bridgeState(w,v,next.x,next.z,a.yaw);
   if(v.sub&&bridge.deck)next.y=Math.min(next.y,-6);
   if(!blocked(w,v,a,next)&&(!bridge.pier||bridgeState(w,v,a.x,a.z,a.yaw).pier)){
     v.x=next.x;v.z=next.z;if(v.sub)v.y=next.y
   }else {
     // Preserve open-water braking/contact behaviour. Sliding along a
     // moving opponent would change combat and force extra network deltas.
     if(terrainPenetration(w,v,next)<=1e-5){
       v.speed=v.sub?0:v.speed*Math.exp(-dt*9);return
     }
     // Release residual forward thrust immediately so reverse responds on
     // the next tick. Permit a glancing slide only along a swept safe axis.
     for(const key of Math.abs(next.x-a.x)>Math.abs(next.z-a.z)?['x','z']:['z','x']){
       const p={...a,[key]:next[key]};
       if(Math.abs(p[key]-a[key])<Math.abs(v.speed*dt)*.25||!v.speed)continue;
       const state=bridgeState(w,v,p.x,p.z,p.yaw);
       if(state.pier||state.deck&&p.y>-6||blocked(w,v,a,p))continue;
       v[key]=p[key];v.speed*=Math.exp(-dt*5);return
     }
     v.speed=0
   }
 }
 function enemy(w,v,mode){
   const a=ppos(v,w.time);let best=null,d=Infinity;
   const list=mode==='air'?w.planes.filter(p=>p.active&&!p.dead&&p.shield<=0):[...w.fleet.ships,...(w.fleet.subs||[]).filter(s=>s.y>=-7||v.sub)];
   for(const q of list){
     if(q.team===v.team||q.dead||q.hp<=0)continue;
     const b=mode==='air'?q:ppos(q,w.time),dist=hypot(b.x-a.x,b.z-a.z,(b.y||0)-(a.y||0));
     if(dist<d){d=dist;best=q}
   }
   return best?{v:best,d}:null
 }
 function warn(w,v){
   const a=ppos(v,w.time);
   return (w.fleet.torpedoes||[]).some(t=>t.team!==v.team&&hypot(t.x-a.x,t.z-a.z)<160&&((a.x-t.x)*sin(t.yaw)+(a.z-t.z)*cos(t.yaw))>0)
 }
 function torpedo(w,v,target,manual=false){
   const f=w.fleet;if(NavalFleet.warmup(w)>0||w.time<v.next||f.torpedoes.length>=28)return false;
   const a=ppos(v,w.time),q=target&&ppos(target,w.time),yaw=q?atan2(q.x-a.x,q.z-a.z):v.yaw;
   if(q&&Math.abs(angle(yaw-v.yaw))>.8){if(!manual)return false;target=null}
   // Straight-running projectile, visibly travels instead of guaranteed hit.
   const z=a.z+cos(v.yaw)*32,x=a.x+sin(v.yaw)*32;
   if(!water(w,x,z))return false;
   f.torpedoes.push({x,y:clamp(a.y??-3,-55,-3),z,yaw:angle(v.yaw),team:v.team,owner:v.owner??-1,life:18,age:0,depth:target?.sub?target.y:-4});
   v.next=w.time+5.4;return true
 }
 function hit(w,v,amount,owner=-1){
   if(w.winner!==null||v.hp<=0||NavalFleet.warmup(w)>0)return;
   const old=v.hp;v.hp=Math.max(0,v.hp-amount);v.lastHit=w.time;
   if(old>0&&!v.hp){
     v.deadAt=w.time;v.deaths=(v.deaths||0)+1;
     if(owner>=0&&w.planes[owner]?.team!==v.team){const source=vessel(w,owner);if(source)source.kills=(source.kills||0)+1;else w.planes[owner].kills++}
     const team=1-v.team;w.score[team]=Math.min(w.goal,w.score[team]+1);if(w.score[team]>=w.goal)w.winner=team;
   }
 }
 function respawn(w,v){
   if(v.hp>0||!(v.owner>=0)||w.time-v.deadAt<8)return;
   const [x,z,yaw]=v.home||[v.x,v.z,v.yaw],y=v.sub?-18:0;
   let safe=null;
   for(const radius of [0,60,120,180,240]){
     for(let i=0;i<(radius?12:1);i++){
       const a={x:x+sin(i*T/12)*radius,z:z+cos(i*T/12)*radius,y,yaw};
       if(terrainPenetration(w,v,a)>0||hullCollision(w,v,a,a))continue;
       safe=a;break
     }
     if(safe)break
   }
   if(!safe)return;
   Object.assign(v,{x:safe.x,z:safe.z,yaw,hp:maxHp(v),speed:0,deadAt:-1,lastHit:-100,next:w.time+3});
   if(v.sub){v.y=y;v.scope=0}else v.mobile=true
 }
 function swept(t,x,z,v,w){
   const a=ppos(v,w.time),dx=x-t.x,dz=z-t.z,cs=cos(v.yaw),sn=sin(v.yaw);
   const u=cs*(t.x-a.x)-sn*(t.z-a.z),k=sn*(t.x-a.x)+cs*(t.z-a.z);
   const du=cs*dx-sn*dz,dv=sn*dx+cs*dz;
   const wid=v.sub?5:NavalFleet.types[v.type].width/2+2,len=v.sub?28:NavalFleet.types[v.type].length/2;
   let lo=0,hi=1;
   for(const [p,d,r] of [[u,du,wid],[k,dv,len]]){
     if(Math.abs(d)<1e-8){if(Math.abs(p)>r)return false;continue}
     const a=(-r-p)/d,b=(r-p)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return false
   }
   return v.sub?Math.abs(t.y-v.y)<8:Math.abs(t.y+4)<8
 }
 // A telescoping observation mast with a strictly local visual horizon.
 // The game never shows an above-water view unless the glass clears the sea.
 const scopeMaxDepth=14;
 function scopePose(v){
   const h=9.25+6.75*clamp(v.scope||0,0,1),z=6.3;
   return {x:v.x+sin(v.yaw)*z,y:v.y+h,z:v.z+cos(v.yaw)*z,yaw:v.yaw}
 }
 function scopeAllowed(w,v){return v.hp>0&&v.y>=-scopeMaxDepth&&!bridgeState(w,v).deck}
 function updateScope(w,v,dt,requested){
   if(bridgeState(w,v).deck){v.scope=0;return}
   const target=requested&&scopeAllowed(w,v)?1:0,a=clamp(v.scope||0,0,1);
   v.scope=clamp(a+clamp(target-a,-dt*1.15,dt*.72),0,1)
 }
 function step(w,dt,commands){
   const f=w.fleet;if(w.winner!==null||!f||!f.subs)return;
   const prep=NavalFleet.warmup(w)>0,vs=[...f.ships,...f.subs];
   for(const v of vs){
     if(!v.sub&&!v.mobile&&v.hp>0){
       const old=NavalFleet.pos(v,Math.max(0,w.time-dt)),now=pose(w,v);
       if(blocked(w,v,{...old,yaw:v.yaw},now)){
         Object.assign(v,{x:old.x,z:old.z,mobile:true,speed:0,home:[old.x,old.z,v.yaw]})
       }
     }
     respawn(w,v);if(v.hp<=0)continue;
     const control=v.owner>=0&&w.planes[v.owner]?.human,cmd=commands[v.owner]||{};
     const escort=!v.sub&&v.type!==0&&v.type!==4&&!prep;
     if(control||v.sub||v.mobile||escort||warn(w,v)){
       if(!v.sub&&!v.mobile){
         if(prep&&v.type===0)continue;
         const a=NavalFleet.pos(v,w.time);Object.assign(v,{x:a.x,z:a.z,mobile:true,speed:.3,home:[a.x,a.z,v.yaw]});
       }
       if(control){
         if(!(prep&&v.type===0))steer(w,v,dt,cmd);
         if(v.sub)updateScope(w,v,dt,cmd.scope===true);
         if(!prep&&cmd.fire){
           if(v.sub)torpedo(w,v,enemy(w,v,'surface')?.v,true);
           else NavalFleet.playerFire(w,v,!!cmd.missile,cmd.aim,cmd.aimRange);
         }
       }else{
         const q=enemy(w,v,'surface'),a=ppos(v,w.time),b=q&&ppos(q.v,w.time),danger=warn(w,v);
         let desired=q?heading(w,v,q.v):v.yaw;
         if(danger)desired=angle(v.yaw+(v.id%2?1:-1)*1.35);
         const crowded=vs.some(o=>o!==v&&o.hp>0&&Math.abs((o.y||0)-(v.y||0))<10&&hypot(ppos(o,w.time).x-a.x,ppos(o,w.time).z-a.z)<55&&Math.abs(angle(atan2(ppos(o,w.time).x-a.x,ppos(o,w.time).z-a.z)-desired))<.4);
         if(crowded)desired=angle(desired+(v.id%2?1:-1)*.65);
         if(!water(w,a.x+sin(desired)*50,a.z+cos(desired)*50)){
           for(const off of [PI/4,-PI/4,PI/2,-PI/2,PI]){
             const heading=angle(desired+off);
             if(water(w,a.x+sin(heading)*50,a.z+cos(heading)*50)){desired=heading;break}
           }
         }
         const c={turn:clamp(angle(desired-v.yaw)*1.2,-1,1),throttle:danger?1:!v.sub&&q&&q.d<520&&waterLine(w,a.x,a.z,b.x,b.z)?0:.82,brake:!danger&&!v.sub&&q&&q.d<520&&waterLine(w,a.x,a.z,b.x,b.z),climb:v.sub?clamp(((b?.y??0)>-8?-5:b.y)-v.y,-1,1):0};
         if(!prep)steer(w,v,dt,c);
         if(v.sub)updateScope(w,v,dt,false);
         if(v.sub&&!prep&&q&&q.d<780&&waterLine(w,a.x,a.z,b.x,b.z))torpedo(w,v,q.v)
       }
     }
   }
   if(prep){f.torpedoes.length=0;return}
   f.torpedoes=f.torpedoes.filter(t=>{
     const d=52*dt,x=t.x+sin(t.yaw)*d,z=t.z+cos(t.yaw)*d;t.age+=dt;t.life-=dt;t.y+=clamp(t.depth-t.y,-5*dt,5*dt);
     // Swim toward shallow water only for surface-target torpedoes launched shallow.
     for(const v of vs)if(v.hp>0&&v.team!==t.team&&swept(t,x,z,v,w)){
       hit(w,v,46,t.owner);f.splashes.push({x,y:t.y,z,t:w.time});return false
     }
     if(!water(w,x,z)||bedAt(w,x,z)>=t.y-1||t.life<=0)return false;t.x=x;t.z=z;return true
   });
   f.splashes=f.splashes.filter(s=>w.time-s.t<2).slice(-16)
 }
 function pack(f){
   if(f.subs===undefined)return undefined;
   return {s:f.ships.map(s=>[s.owner??-1,+!!s.mobile,s.speed||0,s.kills||0,s.deaths||0,...(s.home||[s.x,s.z,s.yaw])]),
     u:f.subs.map(s=>[s.id,s.team,s.x,s.y,s.z,s.yaw,s.hp,s.speed,s.lastHit,s.deadAt,s.next,s.owner,s.kills||0,s.deaths||0,...s.home]),
     t:f.torpedoes.map(s=>[s.x,s.y,s.z,s.yaw,s.team,s.owner,s.life,s.age,s.depth]),
     e:f.splashes.map(s=>[s.x,s.y,s.z,s.t]),p:f.subs.map(s=>clamp(s.scope||0,0,1))}
 }
 function valid(p){
   const arr=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(finite),id=v=>Number.isInteger(v)&&v>=-1&&v<10;
   if(!p||!Array.isArray(p.s)||p.s.length!==10||!Array.isArray(p.u)||![0,4].includes(p.u.length)||!Array.isArray(p.t)||p.t.length>28||!Array.isArray(p.e)||p.e.length>16)return false;
   if(p.p!==undefined&&(!arr(p.p,p.u.length)||p.p.some(x=>x<0||x>1)))return false;
   const owners=[...p.s.map(r=>r?.[0]),...p.u.map(r=>r?.[11])].filter(n=>n>=0);
   if(new Set(owners).size!==owners.length)return false;
   return p.s.every(r=>arr(r,8)&&id(r[0])&&[0,1].includes(r[1])&&r[2]>=-12&&r[2]<=35&&hypot(r[5],r[6])<=1180&&Math.abs(r[7])<=PI)&&
     p.u.every((r,i)=>arr(r,17)&&r[0]===10+i&&[0,1].includes(r[1])&&hypot(r[2],r[4])<=1180&&r[3]>=-60&&r[3]<=-2&&r[6]>=0&&r[6]<=180&&r[7]>=-7&&r[7]<=30&&id(r[11]))&&
     p.t.every(r=>arr(r,9)&&hypot(r[0],r[2])<=1180&&r[1]>=-60&&r[1]<=-2&&[0,1].includes(r[4])&&id(r[5])&&r[6]>=0&&r[6]<=18&&r[7]>=0&&r[7]<=18&&r[8]>=-60&&r[8]<=-2)&&p.e.every(r=>arr(r,4))
 }
 function unpack(f,p,swap,id){
   if(!p)return;
   f.ships.forEach((s,i)=>{const r=p.s[i];Object.assign(s,{owner:r[0]<0?-1:id(r[0]),mobile:!!r[1],speed:r[2],kills:r[3],deaths:r[4],home:r.slice(5,8)})});
   f.subs=p.u.map((r,i)=>({scope:p.p?.[i]||0,id:r[0],team:r[1]^swap,sub:true,x:r[2],y:r[3],z:r[4],yaw:r[5],hp:r[6],speed:r[7],lastHit:r[8],deadAt:r[9],next:r[10],owner:r[11]<0?-1:id(r[11]),kills:r[12],deaths:r[13],home:r.slice(14,17)}));
   f.torpedoes=p.t.map(r=>({x:r[0],y:r[1],z:r[2],yaw:r[3],team:r[4]^swap,owner:r[5]<0?-1:id(r[5]),life:r[6],age:r[7],depth:r[8]}));
   f.splashes=p.e.map(r=>({x:r[0],y:r[1],z:r[2],t:r[3]}))
 }
 // Detailed original mesh: elliptical hull rings, tapered bow/stern, sail,
 // control wings, masts, propulsor and individually shaded faces.
 const hull=[];
 const add=(pts,c)=>hull.push({pts,c});
 const rings=[[-31,.1],[-27,2.4],[-20,4.1],[-10,4.6],[8,4.8],[19,4.3],[27,2.7],[31,.12]],N=24;
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<N;k++){
   const pt=(r,i)=>[r[1]*cos(i*T/N),r[1]*sin(i*T/N)*.83,r[0]];
   const u=.5+.5*sin((k+.5)*T/N),g=Math.round(22+u*51);add([pt(rings[j],k),pt(rings[j],k+1),pt(rings[j+1],k+1),pt(rings[j+1],k)],'rgb('+g+','+(g+9)+','+(g+13)+')')
 }
 for(const f of hull){
   const [a,b,,d]=f.pts;
   const u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]);
   const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
   f.plane=[nx,ny,nz,nx*a[0]+ny*a[1]+nz*a[2]]
 }
 const box=(x,y,z,w,h,l,c)=>{
   const a=x-w/2,b=x+w/2,d=z-l/2,e=z+l/2;
   add([[a,y,d],[a,y+h,d],[a,y+h,e],[a,y,e]],c);add([[b,y,d],[b,y,e],[b,y+h,e],[b,y+h,d]],'#53656d');
   add([[a,y+h,d],[b,y+h,d],[b,y+h,e],[a,y+h,e]],'#74848a');
   add([[a,y,d],[b,y,d],[b,y+h,d],[a,y+h,d]],'#485961');add([[a,y,e],[a,y+h,e],[b,y+h,e],[b,y,e]],'#41535c')
 };
 const bodyCount=hull.length;box(0,3.1,5,3.8,5.8,10,'#34444b');box(0,8.8,6.3,1.05,.35,1.05,'#56666c');box(0,9.0,3,.38,2.2,.38,'#677880');
 for(let j=-16;j<=16;j+=8){
   box(0,3.5,j,1.2,.18,1.8,'#718084')
 }
 for(let j=0;j<5;j++)box(1.7,4.1,1+j*1.6,.13,.23,.58,'#192b33');
 for(const k of [-1,1]){
   add([[k*3,1,-19],[k*10,1,-25],[k*8,1,-13],[k*3,1,-9]],'#56676e');
   add([[k*2,6,6],[k*6,6,3],[k*6,6,0],[k*2,6,1]],'#5a6b70');
 }
 add([[0,1,-23],[0,8,-30],[0,8,-22],[0,2,-13]],'#4b5b64');
 add([[0,-1,-23],[0,-7,-30],[0,-7,-22],[0,-2,-13]],'#394851');
 const fittings=hull.slice(bodyCount+5,-6);
 // Tapered hydroplanes with upper and lower skins and separate trailing edges.
 function foil(points,axis,width){
   const colors=['#1a2c35','#253842','#46565f','#536773'];
   const ring=u=>points.map((q,i)=>q.map((n,j)=>j===axis?n+u*width*(i===1||i===2?.38:1):n));
   const lower=ring(-1),upper=ring(1);
   fittings.push({pts:lower,c:'#25363e'},{pts:upper,c:'#41535c'});
   for(let i=0;i<4;i++){
     const k=(i+1)%4;
     fittings.push({pts:[lower[i],upper[i],upper[k],lower[k]],c:colors[i]})
   }
   const stripe=(a,b)=>upper[a].map((n,j)=>mix(n,upper[b][j],.21)+(j===axis?.035:0));
   fittings.push({pts:[upper[0],upper[1],stripe(1,2),stripe(0,3)],c:'#243742'})
 }
 for(const k of [-1,1]){
   foil([[k*2,.4,-25],[k*8.6,.4,-26],[k*8.3,.4,-21],[k*2,.4,-15]],1,.33);
   foil([[k*1.2,5.28,2],[k*5.7,5.28,1.3],[k*5.8,5.28,4.2],[k*1.2,5.28,6.1]],1,.17);
   foil([[0,k,-26],[0,k*6.65,-27],[0,k*6.46,-22.7],[0,k,-16]],0,.35)
 }
 // Recessed sail glazing, grab rails, ladder and escape hatch rims.
 // Built once in hull space and included only when the boat fills the view.
 const closeHull=[];
 const panel=(pts,c)=>closeHull.push({pts,c});
 for(const side of [-1,1]){
   const x=1.59*side;
   for(let j=0;j<5;j++){
     const z=5.18+j*.52;
     panel([[x,7.73,z],[x,8.43,z],[x,8.43,z+.43],[x,7.73,z+.43]],'#0a202e');
     panel([[x,8.26,z],[x,8.41,z],[x,8.41,z+.43],[x,8.26,z+.43]],'#8bb2b9')
   }
   for(const z of [1.65,2.55])panel([[x,4.08,z],[x,8.84,z],[x,8.84,z+.09],[x,4.08,z+.09]],'#9eaeac');
   for(let j=0;j<9;j++){
     const y=4.35+j*.50;
     panel([[x,y,1.65],[x,y+.10,1.65],[x,y+.10,2.63],[x,y,2.63]],'#91a6a9')
   }
   for(let j=0;j<7;j++){
     const z=-9+j*1.23;
     const pt=(a,b)=>{const r=4.87;return [side*r*cos(a),r*.83*sin(a),b]};
     panel([pt(.53,z),pt(.65,z),pt(.65,z+.87),pt(.53,z+.87)],'#142934')
   }
 }
 for(const z of [-12,14]){
   const y=z<0?3.82:4.02;
   for(const [r,h,c] of [[1.04,0,'#89969a'],[.86,.035,'#26383d'],[.70,.065,'#647479']]){
     panel(Array.from({length:16},(_,j)=>[r*cos(T*j/16),y+h,z+r*sin(T*j/16)]),c)
   }
   panel([[-.5,y+.09,z-.08],[.5,y+.09,z-.08],[.5,y+.09,z+.08],[-.5,y+.09,z+.08]],'#dbb86c')
 }
 // Aft control surface inset, cap, inspection plates and upper hull fittings.
 for(const side of [-1,1]){
   const x=side*.30;
   panel([[x,2,-25.28],[x,6.46,-26.15],[x,6.46,-26.04],[x,2,-25.17]],'#132632');
   panel([[x,6.25,-26.7],[x,6.46,-26.7],[x,6.46,-22.9],[x,6.25,-22.9]],'#718083');
   for(let j=0;j<4;j++){
     const y=2.4+j*.92;
     panel([[x,y,-24.95],[x,y+.27,-24.95],[x,y+.27,-24.42],[x,y,-24.42]],'#152831')
   }
   for(let j=0;j<14;j++){
     const z=-14+j*1.25,y=3.97-.0031*(z-1)**2;
     panel([[side*.64,y,z],[side*.66,y,z+1.08],[side*1.19,y-.05,z+1.08],[side*1.19,y-.05,z]],'#233740')
   }
 }
 // Raised draft scales, sail numbers and hatch fasteners.
 for(const sign of [-1,1]){
   for(let i=0;i<9;i++){
     const y=i*.32-1.24,x=sign*(4.61*Math.sqrt(1-(y/3.82)**2)+.04);
     panel([[x,y,20],[x,y+.085,20],[x,y+.085,20+(i%2?.26:.56)],[x,y,20+(i%2?.26:.56)]],'#a4b9b9')
   }
   const x=sign*1.77;
   for(const [i,digit] of ['111101111101111','111001111100111'].entries()){
     for(let j=0;j<15;j++)if(digit[j]==='1'){
       const z=3.48+(sign>0?i:1-i)*1.23+(sign>0?j%3:2-j%3)*.315,y=7.36-Math.floor(j/3)*.31;
       panel([[x,y,z],[x,y-.32,z],[x,y-.32,z+.32],[x,y,z+.32]],'#b4c4c5')
     }
   }
 }
 // Three curved, pitched matte steel blades, hub and shaft at the physical stern.
 const propeller=[];
 for(let i=0;i<12;i++){
   const a=i*T/12,b=(i+1)*T/12;
   const point=(r,u,z)=>[r*cos(u),r*sin(u),z];
   propeller.push({pts:[point(.85,a,-30.8),point(.85,b,-30.8),point(.75,b,-33.2),point(.75,a,-33.2)],c:'#4f5a5e'});
   propeller.push({pts:[point(0,a,-34),point(.75,a,-33.2),point(.75,b,-33.2)],c:'#68777c'})
 }
 for(let k=0;k<3;k++){
   const a=k*T/3,blade=(r,s,z)=>[r*cos(a+s),r*sin(a+s),z];
   const edge=[[.6,-.29,.43],[1.26,-.32,.49],[2.08,-.47,.38],[2.9,-.57,.22],[3.43,-.56,.05],[3.79,-.43,-.13],[3.88,-.32,-.26]];
   const at=(j,u)=>{
     const [r,l,h]=edge[j];
     return blade(r,mix(l,h,u),-32.18-.13*r-(u-.5)*.86+.23*sin(PI*u))
   };
   for(let j=1;j<edge.length;j++)for(let i=0;i<4;i++){
     const u=i/4,v=u+.25;
     propeller.push({pts:[at(j-1,u),at(j,u),at(j,v),at(j-1,v)],c:['#434f54','#56666b','#758485','#97a4a1'][i],spin:true})
   }
 }
 for(const [z,r] of [[-31.22,.89],[-31.5,.86],[-33.16,.79]]){
   for(let k=0;k<12;k++){
     const a=T*k/12,b=T*(k+1)/12,at=(u,d)=>[r*cos(u),r*sin(u),z+d];
     propeller.push({pts:[at(a,0),at(b,0),at(b,.13),at(a,.13)],c:k<6?'#96a5a6':'#39464e'})
   }
 }
 // Independent telescoping cylinders, armoured optical head and dark glass.
 function scopeMesh(s){
   const h=9.25+6.75*clamp(s.scope||0,0,1),faces=[];
   const tube=(y0,y1,r,c)=>{
     if(y1<=y0)return;
     for(let k=0;k<12;k++){
       const a=k*T/12,b=(k+1)*T/12,P=(y,u)=>[r*cos(u),y,6.3+r*sin(u)];
       faces.push({pts:[P(y0,a),P(y0,b),P(y1,b),P(y1,a)],c:k%3===0?'#7d898b':c})
     }
   };
   tube(8.85,Math.min(h-.50,12.1),.37,'#52646a');
   tube(11.7,h-.50,.24,'#78888b');
   const pts=[[-.46,h-.75,5.82],[.46,h-.75,5.82],[.46,h+.22,5.82],[-.46,h+.22,5.82],[-.46,h-.75,6.85],[.46,h-.75,6.85],[.46,h+.22,6.85],[-.46,h+.22,6.85]];
   for(const [ids,c] of [[[0,1,2,3],'#47575c'],[[0,4,7,3],'#68787c'],[[1,5,6,2],'#54656b'],[[3,2,6,7],'#899697'],[[4,5,6,7],'#243b43']])faces.push({pts:ids.map(i=>pts[i]),c});
   faces.push({pts:[[-.30,h-.52,6.86],[.30,h-.52,6.86],[.30,h-.04,6.86],[-.30,h-.04,6.86]],c:'#122d35'});
   faces.push({pts:[[-.22,h-.12,6.87],[.21,h-.12,6.87],[.21,h-.07,6.87],[-.22,h-.07,6.87]],c:'#87afb3'});
   return faces
 }
 function polygon(g,project,pts,c,W,H,alpha=1,q=pts.map(p=>project(...p))){
   if(q.some(p=>p.d<2)||q.every(p=>p.x<0)||q.every(p=>p.x>W)||q.every(p=>p.y<0)||q.every(p=>p.y>H))return;
   g.globalAlpha=alpha;g.fillStyle=c;g.beginPath();q.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fill();
 }
 function underwater(g,W,H,t,depth){
   const grad=g.createLinearGradient(0,0,0,H);
   const darkness=clamp(depth/60,0,1);
   grad.addColorStop(0,'rgb('+Math.round(28-13*darkness)+','+Math.round(108-64*darkness)+','+Math.round(128-72*darkness)+')');grad.addColorStop(.40,'#0e3b51');grad.addColorStop(1,'#071c2b');g.fillStyle=grad;g.fillRect(0,0,W,H);
   g.save();
   const bloom=g.createRadialGradient(W*.36,-H*.1,0,W*.36,-H*.1,H*.81);
   bloom.addColorStop(0,'rgba(122,240,235,.38)');bloom.addColorStop(1,'rgba(60,150,188,0)');
   g.globalAlpha=1-darkness*.8;g.fillStyle=bloom;g.fillRect(0,0,W,H);
   for(let i=0;i<8;i++){
     const x=(i/7)*W+sin(t*.32+i)*W*.07;
     const light=g.createLinearGradient(x,0,x+W*.20,0);light.addColorStop(0,'rgba(148,230,226,0)');light.addColorStop(.30,'rgba(148,230,226,.055)');light.addColorStop(.55,'rgba(148,230,226,.028)');light.addColorStop(1,'rgba(148,230,226,0)');
     g.save();g.translate(x,0);g.transform(1,0,.20,1,0,0);g.translate(-x,0);g.fillStyle=light;g.fillRect(x,0,W*.20,H);g.restore()
   }
   for(let i=0;i<85;i++){
     const x=((sin(i*78.1)*.5+.5)*W+t*(2+i%4))%W,y=((cos(i*31.6)*.5+.5)*H+t*(1+i%3))%H;
     g.globalAlpha=.12+i%4*.035;g.fillStyle='#baebed';g.beginPath();g.arc(x,y,.5+i%3*.35,0,T);g.fill();
   }
   g.restore()
 }
 // Close-range pressure hull. Bake curvature, anechoic panels and grazing highlights once.
 const shell=[],sail=[];
 const profile=[[-31,.52],[-29,1.23],[-26,2.15],[-23,3],[-19,3.8],[-15,4.33],[-11,4.58],[-7,4.7],[-3,4.76],[1,4.8],[5,4.8],[9,4.8],[13,4.78],[17,4.71],[21,4.55],[24,4.26],[26,3.9],[28,3.28],[29.3,2.58],[30,1.94],[30.55,1.01]];
 function lathe(out,stations,n,shade,vertical=false){
   const at=([z,r],a)=>vertical?[r*cos(a),z,4.7+3.36*r*sin(a)]:[r*cos(a),r*(out===shell?.83:1)*sin(a),z];
   for(let j=1;j<stations.length;j++)for(let k=0;k<n;k++){
     const a=T*k/n,b=T*(k+1)/n,l=stations[j-1],h=stations[j];
     const pts=[at(l,a),at(l,b),at(h,b),at(h,a)],c=shade(j,(a+b)/2,k);
     const f={pts,c};
     if(!vertical&&out!==shell){
       f.station=j;f.angle=(a+b)*.5
     }
     if(out===shell){
       const [x,y,z]=pts[0],slope=(l[1]-h[1])/(h[0]-l[0])*cos(PI/n);
       const u=cos((a+b)/2),v=sin((a+b)/2)/.83;
       f.plane=[u,v,slope,x*u+y*v+z*slope];
       f.tile=j;f.sun=Math.max(0,v);
       const rgb=c.match(/\d+/g).map(Number);
       f.colors=Array.from({length:8},(_,i)=>'rgb('+rgb.map((x,k)=>x+i*[2,4,4][k]).join(',')+')')
     }
     out.push(f)
   }
 }
 const steel=l=>'rgb('+Math.round(l)+','+Math.round(l*1.12+7)+','+Math.round(l*1.18+12)+')';
 lathe(shell,profile,32,(j,a,k)=>{
   const light=Math.max(0,sin(a+.32)),wear=sin(17*j+39*k)*2;
   return steel((j>17?.71:1)*(10+light*31+27*light**23+wear+(j===16?5:0)))
 });
 lathe(sail,[[3.32,2.12],[4.35,1.85],[5,1.67],[8.55,1.52],[8.91,1.39],[9,.01]],24,
   (j,a)=>steel(19+12*(1+cos(a))+(j===4?15:j===5?31:0)),true);
 const disk=(r,z,c,x=0,y=0,n=20)=>({pts:Array.from({length:n},(_,i)=>[x+r*cos(i*T/n),y+r*sin(i*T/n),z]),c});
 function bow(open){
   const parts=[disk(1.06,30.57,'#6b8185'),disk(.94,30.61,'#101e28'),disk(.81,30.63,'#030e16')];
   for(const side of [-1,1]){
     const pts=Array.from({length:13},(_,i)=>[side*(.9*sin(i*PI/12)+open*.98),.9*cos(i*PI/12),30.65-open*.28]);
     parts.push({pts,c:side<0?'#364851':'#43545b'});
   }
   for(let j=0;j<8;j++)parts.push(disk(.049,30.7,'#b0bbba',.983*cos(j*T/8),.983*sin(j*T/8),6));
   return parts
 }
 const doors=Array.from({length:13},(_,i)=>bow(i/12));
 const closeParts=doors.map(pair=>[...shell,...sail,...fittings,...closeHull,...pair]);
 const dart=[];
 lathe(dart,[[-3.7,.12],[-3.43,.26],[-3.22,.24],[-3.16,.36],[-2.38,.53],[-2.25,.54],[-2.16,.54],[-1.97,.54],[.72,.54],[.78,.54],[1.73,.54],[1.95,.54],[2.04,.54],[2.59,.52],[2.94,.43],[3.19,.24],[3.26,.01]],24,
  (j,a)=>{
   const l=.54+.46*sin(a+.44),v=Math.round(28+122*l+63*l**24);
   if(j===6||j===11)return 'rgb('+v+','+Math.round(.69*v)+',42)';
   return steel(v*([1,3,5,9,12].includes(j)?.28:j>=13?.41:j===4?.6:1))
  });
 dart.push(disk(.32,-3.18,'#23353b'),disk(.16,-3.71,'#ac9067'));
 for(let i=0;i<4;i++){
   const a=i*PI/2+.18,pt=(r,z,b=0)=>[r*cos(a+b),r*sin(a+b),z];
   dart.push({pts:[pt(.31,-3.13),pt(1.01,-3.12),pt(.96,-2.8),pt(.51,-2.15)],c:i%2?'#415363':'#72868e'});
   dart.push({pts:[pt(.13,-3.52),pt(.45,-3.59,.56),pt(.51,-3.47,1.1),pt(.2,-3.4,.72)],c:'#b49461',spin:true})
 }
 // Service strip, trim bands and inspection covers on both flanks.
 for(const side of [-1,1]){
   const mark=(y,z,h,w,c)=>{
     const pt=(u,v)=>[side*Math.sqrt(.548**2-u*u),u,v];
     dart.push({pts:[pt(y,z),pt(y+h,z),pt(y+h,z+w),pt(y,z+w)],c,detail:true})
   };
   mark(.13,-1.97,.045,2.69,'#505e64');
   for(let j=0;j<8;j++)mark(-.13,-1.74+j*.096,.15,.044,'#343f49');
   mark(-.12,-.59,.17,.62,'#48515a');
   for(let j=0;j<3;j++)mark(-.098+j*.052,-.53,.016,.32+j*.06,'#c8dadb');
   mark(-.09,1.07,.16,.18,'#8a4f33')
 }
 const distantDart=[];
 lathe(distantDart,[[-3.5,.19],[-2.2,.51],[1.8,.51],[2.04,.51],[2.74,.47],[3.26,.03]],8,
  (j,a)=>j===3?'#c48f45':steel((j===5?45:111)+34*sin(a+.4)));
 // Visual coordinates only. Keep the host's collision path and network packet intact.
 function fishPose(q){
   const back=4.5*Math.max(0,1-q.age/.22)**2;
   return {...q,x:q.x-back*sin(q.yaw),z:q.z-back*cos(q.yaw)}
 }
 function chase(q,chart){
   const p=fishPose(q),u=clamp((p.age-.26)/1.5,0,1),k=u*u*(3-2*u);
   const side=14-9*k,back=-3+17*k,s=sin(p.yaw),c=cos(p.yaw);
   const offset=h=>safeCamera(chart,p,{x:p.x+c*h-s*back,y:Math.min(-1,p.y+2.7),z:p.z-s*h-c*back},true);
   let eye=offset(side);
   if(hypot(p.x-eye.x,p.z-eye.z)<7){
     const other=offset(-side);
     if(hypot(p.x-other.x,p.z-other.z)>hypot(p.x-eye.x,p.z-eye.z))eye=other
   }
   const dx=p.x-eye.x,dz=p.z-eye.z;
   if(hypot(dx,dz)<4)return null;
   return {...eye,yaw:atan2(dx,dz),pitch:atan2(p.y-eye.y,hypot(dx,dz))+.08*k}
 }
 // Backlighting and small pitch changes break up the previously flat blades.
 for(let j=0;j<12;j++){
   propeller[j*2].c=steel(46+20*sin(T*j/12));
   propeller[j*2+1].c=steel(62+25*sin(T*j/12))
 }
 const simpleProp=propeller.slice(0,24);
 for(let k=0;k<3;k++){
   const at=(r,a)=>[r*cos(T*k/3+a),r*sin(T*k/3+a),-32.5];
   simpleProp.push({pts:[at(.56,-.19),at(2.85,-.57),at(3.8,-.37),at(3.74,-.13),at(2,.38),at(.56,.38)],c:'#6b7b7d',spin:true})
 }
 const propPhases=new Map();
 // A locked chase camera sees an invariant silhouette. Cache one transparent
 // layer at native pixel density. Never cache the screw, spray or projectiles.
 let chaseLayer=null;
 function layerFor(g,W,H,cam,s,ex,ey,ez,t,motion){
   if(typeof document==='undefined'||!g.getTransform||s.owner!==0||s.hp<=0||ez> -52||
     Math.abs(ex)>28||Math.abs(ey)>22||Math.abs(motion.turn)+Math.abs(motion.dive)>.015)return null;
   const tr=g.getTransform(),r=tr.a;
   if(tr.b||tr.c||tr.d!==r||tr.e||tr.f||r<=0||W*H*r*r>3600000)return null;
   const key=[W,H,r,cam.cx,cam.cy,cam.f,cam.pitch,cam.roll,angle(cam.yaw-s.yaw),ex,ey,ez,s.scope||0].map(v=>Math.round(v*10000)).join('/');
   if(!chaseLayer){
     const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
     if(!ctx)return null;
     chaseLayer={canvas,ctx}
   }
   const layer=chaseLayer,w=Math.round(W*r),h=Math.round(H*r);
   layer.reuse=layer.key===key&&t>=layer.t&&t-layer.t<.16;
   if(!layer.reuse){
     if(layer.canvas.width!==w||layer.canvas.height!==h){layer.canvas.width=w;layer.canvas.height=h}
     layer.ctx.setTransform(r,0,0,r,0,0);
     layer.ctx.clearRect(0,0,W,H);
     layer.t=t;layer.key=key
   }
   layer.r=r;
   return layer
 }
 function render(g,f,t,project,cam,W,H,under=false,chart=null){
   if(!f?.subs)return;
   const visible=(x,y,z)=>terrainVisible(chart,cam,x,y,z);
   const faceVisible=pts=>{const a=pts.reduce((a,p)=>a.map((v,i)=>v+p[i]/pts.length),[0,0,0]);return visible(...a)};
   g.save();
   if(under){
     // Visible submerged part of nearby surface hulls.
     const hulls=f.ships.filter(s=>s.hp>0).map(s=>({s,a:NavalFleet.pos(s,t)})).sort((a,b)=>project(b.a.x,0,b.a.z).d-project(a.a.x,0,a.a.z).d);
     for(const {s,a} of hulls){
       if(hypot(a.x-cam.x,a.z-cam.z)>350)continue;
       const d=NavalFleet.types[s.type],L=d.length/2,B=d.width/2,c=cos(s.yaw),k=sin(s.yaw),q=[[-B*.68,-L],[-B,-L*.8],[-B,L*.44],[-B*.68,L*.78],[0,L],[B*.68,L*.78],[B,L*.44],[B,-L*.8],[B*.68,-L]];
       const m=globalThis.Marine?.trim(s,a,t);
       const at=(x,y,z)=>[a.x+c*x+k*z,y+(m?m.h+m.roll*x+m.pitch*z:0),a.z-k*x+c*z],faces=[];
       for(let i=0;i<q.length;i++){
         const [x,z]=q[i],[X,Z]=q[(i+1)%q.length];
         faces.push({p:[at(x,0,z),at(X,0,Z),at(X*.75,-d.draft,Z),at(x*.75,-d.draft,z)],c:i%2?'#494a46':'#3a4444'})
       }
       faces.push({p:q.map(([x,z])=>at(x*.75,-d.draft,z)),c:'#35413f'});
       faces.sort((a,b)=>b.p.reduce((n,p)=>n+project(...p).d,0)/b.p.length-a.p.reduce((n,p)=>n+project(...p).d,0)/a.p.length);
       for(const face of faces)if(faceVisible(face.p))polygon(g,project,face.p,face.c,W,H,.88)
     }
   }
   const subs=f.subs.filter(s=>s.hp>0||t-s.deadAt<5).slice().sort((a,b)=>project(b.x,b.y,b.z).d-project(a.x,a.y,a.z).d);
   for(const s of subs){
     if(!under&&s.y<-10&&scopePose(s).y<0)continue;
     const center=project(s.x,s.y,s.z);if(center.d<-45||center.d>1600||(center.d>48&&(center.x<-W||center.x>W*2)))continue;
     const sy=sin(s.yaw),cy=cos(s.yaw),sink=s.hp<=0?(t-s.deadAt)*4:0;
     const m=globalThis.Marine?.trim(s,s,t);
     const transform=([x,y,z])=>[s.x+x*cy+z*sy,s.y+y-sink+(m?m.h+m.roll*x+m.pitch*z:0),s.z-x*sy+z*cy];
     const old=propPhases.get(s.id),spin=((old&&t>=old.t?old.spin+Math.min(.2,t-old.t)*Math.min(24,Math.max(-7,s.speed||0))*.12:0))%T,cs=cos(spin),sn=sin(spin);propPhases.set(s.id,{spin,t});
     const near=center.d>-32&&cam.f*62/Math.max(1,center.d)>245&&hypot(s.x-cam.x,s.z-cam.z)<245;
     const dt=old?t-old.t:0,rate=dt>0&&dt<.5?1/dt:0;
     const turn=clamp(angle(s.yaw-(old?.yaw??s.yaw))*rate,-1,1);
     const dive=clamp((s.y-(old?.y??s.y))*rate*.13,-1,1);
     const motion=propPhases.get(s.id);
     Object.assign(motion,{yaw:s.yaw,y:s.y,turn:mix(old?.turn||0,turn,.27),dive:mix(old?.dive||0,dive,.27)});
     const shot=near&&f.torpedoes.find(q=>q.age<1.15&&q.team===s.team&&q.owner===s.owner&&hypot(q.x-s.x-sy*(32+52*q.age),q.z-s.z-cy*(32+52*q.age))<46);
     const open=shot?clamp(Math.min(.42+shot.age*9,(1.14-shot.age)*3),0,1):0;
     const parts=near?closeParts[Math.round(open*12)]:hull;
     // Omit only back-facing panels of a fully submerged closed hull.
     // Periscope, appendages and cutaway surface views remain double sided.
     const dx=cam.x-s.x,dz=cam.z-s.z;
     const ex=dx*cy-dz*sy,ey=cam.y-s.y+sink,ez=dx*sy+dz*cy;
     const cull=under&&hypot(ex,ey,ez)>9&&s.y-sink<-5;
     const checks=[-31,0,31].flatMap(z=>[0,8].map(y=>visible(...transform([0,y,z]))));
     if(!checks.some(Boolean))continue;
     const partial=!checks.every(Boolean);
     const layer=near&&cull&&!partial&&!shot&&layerFor(g,W,H,cam,s,ex,ey,ez,t,motion);
     function drawParts(g,geometry){
       const faces=[];
       const recording=layer&&g===layer.ctx;
       let left=W,top=H,right=0,bottom=0;
       for(const f of geometry){
         if(cull&&f.plane){
           const n=f.plane;
           if(n[0]*ex+n[1]*ey+n[2]*ez<n[3]-.001)continue
         }
         const p=[],screen=[];
         let depth=0,exposed=under,mask=15;
         for(const q of f.pts){
           let local=q;
           if(f.spin)local=[q[0]*cs-q[1]*sn,q[0]*sn+q[1]*cs,q[2]];
           else if(!f.plane&&q[2]<-21){
             const arm=-21-q[2];
             if(Math.abs(q[0])<.5&&Math.abs(q[1])>=1&&q[2]>-29)local=[motion.turn*arm*.36,q[1],q[2]];
             else if(Math.abs(q[0])>=2&&Math.abs(q[1])<1)local=[q[0],q[1]+motion.dive*arm*.39,q[2]]
           }
           const pt=transform(local);
           const projected=project(pt[0],pt[1],pt[2]);
           if(pt[1]>-.5)exposed=true;
           if(recording){
             left=Math.min(left,projected.x);right=Math.max(right,projected.x);
             top=Math.min(top,projected.y);bottom=Math.max(bottom,projected.y)
           }
           mask&=(projected.x<0?1:projected.x>W?2:0)|(projected.y<0?4:projected.y>H?8:0);
           depth+=projected.d;p.push(pt);screen.push(projected)
         }
         if(exposed&&!mask)faces.push({c:f.c,p,screen,d:depth/p.length,tile:f.tile,sun:f.sun,colors:f.colors})
       }
       if(recording){
         const r=layer.r;
         layer.x=Math.max(0,Math.floor(left*r)-2);layer.y=Math.max(0,Math.floor(top*r)-2);
         layer.w=Math.min(layer.canvas.width,Math.ceil(right*r)+2)-layer.x;
         layer.h=Math.min(layer.canvas.height,Math.ceil(bottom*r)+2)-layer.y
       }
       faces.sort((a,b)=>b.d-a.d);
       const haze=under?clamp((center.d-85)/370,0,.76):0;
       for(const face of faces)if(!partial||faceVisible(face.p)){
         // The screen bounds were tested during projection. Fill once per panel,
         // folding shaft light into the material instead of overpainting edges.
         const pts=face.screen;
         if(pts.some(a=>a.d<2))continue;
         let color=face.c;
         if(under&&face.sun){
           const [x,y,z]=face.p[0];
           const band=sin(.57*z+.71*x+t)+sin(.83*x-.48*z+t*.65);
           if(band>1)color=face.colors[Math.min(7,Math.floor((band-1)*face.sun*clamp(1+s.y/80,0,1)*8))]
         }
         g.globalAlpha=1-haze;g.fillStyle=color;g.beginPath();
         g.moveTo(pts[0].x,pts[0].y);
         for(let i=1;i<pts.length;i++)g.lineTo(pts[i].x,pts[i].y);
         g.closePath();g.fill()
       }
     }
     if(layer){
       if(!layer.reuse)drawParts(layer.ctx,[...parts,...scopeMesh(s)]);
       g.globalAlpha=1;
       const {x,y,w,h,r}=layer;
       if(w>0&&h>0)g.drawImage(layer.canvas,x,y,w,h,x/r,y/r,w/r,h/r);
       drawParts(g,propeller)
     }else drawParts(g,[...parts,...scopeMesh(s),...(near?propeller:simpleProp)]);
     if(shot&&under&&near)for(let j=0;j<39;j++){
       const u=shot.age,pt=transform([(1+u*3)*cos(j*2.4),sin(j*2.4)*(1+u)+u*u*(j%8),30.8+u*(j%6)]);
       const a=project(...pt);if(a.d<3||!visible(...pt))continue;
       g.globalAlpha=.68*(1-u/1.15);g.lineWidth=.85;g.strokeStyle='#bcf6ff';g.beginPath();g.arc(a.x,a.y,clamp(cam.f*(.025+j%5*.017)/a.d,.5,6),0,T);g.stroke()
     }
     if(near&&s.y>-4.4&&motion.dive>0&&!under){
       for(let k=0;k<28;k++){
         const h=(t*2+k*.37)%1,pt=transform([(k%2?1:-1)*(3.6+h),-s.y+1.6*(1-h),k*1.4-18]);
         const a=project(...pt);if(a.d<3||!visible(...pt))continue;
         g.globalAlpha=.32*(1-h);g.fillStyle='#c9efed';g.fillRect(a.x,a.y,1,cam.f/a.d*.5)
       }
     }
     for(let i=0;i<12&&s.speed>1;i++){
       const z=-34-i*2.4,x=sin(i*2.4+t*5)*1.3;
       const point=transform([x,under?i*.17:Math.max(0,-s.y),z]);if(!visible(...point))continue;const a=project(...point);
       if(a.d>4&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H){
         g.globalAlpha=(1-i/13)*.55;g.fillStyle=under?'#9dd8dd':'#d4f3f6';g.beginPath();g.arc(a.x,a.y,clamp(cam.f*(.45+i*.1)/a.d,.5,4),0,T);g.fill()
       }
     }
   }
   for(const raw of f.torpedoes){
     const tor=fishPose(raw);
     if(!under&&tor.y<-8)continue;
     const sy=sin(tor.yaw),cy=cos(tor.yaw);
     // Clip the mesh against the moving tube mouth during the initial release.
     const source=tor.age<.26&&f.subs.find(v=>v.owner===tor.owner&&v.team===tor.team&&
       hypot(raw.x-v.x-sy*(32+raw.age*52),raw.z-v.z-cy*(32+raw.age*52))<8);
     const lip=source?30.65-(tor.x-source.x)*sy-(tor.z-source.z)*cy:-Infinity;
     for(let j=16;j>=0;j--){
       const d=3.7+j*2.7;if(d>tor.age*52||-d<lip)continue;
       const point=[tor.x-sy*d,under?tor.y+.035*j*j+sin(j*3+t*6)*.16:0.12,tor.z-cy*d];if(!visible(...point))continue;const p=project(...point);
       if(p.d<3||p.x<0||p.y<0||p.x>W||p.y>H)continue;
       g.globalAlpha=(1-j/17)*.7;g.fillStyle=under?'#c1f0df':'#e5fbff';g.beginPath();g.ellipse(p.x,p.y,clamp(cam.f*(.45+j*.045)/p.d,.5,6),clamp(cam.f*.3/p.d,.5,4),0,0,T);g.fill()
     }
     if(under&&visible(tor.x,tor.y,tor.z)){
       const center=project(tor.x,tor.y,tor.z);
       if(center.d<1||center.x< -5*cam.f/center.d||center.x>W+5*cam.f/center.d||center.y< -5*cam.f/center.d||center.y>H+5*cam.f/center.d)continue;
       const size=cam.f/center.d;
       if(size>2.4){
         const roll=tor.age*22,cr=cos(roll),sr=sin(roll);
         const faces=[];
         for(const part of size>9?dart:distantDart){
           if(source&&part.pts.every(p=>p[2]<=lip))continue;
           if(part.station&&[8,10].includes(part.station)&&cos(part.angle)*((cam.x-tor.x)*cy-(cam.z-tor.z)*sy)+sin(part.angle)*(cam.y-tor.y)<0)continue;
           const q=part.pts.map(([x,y,z])=>{
             if(z<lip)z=lip;
             if(part.spin)[x,y]=[x*cr-y*sr,x*sr+y*cr];
             return project(tor.x+x*cy+sy*z,tor.y+y,tor.z-x*sy+cy*z)
           });
           if(q.some(a=>a.d<2))continue;
           faces.push({q,c:part.c,d:q.reduce((v,a)=>v+a.d,0)/q.length})
         }
         for(const {q,c} of faces.sort((a,b)=>b.d-a.d)){
           if(q.every(a=>a.x<0)||q.every(a=>a.x>W)||q.every(a=>a.y<0)||q.every(a=>a.y>H))continue;
           polygon(g,project,null,c,W,H,1,q);g.lineWidth=.62;g.strokeStyle=c;g.stroke()
         }
       }else{
         const a=project(tor.x-sy*3,tor.y,tor.z-cy*3),b=project(tor.x+sy*3,tor.y,tor.z+cy*3);
         g.globalAlpha=.88;g.strokeStyle='#adbdbe';g.lineWidth=Math.max(1,size);g.lineCap='round';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()
       }
       if(size>1&&lip< -3.7&&tor.age>.09)for(let i=0;i<36;i++){
         const age=(tor.age+i*.017)%.6;if(age>tor.age-.09)continue;
         const r=.19+age*1.58,b=i*2.4+age*4,d=3.68+age*30;if(-d<lip)continue;
         const a=project(tor.x-sy*d+cy*r*cos(b),tor.y+r*sin(b)+age*age*6,tor.z-cy*d-sy*r*cos(b));
         if(a.d<3)continue;
         g.globalAlpha=.57*(1-age/.6);g.strokeStyle='#d2faff';g.lineWidth=.8;g.beginPath();g.arc(a.x,a.y,clamp(cam.f*.051/a.d,.55,4),0,T);g.stroke()
       }
     }
   }
   for(const e of f.splashes){
     const age=t-e.t;if(age<0||age>2)continue;
     if(!visible(e.x,under?e.y:0,e.z))continue;const p=project(e.x,under?e.y:0,e.z);if(p.d<3)continue;
     const r=clamp(cam.f*(3+age*24)/p.d,1,140);
     if(under){
       g.globalAlpha=.54*(1-age/2);g.strokeStyle='#a6f7f3';g.lineWidth=2;g.beginPath();g.ellipse(p.x,p.y,r*1.4,r*.72,0,0,T);g.stroke();
       for(let i=0;i<42;i++){
         const a=i*2.4,pt=project(e.x+cos(a)*age*(3+i%9),e.y+age*(3+i%15),e.z+sin(a)*age*8);
         if(pt.d>2){g.beginPath();g.arc(pt.x,pt.y,clamp(cam.f*.16/pt.d,.5,5),0,T);g.stroke()}
       }
       g.globalAlpha=1
     }
     const glow=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);glow.addColorStop(0,age<.27?'#fff1aa':'rgba(214,244,248,.75)');glow.addColorStop(1,'rgba(167,219,234,0)');
     g.globalAlpha=1-age/2;g.fillStyle=glow;g.fillRect(p.x-r,p.y-r,r*2,r*2);
     for(let j=0;j<18;j++){const a=j*2.4,d=age*(4+j%6)*2.2;const q=project(e.x+cos(a)*d,(under?e.y:0)+sin(age*PI/2)*(under?3:8+j%5),e.z+sin(a)*d);if(q.d>3){g.fillStyle='#d9f3f2';g.beginPath();g.arc(q.x,q.y,clamp(cam.f*.7/q.d,.7,5),0,T);g.fill()}}
   }
   g.restore()
 }
 // Heading-up, like the local flight chart. The camera can turn independently.
 function sonar(g,w,v,W,H,compact=false,map=0,viewYaw=v.yaw){
   const range=1450,r=Math.min(compact?51:78,W*(compact?.12:.16),H*(compact?.12:.16));
   const cx=W-r-16,cy=H*.30+r+10,a=ppos(v,w.time),cs=cos(v.yaw),sn=sin(v.yaw);
   const chart=globalThis.FlightChart,span=r-5;
   g.save();g.translate(cx,cy);g.lineJoin='round';
   g.save();g.beginPath();g.arc(0,0,r,0,T);g.clip();
   g.fillStyle='#071c27d9';g.fill();
   if(w.seaChart&&chart?.coast){
     g.globalAlpha=.84;chart.coast(g,map,a.x,a.z,v.yaw,span/range,r,false,true);g.globalAlpha=1
   }
   g.lineWidth=1;g.strokeStyle='#94cfbd70';
   for(let i=1;i<3;i++){g.beginPath();g.arc(0,0,span*i/3,0,T);g.stroke()}
   g.fillStyle='#bffaff32';g.beginPath();g.moveTo(0,0);g.lineTo(-r*.44,-r);g.lineTo(r*.44,-r);g.fill();
   g.strokeStyle='#c2f9ffac';g.beginPath();g.moveTo(0,-10);g.lineTo(0,-r+3);g.stroke();
   const scan=w.time*1.2;g.strokeStyle='#74ceae74';g.beginPath();g.moveTo(0,0);g.lineTo(cos(scan)*r,sin(scan)*r);g.stroke();
   // Amber sight cue follows the camera, including rear view and gun tracking.
   g.save();g.rotate(viewYaw-v.yaw);g.beginPath();g.moveTo(-4,-r+10);g.lineTo(0,-r+4);g.lineTo(4,-r+10);
   g.strokeStyle='#10202c';g.lineWidth=4;g.stroke();g.strokeStyle='#ffd063';g.lineWidth=2;g.stroke();g.restore();
   function contact(q,kind){
     if(q===v||q.hp<=0||kind===2&&(!q.active||q.dead))return;
     const p=kind?q:ppos(q,w.time),dx=p.x-a.x,dz=p.z-a.z,d=hypot(dx,dz);
     if(kind===1&&d>700)return;
     // Leave the center arrow legible even in a tight formation.
     const scale=d?clamp(d*span/range,11,span)/d:0;
     const x=(dx*cs-dz*sn)*scale,y=d?-(dx*sn+dz*cs)*scale:11;
     g.fillStyle=q.team===v.team?'#8dd5ca':kind===1?'#ffcc7a':'#ff7867';
     g.beginPath();
     if(kind===2){g.moveTo(x,y-3.5);g.lineTo(x+3,y+3);g.lineTo(x-3,y+3);g.closePath()}
     else g.arc(x,y,kind===1?2:3,0,T);
     g.strokeStyle='#071c27';g.lineWidth=1.3;g.fill();g.stroke()
   }
   for(const q of w.fleet.ships)contact(q,0);
   for(const q of w.fleet.subs||[])contact(q,0);
   for(const q of w.fleet.torpedoes||[])contact(q,1);
   if(!v.sub)for(const q of w.planes)contact(q,2);
   g.restore();
   chart?.rim?.(g,r,v.yaw);
   if(chart?.ownship)chart.ownship(g,0,0,r<=54);
   else{
     g.beginPath();g.moveTo(0,-8);g.lineTo(5,6);g.lineTo(0,3);g.lineTo(-5,6);g.closePath();
     g.fillStyle='#fff';g.strokeStyle='#081a2c';g.lineWidth=1.65;g.fill();g.stroke()
   }
   const degrees=Math.round((v.yaw%T+T)*360/T)%360;
   g.textAlign='center';g.textBaseline='middle';g.font='bold 11px system-ui';
   const text=(compact?'':v.sub?'SONAR  ':'RADAR  ')+String(degrees).padStart(3,'0')+'°';
   g.lineWidth=3;g.strokeStyle='#071c27';g.strokeText(text,0,r+18);
   g.fillStyle='#fff';g.fillText(text,0,r+18);g.restore()
 }
 return {chase,fishPose,scopeMaxDepth,scopePose,scopeAllowed,configure,assign,release,available,vessel,role,maxHp,ppos,step,hit,warn,torpedo,pack,valid,unpack,enemy,water,waterLine,heading,bridgeState,overlap,pose,bedAt,terrainPenetration,terrainAt,terrainVisible,safeCamera,render,underwater,sonar};
})();
