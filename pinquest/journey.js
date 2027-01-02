const Journey=(()=>{
  const css=document.createElement("style");
  css.textContent=`
    dialog:has(.journeyRoom){width:min(96vw,540px);padding:15px}
    .journeyRoom{overflow-wrap:anywhere;text-align:left}
    .journeyRoom .jrHead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:16px 0 9px}
    .journeyRoom .jrHead h3{margin:0;letter-spacing:-.5px;font-size:18px}
    .journeyRoom .jrHead button{font-size:13px;padding:9px;white-space:nowrap}
    .jrShelf{position:relative;isolation:isolate;aspect-ratio:3/2;overflow:hidden;border-radius:15px;
      background:radial-gradient(ellipse at 50% 0,#ffdfa647,transparent 70%),repeating-linear-gradient(90deg,#ffffff06 0 1px,transparent 1px 8%),linear-gradient(#151b24,#42312a);
      box-shadow:inset 0 0 0 5px #604435,inset 0 5px 24px #000}
    .jrShelf:before,.jrShelf:after{content:"";position:absolute;left:1%;width:98%;height:4%;top:46%;background:linear-gradient(#ffd698 0 12%,#97653f 15%,#553122 85%);box-shadow:0 -4px 18px #ffd59733,0 5px 9px #0009;z-index:-1}
    .jrShelf:after{top:94%}
    .jrShelf .jrPiece{position:absolute;display:block;padding:0;border:none;background:transparent;appearance:none;-webkit-appearance:none;box-sizing:border-box;overflow:visible;min-height:0;min-width:0;border-radius:0;line-height:0;transform:none}
    .jrShelf .jrPiece.moving{touch-action:none;cursor:grab;outline:2px dashed #ffde96;z-index:2}
    .journeyRoom .jrShelf img,.journeyRoom .jrGrid img{display:block;width:100%;height:100%;object-fit:contain;max-height:none;margin:0;pointer-events:none}
    .journeyRoom .jrPiece img{position:absolute;inset:0;max-width:none;user-select:none;-webkit-user-drag:none}
    .jrPiece:has(img[data-loading])::before,.jrGrid button:has(img[data-loading])::before{content:"";position:absolute;top:50%;left:50%;width:16px;height:16px;margin:-10px;border:2px solid #9998;border-top-color:#ed9459;border-radius:50%;animation:jrSpin .85s linear infinite}
    .jrGrid button{position:relative}
    @keyframes jrSpin{to{transform:rotate(1turn)}}
    .journeyRoom img[data-loading]{visibility:hidden}
    @media(prefers-reduced-motion:no-preference){.journeyRoom img{transition:opacity .15s}.journeyRoom img[data-loading]{opacity:0}}
    .jrFlip{display:block;background:transparent;border:0;padding:0;width:100%;perspective:900px;cursor:pointer;margin:10px auto}
    .jrTurn{display:block;position:relative;width:min(100%,34dvh,290px);aspect-ratio:1;margin:auto;transform-style:preserve-3d;transition:transform .45s ease}
    .jrFlip[aria-pressed=true] .jrTurn{transform:rotateY(180deg)}
    .journeyRoom .jrTurn img{position:absolute;inset:0;display:block;margin:0;width:100%;height:100%;max-height:none;object-fit:contain;-webkit-backface-visibility:hidden;backface-visibility:hidden}
    .journeyRoom .jrTurn img:last-child{border-radius:50%;object-fit:fill;transform:rotateY(180deg) rotate(10deg) scale(.96)}
    .jrTurnLabel{display:inline-block;background:var(--panel);border-radius:24px;padding:8px 18px;margin-top:10px}
    @media(prefers-reduced-motion:reduce){.jrTurn{transition:none}}
    .jrGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0}
    .jrGrid button{white-space:normal;overflow-wrap:anywhere}
    .journeyRoom .jrGrid img{height:94px;margin-bottom:6px}
    .journeyRoom .jrGrid span{display:block;font-size:12px;font-weight:500;color:var(--muted)}
    .journeyRoom img.jrBig{max-width:100%;max-height:32dvh;object-fit:contain;margin:8px auto}
    .journeyRoom textarea{width:100%;font:inherit;background:var(--panel);color:inherit;border:1px solid #8888;padding:10px;border-radius:10px}
    .journeyRoom input,.journeyRoom textarea{font-size:16px}
    .journeyRoom .jrPair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .journeyRoom label{font-weight:600;font-size:14px;margin:5px 0}
    .journeyRoom p{font-size:14px}
    .journeyRoom .jrLink{display:block;width:100%;text-align:left;margin:6px 0;overflow-wrap:anywhere}
    .journeyRoom .jrLink span{float:right}
    .journeyRoom .jrBack{background:none;border:none;padding:6px 0;color:var(--mint)}
    .night .locker .caption{color:#bbb}
    .jrBusy{height:4px;border-radius:4px;background:linear-gradient(90deg,#8883,#e95b45,#8883);background-size:200%;animation:jrRun 1.4s linear infinite}
    @keyframes jrRun{to{background-position:200% 0}}
    @media(prefers-reduced-motion:reduce){.jrBusy{animation:none}}
  `;
  document.head.append(css);
  const fieldNames={title:"Award title",event:"Tournament or event",team:"Team",season:"Season",story:"Story"};
  const safe=v=>esc(v??"").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  // Never cache originals. Only use art after a fresh authorized list for this viewer and locker.
  const artCache=new Map();
  function mount(root,room,back){
    const account=user().account,own=room.own;
    let items=[],view=root;
    const alive=el=>el.isConnected&&modal.open&&user().account===account;
    const req=(op,data={})=>reviewApi("awards",{account,peer:room.id,op,...data});
    function report(el,e){
      if(!alive(el))return;
      const target=el.querySelector('[role=status]')||$("#feedback");
      if(target)target.textContent=e.message||"Try again.";
    }
    function task(el,fn){
      if(el.dataset.pending)return;
      el.dataset.pending="1";
      const buttons=[...el.querySelectorAll("button:not(:disabled)")];
      buttons.forEach(b=>b.disabled=true);
      Promise.resolve().then(fn).catch(e=>report(el,e)).finally(()=>{
        delete el.dataset.pending;buttons.forEach(b=>b.disabled=false);
      });
    }
    function page(title,html,returnTo=back){
      openPanel(title,'<div class="journeyRoom"><button class="jrBack">← '+(returnTo===back?'Locker room':'My Awards')+'</button>'+html+'<p role="status"></p></div>');
      modal.scrollTop=0;
      view=modal.querySelector(".journeyRoom");
      view.querySelector(".jrBack").onclick=returnTo;
      return view;
    }
    async function photo(img,a,side="front"){
      const key=JSON.stringify([account,room.id,a.id,side]);
      img.dataset.loading="1";
      img.decoding="async";
      let job;
      try{
        job=artCache.get(key);
        if(!job){
          job=req("image",{id:a.id,side}).then(({art})=>{
            // Older servers may return a serialized pair during a rolling deployment.
            const src=typeof art==="string"&&art.startsWith("{")?JSON.parse(art)[side]:art;
            if(typeof src!=="string"||!/^data:image\/(webp|jpeg|png);base64,/.test(src))throw Error("Invalid award image");
            return src;
          });
          artCache.set(key,job);
          if(artCache.size>10)artCache.delete(artCache.keys().next().value);
        }
        const src=await job;
        if(!alive(img))return;
        const ready=new Promise((resolve,reject)=>{
          img.onload=resolve;img.onerror=reject;
          img.src=src;
          if(img.complete&&img.naturalWidth)resolve();
        });
        await ready;
        if(img.decode)await img.decode().catch(()=>{if(!img.naturalWidth)throw Error()});
        if(alive(img))delete img.dataset.loading;
      }catch{
        if(artCache.get(key)===job)artCache.delete(key);
        if(alive(img)){
          delete img.dataset.loading;
          report(view,Error("Award image unavailable. Reopen My Awards to retry."));
        }
      }
    }
    function arrange(el,a,target,editable){
      const piece=document.createElement("button");
      piece.className="jrPiece";piece.setAttribute("aria-label",a.info.title);
      const img=new Image();img.alt="";piece.append(img);el.append(piece);photo(img,a);
      const pos=()=>{
        target.x=Math.max(0,Math.min(100-target.size,target.x));
        target.y=Math.max(0,Math.min(100-target.size*1.5,target.y));
        Object.assign(piece.style,{width:target.size+"%",height:target.size*1.5+"%",left:target.x+"%",top:target.y+"%"});
      };
      pos();
      if(!editable){piece.onclick=()=>detail(a);return}
      if(editable!==a){piece.disabled=true;piece.style.opacity=".7";return}
      piece.classList.add("moving");
      let start,frame=0;
      piece.onpointerdown=e=>{
        if(!e.isPrimary)return;
        piece.setPointerCapture(e.pointerId);
        piece.style.willChange="transform";
        start={x:e.clientX,y:e.clientY,left:target.x,top:target.y,rect:el.getBoundingClientRect()};
      };
      piece.onpointermove=e=>{
        if(!start||!piece.hasPointerCapture(e.pointerId))return;
        target.x=start.left+100*(e.clientX-start.x)/start.rect.width;
        target.y=start.top+100*(e.clientY-start.y)/start.rect.height;
        if(!frame)frame=requestAnimationFrame(()=>{
          frame=0;if(!start)return;
          const x=Math.max(0,Math.min(100-target.size,target.x));
          const y=Math.max(0,Math.min(100-target.size*1.5,target.y));
          piece.style.transform="translate3d("+((x-start.left)*start.rect.width/100)+"px,"+((y-start.top)*start.rect.height/100)+"px,0)";
        });
      };
      const finish=()=>{
        if(!start)return;
        cancelAnimationFrame(frame);frame=0;start=null;
        piece.style.transform="";piece.style.willChange="";pos();
      };
      piece.onpointerup=piece.onpointercancel=piece.onlostpointercapture=finish;
      piece.onkeydown=e=>{
        const shift={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(shift){e.preventDefault();target.x+=shift[0];target.y+=shift[1];pos()}
      };
      return pos;
    }
    function shelf(el,active,target){
      items.filter(a=>a.place&&a.id!==active?.id).forEach(a=>arrange(el,a,{...a.place},active));
      if(active)return arrange(el,active,target,active);
    }
    async function refresh(){items=(await req("list")).items}
    function home(){
      view=root;
      const shown=items.filter(a=>a.place);
      if(!own&&!shown.length){root.replaceChildren();return}
      root.innerHTML='<div class="jrHead"><h3>'+(own?'My Hockey Journey':'Hockey Journey')+'</h3>'+(own?'<button>My Awards · '+items.length+'</button>':'')+'</div>'+
        (shown.length?'<div class="jrShelf"></div>'+shown.map(a=>'<button class="jrLink"><span>♥ '+a.likes+'</span>'+safe(a.info.title)+'</button>').join(""):own?'<button class="full jrAdd">＋ Add a real award</button>':'');
      if(own)root.querySelector('.jrHead button').onclick=library;
      if(shown.length)shelf(root.querySelector(".jrShelf"));
      root.querySelectorAll(".jrLink").forEach((b,i)=>b.onclick=()=>detail(shown[i]));
      if(root.querySelector(".jrAdd"))root.querySelector(".jrAdd").onclick=upload;
    }
    function library(){
      const el=page("My Awards",'<button class="full cta jrAdd">＋ Add award photo</button><p>Only displayed awards are visible to friends.</p><div class="jrGrid">'+items.map(a=>'<button><img alt="">'+safe(a.info.title)+'<span>'+(a.place?'On display · ♥ '+a.likes:'Private')+'</span></button>').join("")+'</div>');
      el.querySelector(".jrAdd").onclick=upload;
      el.querySelectorAll(".jrGrid button").forEach((b,i)=>{b.onclick=()=>detail(items[i],library);photo(b.querySelector("img"),items[i])});
    }
    function upload(){
      const el=page("Add an award",`
        <p>Photograph one trophy, MVP, medal, ring, puck or certificate. Keep faces and personal details out of the frame.</p>
        <label>Choose or take a photo<input type="file" accept="image/*"></label>
        <img class="jrBig" alt="Your photo" hidden>
        <label><input type="checkbox"> I earned this award and agree to AI processing.</label>
        <p>The photo stays private in My Awards. Review the preview before sharing.</p>
        <button class="full cta jrSend" disabled>Prepare award</button><div class="jrBusy" hidden></div>`,library);
      const file=el.querySelector('[type=file]'),check=el.querySelector('[type=checkbox]'),send=el.querySelector('.jrSend'),img=el.querySelector("img"),status=el.querySelector("[role=status]");
      let source;
      img.style.display="none";
      check.onchange=()=>send.disabled=!(source&&check.checked);
      file.onchange=async()=>{
        const f=file.files[0];source=null;check.checked=false;check.onchange();img.style.display="none";status.textContent="";
        if(!f)return;
        try{
          let pic;
          try{pic=await createImageBitmap(f,{imageOrientation:"from-image"})}
          catch{
            const url=URL.createObjectURL(f);
            try{pic=new Image();pic.src=url;await pic.decode()}
            finally{URL.revokeObjectURL(url)}
          }
          if(file.files[0]!==f){pic.close?.();return}
          const c=document.createElement("canvas"),s=Math.min(1,1536/Math.max(pic.width,pic.height));
          c.width=Math.round(pic.width*s);c.height=Math.round(pic.height*s);
          const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(pic,0,0,c.width,c.height);pic.close?.();
          for(const quality of [.95,.9,.84,.78,.7,.6,.5]){source=c.toDataURL("image/jpeg",quality);if(source.length<620000)break}
          if(source.length>=620000||Math.min(c.width,c.height)<32)throw Error();
          img.src=source;img.hidden=false;img.style.display="block";check.onchange();
        }catch{source=null;status.textContent="Choose a clear JPG or PNG photo."}
      };
      send.onclick=()=>task(el,async()=>{
        if(!check.checked||!source||!alive(el))return;
        file.disabled=check.disabled=true;
        el.querySelector(".jrBusy").hidden=false;
        status.textContent="Preparing your award… This can take a minute.";
        try{
          const r=await req("upload",{photo:source,consent:true});
          await refresh();if(!alive(el))return;
          const a=items.find(x=>x.id===r.id);
          if(!a)return library();
          if(r.existing)detail(a,library);else edit(a,false);
        }finally{file.disabled=check.disabled=false;el.querySelector(".jrBusy").hidden=true}
      });
    }
    function bindOriginalPreview(el,a){
      el.querySelector("details").ontoggle=async e=>{
        if(!e.target.open)return;
        try{const r=await req("original",{id:a.id});if(alive(el)){
          el.querySelector("details img").src=r.source;
          if(r.reverse&&!el.querySelector(".jrOriginalBack")){
            const reverse=new Image();reverse.className="jrBig jrOriginalBack";reverse.alt="Private original back";reverse.src=r.reverse;el.querySelector("details").append(reverse);
          }
        }}catch(err){report(el,err)}
      };
    }
    function detail(a,returnTo=back){
      const el=page("Award details",`
        <small>Photo submitted</small>
        ${a.twoSided?'<button class="jrFlip" aria-pressed="false"><span class="jrTurn"><img alt="Medal front"><img alt="Medal back"></span><span class="jrTurnLabel">↻ View back</span></button>':'<img class="jrBig" alt="Award">'}
        <h2>${safe(a.info.title)}</h2><p>${[a.info.event,a.info.team,a.info.season].filter(Boolean).map(safe).join(" · ")}</p>
        <p>${safe(a.info.story)}</p>
        ${own?`<p>${a.place?"Displayed · ♥ "+a.likes:"Private"}</p>
        <button class="full cta jrPlace">${a.place?"Move or resize":"Place in locker"}</button>
        <button class="full jrEdit">Edit details</button>
        ${a.place?'<button class="full jrHide">Put away</button>':""}
        <details><summary>Original photo · Only you</summary><img class="jrBig" alt="Private original"></details>
        <button class="full jrDelete">Delete award</button>`:
        '<button class="full cta jrLike">'+(a.liked?'♥ Liked':'♡ Like award')+' · '+a.likes+'</button>'}`,returnTo);
      photo(el.querySelector("img"),a);
      if(a.twoSided){
        const flip=el.querySelector(".jrFlip"),reverse=flip.querySelector("img:last-child");
        photo(reverse,a,"back");
        flip.onclick=()=>{
          if(!reverse.naturalWidth||reverse.dataset.loading)return report(el,Error("Loading the back…"));
          const turned=flip.getAttribute("aria-pressed")!=="true";
          el.querySelector("[role=status]").textContent="";
          flip.setAttribute("aria-pressed",String(turned));
          flip.querySelector(".jrTurnLabel").textContent=turned?"↻ View front":"↻ View back";
        };
      }
      if(!own){
        el.querySelector(".jrLike").onclick=()=>task(el,async()=>{
          await req("like",{id:a.id,like:!a.liked});await refresh();
          const current=items.find(x=>x.id===a.id);
          if(alive(el))current?detail(current):back();
        });return;
      }
      bindOriginalPreview(el,a);
      el.querySelector(".jrPlace").onclick=()=>edit(a,true);
      el.querySelector(".jrEdit").onclick=()=>edit(a,!!a.place);
      const hide=el.querySelector(".jrHide");
      if(hide)hide.onclick=()=>save(el,a,a.info,null,false);
      el.querySelector(".jrDelete").onclick=()=>{
        if(!confirm("Delete this award, both photos and its likes permanently?"))return;
        task(el,async()=>{await req("delete",{id:a.id,rev:a.rev});for(const side of ["front","back"])artCache.delete(JSON.stringify([account,room.id,a.id,side]));await refresh();if(alive(el))library()});
      };
    }
    function save(el,a,info,place,share){
      task(el,async()=>{
        await req("save",{id:a.id,rev:a.rev,info,place,share});
        if(!alive(el))return;
        if(place){back();return}
        await refresh();if(alive(el))library();
      });
    }
    function edit(a,placing){
      const idx=items.filter(x=>x.place).length;
      const target=a.place?{...a.place}:{size:24,x:5+33*(idx%3),y:10+48*(Math.floor(idx/3)%2)};
      const el=page(placing?"Place your award":"Review your award",`
        ${placing?'<div class="jrShelf"></div><label>Drag to move · Size<input type="range" min="10" max="36" value="'+target.size+'"></label>':'<img class="jrBig" alt="Award preview"><p>Saved privately. Check the lettering and correct any details before displaying.</p>'}
        <details><summary>Compare private original</summary><img class="jrBig" alt="Private original"></details>
        ${Object.entries(fieldNames).map(([k,label])=>'<label>'+label+(k==="story"?'<textarea maxlength="300" rows="2" name="story">'+safe(a.info.story)+'</textarea>':'<input name="'+k+'" maxlength="80" value="'+safe(a.info[k])+'">')+'</label>').join("")}
        ${placing?'<label><input type="checkbox"> The award and details are accurate and safe to share with locker visitors. No names or personal information.</label>':''}
        <button class="full cta jrSave">${placing?"Save display":"Save to My Awards"}</button>
        ${placing?'':'<button class="full jrNext">Continue to placement →</button>'}`,library);
      bindOriginalPreview(el,a);
      const info=()=>Object.fromEntries(Object.keys(fieldNames).map(k=>[k,el.querySelector('[name="'+k+'"]').value.trim()]));
      if(placing){
        const pos=shelf(el.querySelector(".jrShelf"),a,target);
        el.querySelector('[type=range]').oninput=e=>{target.size=+e.target.value;pos()};
      }else{
        photo(el.querySelector("img"),a);
        el.querySelector(".jrNext").onclick=()=>edit({...a,info:info()},true);
      }
      el.querySelector(".jrSave").onclick=()=>{
        if(!info().title)return report(el,Error("Add an award title."));
        if(placing&&(!el.querySelector(".moving img")?.naturalWidth||el.querySelector(".moving img").dataset.loading))return report(el,Error("Wait for the award preview to load."));
        if(placing&&!el.querySelector('[type=checkbox]').checked)return report(el,Error("Review your award and confirm sharing first."));
        save(el,a,info(),placing?target:null,placing);
      };
    }
    root.textContent=own?"Loading My Hockey Journey…":"";
    refresh().then(()=>{if(alive(root))home()}).catch(e=>{
      if(!alive(root))return;
      root.innerHTML='<button class="full">Retry loading awards</button>';
      root.querySelector("button").onclick=()=>mount(root,room,back);report(root,e);
    });
  }
  return {mount};
})();
