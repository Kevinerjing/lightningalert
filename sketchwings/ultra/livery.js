// Paint is a reversible layer. Only explicit saves persist, scoped to this test edition.
const Livery=(()=>{
 const sets=[
 ['Alpine','#dce7f1','#112e52','#ff5a25','sweep'],
 ['Eclipse','#151d30','#495580','#46f6fa','bolt'],
 ['Ember','#a61125','#241828','#ffc751','racer'],
 ['Violet','#40228f','#ff4788','#b1ffff','shard'],
 ['Original','#335047','#d5dbda','#e3a22b','ink']
 ];
 const item=([name,base,trim,flash,style])=>({base,trim,flash,style,number:'07'});
 const valid=a=>a&&['base','trim','flash'].every(k=>/^#[0-9a-f]{6}$/i.test(a[k]))&&sets.some(s=>s[4]===a.style)&&/^\d{0,2}$/.test(a.number);
 let saved=read('livery1',null),draft=null;
 if(!valid(saved))saved=null;
 const current=()=>draft||saved;
 function coat(g,s,jet){
   const spec=current()||item(sets[0]);
   if(spec.style==='ink'||!jet&&!current())return;
   const {base,trim,flash,style,number}=spec,axis=jet?360:s.axis;
   const width=Math.max(6,Math.max(axis-s.x0,s.x1-axis)),h=s.h;
   const col=x=>parseInt(x.slice(1),16)||0x010101;
   s.hasCoat=true;s.finColors=[col(trim),col(base),col(flash),col(trim)];
   g.save();g.globalCompositeOperation='source-atop';
   g.fillStyle=base+'ed';g.fillRect(0,0,720,500);
   g.translate(axis,s.y0);g.scale(width/200,h/480);
   function path(c,d){g.fillStyle=c;g.fill(new Path2D(d))}
   for(const sign of [-1,1]){
     g.save();g.scale(sign,1);
     if(style==='sweep'){
       path(trim,'M8 56 Q42 243 215 227 L220 355 Q56 275 24 207 Z');
       path(flash,'M23 156 Q72 242 213 252 L212 270 Q74 249 23 156');
       path(trim,'M16 342 L122 404 L113 480 L28 445Z');
       path(flash,'M16 350 L112 422 L100 425Z');
     }else if(style==='bolt'){
       path(trim,'M10 10 L64 197 L40 161 L200 312 L174 360 L62 250 L126 394 L12 232 Z');
       path(flash,'M26 90 L88 237 L61 221 L198 343 L86 270 L104 300 L44 233 L72 245 Z');
       path(flash,'M11 320 L129 470 L75 431 Z');
     }else if(style==='racer'){
       for(const [x,w,c] of [[23,13,trim],[39,3,flash],[87,5,flash],[95,18,trim],[116,3,flash]]){
         g.fillStyle=c;g.fillRect(x,0,w,480)
       }
       path(trim,'M127 382 L202 202 L204 392 Z')
     }else{
       let seed=378;
       const rnd=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
       for(let n=0;n<42;n++){
         const x=8+rnd()*190,y=rnd()*491;
         path((n%7?trim:flash)+(n%3?'ca':'66'),'M'+x+' '+y+'l'+(10+rnd()*52)+' '+(20+rnd()*93)+'l-47 -23Z')
       }
     }
     g.fillStyle=trim;g.fillRect(170,0,40,480);g.fillStyle=flash;g.fillRect(162,0,5,480);
     if(number)g.fillStyle='#0b1c32aa';if(number)g.fillRect(58,283,32,21);
     g.fillStyle='#f8ffff';g.font='bold 15px monospace';g.textAlign='center';
     if(number){g.save();g.translate(74,298);g.scale(sign,1);g.fillText(number,0,0);g.restore()}
     g.restore()
   }
   const grad=g.createLinearGradient(-44,0,44,0);
   for(const [p,c] of [[0,'#06183000'],[.18,'#06183036'],[.42,'#ffffff35'],[.67,'#ffffff09'],[.84,'#101c3540'],[1,'#06183000']])grad.addColorStop(p,c);
   g.fillStyle=grad;g.fillRect(-44,0,88,480);g.restore()
 }
 function setup(refresh){
   const el=id=>document.getElementById(id),panel=el('paintPanel'),row=el('swatches');
   const fields=['base','trim','flash','style','number'];
   let timer;
   function update(){clearTimeout(timer);refresh()}
   function drawForm(){
     fields.forEach(k=>el('coat-'+k).value=draft[k]);
     row.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',['base','trim','flash','style'].every(k=>draft[k]===item(sets[i])[k])));
   }
   sets.forEach((s,i)=>{
     const btn=document.createElement('button');btn.type='button';btn.title=s[0];btn.setAttribute('aria-label',s[0]);
     btn.style.background='linear-gradient(120deg,'+s[1]+' 48%,'+s[2]+' 49% 76%,'+s[3]+' 77%)';
     btn.onclick=()=>{draft={...item(s),number:draft.number};drawForm();update()};row.append(btn)
   });
   for(const k of fields)el('coat-'+k).oninput=e=>{
     if(k==='number')e.target.value=e.target.value.replace(/\D/g,'').slice(0,2);
     draft[k]=e.target.value;
     if(draft.style==='ink'&&k!=='style')draft.style='sweep';
     drawForm();clearTimeout(timer);timer=setTimeout(update,160)
   };
   el('paintOpen').onclick=()=>{
     if(!panel.hidden)return;
     draft={...(saved||item(sets[0]))};panel.hidden=false;el('showroom').classList.add('painting');
     drawForm();update()
   };
   function done(keep){
     if(panel.hidden)return;
     if(keep){
       if(!save('livery1',draft)){el('paintError').textContent='Storage unavailable. Cancel or try again.';return}
       saved={...draft}
     }
     draft=null;panel.hidden=true;el('showroom').classList.remove('painting');update();el('paintOpen').focus()
   }
   el('paintCancel').onclick=()=>done(false);el('paintSave').onclick=()=>done(true);
   panel.addEventListener('keydown',e=>e.stopPropagation());
   document.addEventListener('keydown',e=>{if(!panel.hidden){if(e.key==='Escape')done(false);e.stopImmediatePropagation()}},true)
 }
 return {coat,setup,current}
})();