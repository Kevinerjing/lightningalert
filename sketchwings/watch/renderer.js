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

function drawCity(ctx, player, radius) {
  const grid = 58;
  const startX = Math.floor((player.x-radius)/grid);
  const endX = Math.ceil((player.x+radius)/grid);
  const startY = Math.floor((player.y-radius)/grid);
  const endY = Math.ceil((player.y+radius)/grid);
  for (let row=startY;row<=endY;row++) {
    for (let col=startX;col<=endX;col++) {
      const hash = Math.abs((col*73856093)^(row*19349663));
      const x=col*grid,y=row*grid;
      if (hash%7===0) {
        ctx.fillStyle='#0f3339';
        ctx.fillRect(x+9,y+9,38,38);
        continue;
      }
      ctx.fillStyle='#071923';
      ctx.fillRect(x+12,y+14,34,35);
      ctx.fillStyle=hash%3 ? '#17333f' : '#1b3b45';
      ctx.fillRect(x+7,y+6,34,35);
      ctx.fillStyle='#26454e';
      ctx.fillRect(x+7,y+6,34,2);
      ctx.fillStyle=hash%2 ? 'rgba(104,181,190,.20)' : 'rgba(222,170,104,.17)';
      ctx.fillRect(x+13,y+15,5,2);
      ctx.fillRect(x+27,y+15,5,2);
      ctx.fillRect(x+13,y+28,5,2);
      ctx.fillRect(x+27,y+28,5,2);
    }
  }
  ctx.strokeStyle='rgba(132,194,207,.09)';ctx.lineWidth=.6;ctx.beginPath();
  for(let col=startX;col<=endX;col++){const x=col*grid-5;ctx.moveTo(x,startY*grid);ctx.lineTo(x,(endY+1)*grid);}
  for(let row=startY;row<=endY;row++){const y=row*grid-5;ctx.moveTo(startX*grid,y);ctx.lineTo((endX+1)*grid,y);}
  ctx.stroke();
}

function drawTarget(ctx, enemy) {
  const x=enemy.position.x,y=enemy.position.y,r=14,s=5;
  ctx.strokeStyle='#ffbd75';ctx.lineWidth=1.2;ctx.beginPath();
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    ctx.moveTo(x+sx*(r-s),y+sy*r);ctx.lineTo(x+sx*r,y+sy*r);ctx.lineTo(x+sx*r,y+sy*(r-s));
  }
  ctx.stroke();
}

export function drawFlight(ctx, game, size, {steering=0,reducedMotion=false}={}) {
  const w=size.width,h=size.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#102b35';ctx.fillRect(0,0,w,h);
  // A fixed field of view keeps the smallest watch viewport playable.
  const scale = Math.min(w/215,Math.max(100,h-64)/255);
  const center={x:w*.5,y:Math.min(h-70,h*.64)};
  const radius=Math.min(370,Math.hypot(w,h)/scale*.6);
  ctx.save();ctx.translate(center.x,center.y);ctx.scale(scale,scale);ctx.rotate(-game.playerHeading);ctx.translate(-game.playerPosition.x,-game.playerPosition.y);
  drawCity(ctx,game.playerPosition,radius);
  for (const enemy of game.enemies) {
    if (enemy.isTelegraphing) {
      const a=enemy.pendingShotHeading ?? enemy.heading;
      ctx.save();ctx.strokeStyle=`rgba(255,146,99,${.16+enemy.fireCharge*.35})`;ctx.lineWidth=1;ctx.setLineDash([3,5]);
      ctx.beginPath();ctx.moveTo(enemy.position.x,enemy.position.y);ctx.lineTo(enemy.position.x+Math.sin(a)*85,enemy.position.y-Math.cos(a)*85);ctx.stroke();ctx.restore();
    }
    drawJet(ctx,enemy.position.x,enemy.position.y,enemy.heading,8.4,CORAL,'light');
    if(enemy.id===game.lockedTargetID)drawTarget(ctx,enemy);
  }
  for (const projectile of game.projectiles) {
    const missile=projectile.kind==='missile',enemy=projectile.kind==='enemyBullet';
    const tail=missile?10:enemy?5:7;
    ctx.beginPath();ctx.moveTo(projectile.position.x,projectile.position.y);
    ctx.lineTo(projectile.position.x-Math.sin(projectile.heading)*tail,projectile.position.y+Math.cos(projectile.heading)*tail);
    ctx.strokeStyle=missile?'#ffcc8c':enemy?'#ff856d':'#b0fff1';ctx.lineWidth=missile?2.2:enemy?2:1.4;ctx.lineCap='round';ctx.stroke();
  }
  for (const effect of game.effects) {
    const p=effect.progress;
    ctx.save();ctx.globalAlpha=1-p;
    if(effect.kind==='explosion') {
      ctx.strokeStyle='#ffc27e';ctx.lineWidth=2*(1-p);ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,5+p*17,0,TAU);ctx.stroke();
      ctx.fillStyle='#ffe9be';ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,Math.max(.2,5*(1-p)),0,TAU);ctx.fill();
      if(!reducedMotion)for(let i=0;i<6;i++){const a=i*TAU/6;ctx.beginPath();ctx.moveTo(effect.position.x+Math.sin(a)*(4+p*16),effect.position.y+Math.cos(a)*(4+p*16));ctx.lineTo(effect.position.x+Math.sin(a)*(8+p*20),effect.position.y+Math.cos(a)*(8+p*20));ctx.stroke();}
    }else if(effect.kind==='missileTrail') {
      ctx.fillStyle='rgba(235,215,186,.3)';ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,1+p*3,0,TAU);ctx.fill();
    }else {
      ctx.fillStyle=effect.kind==='hit'?'#ffd39c':'#d2fff5';ctx.beginPath();ctx.arc(effect.position.x,effect.position.y,2+(1-p)*2,0,TAU);ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  const playerSize=Math.max(7,11*scale);
  ctx.save();
  if(game.playerInvulnerability>0&&!reducedMotion)ctx.globalAlpha=.5+Math.sin(game.elapsedTime*30)*.25;
  if(game.health>0)drawJet(ctx,center.x,center.y,steering*.10,playerSize,CYAN,game.planeID,steering);
  ctx.restore();
  // Leading sight line is intentionally small; automatic fire stays visually obvious.
  ctx.strokeStyle='rgba(121,242,213,.25)';ctx.lineWidth=1;ctx.beginPath();
  ctx.moveTo(center.x-4,center.y-33);ctx.lineTo(center.x+4,center.y-33);ctx.moveTo(center.x,center.y-37);ctx.lineTo(center.x,center.y-29);ctx.stroke();
  const vignette=ctx.createLinearGradient(0,0,0,h);vignette.addColorStop(0,'rgba(4,16,24,.86)');vignette.addColorStop(.22,'rgba(4,16,24,0)');vignette.addColorStop(.75,'rgba(4,16,24,0)');vignette.addColorStop(1,'rgba(4,16,24,.8)');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
  if(game.health<game.plane.maxHP*.25){ctx.strokeStyle='rgba(255,133,109,.55)';ctx.lineWidth=3;ctx.strokeRect(1.5,1.5,w-3,h-3);}
}
