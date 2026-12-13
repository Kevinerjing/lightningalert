// Freehand body tools. Store measurements in board units, independent of
// device resolution. Keep hard corners and flat ends from a horizontal stroke.
globalThis.Freehand=(()=>{
 'use strict';
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 const quarter=v=>Math.round(v*4)/4;
 const rows=fn=>Array.from({length:101},(_,i)=>fn(i));
 function outline(points,mirror,col){
   if(points.length<2)return null;
   let top=499,bottom=0,width=0;
   for(const [x,y] of points){
     top=Math.min(top,y);bottom=Math.max(bottom,y);width=Math.max(width,Math.abs(x))
   }
   top=limit(quarter(top),0,484);bottom=limit(quarter(bottom),0,499);
   if(bottom-top<15||width<3)return null;
   const index=y=>limit((y-top)*100/(bottom-top),0,100);
   const left=rows(()=>0),right=rows(()=>0);
   function record(i,x){
     const d=limit(Math.abs(x),0,245);
     if(mirror||x<0)left[i]=Math.max(left[i],d);
     if(mirror||x>0)right[i]=Math.max(right[i],d)
   }
   for(let j=1;j<points.length;j++){
     const [x,y]=points[j-1],[u,v]=points[j];
     const a=index(y),b=index(v);
     record(Math.round(a),x);record(Math.round(b),u);
     if(a===b)continue;
     for(let i=Math.ceil(Math.min(a,b));i<=Math.max(a,b);i++)record(i,x+(u-x)*(i-a)/(b-a))
   }
   const smooth=a=>rows(i=>quarter(limit((6*a[i]+(a[i-1]??a[i])+(a[i+1]??a[i]))/8,i&&i<100?1:0,245)));
   const p=Hull.profile(360,top,bottom,col,smooth(left),smooth(right));
   // No automatic fittings on a new, explicitly hand-drawn body.
   p.glass.fill(0);p.fin.fill(0);
   return p
 }
 // Trace the upper and lower contours of the front cross section.
 function section(p,idx,value,pen,mirror){
   const source=pen.before;
   if(!p.section){
     const edge=k=>rows(i=>Math.round(Hull.section(source,k,i)*1000)/1000);
     p.section={upper:edge('upper'),lower:edge('lower')}
   }
   let key=pen.key||(value<0?'lower':'upper');
   if(Math.abs(value)>.045)key=value<0?'lower':'upper';
   const first=pen.index??idx,start=pen.value??value,count=Math.abs(idx-first);
   for(let j=0;j<=count;j++){
     const i=first+j*Math.sign(idx-first);
     const h=count?start+(value-start)*j/count:value;
     const edge=Math.abs(h)<.045?key:h<0?'lower':'upper';
     const d=Math.round(limit(Math.abs(h),0,1)*1000)/1000;
     p.section[edge][i]=d;
     if(mirror)p.section[edge][100-i]=d
   }
   pen.index=idx;pen.key=key;pen.value=value
 }
 return {outline,section}
})();
