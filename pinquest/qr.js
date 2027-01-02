// Keep the token in the URL fragment, outside HTTP access logs and referrers.
const FriendQR=(()=>{
  let invite=null, cardFile, shareURL, codec;
  const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const pattern=/^#(qr|friend)=([a-f0-9]{32})$/;
  function load(){
    if(window.PQDecode)return Promise.resolve();
    return codec ||= new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./qr-codec.js?v=1';
      script.onload=resolve;
      script.onerror=()=>{codec=null;reject(Error('Could not load the scanner. Try again.'))};
      document.head.append(script);
    });
  }
  function detect(im){
    if(!window.PQDecode)return;
    const w=im.videoWidth||im.naturalWidth,h=im.videoHeight||im.naturalHeight;
    if(!w||!h)return;
    const scale=Math.min(1,(im.videoWidth?560:1200)/Math.max(w,h));
    const c=document.createElement('canvas');
    c.width=w*scale;c.height=h*scale;
    const ctx=c.getContext('2d');
    ctx.drawImage(im,0,0,c.width,c.height);
    const result=PQDecode(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:'dontInvert'});
    if(!result)return;
    try{
      const u=new URL(result.data);
      const site=u.origin===location.origin || ['https://www.kevin-apps.com','https://kevin-apps.com'].includes(u.origin);
      if(site&&u.pathname.replace(/\/$/,'')===location.pathname.replace(/\/$/,'')&&pattern.test(u.hash))return u.hash;
    }catch{}
    return 'invalid';
  }
  function scanFriend(){
    go(2,'friend');
    $('#qrModes').firstElementChild.classList.remove('cta');
    $('#qrModes').lastElementChild.classList.add('cta');
    $('#qrModes + h1').textContent='Scan a friend';
    $('#scanIntro').innerHTML='<p>Point your camera at a PinQuest QR code or choose a saved card.</p>';
    $('#scanIntro').dataset.friend='1';
    $('#scanHelp').hidden=true;
    $('#openCamera').textContent='Scan QR Code';
    $('#live .scanHint').textContent='Keep the whole QR code in view.';
    $('#qualityStatus').style.display='none';
    $('#capturePin').textContent='Read code';
    load().then(()=>{if($("#scanIntro")?.dataset.friend)startCamera()}).catch(e=>notify(e.message));
  }
  function found(hash){
    stopCamera();
    if(hash==='invalid'){openPanel('Unrecognized QR code','<p>Use a PinQuest friend code.</p>');return}
    run(()=>open(hash));
  }
  function tick(m){
    if(!m.qrAt || performance.now()-m.qrAt>550){
      m.qrAt=performance.now();
      const hash=detect(m.video);
      if(hash && !busy){found(hash);return true}
    }
  }
  function summary(d){
    if(!d.shared)return 'Private collection';
    const ids=d.pins.filter(known);
    const countries=new Set(ids.map(i=>catalog[i][2]).filter(x=>x&&x!=='Unknown'));
    return [d.pins.length+' Pin'+(d.pins.length===1?'':'s'),countries.size+(countries.size===1?' country':' countries'),ids.filter(i=>tiers.indexOf(rarity(i))>=2).length+' Rare+'].join('  ·  ');
  }
  async function draw(d){
    const canvas=$('#qrCard'),ctx=canvas.getContext('2d');
    const box=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
    const line=(s,y,size,color='#10263e')=>{ctx.font='bold '+size+'px system-ui';ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(s,450,y,820)};
    box('#f0f6fb',0,0,900,canvas.height);box('#10263e',0,0,900,104);box('#eb533b',0,104,900,10);
    line('★   P I N Q U E S T   ★',70,46,'white');
    line(d.name,207,72);line(summary(d),270,38);
    const qr=PQEncode(0,'M');
    qr.addData(shareURL.replace('#friend=','#qr='));qr.make();
    const n=qr.getModuleCount(),k=Math.floor(690/(n+8)),offset=Math.floor(450-n*k/2);
    box('white',105,310,690,690);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))box('#10263e',offset+x*k,205+offset+y*k,k,k);
    line('Scan to add me on PinQuest',1062,44);
    await Promise.all(d.stars.filter(known).map(async(i,j,stars)=>{
      const img=new Image();
      const art=window.pinRestorations?.[i],row=catalog[i];
      const restored=art&&row[6]?.length===art[3];
      img.src=restored?'data:image/webp;base64,'+art[2]:photoURL(i,row[6]);
      try{
        await img.decode();
        const w=img.naturalWidth,h=img.naturalHeight,k=200/Math.max(w,h);
        ctx.save();
        ctx.translate(450+(j-(stars.length-1)/2)*265-w*k/2,1200-h*k/2);
        ctx.scale(k,k);
        if(!restored&&row[5]){
          ctx.beginPath();
          for(const point of row[5].trim().split(/ +/)){
            const [x,y]=point.split(',').map(Number);
            ctx.lineTo(x*w/row[3],y*h/row[4]);
          }
          ctx.closePath();ctx.clip();
        }
        ctx.drawImage(img,0,0);ctx.restore();
      }catch{line('Showcase photo unavailable',1320,24)}

    }));
    const blob=await new Promise(resolve=>canvas.toBlob(resolve));
    if(!canvas.isConnected)return;
    if(!blob)throw Error('Could not create the card. Try again.');
    cardFile=new File([blob],'PinQuest-'+d.name+'.png',{type:'image/png'});
    if(appleMobile){
      const image=new Image();
      image.id=canvas.id;
      image.alt=canvas.getAttribute('aria-label');
      image.style.cssText=canvas.style.cssText+';-webkit-touch-callout:default;user-select:auto;';
      image.src=canvas.toDataURL('image/png');
      canvas.replaceWith(image);
      $('#photoHint').textContent=canSavePhoto()?'Choose “Save Image” in the share sheet.':'Press and hold the card to save it to Photos.';
    }
    $('#saveCard').disabled=false;
  }
  function canSavePhoto(){
    return navigator.share&&navigator.canShare?.({files:[cardFile]});
  }
  function mine(mode,stars){
    if(['disable','rotate'].includes(mode)&&!confirm('All previous cards and links will stop working. Continue?'))return;
    run(async()=>{
      const d=await api(mode?'qrSet':'qrMine',{mode,stars});
      cardFile=null;
      if(!d.qr)return openPanel('My QR Code','<p>Anyone with this code can see your username and, for a public collection, pin totals. You approve each request.</p><button class="full cta" onclick="FriendQR.mine(\'enable\')">Create my QR code</button>');
      shareURL=location.origin+location.pathname+'#friend='+d.qr;
      openPanel('My QR Code','<canvas id=qrCard width=900 height='+(d.stars.length?1340:1110)+' style="display:block;width:100%;max-width:370px;margin:auto;border-radius:16px" aria-label="Collector card with friend QR code"></canvas>'+
        '<div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;margin:12px 0"><button class=cta onclick="FriendQR.share()">Share</button><button id=saveCard disabled onclick="FriendQR.save()">'+(appleMobile?'Save to Photos':'Save Image')+'</button><button onclick="FriendQR.copy()">Copy Link</button></div>'+
        (appleMobile?'<div id=photoHint role=status style="text-align:center;margin-bottom:12px;font-size:14px"></div>':'')+
        (d.shared?'<label><input type=checkbox '+(d.showStars?'checked':'')+' onchange="FriendQR.mine(\'stars\',this.checked)"> Share my Showcase with anyone who has the code</label>':'')+
        '<details><summary>Manage QR code</summary><p>Saved images remain visible after you disable a link.</p><button onclick="FriendQR.mine(\'rotate\')">Reset code</button> <button onclick="FriendQR.mine(\'disable\')">Disable</button></details>');
      await load();await draw(d);
    });
  }
  async function save(){
    if(!cardFile)return notify('Reopen the card to try again.');
    if(appleMobile){
      try{
        if(canSavePhoto())return await navigator.share({files:[cardFile]});
      }catch(e){if(e.name==='AbortError')return;}
      const hint=$('#photoHint');
      if(hint)hint.textContent='Press and hold the card, then choose Save Image or Save to Photos.';
      $('#qrCard')?.scrollIntoView({block:'center'});
      return;
    }
    const a=document.createElement('a');a.href=URL.createObjectURL(cardFile);a.download=cardFile.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  async function copy(){
    try{await navigator.clipboard.writeText(shareURL);notify('Invite link copied!')}catch{prompt('Copy link',shareURL)}
  }
  async function share(){
    if(!navigator.share)return copy();
    try{await navigator.share({title:'PinQuest',text:'Add me on PinQuest!',url:shareURL,...(cardFile&&navigator.canShare?.({files:[cardFile]})?{files:[cardFile]}:{})})}
    catch(e){if(e.name!=='AbortError')await copy()}
  }
  async function open(hash,preview=false){
    const match=pattern.exec(hash);if(!match)return;
    const [,channel,qr]=match;
    invite=null;
    const d=await api(preview?'qrPreview':'qrOpen',{qr,channel});
    invite={qr,hash,name:d.name};
    const name=esc(d.name);
    openPanel('Collector card','<div style="text-align:center;overflow-wrap:anywhere"><h2>'+name+'</h2><p>'+esc(summary(d))+'</p>'+showcase(d.stars)+'</div>'+
      (!linked()?'<button class="full cta" onclick="family()">Join Free &amp; Add '+name+'</button><button class=full onclick="family(false)">Log in</button>':
       d.status?'<button class=full onclick="modal.close();sync(3)">'+esc(d.status)+' · View Friends</button>':'<button class="full cta" onclick="FriendQR.join()">Add Friend</button>'));
  }
  function join(){
    run(async()=>{await api('qrJoin',{qr:invite.qr});invite=null;modal.close();applyView(await api('view'));go(3);notify('Friend request sent')});
  }
  async function resume(){
    const hash=location.hash;
    if(!pattern.test(hash))return;
    history.replaceState(null,'',location.pathname+location.search);
    try{await open(hash)}catch(e){openPanel('Friend invitation',esc(e.message))}
  }
  function growth(){
    run(async()=>{
      const r=await fetch('./club/growth',{cache:'no-store'});if(!r.ok)throw Error('Admin access required.');
      const d=await r.json(),total=d.scans+d.links;
      openPanel('Invite growth','<h3>QR opens · '+d.scans+'</h3><p>Link opens · '+d.links+'</p><p>Invite signups · '+d.signups+'</p><p>Signup conversion · '+(total?(100*d.signups/total).toFixed(1)+'%':'—')+'</p><p>Accepted requests · '+d.connections+'</p><h3>Top inviters</h3>'+ (d.top.map(x=>'<p>'+esc(x.name)+' · '+x.signups+' joined · '+x.connections+' connected</p>').join('')||'No conversions yet.')+'<p>All time for active inviters. Conversion uses all QR and link opens, including repeats.</p>');
    });
  }
  return {mine,save,share,copy,open,join,load,tick,found,detect,scanFriend,growth,resume,get pending(){return invite},clear(){invite=null}};
})();
