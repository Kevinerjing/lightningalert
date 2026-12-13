// Inspect the uncommitted edit with the same mesh and renderer used in flight.
// Keep the candidate board private so Cancel never has to restore game state.
globalThis.BodyPreview=(()=>{
 'use strict';
 let canvas,slate,renderer,model,pending,frame,drag,yaw,pitch;
 function paint(){
   frame=0;
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   const d=Math.min(window.devicePixelRatio||1,2,Math.sqrt(500000/(w*h)));
   if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
     canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
   }
   const g=canvas.getContext('2d');
   g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
   g.clearRect(0,0,w,h);
   if(!model?.v.length)return;

   // Fit the projected edges, including tall fins and asymmetric wingtips.
   const m=basis(yaw,pitch),v=model.v;
   let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
   for(let i=0;i<v.length;i+=6){
     const x=v[i],y=v[i+1],z=v[i+2],k=78/(78+m[6]*x+m[7]*y+m[8]*z);
     const u=k*(m[0]*x+m[1]*y+m[2]*z),s=-k*(m[3]*x+m[4]*y+m[5]*z);
     l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,s);b=Math.max(b,s)
   }
   const scale=Math.min(.9*w/(r-l),.88*h/(b-t),Math.min(w,h)/13);
   renderer.render(g,model,(w-(l+r)*scale)/2,(h-(t+b)*scale)/2,24*scale,m,0,
     false,true,{dpr:d,moving:!!drag,view:basis(yaw-.85,pitch*.6)})
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
 function attach(target){
   canvas=target;yaw=1.04;pitch=-.63;
   renderer=new PlaneRenderer();
   slate=document.createElement('canvas');slate.width=1440;slate.height=1000;
   slate.getContext('2d').scale(2,2);
   canvas.onpointerdown=e=>{
     if(drag||e.button!==0||!model)return;
     e.preventDefault();canvas.setPointerCapture(e.pointerId);
     drag={id:e.pointerId,x:e.clientX,y:e.clientY}
   };
   canvas.onpointermove=e=>{
     if(e.pointerId!==drag?.id)return;
     yaw-=(e.clientX-drag.x)*Math.PI/Math.max(64,canvas.clientWidth*.72);
     pitch=clamp(pitch+(e.clientY-drag.y)*Math.PI/Math.max(64,canvas.clientHeight),-Math.PI/2,Math.PI/2);
     drag.x=e.clientX;drag.y=e.clientY;schedule()
   };
   canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
     if(e.pointerId===drag?.id){drag=null;schedule()}
   }
 }
 function show(target,profile,list=visibleActions()){
   if(canvas!==target){close();attach(target)}
   clearTimeout(pending);
   if(!profile||!canvas.clientWidth||!canvas.clientHeight){
     model=null;schedule();return
   }
   // Wait for a pause in pencil movement. Rotating the view only redraws
   // the cached mesh, without rebuilding a texture or replaying strokes.
   pending=setTimeout(()=>{
     const draft=list.concat(profile),g=slate.getContext('2d');
     g.clearRect(0,0,720,500);paintDesign(g,draft);
     const bp=analyze(draft,draft[0]?.t==='starter',slate);
     model=bp?makePlane(112,read('polished',true)!==false,draft,bp):null;
     schedule()
   },model?115:30)
 }
 function close(){
   if(!canvas)return;
   clearTimeout(pending);cancelAnimationFrame(frame);frame=0;
   canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=
     canvas.onpointercancel=canvas.onlostpointercapture=null;
   if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
   canvas.width=canvas.height=1;
   canvas=slate=renderer=model=drag=null
 }
 return {show,close}
})();
