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
const b=await chromium.launch({channel:'chrome'});
try{
 const pair=[];
 for(let j=0;j<2;j++){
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
  await call(p,'initial',{account:id,bag:j?{15:3,1:1}:{31:3,0:1},w:j?[31]:[15],files:[]});
  
  const q=await b.newPage({viewport:{width:j?390:375,height:700},isMobile:true,hasTouch:true});
  q.setDefaultTimeout(10000);q.on('pageerror',e=>errors.push(e.name));
  await q.goto(base);await click(q,'#account');await fields(q,name,pw);
  await q.locator('.pqStats').waitFor();
  assert.equal((await call(q,'view')).id,id);
  pair.push(q);
  assert.equal(await q.locator('#list .card').count(),2);
  await safe(q);
 }
 const [a,z]=pair;
 for(const {p,id} of active)await call(p,'profile',{account:id,privacy:'public',discover:true,listed:true,city:'',icon:(await call(p,'view')).icon});
 step('Discover on both phones');
 for(const [j,p] of pair.entries()){
   await nav(p,4);await refresh(p);await click(p,'button:has-text("Discover Collectors")');
   await p.locator('.findBar').waitFor();
   for(const mode of ['rare','trade','new','match','many']){
    await click(p,'.collectorModes [data-mode='+mode+']');
    assert.equal(await p.locator('.collectorModes [aria-pressed=true]').getAttribute('data-mode'),mode);
    if(mode==='match')await p.locator('.collectorName').getByText(active[1-j].name,{exact:true}).waitFor();
   }
   assert(await p.locator('#people').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await p.selectOption('#browseMode','wish');await idle(p);
   await p.fill('#searchName',active[1-j].name);await click(p,'.findBar button');
   await p.locator('.collectorSummary').waitFor();
   assert.equal(await p.locator('.collectorName strong').allTextContents().then(x=>x.join()),active[1-j].name);
   await click(p,'.collectorSummary');
   if(j)await click(p,'dialog[open] .closeIcon');
 }
 step('friend request, attached pin and approval');
 await a.selectOption('#target0','15');await click(a,'dialog[open] button:text-is("Add friend")');
 await refresh(z);const request=z.locator('#roster .request').filter({hasText:active[0].name});
 assert((await request.innerText()).includes('Interested in'));
 await request.getByText('Accept',{exact:true}).click();await idle(z);await refresh(a);
 for(const [j,p] of pair.entries()){
   await p.fill('#friendSearch',active[1-j].name);await click(p,'#roster .friendRow:visible');
   assert.equal(await p.locator('#friendInfo .socialTools button').count(),3);
   await safe(p);
 }
 step('visit locker, chat and verify receipt');
 await click(a,'#friendInfo button:text-is("Locker")');await a.locator('.locker').waitFor();await click(a,'dialog[open] .closeIcon');
 await click(a,'#friendInfo button:text-is("Chat")');await a.fill('#messageText','Test swap ready');await click(a,'#compose button');
 await a.locator('#thread').getByText('Test swap ready',{exact:false}).first().waitFor();await click(a,'dialog[open] .closeIcon');
 await click(z,'#friendInfo button:text-is("Chat")');await z.locator('#thread').getByText('Test swap ready',{exact:false}).first().waitFor();await click(z,'dialog[open] .closeIcon');
 step('two-copy offer from Trading');
 await nav(a,5);await click(a,'main button:has-text("New trade")');
 await click(a,'dialog[open] .friendRow:has-text("'+active[1].name+'")');
 await click(a,'#givePicker .pickFilters button:text-is("Extras")');await click(a,'#getPicker .pickFilters button:text-is("Wishlist")');
 for(const [n,i] of [['give',31],['get',15]]){
  await a.check('#bundle input[name='+n+'][value="'+i+'"]');
  await a.fill('#'+n+'Qty'+i,'2');
 }
 await click(a,'#bundle button:text-is("Send offer")');
 await a.locator('article[data-group="Waiting"]:visible').waitFor();await safe(a);
 step('counter from recipient');
 await nav(z,5);await refresh(z);
 await z.locator('article[data-group="Your turn"]:visible').waitFor();await safe(z);
 await click(z,'article:visible button:text-is("Counteroffer")');
 assert.equal(await z.inputValue('#giveQty15'),'2');assert.equal(await z.inputValue('#getQty31'),'2');
 await z.fill('#giveQty15','1');await click(z,'#bundle button:text-is("Replace offer")');
 await z.locator('article[data-group="Waiting"]:visible').waitFor();
 step('accept and reconcile both albums');
 await refresh(a);assert.equal(await a.locator('button[data-mode="Your turn"]').getAttribute('aria-pressed'),'true');
 await click(a,'article:visible button:text-is("Accept trade")');await refresh(z);
 for(const [j,p] of pair.entries()){
   await click(p,'button[data-mode=History]');
   await p.locator('article:visible').filter({hasText:'Completed'}).waitFor();
   const v=await call(p,'view');
   assert.deepEqual(v.bag,j?{1:1,15:2,31:2}:{0:1,15:1,31:1});
   await nav(p,1);assert.equal(await p.locator('#list .card').count(),3);
 }
 step('decline then cancel without changing inventory');
 for(const decline of [true,false]){
   await nav(a,5);await click(a,'main button:has-text("New trade")');
   await click(a,'dialog[open] .friendRow:has-text("'+active[1].name+'")');
   await a.check('#bundle input[name=give][value="0"]');await a.check('#bundle input[name=get][value="1"]');
   await click(a,'#bundle button:text-is("Send offer")');
   await a.locator('article[data-group="Waiting"]:visible').waitFor();
   await nav(z,5);await refresh(z);await click(z,'button[data-mode="Your turn"]');
   await z.locator('article[data-group="Your turn"]:visible').waitFor();
   if(decline)await click(z,'article:visible button:text-is("Decline")');
   else await click(a,'article:visible button:text-is("Cancel")');
   for(const [j,p] of pair.entries()){
     await refresh(p);
     assert.equal(await p.locator('[data-mode=History]').getAttribute('aria-pressed'),'true');
     const v=await call(p,'view');
     assert.equal(v.offers[0].status,'Cancelled');
     assert.deepEqual(v.bag,j?{1:1,15:2,31:2}:{0:1,15:1,31:1});
   }
 }
 assert.equal(errors.length,0);report('PASS all steps and inventory checks');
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