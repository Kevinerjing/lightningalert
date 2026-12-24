// The classic player owns playback. This module receives microphone frames,
// local reference audio and lyric timestamps, never the embedded audio stream.
;(() => {
 const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
 const set=(key,value)=>{const el=id(key);if(el.textContent!==String(value))el.textContent=value}
 const n=key=>Number(id(key).value)
 const stamp=()=>cur.yt?(ready?player.getCurrentTime():0):m.currentTime
 const running=()=>cur.yt?ready&&player.getPlayerState()===1:!m.paused&&!m.seeking&&m.readyState>=3
 const lyrics=()=>cur.scoreLines?.[mode]?.lines||(cur.yt?(mixed()?cur.timed:null):cur.lines)
 const activeRef=()=>cur.scoreFile||(!mixed()&&cur.guide?cur.guideFile:null)||cur.pair?.voice||null
 const family=()=>id('familyMode').value==='family'
 const counters=()=>({hits:0,sung:0,target:0,accuracy:0,joined:0,expected:0})
 function grade(r,pitchMode,line=false){
  const cov=Math.min(1,pitchMode?r.hits/(r.target||1):r.joined/(r.expected||1))
  const time=2*r.hits/(r.target+r.sung||1),pitch=r.accuracy/(r.hits||1)
  const min=line?5:40,hits=line?2:15
  const enough=pitchMode?r.target>=min&&r.hits>=hits:r.expected>=min&&r.joined>=hits
  const relaxed=family()
  const base=pitchMode?(.7*pitch+.3*time)*Math.pow(cov,relaxed ? .35 : .5):cov
  // At fixed pitch, halve both point losses before rounding, including their interaction.
  const ceiling=pitchMode ? .7*pitch+.3 : 1
  const points=Math.round(100*(relaxed&&enough?(base+ceiling)/2:base))
  return {cov,time,pitch,enough,points}
 }
 let current=null,previous='',finished=0,history=[],lastSignal=0
 function hint(text='',tone='idle'){
  set('pitchHint',text||(!reference?'No pitch reference':!mic?'Enable the mic to sing':'Waiting for vocals'))
  set('tvPitch',text)
  for(const key of ['pitchHud','pitchHint'])if(id(key).dataset.tone!==tone)id(key).dataset.tone=tone
  id('pitchHud').hidden=!text||!mic||!!show||!!cur.yt
 }
 function coach(delta){
  lastSignal=performance.now()
  if(delta==null){history=[];hint();return}
  history.push(delta);if(history.length>5)history.shift()
  const v=[...history].sort((a,b)=>a-b)[Math.floor(history.length/2)]
  if(Math.abs(v)<=(family()?100:35))hint('✓ On pitch','ok')
  else if(v>0)hint('Too high · sing lower ↓','high')
  else hint('Too low · sing higher ↑','low')
 }
 function lineResult(r,final){
  const g=grade(r,!!reference,true)
  if(g.enough)return g.points+' pts'
  if(!final)return '…'
  return (reference?r.target:r.expected)>=5?'0 pts':'—'
 }
 function finishLine(){
  if(!current)return
  const score=lineResult(current,true)
  const row=document.createElement('div')
  for(const [tag,value] of [['small',fmt(current.start)],['span',current.text],['b',score]]){
   const el=document.createElement(tag);el.textContent=value;row.append(el)
  }
  id('lineRows').prepend(row)
  previous='Line '+current.num+' · '+score
  set('lineLast',previous+' · '+current.text)
  set('tvLine',previous)
  finished++;set('lineTitle','Line scores ('+finished+') · latest first')
  current=null
 }
 function lineAt(t,lines){
  const time=t-(cur.scoreLines?.[mode]?0:cur.yt?cur.offset||0:cur.delay||0)
  let i=lines?.findLastIndex(line=>line[0]<=time)??-1
  if(i>=0&&(!lines[i][1].trim()||time-lines[i][0]>(reference?12:4)))i=-1
  if(current&&i!==current.i)finishLine()
  if(i>=0&&!current)current={...counters(),i,num:i+1,start:lines[i][0],text:lines[i][1]}
  return current
 }
 function showLine(){
  const timed=lyrics()?.length
  id('lineDetails').hidden=!timed&&!finished
  if(current&&!previous)set('tvLine','Line '+current.num+' · '+lineResult(current,false))
  set('lineLive',current?'Line '+current.num+' · '+lineResult(current,false)+' · '+current.text:timed?'Waiting for a lyric line':'Add a matching LRC for line scores.')
 }
 let round,reference,loadedFile=null,revision=0,loading=false,failed=false,test=null
 let show=null,fxSource=null,fxData={},fxCtx=null
 function reset(){
  current=null;previous='';finished=0;history=[];lastSignal=0
  id('lineRows').replaceChildren();set('lineTitle','Line scores');set('lineLast','');set('tvLine','');hint()
  round={...counters(),time:null,voice:0,final:false,seenLyrics:null}
  if(test){test=null;set('roomMsg','Test cancelled.')}
  draw()
 }
 function draw(){
  const r=round, isPitch=!!reference, isTimed=!!lyrics()?.length
  const {cov,time,pitch,enough,points}=grade(r,isPitch)
  showLine()
  const kind=isPitch?'Singer score':isTimed?'Participation':'Voiced time'
  set('scoreType',loading?'Reading reference…':isPitch&&loadedFile===cur.pair?.voice?'Singer score · AI':kind)
  set('totalPts',enough?points:'—')
  set('pitchPts',isPitch&&r.hits>=15?Math.round(100*pitch):'—')
  set('timePts',isPitch&&r.target>=40?Math.round(100*time):'—')
  set('coverPts',isPitch?r.target>=40?Math.round(100*cov)+'%':'—':isTimed&&r.expected>=40?Math.round(100*cov)+'%':'—')
  const desc=isPitch?'Pitch, timing and coverage. Octave differences are allowed.':isTimed?'Based on voiced time during lyric lines. Pitch is not graded.':'No timed lyrics. Add an LRC for participation or a vocal reference for pitch under Scoring & calibration.'
  set('scoreMsg',cur.splitting&&!reference?'Preparing AI vocals. Pitch scoring starts a new round when ready.':r.final&&!enough?'Not enough matching voice for a score.':(!mic?'Enable the mic to start. ':!isPitch&&!isTimed?(r.voice*.04).toFixed(1)+' s detected. ':'')+desc)
  const timingFile=cur.scoreLines?.[mode]
  id('removeLyricRef').hidden=!timingFile
  set('lyricRefInfo',timingFile?'Scoring only · '+timingFile.name:'Add an LRC for line scores or participation.')
  set('referenceBtn',cur.scoreFile?'Replace reference':'Add reference')
  id('removeRef').hidden=!cur.scoreFile
  set('refInfo',failed?'Cannot read this reference. Try a different audio file.':activeRef()===cur.pair?.voice?'AI vocal · '+cur.name:activeRef()?(cur.scoreFile?'Reference · ':'Guide · ')+activeRef().name:cur.splitting?'Waiting for AI separation…':'No reference attached.')
  return enough?{points,kind,title:cur.name}:null
 }
 async function refresh(){
  const file=activeRef()
  if(file===loadedFile){draw();return}
  const token=++revision
  loadedFile=file;reference=null;failed=false;loading=!!file;reset()
  if(!file)return
  try{
   const decoder=new OfflineAudioContext(1,1,22050)
   const audio=await decoder.decodeAudioData(await file.arrayBuffer())
   if(token!==revision)return
   reference=audio
  }catch{if(token===revision)failed=true}
  if(token===revision){loading=false;reset()}
 }
 function restart(){removeBreak();reset();refresh()}
 function pitchFrame(t,voice,rate,size,line){
  const shift=loadedFile===cur.guideFile?(cur.shift||0)/10:0
  const end=Math.round((t-shift)*reference.sampleRate),width=Math.round(size*reference.sampleRate/rate)
  if(end<width||end>reference.length){coach(null);return}
  const data=reference.getChannelData(0).subarray(end-width,end)
  let energy=0
  for(const v of data)energy+=v*v
  const ref=energy/data.length>0.000025?fundamental(data,reference.sampleRate):0
  let delta=null
  if(ref&&voice){
   const cents=1200*Math.log2(voice/ref)
   delta=cents-1200*Math.round(cents/1200)
  }
  coach(delta)
  for(const r of line?[round,line]:[round]){
   r.target+=+!!ref;r.sung+=+!!voice
   if(delta==null)continue
   r.hits++
   r.accuracy+=clamp(1-Math.max(0,Math.abs(delta)-(family()?100:35))/(family()?440:180),0,1)
  }
 }
 function sample(db,data,rate,threshold){
  if(show||!running())return
  if(test){coach(null);measure(db,threshold);return}
  if(loading)return
  const pos=stamp(),lines=lyrics()
  if(round.final||(round.time!=null&&(pos<round.time-.2||pos-round.time>.8))||(round.seenLyrics&&round.seenLyrics!==lines))reset()
  if(round.time!=null&&pos<=round.time)return
  round.time=pos;round.seenLyrics=lines
  const voice=db>threshold?fundamental(data,rate):0
  if(voice)round.voice++
  const t=pos-n('scoreLag')/1000
  const line=lineAt(t,lines)
  if(reference)pitchFrame(t,voice,rate,data.length,line)
  else if(line){round.expected++;line.expected++;if(voice){round.joined++;line.joined++}}
  draw()
 }
 function measure(db,limit){
  const t=test,now=performance.now()
  t.frames.push(db)
  t.run=db>limit?t.run+1:0
  if(t.run>=3){if(now>=t.end)t.count++;t.end=now+850}
  const remaining=t.seconds-(now-t.start)/1000
  if(remaining>0){set('roomMsg','Stay quiet · '+Math.ceil(remaining)+' s remaining');return}
  if(t.seconds===5){
    const floor=t.frames.sort((a,b)=>a-b)[Math.floor(t.frames.length*.95)]
    id('sensitivity').value=clamp(Math.round((-19-floor-7)/.32),0,100)
    set('roomMsg','Calibration complete. Sensitivity '+n('sensitivity')+'%. '+(floor>-26?'Lower the TV volume and retest.':''))
  }else set('roomMsg','TV triggers in 10 s · '+t.count+(t.count?' — lower the TV volume or sensitivity.':''))
  test=null
 }
 function room(seconds){
  if(!mic||!running()||show)return set('roomMsg','Enable the mic and play a song first.')
  resetDuck()
  test={start:performance.now(),frames:[],count:0,run:0,end:0,seconds}
  set('roomMsg','Stay quiet while the TV plays.')
 }
 function inactive(){history=[];hint();if(test){test=null;set('roomMsg','Test interrupted. Please try again.')}draw()}
 function audioReady(){
  try{fxCtx??=new AudioContext();fxCtx.resume().catch(()=>{})}catch{}
 }
 function stopEffect(){if(fxSource){try{fxSource.stop()}catch{}fxSource.disconnect();fxSource=null}}
 async function applause(item){
  if(!item.rank||!id('fxOn').checked||!vol)return
  try{
   audioReady()
   const key=item.rank===2?'cheer':'clap'
   const audio=await (fxData[key]??=fetch('./wc-'+key+'-v2.mp3',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(buf=>fxCtx.decodeAudioData(buf)).catch(e=>{delete fxData[key];throw e}))
   if(item!==show||!id('fxOn').checked||!vol||performance.now()-item.start>item.ms-1000)return
   const a=fxCtx.createBufferSource(),gain=fxCtx.createGain()
   a.buffer=audio;gain.gain.value=vol*(item.rank===2 ? .24 : .57)
   a.connect(gain).connect(fxCtx.destination);fxSource=a;a.start()
  }catch{if(item===show)notify('Celebration audio unavailable. Visuals will continue.')}
 }
 function removeBreak(){
  if(!show)return
  clearTimeout(show.timer);cancelAnimationFrame(show.animation)
  show.el.remove();show=null;stopEffect()
  id('breakControls').hidden=true
 }
 function finishBreak(){
  if(!show)return
  const done=show.continueQueue
  removeBreak()
  if(done){if(upcoming())reset();done()}
 }
 function upcoming(){return loop?cur:q[0]||songs[songs.indexOf(cur)+1]}
 function paint(){
  const item=show;if(!item)return
  const dt=performance.now()-item.start
  if(dt>=item.ms){finishBreak();return}
  const next=item.preview?cur:upcoming(),left=Math.ceil((item.ms-dt)/1000)
  const box=item.el,info=next?'Up next · '+next.name:'Thanks for joining us!'
  if(item.left!==left||item.info!==info){
   item.left=left;item.info=info
   set('breakStatus',(item.preview?'Preview':next?'Up next':'Round complete')+' · '+left+' s')
   set('skipBreak',item.preview?'End preview':next?'Play next now':'Close results')
   box.querySelector('.up').textContent=info
   box.querySelector('.seconds').textContent=left+' s'
   box.querySelector('.seconds').hidden=!next
  }
  box.querySelector('.remaining').style.transform='scaleX('+(1-dt/item.ms)+')'
  if(!item.lastDraw||dt-item.lastDraw>32){party(box.querySelector('canvas').getContext('2d'),item.rank,dt/1000);item.lastDraw=dt}
  item.animation=requestAnimationFrame(paint)
 }
 function begin(result,continueQueue){
  removeBreak()
  const item=show={result,continueQueue,preview:!continueQueue,start:performance.now(),ms:1000*(n('breakSec')||8),rank:result?.points>95?2:result?.points>85?1:0}
  item.el=buildAward(stage,item)
  item.el.addEventListener('click',e=>e.stopPropagation())
  id('breakControls').hidden=false
  item.timer=setTimeout(()=>{if(show===item)finishBreak()},item.ms)
  paint();applause(item)
 }
 function ended(done){
  if(show&&!show.preview)return
  removeBreak();resetDuck();guide.pause();round.final=true;finishLine();inactive()
  const result=draw()
  if(finished){
   set('prevTitle','Last song · '+cur.name+' · '+(reference?(family()?'Family':'Standard'):'Participation')+' · '+finished+' lines')
   id('prevRows').replaceChildren(...Array.from(id('lineRows').children,r=>r.cloneNode(true)).reverse())
   id('prevDetails').hidden=false
  }
  if(result)set('lastSong','Last round · '+result.title+' · '+result.kind+' '+result.points+' pts')
  if(!n('breakSec')||(!result&&!upcoming())){if(upcoming())reset();done();return}
  begin(result,done)
 }
 function demo(points){
  if(show&&!show.preview)return notify('Wait for the break to finish.')
  if(running())return notify('Pause the song before previewing a celebration.')
  audioReady();begin({points,title:'Preview'},null)
  if(!controlDocument&&!document.fullscreenElement)stage.scrollIntoView({block:'nearest'})
 }
function fundamental(a,sr){
 let step=Math.max(1,Math.floor(sr/11025)),rate=sr/step,N=Math.floor(a.length/step)
 const x=new Float32Array(N);let mean=0
 for(let i=0;i<N;i++){let sum=0;for(let j=0;j<step;j++)sum+=a[i*step+j];mean+=x[i]=sum/step}
 mean/=N;for(let i=0;i<N;i++)x[i]-=mean
 let low=Math.floor(rate/900),high=Math.min(Math.ceil(rate/75),Math.floor(N*.47)),ac=new Float32Array(high+2)
 for(let k=low-1;k<=high+1;k++){
  let p=0,q=0,r=0
  for(let j=0;j<N-k;j++){let u=x[j],v=x[j+k];p+=u*v;q+=u*u;r+=v*v}
  ac[k]=p/Math.sqrt(q*r+1e-18)
 }
 let best=0
 for(let k=low;k<=high;k++)if(ac[k]>=.69&&ac[k]>ac[k-1]&&ac[k]>=ac[k+1]&&ac[k]>ac[best]+.085)best=k
 if(!best)return 0
 return rate/(best+.5*(ac[best-1]-ac[best+1])/(ac[best-1]-2*ac[best]+ac[best+1]))
}
const crown='<svg viewBox="0 0 140 90"><path d="M16 17L44 39 70 7 96 39 124 17 111 66 29 66Z" fill="currentColor"/><path d="M32 77H108" stroke-width="7"/><path d="M70 29L79 43 70 56 61 43Z" stroke="none" fill="#a15f25"/><circle cx="13" cy="12" r="5" fill="currentColor"/><circle cx="70" cy="5" r="4" fill="currentColor"/><circle cx="127" cy="12" r="5" fill="currentColor"/></svg>'
function buildAward(stage,item){
 let el=stage.ownerDocument.createElement('div'),r=item.result
 el.className='award tier'+item.rank
 el.innerHTML='<canvas width="1280" height="720"></canvas><div class="whose"></div><div class="prize"></div><div class="number"></div><div class="cheers"></div><div class="upnext"><span class="up"></span><b class="seconds"></b></div><div class="remaining"></div>'
 el.querySelector('.whose').textContent=item.preview?'PREVIEW · SAMPLE SCORE':r?r.kind+'  /  '+r.title:'Intermission'
 el.querySelector('.prize').innerHTML=item.rank===2?crown:item.rank===1?'✦　★　✦':'✦'
 const num=el.querySelector('.number')
 if(r)num.innerHTML='<strong>'+r.points+'</strong><span>pts</span>'
 else{num.classList.add('standby');num.textContent='Get ready'}
 el.querySelector('.cheers').textContent=r?['Thanks for singing!','Great performance!','Star of the night!'][item.rank]:'Pass the mic to the next singer'
 stage.append(el);return el
}
const rand=i=>{let z=Math.sin(i*42.862+8.197)*42614;return z-Math.floor(z)}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function party(c,kind,t){
 c.clearRect(0,0,1280,720)
 if(!kind)return
 const palette=kind===2?['#ffe59b','#f9b95f','#fff5d7','#ffc68f']:['#ffa6ce','#95ecd9','#bca9ff','#ffce7a','#95cdff']
 if(reduced.matches)t=1.3
 if(kind===2){
  c.save();c.globalCompositeOperation='lighter'
  for(let j=0;j<22;j++){
   let u=t-j*.58-.05
   if(u<0||u>1.85)continue
   let cx=(j%2?990:115)+rand(j)*158,cy=128+rand(j+7)*208
   for(let k=0;k<68;k++){
    let angle=k*2.39996,speed=rand(j*70+k)*130+96
    function particle(v){let d=speed*(1-Math.exp(-v*1.6));return [cx+d*Math.cos(angle),cy+d*Math.sin(angle)+56*v*v]}
    let [x,y]=particle(u),[px,py]=particle(Math.max(0,u-.075))
    c.globalAlpha=Math.max(0,1-u/1.85)*(.55+.45*rand(k));c.lineWidth=2.6;c.strokeStyle=palette[k%4]
    c.beginPath();c.moveTo(px,py);c.lineTo(x,y);c.stroke();c.fillStyle='#fff9e9';c.fillRect(x-1,y-1,3,3)
   }
  }
  c.restore()
 }
 for(let i=0;i<145;i++){
  let x=rand(i+100)*1280+Math.sin(t*2+i)*48,y=((rand(i+12)*920+(t+1)*(86+rand(i+3)*160))%920)-100
  c.save();c.globalAlpha=(x>395&&x<885) ? .13 : .88
  c.fillStyle=palette[i%palette.length];c.translate(x,y);c.rotate(i+t*2)
  if(kind===2){let r=1+rand(i)*3;c.fillRect(-r,-r,2*r,2*r)}
  else c.fillRect(-4,-8,8,16*Math.cos(t*4+i))
  c.restore()
 }
}
 id('familyMode').onchange=()=>{reset();notify('New scoring mode · round restarted')}
 on('lyricRefBtn',()=>id('lyricRefFile').click())
 id('lyricRefFile').onchange=async e=>{
  const file=e.target.files[0],song=cur,version=mode;e.target.value=''
  if(!file)return
  try{
   const lines=parse(await file.text())
   if(!lines.some(x=>x[1]))return notify('No timed lyric lines found.')
   song.scoreLines??={}
   song.scoreLines[version]={name:file.name,lines}
   if(song===cur&&mode===version)reset()
  }catch{notify('Unable to read the LRC file.')}
 }
 on('removeLyricRef',()=>{if(cur.scoreLines)delete cur.scoreLines[mode];reset()})
 on('referenceBtn',()=>id('refInput').click())
 id('refInput').onchange=e=>{
  const f=e.target.files[0];e.target.value=''
  if(f){cur.scoreFile=f;refresh()}
 }
 on('removeRef',()=>{delete cur.scoreFile;refresh()})
 id('scoreLag').oninput=()=>{set('lagValue',n('scoreLag')+' ms');reset()}
 on('roomCal',()=>room(5));on('roomCheck',()=>room(10))
 on('skipBreak',finishBreak)
 id('fxOn').onchange=()=>{if(!id('fxOn').checked)stopEffect()}
 id('autoDuck').onchange=()=>{resetDuck();micUI()}
 for(const btn of document.querySelectorAll('[data-result]'))btn.onclick=()=>demo(+btn.dataset.result)
 for(const name of ['earlier','later','early','late','sooner','laterLine'])id(name).addEventListener('click',()=>reset())
 id('seek').addEventListener('input',restart)
 id('listen').addEventListener('click',audioReady)
 m.addEventListener('play',()=>{if(show)restart()})
 window.addEventListener('pagehide',()=>{removeBreak();fxCtx?.close().catch(()=>{})})
 window.classicScore={restart,refresh,ended,sample,inactive,draw,removeBreak,stopEffect,
  testing:()=>!!test,interrupt:()=>{if(!show)return false;finishBreak();return true},
  check:()=>{
   if(show&&running())restart()
   if(!show&&!round.final&&activeRef()!==loadedFile)refresh()
   if(id('pitchHint').dataset.tone!=='idle'&&(!running()||performance.now()-lastSignal>400)){history=[];hint()}
   if(!vol)stopEffect()
  }}
 reset()
})()
