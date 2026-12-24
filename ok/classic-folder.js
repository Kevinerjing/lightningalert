// One level. Never replace existing sidecars. A local launcher can supply an equivalent list of MP4 handles.
;(()=>{
 const native=window.wcLocalArchive
 if(!id('autoLyrics'))return
 const status=t=>{id('folderStatus').textContent=t}
 const normalize=name=>name.normalize('NFC').toLowerCase()
 const stem=name=>normalize(name.slice(0,name.lastIndexOf('.')))
 let folder=null,epoch=0,scanning=false,persistent=true,observed=new Map(),connected=false
 function controls(){
  id('folderPick').hidden=!!native
  id('folderPick').textContent=folder?'Change folder':'Connect folder'
  id('folderScan').hidden=!folder
  id('folderScan').textContent=connected?'Scan now':'Reconnect'
  id('folderForget').hidden=!folder||!!native
 }
 async function remember(handle,read=false){
  const db=await new Promise((ok,fail)=>{
   const req=indexedDB.open('wanChang-folder-readonly',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('folder')
   req.onsuccess=()=>ok(req.result)
   req.onblocked=req.onerror=()=>fail(Error('Storage unavailable'))
  })
  try{
   return await new Promise((ok,fail)=>{
    const tx=db.transaction('folder',read?'readonly':'readwrite'),store=tx.objectStore('folder')
    const req=read?store.get('linked'):handle?store.put(handle,'linked'):store.delete('linked')
    tx.oncomplete=()=>ok(req.result)
    tx.onabort=tx.onerror=()=>fail(Error('Storage unavailable'))
   })
  }finally{db.close()}
 }
 function remove(s){
  q=q.filter(t=>t!==s)
  songs=songs.filter(t=>t!==s)
  if(s===cur)select(songs[0],false)
  if(s.url.startsWith('blob:'))URL.revokeObjectURL(s.url)
  if(s.guide)URL.revokeObjectURL(s.guide)
 }
 function detach(){
  epoch++;observed.clear();members.clear();dirWriteError=false;writable=false
  for(const s of [...songs]){
   if(s.linkedFolder)remove(s)
   else if(s.pref){s.hasLrc=false;delete s.folderLyrics;delete s.lrcKey;apply(s)}
  }
  folder=null;connected=false;controls();render();summary()
 }
 async function entries(dir){
  if(native)return native.entries()
  const mp4=[],lyrics=new Map()
  for await(const entry of dir.values()){
   if(entry.kind!=='file')continue
   if(/\.(mp4|mp3)$/i.test(entry.name))mp4.push(entry)
   if(/\.lrc$/i.test(entry.name))lyrics.set(stem(entry.name),entry)
  }
  return mp4.map(media=>({media,lyrics:lyrics.get(stem(media.name))}))
 }
 async function scan(){
  if(!folder||scanning||!connected)return
  const token=epoch,dir=folder
  scanning=true
  try{
   await restoring
   if(!native&&await dir.queryPermission({mode:'read'})!=='granted')throw new DOMException('Permission needed','NotAllowedError')
   const permission=!native&&await dir.queryPermission({mode:'readwrite'}).catch(()=>'denied')==='granted'
   const list=await entries(dir),next=new Set(),seen=new Set(),now=Date.now()
   if(token!==epoch)return
   writable=permission&&!dirWriteError
   const byName=new Map(songs.filter(s=>s.linkedFolder).map(s=>[normalize(s.mediaFile.name),s]))
   const byKey=new Map(localItems().map(s=>[s.diskKey,s]))
   let pending=0,errors=0,changed=false,matched=0,total=0
   for(const item of list){
    if(token!==epoch)return
    const name=normalize(item.media.name)
    seen.add(name)
    try{
     const file=await item.media.getFile()
     if(token!==epoch)return
     const key=mediaKey(file),old=byName.get(name),prev=observed.get(name)
     if(!file.size||(!byKey.has(key)&&now-file.lastModified<8000&&prev!==key)){
      observed.set(name,key);pending++;continue
     }
     if(old&&old.diskKey!==key){
      if(old.splitting||old===cur&&!m.paused){pending++;continue}
      remove(old);changed=true
     }
     let s=byKey.get(key)
     if(!s){
      s={name:base(file),artist:dir.name,linkedFolder:true,lines:[],keep:false,restoreSplit:true}
      if(native)Object.assign(s,{url:file.localURL,mediaFile:file,localFile:file,diskKey:key,video:true})
      else bindFile(s,file)
      songs.push(s);byKey.set(key,s);changed=true
     }
     total++;next.add(s);prefs(s)
     const before=s.lyricState
     s.hasLrc=!!item.lyrics
     if(item.lyrics){
      const f=await item.lyrics.getFile()
      if(token!==epoch)return
      const lk=mediaKey(f)
      if(lk!==s.lrcKey){
       const lines=f.size&&f.size<=4*1024*1024?parse((await f.text()).replace(/^\uFEFF/,'')):[]
       if(token!==epoch)return
       s.folderLyrics=lines.some(x=>x[1])?lines:null;s.lrcKey=lk;changed=true
       if(s.folderLyrics&&s.pref.download){delete s.pref.download;persist(s)}
      }
      if(s.folderLyrics)matched++;else errors++
     }else if(s.lrcKey){
      delete s.folderLyrics;delete s.lrcKey;changed=true
     }
     apply(s);if(s.lyricState!==before)changed=true
    }catch(e){if(e.name==='NotAllowedError')throw e;errors++}
   }
   if(token!==epoch)return
   for(const [key,s] of byName)if(!seen.has(key)&&!s.splitting&&(s!==cur||m.paused)){remove(s);changed=true}
   for(const k of observed.keys())if(!seen.has(k))observed.delete(k)
   members=next;summary();if(changed)render();run()
   status(dir.name+' · '+total+' tracks · '+matched+' LRC'+(pending?' · '+pending+' pending':'')+(errors?' · '+errors+' unreadable':'')+(persistent?'':' · session only'))
  }catch(e){
   if(token===epoch){
    if(e.name==='NotAllowedError'||e.name==='SecurityError'){detach();folder=dir;controls();status('Folder access expired. Click Reconnect.')}
    else status('Cannot read the folder. Check access and try Scan now.')
   }
  }finally{scanning=false;if(token!==epoch&&connected)scan()}
 }
 on('folderPick',async()=>{
  try{
   const win=id('folderPick').ownerDocument.defaultView
   const dir=await win.showDirectoryPicker({id:'wanchang-local',startIn:'downloads',mode:auto.checked?'readwrite':'read'})
   detach();folder=dir;connected=true;controls();status('Scanning…')
   try{await remember(dir);persistent=true}catch{persistent=false;await remember(null).catch(()=>{})}
   await scan();id('localTab').click()
  }catch{status('Selection cancelled or restricted. Try a subfolder such as Downloads / Karaoke.')}
 })
 on('folderScan',async()=>{
  if(!folder)return
  if(!connected&&!native){
   try{connected=await folder.requestPermission({mode:'read'})==='granted'}catch{}
   if(!connected){status('Read access required. Choose Reconnect or Change folder.');return}
   controls()
  }
  await scan()
 })
 on('folderForget',async()=>{
  connected=false;epoch++
  id('folderPick').disabled=id('folderForget').disabled=id('folderScan').disabled=true
  status('Disconnecting…')
  let cleared=true
  try{await remember(null)}catch{cleared=false}
  detach()
  id('folderPick').disabled=id('folderForget').disabled=id('folderScan').disabled=false
  status(cleared?'Disconnected. Original files unchanged.':'Disconnected for now. Browser could not clear the saved link.')
 })
 async function init(){
  controls()
  if(!native&&!window.showDirectoryPicker){
   id('folderPick').disabled=true;status('Use desktop Chrome or Edge for folder sync.');return
  }
  const token=epoch
  try{
   const dir=native||await remember(null,true)
   if(!dir||token!==epoch)return
   const granted=!!native||await dir.queryPermission({mode:'read'})==='granted'
   if(token!==epoch)return
   folder=dir;connected=granted;controls()
   if(granted)await scan()
   else status(dir.name+' · Click Reconnect to allow reading.')
  }catch{status('Choose a folder to enable local sync.')}
 }
 // The on-disk lyrics and the user's preferred version have separate lifetimes.
 const auto=id('autoLyrics'), fill=id('fillLyrics'), allow=id('allowLyrics')
 const key=s=>'wc.lrc.v1:'+s.diskKey
 let dirWriteError=false
 let members=new Set(),writable=false,job=null,searchID=0,storageWarning=false
 try{auto.checked=localStorage.getItem('wc.lrc.auto')!=='off'}catch{}
 function prefs(s){
  if(!s.pref){
   try{s.pref=JSON.parse(localStorage.getItem(key(s))||'{}')}catch{}
   s.pref ||= {}
   if(Number.isFinite(s.pref.delay))s.delay=s.pref.delay
   s.originalLines=s.lines||[]
  }
  return s.pref
 }
 function persist(s){
  try{localStorage.setItem(key(s),JSON.stringify(s.pref))}
  catch{storageWarning=true}
 }
 function apply(s){
  const p=prefs(s)
  const raw=p.manual?.raw||(!s.hasLrc&&!s.originalLines.length&&p.download)
  const lines=raw?(s.cachedRaw===raw?s.cachedLines:parse(raw)):s.folderLyrics||s.originalLines
  s.cachedRaw=raw;s.cachedLines=lines
  if(s.lines!==lines){s.lines=lines;if(cur===s)window.classicScore?.restart()}
  s.lyricState=p.manual?'Selected':s.folderLyrics?'Local LRC':s.hasLrc?'Check LRC':s.originalLines.length?'Saved LRC':p.download?'Cached':s.lookup||'Missing'
 }
 function summary(){
  fill.disabled=!connected||!!job
  allow.hidden=!connected||!!native||writable
  const arr=[...members],missing=arr.filter(s=>!s.lines?.length).length
  id('lyricStatus').textContent=(job?'Checking '+job.done+' / '+job.total+'… ':connected?(arr.length-missing)+' synced · '+missing+' missing · ':'Connect a music folder. ')+(connected?(writable?'Save beside music':native?'Browser cache only':'Browser cache · allow saving for files'):'')+(storageWarning?' · Storage full or blocked, changes may be temporary':'')
 }
 function choose(s,raw,label){
  const p=prefs(s)
  p.manual={raw,label};s.revision=(s.revision||0)+1
  if(members.has(s)&&!s.hasLrc&&!s.originalLines.length&&!p.download)p.download=raw
  persist(s);apply(s);render();summary()
  if(members.has(s)&&writable)saveNew(s,epoch).then(()=>scan())
 }
 function guess(s){
  const clean=v=>v.replace(/_/g,' ').replace(/\s*[\[(](?:[^\])]*(?:official|video|lyrics?|audio|1080p|720p|4k|\bhd\b|feat\.|ft\.)[^\])]*)[\])]/ig,' ').replace(/\s+(?:official(?: music)? video|official audio|lyrics?|1080p|720p|4k|hd)\s*$/i,'').replace(/\s+(?:ft|feat)\.?\s+.*$/i,'').replace(/\s+/g,' ').trim()
  const parts=base(s.mediaFile).replace(/_/g,' ').split(/\s+[-–—]\s+/)
  const artist=parts.length>1?clean(parts.shift()):''
  return {title:clean(parts.join(' - ')),artist}
 }
 const norm=x=>x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
 async function lookup({title,artist}){
  if(!title)return []
  const args=new URLSearchParams({track_name:title})
  if(artist)args.set('artist_name',artist)
  const res=await fetch('https://lrclib.net/api/search?'+args,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('Search unavailable')
  return (await res.json()).filter(r=>r.trackName&&r.artistName&&typeof r.syncedLyrics==='string'&&r.syncedLyrics.length<500000&&parse(r.syncedLyrics).some(x=>x[1]))
 }
 function duration(s){
  if(s.lengthSec)return Promise.resolve(s.lengthSec)
  return new Promise(resolve=>{
   const el=document.createElement('video')
   const timer=setTimeout(()=>finish(0),6000)
   function finish(t){
    clearTimeout(timer);el.onloadedmetadata=el.onerror=null;el.removeAttribute('src');el.load()
    resolve(s.lengthSec=Number.isFinite(t)?t:0)
   }
   el.preload='metadata';el.onloadedmetadata=()=>finish(el.duration);el.onerror=()=>finish(0);el.src=s.url
  })
 }
 function best(rows,meta,seconds){
  const diff=r=>Math.abs(Number(r.duration)-seconds)
  const exact=rows.filter(r=>norm(r.trackName.split(/\s+\(?(?:feat|ft)\.?\s/i)[0])===norm(meta.title)&&
    (!meta.artist||r.artistName.split(/, | & | feat\.? /i).some(a=>norm(a)===norm(meta.artist))||norm(r.artistName)===norm(meta.artist))&&
    seconds>0&&r.duration>0&&diff(r)<=(meta.artist?6:2)).sort((a,b)=>diff(a)-diff(b))
  if(new Set(exact.map(r=>norm(r.artistName))).size!==1)return
  return exact[0]
 }
 const valid=(s,token)=>token===epoch&&connected&&members.has(s)&&songs.includes(s)
 async function saveNew(s,token){
  const dir=folder,raw=s.pref.download,name=base(s.mediaFile)+'.lrc'
  const ok=()=>valid(s,token)&&writable&&!s.hasLrc&&raw&&raw===s.pref.download
  if(!ok())return
  async function write(){
   if(!ok())return
   // Recheck after the network request, including case variants on Linux.
   for await(const e of dir.values())if(normalize(e.name)===normalize(name))return
   if(!ok())return
   const file=await dir.getFileHandle(name,{create:true})
   if((await file.getFile()).size||!ok())return
   const out=await file.createWritable({keepExistingData:true,mode:'exclusive'})
   try{
    if((await file.getFile()).size||!ok())return await out.abort()
    await out.write(raw)
    if(!ok()||(await file.getFile()).size)return await out.abort()
    await out.close()
   }catch(err){await out.abort().catch(()=>{});throw err}
  }
  try{if(navigator.locks)await navigator.locks.request('wc-lrc:'+normalize(name),write);else await write()}
  catch{if(valid(s,token)){dirWriteError=true;writable=false;s.lookup='Save failed';summary()}}
 }
 async function run(force=false){
  if(job||!connected)return
  const token=epoch
  const todo=[...members].filter(s=>!s.hasLrc&&(s.pref.download?writable&&(force||auto.checked):!s.lines.length&&(force||auto.checked&&(!s.attempt||Date.now()-s.attempt>3600000))))
  if(!todo.length){summary();return}
  job={done:0,total:todo.length};summary()
  let wrote=false
  try{
   for(const s of todo){
    if(!valid(s,token))continue
    if(!s.pref.download){
     if(!force&&!auto.checked)break
     if(s.hasLrc||s.lines.length)continue
     const rev=s.revision
     s.lookup='Searching…';s.attempt=Date.now();apply(s);render()
     try{
      const meta=guess(s),[rows,seconds]=await Promise.all([lookup(meta),duration(s)])
      if(!valid(s,token)||rev!==s.revision||s.hasLrc)continue
      if(!force&&!auto.checked){s.lookup='Missing';s.attempt=0;apply(s);render();break}
      const match=best(rows,meta,seconds)
      if(match){s.pref.download=match.syncedLyrics;persist(s)}
      else s.lookup=rows.length?'Choose version':'No match'
     }catch{if(!valid(s,token))continue;s.lookup='Retry search'}
     apply(s);render()
    }
    if(writable&&s.pref.download){await saveNew(s,token);wrote=true}
    job.done++;summary()
   }
  }finally{job=null;summary();if(wrote||token!==epoch)setTimeout(scan,1000)}
 }
 auto.onchange=()=>{
  try{localStorage.setItem('wc.lrc.auto',auto.checked?'on':'off')}catch{}
  if(auto.checked)run(true)
 }
 fill.onclick=()=>run(true)
 allow.onclick=async()=>{
  const token=epoch
  try{
   const granted=await folder.requestPermission({mode:'readwrite'})==='granted'
   if(token!==epoch)return
   dirWriteError=false;writable=granted;summary()
   if(granted)await scan()
  }catch{summary()}
 }
 const note=t=>id('versionNote').textContent=t
 function open(s){
  searchID++;id('versions').hidden=!s.mediaFile
  if(!s.mediaFile)return
  const p=prefs(s),meta=guess(s)
  id('lookupTitle').value=meta.title;id('lookupArtist').value=meta.artist
  id('versionList').replaceChildren()
  id('restoreLyrics').disabled=!p.manual
  note(p.manual?.label||s.lyricState||'Search for synchronized lyrics.')
 }
 on('restoreLyrics',()=>{
  const s=editingSong,p=prefs(s)
  delete p.manual;persist(s);apply(s);open(s);render();summary()
 })
 on('searchVersions',async()=>{
  const s=editingSong,seq=++searchID,list=id('versionList')
  list.replaceChildren();note('Searching…')
  try{
   const rows=await lookup({title:id('lookupTitle').value.trim(),artist:id('lookupArtist').value.trim()})
   if(seq!==searchID)return
   note(rows.length?'Select a version':'No timed results. Try changing the title or artist.')
   for(const r of rows){
    const b=document.createElement('button')
    b.className='btn';b.textContent=[r.artistName,r.trackName,r.albumName,Math.round(r.duration)+'s','#'+r.id].filter(Boolean).join(' · ')
    b.onclick=()=>{choose(s,r.syncedLyrics,b.textContent);open(s)}
    list.append(b)
   }
  }catch{if(seq===searchID)note('Search failed. Check the connection and retry.')}
 })
 window.folderLrc={open,choose,timing(s){if(s.mediaFile){prefs(s).delay=s.delay;persist(s)}}}
 restoring.then(()=>{for(const s of localItems()){prefs(s);apply(s)}render()})
 summary()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)scan()})
 window.addEventListener('focus',scan)
 setInterval(scan,15000)
 init()
})()
