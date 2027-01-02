// Positions in millimetre-like garment units, Y down. The model rotates in
// world space at its shoulder supports, leaving the free fabric with inertia.
window.JerseyCloth=(()=>{
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 function cloth(){
  const xyz=[],uv=[],faces=[],links=[],weight=[],parts=[];
  function edge(a,b,k){
   const x=a*3,y=b*3;
   links.push(x,y,Math.hypot(xyz[x]-xyz[y],xyz[x+1]-xyz[y+1],xyz[x+2]-xyz[y+2]),k);
  }
  // Cut two panels per tube, with shared positions and separate UVs at seams.
  function tube(side,n,m){
   const offset=weight.length, row=n+1, stride=row*(m+1);
   parts.push({offset,n,m,stride});
   for(let f=0;f<2;f++)for(let r=0;r<=m;r++)for(let c=0;c<=n;c++){
    const q=c/n*2-1,t=r/m,sign=f?-1:1;
    const h=Math.sin(q*Math.PI/2),arc=Math.cos(q*Math.PI/2);
    let x,y,z,tx,ty;
    if(!side){
     const w=99-10*Math.sin(t*Math.PI);
     x=w*h;
     // Round the shoulder line toward the top seam, leaving only the neck open.
     const shoulder=Math.abs(h),neck=clamp(1-shoulder/.46,0,1);
     const top=24+18*shoulder*shoulder+(f?4:38)*neck;
     y=top+(338-10*h*h-top)*t;
     z=sign*arc*(35+9*Math.sin(t*4)+t*6*Math.sin(q*14+t*3)+3*Math.sin(q*24+t));
     z*=Math.sqrt(1-Math.pow(1-clamp(r/4+Math.min(1,neck*3),0,1),2));
     tx=200+(w-3)*h;ty=y-1;
    }else{
     const a=h*side;
     const roll=1-Math.pow(1-Math.min(1,r/3),2);
     x=side*(94+61*t)+h*(24+4*roll+6*t);
     const crown=42+9*a+5*a*a;
     y=crown*(1-t)+(271-11*a)*t;
     z=sign*arc*(30-9*t+1.6*Math.sin(13*t+q*4))*Math.sqrt(roll);
     // Angular UVs preserve the badge's width across the outer meridian.
     const u=.5+(f?-1:1)*(q-side)*.25;
     tx=(side>0?200:0)+1+u*198;
     ty=361+358*t;
    }
    const i=weight.length;
    xyz.push(x,y-180,z);uv.push((side?tx:f?800-tx:tx)/800,ty/720);
    weight.push(r===0?0:1);
    if(c)edge(i,i-1,.98);
    if(r)edge(i,i-row,.99);
    if(c&&r){
     edge(i,i-row-1,.53);edge(i-1,i-row,.53);
     if((f+c+r)%2)faces.push(i-row-1,i-1,i,i-row-1,i,i-row);
     else faces.push(i-row-1,i-1,i-row,i-row,i-1,i);
     // Match winding across the two sides before smoothing normals.
     if(f)for(let h=faces.length-6;h<faces.length;h+=3){
      const v=faces[h];faces[h]=faces[h+1];faces[h+1]=v;
     }
    }
    if(c>=2)edge(i,i-2,.31);
    if(r>=2)edge(i,i-row*2,.32);
    if(f){
     if(!c||c===n)edge(i,i-stride,1);
     else edge(i,i-stride,.065);
    }
   }
  }
  tube(0,20,24);tube(-1,16,20);tube(1,16,20);
  // Stitch the sleeve caps to the torso along the upper armhole.
  for(let k=1;k<=2;k++){
   const s=parts[k],b=parts[0];
   for(let f=0;f<2;f++)for(let r=0;r<=7;r++){
    const a=s.offset+s.stride*f+r*17+(k===1?13:3);
    const i=b.stride*f+(r+1)*21+(k===1?4:16);
    edge(a,i,.8);edge(a,i+21,.55);
   }
  }
  const rest=new Float32Array(xyz),p=rest.slice(),prev=p.slice(),w=new Float32Array(weight),constraints=new Float32Array(links);
  const triangles=new Uint16Array(faces),norm=new Float32Array(p.length);
  let grip=null;
  function grab(x,y){
   let best=Infinity,idx=-1;
   for(let i=0;i<p.length;i+=3){
    if(!w[i/3])continue;
    const s=1100/(1100-p[i+2]),d=Math.hypot(x-p[i]*s,y-p[i+1]*s);
    if(d<20&&d-p[i+2]*.17<best){best=d-p[i+2]*.17;idx=i}
   }
   if(idx<0)return null;
   // Distribute the pull over a small patch instead of stretching a single triangle.
   const patch=[];
   for(let i=0;i<p.length;i+=3){
    if(!w[i/3])continue;
    const dx=p[i]-p[idx],dy=p[i+1]-p[idx+1],dz=p[i+2]-p[idx+2];
    const falloff=1-Math.hypot(dx,dy,dz)/34;
    if(falloff>0)patch.push({i,dx,dy,falloff});
   }
   grip={patch,x,y};
   return grip;
  }
  function step(angle,reset=false){
   const cs=Math.cos(angle),sn=Math.sin(angle);
   for(let i=0;i<p.length;i+=3){
    const x=rest[i]*cs+rest[i+2]*sn,z=rest[i+2]*cs-rest[i]*sn;
    // Fixed time step Verlet integration, gravity and elastic shape recovery.
    for(let j=0;j<3;j++){
     const a=i+j,v=p[a],target=j===0?x:j===1?rest[a]:z;
     if(reset||!w[i/3])p[a]=prev[a]=target;
     else{
      p[a]=v+.935*(v-prev[a])+(target-v)*.028+(j===1?.36:0);
      prev[a]=v;
     }
    }
   }
   if(reset)return;
   for(let iter=0;iter<4;iter++){
    for(let e=0;e<constraints.length;e+=4){
     const i=constraints[e],j=constraints[e+1],wi=w[i/3],wj=w[j/3];
     if(!(wi+wj))continue;
     const x=p[i]-p[j],y=p[i+1]-p[j+1],z=p[i+2]-p[j+2];
     const d=Math.sqrt(x*x+y*y+z*z);
     if(d<.00001)continue;
     const corr=(1-constraints[e+2]/d)*constraints[e+3]/(wi+wj),a=corr*wi,b=corr*wj;
     p[i]-=a*x;p[i+1]-=a*y;p[i+2]-=a*z;
     p[j]+=b*x;p[j+1]+=b*y;p[j+2]+=b*z;
    }
    if(grip)for(const {i,dx:ox,dy:oy,falloff} of grip.patch){
     const dx=grip.x+ox-p[i],dy=grip.y+oy-p[i+1];
     const k=falloff*Math.min(.45,3/Math.max(1,Math.hypot(dx,dy)));
     p[i]+=dx*k;p[i+1]+=dy*k;
    }
   }
   // Weld the panel boundaries after all bending and drag corrections.
   // The two copies retain separate texture coordinates at the underarm.
   for(const {offset,n,m,stride} of parts){
    for(let r=1;r<=m;r++)for(const c of [0,n]){
     const a=3*(offset+r*(n+1)+c),b=a+3*stride;
     for(let axis=0;axis<3;axis++)p[a+axis]=p[b+axis]=(p[a+axis]+p[b+axis])*.5;
    }
   }
  }
  function normals(){
   norm.fill(0);
   for(let k=0;k<triangles.length;k+=3){
    const a=triangles[k]*3,b=triangles[k+1]*3,c=triangles[k+2]*3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    for(let l=k;l<k+3;l++){
     const i=triangles[l]*3;norm[i]+=nx;norm[i+1]+=ny;norm[i+2]+=nz;
    }
   }
   // The two copies of the outer edge have distinct UVs but a common normal.
   for(const {offset,n,m,stride} of parts){
    for(let r=1;r<=m;r++)for(const c of [0,n]){
     const a=(offset+r*(n+1)+c)*3,b=a+stride*3;
     for(let d=0;d<3;d++)norm[a+d]=norm[b+d]=norm[a+d]+norm[b+d];
    }
   }
   return norm;
  }
  return {p,uv:new Float32Array(uv),triangles,step,normals,grab,release(){grip=null}};
 }
 function renderer(gl,mesh){
  const program=gl.createProgram();
  function shader(kind,src){
   const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 position,normal;
    attribute vec2 tex;
    varying vec2 uv;
    varying vec3 n;
    void main(){
      gl_Position=vec4(position.x/211.,-position.y/190.,-position.z/420.,1.-position.z/1100.);
      uv=tex;n=normalize(normal);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform sampler2D fabric;
    varying vec2 uv;
    varying vec3 n;
    void main(){
      vec3 N=normalize(n);
      if(N.z<0.)N=-N;
      vec3 L=normalize(vec3(-.46,-.68,.83));
      float diffuse=max(0.,dot(N,L));
      float rim=pow(1.-abs(N.z),3.);
      vec3 texel=texture2D(fabric,uv).rgb;
      float shine=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),18.);
      gl_FragColor=vec4(texel*(.54+.66*diffuse)+vec3(.07,.09,.12)*rim+.054*shine,1.);
    }`);
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("link");
  gl.useProgram(program);
  const buffers=[];
  function buffer(target){
   const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);return b;
  }
  function attr(name,size,data){
   const b=buffer(gl.ARRAY_BUFFER),loc=gl.getAttribLocation(program,name);
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
   return values=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferSubData(gl.ARRAY_BUFFER,0,values)};
  }
  const pos=attr("position",3,mesh.p),normal=attr("normal",3,mesh.normals());
  attr("tex",2,mesh.uv);
  buffer(gl.ELEMENT_ARRAY_BUFFER);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.triangles,gl.STATIC_DRAW);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.enable(gl.DEPTH_TEST);
  return {
   draw(){pos(mesh.p);normal(mesh.normals());gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,mesh.triangles.length,gl.UNSIGNED_SHORT,0)},
   update(img){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)},
   destroy(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteTexture(texture);gl.deleteProgram(program)}
  };
 }
 function mount(stage,spin,initial){
  const canvas=document.createElement("canvas");
  const scale=clamp(devicePixelRatio,1.25,2);
  canvas.width=Math.round(360*scale);canvas.height=Math.round(324*scale);
  canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;margin:auto;max-width:39dvh;filter:drop-shadow(0 8px 5px #0007);touch-action:none";
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true});
  if(!gl)return null;
  const mesh=cloth(),gpu=renderer(gl,mesh),dialog=stage.closest("dialog");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let alive=true,ready=false,frame=0,angle=initial,target=initial,t0=0,elapsed=0,remaining=0,version=0,timer;
  let drag=null;
  mesh.step(angle,true);
  function dispose(){
   if(!alive)return;
   alive=false;clearTimeout(timer);cancelAnimationFrame(frame);observer.disconnect();
   dialog.removeEventListener("close",dispose);
   canvas.remove();gpu.destroy();spin.style.visibility="";
   stage.removeAttribute("data-cloth");
   gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  const observer=new MutationObserver(()=>{if(!stage.isConnected||!dialog.open)dispose()});
  observer.observe(dialog,{childList:true,attributes:true,attributeFilter:["open"]});
  dialog.addEventListener("close",dispose,{once:true});
  canvas.addEventListener("webglcontextlost",dispose,{once:true});
  function tick(now){
   frame=0;
   if(!alive||!ready||!stage.isConnected)return;
   elapsed+=Math.min(50,now-t0);t0=now;
   while(elapsed>=1000/60){
    const diff=target-angle;
    angle+=clamp(diff,-.084,.084);
    mesh.step(angle);elapsed-=1000/60;remaining--;
   }
   gpu.draw();
   if(remaining>0||drag||Math.abs(target-angle)>.001)frame=requestAnimationFrame(tick);
  }
  function wake(){
   remaining=78;
   if(!frame&&alive&&ready){t0=performance.now()-17;frame=requestAnimationFrame(tick)}
  }
  const images=new Map();
  async function raster(svg){
   // SVG image documents cannot load remote pin photos. Embed approved catalogue pixels.
   const copy=svg.cloneNode(true);
   copy.querySelectorAll("[data-flat-shoulders]").forEach(el=>el.remove());
   copy.setAttribute("width","800");copy.setAttribute("height","720");
   await Promise.all([...copy.querySelectorAll("image")].map(async img=>{
    const url=img.getAttribute("href");
    if(!url||url.startsWith("data:"))return;
    if(!url.startsWith("/pinquest/club/catalog?image="))throw Error("Unexpected texture");
    if(!images.has(url))images.set(url,fetch(url).then(r=>{
     if(!r.ok)throw Error("Missing pin");return r.blob();
    }).then(blob=>new Promise((resolve,reject)=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
    })));
    img.setAttribute("href",await images.get(url));
   }));
   const pic=new Image();
   pic.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(copy));
   await pic.decode();return pic;
  }
  function paint(base,sleeves){
   if(!alive)return;
   const ticket=++version;clearTimeout(timer);
   timer=setTimeout(async()=>{
    try{
     const strip=document.createElementNS("http://www.w3.org/2000/svg","svg");
     strip.setAttribute("viewBox","0 0 400 360");
     strip.innerHTML=sleeves;
     const pics=await Promise.all([...spin.children,strip].map(raster));
     if(!alive||ticket!==version||!dialog.open)return;
     const atlas=document.createElement("canvas");atlas.width=1600;atlas.height=1440;
     const ctx=atlas.getContext("2d");ctx.fillStyle=base;ctx.fillRect(0,0,1600,1440);
     pics.forEach((pic,i)=>ctx.drawImage(pic,(i%2)*800,i===2?720:0,800,720));
     gpu.update(atlas);ready=true;stage.append(canvas);
     spin.style.visibility="hidden";stage.dataset.cloth="3d";wake();
    }catch(e){if(ticket===version)dispose()}
   },35);
  }
  function coord(e){
   const rect=canvas.getBoundingClientRect();
   return [(e.clientX-rect.left)/rect.width*422-211,(e.clientY-rect.top)/rect.height*380-190];
  }
  canvas.onpointerdown=e=>{
   if(!e.isPrimary)return;
   const [x,y]=coord(e),grip=mesh.grab(x,y);
   if(!grip)return;
   e.stopPropagation();canvas.setPointerCapture(e.pointerId);
   drag={x,y,grip,moved:false};wake();
  };
  canvas.onpointermove=e=>{
   if(!drag||!e.isPrimary)return;
   const [x,y]=coord(e);
   drag.moved ||= Math.hypot(x-drag.x,y-drag.y)>5;
   drag.grip.x=drag.x+clamp(x-drag.x,-65,65);
   drag.grip.y=drag.y+clamp(y-drag.y,-65,65);
  };
  canvas.onpointerup=canvas.onpointercancel=e=>{
   if(!drag||!e.isPrimary)return;
   e.stopPropagation();
   const tap=!drag.moved&&e.type==="pointerup";
   drag=null;mesh.release();wake();
   if(tap)stage.parentNode.querySelector('.jsSides button[aria-pressed="false"]')?.click();
  };
  return {paint,rotate(rad){
   target=rad;
   if(reduced){angle=target;mesh.step(angle,true)}
   wake();
  }};
 }
 return {mount};
})();
