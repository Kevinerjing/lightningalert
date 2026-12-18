// Bake distant atmospheric detail once per landscape, anchored to compass bearings.
const Scenery=(()=>{
 const layers=[];
 function layer(id){
   if(layers[id])return layers[id];
   const W=id===1?4096:2048,H=id===1?640:384,D=256,canvas=document.createElement('canvas');
   canvas.width=W;canvas.height=H;
   const g=canvas.getContext('2d'),im=g.createImageData(W,H),p=im.data;
   let seed=8451;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>x*x*(3-2*x);
   // Each octave wraps around the bearing axis. Sharpen the valleys of
   // the noise into narrow crests and give the smaller folds less relief.
   function field(rows,start,ridge){
     const data=new Float32Array(W*rows);
     for(let s=start;s>=2;s/=2){
       const n=W/s,a=Float32Array.from({length:n*(Math.ceil(rows/s)+1)},()=>2*rand()-1);
       const gain=(s/start)**.83;
       for(let y=0,k=0;y<rows;y++){
         const t=ease(y%s/s),row=(y/s|0)*n;
         for(let i=0;i<n;i++){
           const j=row+i,l=row+((i+1)%n),v=a[j]+t*(a[j+n]-a[j]),d=a[l]+t*(a[l+n]-a[l])-v;
           for(let x=0;x<s;x++,k++){
             const z=v+d*ease(x/s);
             data[k]+=gain*(ridge?.34-Math.abs(z):z)
           }
         }
       }
     }
     return data
   }
   if(id===1){
     const z=field(D,256,true);
     for(let y=0,i=0;y<D;y++)for(let x=0;x<W;x++,i++){
       const h=1-y/D;
       z[i]=Math.max(0, h*(124+46*Math.sin(x*Math.PI/256)+45*Math.sin(x*Math.PI/1024)+z[i]*110)+z[i]*24+6)
     }
     for(let x=0;x<W;x++){
       let last=H;
       for(let y=D-2;y>0;y--){
         const i=y*W+((x+Math.round(25*Math.sin(y*.018+x*Math.PI/256)))%W+W)%W,h=z[i],top=H-Math.round(h);
         if(top>=last)continue;
         const dx=(z[y*W+((i+5)%W)]-h)/5,dy=h-z[i+W];
         const light=sat((.54+.78*dx+.24*dy)/Math.sqrt(1+dx*dx+dy*dy));
         const snow=sat((h-57-12*Math.abs(dx)-16*dy+rand()*18)/39);
         const haze=.12+.48*(1-y/D)**2+.38*Math.exp(-h/32);
         const rock=29+88*light,white=105+147*light;
         const v=rock+(white-rock)*snow+rand()*11;
         for(let b=top;b<last;b++){
           const j=(b*W+x)*4;
           const lightness=(v*(1-haze)+155*haze);
           p[j]=lightness*.58;
           p[j+1]=lightness*.73+16;
           p[j+2]=lightness*.84+41;p[j+3]=215*sat((H-b)/114)
         }
         last=top
       }
     }
   }else{
     const clouds=field(512,128,false);
     for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){
       const i=(y+56)*W+x,t=y/H,d=clouds[i],shade=sat(.54+(clouds[i-9*W]-d)*.7);
       const warm=sat(2*t-.6),a=sat((d-.15)*1.6)*sat(t*4)*sat((1-t)*10);
       p[k]=90+shade*130+warm*56;p[k+1]=76+shade*127+warm*12;p[k+2]=126+shade*100-warm*42;
       p[k+3]=a*(id===2?176:80)
     }
   }
   g.putImageData(im,0,0);return layers[id]=canvas
 }
 return {layer}
})();
// A panoramic sky above the arena. Each slice samples its own bearing, so banks
// and camera turns move the distant coast with the aircraft's actual heading.
const drawVista=(()=>{
 const skies=['pacific.png','aurora.png'].map((url,i)=>{
   const img=new Image();
   if(!i)img.onerror=()=>{img.onerror=null;img.src='atoll.png'};
   img.src=url;return img
 });
 let strip=null,ready=-1,waiting=-1,reveal=-1000;
 const tau=Math.PI*2;
 const key=[[-.19*Math.PI,.196],[-.39,.34]].map(([yaw,pitch])=>
   [Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]);
 const light=id=>key[id===1?1:0];
 // The panorama contains the distant coast. Inside that coast, a perspective
 // plane carries a continuous, world-aligned reef, surf and moving wavelets.
 // Build both colorways from one periodic elevation field. This runs once.
 let reefs=null,sea=null,water=null,frame=null,scale=1,expensive=0;
 const sat=x=>x<0?0:x>1?1:x, smooth=x=>x*x*(3-2*x);
 const N=512,M=N-1,world=N/885;
 // These stars are directions in the sky, not screen-space particles.
 const stars=Array.from({length:420},(_,j)=>{
   const yaw=j*2.39996323,el=Math.asin(.24+.74*((j*79)%421)/421);
   return [Math.sin(yaw)*Math.cos(el),Math.sin(el),Math.cos(yaw)*Math.cos(el),.41+(j*27%11)*.091]
 });
 function polarLight(g,cam,X,Y,H,time){
   const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
   const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),f=cam.f;
   if(H< -Y+f*.105)return;
   g.save();g.fillStyle='#c9faff';
   for(let i=0;i<stars.length;i++){
     const s=stars[i],z=s[0]*sy+s[2]*cy,d=z*cp+s[1]*sp;
     if(d<.24)continue;
     const x=(s[0]*cy-s[2]*sy)*f/d,y=(z*sp-s[1]*cp)*f/d;
     if(Math.abs(x)>X||Math.abs(y)>Y||y>H-.19*f)continue;
     const r=s[3]*(f>735?1.24:1);
     g.globalAlpha=.35+.12*Math.sin(3.6*i+time*1.41);
     g.fillRect(x-r*.5,y-r*.5,r,r);
     if(s[3]>1.23){
       g.globalAlpha*=.41;
       g.fillRect(x-r*1.7,y-.36,r*3.4,.72);g.fillRect(x-.36,y-r*1.7,.72,r*3.4)
     }
   }
   // Slow undulation, plus a cool veil of reflected color at the horizon.
   const glow=g.createLinearGradient(0,H-f*.79,0,H+f*.16);
   glow.addColorStop(0,'#4ca3fe00');glow.addColorStop(.45,'#26ffd6');
   glow.addColorStop(.80,'#b798f9');glow.addColorStop(1,'#52bac500');
   g.globalAlpha=.051+.032*Math.sin(time*.39+cam.yaw*2);
   g.fillStyle=glow;g.fillRect(-X,H-f*.79,X*2,f*.95);
   g.restore()
 }
 function bake(){
   if(reefs)return;
   const h=new Float32Array(N*N),noise=new Float32Array(N*N);
   const day=new Uint32Array(h.length),night=new Uint32Array(h.length);
   let seed=282201;
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   // Coarse coves, broken rock bands, sandbars and increasingly fine detail.
   let amp=1;
   for(let freq=4;freq<=N;freq*=2){
     const mask=freq-1,step=N/freq;
     for(let k=0;k<freq*freq;k++)noise[k]=(random()-.5)*amp;
     for(let j=0;j<N;j++){
       const y=j/step,ay=(y|0)*freq,by=((y+1)&mask)*freq,v=smooth(y-(y|0));
       for(let i=0,k=j*N;i<N;i++,k++){
         const x=i/step,ax=x|0,bx=(ax+1)&mask,u=smooth(x-ax);
         const top=noise[ay+ax]*(1-u)+noise[ay+bx]*u;
         const bottom=noise[by+ax]*(1-u)+noise[by+bx]*u;
         h[k]+=top*(1-v)+bottom*v;
       }
     }
     amp*=.567
   }
   const pack=(r,g,b,a)=>(r|0)|((g|0)<<8)|((b|0)<<16)|((a|0)<<24);
   for(let j=0;j<N;j++)for(let i=0,k=j*N;i<N;i++,k++){
     const f=h[k]-.052,grain=random(),rough=grain-.5;
     const shore=smooth(sat((f-.15)*4.40));
     // Water only. Painting miniature islands in this repeated texture
     // used to give the night map floating duplicate towns off the coast.
     const deep=9*f+rough*3, current=shore*7+smooth(sat(.62+h[k]*1.25))*5;
     day[k]=pack(35+deep,61+deep+current*.82,79+deep+current*.88,252-26*shore);
     night[k]=pack(6+3*shore+deep*.38,31+deep+current*.95,59+deep+current*1.1,244-31*shore)
   }
   // Two scales of short parallel crests for a moving reflection path.
   const ripples=new Uint8Array(256*256);
   for(let k=0;k<ripples.length;k++)ripples[k]=random()*255;
   for(let j=0;j<256;j++)for(let i=0;i<256;i++){
     const k=j*256+i;
     ripples[k]=(ripples[k]*.37+ripples[j*256+(i-1&255)]*.43+ripples[(j-1&255)*256+i]*.2)|0
   }
   reefs=[day,night,ripples];
 }
 if(typeof window!=='undefined'){
   if(window.requestIdleCallback)window.requestIdleCallback(bake,{timeout:1400});
   else window.setTimeout(bake,340)
 }
 function nearSea(g,cam,X,Y,time,id){
   const f=cam.f,cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
   const high=Math.max(34,cam.y),fog=(id?895:1410)+high*(id?1.76:2.45);
   const top=Math.max(-Y,f*(sp+high/fog)/cp);
   if(top>Y-2)return;
   if(!reefs)bake();
   // Only shade the visible water. Cap the raster budget on tablets and in
   // steep dives; one small buffer survives turns and camera changes.
   if(!sea){
     sea=document.createElement('canvas');sea.width=560;sea.height=320;
     water=sea.getContext('2d');frame=water.createImageData(560,320)
   }
   const start=performance.now();
   const width=Math.ceil(scale*Math.min(560,1.42*X)),height=Math.ceil(scale*Math.min(320,(Y-top)*.73));
   const rgba=frame.data,palette=reefs[id],waves=reefs[2];
   const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),source=key[id];
   const forward=source[0]*sy+source[2]*cy,side=source[0]*cy-source[2]*sy;
   const motion=time*3.7;
   const cinema=globalThis.CinematicOcean?.enabled,bed=cinema?drawCoast.chart().bed:null;
   const inv=1/(world*3.25);
   for(let j=0;j<height;j++){
     const screen=(top+(j+.5)*(Y-top)/height)/f;
     const depth=high/(screen*cp-sp),flat=depth*(cp+screen*sp);
     const dx=depth*2*X/(f*width),du=dx*cy*world,dv=-dx*sy*world;
     let u=(cam.x+sy*flat)*world-(width-1)*du*.5+8192;
     let v=(cam.z+cy*flat)*world-(width-1)*dv*.5+8192;
     const blend=smooth(sat((fog-depth)/(.465*fog)));
     const alpha=blend*255,air=1-blend;
     const reflect=forward>.2?side/forward*flat/dx+width*.5:-9999;
     const spread=1/(width*(id?.245:.046+.108*sat(depth/fog)));
     const strength=sat(1.03-screen*.56)*(id?.26:1.02);
     const haze=(id?9:29)*smooth(sat(depth/1300));
     const compress=sat(1.28-depth/1360);
     let shore=0;
     for(let i=0,p=j*560*4;i<width;i++,p+=4,u+=du,v+=dv){
       const sx=u|0,sy=v|0,fx=(u-sx)*256|0,fy=(v-sy)*256|0;
       const r0=(sy&M)*N,r1=(sy+1&M)*N,c0=sx&M,c1=sx+1&M;
       const a=palette[r0+c0],b=palette[r0+c1],c=palette[r1+c0],d=palette[r1+c1];
       // Interpolate packed channels in pairs to keep reef edges stable.
       const mask=0xff00ff;
       const p0=(((a&mask)*(256-fx)+(b&mask)*fx)>>>8)&mask;
       const p1=(((c&mask)*(256-fx)+(d&mask)*fx)>>>8)&mask;
       const rb=(p0*(256-fy)+p1*fy)>>>8;
       const green=((((a>>8&255)*(256-fx)+(b>>8&255)*fx)*(256-fy)+((c>>8&255)*(256-fx)+(d>>8&255)*fx)*fy)>>>16);
       const gloss=(a>>>24)/255;
       const ripple=waves[((v*2.85+motion)&255)*256+(u*.83&255)];
       const wake=waves[((v*1.65-motion*.77)&255)*256+((u*.51+motion*.32)&255)];
       const wave=(ripple+wake-252);
       const delta=(i-reflect)*spread;
       const glint=strength*gloss/(1+delta*delta);
       const glitter=glint*(86+wave*.49+Math.max(0,wave-29)*3.6);
       const facet=waves[((v*5.1+motion*.65)&255)*256+((u*1.38-motion*.21)&255)]-128;
       const bump=gloss*(facet*.077+wave*(id?.073:.104)+Math.max(0,wave-76)*(id?.48:.92))*compress+haze;
       rgba[p]=(rb&255)+glitter*(id?.16:1.25)+bump*.98+air*39;
       rgba[p+1]=green+glitter+bump+air*36;
       rgba[p+2]=(rb>>>16)+glitter*(id?1:.56)+bump+air*29;
       // Software path retains reef shading, with depth-aware surf and broken glints.
       if(bed){
         if((i&3)===0){
           const x=Math.floor(512+(u-8192)*inv),z=Math.floor(512+(v-8192)*inv);
           const h=x>=0&&z>=0&&x<1024&&z<1024?bed[x+1024*z]:-90;
           shore=h> -13&&h<1?(1+h/14):0
         }
         const sparkle=glint*Math.max(0,wave+facet-63)*2.6;
         const light=shore*(26+wave*.18+Math.max(0,shore-.71)*310)+sparkle;
         rgba[p]+=light*(id?.32:.87);rgba[p+1]+=light;rgba[p+2]+=light*.81
       }
       rgba[p+3]=alpha
     }
   }
   water.putImageData(frame,0,0,0,0,width,height);
   g.drawImage(sea,0,0,width,height,-X,top,2*X,Y-top);
   // Avoid repeated downshifts for shader warm-up or a single slow upload.
   if(scale>.63){
     expensive=performance.now()-start>4.6?expensive+1:Math.max(0,expensive-1);
     if(expensive>8){scale*=.79;expensive=0}
   }
 }
 function prepare(id){
   const src=skies[id];
   if(!src.naturalWidth)return;
   ready=id;strip=document.createElement('canvas');strip.width=src.naturalWidth*2;strip.height=src.naturalHeight;
   const c=strip.getContext('2d'),w=src.naturalWidth,h=src.naturalHeight;
   c.drawImage(src,0,0);
   c.save();c.translate(strip.width,0);c.scale(-1,1);c.drawImage(src,0,0);c.restore();
   // The reverse side of the panorama should not contain a second sunset.
   // Blend the intervening stretch with a sunless section of coastline.
   const join=document.createElement('canvas');join.width=w;join.height=h;
   const a=join.getContext('2d');a.drawImage(src,w*.253,0,w*.58,h,0,0,w,h);
   const fade=a.createLinearGradient(0,0,w,0);
   for(const [p,v] of [[0,0],[.155,1],[.923,1],[.969,.19],[1,0]])fade.addColorStop(p,'rgba(0,0,0,'+v+')');
   a.globalCompositeOperation='destination-in';a.fillStyle=fade;a.fillRect(0,0,w,h);
   c.drawImage(join,w,0);join.width=join.height=1;
   const horizon=h*(id?.5:.589);
   c.drawImage(Scenery.layer(id),0,horizon*(id?.58:.44),2*w,horizon*(id?.54:.56));
 }
 function paint(g,cam,w,h,t,preview=false,id=0,fleet=null){
   paint.active=id;
   if(ready!==id)prepare(id);
   // The map must not switch to an unrelated set of islands while an
   // image downloads. Keep the world and change only the far horizon.
   const selected=id,now=performance.now(),loaded=ready===id;
   if(!loaded)waiting=id;
   if(loaded&&waiting===id){waiting=-1;reveal=now}
   const opacity=loaded?smooth(sat((now-reveal)/350)):0;
   const f=cam.f,cx=cam.cx,cy=cam.cy,cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
   const C=Math.abs(Math.cos(cam.roll)),S=Math.abs(Math.sin(cam.roll));
   const X=Math.ceil(Math.max(cx,w-cx)*C+Math.max(cy,h-cy)*S)+4;
   const Y=Math.ceil(Math.max(cy,h-cy)*C+Math.max(cx,w-cx)*S)+4;
   const H=f*sp/cp,sw=strip?.width||0,sh=strip?.height||0,cut=Math.floor(sh*(selected?.5:.589));
   const a=cam.yaw+(selected?.25:.278)*Math.PI;
   const angle=(x)=>Math.atan2(x*cp,f);
   const base=clamp((cam.y-245)/1200,-.18,.29);
   g.save();g.translate(cx,cy);g.rotate(-cam.roll);
   g.fillStyle=selected?'#092a4b':'#657e99';g.fillRect(-X,-Y,X*2,2*Y);
   if(H<Y){g.fillStyle='#032332';g.fillRect(-X,H,2*X,2*Y+Math.abs(H))}
   if(opacity<1){
     const veil=g.createLinearGradient(0,H-f,0,H+f*.46);
     veil.addColorStop(0,id?'#061c42':'#68809a');
     veil.addColorStop(.57,id?'#276290':'#c8b6a3');
     veil.addColorStop(.685,id?'#816a91':'#ffce91');
     veil.addColorStop(.69,id?'#345379':'#8e9397');
     veil.addColorStop(1,id?'#0d2745':'#254455');
     g.fillStyle=veil;g.fillRect(-X,-Y,2*X,2*Y)
   }
   g.globalAlpha=opacity;
   const n=loaded?Math.min(130,Math.ceil(X/5.3)):0,inc=X*2/(n||1);
   const rate=sw/tau;
   for(let i=0;i<n;i++){
     const left=-X+i*inc,mid=left+.5*inc;
     const a0=angle(left),a1=angle(left+inc+1),u=((a+a0)*rate%sw+sw)%sw;
     const len=Math.max(.1,(a1-a0)*rate);
     const zoom=f*Math.sqrt(1+(mid*cp/f)**2*.23)/Math.pow(cp,1.58);
     const top=zoom*(selected?1.035:1.01),bot=zoom*((selected?1.21:1.48)+base);
     function blit(u0,du,x,dx){
       if(H>-Y)g.drawImage(strip,u0,0,du,cut,x,H-top,dx,top+1);
       if(H<Y)g.drawImage(strip,u0,cut,du,sh-cut,x,H,dx,bot);
     }
     if(u+len<=sw)blit(u,len,left,inc+1.15);
     else{let a=(sw-u)/len*(inc+1.15);blit(u,sw-u,left,a+.7);blit(0,u+len-sw,left+a,inc+1.15-a)}
   }
   g.globalAlpha=1;
   const cinema=globalThis.CinematicOcean;
   if(!cinema?.enabled||!cinema.draw(g,cam,X,Y,t,selected,key[selected]))nearSea(g,cam,X,Y,t,selected);
   if(cinema?.enabled)cinema.wakes(g,cam,t,fleet,X,Y);
   // Soft blue atmospheric haze and a warm glint when facing the sun.
   if(selected)polarLight(g,cam,X,Y,H,t);
   else{
     const a=cam.yaw+.19*Math.PI,vis=Math.cos(a);
     if(vis>.35){
       const dx=-Math.tan(a)*f/cp,dy=H-.196*f/Math.pow(cp,1.58);
       const sun=g.createRadialGradient(dx,dy,0,dx,dy,.7*f);
       sun.addColorStop(0,'rgba(255,240,205,'+(.34*vis)+')');
       sun.addColorStop(.128,'rgba(255,193,116,'+(.22*vis)+')');
       sun.addColorStop(.34,'rgba(255,182,122,'+(.13*vis)+')');
       sun.addColorStop(1,'#ffc77800');
       g.fillStyle=sun;g.fillRect(dx-.7*f,dy-.7*f,1.4*f,1.4*f)
     }
   }
   g.restore();
   if(typeof drawCoast==='function')drawCoast(g,cam,w,h,t,selected,preview);
   g.save();
   const vignette=g.createRadialGradient(w*.5,h*.44,h*.2,w*.5,h*.44,Math.hypot(w*.57,h*.63));
   vignette.addColorStop(0,'#162a4000');vignette.addColorStop(.7,'#07203718');vignette.addColorStop(1,'#04132780');
   g.fillStyle=vignette;g.fillRect(0,0,w,h);
   if(selected){
     g.globalCompositeOperation='saturation';g.globalAlpha=.14;
     g.fillStyle='#949494';g.fillRect(0,0,w,h);
     g.globalCompositeOperation='source-over';g.globalAlpha=1;
     g.fillStyle='#0b142e16';g.fillRect(0,0,w,h);
   }
   g.restore()
 };
 paint.image=id=>skies[id===1?1:0];
 paint.light=light;
 paint.active=0;
 return paint;
})();
