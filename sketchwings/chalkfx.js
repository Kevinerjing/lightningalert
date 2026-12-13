// Chalk on glass. Every stroke is a function of the flight clock so pausing,
// replaying and drawing the same frame twice leave the flecks in place.
(() => {
  'use strict';
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI,white='#fffef0';
  const teams=[['#86ffdf','#64d4ff'],['#ffaf85','#ff736f']];
  const unit=x=>Math.min(1,Math.max(0,x));
  const particles=Array.from({length:44},(_,i)=>{
    const angle=i*2.39996+.28*Math.sin(i*5);
    return {x:Math.cos(angle),y:Math.sin(angle),s:.5+.5*Math.cos(i*13.739),w:.5+.5*Math.sin(i*1.521+2.36)};
  });
  function sparkle(g,x,y,r,color){
    g.beginPath();
    g.moveTo(x,y-r);
    g.quadraticCurveTo(x+.08*r,y-.14*r,x+.78*r,y);
    g.quadraticCurveTo(x+.09*r,y+.06*r,x-.05*r,y+1.16*r);
    g.quadraticCurveTo(x-.13*r,y+.2*r,x-.8*r,y+.05*r);
    g.quadraticCurveTo(x-.13*r,y-.17*r,x,y-r);
    g.strokeStyle=color;
    g.stroke();
  }
  function arrive(g,x,y,span,progress,team){
    if(reduce?.matches || !(progress>0&&progress<1&&span>=10))return;
    const t=progress,palette=teams[team?1:0],width=Math.min(420,span);
    const reach=width*(.49+.117*Math.sin(t*2.85)+.05*t);
    const a=g.globalAlpha*unit(t*9)*unit((1-t)*2.15)*(.53+.47*unit(span/84));
    const pen=.79+width*.0047,small=width<58;
    g.save();
    g.translate(x,y);
    g.lineCap=g.lineJoin='round';
    g.rotate(-.095+.14*t);
    // Slightly off-register passes mimic a second sweep across the chalkboard.
    const start=-.27+1.45*t+4.9*unit((t-.46)/.54);
    const end=-.27+1.45*t+6.12*unit(t*2.9);
    for(let j=0;j<(small?1:3);j++){
      g.globalAlpha=a*[.24,.84,.77][j]*(small?3.25:1);
      g.lineWidth=pen*(small?1.25:[2.8,1.15,.72][j]);
      g.strokeStyle=j===2?white:palette[j];
      if(j===2)g.setLineDash([3*pen,3.5*pen,pen,4*pen]);
      g.beginPath();
      g.ellipse(.5*j,-.8*j,reach*(1+.019*j),reach*(.306+.017*j),-.006*j,start-.13*j,end-.13*j);
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha=a*.84;
    g.lineWidth=pen*.82;
    const total=small?7:32;
    for(let i=0;i<total;i++){
      const p=particles[i],d=reach*(.915+p.s*.23+t*t*.23);
      const px=p.x*d,py=p.y*d*.32-t*t*width*.122*p.w;
      const size=.5+pen*p.w*.76;
      g.fillStyle=i%3===0?palette[0]:white;
      g.fillRect(px,py,size,size*.88);
    }
    // The drawing tip flickers once before releasing the line.
    if(!small){
      const tipX=reach*Math.cos(end),tipY=reach*.306*Math.sin(end);
      sparkle(g,tipX,tipY,pen*3.2,white);
      for(let i=0;i<4;i++){
        const u=unit((t-.07-i*.103)*2.45);
        if(!u||u===1)continue;
        const d=reach*(i<2?.9:.64);
        sparkle(g,(i%2?1:-1)*d,d*(i===0||i===3?-.24:.29)-u*width*.046,pen*4.3*Math.sin(Math.PI*u),i%2?palette[0]:white);
      }
    }
    g.restore();
  }
  function shatter(g,x,y,r,progress,team){
    if(reduce?.matches || !(progress>0&&progress<1&&r>0))return;
    const t=progress,palette=teams[team?1:0];
    const d=Math.min(165,r),pen=.88+.009*d,small=d<23;
    const a=g.globalAlpha*unit((1-t)*1.7)*unit(t*24);
    g.save();
    g.translate(x,y);
    g.lineCap=g.lineJoin='round';
    // A few broken points of a hand-drawn starburst surround the flash.
    if(!small&&t<.57){
      g.globalAlpha=a*.83*unit((.57-t)*3.4);
      g.lineWidth=pen*1.42;
      g.rotate(.16*t);
      for(let i=0;i<6;i++){
        const p=particles[3*i],l=d*(.86+.15*p.w);
        g.beginPath();g.moveTo(l,-.21*d);
        g.lineTo(l+d*(.28+.33*p.s),-.14*d);
        g.lineTo(l+.07*d,.09*d);
        g.strokeStyle=i%2?palette[0]:white;g.stroke();
        g.rotate(tau/6);
      }
      g.rotate(-.16*t);
    }
    for(let i=0;i<(small?10:44);i++){
      const p=particles[i],dist=d*(.87+.83*p.w+.44*t);
      const px=p.x*dist,py=p.y*dist+t*t*d*(.48+.64*p.s);
      const pigment=i%3===0?white:palette[i%2];
      g.globalAlpha=a*(.64+.36*p.w)*unit((1-t-.24*p.s)*3.6);
      if(!small&&i<3){
        g.lineWidth=pen;
        sparkle(g,px,py,pen*(3.7+1.65*p.s)*Math.sin(Math.PI*unit(t*1.3)),pigment);
      }else if(i<(small?4:14)){
        const len=(2+d*.069)*(.7+p.s)*(.9-.6*t);
        const spin=i+t*6*p.w;
        g.lineWidth=pen*(1.28+.75*p.w);
        g.strokeStyle=pigment;
        g.beginPath();g.moveTo(px,py);g.lineTo(px+len*Math.cos(spin),py+len*Math.sin(spin));g.stroke();
      }else{
        const size=.64+pen*p.s;
        g.fillStyle=pigment;g.fillRect(px,py,size,size);
      }
    }
    g.restore();
  }
  globalThis.ChalkFX={arrive,shatter};
})();
