// Surface treatment for the polished mesh. Coordinates are in chalk-board
// space. None of this paint is written back to a saved sketch.
function engraveSkin(g,s,custom,jet,grid,nx,ny,ox,oy,gap,hardware=false){
 const {axis,span,w,h,y0,y1,x0,x1,radius,seat,deep,accent,cream}=s;
 let seed=72439;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const scale=span/465;
 const occupied=(x,y)=>{
   const i=(x-ox)/gap|0,j=(y-oy)/gap|0;
   return i>0&&j>0&&i<nx&&j<ny&&grid[j*nx+i]
 };
 g.save();g.globalCompositeOperation='source-atop';g.lineCap='round';g.lineJoin='round';
 const ink='#0b1729',silver='#eaf8ff';
 function mark(x,y,u,v,c,sz=.65){
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=scale*sz;g.stroke()
 }
 function seam(x,y,u,v,rivets=true){
   mark(x,y,u,v,'#06111ba8',.97);mark(x,y+scale*.79,u,v+scale*.79,'#ebfbff7d',.6);
   if(!rivets)return;
   const n=Math.min(34,Math.hypot(x-u,y-v)/(scale*5.7)|0);
   for(let j=0;j<n;j++){
     const t=(j+.5)/n,px=x+(u-x)*t,py=y+(v-y)*t-scale*1.9;
     mark(px,py,px+.13*scale,py,'#111c2f9c',1.18);
     mark(px,py+.46*scale,px+.16*scale,py+.53*scale,'#fdffffbf',.68)
   }
 }
 // Ragged paint wear and the direction of the brushed alloy stay fixed on
 // the surface when the model rotates. Limit speckle on very small designs.
 for(let i=0;i<3000;i++){
   const x=x0+w*rng(),y=y0+h*rng();
   if(!occupied(x,y))continue;
   const len=scale*(1+rng()**4*17);
   mark(x,y,x+len*.11,y+len,rng()<.5?'#03173121':'#ffffff1e',.18+.46*rng());
 }
 // Inspect every spanwise station. Follow changes in wing sweep instead of
 // clamping rectangular panels onto a triangular or rounded drawing.
 for(const sign of [-1,1]){
   const width=sign<0?axis-x0:x1-axis;
   const sample=[];
   for(let i=0;i<85;i++){
     const t=.17+i*.0096,x=axis+sign*width*t;
     let yA=0,yB=0,longest=0,start=-1;
     for(let j=0;j<=ny;j++){
       const y=oy+(j+.5)*gap;
       if(occupied(x,y)){if(start<0)start=y;continue}
       if(start>=0&&y-start>longest){yA=start;yB=y;longest=y-start}
       start=-1;
     }
     sample.push({x,yA,yB,len:longest,t})
   }
   const station=(i,f)=>{
     const point=sample[i];
     let avg=0,weight=0;
     for(let j=Math.max(i-2,0);j<=Math.min(84,i+2);j++){
       const adjacent=sample[j];
       if(!adjacent.len||Math.abs(adjacent.len-point.len)>span*.067)continue;
       const wt=3-Math.abs(i-j);
       avg+=wt*(adjacent.yA+f*adjacent.len);weight+=wt
     }
     return weight?avg/weight:0
   };
   for(let i=1;i<85;i++){
     const p=sample[i],q=sample[i-1];
     if(!p.len||!q.len||p.len>h*.52||p.len<span*.054||Math.abs(p.len-q.len)>.065*span)continue;
     for(const [f,col,size] of [[.049,'#e4f6ff9e',2.4],[.105,'#10192571',.9],[.74,'#0b172981',1.25],[.763,'#def5ff69',.75],[.937,'#030f2666',1.7]]){
       const y=station(i,f),v=station(i-1,f);
       if(Math.abs(y-v)<span*.03)mark(q.x,v,p.x,y,col,size)
     }
     if(i%15===4){
       seam(p.x,station(i,.746),p.x,station(i,.95),false);
       mark(p.x+sign*scale*2,station(i,.825),p.x+sign*scale*2,station(i,.89),silver+'a3',1.44)
     }
   }
   if(hardware){
     // Follow swept leading and trailing edges. Skip gaps and short chords.
     for(let i=2;i<83;i++){
       const p=sample[i],prev=sample[i-1];
       if(p.len<.07*span||p.len>.51*h||!prev.len||Math.abs(prev.len-p.len)>span*.037)continue;
       const x=p.x,a=station(i,.19),b=station(i,.775);
       if(i%12===0){
         seam(x,a,x,b,true);
         mark(x-sign*scale,a,x-sign*scale,b,ink+'69',.62)
       }
       if(i%2===0){
         mark(x,b,x+scale*.28,b,ink+'b9',1.18);
         mark(x,b+.49*scale,x+scale*.28,b+.49*scale,silver+'d0',.65)
       }
       if(i%16===8&&p.len>.125*span){
         const cy=station(i,.52),r=3.35*scale;
         g.save();g.translate(x,cy);g.rotate(sign*.38);
         g.fillStyle=ink+'34';g.strokeStyle=ink+'ad';g.lineWidth=.71*scale;
         g.beginPath();g.roundRect(-r,-r*1.86,2*r,3.72*r,r*.58);g.fill();g.stroke();
         for(const u of [-1,1])for(const w of [-1,1]){
           mark(u*r*.68,w*r*1.5,u*r*.68+.22*scale,w*r*1.5,ink+'ca',1.1)
         }
         g.restore()
       }
     }
     const stamp=(x,y,words,angle,size)=>{
       if(!occupied(x,y))return;
       g.save();g.translate(x,y);g.rotate(angle);
       g.font='bold '+size*scale+'px monospace';g.textAlign='center';g.textBaseline='middle';
       g.fillStyle='#e7ebda99';g.fillText(words,0,scale*.54);
       g.fillStyle='#0c1a23cf';g.fillText(words,0,0);g.restore()
     };
     if(sample[41].len>span*.13)stamp(sample[41].x,station(41,.69),'NO STEP',sign*.44,4.4);
     if(jet){
       stamp(axis+sign*28,164,'RESCUE',sign*1.47,4.5);
       stamp(axis+sign*43,217,'DANGER INTAKE',sign*1.33,3.95);
       stamp(axis+sign*19,395,'JET BLAST',0,4);
       for(let n=0;n<8;n++){
         const y=260+n*19,x=axis+sign*(n%2?29:32);
         seam(axis+sign*3,y,x,y+5);
         if(n===7)break;
         seam(x,y+5,axis+sign*(n%2?32:29),y+24,false);
         if(n%3===0)for(let l=0;l<6;l++){
           const a=y+6+l*2;
           mark(axis+sign*9,a,axis+sign*20,a+1.5,ink+'a9',1.2);
           mark(axis+sign*9,a+.5,axis+sign*20,a+2,silver+'b8',.57)
         }
       }
       seam(axis+sign*3,238,axis+sign*3,404);
       seam(axis,83,axis+sign*18,90);
     }
   }
   // Lapped rectangles, access panels and a recessed cooling grille.
   for(let j=0;j<6;j++){
     const t=.20+.119*j,y=y0+h*t,r=jet?span*(.057+.036*Math.min(t*3,1)):radius(y,sign);
     if(r<span*.028)continue;
     const x=axis+sign*r*.76;
     seam(x,y,x+sign*r*.32,y-h*.012);
     if(j===0||j===3||j===4)continue;
     const px=axis+sign*r*.9;
     g.save();g.translate(px,y+h*.042);g.scale(sign,1);
     const b=Math.min(r*.132,span*.012),a=h*.025;
     g.fillStyle='#101e3255';g.strokeStyle='#04162899';g.lineWidth=scale*.82;
     g.beginPath();g.roundRect(-b,-a,2*b,2*a,b*.53);g.fill();g.stroke();
     for(let z=-2;z<=2;z++){
       const u=z*a*.345;
       mark(-b*.78,u,b*.78,u-a*.14,ink+'df',1.52);
       mark(-b*.78,u+scale*.66,b*.78,u-a*.14+scale*.66,silver+'a1',.64)
     }
     g.restore()
   }
   // A pair of small amber triangular inspection stencils near the glass.
   const cockpit=jet?{x:360,y:147,rx:18,ry:57}:seat;
   if(cockpit){
     const {x,y,rx,ry}=cockpit;
     g.save();g.translate(x+sign*rx*1.59,y+ry*.1);g.scale(sign*scale,scale);
     g.fillStyle=ink;g.beginPath();g.moveTo(0,-4);g.lineTo(5,4);g.lineTo(-5,4);g.closePath();g.fill();
     g.fillStyle='#ffb349';g.beginPath();g.moveTo(0,-2.35);g.lineTo(3.1,3);g.lineTo(-3.1,3);g.closePath();g.fill();
     g.fillStyle=cream+'e4';g.fillRect(-4,6,8,1);g.fillRect(-4,8,6,.75);
     g.restore()
   }
 }
 if(custom){
   // Scalloped seal around the canopy. Leave hand-drawn glass markings in place.
   if(seat){
     const {x,y,rx,ry}=seat;
     for(let i=0;i<54;i++){
       const t=i*Math.PI/27,px=x+rx*1.129*Math.cos(t),py=y+ry*1.044*Math.sin(t);
       mark(px,py,px+.01,py,'#dcefffcc',1.14)
     }
   }
   // Low visibility service stencils, small flush panels and oil marks.
   for(const dir of [-1,1]){
     for(const [t,f] of [[.598,.64],[.708,.52],[.815,.35],[.878,.52]]){
       const y=y0+h*t,r=radius(y,dir);
       if(r<span*.034)continue;
       g.save();g.translate(axis+dir*r*f,y);g.scale(scale,scale);
       g.fillStyle='#19232272';g.strokeStyle='#141920ac';g.lineWidth=.67;
       const size=Math.min(5,r/scale*.157);
       g.beginPath();g.roundRect(-size,-6,size*2,12,1.5);g.fill();g.stroke();
       g.strokeStyle='#ced6c48c';g.lineWidth=.49;
       g.beginPath();g.moveTo(-size+1,6.63);g.lineTo(size-1,6.63);g.stroke();
       for(let i=0;i<4;i++){
         const j=i*1.52-2.1;
         g.fillStyle=i?'#c8cbc27e':'#bbb99dad';
         g.fillRect(-size*.73,j,size*(1.4-rng()*.56),.78)
       }
       g.restore()
     }
   }
   const ty=y0+h*.762,tr=radius(ty);
   if(tr>span*.045){
     g.save();g.translate(axis,ty);
     g.fillStyle='#e3e2d0b8';g.font='bold '+(tr*.27)+'px monospace';g.textAlign='center';g.textBaseline='middle';
     g.fillText('SW  01',0,0,tr*.93);
     mark(-tr*.34,tr*.22,tr*.34,tr*.22,cream+'7e',.57);g.restore()
   }
 }
 // Multiple sizes of paint wear and streaking follow the airflow. All marks
 // are fixed to the surface, including during a full rotation.
 for(let i=0;i<380;i++){
   const x=x0+w*rng(),y=y0+h*rng();
   if(!occupied(x,y)||seat&&Math.abs(x-seat.x)<seat.rx&&Math.abs(y-seat.y)<seat.ry)continue;
   const r=(2+rng()**3*28)*scale;
   const shade=g.createRadialGradient(x,y,0,x,y,r);
   const col=rng()<.46?'#b1b39b':'#111b21';
   shade.addColorStop(0,col+(custom?'31':'15'));shade.addColorStop(1,col+'00');
   g.fillStyle=shade;g.fillRect(x-r,y-r,2*r,2*r)
 }
 for(let i=0;i<1600;i++){
   const x=x0+w*rng(),y=y0+h*rng();
   if(!occupied(x,y))continue;
   const k=scale*(1+22*rng()**4);
   mark(x,y,x+.04*k,y+k,rng()<.6?'#0e131d2a':'#f9f1d51c',.42+.74*rng())
 }
 for(let side of [-1,1]){
   for(let i=0;i<40;i++){
     const x=axis+side*(.02+.11*rng())*span,y=y0+(.66+.34*rng())*h;
     const v=(1+rng()**2*6)*scale,d=(8+rng()*53)*scale;
     const stain=g.createLinearGradient(x,y,x,y+d);
     stain.addColorStop(0,'#211f1b38');stain.addColorStop(1,'#22190900');
     g.fillStyle=stain;g.fillRect(x,y,v,d)
   }
 }
 // The outer bevel is part of the mesh. Never stamp the sampling grid
 // into the paint, which would leave a serrated edge at shallow angles.
 g.restore()
}

// Build smooth normals for the curved skin. Flat surfaces use split vertices
// so that a panel edge or thin metallic rim stays sharp from any angle.
function alloyMesh(model){
 const rig=model.rig||model.weaponRig,stride=13;
 let v=model.v,t=model.tri;
 if(rig){
   v=new Float32Array(model.v.length+rig.v.length);v.set(model.v);v.set(rig.v,model.v.length);
   t=new Int32Array(model.tri.length+rig.tri.length);t.set(model.tri);t.set(rig.tri,model.tri.length)
 }
 const base=v.length/6;
 let count=0;
 for(let i=3;i<t.length;i+=4)if(t[i])count+=3;
 const data=new Float32Array((base+count)*stride),idx=new Uint32Array(t.length/4*3);
 const tags=new Int32Array(data.buffer);
 function point(i,j,col){
   const p=i*6,q=j*stride;
   data[q]=v[p];data[q+1]=v[p+1];data[q+2]=v[p+2];
   data[q+6]=v[p+4]/1440;data[q+7]=v[p+5]/1000;
   data[q+8]=col?((col>>16)&255)/255:-1;data[q+9]=((col>>8)&255)/255;data[q+10]=(col&255)/255;
   data[q+11]=v[p+3];if(rig)tags[q+12]=rig.motion[i]||0;
 }
 for(let i=0;i<base;i++)point(i,i,0);
 let j=base,k=0;
 for(let i=0;i<t.length;i+=4){
   const a=t[i]*6,b=t[i+1]*6,c=t[i+2]*6,color=t[i+3];
   const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],u=v[c]-v[a],h=v[c+1]-v[a+1],w=v[c+2]-v[a+2];
   const A=y*w-z*h,B=z*u-x*w,C=x*h-y*u;
   for(let b=0;b<3;b++){
     const n=color?j++:t[i+b];if(color)point(t[i+b],n,color);
     const p=n*stride;data[p+3]+=A;data[p+4]+=B;data[p+5]+=C;idx[k++]=n
   }
 }
 for(let i=0;i<data.length;i+=stride){
   const n=Math.sqrt(data[i+3]**2+data[i+4]**2+data[i+5]**2);
   if(n>1e-8){data[i+3]/=n;data[i+4]/=n;data[i+5]/=n}
   else data[i+4]=1;
 }
 // Group nearby skin patches to reuse transformed vertices. Preserve the
 // original order of decals, fittings and all overlapping hard surfaces.
 if(rig&&model.skinIndices){
   const size=model.skinIndices,ids=new Uint16Array(size/3),bins=new Uint32Array(64*64*2);
   const order=new Uint32Array(size);
   for(let i=0;i<size;i+=3){
     const a=t[i/3*4]*6;
     const id=(Math.floor((v[a]+16)*2)&63)+64*(Math.floor((v[a+2]+16)*2)&63)+(t[i/3*4]&1)*4096;
     ids[i/3]=id;bins[id]+=3
   }
   let offset=0;
   for(let i=0;i<bins.length;i++){const n=bins[i];bins[i]=offset;offset+=n}
   for(let i=0;i<size;i+=3){
     const key=ids[i/3],p=bins[key];bins[key]+=3;
     order[p]=idx[i];order[p+1]=idx[i+1];order[p+2]=idx[i+2]
   }
   idx.set(order)
 }
 return {data,idx}
}

const AlloyRenderer=(()=>{
 const vs=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 uv;
 layout(location=3) in vec4 albedo;
 uniform mat3 pose,eye,lightSpace;
 uniform float focal;
 uniform bool casting;
 out vec3 nWorld,eyeDir,lightPos,local;
 out vec2 paintUV;
 out vec4 tint;
 layout(location=4) in vec4 rig;
 uniform vec4 controls; // bank, pitch, brake, nozzle aperture
 uniform vec2 releaseOffset;
 uniform vec4 systems; // rotor angle, gear, unloaded station, flex
 uniform vec4 wear; // port, starboard, rudder, turbine
 out float burner;
 mat2 rotation(float a){
   float c=cos(a),s=sin(a);
   return mat2(c,s,-s,c);
 }
 void main(){
   vec3 pos=position,n=normal;
   int part=int(rig.x);
   vec3 d=rig.yzw/48.;
   bool hidden=false;
   burner=0.;
   if(part>0){
     float wing=pos.x<0.?wear.x:wear.y;
     if(part<=3){
       float bank=controls.x*sign(d.z);
       float deflect=part==1?.32*bank:part==2?-.34*controls.z+.09*bank:.38*controls.y;
       deflect=mix(deflect,systems.w*.28-.22,wing);
       float angle=d.y>0.?.16*controls.z:deflect;
       if(d.x+d.y>0.){
         mat2 turn=rotation(angle);
         vec2 arm=vec2(0.,d.y-d.x);
         pos.yz+=turn*arm-arm;
         n.yz=turn*n.yz;
       }
       pos.y+=d.z*d.z*.012*systems.w*(1.-wing);
     }else if(part==4&&d.x>0.){
       mat2 yaw=rotation(-.32*controls.x*(1.-wear.z));
       pos.xz+=yaw*vec2(0.,-d.x)+vec2(0.,d.x);
       n.xz=yaw*n.xz;
     }else if(part==5||part==6){
       pos.xy+=d.xy*d.z*controls.w;
       if(part==6)burner=(.65+controls.w*3.)*(1.-wear.w);
     }else if(part==7){
       mat2 spin=rotation(systems.x*d.z);
       pos.xy+=spin*d.xy-d.xy;
       n.xy=spin*n.xy;
     }else if(part==8){
       hidden=wing>=.999;
       mat2 open=rotation(.84*controls.z);
       vec2 arm=vec2(d.y,-d.x);
       pos.yz+=open*arm-arm;n.yz=open*n.yz;
     }else if(part==9){
       hidden=wing>=.999;
       pos.y+=d.x*controls.z;
     }else if(part==10){
       hidden=(d.x<0.?wear.x:wear.y)<.999;
     }else if(part==11){
       hidden=wing>=.999&&abs(pos.x)>1.6;
       if(abs(d.x*8.-systems.z)<.1){
         hidden=hidden||releaseOffset.y>90.;
         pos.yz+=releaseOffset;
       }
     }else if(part==13){
       hidden=wing>=.999&&abs(pos.x)>1.6;
       if(abs(d.x*8.-systems.z)<.1&&abs(d.y)>.5)
         pos.x+=d.y*.085*min(1.,abs(releaseOffset.x)*8.+abs(releaseOffset.y)*2.);
     }else if(part==12){
       hidden=systems.y<.01;
       mat2 drop=rotation(1.57*(1.-systems.y));
       pos.yz+=drop*d.xy-d.xy;
       pos.y+=.41*(1.-systems.y);
       n.yz=drop*n.yz;
     }
   }
   vec3 p=pos*pose;
   lightPos=pos*lightSpace;
   local=position;
   nWorld=eye*(n*pose);
   eyeDir=eye*(-p-vec3(0.,0.,focal));
   paintUV=uv;
   tint=albedo;
   gl_Position=hidden?vec4(2.,2.,2.,1.):casting?vec4(lightPos,1.):vec4(p.xy/18.5,p.z/27.,1.+p.z/focal);
 }`;
 const fs=`#version 300 es
 precision highp float;
 precision highp sampler2DShadow;
 in vec3 nWorld,eyeDir,lightPos,local;
 in vec2 paintUV;
 in vec4 tint;
 uniform sampler2D skin,sky;
 uniform sampler2DShadow shadow;
 uniform vec3 sun;
 uniform vec4 glass;
 uniform float dusk,damaged;
 uniform vec4 controls,wear;
 in float burner;
 uniform bool hasSky,ultra,clearCoat;
 uniform mat3 pose,eye;
 out vec4 frag;
 float grain(vec2 p){
    vec3 t=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);
 }
 vec3 horizon(vec3 r,float isGlass){
   float a=atan(r.x,r.z)/3.14159265+mix(.278,.25,dusk);
   vec2 uv=vec2(a,mix(.589,.498,dusk)-r.y*mix(r.y>0.?.58:.28,.415,dusk));
   float lod=ultra?mix(2.35,.55,isGlass):mix(3.8,1.25,isGlass);
   vec3 env=textureLod(sky,uv,lod).rgb;
   if(!hasSky)env=mix(vec3(.12,.16,.18),vec3(.52,.72,.84),r.y*.5+.5);
   return env;
 }
 float shade(float ndl){
   vec3 st=lightPos*.5+.5;
   st.z-=.00165+.0024*(1.-ndl);
   vec2 d=vec2(.00091,.00048);
   return .25*(texture(shadow,st+vec3(d,0.))+texture(shadow,st-vec3(d,0.))+
     texture(shadow,st+vec3(-d.y,d.x,0.))+texture(shadow,st+vec3(d.y,-d.x,0.)));
 }
 void main(){
   bool flatPanel=tint.r>-.5;
   vec4 pixel=texture(skin,paintUV);
   vec3 albedo=flatPanel?tint.rgb:mix(vec3(.10,.14,.15),pixel.rgb,smoothstep(.08,.49,pixel.a));
   vec3 n=normalize(nWorld),v=normalize(eyeDir);
   if(dot(v,n)<0.)n=-n;
   float facing=clamp(dot(n,v),0.,1.);
   float edge=pow(1.-facing,3.7);
   vec2 hood=(paintUV*vec2(720.,500.)-glass.xy)/max(glass.zw,vec2(.1));
   float isGlass=!flatPanel && local.y>0.?1.-smoothstep(.79,.94,length(hood)):0.;
   // Linear light for the diffuse response, a rough specular lobe for
   // weathered enamel and a much tighter one for canopy glass.
   float metal=flatPanel?.64:mix(.18,.46,smoothstep(.25,.78,min(albedo.r,min(albedo.g,albedo.b))));
   float grey=dot(albedo,vec3(.25,.66,.09));
   albedo=mix(albedo,vec3(grey),flatPanel?.20:.13);
   vec3 base=pow(max(albedo,vec3(.0001)),vec3(2.2));
   vec3 reflectDir=reflect(-v,n);
   vec3 reflected=horizon(reflectDir,isGlass);
   vec3 env=pow(reflected,vec3(2.2));
   float direct=clamp(dot(n,sun),0.,1.);
   float visible=shade(direct);
   vec3 daylight=mix(vec3(1.68,1.21,.73),vec3(.30,.46,.68),dusk);
   vec3 ambient=mix(vec3(.58,.694,.86),vec3(.24,.375,.58),dusk);
   float cavity=flatPanel?1.:mix(.57,1.045,smoothstep(.54,1.12,tint.a));
   float fill=.265+.73*smoothstep(-1.,.88,n.y);
   vec3 paint=base*(ambient*fill*(.75+.25*visible)+daylight*direct*visible)*cavity;
   vec3 halfV=normalize(v+sun);
   float spec=clamp(dot(n,halfV),0.,1.);
   float fresnel=.023+.52*pow(1.-facing,4.);
   float micro=grain(floor(local.xz*vec2(33.,7.)));
   float roughness=mix(.456-.13*metal+.041*micro,.133,isGlass);
   float aa=roughness*roughness;
   float r=aa*aa;
   float denom=1.+spec*spec*(r-1.);
   float ndf=r/(3.141593*denom*denom);
   float k=.125*(roughness+1.)*(roughness+1.);
   float attenuation=direct/((facing*(1.-k)+k)*(direct*(1.-k)+k));
   float halfReflect=.037+metal*.19+.42*pow(1.-clamp(dot(v,halfV),0.,1.),5.);
   vec3 highlight=daylight*visible*.25*ndf*attenuation*halfReflect;
   // Broad sky reflection across the wing and a tight sunlit rim.
   vec3 rim=mix(vec3(.54,.76,1.),vec3(.98,.74,.41),direct);
   paint+=highlight+env*(fresnel+.105*metal)*cavity;
   paint+=rim*edge*(.042+.18*direct*visible)*(1.-.5*dusk);
   // Tint and transmission through the bubble vary with incidence angle.
   // The faint interruption across the surface is the canopy arch.
   float frame=abs(hood.y+.516-.105*hood.x*hood.x);
   vec3 lens=vec3(0.);
   if(!ultra){
   lens=base*.44+env*vec3(.68,.90,1.12)*(.41+.56*edge)+vec3(.002,.004,.007)+highlight;
   lens+=vec3(.22,.11,.025)*(1.-facing)*max(0.,reflectDir.y);
   lens+=vec3(.27,.37,.53)*pow(max(0.,1.-abs(reflectDir.y-.055)),36.)*(1.-.63*dusk);
   lens+=vec3(.48,.31,.13)*smoothstep(.81,.94,length(hood))*.35;
   lens=mix(base*.31,lens,smoothstep(.009,.033,frame));
   }else{
     // Separate dielectric clear coat, reflected sky and gloss on exposed metal.
     float nv=1.-facing;
     float fres=.044+.956*pow(nv,5.);
     float slope=max(length(dFdx(n)),length(dFdy(n)));
     float gloss=clamp(.215+slope*.65,.215,.56);
     float alpha2=gloss*gloss*gloss*gloss;
     float term=spec*spec*(alpha2-1.)+1.;
     float coat=alpha2/(3.14159*term*term);
     vec3 lightSky=mix(vec3(.83,1.06,1.34),vec3(.59,.78,1.16),dusk);
     vec3 skyFill=mix(vec3(.28,.30,.34),lightSky,.5+.5*n.y);
     float horizonBand=exp(-abs(reflectDir.y-.035)*10.);
     vec3 clouds=env*1.45+vec3(.62,.78,1.)*horizonBand*.31;
     float occlusion=mix(.68,1.,visible)*cavity;
     paint=base*(skyFill*.94*occlusion+daylight*direct*visible*1.37);
     paint+=clouds*(.095+.53*fres+metal*.074)*occlusion;
     paint+=highlight*.54+daylight*visible*coat*attenuation*.012;
     paint+=rim*edge*(.105+.20*visible*direct);
     float seal=min(abs(length(hood)-.88),frame);
     float width=clamp(fwidth(seal),.006,.051);
     isGlass=(!flatPanel&&local.y>0.)?1.-smoothstep(.905,.96,length(hood)):0.;
     if(isGlass>0.){
     // Refracted inset with a seat and instrument coaming behind the glass.
     vec3 localView=pose*transpose(eye)*v;
     vec2 p=hood+vec2(-localView.x,localView.z)*vec2(.32,.16);
     vec2 seat=abs(p-vec2(0.,.24))-vec2(.36,.24);
     float cushion=1.-smoothstep(.04,.09,length(max(seat,vec2(0.))));
     float cowl=smoothstep(.30,.39,-p.y+.21*p.x*p.x);
     vec3 inside=mix(vec3(.006,.018,.029),vec3(.043,.082,.093),cushion);
     inside=mix(inside,vec3(.013,.024,.037),cowl);
     {
       // Parallax cockpit insert. Keep the original arch, Fresnel and sun reflection.
       vec2 h=p*vec2(1.,2.35);
       float turn=controls.x*.095;
       vec2 head=h-vec2(turn,.02);
       float helmet=length(head*vec2(1.,.95));
       vec2 torso=abs(h-vec2(0.,.49));
       if(torso.x<.47&&torso.y<.34){
         inside=vec3(.047,.065,.038);
         float belt=abs(torso.x-.14-.43*torso.y);
         if(belt<.061)inside=vec3(.22,.18,.098);
         if(torso.x<.086&&torso.y<.065)inside=vec3(.40,.43,.42);
         if(abs(torso.x-.38)<.033)inside=vec3(.19,.20,.22);
       }
       if(abs(h.x)<.46&&h.y<-.49&&h.y>-.95){
         inside=vec3(.009,.013,.014);
         vec2 lcd=abs(vec2(abs(h.x)-.21,h.y+.70));
         if(lcd.x<.156&&lcd.y<.145)inside=vec3(.005,.085,.063)+vec3(.01,.28,.16)*step(lcd.y,.017);
         if(lcd.x<.025)inside.g+=.14;
       }
       if(helmet<.34){
         inside=vec3(.027,.036,.041);
         if(helmet<.296)inside=vec3(.38,.42,.39)*(.91-head.x*1.6-helmet);
         if(head.y<-.033&&helmet<.297)inside=vec3(.016,.050,.072)+vec3(.22,.46,.60)*(1.-smoothstep(0.,.05,abs(head.y+.14+.25*head.x)));
         if(head.y<-.21&&abs(head.x)<.116)inside=vec3(.071,.084,.051);
       }
       float tube=length((head-vec2(.20,-.23))*vec2(1.,.74));
       if(abs(tube-.20)<.029&&head.y<-.22)inside=vec3(.07+.03*cos(head.x*138.));
       if(abs(h.x)<.25&&abs(h.y+1.08)<.015)inside=vec3(.04,.63,.38);
     }
     float glassF=.13+.77*pow(nv,3.);
     lens=inside+clouds*vec3(.55,.91,1.17)*(glassF+.19)+highlight;
     lens+=vec3(.53,.86,1.)*.32*horizonBand;
     lens+=vec3(1.,.69,.36)*pow(max(dot(reflectDir,sun),0.),80.)*visible;
     lens=mix(vec3(.015,.026,.031)+highlight*.19,lens,smoothstep(.022,.022+width,seal));
     }
   }
   vec3 result=mix(paint,lens,isGlass);
   if(clearCoat&&ultra){
     // Aircraft-space joints, paired fasteners and directional brushed finish.
     vec2 sheet=vec2(abs(local.x)*.55,local.z*.37);
     sheet.y+=floor(sheet.x)*.37;
     vec2 cell=fract(sheet),dist=min(cell,1.-cell);
     vec2 aa=max(fwidth(sheet),vec2(.001));
     float coverage=1.-smoothstep(.065,.23,max(aa.x,aa.y));
     float seam=1.-smoothstep(.003,.009+max(aa.x,aa.y),min(dist.x,dist.y));
     float pin=length(vec2(dist.x-.037,(fract(sheet.y*7.)-.5)*.14));
     float rivet=1.-smoothstep(.006,.012+aa.x,pin);
     float brushed=grain(floor(sheet*vec2(180.,12.)))-.5;
     float panel=grain(floor(sheet))-.5;
     float enamel=(1.-isGlass)*coverage;
     result*=1.+enamel*(.084*panel+.037*brushed-.26*seam-.32*rivet);
     result+=enamel*(.028*rivet+.008*seam)*daylight*visible;
     vec3 sheen=mix(vec3(.018,.085,.14),vec3(.24,.12,.035),smoothstep(.26,.88,facing));
     result+=isGlass*sheen*(.38+.62*edge);
     result+=isGlass*vec3(.38,.57,.64)*exp(-abs(reflectDir.y-.04)*42.);

     float fresnelCoat=.045+.48*pow(1.-facing,5.);
     float lobe=pow(clamp(dot(reflectDir,sun),0.,1.),340.);
     float intact=1.-.65*damaged;
     result=mix(result,env*1.3,fresnelCoat*intact);
     result+=daylight*visible*lobe*intact*(.85+isGlass);
     result+=vec3(.055,.115,.15)*edge*cavity*(1.-dusk*.6);
   }
   if(burner>0.)result+=burner*vec3(1.,.265,.038);
   // Short filmic shoulder keeps a sun glint bright without flattening paint.
   vec3 peaks=max(vec3(0.),result-.68);
   result=result-peaks+peaks/(1.+peaks*3.125);
   result=pow(max(vec3(.0001),result),vec3(.45455));
   // Fine satin finish stays tied to the plane, never to the screen.
   float grit=grain(floor(local.xz*vec2(68.,32.)))-.5;
   result+=(ultra?.009:.033)*grit*(1.-isGlass);
   if(damaged>0.){
     if(ultra&&!flatPanel){
       vec2 cell=local.xz*1.55;
       float id=grain(floor(cell));
       float impact=length(fract(cell)-.5);
       float section=local.x<0.?wear.x:wear.y;
       if(id<.10*damaged+.075*section){
         result*=.32+.68*smoothstep(.07,.28,impact);
         if(impact<.118)result=vec3(.35,.31,.245)*smoothstep(.056,.097,impact);
       }
       if(isGlass>.45&&damaged>.46){
         vec2 crack=hood-vec2(.24,-.26);
         float seam=abs(sin(atan(crack.y,crack.x)*4.+sin(length(crack)*29.)*.24));
         result+=vec3(.38)*(.85-smoothstep(.03,.62,length(crack))*.85)*(1.-smoothstep(.01,.075,seam));
       }
     }
     float scuff=grain(floor(local.xz*3.5));
     result*=1.-damaged*smoothstep(.48,.93,scuff)*.40*smoothstep(-1.,10.,-local.z);
   }
   if(flatPanel&&tint.r>.95&&tint.g>.93&&tint.b>.65)result=mix(result,albedo,.81);
   frag=vec4(clamp(result,0.,1.),1.);
 }`;
 const depthFS=`#version 300 es
 precision highp float;
 void main(){}`;
 function make(){
   const canvas=document.createElement('canvas');
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
   if(!gl)return null;
   function shader(type,src){
     const h=gl.createShader(type);gl.shaderSource(h,src);gl.compileShader(h);
     if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));return h
   }
   const vertex=shader(gl.VERTEX_SHADER,vs);
   function program(src){
     const p=gl.createProgram();gl.attachShader(p,vertex);gl.attachShader(p,shader(gl.FRAGMENT_SHADER,src));gl.linkProgram(p);
     if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
     const props={};
     for(const k of ['releaseOffset','controls','systems','wear','skin','sky','shadow','lightSpace','eye','pose','casting','sun','glass','dusk','damaged','hasSky','focal','ultra','clearCoat'])props[k]=gl.getUniformLocation(p,k);
     return {p,...props}
   }
   const color=program(fs),depth=program(depthFS);
   const verts=gl.createBuffer(),indices=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,verts);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
   for(let i=0;i<4;i++){
     gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,[3,3,2,4][i],gl.FLOAT,false,52,[0,12,24,32][i])
   }
   gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.BYTE,false,52,48);
   function texture(unit){
     gl.activeTexture(gl.TEXTURE0+unit);const tex=gl.createTexture();
     gl.bindTexture(gl.TEXTURE_2D,tex);return tex
   }
   const skin=texture(0),sky=texture(1);
   function param(k,v){gl.texParameteri(gl.TEXTURE_2D,k,v)}
   param(gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);param(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([105,155,202,255]));
   const shadow=texture(2),shadowSize=768;
   gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,shadowSize,shadowSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
   param(gl.TEXTURE_MIN_FILTER,gl.LINEAR);param(gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   param(gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);param(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   param(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);param(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
   const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
   gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
   gl.useProgram(color.p);gl.uniform1i(color.skin,0);gl.uniform1i(color.sky,1);gl.uniform1i(color.shadow,2);
   let current=null,environment=null,length=0;
   const actuators=new WeakMap();
   function render(model,pose,size,show,map,view,hurt,time=0,boost=false,env={}){
     const p=env.airframe,d=p?.parts,demo=env.demo?Math.sin(time*1.55):0;
     let brake=p?.braking?1:Math.max(0,-demo);
     const power=boost?1:Math.min(1,env.throttle??(.7+.27*demo));
     let gear=env.gear??(p?.deckLaunch!=null?clamp((36-p.y)/17,0,1):0);
     let nozzle=boost?.103:power*.12-.125;
     if(p&&model.rig){
       let a=actuators.get(p);
       if(!a||a.life!==p.life||time<a.time||time-a.time>.5){
         a={brake,gear,nozzle,time,life:p.life};actuators.set(p,a)
       }
       const step=1-Math.exp((a.time-time)*9);
       brake=a.brake+=(brake-a.brake)*step;
       gear=a.gear+=(gear-a.gear)*step;
       nozzle=a.nozzle+=(nozzle-a.nozzle)*step;
       a.time=time
     }
     const empty=env.slot??(p?.missileWait>0&&p.mount>0?p.mount-1:-1);
     function motion(program){
       gl.uniform2f(program.releaseOffset,-(env.drop||0),env.travel??(empty<0?0:99));
       gl.uniform4f(program.controls,p?.roll??demo,(p?.pitch??demo*.36)*1.42,brake,nozzle);
       gl.uniform4f(program.systems,env.still?0:time*6*(1-(d?.[3]||0)*.009),gear,empty,
         env.still?0:Math.abs(p?.roll??demo)+Math.sin(time*33)*.14);
       gl.uniform4f(program.wear,(d?.[0]||0)*.01,(d?.[1]||0)*.01,(d?.[2]||0)*.01,(d?.[3]||0)*.01)
     }
     if(gl.isContextLost())return null;
     if(canvas.width!==size)canvas.width=canvas.height=size;
     if(model!==current){
       const mesh=alloyMesh(model);
       gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
       gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.idx,gl.STATIC_DRAW);length=mesh.idx.length;
       gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skin);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1440,1000,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(model.pixels.buffer));
       gl.generateMipmap(gl.TEXTURE_2D);current=model
     }
     const img=drawVista.image?.(map);
     if(img?.naturalWidth&&environment!==img){
       gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sky);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
       gl.generateMipmap(gl.TEXTURE_2D);environment=img
     }
     const sun=drawVista.light?.(map)||[-.599,.076,.797];
     const fromWorld=viewMatrix(view,sun.concat([0,1,0,0,0,1]));
     const x=fromWorld[0],y=fromWorld[3],z=fromWorld[6];
     // Transpose the object-to-camera rotation to move sun into model space.
     let l=pose[0]*x+pose[3]*y+pose[6]*z,u=pose[1]*x+pose[4]*y+pose[7]*z,r=pose[2]*x+pose[5]*y+pose[8]*z;
     const horizontal=Math.hypot(l,r),a=horizontal<1e-6?1:r/horizontal,b=horizontal<1e-6?0:-l/horizontal;
     const lightSpace=[a,0,b,u*b,r*a-l*b,-u*a,-l,-u,-r].map(v=>v/17.8);
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,shadowSize,shadowSize);
     gl.useProgram(depth.p);motion(depth);gl.uniformMatrix3fv(depth.lightSpace,false,lightSpace);gl.uniform1i(depth.casting,1);
     gl.uniform1f(depth.focal,67);gl.clear(gl.DEPTH_BUFFER_BIT);
     gl.drawElements(gl.TRIANGLES,length,gl.UNSIGNED_INT,0);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,size,size);
     gl.useProgram(color.p);motion(color);gl.uniform1i(color.casting,0);
     gl.uniformMatrix3fv(color.lightSpace,false,lightSpace);gl.uniformMatrix3fv(color.pose,false,pose);gl.uniformMatrix3fv(color.eye,false,view);
     gl.uniform1f(color.focal,show?78:67);gl.uniform1f(color.dusk,map);gl.uniform3fv(color.sun,sun);
     gl.uniform1i(color.clearCoat,!!globalThis.CinematicOcean?.aaa);
     gl.uniform1i(color.ultra,model.ultra?1:0);gl.uniform4fv(color.glass,model.glass);gl.uniform1i(color.hasSky,!!environment);gl.uniform1f(color.damaged,hurt);
     gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,length,gl.UNSIGNED_INT,0);
     return canvas
   }
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true});
   canvas.addEventListener('webglcontextrestored',()=>{failed=false;instance=null});
   return render
 }
 let instance,failed=false;
 function draw(...args){
   if(failed)return null;
   try{
     instance??=make();
     if(!instance){failed=true;return null}
     return instance(...args)
   }catch(e){failed=true;console.warn('Using software aircraft lighting.',e.message);return null}
 }
 return {draw}
})();

// Single-pass light model for devices without WebGL. Store the smooth
// normals once and only update brightness when the aircraft banks or turns.
function softwareAlloy(model,m,view,map,light){
 const n=model.v.length/6;
 if(!model.normal)prepareSkinNormals(model);
 const normals=model.normal,v=model.v,s=drawVista.light(map),glass=model.glass;
 const [x,y,z]=[0,3,6].map(i=>view[i]*s[0]+view[i+1]*s[1]+view[i+2]*s[2]);
 const L=Math.hypot(x,y,z-1)||1;
 for(let i=0;i<n;i++){
   const nx=normals[i*3],ny=normals[i*3+1],nz=normals[i*3+2];
   let a=m[0]*nx+m[1]*ny+m[2]*nz,b=m[3]*nx+m[4]*ny+m[5]*nz,c=m[6]*nx+m[7]*ny+m[8]*nz;
   if(c>0){a=-a;b=-b;c=-c}
   const sky=a*view[1]+b*view[4]+c*view[7],reflect=view[7]-2*c*sky;
   const spec=Math.max(0,(a*x+b*y+c*(z-1))/L);
   const canopy=v[i*6+1]>0&&((v[6*i+4]*.5-glass[0])/glass[2])**2+((v[6*i+5]*.5-glass[1])/glass[3])**2<.93;
   const direct=Math.max(0,a*x+b*y+c*z),edge=(1+c)**3;
   const shade=.55+.225*sky+.15*(v[i*6+3]-.75)+(.58-map*.22)*direct;
   light[i]=model.ultra?clamp(shade*1.18+.063-map*.069,.39,1.55):clamp(shade-map*.085,.32,1.31);
   const sheen=Math.max(0,1-Math.abs(reflect-.16)*3.95);
   light[i+n]=((canopy?222:79)*spec**34+edge*(canopy?65:27)+Math.max(0,reflect)*(canopy?39:8)+(canopy?56:7)*sheen)*(1-map*.31);
   if(model.ultra)light[i+n]+=edge*32+spec**78*123+sheen*(canopy?64:19)+Math.max(0,reflect)*13
 }
}
