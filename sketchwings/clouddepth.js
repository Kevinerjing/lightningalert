// Distant scenery rotates with the horizon. This nearer layer lives in the
// flight volume, so it has parallax even on a perfectly straight run.
var drawAir=(()=>{
  'use strict';
  let seed=9421;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const sat=x=>x<0?0:x>1?1:x;
  const ease=x=>x*x*(3-2*x);
  const cards=[],banks=[],seen=[];
  // Generate a handful of translucent textures once. Several scales of
  // smoothed noise break up the edges; offset density gives a sunlit rim.
  function makeCloud(){
    const w=256,h=104,n=w*h,c=document.createElement('canvas');
    c.width=w;c.height=h;
    const night=document.createElement('canvas');
    night.width=w;night.height=h;
    const ctx=c.getContext('2d'),img=ctx.createImageData(w,h),rgba=img.data;
    const dusk=night.getContext('2d'),cold=dusk.createImageData(w,h),blue=cold.data;
    const a=new Float32Array(n);
    for(let b=0;b<20;b++){
      let x0=35+rand()*186,y0=53+rand()*17-23*(1-Math.abs(x0-128)/94);
      const rx=14+rand()*32,ry=10+(1-Math.abs(x0-128)/112)*rand()*26;
      for(let j=Math.max(0,y0-ry|0);j<y0+ry&&j<h;j++){
        let row=1-((j-y0)/ry)**2;
        for(let i=Math.max(0,x0-rx|0);i<x0+rx&&i<w;i++){
          let idx=j*w+i;
          a[idx]=Math.max(a[idx],row-((i-x0)/rx)**2);
        }
      }
    }
    let amp=.86;
    for(let s=24;s>=1;s>>=1){
      let stride=Math.ceil(w/s)+1;
      const noise=Float32Array.from({length:stride*(Math.ceil(h/s)+1)},()=>amp*(rand()-.5));
      for(let y=0;y<h;y++){
        let top=(y/s|0)*stride,dy=ease(y%s/s);
        for(let x=0,i=y*w;x<w;x++,i++){
          const p=top+(x/s|0),dx=ease(x%s/s);
          const u=noise[p]+(noise[p+1]-noise[p])*dx;
          const v=noise[p+stride]+(noise[p+stride+1]-noise[p+stride])*dx;
          a[i]+=u+(v-u)*dy;
        }
      }
      amp*=.58;
    }
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x;
      const density=ease(sat((a[i]-.136)*1.43));
      if(!density)continue;
      const fade=sat(Math.min(x,w-x)/30)*sat(Math.min(y,h-y)/23);
      // A second, finer offset produces a softly scalloped silver lining.
      const rim=(a[i]-(a[i-4*w-7]||0))*.29+(a[i]-(a[i-9*w-17]||0))*.24;
      const relief=(a[i]-a[i-w-1])*.31;
      const light=sat(.30+(52-y)*.011+rim+relief-.13*density);
      const thin=sat(1.07-density)*.68;
      const gold=sat((light-.46)*1.86);
      const alpha=ease(fade)*density*255;
      rgba[i*4]=108+light*125+gold*35+thin*25;
      rgba[i*4+1]=118+light*107+gold*20+thin*24;
      rgba[i*4+2]=132+light*81+gold*5+thin*17;
      rgba[i*4+3]=alpha;
      blue[i*4]=30+light*108+thin*23;
      blue[i*4+1]=65+light*131+thin*21;
      blue[i*4+2]=116+light*131+thin*27;
      blue[i*4+3]=alpha*.87;
    }
    ctx.putImageData(img,0,0);dusk.putImageData(cold,0,0);
    cards.push([c,night]);
  }
  function bank(x,y,z,w,alpha){
    const id=banks.length%5;
    banks.push({x,y,z,w,h:w*(.24+rand()*.18),alpha,id});
    // The apron, core and a smaller offset tower separate as the camera passes.
    banks.push({x:x+w*(rand()-.5)*.49,y:y-w*.06,z:z+w*(rand()-.5)*.57,w:w*1.33,h:w*.14,alpha:alpha*.47,id:(id+2)%5});
    if(y>280)banks.push({x:x+w*(id%2?.21:-.21),y:y+w*.075,z:z-w*.12,w:w*.62,h:w*.26,alpha:alpha*.76,id:(id+3)%5});
  }
  bank(-146,157,-502,196,.74);bank(180,163,-318,258,.68);
  bank(-279,356,-156,246,.58);bank(103,124,3,223,.75);
  bank(236,362,198,249,.65);bank(-157,179,371,197,.58);
  for(let i=0;i<39;i++){
    const rad=Math.sqrt(.16+rand()*.84)*1240,theta=(i+.55*rand())*2.4;
    bank(rad*Math.sin(theta),[84,135,329,414,513][i%5]+rand()*43,rad*Math.cos(theta),155+rand()*238,.42+rand()*.29);
  }
  for(let i=0;i<65;i++){
    const theta=i*2.4,r=rand()*1160,w=46+rand()*92;
    banks.push({x:Math.cos(theta)*r,y:133+rand()*289,z:Math.sin(theta)*r,w,h:w*(.074+rand()*.104),alpha:.12+rand()*.16,id:i%5});
  }
  banks.push({x:72,y:209,z:-566,w:112,h:16,alpha:.24,id:1},
    {x:-87,y:275,z:-374,w:134,h:25,alpha:.19,id:3},
    {x:91,y:231,z:-77,w:112,h:24,alpha:.18,id:4},
    {x:-72,y:197,z:143,w:125,h:21,alpha:.25,id:0});
  // A ragged low bank of marine mist gives low passes a sense of scale.
  for(let i=0;i<33;i++){
    const theta=2.4*i,r=170+rand()*1130,w=68+rand()*108;
    banks.push({x:Math.sin(theta)*r,y:63+rand()*57,z:Math.cos(theta)*r,w,h:w*(.086+rand()*.136),
      alpha:.20+rand()*.22,id:i%5})
  }
  // Most devices have all five ready by the time the first flight starts.
  if(typeof window!=='undefined'){
    const later=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:700}):window.setTimeout(fn,135);
    later(function warm(){
      if(cards.length>=5)return;
      makeCloud();if(cards.length<5)later(warm);
    });
  }
  return function(g,cam,W,H,time,project,sky){
    const id=sky??(typeof drawVista!=='undefined'?drawVista.active:0)??0;
    // Stagger the one-time baking cost, and reuse the same five small maps
    // throughout the match. Distant, close and peripheral cards fade smoothly.
    if(cards.length<5)makeCloud();
    seen.length=0;
    const turn=-cam.roll,co=Math.cos(turn),si=Math.sin(turn),s=Math.abs(si);
    const wind=35*Math.sin(time*.033),drift=25*Math.sin(time*.027);
    let vapor=0;
    for(const b of banks){
      const x=b.x+wind*(.65+.0017*b.y),z=b.z+drift*(1+b.y*.00071);
      // A trace of filtered light as the camera actually enters a cloud.
      if(Math.abs(b.y-cam.y)<b.h*.4){
        const dx=(x-cam.x)/b.w,dy=(b.y-cam.y)/b.h,dz=(z-cam.z)/b.w;
        vapor=Math.max(vapor,b.alpha*ease(sat(1-6.25*(dx*dx+dy*dy+dz*dz))))
      }
      const q=project(x,b.y,z);
      if(q.d<=18||q.d>=1320)continue;
      const k=cam.f/q.d,w=b.w*k,h=b.h*k;
      if(w>2.9*cam.f||q.x<-.52*w||q.x>W+.52*w||q.y<-.52*(h+w*s)||q.y>H+.52*(h+w*s))continue;
      const close=ease(sat((q.d-18)/95))*ease(sat((2.9-w/cam.f)*.52));
      const far=ease(sat((1320-q.d)/655));
      const edge=sat((Math.abs(q.x-W*.5)+Math.abs(q.y-H*.43)*1.7)/(.58*W));
      const opacity=b.alpha*close*far*(.42+.26*edge);
      if(opacity<.019||opacity*h<.74)continue;
      b.xp=q.x;b.yp=q.y;b.wp=w;b.hp=h;b.dist=q.d;b.opacity=opacity;
      seen.push(b);
    }
    if(seen.length>24){
      seen.sort((a,b)=>b.opacity*b.hp-a.opacity*a.hp);seen.length=24;
    }
    seen.sort((a,b)=>b.dist-a.dist);
    g.save();g.rotate(turn);
    for(const b of seen){
      const x=co*b.xp+si*b.yp,y=co*b.yp-si*b.xp;
      g.globalAlpha=b.opacity;
      g.drawImage((cards[b.id]||cards[0])[id],x-b.wp*.5,y-b.hp*.5,b.wp,b.hp);
    }
    g.restore();
    if(vapor>.012){
      g.save();g.globalAlpha=vapor*.20;g.fillStyle=id?'#aad7ff':'#ffe9cb';
      g.fillRect(0,0,W,H);g.restore()
    }
  };
})();
