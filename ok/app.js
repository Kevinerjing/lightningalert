// The player stays here. The existing controls can live in a second window.
let controlDocument=null
const $=s=>document.querySelector(s) || controlDocument?.querySelector(s),id=s=>$('#'+s),on=(s,f)=>id(s).onclick=f
const paths={wave:'M2 10v4M6 6v12M10 2v20M14 7v10M18 4v16M22 10v4',cast:'M2 7V4h20v16h-7M2 10a10 10 0 0 1 10 10M2 15a5 5 0 0 1 5 5M2 20h.1',tv:'M2 4h20v14H2zM8 21h8',expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',lyric:'M3 4h18v14H9l-5 4v-4H3zM7 9h10M7 13h6',repeat:'M16 2l4 4-4 4M20 6H7q-4 0-4 5M8 22l-4-4 4-4M4 18h13q4 0 4-5',prev:'M5 5v14M19 5L8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',play:'M6 4l13 8-13 8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',off:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',plus:'M12 4v16M4 12h16',remove:'M5 12h14',check:'M3 12l6 6L21 6'}
function icon(k){return '<svg viewBox="0 0 24 24" fill="'+(' play pause next prev '.includes(' '+k+' ')?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(e=>e.outerHTML=icon(e.dataset.i))
const c=$('canvas').getContext('2d')
function art(h){
let g=c.createLinearGradient(0,0,0,900)
;['#12143a','#453683','#ac63ac','#ffb28f','#69438f','#191539','#0c1024'].forEach((s,i)=>g.addColorStop(i/6,s))
c.fillStyle=g;c.fillRect(0,0,1600,900)
for(let i=0;i<480;i++){c.fillStyle='rgba(255,255,255,'+Math.random()*.9+')';c.fillRect(Math.random()*1600,Math.random()*383,3,3)}
c.fillStyle='#fff2cf';c.shadowColor='#ffb197';c.shadowBlur=85;c.beginPath();c.arc(810,296,108,0,7);c.fill();c.shadowBlur=0
for(let j=0;j<4;j++){
c.fillStyle=['#8d5799','#654486','#3b3067','#231f4a'][j];c.beginPath();c.moveTo(0,493)
for(let x=0;x<=1600;x+=3)c.lineTo(x,305+j*52+49*Math.sin(x/129+j)+25*Math.cos(x/75+j)+9*Math.sin(x/19)+Math.random()*6-Math.abs(x-800)*.115)
c.lineTo(1600,493);c.fill()}
for(let i=0;i<1900;i++){let y=Math.random()*407;c.fillStyle=i%4?'#ffceb32e':'#24194466';c.fillRect(800+(Math.random()-.5)*(i%3?150+y:1650),493+y,Math.random()*68,2)}
for(let x=0;x<1600;x+=4){let d=Math.abs(x-800),y=850-d*.42+24*Math.sin(x/81),t=Math.random()*Math.pow(d/800,5)*390;c.fillStyle='#10122c';c.fillRect(x,y,5,400);for(let k=0;k<6;k++){c.beginPath();c.moveTo(x,y-t+k*t*.13);c.lineTo(x-t*.12,y-t*.65+k*t*.13);c.lineTo(x+t*.12,y-t*.65+k*t*.13);c.fill()}}
$('canvas').style.filter='hue-rotate('+h+'deg)'}
function demo(notes,lines){
const rate=22050,beat=.5,n=rate*beat*notes.length,b=new ArrayBuffer(44+2*n),v=new DataView(b)
for(let [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k))
for(let [i,x] of [[4,36+n*2],[16,16],[24,rate],[28,rate*2],[40,n*2]])v.setUint32(i,x,true)
for(let [i,x] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,x,true)
for(let i=0;i<notes.length;i++){let f=[0,262,294,330,349,392,440,494][notes[i]];if(!f)continue
for(let k=0;k<rate*beat*1.8&&i*rate*beat+k<n;k++){let t=k/rate,a=6.283*f*t,p=44+2*(i*rate*beat+k);v.setInt16(p,v.getInt16(p,true)+9000*(Math.sin(a)+.21*Math.sin(2*a)+.3*Math.sin(a/2))*Math.min(1,t*90)*Math.exp(-5*t),true)}}
return {url:URL.createObjectURL(new Blob([b],{type:'audio/wav'})),lines:lines.map((s,i)=>[i*4,s]),artist:'Piano demo · Synced lyrics'}}
let songs=[{name:'500 Miles',artist:'Peter, Paul and Mary',yt:'Eiz3rhnlH94',vocal:'YrDLI57ubU0',lrcID:5142036},{name:'Memories',artist:'Maroon 5',yt:'KSr0TJH5m-Q',vocal:'OYrTO7slaAE',lrcID:7862714},{name:'萤火虫',artist:'伊能静 · Annie Yi',alias:'螢火蟲 伊能靜 Firefly yinghuochong',yt:'7baTI3S7Et4',vocal:'7baTI3S7Et4',originalOnly:true},{"name":"Blinding Lights","artist":"The Weeknd","vocal":"fHI8X4OXluQ","yt":"Cj4hcXZs3Lc","alias":"the weekend"},
{"name":"Save Your Tears","artist":"The Weeknd","vocal":"u6lihZAcy4s","yt":"n4dG93qt0B8","alias":"the weekend"},
{"name":"Something Just Like This","artist":"The Chainsmokers & Coldplay","vocal":"FM7MFYoylVs","yt":"1FE7rNOZjC8","alias":"somthing just like this","lookupArtist":"The Chainsmokers"},
{"name":"Perfect","artist":"Ed Sheeran","vocal":"iKzRIweSBLA","yt":"sPMA1tqWuf4"},
{"name":"All I Want for Christmas Is You","artist":"Mariah Carey","vocal":"NrGGIoDL6U4","yt":"S2oL0DD4Vvo","alias":"Christmas"},
{"name":"Feliz Navidad","artist":"José Feliciano","vocal":"N8NcQzMQN_U","yt":"3qTDEpO7k8s","alias":"Feliz navies Christmas"},
{"name":"On écrit sur les murs","artist":"Kids United","vocal":"VV5oVYVGfNc","yt":"i6mnNR3RiDU"},
{"name":"L’Oiseau et l’Enfant","artist":"Kids United","vocal":"DQH1HlQeHdo","yt":"cHKyor9_FGM"},
{"name":"Tout le bonheur du monde","artist":"Kids United","vocal":"oco37TG2LOM","yt":"dQpHsJNJH1g"},
{"name":"Mama Africa","artist":"Kids United","vocal":"Nn1Zs_ijOZA","yt":"Nn1Zs_ijOZA","originalOnly":true},
{"name":"Le Monde nous appartiendra","artist":"Kids United","vocal":"MJqm-vyj2qo","yt":"MJqm-vyj2qo","originalOnly":true},
{"name":"Chante (Love Michel Fugain)","artist":"Kids United","vocal":"8OHkHRDOars","yt":"8OHkHRDOars","originalOnly":true},
{"name":"Les Lacs du Connemara","artist":"Kids United","vocal":"ayab7J9vZNs","yt":"ayab7J9vZNs","originalOnly":true},
{name:'Two Tigers',...demo('123112313450345056543156543115011501'.replace('565431565431','5654301056543010'),['Two little tigers, two little tigers','Running fast, running fast','One of them has no ears','One of them has no tail','How strange, how strange!'])}]
let cur,q=[],queued=false,loop=false,m=$('video'),stage=id('stage'),vol=.8,player,ready=false,frame,timeout,hideTimer,toastTimer
function notify(s){id('notice').hidden=false;id('notice').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>id('notice').hidden=true,3200)}
const normalizeTitle=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'')
function matchesSong(s,query){return normalizeTitle([s.name,s.artist,s.alias||''].join(' ')).includes(normalizeTitle(query))}
const bieberCatalog=["Baby","Sorry","Love Yourself","What Do You Mean?","Ghost","Anyone","As Long As You Love Me","Mistletoe","Boyfriend","Beauty and a Beat","Never Say Never","One Time","One Less Lonely Girl","Love Me"]
 .map(name=>({name,artist:'Justin Bieber',alias:'贾斯汀比伯'}))
function attachRecording(song){
 const picker=document.createElement('input')
 picker.type='file'
 picker.accept='audio/*,video/*'
 picker.onchange=()=>{
  const file=picker.files[0]
  if(!file||song.url)return
  importMedia([file],song)
  if(innerWidth<=860)stage.scrollIntoView({block:'start'})
 }
 picker.click()
}
// This origin's local files survive reloads. Never store temporary blob URLs.
let localView=false,libraryDB,restoring=Promise.resolve()
const localItems=()=>songs.filter(s=>s.mediaFile)
const mediaKey=f=>JSON.stringify([f.name,f.size,f.lastModified])
function localStatus(text){if(id('localStatus'))id('localStatus').textContent=text}
function mediaDB(){
 return libraryDB??=new Promise((resolve,reject)=>{
  const req=indexedDB.open('WanChang-Classic-Library',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('songs',{keyPath:'key'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=req.onblocked=()=>reject(req.error)
 })
}
async function mediaOp(op,write=true){
 const db=await mediaDB()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('songs',write?'readwrite':'readonly'),req=op(tx.objectStore('songs'))
  tx.oncomplete=()=>resolve(req.result)
  tx.onerror=tx.onabort=()=>reject(tx.error)
 })
}
function bindFile(s,f){
 s.mediaFile=f;s.diskKey=mediaKey(f);s.url=URL.createObjectURL(f)
 s.video=f.type.startsWith('video')||/\.(mp4|mov)$/i.test(f.name)
 s.localFile=/\.(mp4|mp3|m4a|mov)$/i.test(f.name)||['audio/mpeg','video/mp4','audio/mp4'].includes(f.type)?f:null
 return s
}
async function saveLocal(s){
 if(!s.mediaFile||!s.keep||s.removing)return
 s.saving=true;localStatus('Saving on this device…')
 try{
  await mediaOp(db=>db.put({key:s.diskKey,file:s.mediaFile,name:s.name,artist:s.artist,alias:s.alias,lines:s.originalLines||s.lines,delay:s.delay||0,added:s.added}))
  s.saved=true
  localStatus('Saved in this browser · '+localItems().filter(t=>t.saved).length+' songs')
 }catch{
  localStatus('Could not save '+s.name+'. Check free space or browser storage. Keep this tab open.')
  notify('Could not save this song on this device.')
 }finally{s.saving=false;render()}
}
async function restoreMedia(){
 try{
  const rows=await mediaOp(db=>db.getAll(),false)
  for(const r of rows.sort((a,b)=>a.added-b.added)){
   if(!r.file?.size||songs.some(t=>t.diskKey===r.key))continue
   const s=bindFile({name:r.name,artist:r.artist,alias:r.alias,lines:r.lines||[],delay:r.delay||0,added:r.added,saved:true,keep:true,restoreSplit:true},r.file)
   s.diskKey=r.key;songs.push(s)
  }
  if(rows.length){localStatus(rows.length+' saved in this browser');render()}
 }catch{localStatus('Browser storage unavailable. Imports will last for this session.')}
}
async function removeMedia(s){
 if(s.splitting)return notify('Cancel separation before removing this song.')
 if(s.saving||s.removing||!window.confirm('Remove “'+s.name+'” from this library? Your original file stays on disk.'))return
 s.removing=true
 try{
  if(s.saved)await mediaOp(db=>db.delete(s.diskKey))
  q=q.filter(t=>t!==s);songs=songs.filter(t=>t!==s)
  if(cur===s)select(songs[0],false)
  URL.revokeObjectURL(s.url)
  if(s.guide)URL.revokeObjectURL(s.guide)
  if(bieberCatalog.includes(s))for(const k of ['url','guide','guideFile','scoreFile','pair','mediaFile','localFile','saved','removing','splitting','lines','delay','scoreLines'])delete s[k]
  localStatus('Removed from Library. Separated audio cache is managed separately.')
  render()
 }catch{localStatus('Could not remove the saved copy. Try again.')}
 finally{s.removing=false}
}
async function importMedia(fs,entry=null){
 await restoring
 const items=[],keep=!!id('rememberSongs')?.checked
 for(const f of fs.filter(f=>! /\.lrc$/i.test(f.name))){
  const l=fs.find(x=>/\.lrc$/i.test(x.name)&&base(x).toLowerCase()===base(f).toLowerCase())
  const key=mediaKey(f)
  let s=songs.find(t=>t.diskKey===key)
  if(!s){
   s=bindFile(entry||{name:base(f),artist:'Local file'},f)
   s.lines=[];s.added=Date.now();songs.push(s)
  }
  if(l){const lines=parse(await l.text());if(lines.length){s.lines=lines;if(s.pref)s.originalLines=lines}}
  s.keep=!s.linkedFolder&&(s.saved||keep)
  s.restoreSplit=false
  if(!items.includes(s))items.push(s)
 }
 if(!items.length)return notify('Choose audio or video. Add an LRC under Lyrics.')
 id('library').click();select(items[0],!!entry)
 window.stemPlayer?.imported(items)
 for(const s of items)if(s.keep)await saveLocal(s)
}

function render(){
if(id('localTab')){
 id('localTab').classList.toggle('active',localView)
 id('localTab').textContent='Local ('+localItems().length+')'
}
id('queue').textContent='Queue ('+q.length+')'
for(let k of ['library','queue'])id(k).classList.toggle('active',!localView&&queued===(k==='queue'))
let list=id('list');list.replaceChildren()
for(let s of (queued?q:localView?localItems():songs.concat(bieberCatalog.filter(s=>!s.url&&!localItems().some(t=>t.name===s.name&&t.artist===s.artist)))).filter(s=>matchesSong(s,$('input[type=search]').value))){
let el=document.createElement('div');el.className='song '+(s===cur?'current':'')
el.innerHTML='<button><span class="cover" style="filter:hue-rotate('+(-47*songs.indexOf(s))+'deg)"></span><span class="desc"><b></b><small></small></span></button><button></button>'
el.querySelector('b').textContent=s.name;el.querySelector('small').textContent=s.artist
el.firstChild.onclick=()=>{select(s,true);if(innerWidth<=860)stage.scrollIntoView({block:'start'})}
let btn=el.lastChild;btn.innerHTML=icon(q.includes(s)?queued?'remove':'check':'plus');btn.title=q.includes(s)?'Remove from queue':'Add to queue';btn.onclick=()=>{if(q.includes(s))q.splice(q.indexOf(s),1);else q.push(s);render()}
if(!s.yt&&!s.url){
 el.querySelector('small').textContent=s.artist+' · Choose local file'
 btn.title='Select audio or video for '+s.name
 btn.setAttribute('aria-label',btn.title)
 el.firstChild.onclick=btn.onclick=()=>attachRecording(s)
}
if(s.mediaFile){
 el.querySelector('small').textContent=s.linkedFolder?'Folder · '+s.mediaFile.name.split('.').pop().toUpperCase()+(s.lyricState?' · '+s.lyricState:s.lines?.length?' + LRC':''):s.artist+' · '+(s.saving?'Saving…':s.saved?'Saved':'Session')
 if(window.folderLrc){
  const edit=document.createElement('button')
  edit.className='editLrc';edit.textContent='LRC';edit.title='Lyrics & timing for '+s.name
  edit.setAttribute('aria-label',edit.title);edit.onclick=()=>openLyrics(s);el.append(edit)
 }
 if(!queued&&!s.linkedFolder){
  const remove=document.createElement('button')
  remove.type='button';remove.textContent='×';remove.className='removeMedia'
  remove.title='Remove from this browser';remove.setAttribute('aria-label','Remove '+s.name)
  remove.disabled=!!s.saving
  remove.onclick=()=>removeMedia(s);el.append(remove)
 }
}
list.append(el)}
if(!list.children.length)list.textContent=localView&&!localItems().length?'Import songs below to build your local library.':queued&&!q.length?'Tap + in the Library to queue a song.':'No songs found'}
let mode='vocal'
// Mic samples stay in the analyser. No monitor, recording or upload.
let mic=null, requestId=0, asking=false, factor=1, holdUntil=0, streak=0
const mixed=()=>!!cur.yt && mode==='vocal'
const separate=()=>(!!cur.guide && !mixed())||!!window.stemPlayer?.split()
const localMix=()=>!cur.yt&&!cur.guide&&!window.stemPlayer?.split()&&!window.stemPlayer?.waiting()
const micPref='wanChang.classic.autoMic'
let autoMic=true,autoFailed=false
try{autoMic=localStorage.getItem(micPref)!=='off'}catch{}
function rememberMic(value){
 autoMic=value
 autoFailed=false
 if(id('autoMic'))id('autoMic').checked=value
 try{localStorage.setItem(micPref,value?'on':'off')}catch{}
}
function autoStartMic(){
 if(document.hidden||!autoMic||autoFailed||asking)return
 if(mic){if(mic.context.state==='suspended')mic.context.resume().catch(()=>{});return}
 id('listen').click()
}
function micUI(){
 const full=mixed()||localMix(),enabled=!!mic
 id('smart').hidden=false
 id('autoSet').hidden=false
 id('depthSetting').hidden=!id('autoDuck').checked||(!full&&!separate())
 id('listen').setAttribute('aria-pressed',String(enabled))
 id('listen').textContent=asking?'Cancel request':enabled?'Turn mic off':'Enable mic & scoring'
 id('listen').classList.toggle('mint',enabled)
 id('micControls').hidden=!enabled
 const smartHint=!id('autoDuck').checked?'':!full&&!separate()
  ?(window.stemPlayer?.waiting()?'Original audio plays until separation finishes. ':'Add a guide vocal to use Smart Volume with this track. ')
  :(!enabled&&!asking?(autoMic&&!autoFailed?'Mic & scoring start on playback. ':'Enable the mic to use Smart Volume. '):'')+(full?'Singing lowers the whole mix. ':window.stemPlayer?.split()?'Singing lowers only the original vocal. ':'Singing lowers only the guide vocal. ')
 id('scope').textContent=smartHint+'Mic analysis stays on this device. No recording or mic playback.'
 id('micState').textContent=asking?'Waiting for permission':enabled?'Ready':''
}
function applyFactor(x){
 if(x===factor)return
 factor=x
 if(localMix())m.volume=vol*x
 if(mixed()&&ready)player.setVolume(Math.round(vol*100*x))
 if(separate())guideVolume()
}
function resetDuck(){
 holdUntil=streak=0
 applyFactor(1)
}
function stopMic(msg=''){
 requestId++;asking=false
 const old=mic;mic=null
 if(old){
  clearInterval(old.timer)
  old.stream.getTracks().forEach(t=>t.stop())
  old.context.close().catch(()=>{})
 }
 resetDuck();micUI();window.classicScore?.inactive()
 if(msg){id('micState').textContent=msg;notify(msg)}
}
function sampleMic(){
 const {analyser,buf,context}=mic
 const playing=context.state==='running'&&(cur.yt?ready&&player.getPlayerState()===1:!m.paused)
 analyser.getFloatTimeDomainData(buf)
 let sum=0
 for(const val of buf)sum+=val*val
 const db=10*Math.log10(sum/buf.length+1e-10)
 id('meter').value=Math.max(0,Math.min(60,60+db))
 const now=performance.now()
 if(!playing){
  if(window.classicScore?.testing())window.classicScore.inactive()
  resetDuck()
  id('micState').textContent=context.state==='running'?'Waiting for playback':'Microphone paused'
  return
 }
 const threshold=-19-Number(id('sensitivity').value)*.32
 window.classicScore?.sample(db,buf,context.sampleRate,threshold)
 if(!id('autoDuck').checked||(!mixed()&&!separate()&&!localMix())||window.classicScore?.testing()){
  if(factor!==1)resetDuck()
  id('micState').textContent=db>threshold?'Mic active':'Listening'
  return
 }
 streak=db>threshold?streak+1:0
 if(streak>=3)holdUntil=now+850
 const active=now<holdUntil
 const target=active?Number(id('depth').value)/100:1
 const next=factor+(target-factor)*(target < factor ? .48 : .22)
 applyFactor(Math.abs(next-target)<.006?target:next)
 id('micState').textContent=active?'Sound detected · Volume lowered':factor<1?'Restoring volume':'Normal volume'
}
if(id('autoMic')){
 id('autoMic').checked=autoMic
 on('autoMic',()=>{rememberMic(id('autoMic').checked);if(!autoMic)stopMic();else micUI()})
}
on('listen',async()=>{
 if(mic||asking){rememberMic(false);return stopMic()}
 rememberMic(true)
 if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext){autoFailed=true;return stopMic('Open this page over HTTPS in a browser with microphone support.')}
 const token=++requestId
 asking=true;micUI()
 let stream,context
 try{
  context=new AudioContext()
  context.resume().catch(()=>{})
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false})
  if(token!==requestId||document.hidden){stream.getTracks().forEach(t=>t.stop());context.close();return}
  const src=context.createMediaStreamSource(stream)
  const filter=context.createBiquadFilter()
  filter.type='highpass';filter.frequency.value=100
  const analyser=context.createAnalyser()
  analyser.fftSize=2048
  src.connect(filter).connect(analyser)
  const buf=new Float32Array(analyser.fftSize)
  mic={stream,context,src,filter,analyser,buf,timer:setInterval(sampleMic,40)}
  stream.getAudioTracks()[0].onended=()=>{if(mic?.stream===stream)stopMic('Microphone disconnected')}
  asking=false;micUI()
 }catch(e){
  stream?.getTracks().forEach(t=>t.stop())
  context?.close().catch(()=>{})
  if(token===requestId){autoFailed=true;stopMic(e.name==='NotAllowedError'?'Microphone access denied':'Microphone unavailable')}
 }
})
id('depth').oninput=()=>id('depthText').textContent=id('depth').value+'%'
let resumeMic=false
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  resumeMic=!!mic&&autoMic
  if(mic||asking)stopMic()
 }else if(resumeMic){
  resumeMic=false
  if(cur.yt?ready&&player.getPlayerState()===1:!m.paused&&!m.ended)autoStartMic()
 }
})
window.addEventListener('pagehide',()=>stopMic())

const guide=new Audio()
let ctx,gainNode,blocked=false
function unlock(){
 if(!ctx){
  ctx=new AudioContext()
  gainNode=ctx.createGain()
  ctx.createMediaElementSource(guide).connect(gainNode).connect(ctx.destination)
  guideVolume()
 }
 ctx.resume()
}
function guideVolume(){
 window.stemPlayer?.volume()
 id('percent').textContent=id('level').value+'%'
 if(gainNode)gainNode.gain.value=vol*Number(id('level').value)/100*(separate()?factor:1)
}
function guideUI(){
 window.stemPlayer?.attach()
 if(!cur.yt)m.volume=vol*(localMix()?factor:1)
 if(!mixed()&&!separate()&&!localMix())resetDuck()
 micUI()
 const has=!!cur.guide
 id('guideBox').hidden=(!!cur.yt&&mode==='vocal')||!!window.stemPlayer?.split()||!!window.stemPlayer?.waiting()
 id('align').hidden=!has
 id('importGuide').textContent=has?'Replace vocal':'+ Guide vocal'
 id('hint').textContent=has?'Adjust the guide vocal without changing the backing track. Set it to zero to mute it.':'Choose a vocal track that matches this arrangement. It plays locally and must be selected again after refreshing.'
 id('offset').textContent=((cur.shift||0)/10).toFixed(1)+'s'
 guideVolume()
}
on('importGuide',()=>{unlock();id('guideFile').click()})
id('guideFile').onchange=e=>{
 const file=e.target.files[0];if(!file)return
 e.target.value=''
 guide.pause()
 if(cur.guide)URL.revokeObjectURL(cur.guide)
 cur.guide=URL.createObjectURL(file);cur.shift=0;cur.guideFile=file;window.classicScore?.refresh()
 guide.src=cur.guide;blocked=false;guideUI()
}
on('clearGuide',()=>{guide.pause();guide.removeAttribute('src');guide.load();URL.revokeObjectURL(cur.guide);delete cur.guide;delete cur.guideFile;window.classicScore?.refresh();guideUI()})
for(const [k,n] of [['earlier',-1],['later',1]])on(k,()=>{cur.shift+=n;guideUI();syncGuide(true)})
id('level').oninput=guideVolume
guide.onerror=()=>{if(cur.guide){blocked=true;notify('Unable to play the guide vocal. Choose another audio file.')}}
document.addEventListener('click',()=>{if(ctx){ctx.resume();blocked=false}},true)
function syncGuide(force=false){
 if(!cur.guide||id('guideBox').hidden||blocked||guide.readyState<1)return
 const active=cur.yt?ready&&player.getPlayerState()===1:!m.paused&&!m.seeking&&m.readyState>=3
 const t=(cur.yt?ready?player.getCurrentTime():0:m.currentTime)-cur.shift/10
 if(!active||t<0||t>=guide.duration){guide.pause();return}
 if(force||guide.paused||Math.abs(guide.currentTime-t)>.22)guide.currentTime=t
 if(guide.paused)guide.play().catch(e=>{if(e.name!=='AbortError'){blocked=true;notify('Tap the player to enable the guide vocal.')}})
}
m.addEventListener('pause',()=>guide.pause())
const videoID=()=>mode==='vocal'?cur.vocal:cur.yt
for(const k of ['vocal','backing'])on(k,()=>{
 if(!cur.yt)return
 if(mode===k){if(!frame)embed();return}
 resetDuck()
 mode=k
 select(cur,true,true)
 notify('Switched to '+id(k).textContent+'. Playing from the start.')
})
function select(s,start,keepMode=false){
window.stemPlayer?.detach()
resetDuck()
if(s.restoreSplit&&window.stemPlayer){s.restoreSplit=false;window.stemPlayer.imported([s])}
if(!keepMode||s.originalOnly)mode='vocal'
hideStrip()
clearTimeout(timeout);m.pause();m.removeAttribute('src');m.load();if(player?.destroy)player.destroy();frame?.remove();frame=player=null;ready=false
id('nextLine').onclick=null;cur=s;window.classicScore?.restart();q=q.filter(a=>a!==s);render();art(-47*songs.indexOf(s))
guide.pause();blocked=false
if(s.guide)guide.src=s.guide
else guide.removeAttribute('src')
guideUI()
id('modes').hidden=!s.yt||!!s.originalOnly;id('modes').style.display=s.originalOnly?'none':''
for(const k of ['vocal','backing']){
 id(k).classList.toggle('mint',mode===k)
 id(k).setAttribute('aria-pressed',String(mode===k))
}
id('title').textContent=s.name;id('artist').textContent=s.artist;id('label').textContent=s.yt?'YouTube · '+id(mode).textContent:'♫  '+s.name
id('lyrics').hidden=!!s.yt;id('source').hidden=!s.yt;id('source').href='https://www.youtube.com/watch?v='+videoID()
stage.classList.toggle('online',!!s.yt);m.hidden=!s.video
if(s.yt){id('line').textContent=s.name;id('nextLine').textContent='Tap to play · '+id(mode).textContent;if(start)embed()}
else{m.src=s.url;if(start)playLocal()}
tick()}
function embed(){autoStartMic();id('nextLine').onclick=null;id('nextLine').textContent='Connecting to YouTube…';
frame=document.createElement('iframe');frame.title=cur.name;frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.src='https://www.youtube.com/embed/'+videoID()+'?enablejsapi=1&hl=en&playsinline=1&autoplay=1&origin='+encodeURIComponent(location.origin)
stage.append(frame);connect();timeout=setTimeout(()=>{if(!ready){id('source').textContent='YouTube ↗';notify('If the video does not load, tap YouTube ↗.')}},7500)}
function fallback(){if(mic||asking)stopMic();hideStrip();clearTimeout(timeout);if(player?.destroy)player.destroy();frame?.remove();frame=player=null;ready=false;id('nextLine').textContent='Tap here to watch on YouTube instead.';id('nextLine').onclick=e=>{e.stopPropagation();id('source').click()}}
function connect(){if(!frame||!window.YT?.Player||player)return
let f=frame;player=new YT.Player(f,{events:{onReady:e=>{if(f===frame){ready=true;setVol();loadStrip(cur,f)}},onError:()=>{if(frame===f)fallback()},onStateChange:e=>{if(frame===f&&e.data===1)autoStartMic();if(frame===f&&e.data===0)advance()}}})}
window.onYouTubeIframeAPIReady=connect
async function playLocal(){try{window.stemPlayer?.prepare();const playing=m.play();autoStartMic();await playing}catch(e){if(e.name!=='AbortError')notify('Check the file format or tap Play again.')}}
function toggle(){if(window.classicScore?.interrupt())return;if(cur.yt){if(!frame)embed();else if(ready)player.getPlayerState()===1?player.pauseVideo():(autoStartMic(),player.playVideo());else notify('Tap Play in the video or open it on YouTube.')}else m.paused?playLocal():m.pause()}
function advance(manual=false){
 if(!manual&&window.classicScore)return window.classicScore.ended(()=>advanceNow(false))
 window.classicScore?.removeBreak()
 advanceNow(manual)
}
function advanceNow(manual){if(loop&&!manual){if(cur.yt){player.seekTo(0);player.playVideo()}else{m.currentTime=0;playLocal()}return}
let s=q[0]||songs[songs.indexOf(cur)+1];if(s||manual)select(s||songs[0],true)}
m.onplaying=autoStartMic;m.onended=()=>advance();m.onerror=()=>notify('This browser cannot play that file.')
function fmt(t){return [Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')}
function tick(){
window.classicScore?.check()
window.stemPlayer?.sync()
syncGuide()
let t=cur.yt?ready?player.getCurrentTime():0:m.currentTime,d=cur.yt?ready?player.getDuration():0:m.duration||0,playing=cur.yt?ready&&player.getPlayerState()===1:!m.paused
if(id('play').dataset.state!==String(playing)){id('play').dataset.state=playing;id('play').innerHTML=icon(playing?'pause':'play')}
id('time').textContent=fmt(t);id('duration').textContent=d?fmt(d):'--:--';id('seek').max=d||1;id('seek').value=t
if(cur.yt){scrollLyrics(t);return}
let a=cur.lines||[],i=a.findLastIndex(x=>x[0]+(cur.delay||0)<=t)
id('line').textContent=a[i]?.[1]??(cur.video?'':cur.name);id('nextLine').textContent=a[i+1]?.[1]??(!a.length&&!cur.video?'Select Lyrics to add an LRC file.':'')}
function setVol(){if(!vol)window.classicScore?.stopEffect();guideVolume();m.volume=vol*(localMix()?factor:1);if(ready){player.setVolume(Math.round(vol*100*(mixed()?factor:1)));vol?player.unMute():player.mute()}id('volume').value=vol;id('mute').innerHTML=icon(vol?'sound':'off')}
id('volume').oninput=e=>{vol=+e.target.value;setVol()};on('mute',()=>{vol=vol?0:.8;setVol()})
id('seek').oninput=e=>{if(cur.yt){if(ready)player.seekTo(+e.target.value,true)}else if(m.duration)m.currentTime=+e.target.value}
on('play',toggle);on('next',()=>advance(true));on('prev',()=>select(songs[(songs.indexOf(cur)+songs.length-1)%songs.length],true));on('repeat',()=>{loop=!loop;id('repeat').style.color=loop?'var(--mint)':'';notify(loop?'Repeat on':'Repeat off')})
function wake(){stage.classList.remove('idle');clearTimeout(hideTimer);hideTimer=setTimeout(()=>stage.classList.add('idle'),2800)}
function big(){let b=stage.classList.toggle('big');wake();if(b)stage.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen()}
document.onfullscreenchange=()=>{if(!document.fullscreenElement)stage.classList.remove('big')}
stage.onpointermove=wake;stage.onclick=e=>{if(!e.target.closest('button,a,#strip')){wake();toggle()}}
on('expand',big);on('tv',big);on('cast',()=>id('help').showModal())
document.onkeydown=e=>{if(e.key==='Escape')stage.classList.remove('big');if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}}
for(let k of ['library','queue'])on(k,()=>{localView=false;queued=k==='queue';$('input[type=search]').value='';render()})
$('input[type=search]').oninput=render
function parse(s){let a=[];for(let l of s.split(/\r?\n/))for(let x of l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g))a.push([60*x[1]+Number(x[2]),l.replace(/\[.*?\]/g,'').trim()]);return a.sort((x,y)=>x[0]-y[0])}
const base=f=>f.name.replace(/\.[^.]+$/,'')
on('add',()=>id('files').click());id('files').onchange=async e=>{
const files=[...e.target.files];e.target.value=''
await importMedia(files)}
if(id('localTab'))on('localTab',()=>{queued=false;localView=true;$('input[type=search]').value='';render()})
let editingSong
function delay(x){
 const s=editingSong
 s.delay=x===null?0:(s.delay||0)+x
 id('delay').textContent=s.delay+'s'
 if(x!==0){window.folderLrc?.timing(s);saveLocal(s)}
}
function openLyrics(s){
 editingSong=s;delay(0);window.folderLrc?.open(s);id('sync').showModal()
}
on('lyrics',()=>openLyrics(cur));on('early',()=>delay(-.5));on('late',()=>delay(.5));on('attach',()=>id('lrc').click())
if(id('zeroDelay'))on('zeroDelay',()=>delay(null))
id('lrc').onchange=async e=>{
 const s=editingSong,file=e.target.files[0];if(!file)return
 e.target.value=''
 const raw=await file.text(),a=parse(raw)
 if(!a.some(x=>x[1]))return notify('No LRC timestamps found.')
 if(s.mediaFile&&window.folderLrc)window.folderLrc.choose(s,raw,file.name)
 else{s.lines=a;saveLocal(s);if(s===cur)window.classicScore?.restart()}
 id('sync').close()
}
let lineIndex=-2
function hideStrip(){
 stage.classList.remove('roll')
 id('strip').hidden=true
 id('track').replaceChildren()
 lineIndex=-2
}
async function loadStrip(song,owner){
 if(mode!=='vocal'||!song.vocal)return
 try{
  if(!song.timed){
   const firefly=song.name==='萤火虫'
   const res=await fetch(!song.lrcID?'https://lrclib.net/api/search?'+new URLSearchParams({track_name:firefly?'螢火蟲':song.name.split(' (')[0].replaceAll('’',"'"),artist_name:firefly?'伊能靜':song.lookupArtist||song.artist}):'https://lrclib.net/api/get/'+song.lrcID,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
   if(!res.ok)throw Error()
   const payload=await res.json()
   const duration=player.getDuration()
   const data=song.lrcID?payload:payload.filter(r=>{
    if(!r.syncedLyrics||!r.trackName||!r.artistName)return false
    if(firefly)return /^(萤火虫|螢火蟲)$/.test(r.trackName)&&/伊能[静靜]|Annie Yi/i.test(r.artistName)&&Math.abs(r.duration-duration)<10
    const title=normalizeTitle(r.trackName.split(/ [(]| - | feat[.]/i)[0])
    return title===normalizeTitle(song.name.split(' (')[0])&&normalizeTitle(r.artistName).includes(normalizeTitle(song.lookupArtist||song.artist))&&Math.abs(r.duration-duration)<10
   }).sort((a,b)=>Math.abs(a.duration-duration)-Math.abs(b.duration-duration))[0]
   if((song.lrcID&&data.id!==song.lrcID)||!data?.syncedLyrics)throw Error()
   const lines=parse(data.syncedLyrics).filter(x=>x[1])
   if(!lines.length)throw Error()
   song.timed=lines
  }
  if(owner!==frame||song!==cur||mode!=='vocal')return
  const nodes=[song.name,...song.timed.map(x=>x[1])].map(text=>{
   const node=document.createElement('div')
   node.textContent=text
   return node
  })
  id('track').replaceChildren(...nodes)
  id('strip').hidden=false
  stage.classList.add('roll');window.classicScore?.draw()
  scrollLyrics(player.getCurrentTime())
 }catch(e){if(owner===frame)notify('Synced lyrics unavailable for this recording.')}
}
function centerVerse(){
 const row=id('track').querySelector('.now')
 if(!row)return
 const top=id('verse').clientHeight/2-row.offsetTop-row.offsetHeight/2
 id('track').style.transform='translateY('+top+'px)'
}
new ResizeObserver(centerVerse).observe(id('verse'))
function scrollLyrics(t){
 if(id('strip').hidden)return
 const delay=cur.offset||0
 const i=cur.timed.findLastIndex(x=>x[0]+delay<=t)+1
 id('delta').textContent=(delay>0?'+':'')+delay.toFixed(1)+'s'
 if(i===lineIndex)return
 const rows=id('track').children
 rows[lineIndex]?.classList.remove('now')
 rows[i].classList.add('now')
 lineIndex=i
 centerVerse()
}
for(const [key,n] of [['sooner',-.5],['laterLine',.5]])on(key,()=>{
 cur.offset=(cur.offset||0)+n
 scrollLyrics(player.getCurrentTime())
})
select(songs[0],false);setVol();setInterval(tick,150)
if(id('localTab'))restoring=restoreMedia()

