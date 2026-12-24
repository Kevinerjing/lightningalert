// Local files only. Keep the original video as the clock for audio, lyrics and scoring.
;(()=>{
 const jobs=[],version='vocals-0cbe651f-v1:',eligible=s=>!!s?.localFile
 let busy=false,worker=null,abort=null,releaseTimer,dbPromise
 const enabled=()=>id('autoSplit').checked
 function database(){
  return dbPromise??=new Promise((ok,fail)=>{
   const r=indexedDB.open('wanChang-classic-stems',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('pairs')
   r.onsuccess=()=>ok(r.result)
   r.onerror=r.onblocked=()=>fail(Error('Local storage unavailable'))
  })
 }
 async function store(key,pair){
  const db=await database()
  return new Promise((ok,fail)=>{
   const tx=db.transaction('pairs',pair?'readwrite':'readonly'),table=tx.objectStore('pairs')
   const r=pair?table.put(pair,key):table.get(key)
   tx.oncomplete=()=>ok(r.result)
   tx.onabort=tx.onerror=()=>fail(tx.error)
  })
 }
 function update(s,text,pct){
  s.splitText=text;s.splitPct=pct
  if(cur===s)paint()
  if(s.splitting&&jobs[0]===s){
   id('jobText').textContent=s.name+' · '+text
   id('jobBar').value=pct
  }
 }
 function paint(){
  const s=cur
  id('stems').hidden=!eligible(s)
  if(!eligible(s))return
  id('splitText').textContent=s.splitText||'Original audio'
  id('splitBar').hidden=!s.splitting
  id('splitBar').value=s.splitPct||0
  id('pairLevels').hidden=!s.pair||!!s.guide||s.originalMix
  id('splitAction').textContent=s.splitting?'Cancel':s.pair?(s.originalMix?'Use split tracks':'Use original'):'Separate'
  id('splitAction').disabled=!!s.guide||(!s.splitting&&jobs.includes(s))
  if(s.guide)id('splitText').textContent='Manual guide active. Clear it to use AI separation.'
  else if(s.originalMix&&s.pair)id('splitText').textContent='Original mix selected'
  for(let key of ['lead','band']){
   id(key).value=s[key]??100
   id(key+'Out').textContent=id(key).value+'%'
  }
 }
 function queue(s){
  if(!eligible(s)||s.splitting||s.pair||jobs.includes(s))return
  s.splitting=true;jobs.push(s);update(s,'Queued',0)
  if(cur===s){resetDuck();guideUI()}
  drain()
 }
 function run(s,channels){
  return new Promise((resolve,reject)=>{
   worker??=new Worker('classic-demucs.js?v=1',{type:'module'})
   abort=()=>reject(Error('Cancelled'))
   worker.onerror=e=>reject(Error(e.message||'Worker unavailable'))
   worker.onmessage=({data:d})=>{
    if(d.result)resolve(d.result)
    else if(d.error)reject(Error(d.error))
    else update(s,d.text,d.value)
   }
   worker.postMessage(channels,channels.map(c=>c.buffer))
  })
 }
 function release(){worker?.terminate();worker=null}
 async function process(s){
  update(s,'Checking local cache',1)
  let file=s.localFile
  if(file.size>512*1024*1024)throw Error('File too large for in-browser separation')
  let bytes=await file.arrayBuffer()
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  const key=version+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
  const cached=await store(key).catch(()=>null)
  if(!s.splitting)return
  if(cached?.voice?.size&&cached?.music?.size){
   s.pair=cached;update(s,'Ready · loaded from cache',100);return
  }
  update(s,'Decoding audio on this device',3)
  let audio=await new OfflineAudioContext(2,1,44100).decodeAudioData(bytes)
  bytes=null
  if(!s.splitting)return
  if(!audio.length||audio.duration>900)throw Error('Unsupported duration')
  const channels=[audio.getChannelData(0).slice(),audio.getChannelData(audio.numberOfChannels>1?1:0).slice()]
  audio=null
  const pair=await run(s,channels)
  abort=null
  if(!s.splitting)return
  update(s,'Saving locally',98)
  let saved=true
  try{await store(key,pair)}catch{saved=false}
  if(!s.splitting)return
  s.pair=pair;update(s,saved?'Ready · cached on this device':'Ready · cache unavailable',100)
 }
 async function drain(){
  if(busy)return
  busy=true;id('clearPairs').disabled=true;clearTimeout(releaseTimer)
  while(jobs.length){
   const s=jobs[0]
   id('job').hidden=false
   try{await process(s)}
   catch(e){
    release()
    if(s.splitting){console.warn('Separation:',e.message);update(s,'Could not separate · using original audio. Retry in Chrome or Edge.',0)}
   }finally{
    abort=null;jobs.shift();s.splitting=false
    if(cur===s){resetDuck();guideUI()}
   }
  }
  id('job').hidden=true;busy=false;id('clearPairs').disabled=false
  releaseTimer=setTimeout(release,15000)
 }
 function cancel(s){
  const at=jobs.indexOf(s)
  if(at<0)return
  s.splitting=false
  if(!at&&abort){abort();release()}
  if(at>0)jobs.splice(at,1)
  update(s,'Cancelled · original audio',0)
  if(cur===s)guideUI()
 }
 let owner=null,buffers=null,nodes=[],started=0,offset=0,speed=1,epoch=0
 const split=()=>!!cur?.pair&&!cur.originalMix&&!cur.guide
 const waiting=()=>!!cur?.splitting&&!cur.guide
 function stop(){
  for(const {src,gain} of nodes){try{src.stop()}catch{}src.disconnect();gain.disconnect()}
  nodes=[]
 }
 function detach(){
  epoch++;stop();owner=null;buffers=null;m.muted=false
 }
 function volume(){
  if(!nodes.length)return
  const targets=[vol*(cur.band??100)/100,vol*(cur.lead??100)/100*factor]
  nodes.forEach(({gain},i)=>gain.gain.setTargetAtTime(targets[i],ctx.currentTime,.015))
 }
 function sync(){
  if(!split()||owner!==cur||!buffers)return
  if(!ctx||ctx.state!=='running'){
   stop();m.muted=false;return
  }
  if(m.paused||m.ended||m.seeking||m.readyState<3){stop();return}
  const t=m.currentTime
  if(t>=buffers[0].duration){stop();return}
  if(nodes.length&&speed===m.playbackRate&&Math.abs(t-offset-(ctx.currentTime-started)*speed)<.085)return
  stop()
  started=ctx.currentTime;offset=t;speed=m.playbackRate
  nodes=buffers.map((buffer,i)=>{
   const src=ctx.createBufferSource(),gain=ctx.createGain()
   src.buffer=buffer;src.playbackRate.value=speed
   gain.gain.value=vol*(i?(cur.lead??100)*factor:(cur.band??100))/100
   src.connect(gain).connect(ctx.destination)
   return {src,gain}
  })
  m.muted=true
  for(const {src} of nodes)src.start(started,t)
 }
 async function attach(){
  paint()
  if(!split()){if(owner)detach();return}
  if(owner===cur)return
  detach();owner=cur
  const token=epoch,s=cur
  try{
   const dec=new OfflineAudioContext(2,1,44100)
   const decoded=await Promise.all([s.pair.music,s.pair.voice].map(async blob=>dec.decodeAudioData(await blob.arrayBuffer())))
   if(token!==epoch||s!==cur)return
   buffers=decoded
   sync()
  }catch{
   if(token===epoch){s.originalMix=true;detach();guideUI();notify('Audio tracks unavailable. Playing original.')}
  }
 }
 function prepare(){
  if(!eligible(cur))return
  try{unlock();ctx.resume().then(sync).catch(()=>{})}catch{notify('Web Audio unavailable. Playing original.')}
 }
 for(const key of ['lead','band'])id(key).oninput=e=>{
  cur[key]=Number(e.target.value);id(key+'Out').textContent=cur[key]+'%';volume()
 }
 id('splitAction').onclick=()=>{
  if(cur.splitting)return cancel(cur)
  if(!cur.pair)return queue(cur)
  cur.originalMix=!cur.originalMix;resetDuck();guideUI();prepare()
 }
 id('clearPairs').onclick=async()=>{
  if(busy||!window.confirm('Delete cached separated tracks from this browser? Original files and the model stay on this device.'))return
  try{
   const db=await database()
   await new Promise((ok,fail)=>{
    const tx=db.transaction('pairs','readwrite')
    tx.objectStore('pairs').clear();tx.oncomplete=ok;tx.onabort=tx.onerror=fail
   })
   for(const s of songs)if(s.pair)s.splitText='Ready · session only'
   paint();notify('Separated audio cache cleared.')
  }catch{notify('Could not clear the audio cache.')}
 }
 id('cancelJob').onclick=()=>{if(jobs[0])cancel(jobs[0])}
 for(const e of ['pause','waiting','seeking','ended','emptied'])m.addEventListener(e,stop)
 for(const e of ['playing','seeked','ratechange'])m.addEventListener(e,sync)
 window.addEventListener('pagehide',()=>{stop();if(abort)cancel(jobs[0]);release()})
 window.stemPlayer={split,waiting,prepare,attach,detach,sync,volume,imported(items){if(enabled())items.forEach(queue)}}
})()
