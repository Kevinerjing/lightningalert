const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const base='https://www.myhockeyapps.com/pinquest/';
const report=t=>{console.log("PQ_RUN "+t);fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'- '+t+'\n')};
let stage='start',active=[],errors=[];
const step=t=>{stage=t;report('Testing '+t)};
const call=async(p,action,params={})=>{
 const r=await p.request.post(base+'club',{headers:{Origin:new URL(base).origin},data:{action,...params}});
 if(!r.ok())throw Error(action+' HTTP '+r.status());return r.json()
};
const idle=async p=>p.locator('body:not([inert])').waitFor();
const click=async(p,s)=>{await idle(p);await p.locator(s).click();await idle(p)};
const nav=async(p,j)=>click(p,'nav button:nth-child('+j+')');
const refresh=async p=>click(p,'main .pqHeading button:first-of-type');
const safe=async p=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
const fields=async(p,u,password)=>{await p.fill('#uname',u);await p.fill('#pwd',password);await click(p,'dialog[open] button.cta')};
(async()=>{
const b=await chromium.launch({channel:"chrome",args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--enable-unsafe-swiftshader"]});
try{
 const pair=[];
 for(let j=0;j<1;j++){
  step('register and sign in '+(j+1));
  const name='PQTest_'+crypto.randomBytes(5).toString('hex'),pw=crypto.randomBytes(10).toString('hex');
  const p=await b.newPage({viewport:{width:j?390:375,height:700},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(11500);
  p.on('dialog',d=>d.dismiss());
  p.on('pageerror',e=>errors.push(e.name));
  await p.goto(base);await click(p,'main button:has-text("Sign up")');
  await p.selectOption('#newPrivacy','friends');await fields(p,name,pw);
  const profile=await call(p,'view');assert.equal(profile.name,name);
  const id=profile.id;active.push({p,name,id});
  await call(p,'initial',{account:id,bag:{0:2,1:1,2:1,3:1,4:1,5:1,31:1},w:j?[31]:[15],files:[]});
  
  const q=await b.newPage({viewport:{width:j?390:375,height:700},isMobile:true,hasTouch:true});
  q.setDefaultTimeout(7500);q.on('pageerror',e=>errors.push(e.name));
  await q.goto(base);await click(q,'#account');await fields(q,name,pw);
  await q.locator('.pqStats').waitFor();
  assert.equal((await call(q,'view')).id,id);
  pair.push(q);
  assert.equal(await q.locator('#list .card').count(),7);
  await safe(q);
 }
 const [a,z]=pair;
 const p=pair[0],c=s=>click(p,s),l=s=>p.locator(s),wait=s=>l(s).first().waitFor(),go=j=>nav(p,j),close=()=>c('dialog[open] .closeIcon');
 let bad=0;
 async function run(name,fn){
   step(name);
   try{await fn(); await safe(p);report('PASS '+name)}
   catch(e){bad++;report('FAIL '+name+' '+e.name+' '+(e.stack.match(/pq-social.cjs:\d+/g)||[]).slice(0,3).join(' '));await p.reload();await wait('.pqStats');await idle(p)}
 }
 async function layout(){
  for(const width of [320,375,430,768]){
   await p.setViewportSize({width,height:700});
   const dims=await p.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll('dialog[open]')].map(d=>d.scrollWidth-d.clientWidth)]);
   if(dims[0]>width+1||dims.slice(1).some(x=>x>2)){report('OVERFLOW '+stage+' '+width+' / '+dims.join(','));bad++}
  }
  await p.setViewportSize({width:375,height:700})
 }
 await run('account notifications theme',async()=>{
   await c('#themeToggle');await wait('html.night');await c('#noticeBell');await wait('#noticeList');await layout();await close();
   await c('#account');assert.equal(await l('#adminNav a:visible').count(),0);await c('dialog button:text-is("My profile")');await wait('#visibility');await layout();await close();await c('#themeToggle');
 });
 await run('collection filters and showcase',async()=>{
   await go(1);await layout();await c('.pqModes button:text-is("Missing")');assert.equal(await l('#list [data-pin="0"]').count(),0);
   await c('.pqModes button:text-is("All Pins")');await p.selectOption('.pqSelect select:last-child','Rarest');await c('.pqStats button:last-child');assert.equal(await l('#list .card').count(),1);
   await c('.pqStats button:first-child');await c('.pqHeading button');for(let k=0;k<3;k++)await l('.pqPick .card').nth(k).click();
   assert.equal(await l('.pqPick button:disabled').count(),4);await c('.pqSave button');await wait('.pqStars');await p.reload();await wait('.pqStars');assert.equal(await l('.pqStars button').count(),3);await layout();
 });
 await run('pin story and journal',async()=>{
   await go(1);await c('#list [data-pin="0"]');await wait('#pqStory .journalLink');await layout();await c('#pqStory .journalLink');await p.fill('#journalForm textarea','QA memory');await c('#journalForm .cta');await idle(p);
   await p.reload();await wait('.pqStats');await c('#list [data-pin="0"]');await c('#pqStory .journalLink');assert.equal(await p.inputValue('#journalForm textarea'),'QA memory');await c('#journalCancel');await p.reload();await wait('.pqStats');
 });
 await run('world map',async()=>{
   await go(1);await c('.pqTabs button:text-is("Map")');await c('#explore');await c('#ppTools button[aria-label="Zoom in"]');await c('#ppTools button[aria-label="World view"]');await layout();await c('#mine');await c('.pqTabs button:text-is("Pins")');
 });
 await run('locker and awards',async()=>{
   await go(1);await c('.pqTabs button:text-is("Locker")');await wait('.jrHead button');await layout();await c('.jrHead button');await c('.jrAdd');await wait('.jrSend');await layout();await c('.jrBack');await c('.jrBack');await c('.locker button:text-is("Customize")');await l('.locker .pick button').first().click();await c('.locker button:text-is("Save locker")');await wait('.jsLaunch');await close();
 });
 await run('jersey front back and save',async()=>{
   await go(1);await c('.pqTabs button:text-is("Locker")');await c('.jsLaunch');await c('.jsSides button:text-is("Front")');await l('.jsKits button').nth(1).click();await c('.jsSides button:text-is("Back")');await layout();await c('#jsSave');await wait('.jsLaunch');await close();
 });
 await run('tournaments',async()=>{
   await go(1);await c('.pqTabs button:text-is("Events")');await wait('button.cover');await layout();const n=await l('button.cover').count();assert(n>=2);
   for(let i=0;i<n;i++){await l('button.cover').nth(i).click();await wait('#teamsList .entry');await layout();await p.fill('main input','zzzzqq');assert.equal(await l('#teamsList .entry').count(),0);await p.fill('main input','');await l('#teamsList [data-pin]').first().click();await close();await c('main button:has-text("Tournaments")')}
   await c('#back');
 });
 let fixture;
 const loadFixture=async()=>{
   await go(2);await p.fill('#q','');await c('.pqModes button:text-is("All Pins")');
   const target=l('#list button[data-pin="15"]');await target.scrollIntoViewIfNeeded();
   const src=await target.locator('image').getAttribute('href');
   fixture=src?.startsWith('data:image/jpeg;base64,')?{name:'catalog.jpg',mimeType:'image/jpeg',buffer:Buffer.from(src.split(',')[1],'base64')}:{name:'pin.png',mimeType:'image/png',buffer:await target.locator('svg').screenshot()};
 };
 await run('discover and pin detail',async()=>{
   await loadFixture();await p.fill('#q','kanata');await wait('#list .card');await layout();await l('#list .card').first().click();await c('#pqStory .info');await layout();await close();await c('.pqModes button:text-is("Wishlist")');await c('.pqCount button');await wait('#list .card');
 });
 await run('friends directory and trading',async()=>{
   await go(4);await layout();await c('main button:text-is("Discover Collectors")');await wait('.collectorModes');await layout();await close();await go(5);await layout();await c('button[data-mode=History]');await c('main button:has-text("New trade")');await layout();await close();
 });
 const settings=async(ai=false)=>{
   await go(3);await c('#scanHelp summary');await l('#reviewOpt').uncheck();await l('#fast').uncheck();await l('#aiOpt').setChecked(ai);await c('#scanHelp summary')
 };
 const upload=async file=>{await p.setInputFiles('#library',file);await wait('#step')};
 await run('camera preview capture quality',async()=>{
   await settings();await layout();await c('#openCamera');await wait('#live');await wait('#capturePin:enabled');await layout();const track=await l('#live video').evaluateHandle(v=>v.srcObject.getVideoTracks()[0]);await c('#capturePin');assert.equal(await track.evaluate(t=>t.readyState),'ended');await wait('#preview img');
   if(await l('#preview button:has-text("Use Anyway")').count())await c('#preview button:has-text("Use Anyway")');
   await wait('#step');
   let exits=0;const handle=async d=>{if(d.message().includes('Stop scanning')){exits++;if(exits===2)return d.accept()}return d.dismiss()};
   p.on('dialog',handle);
   await go(1);if(exits===1){assert(await l('#step').isVisible());await go(1)}
   report('Exit confirmations '+exits);p.off('dialog',handle);await wait('.pqStats');assert.equal(await l('video').count(),0);
 });
 await run('AI catalog image',async()=>{
   if(!fixture)await loadFixture();await settings(true);
   const res=p.waitForResponse(r=>r.url().endsWith('/club/vision'),{timeout:55000}).catch(()=>null);
   await upload(fixture);const r=await res;report('Vision HTTP '+r?.status()+' format '+fixture.mimeType);
   assert(r?.ok());const answer=await r.json();report('Vision match '+answer.match+' expected 15');
   await l('#scanProgress').waitFor({state:'hidden',timeout:50000});await layout();assert.equal(await p.inputValue('#design'),'15');
   await c('#add');await wait('#unlock[open]');await c('#unlock .ok');assert.equal((await call(p,'view')).bag[15],1);
   await c('#toast button');assert.equal((await call(p,'view')).bag[15],undefined);
 });
 await run('local scan, crop and private queue',async()=>{
   await settings();await upload(fixture);await l('#scanProgress').waitFor({state:'hidden',timeout:45000});report('Local matched target '+(await p.inputValue('#design')==='15')+' candidate buttons '+await l('#suggest button.card').count());
   const hit=await p.inputValue('#design')==='15'||await l('#suggest button[onclick="choose(15)"]').count()>0;
   report('Target present in local results '+hit);assert(hit);
   await c('#step button:has-text("Rotate")');await c('#step summary:has-text("Crop")');await l('#zoom').press('ArrowRight');await c('button:text-is("Reset crop")');
   await c('#step button:text-is("Save privately for later")');await wait('img[alt="Review photo 1"]');await c('button:has(img[alt="Review photo 1"])');await wait('#step');
 });
 await run('batch import, stale manual selection and personal pin',async()=>{
  await settings();await c('#scanHelp summary');
  const second={name:'extra.png',mimeType:'image/png',buffer:await l('#openCamera').screenshot()};
  await p.setInputFiles('#batch',[fixture,second,second]);await wait('img[alt="Review photo 2"]');
  assert.equal(await l('img[alt^="Review photo"]').count(),2);
  await c('img[alt="Review photo 1"]');await wait('#step');await c('#manualScan summary');await p.selectOption('#design','15');await p.fill('#qty','4');
  await c('img[alt="Review photo 2"]');await wait('#step');assert.equal(await p.inputValue('#design'),'');assert(await l('#add').isDisabled());
  await c('#manualScan summary');await p.selectOption('#design','new');await p.fill('#pin','Test local entry');await p.fill('#country','Canada');await p.fill('#city','Ottawa');await c('#add');await wait('#unlock[open]');await c('#unlock .ok');await wait('#list button:has-text("Test local entry")');
  await c('#toast button');assert.equal(await l('#list button:has-text("Test local entry")').count(),0);
  await go(3);assert.equal(await l('img[alt^="Review photo"]').count(),2);await p.reload();await wait('.pqStats');await idle(p);await go(3);assert.equal(await l('img[alt^="Review photo"]').count(),2);
  report('Both private photos restored after undo and reload');
 });
 await run('camera file AI auto unlock and undo',async()=>{
   await settings(true);await c('#scanHelp summary');await l('#fast').check();await c('#scanHelp summary');
   const response=p.waitForResponse(r=>r.url().endsWith('/club/vision'),{timeout:50000}).catch(()=>null);
   await p.setInputFiles('#camera',fixture);await wait('#preview img');
   if(await l('#preview button:has-text("Use Anyway")').isVisible())await c('#preview button:has-text("Use Anyway")');
   const res=await response;assert(res?.ok());assert.equal((await res.json()).match,15);
   await wait('#unlock[open]');assert.equal((await call(p,'view')).bag[15],1);await c('#unlock .ok');await c('#toast button');assert.equal((await call(p,'view')).bag[15],undefined);
 });
 await run('manual correction, save, duplicate and undo',async()=>{
   await settings();await upload(fixture);await c('#manualScan summary');await p.fill('#lookup','zzzzz');await wait('#results p');await p.fill('#lookup','Kanata');await wait('#results .card');await l('#results .card').first().click();await p.selectOption('#design','15');await p.fill('#qty','2');await c('#add');await wait('#unlock[open]');await c('#unlock .ok');
   assert.equal((await call(p,'view')).bag[15],2);
   await go(3);await p.setInputFiles('#library',fixture);await wait('#preview:has-text("already used")');await layout();
 });
 await run('extra copy and invalid quantity',async()=>{
   await settings();const extra={name:'extra.png',mimeType:'image/png',buffer:await l('#photoOptions').screenshot()};
   await upload(extra);await c('#manualScan summary');await p.selectOption('#design','15');assert.equal(await p.inputValue('#qty'),'3');await p.fill('#qty','2');await c('#add');assert.equal((await call(p,'view')).bag[15],2);
   await p.fill('#qty','3');await c('#add');await wait('#unlock[open][data-repeat=true]');await c('#unlock .ok');assert.equal((await call(p,'view')).bag[15],3);await c('#toast button');assert.equal((await call(p,'view')).bag[15],2)
 });
 await run('invalid file and pending reviews',async()=>{
   await settings();await p.setInputFiles('#library',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid')});await wait('#preview:has-text("JPEG")');await c('#scanHelp summary');await c('button:text-is("My pending reviews")');await wait('dialog[open]');await layout();await close();
 });
 report('Failures '+bad+' JS errors '+errors.join(','));
 if(bad||errors.length)process.exitCode=1;
}catch(e){
 report('FAIL '+stage+' / '+e.name+' / '+(e.message.match(/HTTP \d+/)||[""])[0]+' / '+(e.stack.match(/pq-social.cjs:\d+/)||['unknown'])[0]+' / '+errors.join(','));
 process.exitCode=1;
}finally{
 for(const {p,id,name} of active.reverse()){
  let done=false;
  for(let i=0;i<3&&!done;i++)try{
   const v=await call(p,'view');if(v.id!==id||v.name!==name)break;
   await call(p,'erase',{account:id});done=true;
  }catch{}
  if(done){const check=await p.request.post(base+'club',{headers:{Origin:new URL(base).origin},data:{action:'view',account:id}});done=!check.ok()}
  report(done?'Removed temporary test album':'CLEANUP FAILED');if(!done)process.exitCode=1
 }
 await b.close();
}
})()