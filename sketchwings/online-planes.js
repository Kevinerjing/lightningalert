// A small flight model for the other pilots. Transmit only a sampled skin,
// never the drawing history, hangar, board pixels or local pilot log.
globalThis.OnlinePlanes=(()=>{
 'use strict';
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 const slots=28,columns=7;
 const n=x=>Math.round(limit(x,-26,26)*10);
 function pack(model){
   const {v}=model,rows=Array.from({length:slots},()=>[]);
   for(let i=0;i<v.length;i+=6){
     const j=limit(Math.floor((12-v[i+2])*slots/24),0,slots-1);
     rows[j].push([v[i],v[i+1],v[i+2]])
   }
   const lines=[];
   for(const row of rows){
     if(!row.length)continue;
     let l=30,r=-30,z=0;
     for(const [x,,d] of row){l=Math.min(l,x);r=Math.max(r,x);z+=d}
     const line=[n(z/row.length),n(l),n(r)];
     const hi=Array(columns).fill(0),lo=Array(columns).fill(0);
     for(const [x,y] of row){
       const k=limit(Math.round((x-l)/Math.max(.01,r-l)*(columns-1)),0,columns-1);
       hi[k]=Math.max(hi[k],n(y));lo[k]=Math.min(lo[k],n(y))
     }
     lines.push(line.concat(hi,lo))
   }
   return {lines,col:Hull.last(visibleActions())?.col??visibleActions().find(a=>a.t==='body')?.col??model.col,
     engines:model.pipes.slice(0,6).map(p=>n(p[0]))}
 }
 function decode(skin,id){
   const valid=v=>Number.isInteger(v)&&Math.abs(v)<=260;
   if(!skin||!Array.isArray(skin.lines)||skin.lines.length>slots||skin.lines.length<1||
     !skin.lines.every(a=>Array.isArray(a)&&a.length===3+2*columns&&a.every(valid))||
     !Number.isInteger(skin.col)||skin.col<0||skin.col>5||
     !Array.isArray(skin.engines)||skin.engines.length>6||!skin.engines.every(valid))return null;
   const v=[],faces=[],c=parseInt(metalPalette[skin.col].slice(1),16);
   const shade=t=>'rgb('+[16,8,0].map(b=>Math.round(limit((c>>b&255)*t+12,0,255))).join(',')+')';
   const panel=(a,b,d,e,t)=>faces.push({ix:[a,b,d,e],color:shade(t),bottom:shade(.64*t)});
   let prev;
   for(const a of skin.lines){
     const [z,l,r]=a;
     if(l>r)return null;
     const cur=[[],[]];
     for(let h=0;h<2;h++)for(let i=0;i<columns;i++){
       const x=(l+(r-l)*i/(columns-1))*.1;
       cur[h].push(v.length);
       v.push(x,a[3+i+h*columns]*.1,z*.1)
     }
     if(prev){
       for(let h=0;h<2;h++)for(let i=1;i<columns;i++)
         panel(prev[h][i-1],prev[h][i],cur[h][i],cur[h][i-1],(h?.68:1.22)-.09*Math.abs(i-3));
       for(const i of [0,columns-1])panel(prev[0][i],prev[1][i],cur[1][i],cur[0][i],.59)
     }
     prev=cur
   }
   const mesh={v,faces,xy:new Float32Array(v.length)};
   return {id,style:'Player',normalizer:1,engines:skin.engines.map(x=>x*.1),full:mesh,small:mesh}
 }
 return {pack,decode}
})();
