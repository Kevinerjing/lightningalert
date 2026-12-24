// Read-only, one level. A local launcher can supply an equivalent list of MP4 handles.
;(()=>{
 const native=window.wcLocalArchive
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
  epoch++;observed.clear()
  for(const s of [...songs]){
   if(s.linkedFolder)remove(s)
   else if(s.folderLyrics){if(s.lines===s.folderLyrics)s.lines=s.beforeFolder||[];delete s.folderLyrics;delete s.lrcKey}
  }
  folder=null;connected=false;controls();render()
 }
 async function entries(dir){
  if(native)return native.entries()
  const mp4=[],lyrics=new Map()
  for await(const entry of dir.values()){
   if(entry.kind!=='file')continue
   if(/\.mp4$/i.test(entry.name))mp4.push(entry)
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
   const list=await entries(dir),seen=new Set(),now=Date.now()
   if(token!==epoch)return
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
     total++
     if(item.lyrics){
      const f=await item.lyrics.getFile()
      if(token!==epoch)return
      const lk=mediaKey(f)
      if(lk!==s.lrcKey){
       if(!f.size||f.size>4*1024*1024){errors++;continue}
       const lines=parse((await f.text()).replace(/^\uFEFF/,''))
       if(token!==epoch)return
       if(!lines.length){errors++;continue}
       if(!s.folderLyrics||s.lines!==s.folderLyrics)s.beforeFolder=s.lines
       s.lines=s.folderLyrics=lines;s.lrcKey=lk;changed=true
       if(cur===s)window.classicScore?.draw()
      }
      matched++
     }else if(s.folderLyrics){
      if(s.lines===s.folderLyrics)s.lines=s.beforeFolder||[]
      delete s.folderLyrics;delete s.lrcKey;changed=true
     }
    }catch(e){if(e.name==='NotAllowedError')throw e;errors++}
   }
   if(token!==epoch)return
   for(const [key,s] of byName)if(!seen.has(key)&&!s.splitting&&(s!==cur||m.paused)){remove(s);changed=true}
   for(const k of observed.keys())if(!seen.has(k))observed.delete(k)
   if(changed)render()
   status(dir.name+' · '+total+' MP4 · '+matched+' LRC'+(pending?' · '+pending+' pending':'')+(errors?' · '+errors+' unreadable':'')+(persistent?'':' · session only'))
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
   const dir=await win.showDirectoryPicker({id:'wanchang-local',startIn:'downloads',mode:'read'})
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
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)scan()})
 window.addEventListener('focus',scan)
 setInterval(scan,15000)
 init()
})()
