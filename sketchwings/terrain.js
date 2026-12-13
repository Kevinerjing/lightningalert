/* A paper sky over the Summer Keys. The same perspective as the aircraft:
   world Y is up, Z faces north, yaw turns toward positive X. */
var drawWorld = (() => {
  'use strict';
  const TAU = 2*Math.PI, {sin,cos,min,max,abs,floor,sqrt} = Math;
  let seed=232711;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rand();
  const sat=v=>min(1,max(0,v));
  function mix(color,target,k){
    const a=1-k;
    return '#'+(((1<<24)+(((color>>16)*a+(target>>16)*k)<<16)
      +((((color>>8&255)*a)+(target>>8&255)*k)<<8)
      +floor((color&255)*a+(target&255)*k))>>>0).toString(16).slice(1);
  }
  const point=(x,y,z)=>({x,y,z,d:0,u:0,v:0,a:0,b:0});
  const ring=(r,y,t)=>point(sin(t)*r,y,cos(t)*r);
  const islandData=[], clouds=[], ranges=[];
  // Jagged mountain chains with fractured rock faces and snowy ridges.
  for(let layer=0;layer<3;layer++){
    const N=[100,73,48][layer], r=[8700,5630,3660][layer];
    const chain=[], width=TAU/N;
    for(let i=0;i<N;i++){
      const t=i*width, high=range(.35,1), band=.69+.23*sin(7*t+.6*layer)+.08*cos(15*t);
      const h=r*[.21,.136,.079][layer]*high*band;
      const aa=t+width*range(.25,.72);
      const peak=ring(r,h,aa), lower=ring(r*.939,0,aa+width*.16);
      chain.push({back:ring(r,0,t),p:peak,
        left:ring(r,h*range(.12,.46),t),low:lower,
        h,layer,snow:range(.27,.45)});
    }
    ranges.push(chain);
  }
  // Cache a handful of softly shaded, irregular cumulus cutouts at startup.
  const tiles=[];
  function cloudTile(kind){
    if(tiles[kind])return tiles[kind];
    const useOffscreen=typeof OffscreenCanvas!=='undefined' && typeof OffscreenCanvas.prototype.transferToImageBitmap==='function';
    const canvas=useOffscreen?new OffscreenCanvas(410,193):document.createElement('canvas');
    canvas.width=410;canvas.height=193;
    const g=canvas.getContext('2d');
    g.translate(205,161);
    let s=kind*827+31;
    const r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    const ellipse=(x,y,rx,ry,c)=>{
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();
    };
    const shadow='#b9dbf6',middle='#e2f3ff',light='#fffef4';
    let puffs=[];
    const shift=r()*100-50;
    for(let n=-5;n<=5;n++){
      let x=n*28+9*r(),k=1-abs(n)/6;
      let wide=19+r()*18+k*13;
      let deep=(1.15-abs(x-shift)/200)*(kind%3===0?.45:1);
      let tall=7+k*17+max(0,deep*deep)*rangeLocal(20,76);
      puffs.push([x,-tall*.45,wide,tall*.78]);
    }
    function rangeLocal(a,b){return a+(b-a)*r()}
    puffs.push([shift,-37,48+14*r(),(kind%3===0?15:47)+37*r()]);
    for(let j=0;j<3;j++){
      const c=[shadow,middle,light][j], shiftX=-j*3;
      ellipse(4+shiftX,-4-j*5,173-7*j,18-j*2,c);
      for(const [x,y,w,h] of puffs)ellipse(x+shiftX,y-j*4,w,h,c);
    }
    for(let j=0;j<11;j++){
      const x=(r()-.5)*283,y=-19-r()*16*(1-abs(x/162)),w=r()*19+9;
      ellipse(x,y,w,w*.68,middle);
      ellipse(x-2,y+8,w,w*.55,shadow);
    }
    ellipse(0,-1,159,12,shadow);
    for(let j=0;j<10;j++){
      const x=rangeLocal(-164,164),y=rangeLocal(3,16);
      ellipse(x,y,rangeLocal(15,36),rangeLocal(1,4),j%3?shadow:middle);
    }
    for(let j=0;j<8;j++){
      const x=rangeLocal(-177,177),y=rangeLocal(18,24);
      ellipse(x,y,rangeLocal(6,26),1.3,'#f7fcff');
    }
    return tiles[kind]=useOffscreen?canvas.transferToImageBitmap():canvas;
  }
  for(let level=0;level<4;level++){
    const N=[34,24,21,12][level];
    for(let i=0;i<N;i++){
      const t=TAU*(i+range(-.29,.29))/N;
      const r=range(.89,1.13)*[5750,3200,2300,1850][level];
      const elev=[.07,.129,.294,.585][level]*range(.72,1.42);
      const width=[.46,.37,.28,.37][level]*range(.55,1.38);
      clouds.push({pos:ring(r,r*elev+90,t),span:r*width,dy:range(.66,1.14),
        k:floor(rand()*6),alpha:[.73,.91,.93,.94][level],level});
    }
  }
  // Precompute landforms, color bands and treelines in world space.
  const specs=[
    [-362,-214,220,158,67,.22], [321,-264,163,155,49,-.28],
    [-109,180,173,151,68,.51], [546,219,245,160,61,-.61],
    [-638,397,263,172,54,-.58], [233,668,218,143,68,.65],
    [-277,893,171,139,49,-.87], [-835,-683,295,167,68,.9],
    [748,-821,246,163,64,.2], [89,-1093,240,139,52,-.3],
    [-1045,-28,209,180,65,.63],[1134,2,184,303,62,-.5],
    [-1040,931,265,164,65,.4],[1015,908,224,229,54,.34],
    [-714,-1205,159,127,58,-.3],[718,-1426,307,138,69,.2],
    [-661,1398,355,182,69,.38], [338,1369,327,155,59,.65],
    [93,-180,54,49,22,-.27], [-107,-398,53,39,23,.6],
    [471,-501,72,40,28,-.5],[-343,376,60,49,26,-.5],
    [-189,-972,95,61,30,.4],[477,1083,80,60,35,.12],
    [-853,655,80,60,38,.6],[904,-321,81,57,29,0],
    [-586,-4,64,42,22,1.4],[588,564,78,56,24,1.3]
  ];
  const greens=[0x237d66,0x328b64,0x45a664,0x6cbe5e,0xa6d960];
  const rocks=[0x52676c,0x627976,0x748d7d,0x9da883,0xc3c183];
  for(let n=0;n<specs.length;n++){
    const [x,z,rx,rz,H,az]=specs[n];
    const all=[],bands=[[],[],[],[],[],[]], sectors=[],trees=[];
    const N=H>42?16:10, ph=range(0,TAU),ph2=range(0,TAU), peaks=[];
    const shadow=H>38&&n%2===0;
    const make=(x,y,z)=>{const p=point(x,y,z);all.push(p);return p};
    const summit=make(x+rx*.13,H,z-rz*.09);
    for(let i=0;i<N;i++){
      const a=i/N*TAU+range(-.06,.06);
      const rad=1+.13*sin(a*3+ph)+.1*cos(a*5-ph2)+range(-.1,.1);
      const dx=(sin(a)*rx*cos(az)+cos(a)*rz*sin(az))*rad;
      const dz=(cos(a)*rz*cos(az)-sin(a)*rx*sin(az))*rad;
      const ratios=[1.38,1.22,1.105,1.066,.99,.81];
      const dy=H*range(.11,.23);
      for(let j=0;j<6;j++){
        const r=ratios[j]+range(-.012,.012);
        bands[j].push(make(x+dx*r,j>4?dy:0,z+dz*r));
      }
      const r=range(.29,.47);
      peaks.push(make(x+dx*r+rx*.07,H*range(.39,.75),z+dz*r-rz*.07));
    }
    for(let i=0;i<N;i++){
      const k=(i+1)%N;
      const a=bands[4][i],b=bands[4][k],c=bands[5][i],d=bands[5][k],m=peaks[i],p=peaks[k];
      const dx=a.x-x,dz=a.z-z;
      const shade=sat(.54+(-.76*dx+.58*dz)*.45/sqrt(dx*dx+dz*dz)+range(-.09,.09));
      const color=(colors,v)=>colors[min(4,max(0,floor(5*(shade+v))))];
      const cliff=Math.abs(sin(ph+6*i/N))<.25;
      const faces=[
        [[a,b,d,c],cliff?color(rocks,.02):color(greens,.12)],
        [[c,d,p],color(greens,-.05)],
        [[c,p,m],color(greens,.06)],
        [[m,p,summit],color(shadow?rocks:greens,0)]
      ];
      const colors=Array.from({length:17},(_,j)=>faces.map(q=>mix(q[1],0xb7e1e9,j*.05)));
      sectors.push({a,b,c,d,m,p,faces,colors,depth:0});
      if(rand()<.68){
        const h=range(4.6,10.4);
        const tree=make(c.x,c.y,c.z);
        trees.push({pos:tree,h,tops:make(c.x,c.y+h,c.z)});
      }
    }
    islandData.push({x,z,rx,rz,H,r:max(rx,rz)*1.7,all,bands,sectors,trees,summit,dist:0,order:0});
  }
  // Sea flecks are fixed in world space. Their brightness changes in the sun.
  const ripples=[];
  for(let i=0;i<1900;i++){
    const r=2360*sqrt(rand()),t=TAU*rand();
    ripples.push({x:r*sin(t),z:r*cos(t),span:range(7,38),t:range(0,TAU),h:rand()});
  }
  const lightDir=-.60;
  const sun=ring(100000,30600,lightDir);
  const draw=(g,cam,w,h,time=0)=>{
    const {x,y,z,f,cx,cy}=cam, yaw=cam.yaw,pitch=cam.pitch;
    const sy=sin(yaw),sn=sin(pitch),cs=cos(yaw),cp=cos(pitch);
    const roll=cam.roll||0, rcos=abs(cos(roll)),rsin=abs(sin(roll));
    const wx=max(w-cx,cx),hy=max(h-cy,cy),X=wx*rcos+hy*rsin+4,Y=hy*rcos+wx*rsin+4;
    const horizon=f*sn/cp, frustum=X/f,ylimit=Y/f;
    const visible=[],puffs=[];
    const view=p=>{
      const dx=p.x-x,dz=p.z-z,dy=p.y-y;
      const flat=dx*sy+dz*cs;
      p.d=flat*cp+dy*sn;p.a=dx*cs-dz*sy;p.b=flat*sn-dy*cp;
      if(p.d>=4){const k=f/p.d;p.u=p.a*k;p.v=p.b*k}
      return p;
    };
    function fill(points,color,edge=false){
      let a=points[points.length-1],side=a.d>=4;
      g.beginPath();
      for(let k=0;k<points.length;k++){
        const b=points[k],front=b.d>=4;
        if(front!==side){
          const q=(4-a.d)/(b.d-a.d);
          g.lineTo((a.a+q*(b.a-a.a))*f/4,(a.b+q*(b.b-a.b))*f/4);
        }
        if(front)g.lineTo(b.u,b.v);
        a=b;side=front;
      }
      g.closePath();g.fillStyle=color;g.fill();
      if(edge){g.strokeStyle=color;g.stroke()}
    }
    g.save();g.translate(cx,cy);g.rotate(-roll);g.lineJoin='round';g.lineWidth=.8;g.imageSmoothingQuality='low';
    let sky=g.createLinearGradient(0,horizon-f*1.10,0,horizon);
    sky.addColorStop(0,'#2376d1');sky.addColorStop(.47,'#3ea9ec');
    sky.addColorStop(.77,'#81d7fa');sky.addColorStop(1,'#e7fcfd');
    g.fillStyle=sky;g.fillRect(-X,-Y,2*X,2*Y);
    view(sun);
    const sunny=sun.d>0&&abs(sun.u)<X+f*.48;
    if(sunny){
      const r=f*.47,G=g.createRadialGradient(sun.u,sun.v,0,sun.u,sun.v,r);
      G.addColorStop(0,'#fffedf');G.addColorStop(.14,'#fffbc6c7');G.addColorStop(.48,'#ffeeb449');G.addColorStop(1,'#fffbb400');
      g.fillStyle=G;g.fillRect(sun.u-r,sun.v-r,2*r,2*r);
      g.fillStyle='#fffef1';g.beginPath();g.arc(sun.u,sun.v,f*.044,0,TAU);g.fill();
    }
    for(let i=0;i<clouds.length;i++){
      const b=clouds[i];if(i%6===3&&b.level<2)continue;
      let p=view(b.pos);
      if(p.d<=150)continue;
      let size=f*b.span/p.d;
      if(abs(p.u)>X+size*.55||p.v>Y+size*.41||p.v< -Y-size*.12)continue;
      puffs.push(b);
    }
    puffs.sort((a,b)=>b.pos.d-a.pos.d);
    for(const b of puffs){
      const p=b.pos,size=f*b.span/p.d,sh=size*.47*b.dy;
      g.globalAlpha=b.alpha*sat((p.d-150)/400);
      g.drawImage(cloudTile(b.k),p.u-size*.5,p.v-sh*.83,size,sh);
    }
    g.globalAlpha=1;
    if(horizon<Y){
      const sea=g.createLinearGradient(0,horizon,0,horizon+f*1.04);
      sea.addColorStop(0,'#a9e8ed');sea.addColorStop(.15,'#399bd5');sea.addColorStop(.50,'#178ccc');sea.addColorStop(1,'#0c6db7');
      g.fillStyle=sea;g.fillRect(-X,horizon,2*X,Y-horizon);
      // Soft scattered light reflected off the ocean below the sun.
      if(sunny){
        let k=sun.u*cp, r=f*.43;
        let G=g.createLinearGradient(k-r,0,k+r,0);
        G.addColorStop(0,'#fff7b000');G.addColorStop(.5,'#fffddc49');G.addColorStop(1,'#fff7b000');
        g.fillStyle=G;g.fillRect(k-r,horizon,r*2,Y-horizon);
      }
      if(horizon> -Y-f*.60){
        const tones=[['#b5e4eb','#c7edf0'],['#8fc8db','#a5d9e4'],['#649dc1','#7bb4cd']];
        for(const peaks of ranges){
          for(const m of peaks){view(m.left);view(m.p);view(m.back);view(m.low)}
          for(let i=0;i<peaks.length;i++){
            const m=peaks[i],b=peaks[(i+1)%peaks.length],p=m.p;
            if(p.d<=130||abs(p.a)>p.d*frustum+1400)continue;
            const T=tones[m.layer];
            fill([m.back,m.left,p,m.low],T[1],true);
            fill([m.low,p,b.left,b.back],T[0],true);
            if(m.layer<2&&m.h>(m.layer===0?740:415)){
              const lerp=(a,b,k)=>({a:a.a+(b.a-a.a)*k,b:a.b+(b.b-a.b)*k,d:a.d+(b.d-a.d)*k,
                u:a.u+(b.u-a.u)*k,v:a.v+(b.v-a.v)*k});
              fill([p,lerp(p,m.left,m.snow),lerp(p,m.low,.15),lerp(p,b.left,m.snow*.8)],'#e6f7fa');
            }
          }
        }
      }
      // Draw sunlit little strips in batches to avoid per-wave state changes.
      let sparkle=[];
      for(let pass=0;pass<2;pass++){
        g.fillStyle=pass?'#b7f3f588':'#1064a638';
        g.beginPath();
        for(let j=pass;j<ripples.length;j+=2){
          const q=ripples[j],dx=q.x-x,dz=q.z-z,flat=dx*sy+dz*cs,d=flat*cp-y*sn;
          if(d<5||d>2190)continue;
          const a=dx*cs-dz*sy,b=flat*sn+y*cp;
          if(abs(a)>d*frustum+q.span||abs(b)>d*ylimit+3)continue;
          const k=f/d, u=a*k,v=b*k,
            span=min(q.span*k,96)*(1-.14*sin(q.t+time*1.4))*(.5+.5*sat((2200-d)/1300));
          const thick=min(4,max(.65,span*.049));
          g.moveTo(u-span*.55,v);g.lineTo(u+span*.12,v-thick*.57);g.lineTo(u+span*.46,v);g.lineTo(u-span*.23,v+thick*.5);g.closePath();
          if(pass&&q.h>.66)g.rect(u-span*.31,v+thick*2.5,span*.38,thick*.61);
          if(sunny&&abs(u-sun.u*cp)<f*(.05+.18*q.h)&&sin(time*3.4+q.t)>.19)sparkle.push([u,v,span]);
        }
        g.fill();
      }
      g.fillStyle='#fffde2';
      for(const [u,v,len] of sparkle)g.fillRect(u-len*.5,v,len,max(1.1,len*.055));
      for(const island of islandData){
        const dx=island.x-x,dz=island.z-z,dy=island.H*.5-y,
          a=dx*cs-dz*sy,flat=dx*sy+dz*cs,d=flat*cp+dy*sn,b=flat*sn-dy*cp,r=island.r;
        if(d+r<=4||abs(a)>(d+r)*frustum+r||abs(b)>(d+r)*ylimit+r)continue;
        island.dist=sqrt(dx*dx+dz*dz+dy*dy);island.order=d;
        visible.push(island);
      }
      visible.sort((a,b)=>b.dist-a.dist);
      for(const item of visible){
        const {bands,sectors,dist,trees}=item;
        const near=dist<1530,close=dist<970;
        const fog=dist<595?0:dist<1080?1:dist<1530?2:dist<2070?3:4;
        const haze=max(0,min(16,floor((dist-375)/127)));
        for(const p of item.all)view(p);
        if(fog<=2)fill(bands[0],'#3ddcc853');
        fill(bands[1],['#31cec7','#51d6d2','#6dd6db','#89d6da','#a1dae0'][fog]);
        if(fog<3)fill(bands[2],close?'#e5fff3':'#bef4e8');
        fill(bands[3],['#ffdd91','#f8dfac','#ebdfbb','#d6e2cd','#b8dcd9'][fog]);
        fill(bands[4],['#59a457','#65b086','#70af97','#88bead','#9acbbb'][fog]);
        for(const q of sectors)q.depth=q.a.d+q.b.d;
        sectors.sort((a,b)=>b.depth-a.depth);
        for(const q of sectors){
          if(max(q.a.d,q.b.d,item.summit.d)<4)continue;
          if(!near){
            fill([q.a,q.b,item.summit],q.colors[haze][2],true);
          }else{
            const far=q.depth>item.summit.d*2;
            for(let k=0;k<4;k++){
              const j=far?k:3-k;
              fill(q.faces[j][0],q.colors[haze][j],close);
            }
          }
        }
        if(near){
          for(const t of trees){
            const a=t.pos,b=t.tops;
            if(a.d<8||b.d<8||abs(a.u)>X+80||abs(a.v)>Y+50)continue;
            const r=t.h*f/a.d*.40;
            if(r<1.25)continue;
            g.beginPath();g.moveTo(a.u-r,a.v);g.lineTo(b.u,b.v);g.lineTo(a.u+r,a.v);
            g.fillStyle=close?'#216759':'#41836a';g.fill();
            g.beginPath();g.moveTo(a.u-r,a.v);g.lineTo(b.u,b.v);g.lineTo(a.u,a.v-r*.1);
            g.fillStyle=close?'#53a852':'#6ca66c';g.fill();
          }
        }
      }
    }
    g.restore();
  };
  return draw;
})();
