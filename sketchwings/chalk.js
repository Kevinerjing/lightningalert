
// Chalk pigments and a tiled slate grain. All artwork is drawn locally.
const chalkColors=['#ff8d82','#ffda6c','#86efac','#83d8ff','#d4adff','#eef7f3'];
(()=>{
 const paper=document.createElement('canvas');paper.width=paper.height=460;
 const c=paper.getContext('2d'),img=c.createImageData(460,460);
 let seed=22;function r(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
 for(let k=0;k<img.data.length;k+=4){
   const light=125+(r()-.5)*69+(r()-.5)*21;
   img.data[k]=img.data[k+1]=img.data[k+2]=light;img.data[k+3]=255;
 }
 c.putImageData(img,0,0);
 for(let i=0;i<440;i++){
   c.save();c.translate(r()*460,r()*460);c.rotate((r()-.5)*1.3);c.scale(1,.012+r()*.14);
   const clr=r()<.47?'#0d0d0d':'#f0f0f0',fade=c.createRadialGradient(0,0,0,0,0,98);
   fade.addColorStop(0,clr+'18');fade.addColorStop(1,clr+'00');c.fillStyle=fade;c.fillRect(-98,-98,196,196);c.restore()
 }
 document.documentElement.style.setProperty('--grain','url('+paper.toDataURL('image/jpeg',.76)+')');
})();
function chalkJet(c,col){
 const color=chalkColors[col],milk='#e9fff3',gold='#ffda79';
 let s=931;const r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
 c.save();c.lineCap=c.lineJoin='round';
 function pen(d,w,p=color){
  const path=typeof d==='string'?new Path2D(d):d;c.save();c.strokeStyle=p;
  for(let i=0;i<8;i++){
   c.save();c.translate((r()-.5)*w*.85,(r()-.5)*w*.75);c.lineWidth=w*(.33+r()*.54);c.globalAlpha=.21+r()*.14;c.stroke(path);c.restore();
  }
  c.lineWidth=w*.31;c.globalAlpha=.78;c.stroke(path);c.restore();
 }
 function part(d,w=4.5,shade=.22,p=color){
   const path=new Path2D(d);
   c.save();c.clip(path);
   c.fillStyle='#17383a';c.fillRect(140,0,440,500);
   c.fillStyle=p;c.globalAlpha=shade;c.fillRect(140,0,440,500);
   c.strokeStyle=p;c.lineCap='round';
   for(let y=-100;y<670;y+=3+r()*2.7){
     c.globalAlpha=.12+r()*.31;c.lineWidth=.84+r()*3;
     c.beginPath();c.moveTo(120,y+85);c.lineTo(530,y-71+r()*12);c.stroke()
   }
   c.restore();pen(path,w,p);
 }
 function pair(fn){c.save();fn();c.translate(720,0);c.scale(-1,1);fn();c.restore()}
 pair(()=>{
   part('M319 334L236 390 241 408 323 408 337 384Z',4,.17);
   part('M324 381L289 482 338 439 354 365Z',3.2,.1);
   pen('M250 397L307 396M294 470L329 427',1.5,milk);
   part('M320 194L157 351 304 297 336 264Z',4.5,.14);
   pen('M166 345L310 278M249 271L219 325M301 213L293 295',2.1);
   pen('M196 316L184 342M204 309L191 337',3.2,gold);
   for(const [x,y] of [[236,230],[277,202]]){
     c.save();c.translate(x,y);
     part('M-7 61Q-13 4 0 0Q12 4 8 50L6 65Z',2.45,.14,milk);
     pen('M-6 19H6M-7 26H7',1.65,gold);c.restore()
   }
 });
 part('M360 12Q347 49 338 116L334 152 318 176 313 257 321 359 326 418 394 418 399 359 407 257 402 176 386 152 382 116Q373 49 360 12Z',4.7,.21);
 pen('M346 70Q360 65 374 70M334 146L344 189 347 257 360 294 373 257 376 189 386 146M360 290V400',2.45);
 part('M360 90C342 99 338 149 350 179L360 192 370 179C382 149 378 99 360 90Z',3,.15,'#ade4fc');
 pen('M345 132Q360 125 375 132 M356 105Q351 115 351 121',2.35,milk);
 pair(()=>{
   part('M316 192L337 167 341 207 326 304 316 260Z',2.7,.13);
   pen('M318 209L335 193M319 215L335 200',1.8);
   part('M334 329L304 399 303 414 317 406 342 351Z',3.1,.23);
   pen('M312 387L320 393',3.4,milk);
   part('M327 407L354 407 352 445 329 445Z',3,.11,milk);
   pen('M328 422H353M328 434H352M335 425V439M344 425V439',1.7);
   pen('M331 452Q333 469 342 483Q345 470 350 452 M335 454L341 465 344 453',2.8,gold);
 });
 c.restore()
}
// The player and opposing pilots keep the same designs through a whole match.
let pilots,drawFrame;
function pilotsSketch(){
 const yourCanvas=document.createElement('canvas');
 yourCanvas.width=220;yourCanvas.height=220;yourCanvas.id='miniPlane';
 const you=document.createElement('div');you.className='pilot you';
 you.append(yourCanvas);you.insertAdjacentHTML('beforeend','<span><b>You</b><small id="myRole">Pilot</small></span>');
 $('#friends').replaceChildren(you);window.PilotLog?.refresh();$('#rivals').replaceChildren();
 for(const d of pilots){
  if(!d)continue;
  const button=document.createElement('button');
  $(d.team?'#rivals':'#friends').append(button);
  setPilotCard(button,d)
 }
}
function setPilotCard(button,d){
 button.className='pilot';button.setAttribute('aria-label','Watch '+d.name+' draw the '+d.style);
 button.innerHTML='<canvas width="240" height="240"></canvas><span><b>'+d.name+'</b><small>'+d.style+'</small></span>';
 button.onclick=()=>pilotReview(d);d.card=button.firstChild.getContext('2d');
}
// Remember only a tiny silhouette and nickname, never the whole rendered mesh.
function rememberPilots(){
 save('lastFlights',pilots.map(d=>d&&({id:d.id,style:d.style,wingprint:d.wingprint})))
}
function reroll(){
 if($('#hangar').classList.contains('refitting'))return;
 const last=pilots||read('lastFlights',[]);
 pilots=ChalkPilots.roll(Array.isArray(last)?last.slice(0,10):[]);
 rememberPilots();pilotsSketch();drawMini();animatePilots()
}
function animatePilots(single=false){
 cancelAnimationFrame(drawFrame);const begin=performance.now();let last=-200;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const anim=now=>{
   if(now-last>45){
     let done=true;last=now;
     for(const d of pilots)if(d&&!d.done){
       d.start??=begin+(single?0:((d.id*5)%9)*147);
       const phase=reduced||$('#hangar').hidden?1:clamp((now-d.start)/(d.tempo*1000),0,1);
       const c=d.card;c.clearRect(0,0,240,240);ChalkPilots.draw(c,d,240,240,phase);
       d.done=phase>=1;if(!d.done)done=false
     }
     $('#status').textContent=done?(globalThis.Computer?.enabled?'Click a pilot to see their sketch':'Tap a pilot to see their sketch'):'AI pilots are drawing…';
     if(done)return
   }
   drawFrame=requestAnimationFrame(anim)
 };drawFrame=requestAnimationFrame(anim)
}
function drawMini(){
 let el=$('#miniPlane');if(!el)return;
 const g=el.getContext('2d');g.clearRect(0,0,220,220);
 if(!blueprint)return;
 const {x0,x1,y0,y1}=blueprint,s=Math.max(x1-x0,y1-y0)*2+24;
 g.drawImage(board,x0+x1-s/2,y0+y1-s/2,s,s,0,0,220,220);
}
// Reuse each pilot's actual sampled outline as editable chalk, with player-side
// game stats recalculated from the resulting drawing like any other sketch.
function borrowSketch(d){
 const scale=Math.min(625/(d.width+1),450/(d.depth+2.3));
 const center=d.center-.49,col=d.team?0:3;
 const canvasPoint=([x,y])=>[clamp(Math.round(360+x*scale),1,718),clamp(Math.round(250+(y+center)*scale),1,498)];
 const lines=[{t:'clear'}];
 for(const s of d.strokes){
   const pts=s.line.map(canvasPoint);
   if(s.closed)pts[pts.length-1]=pts[0];
   lines.push({t:'body',w:Math.max(5,Math.round(s.weight*d.pressure*9)),pts,m:false,col:s.tint===2?1:s.tint?5:col})
 }
 for(const e of d.engines)lines.push({t:'engine',w:13,pts:[[e,9.1],[e,9.8],[e,10.8]].map(canvasPoint),m:false,col});
 for(const [x,z] of d.ports){
   const a=x/d.normalizer,b=-z/d.normalizer;
   lines.push({t:'gun',w:12,pts:[[a,b+1.6],[a,b+.6],[a,b-.3]].map(canvasPoint),m:false,col})
 }
 return {t:'old',saved:lines,planeName:d.style}
}
function pilotReview(d){
 SFX.play('tap');
 const locked=$('#hangar').classList.contains('refitting');
 const another=locked?'':'<button id="newPilot">New sketch</button>';
 showModal('<button class="close" aria-label="Close">'+icon('close')+'</button><h2><span>'+d.name+' · '+d.style+'</span></h2><canvas width="700" height="555" id="aiPad"></canvas><div class="aiswitch"><button id="replay">Replay</button><button id="observe3d">3D view</button><button id="aiMissile">Missile</button>'+another+'</div><p id="aiReadout">'+Math.round(d.hp)+' HP · '+Math.round(d.speed*3.6)+' km/h · '+d.ports.length+' guns</p><button class="action borrow">Try this sketch</button><p class="shorthelp">Edit the outline with your chalk. Your stats update on the board.</p>',()=>modal.close());
 $('.close').onclick=()=>modal.close();
 if(!locked)$('#newPilot').onclick=()=>{
   if(cur||pilots[d.id]!==d||$('#hangar').classList.contains('refitting'))return;
   const next=ChalkPilots.fresh(d.id,pilots);
   pilots[d.id]=next;rememberPilots();
   setPilotCard(d.card.canvas.parentElement,next);animatePilots(true);
   pilotReview(next);$('#newPilot').focus({preventScroll:true})
 };
 $('.borrow').onclick=()=>{
   if(cur)return;
   modal.close();commit(borrowSketch(d));syncColor();SFX.play('draw');
   tip('You’re drawing on <b>'+d.name+'’s '+d.style+'</b>. Undo to go back.')
 };
 const el=$('#aiPad'),g=el.getContext('2d');
 const m=Missiles.bot(d),readout=$('#aiReadout'),airframe=readout.textContent;
 let begin=performance.now(),mode=0,frame;
 function show(v,initial=false){
   mode=v;begin=performance.now();
   if(initial&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)begin-=d.tempo*1000+100;
   cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);
   el.classList.toggle('skyMode',!!mode);
   $('#replay').setAttribute('aria-pressed',!mode);$('#observe3d').setAttribute('aria-pressed',mode===1);
   $('#aiMissile').setAttribute('aria-pressed',mode===2);
   readout.textContent=mode===2?m.style+' · '+m.damage+' damage · '+m.tracking+' tracking · '+m.reload+'s reload':airframe;
   $('.borrow').hidden=mode===2;$('.shorthelp').hidden=mode===2;
 }
 function draw(now){
   if(!el.isConnected||!modal.open)return;
   const t=(now-begin)/1000;g.clearRect(0,0,700,555);
   if(mode===2){Missiles.preview(g,m);return}
   if(mode)ChalkPilots.fly(g,d,350,270,470,basis(.65+t*.67,-.65,0),t);
   else ChalkPilots.draw(g,d,700,555,Math.min(1,t/d.tempo));
   if(mode||t<d.tempo)frame=requestAnimationFrame(draw);
 }
 $('#aiMissile').onclick=()=>show(2);
 $('#replay').onclick=()=>show(0);$('#observe3d').onclick=()=>show(1);show(0,true);
}

