const CYAN = '#79f2d5';
const CORAL = '#ff856d';
const TAU = Math.PI * 2;

function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

export function drawJet(ctx, x, y, heading, size, color = CYAN, shape = 'balanced', bank = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(size * (1 - Math.min(.27, Math.abs(bank) * .23)), size);
  const wing = shape === 'heavy' ? 1.05 : shape === 'light' ? .65 : .87;
  const points = [[0,-1.6],[.18,-.68],[wing,.30],[wing,.57],[.23,.27],[.23,.88],[.48,1.16],[.48,1.36],[0,1.15],[-.48,1.36],[-.48,1.16],[-.23,.88],[-.23,.27],[-wing,.57],[-wing,.30],[-.18,-.68]];
  ctx.save();
  ctx.translate(.20,.27);
  polygon(ctx,points);
  ctx.fillStyle = 'rgba(0,7,13,.46)';
  ctx.fill();
  ctx.restore();
  polygon(ctx,points);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = .045;
  ctx.strokeStyle = 'rgba(240,255,255,.8)';
  ctx.stroke();
  polygon(ctx,[[0,-1.4],[.11,-.55],[.1,.85],[0,1.15],[-.1,.85],[-.11,-.55]]);
  ctx.fillStyle = '#e9fbfc';
  ctx.fill();
  polygon(ctx,[[0,-.7],[.10,-.36],[.08,.05],[-.08,.05],[-.10,-.36]]);
  ctx.fillStyle = '#163e56';
  ctx.fill();
  ctx.fillStyle = '#ffbc76';
  polygon(ctx,[[-.09,1.14],[.09,1.14],[0,1.7]]);
  ctx.fill();
  ctx.restore();
}

export function drawHangar(ctx, size, plane = 'balanced') {
  const {width:w,height:h} = size;
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.translate(w*.5,h*.49);
  ctx.strokeStyle = 'rgba(133,207,225,.11)';
  ctx.lineWidth = 1;
  for (let r=1;r<=3;r++) {ctx.beginPath();ctx.ellipse(0,0,h*.23*r,h*.14*r,0,0,TAU);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(-w*.4,0);ctx.lineTo(w*.4,0);ctx.moveTo(0,-h*.45);ctx.lineTo(0,h*.45);ctx.stroke();
  ctx.restore();
  drawJet(ctx,w*.53,h*.46,-.25,Math.min(h*.27,w*.15),CYAN,plane,-.25);
}

function drawSky(ctx, width, height, elapsed, reducedMotion) {
  const sky=ctx.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,'#0b243b');sky.addColorStop(1,'#17485d');
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  // A few faint, distant clouds keep the view open. They do not rotate with
  // steering, and reduced-motion mode leaves this decorative layer still.
  const drift=reducedMotion?0:elapsed*3;
  const span=height+140;
  for(let i=0;i<3;i++) {
    const x=width*[.12,.88,.43][i];
    const y=((height*[.08,.42,.78][i]+drift+70)%span)-70;
    const size=Math.min(62,width*.22)*(i===1?1.12:1);
    ctx.fillStyle='rgba(174,218,235,.045)';
    ctx.beginPath();ctx.ellipse(x,y,size,size*.23,-.12,0,TAU);ctx.fill();
    ctx.fillStyle='rgba(174,218,235,.035)';
    ctx.beginPath();ctx.ellipse(x-size*.18,y-size*.1,size*.6,size*.22,.08,0,TAU);ctx.fill();
  }
}

function drawTarget(ctx, enemy, scale) {
  const x=enemy.position.x,y=enemy.position.y,r=14,s=5;
  ctx.strokeStyle='#ffbd75';ctx.lineWidth=Math.max(1.2,1/scale);ctx.beginPath();
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    ctx.moveTo(x+sx*(r-s),y+sy*r);ctx.lineTo(x+sx*r,y+sy*r);ctx.lineTo(x+sx*r,y+sy*(r-s));
  }
  ctx.stroke();
}

export function getFlightLayout(size) {
  const w=size.width,h=size.height;
  const compact=w<=280||h<=300;
  const scale=Math.min(w/215,Math.max(80,h-64)/255);
  const playerSize=Math.max(7,11*scale);
  // On a watch, use the space down to the controls to show more sky ahead.
  // Keep entity sizes tied to the same world scale rather than enlarging their
  // visible bodies independently of the collision geometry.
  const playerY=compact?Math.min(h*.76,h-46-playerSize*1.7-6):Math.min(h-70,h*.64);
  const center={x:w*.5,y:Math.max(45,playerY)};
  // Include the heavy plane's wings, slight visual bank and offset shadow.
  // Core movement uses this same world-space limit, so no screen-only clamp
  // can separate the visible aircraft from its projectiles or collision body.
  const sideMargin=playerSize*1.5+4;
  const lateralLimit=Math.max(0,(w*.5-sideMargin)/scale);
  return {scale,playerSize,center,lateralLimit};
}

export function drawFlight(ctx, game, size, {steering=0,reducedMotion=false}={}) {
  const w=size.width,h=size.height;
  ctx.clearRect(0,0,w,h);
  drawSky(ctx,w,h,game.elapsedTime,reducedMotion);
  const compact=w<=280||h<=300;
  const {scale,playerSize,center}=getFlightLayout(size);
  const strafe=game.controlStyle==='strafe';
  const cameraX=strafe?(game.lateralCenterX??0):game.playerPosition.x;
  const cameraHeading=strafe?0:game.playerHeading;
  const playerX=strafe?center.x+(game.playerPosition.x-cameraX)*scale:center.x;
  // Touch flight keeps the horizontal camera fixed. Aircraft, enemies and
  // projectiles therefore share one projection while the pilot changes lanes.
  ctx.save();ctx.translate(center.x,center.y);ctx.scale(scale,scale);ctx.rotate(-cameraHeading);ctx.translate(-cameraX,-game.playerPosition.y);
  for (const enemy of game.enemies) {
    if (enemy.isTelegraphing) {
      const a=enemy.pendingShotHeading ?? enemy.heading;
      ctx.save();ctx.strokeStyle=`rgba(255,146,99,${.24+enemy.fireCharge*.35})`;ctx.lineWidth=Math.max(1,.8/scale);ctx.setLineDash([3,5]);
      ctx.beginPath();ctx.moveTo(enemy.position.x,enemy.position.y);ctx.lineTo(enemy.position.x+Math.sin(a)*85,enemy.position.y-Math.cos(a)*85);ctx.stroke();ctx.restore();
    }
    drawJet(ctx,enemy.position.x,enemy.position.y,enemy.heading,8.4,CORAL,'light');
    if(enemy.id===game.lockedTargetID)drawTarget(ctx,enemy,scale);
  }
  for (const projectile of game.projectiles) {
    const missile=projectile.kind==='missile',enemy=projectile.kind==='enemyBullet';
    const tail=missile?10:enemy?5:7;
    ctx.beginPath();ctx.moveTo(projectile.position.x,projectile.position.y);
    ctx.lineTo(projectile.position.x-Math.sin(projectile.heading)*tail,projectile.position.y+Math.cos(projectile.heading)*tail);
    ctx.strokeStyle=missile?'#ffcc8c':enemy?'#ff856d':'#b0fff1';ctx.lineWidth=Math.max(missile?2.2:enemy?2:1.4,(enemy?1.3:1)/scale);ctx.lineCap='round';ctx.stroke();
  }
  for (const effect of game.effects) {
    const p=effect.progress;
    ctx.save();ctx.globalAlpha=1-p;
    if(effect.kind==='explosion') {
      ctx.strokeStyle='#ffc27e';ctx.lineWidth=2*(1-p);ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,5+p*17,0,TAU);ctx.stroke();
      ctx.fillStyle='#ffe9be';ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,Math.max(.2,5*(1-p)),0,TAU);ctx.fill();
      if(!compact&&!reducedMotion)for(let i=0;i<6;i++){const a=i*TAU/6;ctx.beginPath();ctx.moveTo(effect.position.x+Math.sin(a)*(4+p*16),effect.position.y+Math.cos(a)*(4+p*16));ctx.lineTo(effect.position.x+Math.sin(a)*(8+p*20),effect.position.y+Math.cos(a)*(8+p*20));ctx.stroke();}
    }else if(effect.kind==='missileTrail') {
      ctx.fillStyle='rgba(235,215,186,.3)';ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,1+p*3,0,TAU);ctx.fill();
    }else {
      ctx.fillStyle=effect.kind==='hit'?'#ffd39c':'#d2fff5';ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,2+(1-p)*2,0,TAU);ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  if(game.playerInvulnerability>0&&!reducedMotion)ctx.globalAlpha=.5+Math.sin(game.elapsedTime*30)*.25;
  if(game.health>0)drawJet(ctx,playerX,center.y,steering*.10,playerSize,CYAN,game.planeID,steering);
  ctx.restore();
  // Leading sight line is intentionally small; automatic fire stays visually obvious.
  ctx.strokeStyle='rgba(121,242,213,.25)';ctx.lineWidth=1;ctx.beginPath();
  ctx.moveTo(playerX-4,center.y-33);ctx.lineTo(playerX+4,center.y-33);ctx.moveTo(playerX,center.y-37);ctx.lineTo(playerX,center.y-29);ctx.stroke();
  if(game.health<game.plane.maxHP*.25){ctx.strokeStyle='rgba(255,133,109,.55)';ctx.lineWidth=3;ctx.strokeRect(1.5,1.5,w-3,h-3);}
}
