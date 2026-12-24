// Cinematic is strictly a local presentation layer. No simulation clocks,
// network snapshots, collision heights or game RNG are written here.
globalThis.CinematicOcean=(()=>{
 'use strict';
 const canvas=()=>document.createElement('canvas');
 const data=new Float32Array(20);
 let enabled=false,renderer,started=false,last=0,slow=0,budget=0,tracks=new WeakMap();
 // Shared arithmetic for WGSL and GLSL ES. Rays are in the unrolled camera
 // frame. The renderer below supplies the texture lookups and entry points.
 // Four groups of deep-water waves. Pack four phases into each vector so
 // both backends share the same directions, dispersion and phase offsets.
 // Entries are wavelength (metres), bearing (degrees), amplitude and phase.
 const spectrum=[
   [[67,11,.192,3.1],[47,39,.158,.7],[36,-16,.107,1.7],[30,61,.084,5.3]],
   [[23,26,.081,2.3],[19,-39,.059,4.6],[15,7,.054,.3],[12.6,68,.041,3.9]],
   [[10.4,-12,.033,5.1],[8.2,45,.03,1.4],[6.7,3,.026,4.8],[5.3,-53,.017,2.2]],
   [[4.45,83,.014,3.8],[3.73,19,.013,.9],[2.85,-27,.011,5.7],[2.21,41,.009,2.9]]
 ];
 function band(i,coord,label){
   const values=spectrum[i].map(([length,bearing,height,offset])=>{
     const k=2*Math.PI/length,angle=bearing*Math.PI/180;
     return [k*Math.sin(angle),k*Math.cos(angle),Math.sqrt(9.81*k),height,offset]
   });
   const v=j=>'vec4('+values.map(row=>row[j].toFixed(7)).join(',')+')';
   const a=label+i;
   return 'vec4 '+a+'='+v(0)+'*'+coord+'.x+'+v(1)+'*'+coord+'.y-'+v(2)+'*t+'+v(4)+';\n'+
     'float h'+a+'=dot(sin('+a+'),'+v(3)+');\n'+
     (label==='pre'?'':'vec4 d'+a+'=cos('+a+')*'+v(3)+';\nvec2 grad'+i+'=vec2(dot(d'+a+','+v(0)+'),dot(d'+a+','+v(1)+'));\n')
 }
 const surface=`
 float t=A.w;
 float eye=A.y;
 vec2 screen=vec2((uv.x*2.0-1.0)*B.x,mix(B.y,B.z,uv.y));
 float depth=eye/max(screen.y*C.y-C.x,0.0001);
 float flatZ=depth*(C.y+screen.y*C.x);
 vec2 ray=vec2(C.w*screen.x*depth+C.z*flatZ,C.w*flatZ-C.z*screen.x*depth);
 vec2 p=A.xz+ray;
 vec3 look=normalize(vec3(-ray.x,eye,-ray.y));
 if(E.x>0.5){
   float incidence=clamp(eye/depth,0.001,1.0);
   float nearFactor=1.0-smoothstep(90.0,740.0,depth);
   // Approximate the ray intersection with the broad swell first. At
   // grazing angles, fade displacement to keep the horizon continuous.
   ${band(0,'p','pre')}${band(1,'p','pre')}
   float lift=(hpre0+hpre1)*smoothstep(0.028,0.24,incidence);
   vec2 atSea=p-ray*(lift/max(eye,2.4));
   float shoreDepth=bed(atSea);
   float shoal=smoothstep(-19.0,-0.8,shoreDepth);
   vec2 low=sampleMap(atSea/3100.0-vec2(0.00064,0.0011)*t).gb-vec2(0.5);
   vec2 oblique=vec2(0.8*atSea.x+0.6*atSea.y,0.8*atSea.y-0.6*atSea.x);
   vec2 flow=sampleMap(oblique/1730.0-vec2(0.0017,0.00043)*t).bg-vec2(0.5);
   float gust=smoothstep(-0.23,0.23,low.x+flow.y*0.7);
   vec2 warp=atSea+low*0.92+flow*0.54;
   ${spectrum.map((_,i)=>band(i,i<2?'atSea':'warp','sea')).join('')}
   float clarity=smoothstep(0.02,0.19,incidence)*nearFactor;
   float height=(hsea0+hsea1)*1.52+hsea2*2.8+hsea3*3.7;
   float crest=clamp(height,-1.0,1.0);
   vec2 longWave=grad0+grad1+grad2*(0.53+0.47*nearFactor)+grad3*nearFactor;
   vec2 seaMid=sampleMap(warp/534.0-vec2(0.003,0.007)*t).gb-vec2(0.5);
   vec2 chopUV=vec2(0.61*warp.x-0.7924*warp.y,0.7924*warp.x+0.61*warp.y);
   vec2 chopSlope=sampleMap(chopUV/178.0-vec2(-0.006,0.013)*t).gb-vec2(0.5);
   vec2 shortWave=vec2(0.61*chopSlope.x+0.7924*chopSlope.y,0.61*chopSlope.y-0.7924*chopSlope.x);
   vec2 capillary=sampleMap(warp/61.7-vec2(0.009,0.027)*t).gb-vec2(0.5);
   float roughness=0.58+0.59*gust+0.17*crest;
   vec2 textureWave=seaMid*0.15+shortWave*(0.055+0.125*clarity)+capillary*0.113*clarity;
   vec2 normalXZ=(-longWave*(0.83+0.22*crest)+textureWave*roughness)*(0.43+0.57*nearFactor);
   vec3 normalSea=normalize(vec3(normalXZ.x,1.0,normalXZ.y));
   vec3 reflection=reflect(-look,normalSea);
   float falloff=pow(1.0-clamp(dot(normalSea,look),0.0,1.0),4.4);
   float sunSide=max(0.0,dot(normalize(reflection.xz+vec2(0.0001)),normalize(D.xz)));
   float sunDot=clamp(dot(reflection,D.xyz),0.0,1.0);
   vec3 horizon=mix(vec3(0.58,0.64,0.68),vec3(0.99,0.72,0.49),pow(sunSide,7.0));
   vec3 air=mix(horizon,vec3(0.19,0.35,0.49),smoothstep(0.0,0.65,abs(reflection.y)));
   float rise=max(0.0,reflection.y);
   float coverA=max(bed(atSea+reflection.xz*22.0)-rise*22.0,bed(atSea+reflection.xz*62.0)-rise*62.0);
   float coverB=max(bed(atSea+reflection.xz*127.0)-rise*127.0,bed(atSea+reflection.xz*205.0)-rise*205.0);
   float shadow=smoothstep(0.0,5.0,max(coverA,coverB));
   vec3 reflectedSky=mix(air,vec3(0.09,0.145,0.14),shadow);
   vec3 deep=mix(vec3(0.019,0.118,0.171),vec3(0.045,0.238,0.26),0.42+0.32*crest+low.y*0.25+0.1*gust+seaMid.y*0.32);
   vec3 reef=mix(vec3(0.05,0.34,0.34),vec3(0.36,0.56,0.47),smoothstep(-5.8,0.0,shoreDepth+low.y));
   vec3 body=mix(deep,reef,shoal);
   vec3 water=mix(body,reflectedSky,0.095+0.8*falloff);
   float glitter=0.115*pow(sunDot,42.0)+0.39*pow(sunDot,460.0)+1.4*pow(sunDot,2120.0);
   vec3 day=water+vec3(1.0,0.79,0.51)*glitter*(1.0-shadow);
   vec3 moon=water*vec3(0.18,0.38,0.62)+vec3(0.24,0.54,0.80)*glitter*(1.0-shadow);
   float breakup=sampleMap(warp/215.0-vec2(0.006,0.011)*t).a;
   float wash=abs(shoreDepth+1.8+1.65*height+low.y*2.3+seaMid.y*1.6);
   float surf=(1.0-smoothstep(0.0,2.6,wash))*smoothstep(0.16,0.76,breakup+0.25*shortWave.y);
   // White water occurs in broken streaks along the steep, windward
   // shoulder. Use two advected scales to tear holes through broad crests.
   vec2 foamUV=chopUV+seaMid*0.52+shortWave*0.21;
   float froth=sampleMap(foamUV/49.0-vec2(-0.021,0.043)*t).a;
   float lace=smoothstep(0.41,0.72,0.42*breakup+0.58*froth+shortWave.x*0.42);
   float lip=height+seaMid.y*0.68+gust*0.18+dot(longWave,vec2(0.9,1.85));
   float spindrift=smoothstep(0.64,1.09,lip)*lace*nearFactor;
   vec3 bubbles=mix(vec3(0.84,0.9,0.87),vec3(0.31,0.52,0.62),D.w);
   vec3 finish=mix(mix(day,moon,D.w),bubbles,max(surf*0.91,spindrift*0.66));
   float veil=smoothstep(0.19,1.0,depth/B.w);
   vec3 waterRGB=mix(finish,mix(horizon,vec3(0.12,0.26,0.4),D.w),veil*0.58);
   float opacity=1.0-smoothstep(0.52,1.0,depth/B.w);
   return vec4(waterRGB,opacity);
 }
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
 `+surface.replace(/\b(float|vec[234]) (\w+)=/g,'let $2=').replace(/vec([234])\(/g,'vec$1f(').replace('return vec4f(waterRGB,opacity)','return vec4f(waterRGB*opacity,opacity)').replace('return vec4f(mix(lit,sky*0.75,haze*0.32),alpha)','return vec4f(mix(lit,sky*0.75,haze*0.32)*alpha,alpha)')+'}';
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
 // Branch and needle silhouettes are baked once per variant, never per frame.
 const grove=new Map();
 function specimen(style,night){
   const key=style+(night?16:0);
   if(grove.has(key))return grove.get(key);
   const tile=canvas();tile.width=256;tile.height=320;
   const c=tile.getContext('2d');
   let state=174+style*931;
   const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
   const evergreen=style<7;
   const leaves=night?['#091924','#102a38','#163944','#284958','#476878','#7990a1']:
     evergreen?['#0d231f','#132f26','#214434','#345538','#567146','#909452']:
     ['#122921','#243d25','#38572e','#4b7136','#789143','#b7ad56'];
   function twig(x,y,u,v,size,color){
     c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
   }
   const bark=night?'#182328':'#49392c';
   c.lineCap='round';
   const lean=(rand()-.5)*20;
   const trunk=y=>128+lean*(305-y)/300+Math.sin(y*.054+style)*1.3;
   for(let y=305;y>28;y-=5){
     twig(trunk(y),y,trunk(y-5),y-5,y*.034,bark);
     twig(trunk(y)-y*.012,y,trunk(y-5)-y*.012,y-5,y*.008,night?'#394450':'#927051')
   }
   if(evergreen){
     const width=57+rand()*41;
     for(let j=0;j<39;j++){
       const y=234-j*5.55,x=trunk(y);
       for(const side of [-1,1]){
         const length=side*width*Math.pow(y/235,.85)*(.5+rand()*.62);
         const bend=rand()*15+Math.abs(length)*.25;
         twig(x,y,x+length,y+bend,1.7,bark);
         for(let i=0;i<27;i++){
           const t=i/27,u=x+length*t,v=y+bend*(1-(1-t)**2)+rand()*6;
           const span=(1-t*.73)*(11+rand()*17);
           const tint=Math.floor(rand()*2)+(side<0?1:0);
           twig(u,v,u+side*span*.7,v+span*.51,3+rand()*4,leaves[tint]);
           twig(u,v+1,u+side*span*.75,v-span*rand(),2+rand()*3,leaves[tint+1]);
           twig(u,v,u+side*span*.87,v-span*.42,1.4,leaves[tint+2+(rand()<.18?1:0)])
         }
       }
     }
   }else{
     const tips=[];
     function fork(x,y,a,l,n){
       const u=x+Math.sin(a)*l,v=y-Math.cos(a)*l;
       twig(x,y,u,v,1+n*1.36,bark);
       if(!n){tips.push([u,v]);return}
       for(const side of [-1,1])fork(u,v,a*.81+side*(.28+.55*rand()),l*.72,n-1)
     }
     for(let j=0;j<10;j++)fork(trunk(231-j*13),231-j*13,(j%2?1:-1)*(.55+rand()*.53),34+rand()*8,3);
     tips.sort((a,b)=>b[1]-a[1]);
     for(const [x,y] of tips)for(let j=0;j<54;j++){
       const a=rand()*Math.PI*2,l=rand()**.5*22,u=Math.cos(a)*l,v=Math.sin(a)*l;
       const tone=Math.max(0,Math.min(5,Math.floor(2.4-(u+v)*.072+(rand()-.5)*2.6)));
       twig(x+u,y+v,x+u+rand()*8,y+v-6,2+rand()*6,leaves[tone])
     }
   }
   grove.set(key,tile);return tile
 }
 function plant(g,x,y,height,style,night,roll){
   if(height<1.7)return;
   g.save();g.translate(x,y);g.rotate(-roll);
   g.scale(height/290,height/290);
   g.drawImage(specimen(style,night),-128,-305);g.restore()
 }
 // Match the two triangles in the actual terrain grid, including the diagonal.
 let woodland;
 function forest(g,cam,point,show,id){
   const {size,unit,landMesh:mesh,landStep:s,verge}=drawCoast.chart();
   const trees=[],step=9,span=unit*s;
   const nx=Math.floor(cam.x/step),nz=Math.floor(cam.z/step);
   const hash=n=>{const k=Math.sin(n)*43758.5453;return k-Math.floor(k)};
   // Cache sparse woodland by 108 m cell. Only nearby stands need projecting.
   if(!woodland)woodland=new Map();
   const bx=Math.floor(nx/12),bz=Math.floor(nz/12);
   for(let m=bx-4;m<=bx+4;m++)for(let n=bz-4;n<=bz+4;n++){
     if(Math.abs(m)>16||Math.abs(n)>16)continue;
     const index=m+n*64;
     if(!woodland.has(index)){
       const stand=[];
       for(let i=0;i<12;i++)for(let j=0;j<12;j++){
         const a=m*12+i,b=n*12+j,key=a*54.327+b*17.719;
         const x=(a+hash(key)*.93)*step,z=(b+hash(key+39)*.93)*step;
         const u=x/span+size/(2*s),v=z/span+size/(2*s);
         if(u<0||v<0||u>=size/s-1||v>=size/s-1)continue;
         const k=(Math.floor(u)+size*Math.floor(v))*s;
         const A=mesh[k],B=mesh[k+s],C=mesh[k+size*s],D=mesh[k+size*s+s];
         if(!(A>1||D>1)||Math.abs(A-D)>15||Math.abs(B-C)>15)continue;
         const r=u%1,t=v%1,y=r+t<=1?A+(B-A)*r+(C-A)*t:D+(C-D)*(1-r)+(B-D)*(1-t);
         if(y<3.4||y>56||verge[Math.round(u*s)+size*Math.round(v*s)])continue;
         stand.push({x,y,z,height:4+hash(key+7)*6.8,variant:hash(key+17)})
       }
       woodland.set(index,stand)
     }
     for(const {x,y,z,height,variant} of woodland.get(index)){
       const p=point(x,y-.22,z);
       if(p[2]<9||p[2]>425||!show(p,425))continue;
       trees.push({p,h:height,i:Math.floor(variant*(id?7:11))})
     }
   }
   trees.sort((a,b)=>b.p[2]-a.p[2]);
   g.save();
   const shade=g.createRadialGradient(0,0,0,0,0,1);
   shade.addColorStop(0,'#05140ed9');shade.addColorStop(1,'#05140e00');
   for(const {p:[x,y,d,k],h,i} of trees){
     const fade=Math.min(1,(425-d)/105,(d-9)/8,(244-cam.y)/60);
     g.save();g.globalAlpha=fade*.8;g.fillStyle=shade;
     g.translate(x,y);g.rotate(-cam.roll);g.scale(k*h*.40,k*h*.115);
     g.fillRect(-1,-1,2,2);g.restore();
     g.globalAlpha=fade*(1-d*.00077);
     plant(g,x,y,k*h,i,id,cam.roll)
   }
   g.restore()
 }
 function shore(g,cam,point,show,id){
   if(cam.y>240)return;
   if(aaa)return forest(g,cam,point,show,id);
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
   grade,get backend(){return renderer?.name||'Canvas'},draw,wakes,underwater,shore,plant}
})();
