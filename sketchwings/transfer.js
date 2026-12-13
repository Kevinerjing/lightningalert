// One portable drawing. Both the computer and touch editors replay the same
// chalk actions. Pilot history, preferences, cached meshes and stats stay local.
globalThis.PlaneFile=(()=>{
 'use strict';
 const type='sketch-wings-plane',maxBytes=1024*1024;
 const strokeTypes=new Set(['body','wing','tail','paint','engine','gun','armor','rapid','erase','nose']);
 const notice=message=>globalThis.Computer.notice(message);
 const integer=(v,limit)=>Number.isInteger(v)&&v>=0&&v<limit;
 const shape=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
 function verify(condition){if(!condition)throw Error('Invalid drawing')}
 function cleanName(name){
   return name.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().replace(/\s+/g,' ').slice(0,20)||'Your jet'
 }
 // Profiles are stored at 101 stations from nose to tail. Validate the
 // entire section chain before handing any dimensions to the renderer.
 function checkHull(a){
   const {cx,top,bottom,col,twins}=a;
   const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max&&Number.isInteger(n*4);
   verify(shape(a,['t','cx','top','bottom','col','twins','left','right','up','down','glass','fin','section']));
   verify(integer(col,6)&&typeof twins==='boolean');
   verify(inRange(cx,4,715)&&inRange(top,0,484)&&inRange(bottom,top+15,499));
   const radius=Math.min(245,cx,720-cx);
   const hull={t:'hull',cx,top,bottom,col,twins};
   for(const [key,max] of [['left',radius],['right',radius],['up',110],['down',110],['glass',135],['fin',135]]){
     const row=a[key];
     verify(Array.isArray(row)&&row.length===101);
     for(const n of row)verify(inRange(n,0,max));
     hull[key]=row.slice()
   }
   // Older planes use the rounded default and carry no front-view data.
   if(Object.hasOwn(a,'section')){
     verify(shape(a.section,['upper','lower']));
     hull.section={};
     for(const key of ['upper','lower']){
       const row=a.section[key];
       verify(Array.isArray(row)&&row.length===101);
       for(const n of row)verify(Number.isFinite(n)&&n>=0&&n<=1&&Math.round(n*1000)/1000===n);
       hull.section[key]=row.slice()
     }
   }
   return hull
 }
 // Construct a new, strictly bounded action list. Never trust stats, nested
 // 'old' actions or other board history from the file.
 function check(data){
   verify(shape(data,['format','version','name','actions'])&&data.format===type&&data.version===1);
   verify(typeof data.name==='string'&&data.name.length<=20);
   const list=data.actions;
   verify(Array.isArray(list)&&list.length&&list.length<=1024);
   let points=0,length=0,erases=0;
   const drawing=list.map((a,index)=>{
     verify(a&&typeof a==='object');
     if(!index&&a.t==='clear'){
       verify(shape(a,['t']));
       return {t:'clear'}
     }
     if(!index&&a.t==='starter'){
       verify(shape(a,['t','c','jet'])&&integer(a.c,6)&&(a.jet===undefined||typeof a.jet==='boolean'));
       return {t:'starter',c:a.c,jet:!!a.jet}
     }
     if(a.t==='color'){
       verify(shape(a,['t','c'])&&list[0].t==='starter'&&integer(a.c,6));
       return {t:'color',c:a.c}
     }
     if(a.t==='hull'){
       verify(index>0);
       return checkHull(a)
     }
     verify(shape(a,['t','col','w','m','pts'])&&strokeTypes.has(a.t)&&integer(a.col,6));
     verify(typeof a.m==='boolean'&&integer(a.w,49)&&a.w>=2);
     verify(Array.isArray(a.pts)&&a.pts.length>0&&a.pts.length<=20000);
     points+=a.pts.length;
     verify(points<=60000);
     if(a.t==='erase')verify(++erases<=192);
     const pts=a.pts.map((p,i)=>{
       verify(Array.isArray(p)&&p.length===2);
       if(a.t==='nose')verify(p.every((n,j)=>Number.isFinite(n)&&n>=0&&n<(j?500:720)&&Number.isInteger(n*16)));
       else verify(integer(p[0],720)&&integer(p[1],500));
       if(i){
         length+=Math.hypot(p[0]-a.pts[i-1][0],p[1]-a.pts[i-1][1]);
         verify(length<=320000)
       }
       return [p[0],p[1]]
     });
     if(a.t==='nose'){
       const [l,h]=pts[0],[r,k]=pts.at(-1);
       verify(!a.m&&pts.length>=3&&pts.length<=1200&&h===k&&r>l&&pts.every(p=>p[1]<=h))
     }
     return {t:a.t,col:a.col,w:a.w,m:a.m,pts}
   });
   return {format:type,version:1,name:cleanName(data.name),actions:drawing}
 }
 function save(){
   if(cur||!blueprint){notice('Draw or choose a plane before exporting.');return}
   try{
     const payload=check({format:type,version:1,name:cleanName(currentPlaneName()),actions:fleetSnapshot()});
     const file=new Blob([JSON.stringify(payload)],{type:'application/json'});
     if(file.size>maxBytes){notice('This drawing is too large to transfer.');return}
     const url=URL.createObjectURL(file);
     const link=document.createElement('a');
     link.download='Sketch-Wings-'+(payload.name.replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'')||'Plane')+'.json';
     link.href=url;link.hidden=true;
     modal.append(link);
     try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
     notice('Move the downloaded .json file to your other device and import it there.')
   }catch{notice('Couldn’t export this drawing. Try a smaller sketch or another browser.')}
 }
 // Reject an empty or fully erased sketch before touching the original.
 function hasPaint(list){
   const canvas=document.createElement('canvas');canvas.width=360;canvas.height=250;
   const g=canvas.getContext('2d');g.scale(.5,.5);paintDesign(g,list);
   const pixels=g.getImageData(0,0,360,250).data;
   for(let i=3;i<pixels.length;i+=4)if(pixels[i]>80)return true;
   return false
 }
 let request=0;
 function open(){
   if(cur||$('#hangar').hidden){notice('Open the drawing board to import a plane.');return}
   const id=++request,menu=$('.modalContent').firstElementChild;
   const active=()=>id===request&&modal.open&&menu===$('.modalContent').firstElementChild&&!$('#hangar').hidden&&!cur;
   const input=document.createElement('input');
   input.type='file';input.accept='.json,application/json';input.hidden=true;
   modal.append(input);
   input.oncancel=()=>input.remove();
   input.onchange=async()=>{
     const file=input.files?.[0];input.remove();
     if(!active()||!file)return;
     if(!file.size||file.size>maxBytes){notice('Choose a Sketch Wings .json drawing up to 1 MB.');return}
     let data;
     try{
       const text=await file.text();
       if(!active())return;
       data=check(JSON.parse(text));
       if(!hasPaint(data.actions)){notice('That plane file has an empty drawing.');return}
     }catch{
       if(active())notice('Couldn’t read this drawing. Choose a .json file exported by Sketch Wings.');
       return
     }
     modal.close();
     commit({t:'old',saved:data.actions,planeName:data.name});
     syncColor();SFX.play('draw');
     tip('Plane imported. <b>Undo</b> restores your last drawing.')
   };
   try{input.click()}catch{input.remove();notice('Couldn’t open the file picker. Try another browser.')}
 }
 return {open,save}
})();
