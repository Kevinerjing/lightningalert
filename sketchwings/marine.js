// Single-threaded, lazily loaded on fleet maps only. The host owns navigation;
// each viewer computes short-period water motion around the replicated trim.
globalThis.Marine=(()=>{
 'use strict';
 let loading,engine;
 async function load(){
   return (await import('./vendor/jolt-1.1.2.mjs')).default()
 }
 function start(){
   if(!loading&&typeof window!=='undefined'&&typeof WebAssembly!=='undefined')
     loading=load().then(install).catch(e=>console.warn('Marine fallback',e));
   return loading
 }
 function install(J){
   if(engine)return;
   const config=new J.JoltSettings(),pairs=new J.ObjectLayerPairFilterTable(1);
   const layers=new J.BroadPhaseLayerInterfaceTable(1,1),layer=new J.BroadPhaseLayer(0);
   layers.MapObjectToBroadPhaseLayer(0,layer);J.destroy(layer);
   config.mObjectLayerPairFilter=pairs;config.mBroadPhaseLayerInterface=layers;
   config.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(layers,1,pairs,1);
   config.mMaxWorkerThreads=0;config.mMaxBodies=32;config.mMaxBodyPairs=64;config.mMaxContactConstraints=32;
   const world=new J.JoltInterface(config);J.destroy(config);
   // One isolated half-immersed pontoon, reused for all four corners of
   // every vessel. No contact solver, additional threads or per-frame bodies.
   const ext=new J.Vec3(1,1,1),origin=new J.RVec3(0,0,0),rot=new J.Quat(0,0,0,1);
   const shape=new J.BoxShape(ext,0),settings=new J.BodyCreationSettings(shape,origin,rot,J.EMotionType_Dynamic,0);
   const body=world.GetPhysicsSystem().GetBodyInterface().CreateBody(settings);J.destroy(settings);
   const up=new J.Vec3(0,1,0),zero=new J.Vec3(0,0,0),gravity=new J.Vec3(0,-9.81,0);
   function impulse(depth,dt){
     origin.Set(0,depth,0);body.SetLinearVelocity(zero);
     body.ApplyBuoyancyImpulse(origin,up,2,0,0,zero,gravity,dt);
     const velocity=body.GetLinearVelocity(),dy=velocity.GetY()-9.81*dt;
     J.destroy(velocity);return dy
   }
   const A=new J.OrientedBox(),B=new J.OrientedBox(),matrix=J.Mat44.prototype.sIdentity();
   function set(box,p,d){
     const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
     ext.Set(c,0,-s);matrix.SetColumn3(0,ext);
     ext.Set(s,0,c);matrix.SetColumn3(2,ext);
     ext.Set(p.x,p.y+(d.above-d.below)/2,p.z);matrix.SetTranslation(ext);
     box.mOrientation=matrix;ext.Set(d.b,(d.above+d.below)/2,d.l);box.mHalfExtents=ext
   }
   function intersects(a,d,b,e){set(A,a,d);set(B,b,e);return A.OverlapsOrientedBox(B,1e-6)}
   if(!(impulse(.25,.02)>0&&impulse(-.25,.02)<0))throw Error('invalid water response');
   engine={world,impulse,intersects}
 }
 const states=new Map(),flat={h:0,roll:0,pitch:0};
 function trim(s,p,t){
   const scale=s.sub?Math.max(0,Math.min(1,(p.y+12)/10)):s.type===0?.32:1;
   if(!scale||s.hp<=0)return flat;
   const d=s.sub?{width:12,length:68,draft:5}:NavalFleet.types[s.type];
   const b=d.width*.4,l=d.length*.38,c=Math.cos(s.yaw),k=Math.sin(s.yaw);
   let r=states.get(s.id);
   if(!r||t<r.t||t-r.t>.4||Math.abs(p.x-r.x)+Math.abs(p.z-r.z)>30){
     r={t:t-1/60,y:[0,0,0,0],v:[0,0,0,0]};states.set(s.id,r)
   }
   r.x=p.x;r.z=p.z;
   const n=Math.min(8,Math.ceil((t-r.t)*60-1e-8)),dt=n?(t-r.t)/n:0;
   for(let j=0;j<n;j++){
     r.t+=dt;
     for(let i=0;i<4;i++){
       const u=i&1?b:-b,v=i&2?l:-l,x=p.x+c*u+k*v,z=p.z-k*u+c*v;
       const wave=.33*Math.sin(.036*x+.026*z-1.07*r.t)+.14*Math.sin(.069*z-.043*x-1.57*r.t);
       const depth=(wave-r.y[i])/d.draft;
       r.v[i]=(r.v[i]+(engine?engine.impulse(depth,dt):9.81*depth*dt))*Math.exp(-1.65*dt);
       r.y[i]+=dt*r.v[i]
     }
   }
   r.t=t;
   const [a,f,g,h]=r.y;
   return {h:scale*(a+f+g+h)/4,roll:scale*(f+h-a-g)/(4*b),pitch:scale*(g+h-a-f)/(4*l)}
 }
 return {start,install,trim,get ready(){return !!engine},intersects:(...args)=>engine?.intersects(...args)}
})();
