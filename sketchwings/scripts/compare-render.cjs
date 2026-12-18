// Usage: node scripts/compare-render.cjs /path/to/previous/sketchwings [pilot ship ...]
// Requires Playwright and Chromium. Set CHROME to select a browser executable,
// WEBGL=1 for the hardware path, and FRAMES to adjust the measurement window.
// Each build uses the same virtual origin. No public rooms or remote API calls.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const frames=Number(process.env.FRAMES||28);
const scenarios=process.argv.slice(3);
if(!scenarios.length)scenarios.push('pilot','air','ship','sub','city','night','cockpit','standard');
const digest=value=>createHash('sha256').update(value).digest('hex');
const hook=`
 window.startTest=({scene,advance})=>{
   place=scene==='city'?2:scene==='night'?1:0;
   roleChoice=['ship','sub'].includes(scene)?scene:'pilot';
   subEnabled=true;fleetEnabled=scene!=='air';polished=scene!=='standard';teamSize=5;
   start();
   if(scene==='cockpit')setCamera(true);
   keys.add('Space');
   if(scene==='air'||scene==='city')keys.add('KeyD');
   // Optional deterministic lead-in for testing after the carrier launch.
   for(let i=0;i<advance;i++)sim.step(1/60,{throttle:.75,fire:true,turn:.35});

   const changes=new MutationObserver(()=>{});
   changes.observe(game,{attributes:true,childList:true,subtree:true});
   let n=0,writes=0;
   last=0;
   window.advanceTest=count=>{
     for(let i=0;i<count;i++)loop(++n*1000/60);
     writes+=changes.takeRecords().length;
     return {writes,state,role:SeaRoles.role(sim,0),time:sim.time};
   };
   window.testImage=()=>[battle.toDataURL(),game.innerText,JSON.stringify(OnlineState.pack(sim))];
 };
`;
async function test(browser,root,scene){
 const page=await browser.newPage({viewport:{width:1024,height:640}});
 try{
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{
     const url=new URL(route.request().url());
     if(url.origin!=='http://localhost')return route.abort();
     if(url.pathname.startsWith('/sketchwings/api/'))return route.fulfill({json:{pilot:null}});
     const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
     if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
     if(url.pathname==='/ultra/main-flight.js'){
       const js=fs.readFileSync(file,'utf8').replace('function loop(now)',hook+'function loop(now)');
       return route.fulfill({contentType:'application/javascript',body:js});
     }
     return route.fulfill({path:file})
   });
   await page.addInitScript(()=>{
     // Lock the existing adaptive renderers at full quality across both runs.
     performance.now=()=>20000;
     let seed=1234;
     Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
     localStorage.setItem('sw.welcome.v1','1');
     const raf=window.requestAnimationFrame.bind(window);
     window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn)
   });
   await page.goto('http://localhost/');
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(250);
   if(process.env.CONTROLS){
     await page.locator('#best').click();
     await page.locator('#swBook').waitFor({state:'visible',timeout:5000});
     await page.keyboard.press('Escape')
   }
   await page.evaluate(s=>window.startTest(s),{scene,advance:+process.env.ADVANCE||0});
   if(process.env.CONTROLS){
     const sea=scene==='ship'||scene==='sub';
     const toggle=async(key,selector)=>{
       const pressed=()=>page.locator(selector).getAttribute('aria-pressed');
       const before=await pressed();
       await page.keyboard.press(key);
       await page.evaluate(()=>window.advanceTest(1));
       assert.notEqual(await pressed(),before,selector+' failed to toggle')
     };
     if(sea)await toggle('n','#radarToggle');
     else await toggle('v','#fire');
     if(scene!=='sub')await toggle('q','#weaponMode');
     await page.keyboard.press('c');
     await page.evaluate(()=>window.advanceTest(1));
     assert.equal(await page.locator('#arena').evaluate(el=>el.classList.contains('inside')),scene!=='cockpit')
   }
   const cd=await page.context().newCDPSession(page);
   await cd.send('Performance.enable');
   const cpu=async()=> (await cd.send('Performance.getMetrics')).metrics.find(m=>m.name==='ThreadTime').value;
   const snapshots=[];
   let seconds=0,info;
   for(const n of [12,frames,frames,frames]){
     const start=await cpu();
     info=await page.evaluate(n=>window.advanceTest(n),n);
     const elapsed=await cpu()-start;
     if(snapshots.length)seconds+=elapsed;
     assert.equal(info.state,'fly');
     assert.equal(info.role,['ship','sub'].includes(scene)?scene:'pilot');
     snapshots.push((await page.evaluate(()=>window.testImage())).map(digest))
   }
   assert.deepEqual(errors,[]);
   return {snapshots,writes:info.writes,cpuMsPerFrame:+(seconds*1000/(3*frames)).toFixed(2)}
 }finally{await page.close()}
}
(async()=>{
 assert(process.argv[2]&&Number.isInteger(frames)&&frames>0);
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,
   args:process.env.WEBGL?['--enable-unsafe-swiftshader']:['--disable-gpu','--disable-webgl']});
 try{
   for(const scene of scenarios){
     const a=await test(browser,path.resolve(process.argv[2]),scene);
     const b=await test(browser,path.resolve(__dirname,'..'),scene);
     assert.deepEqual(b.snapshots,a.snapshots,scene+' canvas, HUD or world changed');
     console.log(scene,'matched',b.snapshots.length,'frames, CPU ms/frame',a.cpuMsPerFrame,'->',b.cpuMsPerFrame,'HUD writes',a.writes,'->',b.writes)
   }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
