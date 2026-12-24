// Local east/up/north metres. Texture rows run north to south.
globalThis.Kanata=(()=>{
 'use strict';
 let relief,water,chart,draw,pending;
 const cells=new Map(), key=(i,j)=>i*256+j;
 const cell=x=>Math.floor(x/400);
 function elevation(x,z){
   const u=Math.min(255.99999,Math.max(0,(10000+x)*.0128));
   const v=Math.min(255.99999,Math.max(0,(10000-z)*.0128));
   const i=(v|0)*257+(u|0),a=u%1,b=v%1;
   return a+b<=1?relief[i]*(1-a-b)+a*relief[i+1]+b*relief[i+257]:
     relief[i+258]*(a+b-1)+(1-a)*relief[i+257]+(1-b)*relief[i+1];
 }
 function impact(x,y,z,r=0){
   const h=elevation(x,z);
   if(y<=h+r){
     const k=Math.min(1023,Math.max(0,Math.floor((10000-z)*.0512)))*1024+
       Math.min(1023,Math.max(0,Math.floor((10000+x)*.0512)));
     return water[k>>3]&(128>>(k&7))?'Water':'Ground';
   }
   if(y>h+95+r)return null;
   for(let i=cell(x-190-r);i<=cell(x+190+r);i++)
    for(let j=cell(z-190-r);j<=cell(z+190+r);j++){
     const row=cells.get(key(i,j));if(!row)continue;
     for(let t=0;t<row.length;t+=8){
       if(y>row[t+1]+row[t+5]+r)continue;
       const dx=x-row[t],dz=z-row[t+2],c=row[t+6],s=row[t+7];
       if(Math.abs(c*dx-s*dz)<=row[t+3]+r&&Math.abs(s*dx+c*dz)<=row[t+4]+r)return 'Building';
     }
    }
   return null;
 }
 function prepare(bytes){
   const data=new DataView(bytes.buffer);cells.clear();
   for(let i=0;i<bytes.length;i+=8){
     const x=data.getInt16(i,true),z=data.getInt16(i+2,true),a=bytes[i+6]*Math.PI/255;
     const id=key(cell(x),cell(z));
     if(!cells.has(id))cells.set(id,[]);
     cells.get(id).push(x,elevation(x,z),z,bytes[i+4]/2,bytes[i+5]/2,bytes[i+7],Math.cos(a),Math.sin(a));
   }
   for(const [id,b] of cells)cells.set(id,new Float32Array(b));
 }
 function renderer(image){
   const canvas=document.createElement('canvas');
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});
   if(!gl)throw Error('WebGL 2 unavailable');
   const program=gl.createProgram();
   function shader(type,source){
     const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+source);gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(program,s);gl.deleteShader(s);
   }
   shader(gl.VERTEX_SHADER,`
   layout(location=0) in vec3 p;
   layout(location=1) in vec4 base;
   layout(location=2) in vec4 shape;
   uniform mat3 eye;
   uniform vec3 camera;
   uniform vec4 lens;
   uniform bool houses;
   out vec2 uv;
   out float depth;
   out vec3 tint;
   void main(){
     vec3 world=p;
     if(houses){
       vec2 footprint=p.xz*vec2(base.w,shape.x);
       world=base.xyz+vec3(dot(footprint,shape.zw),p.y>0.?shape.y:-5.,dot(footprint,vec2(-shape.w,shape.z)));
       float k=fract(dot(base.xz,vec2(.317,.213)));
       float face=float(gl_VertexID/6);
       tint=face<1.?mix(vec3(.29,.32,.34),vec3(.65,.53,.43),k):
          vec3(.91,.83,.69)*(.56+.28*mod(face,2.)+.15*k);
       uv=vec2((face<3.?footprint.x:footprint.y),world.y-base.y);
     }else uv=vec2(.5)+world.xz*vec2(.00005,-.00005);
     vec3 v=(world-camera)*eye;
     depth=v.z;
     gl_Position=vec4(v.xy*lens.xy+lens.zw*v.z,v.z*1.0001-1.6,v.z);
   }`);
   shader(gl.FRAGMENT_SHADER,`
   precision highp float;
   uniform sampler2D land;
   uniform bool relief;
   uniform bool houses;
   in vec2 uv;
   in float depth;
   in vec3 tint;
   out vec4 color;
   void main(){
     vec3 rgb;
     if(houses){
       rgb=tint;
       if(depth<420. && uv.y>1. && fract(uv.x/3.)<.48 && fract(uv.y/3.)<.48)
         rgb=mix(rgb,vec3(.21,.31,.35),.55);
     }else{
       rgb=texture(land,uv).rgb;
       float grain=fract(52.982*fract(dot(floor(uv*12500.),vec2(.06711,.005837))));
       rgb*=1.+(grain-.5)*.14*(1.-smoothstep(200.,1300.,depth));
     }
     if(relief&&!houses){
       vec2 px=1./vec2(textureSize(land,0));
       vec3 detail=rgb-(texture(land,uv+px).rgb+texture(land,uv-px).rgb)*.5;
       float nearView=1.-smoothstep(400.,2400.,depth);
       rgb+=nearView*(clamp(detail,-.08,.08)*.52+.12*(rgb-vec3(dot(rgb,vec3(.21,.72,.07)))));
     }
     color=vec4(mix(rgb,vec3(.77,.86,.88),smoothstep(100.,5700.,depth)),1.);
   }`);
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
   const uniform=n=>gl.getUniformLocation(program,n);
   const eye=uniform('eye'),camera=uniform('camera'),lens=uniform('lens'),houses=uniform('houses'),reliefFlag=uniform('relief');
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
   gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   const ext=gl.getExtension('EXT_texture_filter_anisotropic');
   if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
   function vertices(a){
     const vao=gl.createVertexArray();gl.bindVertexArray(vao);
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);
     gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);return vao;
   }
   const mesh=[],indices=[];
   for(let j=0;j<=256;j++)for(let i=0;i<=256;i++){
     const n=j*257+i;mesh.push(i*78.125-10000,relief[n],10000-j*78.125);
     if(j<256&&i<256)indices.push(n,n+1,n+257,n+257,n+1,n+258);
   }
   const terrain=vertices(mesh);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
   const cube=[];
   for(const face of [[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]])
     for(const i of [0,1,2,0,2,3]){const v=face[i];cube.push(v&1?1:-1,v&4?1:0,v&2?1:-1)}
   const blocks=vertices(cube);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,100000*32,gl.DYNAMIC_DRAW);
   for(let i=1;i<=2;i++){
     gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,(i-1)*16);gl.vertexAttribDivisor(i,1);
   }
   if(gl.getError())throw Error('Terrain initialization failed');
   let last=null,count=0;
   return (g,v,w,h)=>{
     const scale=Math.min(g.getTransform().a,Math.sqrt(2100000/(w*h)));
     const W=Math.round(w*scale),H=Math.round(h*scale);
     if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)}
     gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.uniformMatrix3fv(eye,false,basis(v.yaw,v.pitch,v.roll));
     gl.uniform1i(reliefFlag,!!globalThis.CinematicOcean?.aaa);
     gl.uniform3f(camera,v.x,v.y,v.z);
     gl.uniform4f(lens,2*v.f/w,2*v.f/h,2*v.cx/w-1,1-2*v.cy/h);
     gl.bindVertexArray(terrain);gl.uniform1i(houses,0);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
     gl.bindVertexArray(blocks);gl.uniform1i(houses,1);
     const x=cell(v.x),z=cell(v.z);
     if(last!==key(x,z)){
       last=key(x,z);count=0;
       for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
         const b=cells.get(key(i,j));if(!b)continue;
         gl.bufferSubData(gl.ARRAY_BUFFER,count*32,b);count+=b.length/8;
       }
     }
     gl.drawArraysInstanced(gl.TRIANGLES,0,30,count);
     g.drawImage(canvas,0,0,w,h);
   };
 }
 function load(){
   if(pending)return pending;
   const file=async name=>{
     const r=await fetch('kanata/'+name+'.bin');if(!r.ok)throw Error(name);
     return new Uint8Array(await r.arrayBuffer());
   };
   const image=new Image();image.src='kanata/land.webp';
   pending=Promise.all([file('relief'),file('water'),file('blocks'),image.decode()]).then(([h,w,b])=>{
     if(h.length!==66049||w.length!==131072||b.length!==632608||image.width!==4096)throw Error('Incomplete map');
     relief=h;water=w;prepare(b);
     const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
     const g=canvas.getContext('2d');g.translate(0,1024);g.scale(1,-1);g.drawImage(image,0,0,1024,1024);
     chart={canvas,span:20000,origin:-10000};
     draw=renderer(image);
   }).catch(e=>{pending=null;throw e});
   return pending;
 }
 function render(g,v,w,h){
   g.save();g.translate(v.cx,v.cy);g.rotate(-v.roll);
   const y=v.f*Math.tan(v.pitch),r=Math.hypot(w,h)*2;
   const grad=g.createLinearGradient(0,y-v.f,0,y);
   grad.addColorStop(0,'#386fa4');grad.addColorStop(.63,'#81bde0');grad.addColorStop(1,'#c4dbe0');
   g.fillStyle=grad;g.fillRect(-r,-r,2*r,2*r);
   const sky=Scenery.layer(0),span=v.f*2*Math.PI;
   for(let u=-span*((v.yaw/(2*Math.PI)+.5)%1+1);u<r;u+=span)g.drawImage(sky,u,y-v.f*.8,span+1,v.f*.8);
   g.restore();
   if(draw)draw(g,v,w,h);
   g.save();g.font='11px sans-serif';g.textAlign='right';g.fillStyle='#102d39d9';
   g.fillRect(w-245,h-19,245,19);g.fillStyle='white';g.fillText('OpenFreeMap · © OpenMapTiles · © OSM contributors',w-5,h-6,235);g.restore();
 }
 // Public POIs from the same OpenFreeMap extract as the terrain.
 const places=[
   {name:'SLPS',x:1962,z:-144,color:'#86f4ed'},
   {name:'EOM',x:2520,z:-320,color:'#86f4ed'},
   {name:'Walmart',x:1180,z:-1643,color:'#ffdf83'},
   {name:'CTC',x:86,z:-3238,color:'#ffa794'}
 ];
 function landmarks(g,project,r=0,wide=false,cam,w,h){
   const map=r>0,used=[];
   g.save();g.textAlign='center';g.textBaseline='middle';
   g.font=map?'bold 10px sans-serif':'bold 12px sans-serif';
   for(const p of places){
     const a=map?project(p):project(p.x,elevation(p.x,p.z)+12,p.z);
     const dist=map?Math.hypot(a.x,a.y):Math.hypot(p.x-cam.x,p.z-cam.z);
     if(map?dist>r-6:a.d<25||dist>4500||a.x<8||a.x>w-8||a.y<72||a.y>h-72)continue;
     const text=map?p.name:p.name+'  '+(dist<1000?Math.round(dist)+' m':(dist/1000).toFixed(1)+' km');
     const b=g.measureText(text).width/2+(map?3:6),t=map?7:10;
     g.strokeStyle=p.color;g.lineWidth=1.15;
     const angle=Math.atan2(a.y,a.x);
     const offsets=map&&wide?[0,-.48,.48,-.96,.96,-1.5,1.5,-2,2,-2.5,2.5,3.14]:[0,1,-1,2,-2,3,-3];
     for(const offset of offsets){
       let x=a.x,y=a.y;
       if(map&&wide){
         const radius=Math.min(r*.64,r-b-11);
         x=radius*Math.cos(angle+offset);y=radius*Math.sin(angle+offset);
       }else{
         x+=Math.sign(offset)*(Math.abs(offset)===3?b+57:b+6);y-=offset===0?t+9:Math.abs(offset)===1?0:2*t+7;
       }
       if(map?Math.hypot(Math.abs(x)+b,Math.abs(y)+t)>r-8||Math.hypot(x,y)<16:
          x<b+4||x>w-b-4||y<86||y>h-80||Math.abs(x-w/2)<b+45&&Math.abs(y-h/2)<60)continue;
       if(used.some(q=>Math.abs(q.x-x)<q.b+b+3&&Math.abs(q.y-y)<2*t+3))continue;
       used.push({x,y,b});
       g.beginPath();g.moveTo(a.x,a.y);g.lineTo(x,y);g.stroke();
       g.fillStyle='#092635ef';g.beginPath();g.roundRect(x-b,y-t,b*2,t*2,4);g.fill();
       g.fillStyle=p.color;g.fillText(text,x,y+.5);break;
     }
     g.fillStyle=p.color;g.strokeStyle='#102735';g.beginPath();g.arc(a.x,a.y,map?2.3:3.5,0,Math.PI*2);g.fill();g.stroke();
   }
   g.restore();
 }
 return {load,render,landmarks,impact,elevation,chart:()=>chart,get ready(){return !!draw}};
})();
