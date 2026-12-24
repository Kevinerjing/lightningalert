// Cinematic is strictly a local presentation layer. No simulation clocks,
// network snapshots, collision heights or game RNG are written here.
globalThis.CinematicOcean=(()=>{
 'use strict';
 const canvas=()=>document.createElement('canvas');
 const data=new Float32Array(20);
 let enabled=false,renderer,started=false,last=0,slow=0,budget=0,tracks=new WeakMap();
 // Shared arithmetic for WGSL and GLSL ES. Rays are in the unrolled camera
 // frame. The renderer below supplies the texture lookups and entry points.
 const surface=`
 float t=A.w;
 float eye=A.y;
 vec2 screen=vec2((uv.x*2.0-1.0)*B.x,mix(B.y,B.z,uv.y));
 float depth=eye/max(screen.y*C.y-C.x,0.0001);
 float flatZ=depth*(C.y+screen.y*C.x);
 vec2 ray=vec2(C.w*screen.x*depth+C.z*flatZ,C.w*flatZ-C.z*screen.x*depth);
 vec2 p=A.xz+ray;
 vec3 look=normalize(vec3(-ray.x,eye,-ray.y));
 float drift=sampleMap(p/525.0+vec2(0.,t*0.003)).g;
 float chop=sin(dot(p,vec2(0.18,-0.24))+drift*1.5+1.71*t)+0.6*sin(dot(p,vec2(0.38,0.16))+drift*2.4-2.02*t);
 vec2 q=p+vec2(chop*0.46,chop*0.28);
 vec2 swell=sampleMap(q/286.0+vec2(t*0.013,-t*0.019)).gb-vec2(0.5);
 vec2 mid=sampleMap(q.yx/81.0-vec2(t*0.024,t*0.017)).bg-vec2(0.5);
 vec2 fine=sampleMap(q/22.0+vec2(t*0.037,t*0.043)).gb-vec2(0.5);
 float detail=1.0-smoothstep(35.0,410.0,depth);
 vec2 slope=(swell*0.31+mid*(0.12+detail*0.18)+fine*detail*0.25+vec2(0.015,-0.022)*chop)*(1.0-0.7*smoothstep(85.0,650.0,depth));
 vec3 n=normalize(vec3(slope.x,1.0,slope.y));
 vec3 refl=reflect(-look,n);
 float fres=0.035+0.91*pow(1.0-clamp(dot(look,n),0.0,1.0),4.5);
 float h=bed(p);
 float shallow=smoothstep(-24.0,-0.6,h);
 vec2 refractP=p+slope*min(11.0,abs(h))+ray*(min(13.0,abs(h))/max(length(ray),1.0))*0.62;
 float gravel=sampleMap(refractP/21.0).a;
 float ripple=abs(mid.y+swell.x*0.8+fine.y*0.5);
 float lens=1.0-smoothstep(0.0,0.064,ripple);
 vec3 sand=mix(vec3(0.035,0.29,0.31),vec3(0.65,0.73,0.50),smoothstep(-8.0,0.0,bed(refractP)));
 vec3 bottom=sand*(0.65+gravel*0.58+lens*0.25);
 vec3 sea=mix(vec3(0.014,0.16,0.226),bottom,shallow);
 float skyY=clamp(abs(refl.y)*2.3,0.0,1.0);
 vec3 sky=mix(vec3(0.82,0.83,0.82),vec3(0.22,0.46,0.69),skyY);
 float cloud=sampleMap(refl.xz/(abs(refl.y)+0.18)*0.065+vec2(t*0.002,0.0)).a;
 float shade=sampleMap(p/940.0+vec2(t*0.003,0.0)).a;
 float ridge=max(bed(p+refl.xz*31.0)-abs(refl.y)*31.0,bed(p+refl.xz*86.0)-abs(refl.y)*86.0);
 vec3 env=mix(sky+vec3(cloud*0.07),vec3(0.045,0.135,0.11),smoothstep(-1.0,4.0,ridge));
 vec3 base=mix(sea*(0.91+0.18*shade),env,fres);
 vec3 color=mix(base,base*vec3(0.30,0.53,0.76),D.w);
 float alignment=max(0.0,dot(refl,D.xyz));
 float spec=pow(alignment,44.0)*0.22+pow(alignment,640.0)*0.65+pow(alignment,1850.0)*1.8;
 vec3 light=mix(vec3(1.0,0.79,0.52),vec3(0.23,0.57,0.83),D.w);
 float edge=abs(h+1.6+0.9*chop+sin(h*2.1+t*1.7));
 float foam=(1.0-smoothstep(0.0,2.15,edge))*smoothstep(0.13,0.76,gravel+ripple);
 float haze=smoothstep(0.12,1.0,depth/B.w);
 float whitecap=smoothstep(1.02,1.42,chop+0.55*swell.x)*smoothstep(0.10,0.36,ripple)*(1.0-smoothstep(80.0,520.0,depth));
 float caustic=lens*shallow*(1.0-haze)*(1.0-D.w);
 vec3 scatter=vec3(0.04,0.29,0.31)*(0.54+0.32*chop)*detail+vec3(0.26,0.39,0.31)*caustic;
 vec3 lit=mix(color+E.x*scatter+light*spec*(1.0-smoothstep(0.0,3.0,ridge)),vec3(0.93,0.99,1.0),max(foam*0.85,E.x*whitecap*(0.68-0.41*D.w)));
 float alpha=1.0-smoothstep(0.52,1.0,depth/B.w);
 return vec4(mix(lit,sky*0.75,haze*0.32),alpha);
 `;
 const vs=`#version 300 es
 out vec2 uv;
 void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
 const fs=`#version 300 es
 precision highp float;
 uniform vec4 A,B,C,D,E;
 uniform sampler2D field;
 in vec2 uv;
 out vec4 pixel;
 vec4 sampleMap(vec2 p){return texture(field,p);}
 float bed(vec2 p){return max(abs(p.x),abs(p.y))>1662.0?-90.0:sampleMap(p/3328.0+vec2(0.50048828125)).r*160.0-96.0;}
 vec4 ocean(){`+surface+`}
 void main(){pixel=ocean();}`;
 const wgsl=`
 struct Params {a:vec4f,b:vec4f,c:vec4f,d:vec4f,e:vec4f}
 @group(0) @binding(0) var<uniform> params:Params;
 @group(0) @binding(1) var field:texture_2d<f32>;
 @group(0) @binding(2) var wrap:sampler;
 fn sampleMap(p:vec2f)->vec4f{return textureSampleLevel(field,wrap,p,0.0);}
 fn bed(p:vec2f)->f32{return select(sampleMap(p/3328.0+vec2f(0.50048828125)).r*160.0-96.0,-90.0,max(abs(p.x),abs(p.y))>1662.0);}
 struct Vertex { @builtin(position) pos:vec4f, @location(0) uv:vec2f }
 @vertex fn vertex(@builtin(vertex_index) i:u32)->Vertex{
   let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
   return Vertex(vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.),uv);
 }
 @fragment fn fragment(@location(0) uv:vec2f)->@location(0) vec4f{
 let A=params.a;let B=params.b;let C=params.c;let D=params.d;let E=params.e;
 `+surface.replace(/\b(float|vec[234]) (\w+)=/g,'let $2=').replace(/vec([234])\(/g,'vec$1f(').replace('return vec4f(mix(lit,sky*0.75,haze*0.32),alpha)','return vec4f(mix(lit,sky*0.75,haze*0.32)*alpha,alpha)')+'}';
 function atlas(){
   const {bed,size}=drawCoast.chart(),bytes=new Uint8Array(size*size*4);
   // Periodic, anisotropic wave spectrum. Store the two signed derivatives
   // separately from the height field and a rough seabed grain channel.
   const tile=new Float32Array(256*256);
   let seed=7411;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let k=0;k<64;k++){
     const x=Math.round(rand()*21-10)*Math.PI/128,y=Math.round(rand()*52-26)*Math.PI/128;
     const phase=rand()*6.28;
     for(let j=0;j<256;j++)for(let i=0;i<256;i++)tile[i+256*j]+=Math.sin(x*i+y*j+phase)*.17
   }
   const byte=v=>Math.min(255,Math.max(0,Math.round(v)));
   for(let k=0;k<bed.length;k++){
     const i=k&255,j=k>>10&255,m=j*256+i;
     bytes[k*4]=byte((bed[k]+96)*255/160);
     bytes[k*4+1]=byte(128+147*(tile[j*256+(i+1&255)]-tile[m]));
     bytes[k*4+2]=byte(128+106*(tile[(m+256)&65535]-tile[m]));
     bytes[k*4+3]=byte(128+tile[m]*46+53*(rand()-.5))
   }
   return bytes
 }
 function webgl(){
   const el=canvas(),gl=el.getContext('webgl2',{antialias:false,depth:false,premultipliedAlpha:false});
   if(!gl||!gl.createShader)return;
   const program=gl.createProgram();
   for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader)
   }
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);
   const uniforms=['A','B','C','D','E'].map(k=>gl.getUniformLocation(program,k));
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas());
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   return {el,name:'WebGL 2',render(){
     if(gl.isContextLost())throw Error('Lost water context');
     gl.viewport(0,0,el.width,el.height);
     uniforms.forEach((u,i)=>gl.uniform4fv(u,data,i*4,4));gl.drawArrays(gl.TRIANGLES,0,3)
   }}
 }
 async function webgpu(){
   const adapter=await navigator.gpu.requestAdapter();
   if(!adapter)return;
   const device=await adapter.requestDevice(),el=canvas(),ctx=el.getContext('webgpu'),format=navigator.gpu.getPreferredCanvasFormat();
   const module=device.createShaderModule({code:wgsl});
   const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'fragment',targets:[{format}]}});
   ctx.configure({device,format,alphaMode:'premultiplied'});
   const tex=device.createTexture({size:[1024,1024],format:'rgba8unorm',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
   device.queue.writeTexture({texture:tex},atlas(),{bytesPerRow:4096},[1024,1024]);
   const buffer=device.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
   const sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',magFilter:'linear',minFilter:'linear'});
   const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}},{binding:1,resource:tex.createView()},{binding:2,resource:sampler}]});
   let lost=false;
   device.lost.then(()=>lost=true);
   device.addEventListener('uncapturederror',()=>lost=true);
   return {name:'WebGPU',el,render(){
     if(lost)throw Error('Lost water device');
     device.queue.writeBuffer(buffer,0,data);
     const enc=device.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}]});
     pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.draw(3);pass.end();device.queue.submit([enc.finish()])
   }}
 }
 function fallback(){try{renderer=webgl()}catch{renderer=null}}
 function init(){
   started=true;
   if(globalThis.navigator?.gpu)webgpu().then(r=>{if(r)renderer=r;else fallback()}).catch(fallback);
   else fallback()
 }
 function draw(g,cam,X,Y,t,id,sun){
   if(!started)init();
   if(!renderer)return false;
   const sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch),eye=Math.max(1,cam.y),fog=(id?895:1410)+eye*(id?1.76:2.45);
   const top=Math.max(-Y,cam.f*(sp+eye/fog)/cp);
   if(top>=Y-1)return true;
   const now=performance.now(),dt=now-last;last=now;
   slow=Math.max(0,slow+(dt>24&&dt<100?2:-1));
   if(slow>18){budget=Math.min(2,budget+1);slow=0}
   const el=renderer.el,w=[1280,960,704][budget],h=[640,480,352][budget];
   if(el.width!==w||el.height!==h){el.width=w;el.height=h}
   data.set([cam.x,eye,cam.z,t,X/cam.f,top/cam.f,Y/cam.f,fog,sp,cp,Math.sin(cam.yaw),Math.cos(cam.yaw),...sun,id,+aaa]);
   try{renderer.render();g.drawImage(el,-X,top,X*2,Y-top);return true}
   catch{if(renderer.name==='WebGPU')fallback();else renderer=null;return false}
 }
 // Feathered froth stamps have independent patterns for each trail sample.
 const sprites=[];
 function froth(index){
   if(sprites[index])return sprites[index];
   const el=canvas();el.width=96;el.height=96;
   const g=el.getContext('2d'),im=g.createImageData(96,96);
   let seed=index*541+17;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let y=0;y<96;y++)for(let x=0;x<96;x++){
     const u=(x-48)/48,v=(y-48)/48,k=(x+y*96)*4;
     const a=u+.11*Math.sin(9*v+index)+.08*Math.sin(15*v+index*4);
     const falloff=Math.max(0,1-a*a-v*v);
     const cellular=Math.abs(Math.sin(17*a+Math.cos(v*11))+Math.sin(v*24+index+Math.cos(a*18)));
     im.data.set([207,249,248,255*falloff*falloff*(.14+rand()*.8+.7*Math.max(0,1-4*cellular))],k)
   }
   g.putImageData(im,0,0);
   return sprites[index]=el
 }
 // Extract highlights on a small buffer per pass, before HUD composition.
 // Each split-screen camera overwrites the entire buffer before sampling it.
 let aaa=false,bloom,blurPass;
 function glow(g,w,h){
   if(!w||!h)return;
   const scale=Math.min(1/4,384/w,256/h);
   const x=Math.max(1,Math.round(w*scale)),y=Math.max(1,Math.round(h*scale));
   if(!bloom)bloom=canvas().getContext('2d');
   if(!bloom||!('filter' in bloom))return;
   const tile=bloom.canvas;
   if(tile.width!==x||tile.height!==y){tile.width=x;tile.height=y}
   if(!blurPass)blurPass=canvas().getContext('2d');
   if(!blurPass)return;
   const soft=blurPass.canvas;
   if(soft.width!==x||soft.height!==y){soft.width=x;soft.height=y}
   bloom.filter='brightness(60%) contrast(600%)';
   bloom.drawImage(g.canvas,0,0,x,y);
   bloom.filter='none';
   g.save();
   g.globalCompositeOperation='screen';
   for(const [radius,strength] of [[2,.25],[8,.14]]){
     blurPass.clearRect(0,0,x,y);
     blurPass.filter='blur('+radius+'px)';blurPass.drawImage(tile,0,0);
     g.globalAlpha=strength;g.drawImage(soft,0,0,w,h)
   }
   g.restore()
 }
 function grade(g,w,h,id){
   if(aaa)glow(g,w,h);
   const tone=g.createLinearGradient(0,0,0,h);
   tone.addColorStop(0,id?'#6a89ff12':'#ffb75812');
   tone.addColorStop(.56,'#ffeacc00');
   tone.addColorStop(1,id?'#071b431c':'#00667515');
   g.fillStyle=tone;g.fillRect(0,0,w,h)
 }
 // Render before shore depth compositing so distant wakes never cover islands.
 function wakes(g,cam,t,fleet,X,Y){
   if(!fleet)return;
   const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch);
   function point(x,y,z){
     const dx=x-cam.x,dz=z-cam.z,forward=dx*sy+dz*cy,dy=y-cam.y,d=forward*cp+dy*sp;
     if(d<3)return;
     const k=cam.f/d,u=(dx*cy-dz*sy)*k,v=(forward*sp-dy*cp)*k;
     if(Math.abs(u)<X+70&&Math.abs(v)<Y+70)return [u,v,k]
   }
   g.save();
   for(const s of [...fleet.ships,...(fleet.subs||[])]){
     if(s.hp<=0||s.sub&&s.y< -3.5){tracks.delete(s);continue}
     const a=s.sub?s:NavalFleet.pos(s,t),range=Math.hypot(a.x-cam.x,a.z-cam.z,cam.y);
     if(range>560)continue;
     const dim=s.sub?{width:8,length:54}:NavalFleet.types[s.type];
     const speed=s.speed??.3,strength=Math.min(1,Math.abs(speed)/21),dir=speed<0?-1:1;
     const dx=Math.sin(s.yaw)*dir,dz=Math.cos(s.yaw)*dir,L=dim.length*.46,R=dim.width*.38;
     let path=tracks.get(s);
     const x=a.x-dx*L,z=a.z-dz*L;
     if(!path||path.length&&(path[0].t>t||Math.hypot(path[0].x-x,path[0].z-z)>36))tracks.set(s,path=[]);
     if(strength>.04&&(!path.length||t-path[0].t>=.12))path.unshift({x,z,t,dx,dz,strength});
     while(path.length&&(t-path.at(-1).t>5||path.length>42))path.pop();
     g.fillStyle='#d6ffff';
     for(let i=0;i<path.length;i++){
       const b=path[i],age=t-b.t,r=R+age*(2.3+b.strength*3),fade=(1-age/5)**2*b.strength;
       for(const side of [-1,1]){
         const off=side*(r+.65*Math.sin(i*13+age*2)),p=point(b.x+off*b.dz,.12,b.z-off*b.dx);
         if(!p)continue;
         const w=Math.min(145,p[2]*(3.5+age*1.75)),h=Math.max(.7,w*Math.min(.96,cam.y*p[2]/cam.f+.08));
         g.globalAlpha=fade*.93;
         g.drawImage(froth(Math.floor(b.t*13)&7),p[0]-w,p[1]-h,w*2,h*2)
       }
     }
     if(range>330||strength<.05)continue;
     for(let i=0;i<64;i++){
       const age=(i*.618+t*1.56)%1,side=i%2?1:-1,r=side*R*(.43+1.26*age),l=L*(.95-.46*age);
       const p=point(a.x+dx*l+dz*r,.15+age*(1-age)*strength*(5+4*Math.sin(i*5)),a.z+dz*l-dx*r);
       if(!p)continue;
       const size=Math.min(8,.55+p[2]*.12);
       g.globalAlpha=(1-age)*strength*.85;g.fillRect(p[0],p[1],size,size)
     }
   }
   g.restore()
 }
 function underwater(g,w,h,t,depth,cam){
   g.save();
   const strength=Math.exp(-depth/32);
   const glow=g.createLinearGradient(0,0,0,h*.92);
   glow.addColorStop(0,'#aeffefaa');glow.addColorStop(1,'#37e2f500');g.fillStyle=glow;
   for(let i=0;i<17;i++){
     const x=w*((i*.618+cam.yaw*.16+2)%1.5-.25+.016*Math.sin(.51*t+i));
     const spread=w*(.01+.045*(1+Math.cos(i*12.3)));
     g.globalAlpha=strength*(.06+.06*Math.sin(t*.48+i*3));
     g.beginPath();g.moveTo(x,0);g.lineTo(x+spread,0);g.lineTo(x+spread*2-w*.29,h);g.lineTo(x-w*.29,h);g.fill()
   }
   g.fillStyle='#bcfff6';
   for(let i=0;i<75;i++){
     const y=1-(i*.618+t*(.021+.009*Math.cos(i)))%1;
     g.globalAlpha=(.09+.21*strength)*Math.sin(y*Math.PI);
     g.beginPath();g.arc(w*(.5+.51*Math.sin(i*54.72)+.009*Math.sin(i+t)),h*y,.4+i%5*.23,0,6.284);g.fill()
   }
   g.restore()
 }
 function shore(g,cam,point,show,id){
   if(cam.y>240)return;
   const rows=[],step=13;
   for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
     const u=Math.floor(cam.x/step)+i,v=Math.floor(cam.z/step)+j;
     const seed=Math.sin(u*57.23+v*43.73),x=u*step+seed*4,z=v*step+Math.cos(u*32+v*78)*5;
     const y=drawCoast.seabed(x,z);
     if(y<.4||y>35)continue;
     const p=point(x,y,z);
     if(!show(p,210))continue;
     rows.push({p,y,seed})
   }
   rows.sort((a,b)=>b.p[2]-a.p[2]);
   for(const {p:[x,y,d,k],y:level,seed} of rows){
     g.globalAlpha=Math.min(.92,(210-d)/45);
     const tree=level>4&&seed>-.42,h=k*(tree?4.4+seed*2:1.1+seed*.45);
     if(tree){
       g.fillStyle=id?'#102637':'#183633';g.fillRect(x-k*.15,y-h,k*.3,h);
       for(let i=0;i<3;i++){
         g.fillStyle=i===0?(id?'#173145':'#203e34'):i===1?(id?'#20405a':'#375c3b'):(id?'#38516a':'#69804a');
         g.beginPath();g.ellipse(x-i*h*.065,y-h*(.54+i*.16),h*(.43-i*.07),h*.31,seed,0,6.284);g.fill()
       }
     }else{
       g.fillStyle=id?'#384354':'#655e52';g.beginPath();g.ellipse(x,y,h*1.4,h,seed*.3,0,6.284);g.fill();
       g.fillStyle=id?'#788498':'#b6a284';g.beginPath();g.ellipse(x-.35*h,y-.5*h,h*.84,h*.32,seed*.3,0,6.284);g.fill()
     }
   }
   g.globalAlpha=1
 }
 return {get aaa(){return aaa},set aaa(v){aaa=!!v;if(!aaa)bloom=blurPass=null},get enabled(){return enabled},set enabled(v){enabled=!!v;if(!enabled){tracks=new WeakMap();slow=budget=0}},
   grade,get backend(){return renderer?.name||'Canvas'},draw,wakes,underwater,shore}
})();
