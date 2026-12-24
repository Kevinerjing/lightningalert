// The inner sound is a continuous height field. Camera coordinates and
// distances are the same as in flight. All of the visible land lies below
// the training flight floor, including the light stations and the treetops.
var drawCoast=(()=>{
 'use strict';
 const N=1024,mid=N/2,unit=3.25,step=4,len=N*N;
 const {min,max,sin,cos,floor,abs,sqrt}=Math;
 const sat=x=>x<0?0:x>1?1:x;
 const ease=x=>x*x*(3-2*x);
 // Several lobes share a bedrock ridge so there are channels, coves,
 // narrow promontories and skerries of varying scale, not repeated tiles.
 // Two bridge headlands, a few distant coastal groups; the fleet lanes
 // and the centre/south of the playable sea are intentionally open.
 const ridges=[
  [-323,-80,235,116,-.5,53],[-173,-193,85,61,.54,30],[-367,-117,110,100,.15,48],
  [387,-40,241,134,.72,64],[223,-167,149,55,-.54,45],
  [-1134,-14,211,92,.86,59],[-976,-692,241,125,.5,61],
  [873,-1066,234,147,-.21,60],[1090,-911,169,93,.6,45],
  [1160,-187,208,79,-.65,45],[1144,891,155,76,.94,50],
  [-935,1127,229,142,-.36,61],[-344,1350,276,148,.26,62]
 ];
 const bridge=[[-130,-120],[169,-120]];
 // One profile for the road, suspension hardware and collision surfaces.
 const towers=[-66,96],deck=46,cap=deck+42.8;
 function roadY(x){
   if(x<towers[0])return deck-(deck-12)*ease(sat((towers[0]-x)/(towers[0]-bridge[0][0])));
   if(x>towers[1])return deck-(deck-17)*ease(sat((x-towers[1])/(bridge[1][0]-towers[1])));
   return deck
 }
 const roadway=[];
 for(const [start,end,n] of [[-130,-66,8],[-66,96,18],[96,169,9]]){
   for(let i=0;i<n;i++){
     const x=start+(end-start)*i/n,X=start+(end-start)*(i+1)/n;
     roadway.push({x,X,y:roadY(x),Y:roadY(X)})
   }
 }
 const crossingData={towers,deck,cap,roadway,roadY,under:deck-1.45};
 const stationSeeds=[[-184,-189],[126,247],[635,427],[-606,415],[15,-895],[-989,196]];
 const lights=[],villages=[],boats=[];
 const cols=N/step,xyz=new Float32Array(cols*cols*3),xy=new Float32Array(cols*cols*3);
 const detail=new Uint8Array(256*256);
 let palette,patches,chart;
 function build(){
  if(patches)return;
  let seed=47227;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=new Float32Array(len),base=new Float32Array((N+1)*(N+1));
  const h=new Float32Array(len),a=new Float32Array(len);
  const day=new Uint32Array(len),night=new Uint32Array(len);
  // Value noise from exposed ridgelines down to broken shore texture.
  for(let s=64,amp=1;s>=1;s>>=1,amp*=.63){
   const k=N/s+1;
   for(let i=0;i<k*k;i++)base[i]=rand()-.5;
   for(let y=0,i=0;y<N;y++){
    const v=ease(y%s/s),j=(y/s|0)*k;
    for(let x=0;x<N;x++,i++){
     const u=ease(x%s/s),n=j+(x/s|0);
     const top=base[n]+u*(base[n+1]-base[n]),bottom=base[n+k]+u*(base[n+k+1]-base[n+k]);
     noise[i]+=(top+v*(bottom-top))*amp
    }
   }
  }
  for(let i=0;i<detail.length;i++)detail[i]=rand()*255;
  for(let k=0;k<len;k++)a[k]=-86+noise[k]*13;
  function fold(v){
   v=v&2047;return v>=1024?2047-v:v
  }
  for(const [x,z,w,d,angle,peak] of ridges){
   const c=cos(angle),s=sin(angle),r=max(w,d)*1.45/unit;
   const mx=x/unit+mid,my=z/unit+mid,kx=unit/w,kz=unit/d;
   for(let j=max(2,floor(my-r));j<min(N-2,my+r);j++){
    for(let i=max(2,floor(mx-r)),k=j*N+i;i<min(N-2,mx+r);i++,k++){
     const u=((i-mx)*c+(j-my)*s)*kx,v=((j-my)*c-(i-mx)*s)*kz;
     const dist=sqrt(u*u+v*v);
     if(dist>1.41)continue;
     const f=noise[k],low=noise[fold(i+167)+N*fold(j+273)];
     const p=1-dist+.37*f+.19*(.23-abs(low))+.18*noise[fold(2*i+459)+N*fold(2*j+690)];
     const height=peak*(p*(.88+.5*f)+.13*(.2-abs(noise[fold(4*i+152)+N*fold(4*j+467)])))-2.4;
     const taper=ease(sat((dist-.92)/.49));
     const grain=height*(1-taper)+(-86+noise[k]*13)*taper;
     if(grain>a[k])a[k]=grain
    }
   }
  }
  const pack=(r,g,b,alpha)=>min(255,max(0,r))|(min(255,max(0,g))<<8)|(min(255,max(0,b))<<16)|(alpha<<24);
  const lamps=[];
  for(let j=2;j<N-16;j++)for(let i=2,k=j*N+i;i<N-2;i++,k++){
   const z=a[k];if(z < -17)continue;
   const grain=rand()-.5,forest=ease(sat((z-2)*.28));
   const dx=a[k+1]-a[k-1],dz=a[k+N]-a[k-N],slope=sqrt(dx*dx+dz*dz);
   const steep=ease(sat(.32*(slope-3.7)));
   const moss=forest*(1-steep);
   const canopy=forest*(1-steep)*sat((noise[k]+.25)*2.7);
   // Break up the tree line without making the ocean surface bumpy.
   h[k]=min(67,max(0,z)+(1.53+grain*2)*canopy);
   const shade=sat(.245+(.62*dx-.79*dz+1.3)/sqrt(40+slope*slope));
   // Occlusion from the ridge toward the low sun.
   const shadow=max(a[k+3*N-2]-z-2,a[k+8*N-6]-z-5,a[k+15*N-11]-z-10);
   const sun=shade*(1-.76*sat(shadow*.21));
   const rim=1-sat(abs(z+.82+grain*.9)*.67);
   const surf=rim*(.59+rand()*.55)+.23*(1-sat(abs(z+2.5+grain*1.31)));
   const pebble=sat((z-.06)*2.4);
   const bright=grain*57+noise[k]*23+sun*94;
   const shallow=ease(sat(1+z/15));
   const alpha=255*ease(sat((z+10)/9))*(z<0?.82+.18*sat(z+1):1);
   const green=moss*(.73+canopy*.24);
   const rock=64+bright;
   let red=rock-green*(32+22*canopy),gr=rock*.89+11-green*(24+canopy*19),bl=rock*.74+17-green*(31+19*canopy);
   red+=(45-32*canopy)*sun-5*canopy;gr+=16*sun+6*canopy;bl-=7*canopy;
   // Sand gives way to a thin pale foam line, followed by sunlit
   // shoals. Cool shadows below the cliffs anchor each island.
   const sand=(1-sat((z-.6)*.38))*(1-steep)*(.71+.29*sun);
   red+=(206+grain*44-red)*sand; gr+=(181+grain*42-gr)*sand;bl+=(134+grain*37-bl)*sand;
   if(z<2){red+=13;gr+=11;bl+=8}
   const bank=shallow*(54+23*grain)*(1-.46*sat(shadow*.12));
   day[k]=pack(pebble*red+(1-pebble)*(31+bank*.49+surf*171),
      pebble*gr+(1-pebble)*(76+bank*1.15+surf*111),
      pebble*bl+(1-pebble)*(88+bank*.96+surf*96),alpha);
   const ice=sat((z-11+noise[k]*19+grain*9)*.061)*(1-.76*steep);
   const cold=grain*29+shade*43+34+ice*(105+27*sun)-green*19;
   night[k]=pack(pebble*cold*.62+(1-pebble)*(8+bank*.24+surf*61),
     pebble*(cold*.79+4)+(1-pebble)*(37+bank*.45+surf*67),
     pebble*(cold+15)+(1-pebble)*(60+bank*.51+surf*69),alpha);
   if(z>3.2&&z<9.3&&slope<4.6&&noise[(k+267131)&(len-1)]>.109&&rand()<.26){
    lamps.push(k)
   }
  }
  // Small hillside settlements and pools of window light. The same
  // individual roofs are visible at both times of day.
  for(const k of lamps){
   const i=k%N,j=k/N|0;
   const roof=rand()>.72?0xa2aaad:rand()>.5?0x5e6265:0x4b5769;
   day[k]=(0xff000000|roof);day[k+1]=day[k];
   day[k+N]=0xff484b50;day[k+N+1]=0xff4d5551;
   night[k]=0xff64aaf5;night[k+1]=0xff5475a4;
   if(k%3===0)villages.push([(i-mid)*unit,h[k]+1.3,(j-mid)*unit])
  }
  // Paint the access roads into the day and night textures. Their shape
  // follows the terrain mesh exactly, even on a banked pass over the island.
  const verge=new Uint8Array(len);
  function road(points){
    for(let seg=1;seg<points.length;seg++){
     const [x0,z0]=points[seg-1],[x1,z1]=points[seg],dx=x1-x0,dz=z1-z0;
     const distance=dx*dx+dz*dz;
     for(let j=floor(mid+(min(z0,z1)-8)/unit);j<=mid+(max(z0,z1)+8)/unit;j++)
     for(let i=floor(mid+(min(x0,x1)-8)/unit);i<=mid+(max(x0,x1)+8)/unit;i++){
       const k=j*N+i,u=(i-mid)*unit-x0,v=(j-mid)*unit-z0;
       const m=sat((u*dx+v*dz)/distance),d=Math.hypot(u-dx*m,v-dz*m);
       const width=seg===1?6-2*m:4;
       if(d>width+2||h[k]<1.7)continue;
       verge[k]=1;
       const shade=(day[k]>>>8&255)*.28;
       if(d<width){
        day[k]=pack(70+shade,72+shade,72+shade,255);
        night[k]=pack(49,68,93,255)
       }else if((k%7)===1){
        day[k]=pack(181,161,124,255);
        night[k]=pack(247,161,72,255)
       }else{
        day[k]=pack(99+shade,97+shade,86+shade,255);
        night[k]=pack(79,88,108,255)
       }
     }
    }
  }
  road([bridge[0],[-158,-120],[-178,-134],[-186,-152],[-191,-179],[-206,-210],[-230,-217],[-249,-211],[-266,-192]]);
  road([bridge[1],[192,-120],[213,-139],[226,-177],[237,-200],[261,-210],[304,-197],[350,-170],[373,-147],[407,-145]]);
  // Anchor the lighthouses to actual grid vertices of near-shore hills.
  for(const [x,z] of stationSeeds){
   let best=1e5,p;
   for(let j=step;j<N-step;j+=step)for(let i=step;i<N-step;i+=step){
    const y=h[j*N+i];if(y<9||y>22)continue;
    const u=(i-mid)*unit,v=(j-mid)*unit;
    const d=(u-x)**2+(v-z)**2;
    if(d<best){best=d;p=[u,y,v]}
   }
   if(p)lights.push(p)
  }
  // Keep the full wake clear of shore even at the ends of its route.
  for(let j=0;j<180&&boats.length<12;j++){
   const x=(rand()-.5)*2050,z=(rand()-.5)*1940,angle=rand()*6.283;
   if(boats.some(q=>(x-q.x)**2+(z-q.z)**2<270*270))continue;
   let ok=true;
   for(let b=-160;b<=160;b+=15)for(let s=-19;s<=19;s+=19){
    const i=floor(mid+(x+sin(angle)*b+cos(angle)*s)/unit),k=floor(mid+(z+cos(angle)*b-sin(angle)*s)/unit);
    if(a[k*N+i]>-9)ok=false
   }
   if(ok)boats.push({x,z,angle,phase:rand()*6.283})
  }
  // Single shared height field for the heading-up chart. Keep the full
  // physical shoreline, without the optically blended water around it.
  const height=new Uint8Array(len);
  for(let k=0;k<len;k++)if(h[k]>0)height[k]=max(1,Math.round(h[k]));
  chart={size:N,unit,height,bed:a,landMesh:h,landStep:step,verge,lights,bridge,crossing:crossingData};
  palette=[day,night];patches=[];
  for(let j=0;j<cols;j++)for(let i=0,k=j*cols*3;i<cols;i++,k+=3){
   xyz[k]=(i*step-mid)*unit;xyz[k+1]=h[j*N*step+i*step];xyz[k+2]=(j*step-mid)*unit
  }
  for(let j=0;j<cols-1;j+=8)for(let i=0;i<cols-1;i+=8){
   const cells=[];
   for(let y=j;y<min(j+8,cols-1);y++)for(let x=i;x<min(i+8,cols-1);x++){
    const off=(y*N+x)*step;
    if(a[off]<-15&&a[off+step]<-15&&a[off+N*step]<-15&&a[off+(N+1)*step]<-15&&a[off+(N+1)*(step>>1)]<-15)continue;
    cells.push(y*cols+x)
   }
   if(cells.length)patches.push({i,j,cells,x:(i+4-cols/2)*step*unit,z:(j+4-cols/2)*step*unit})
  }
 }
 let canvas,gc,frame,rgba,zBuf,tex,R,S,skyR,skyG,skyB;
 let scale=1,slow=0,cache=null;
 // Perspective-correct barycentric rasterization. A separate depth buffer
 // keeps distant shores, inlets and nearer ridges in the right order.
 function triangle(ka,kb,kc,tx,ty,dx,dy,ex,ey){
   const x=xy[ka],y=xy[ka+1],za=xy[ka+2],xb=xy[kb],yb=xy[kb+1],zb=xy[kb+2],xc=xy[kc],yc=xy[kc+1],zc=xy[kc+2];
   if(!(za>0&&zb>0&&zc>0))return;
   const a=xb-x,b=yb-y,c=xc-x,d=yc-y,det=a*d-b*c;
   if(det>-.0001)return;
   const l=max(0,Math.ceil(min(x,xb,xc))),r=min(R-1,floor(max(x,xb,xc)));
   const top=max(0,Math.ceil(min(y,yb,yc))),bot=min(S-1,floor(max(y,yb,yc)));
   if(l>r||top>bot)return;
   const du=d/det,dv=-b/det,uy=-c/det,vy=a/det;
   for(let row=top;row<=bot;row++){
    let u=(l-x)*du+(row-y)*uy,v=(l-x)*dv+(row-y)*vy,k=row*R+l;
    for(let col=l;col<=r;col++,u+=du,v+=dv,k++){
      if(u<-.0001||v<-.0001||u+v>1.0001)continue;
      const p=u*zb,q=v*zc,iz=za*(1-u-v)+p+q;
      if(iz<=zBuf[k])continue;
      const dist=1/iz;
      const i=tx+(p*dx+q*ex)*dist,j=ty+(p*dy+q*ey)*dist;
      const idx=(j|0)*N+(i|0);
      const h0=tex[idx],h1=tex[idx+1],h2=tex[idx+N],h3=tex[idx+N+1];
      if(!(h0|h1|h2|h3))continue;
      const fu=i-(i|0),fv=j-(j|0),f0=(1-fu)*(1-fv),f1=fu*(1-fv),f2=(1-fu)*fv,f3=fu*fv;
      const alpha=((h0>>>24)*f0+(h1>>>24)*f1+(h2>>>24)*f2+(h3>>>24)*f3);
      if(alpha<1)continue;
      zBuf[k]=iz;
      const haze=min(.73,.028+.00049*dist);
      const cover=1-ease(sat((dist-735)/820));
      const grain=(detail[((i*8)&255)+(((j*8)&255)<<8)]-127)*.126*max(0,1-.00077*dist);
      const red=((h0&255)*f0+(h1&255)*f1+(h2&255)*f2+(h3&255)*f3+grain)*(1-haze)+skyR*haze;
      const green=((h0>>8&255)*f0+(h1>>8&255)*f1+(h2>>8&255)*f2+(h3>>8&255)*f3+grain)*(1-haze)+skyG*haze;
      const blue=((h0>>16&255)*f0+(h1>>16&255)*f1+(h2>>16&255)*f2+(h3>>16&255)*f3+grain)*(1-haze)+skyB*haze;
      rgba[k]=(alpha*cover<<24)|(min(255,blue)<<16)|(min(255,green)<<8)|min(255,max(0,red))
    }
   }
 }
 // On devices with WebGL the same map, heights and shore colors upload
 // once. The hardware handles perspective, depth and trilinear filtering.
 let hardware,offline=false;
 function gpu(){
  const layer=document.createElement('canvas');
  const gl=layer.getContext('webgl2',{antialias:false,premultipliedAlpha:true,depth:true,stencil:false,powerPreference:'low-power'});
  if(!gl)return null;
  const vs=`#version 300 es
  layout(location=0) in vec3 point;
  uniform mat3 view;
  uniform vec3 eye;
  uniform vec4 lens;
  uniform vec2 region;
  out vec2 uv;
  out vec3 surfacePos;
  void main(){
    vec3 v=view*(point-eye);
    surfacePos=point;
    uv=point.xz*region.x+region.y;
    gl_Position=vec4(v.xy*lens.xy+lens.zw*v.z,1.001*v.z-4.,v.z);
  }`;
  const fs=`#version 300 es
  precision highp float;
  uniform sampler2D land;
  uniform vec3 mist;
  in vec2 uv;
  in vec3 surfacePos;
  uniform bool relief;
  float hash2(vec2 v){vec3 p=fract(v.xyx*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  float field(vec2 v){
    vec2 i=floor(v),a=fract(v);a=a*a*(3.-2.*a);
    return mix(mix(hash2(i),hash2(i+vec2(1,0)),a.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),a.x),a.y);
  }
  out vec4 frag;
  void main(){
    // Limit mip spread as the line of sight grazes a ridge. A broad
    // footprint here would blend in transparent water behind the rock.
    float lod=clamp(log2(max(length(dFdx(uv)),length(dFdy(uv)))*870.),0.,1.45);
    vec4 base=textureLod(land,uv,lod);
    float depth=1./gl_FragCoord.w;
    float alpha=base.a*(1.-smoothstep(735.,1555.,depth));
    vec3 slopeNormal=normalize(cross(dFdx(surfacePos),dFdy(surfacePos)));
    if(alpha<.002)discard;
    vec2 tile=floor(uv*8192.);
    vec3 p=fract(tile.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    float grain=fract((p.x+p.y)*p.z)-.5;
    vec3 paint=base.rgb+grain*.116*(1.-smoothstep(75.,1000.,depth));
    if(relief){
      vec2 p0=surfacePos.xz;
      // World-space detail instead of square screen-visible grain cells.
      float grit=field(p0*8.6)*.58+field(p0*21.0)*.42;
      paint=base.rgb+vec3((grit-.5)*.14*(1.-smoothstep(22.,115.,depth)));
      float macro=field(p0*.041),brush=field(p0*.39),fine=field(p0*1.72);
      float rock=smoothstep(.18,.64,1.-abs(slopeNormal.y)+.30*(macro-.5));
      float shelf=sin(surfacePos.y*2.3+macro*5.+brush*.94);
      vec3 stone=mix(vec3(.23,.22,.215),vec3(.59,.51,.405),.25+.41*brush+.20*shelf);
      vec3 foliage=paint*(.72+.28*brush+.31*macro)+vec3(.01,.05,.009)*brush;
      vec3 surface=mix(foliage,stone,rock*.82);
      // Exposed soil, fractured scree, grass tufts and snow along the slopes.
      float closeUp=1.-smoothstep(50.,340.,depth);
      float trail=field(p0*.083+vec2(brush*.25,fine*.13));
      float soilMix=smoothstep(.48,.82,trail+.22*(brush-.5));
      float fracture=1.-smoothstep(.01,.056,abs(field(p0*.87+vec2(fine*.15))-.53));
      vec3 dirt=mix(vec3(.24,.17,.095),vec3(.53,.42,.27),grit);
      vec3 turf=mix(vec3(.094,.164,.067),vec3(.39,.415,.164),fine*.4+brush*.6);
      vec3 ground=mix(turf,dirt,soilMix);
      ground=mix(ground,stone*(1.-fracture*.35),rock);
      if(mist.b>mist.r*1.6)ground=mix(vec3(.35,.44,.55),vec3(.83,.89,.93),brush*.62+grit*.38);
      surface=mix(surface,ground,closeUp*(.27+.26*soilMix));
      surface*=1.+closeUp*(grit-.5)*.24;
      float shore=1.-smoothstep(.5,3.7,surfacePos.y+brush);
      surface=mix(surface,paint*vec3(.8,.87,.89),shore);
      float diffuse=dot(slopeNormal*sign(slopeNormal.y),normalize(vec3(-.55,.75,.38)));
      surface*=.82+.31*max(0.,diffuse)+.14*(fine-.5)*(1.-smoothstep(90.,320.,depth));
      paint=mix(paint,surface,1.-smoothstep(430.,1170.,depth));
    }
    vec3 color=mix(paint,mist,min(.73,.028+.00049*depth));
    frag=vec4(clamp(color,0.,1.)*alpha,alpha);
  }`;
  const program=gl.createProgram();
  for(const [kind,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  const loc=k=>gl.getUniformLocation(program,k);
  const view=loc('view'),eye=loc('eye'),lens=loc('lens'),mist=loc('mist'),relief=loc('relief');
  gl.uniform2f(loc('region'),1/(N*unit),.5+.5/N);
  const indices=[];
  for(const group of patches)for(const i of group.cells){
   indices.push(i,i+1,i+cols,i+cols+1,i+cols,i+1)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,xyz,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  const length=indices.length;
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  let selected=null;
  layer.addEventListener('webglcontextlost',e=>{e.preventDefault();offline=true});
  layer.addEventListener('webglcontextrestored',()=>{offline=false;hardware=null});
  return function(cam,w,h,matrix){
   if(gl.isContextLost())return null;
   const {f,cx,cy}=cam,k=min(1.38,1410/w,945/h);
   const r=max(1,Math.round(w*k)),s=max(1,Math.round(h*k));
   if(layer.width!==r||layer.height!==s){layer.width=r;layer.height=s;gl.viewport(0,0,r,s)}
   if(selected!==tex){
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(tex.buffer));
    gl.generateMipmap(gl.TEXTURE_2D);selected=tex
   }
   gl.uniformMatrix3fv(view,false,matrix);gl.uniform3f(eye,cam.x,cam.y,cam.z);
   gl.uniform1i(relief,!!globalThis.CinematicOcean?.aaa);
   gl.uniform3f(mist,skyR/255,skyG/255,skyB/255);
   gl.uniform4f(lens,f*2/w,-f*2/h,cx*2/w-1,1-cy*2/h);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.drawElements(gl.TRIANGLES,length,gl.UNSIGNED_SHORT,0);
   return layer
  }
 }
 function render(g,cam,w,h,t,id=0,preview=false){
  if(!patches)build();
  const started=performance.now(),s=min(1,840/w,560/h)*scale;
  const width=Math.round(w*s),height=Math.round(h*s);
  if(!width||!height)return;
  const {x,y,z,f,yaw,pitch,roll,cx,cy}=cam;
  const sy=sin(yaw),oy=cos(yaw),sp=sin(pitch),op=cos(pitch),sr=sin(roll),or=cos(roll);
  const mx=oy*or+sy*sp*sr,my=-op*sr,mz=-sy*or+oy*sp*sr;
  const nx=-oy*sr+sy*sp*or,ny=-op*or,nz=sy*sr+oy*sp*or;
  const ax=sy*op,ay=sp,az=oy*op;
  tex=palette[id];
  skyR=id?47:131;skyG=id?82:139;skyB=id?134:151;
  let layer;
  if(!offline){
   try{
    hardware??=gpu();
    layer=hardware?.(cam,w,h,[mx,nx,ax,my,ny,ay,mz,nz,az]);
    if(!layer)offline=true
   }catch(error){offline=true}
  }
  if(layer)g.drawImage(layer,0,0,w,h);
  else{
   if(!canvas||R!==width||S!==height){
    R=width;S=height;
    canvas=canvas||document.createElement('canvas');canvas.width=R;canvas.height=S;
    gc=canvas.getContext('2d');frame=gc.createImageData(R,S);rgba=new Uint32Array(frame.data.buffer);
    zBuf=new Float32Array(R*S);cache=null
   }
   const stamp=preview?[x,y,z,f,yaw,pitch,roll,cx,cy,id].join(','):'';
   if(!stamp||cache!==stamp){
    cache=stamp;rgba.fill(0);zBuf.fill(0);
    for(const group of patches){
     const rx=group.x-x,ry=26-y,rz=group.z-z;
     const center=rx*ax+ry*ay+rz*az;
     if(center< -84||center>1724)continue;
     const side=rx*mx+ry*my+rz*mz,drop=rx*nx+ry*ny+rz*nz;
     const far=center+84;
     if(side>84+far*(w-cx)/f||side< -84-far*cx/f||drop>84+far*(h-cy)/f||drop< -84-far*cy/f)continue;
     for(let j=group.j;j<=min(cols-1,group.j+8);j++){
      for(let i=group.i,k=(j*cols+i)*3;i<=min(cols-1,group.i+8);i++,k+=3){
       const a=xyz[k]-x,b=xyz[k+1]-y,c=xyz[k+2]-z;
       const d=a*ax+b*ay+c*az,iz=d>2?1/d:0;
       xy[k]=(cx+f*(a*mx+b*my+c*mz)*iz)*s;
       xy[k+1]=(cy+f*(a*nx+b*ny+c*nz)*iz)*s;
       xy[k+2]=iz
      }
     }
     for(let u=0;u<group.cells.length;u++){
      const i=group.cells[u],k=i*3,tx=(i%cols)*step,ty=(i/cols|0)*step;
      triangle(k,k+3,k+3*cols,tx,ty,step,0,0,step);
      triangle(k+3*cols+3,k+3*cols,k+3,tx+step,ty+step,-step,0,0,-step)
     }
    }
    gc.putImageData(frame,0,0);
    if(!preview&&scale>.68){
     slow=performance.now()-started>5.5?slow+1:max(0,slow-1);
     if(slow>4){scale*=.82;slow=0}
    }
   }
   g.drawImage(canvas,0,0,w,h);
  }
  function point(X,Y,Z){
   const a=X-x,b=Y-y,c=Z-z,d=a*ax+b*ay+c*az,k=f/d;
   return [cx+(a*mx+b*my+c*mz)*k,cy+(a*nx+b*ny+c*nz)*k,d,k]
  }
  function show(p,limit=1060){
   if(p[2]<11||p[2]>limit||p[0]<0||p[0]>=w||p[1]<0||p[1]>=h)return false;
   // A handful of small props are composited after the coast. When the
   // depth buffer lives on the GPU, avoid a synchronous readback by
   // walking their sight lines through the same grid on the CPU.
   if(layer){
    const dx=(p[0]-cx)/f,dy=(p[1]-cy)/f;
    const vx=ax+mx*dx+nx*dy,vy=ay+my*dx+ny*dy,vz=az+mz*dx+nz*dy;
    const spacing=step*unit;
    for(let d=p[2]-spacing;d>0;d-=spacing*.67){
     const level=y+vy*d;
     if(level>68)break;
     const i=Math.round((x+vx*d)/spacing+cols/2),j=Math.round((z+vz*d)/spacing+cols/2);
     if(i>=0&&i<cols&&j>=0&&j<cols&&xyz[(j*cols+i)*3+1]>level+2)return false
    }
    return true
   }
   const iz=zBuf[(p[1]*s|0)*R+(p[0]*s|0)];
   return !iz||(p[2]-8)*iz<1
  }
  function poly(points,color){
   g.beginPath();g.moveTo(points[0][0],points[0][1]);
   for(let j=1;j<points.length;j++)g.lineTo(points[j][0],points[j][1]);
   g.closePath();g.fillStyle=color;g.fill()
  }
  function flare(p,size,c){
   const glow=g.createRadialGradient(p[0],p[1],0,p[0],p[1],size);
   glow.addColorStop(0,'#fff9d9');glow.addColorStop(.19,c+'a6');glow.addColorStop(.43,c+'44');glow.addColorStop(1,c+'00');
   g.fillStyle=glow;g.fillRect(p[0]-size,p[1]-size,2*size,2*size)
  }
  g.save();
  // A suspended road across the central sound is a fixed landmark.
  // Draw its deck, cables and low towers in the same camera as the islands.
  // Every span is clipped against the hills, including from the reverse side.
  function crossing(){
   const [[west,channel],[east]]=bridge;
   const far=z>channel?-1:1;
   const center=point((west+east)*.5,deck,channel);
   if(center[2]<-153||center[2]>1460)return;
   if(center[2]>155){
    const r=190*f/(center[2]-155);
    if(center[0]+r<0||center[0]-r>w||center[1]+r<0||center[1]-r>h)return
   }
   const steel=id?'#3a475e':'#532f26',face=id?'#7d777b':'#ac5639',sun=id?'#d5bdd2':'#eea67b';
   const pier=id?'#33495e':'#706c60',asphalt=id?'#425672':'#5b5e59';
   const cable=id?'#96acc6':'#78483a',lamp=id?'#ffd691':'#ffe8af';
   const fade=sat((1340-center[2])/560);
   const visible=(v,pad=0)=>v[2]>8&&v[2]<1460&&v[0]>=-pad&&v[1]>=-pad&&v[0]<=w+pad&&v[1]<=h+pad;
   function post(x,y,d){return point(x,y,channel+d)}
   function stroke(a,b,c,diameter){
    if(a[2]<5||b[2]<5)return;
    g.strokeStyle=c;g.lineWidth=max(.55,min(12,diameter*(a[3]+b[3])*.5));
    g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()
   }
   function band(x,y,width,length,fill){
    poly([post(x-width,y,-length),post(x-width,y,length),post(x+width,y,length),post(x+width,y,-length)],fill)
   }
   // Main cables hang lower midway between towers. Their outline is
   // continuous across the side spans and terminates at the shore.
   function cableHeight(x){
    if(x<towers[0])return roadY(x)+41*((x-west)/(towers[0]-west))**1.54;
    if(x>towers[1])return roadY(x)+41*((east-x)/(east-towers[1]))**1.54;
    return deck+5+36*((x-15)/81)**2
   }
   const spans=[];
   for(const segment of roadway){
    const {x,X,y:lo,Y:hi}=segment,dx=X-x,m=.5*(x+X),p=post(m,(lo+hi)/2,0);
    if(!visible(p,p[3]*35)||!show(p,1430)&&!show(post(x,lo,0),1430)&&!show(post(X,hi,0),1430))continue;
    spans.push({...segment,p});
    // A displaced shadow drapes across the water under the road.
    if(x> -100&&X<107){
     g.globalAlpha=.29*fade;
     band(m+15,0,.51*dx,6,'#061725');
    }
   }
   g.globalAlpha=fade;
   for(const u of towers){
    if(!show(post(u,6,0),1350))continue;
    band(u,.15,4.5,11,id?'#576d86':'#bfb4a1');
    for(const side of [-1,1]){
      const a=post(u,0,side*5.8),b=post(u,deck,side*5.8);
      stroke(a,b,steel,5.8);stroke(a,b,pier,4.1)
    }
   }
   for(const {x,X,y:lo,Y:hi,p} of spans){
    const slab=(dy,r,color)=>{
      const q=[post(x,lo+dy,-r),post(x,lo+dy,r),post(X,hi+dy,r),post(X,hi+dy,-r)];
      if(q.every(a=>a[2]>2))poly(q,color)
    };
    slab(-1.45,6.7,steel);
    slab(0,6.2,asphalt);
    if(p[3]>.75)stroke(post(x+1,roadY(x+1)+.05,0),post(X-1,roadY(X-1)+.05,0),id?'#9e9b94':'#d5c8a5',.30);
    for(const side of [-1,1]){
     const edge=side*6.2;
     stroke(post(x,lo-.68,edge),post(X,hi-.68,edge),steel,1.48);
     stroke(post(x,lo+.7,side*6),post(X,hi+.7,side*6),face,1);
     if(id)stroke(post(x,lo+1,side*6),post(X,hi+1,side*6),'#ffbc6c',.37)
    }
   }
   for(const side of [far,-far]){
    const d=side*6;
    for(const {x,X,p} of spans){
     const a=post(x,cableHeight(x),d),b=post(X,cableHeight(X),d);
     g.globalAlpha=fade*(id?.68:.84);
     stroke(a,post(x,roadY(x),d),cable,.39);stroke(a,b,steel,1);
     if(p[3]>.85)stroke(post(x,cableHeight(x)+.32,d),post(X,cableHeight(X)+.32,d),sun,.36);
     if(id&&side!==far&&visible(a)){
       g.globalAlpha=.95*fade;
       const light=post(x,roadY(x)+1.6,d);
       flare(light,min(5,2.2*p[3]),'#ffb654')
     }
    }
    g.globalAlpha=fade;
    for(const u of towers){
     const a=post(u,deck,d),b=post(u,cap,d);
     if(!show(a,1370)&&!show(b,1370))continue;
     stroke(a,b,steel,4.1);stroke(a,b,face,2.65);
     stroke(post(u-1,deck,d),post(u-1,cap,d),sun,.69);
     if(side===far)for(const y of [cap-3,cap-14,cap-25]){
       stroke(post(u,y,d),post(u,y,-d),steel,2.6);
       stroke(post(u,y+.62,d),post(u,y+.62,-d),face,1.76)
     }
     if(visible(b)){
      g.globalAlpha=fade*(id?.85:.47);flare(b,min(6,2.5*b[3]),'#ff6036');
      g.globalAlpha=fade;g.fillStyle=lamp;g.fillRect(b[0]-.6,b[1]-.6,1.25,1.25)
     }
    }
   }
   g.globalAlpha=1
  }
  if(id)for(const c of villages){
   const p=point(...c);
   if(show(p,690))flare(p,min(7,p[3]*2.2),'#ffae4b')
  }
  for(const [u,v,m] of lights){
   const p=point(u,v,m),q=point(u,v+13,m);
   if(!show(q)||!show(p))continue;
   const d=p[2],co=cos(yaw),si=sin(yaw);
   const side=(a,b)=>point(u+co*a,v+b,m-si*a);
   g.globalAlpha=.97-.00061*d;
   poly([side(-1.95,-.8),side(-1.01,11.8),side(1.01,11.8),side(1.95,-.8)],id?'#7892ad':'#eadfc8');
   poly([side(-1.85,-.6),side(-1,11.7),side(.21,11.7),side(.66,-.6)],id?'#384762':'#878579');
   poly([side(-1.57,4.3),side(-1.31,7.5),side(1.31,7.5),side(1.57,4.3)],id?'#4b3439':'#89432c');
   poly([side(-1.7,11.4),side(-1.7,12.45),side(1.7,12.45),side(1.7,11.4)],'#302f2c');
   poly([side(-1.2,12.4),side(-1.2,14.3),side(1.2,14.3),side(1.2,12.4)],'#aca89c');
   poly([side(-1.7,14),side(0,15.5),side(1.7,14)],'#682e22');
   const pulse=max(0,cos(t*2.14+u*.31-yaw))**15;
   g.globalAlpha*=.17+pulse*.8;flare(q,min(21,4+q[3]*6),'#ffbc51')
  }
  for(const b of boats){
   const phase=sin(t*.047+b.phase),a=b.angle+(cos(t*.047+b.phase)<0?Math.PI:0);
   const U=b.x+sin(b.angle)*67*phase,V=b.z+cos(b.angle)*67*phase;
   const p=point(U,0,V);
   if(!show(p,840))continue;
   const ship=(dx,dz,y=0)=>point(U+cos(a)*dx+sin(a)*dz,y,V-sin(a)*dx+cos(a)*dz);
   const fade=sat((840-p[2])*.0027),len=sqrt(max(.001,1-phase*phase));
   for(let j=0;j<3;j++){
    const u=-6-j*21*len,v=u-22*len,r=2+j*4*len;
    if(ship(0,v)[2]<8)break;
    g.globalAlpha=fade*(id?.25:.44)*len*(1-j/3);
    for(const side of [-1,1])poly([ship(side*r,u),ship(side*(r+4*len),v),ship(side*(r+2*len),v),ship(side*(r-1.2),u)],'#dbedeb');
    g.globalAlpha*=.47;
    poly([ship(-2,u),ship(-2.8,v),ship(2.8,v),ship(2,u)],'#d7efef')
   }
   g.globalAlpha=fade*.8;
   poly([ship(-2,-6),ship(-2.35,3),ship(0,7),ship(2.35,3),ship(2,-6)],'#151d27');
   poly([ship(-1.84,-6,1),ship(-2.11,3,1),ship(0,7,1),ship(2.11,3,1),ship(1.84,-6,1)],id?'#8693a9':'#eeeee0');
   poly([ship(-1.67,-2,2),ship(-1.67,2,2),ship(1.67,2,2),ship(1.67,-2,2)],'#394552');
   poly([ship(-1.42,-2,2.5),ship(-1.42,1.2,2.5),ship(1.42,1.2,2.5),ship(1.42,-2,2.5)],id?'#76859a':'#faf5e5');
   if(id)flare(ship(0,2,2),min(8,p[3]*3),'#ffda86')
  }
  if(globalThis.CinematicOcean?.enabled)CinematicOcean.shore(g,cam,point,show,id);
  crossing();
  g.restore()
 }
 // One signed elevation field feeds both navigation and the submerged mesh.
 function seabed(x,z){
   const c=render.chart(),u=mid+x/unit,v=mid+z/unit,i=floor(u),j=floor(v);
   if(i<0||j<0||i>=N-1||j>=N-1)return -90;
   const k=j*N+i,fx=u-i,fz=v-j,a=c.bed;
   return (a[k]*(1-fx)+a[k+1]*fx)*(1-fz)+(a[k+N]*(1-fx)+a[k+N+1]*fx)*fz
 }
 // Local, fogged terrain mesh. Clip against the near plane before drawing,
 // and use the same ground elevation as the collision system.
 render.seabed=seabed;
 render.underwater=(g,cam,w,h,project,t=0)=>{
   const cinema=globalThis.CinematicOcean?.enabled;
   const grid=16,radius=320,x0=floor(cam.x/grid)*grid,z0=floor(cam.z/grid)*grid,rows=[];
   const n=radius/grid,verts=[];
   for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
     const x=x0+i*grid,z=z0+j*grid,y=seabed(x,z);
     verts.push({x,y,z,p:project(x,y,z)})
   }
   const stride=2*n+1;
   for(let j=0;j<stride-1;j++)for(let i=0;i<stride-1;i++){
     const k=j*stride+i,a=verts[k],b=verts[k+1],c=verts[k+stride+1],d=verts[k+stride];
     const dist=Math.hypot(a.x-cam.x,a.z-cam.z);
     if(dist>radius||[a,b,c,d].every(v=>v.p.d<3))continue;
     for(const vs of [[a,b,c],[a,c,d]]){
       const p=vs.map(v=>v.p);if(p.every(q=>q.d>3)&&(p.every(q=>q.x<0)||p.every(q=>q.x>w)||p.every(q=>q.y<0)||p.every(q=>q.y>h)))continue;
       rows.push({vs,dist,depth:p.reduce((n,q)=>n+q.d,0)/3})
     }
   }
   rows.sort((a,b)=>b.depth-a.depth);
   g.save();
   for(const {vs,dist} of rows){
     const ring=[];
     for(let i=0;i<3;i++){
       const a=vs[i],b=vs[(i+1)%3],ok=a.p.d>=3,next=b.p.d>=3;
       if(ok)ring.push(a.p);
       if(ok!==next){const u=(3.01-a.p.d)/(b.p.d-a.p.d);ring.push(project(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u,a.z+(b.z-a.z)*u))}
     }
     if(ring.length<3)continue;
     const [a,b,c]=vs,avg=(a.y+b.y+c.y)/3,slope=(max(a.y,b.y,c.y)-min(a.y,b.y,c.y))/grid;
     const caustic=cinema?32*Math.exp(avg/42)*Math.pow(1-abs(sin(.23*a.x+t*1.4+cos(.22*b.z-t))),3):0;
     const variation=sin(a.x*.27+a.z*.13)*3+cos(a.x*.09-a.z*.19)*2+caustic;
     const light=sat(.72+(b.y-a.y)*.014-(c.y-b.y)*.022),fog=1-Math.exp(-dist/175);
     const rock=sat(slope*.9),shallowness=sat((avg+85)/80),r=20+light*24+rock*14+variation,gr=54+light*30+shallowness*15+variation,bl=58+light*24+variation;
     const color='rgb('+Math.round(r*(1-fog)+12*fog)+','+Math.round(gr*(1-fog)+49*fog)+','+Math.round(bl*(1-fog)+66*fog)+')';
     g.globalAlpha=1-fog*.38;g.fillStyle=color;g.strokeStyle=color;g.lineWidth=.7;
     g.beginPath();ring.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();g.stroke()
   }
   g.restore()
 };
 render.roadAt=roadY;
 render.groundAt=(x,z)=>{
   const {landMesh:h}=render.chart();
   const u=(mid+x/unit)/step,v=(mid+z/unit)/step;
   if(u<0||v<0||u>=N/step-1||v>=N/step-1)return 0;
   const k=(floor(u)+N*floor(v))*step,a=u%1,b=v%1;
   return a+b<=1?h[k]*(1-a-b)+h[k+step]*a+h[k+step*N]*b:
     h[k+step+step*N]*(a+b-1)+h[k+step]*(1-b)+h[k+step*N]*(1-a)
 };
 render.impact=(x,y,z,r)=>{
   const {height,bridge:[[west,channel],[east]]}=render.chart();
   const dz=abs(z-channel);
   if(x>=west-r&&x<=east+r&&dz<=6.7+r&&y>=min(roadY(x-r),roadY(x+r))-1.45-r&&y<=roadY(x<15?min(x+r,15):max(x-r,15))+1.2+r)return 'Bridge';
   if(dz<=9+r&&min(abs(x-towers[0]),abs(x-towers[1]))<=3+r&&y<=cap+r)return 'Bridge';
   const land=height[floor(mid+z/unit)*N+floor(mid+x/unit)];
   return y<=land+r?(land?'Ground':'Water'):null
 };
 render.chart=()=>{if(!chart)build();return chart};
 if(typeof window!=='undefined'){
  if(window.requestIdleCallback)window.requestIdleCallback(build,{timeout:1100});
  else if(window.setTimeout)window.setTimeout(build,830)
 }
 return render
})();

