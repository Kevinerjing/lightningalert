// Generate the last personal highlight locally, before the user taps Share.
// A native file share must run during the tap, not after encoding finishes.
globalThis.HighlightShare=(()=>{
 'use strict';
 function prepare(sample,render,anchor){
   if(!sample||!anchor)return;
   const box=document.createElement('section');
   box.id='highlightShare';
   box.innerHTML='<small role="status">Preparing your last takedown…</small>';
   anchor.before(box);
   const status=box.firstChild,canvas=document.createElement('canvas');
   let stream,recorder,raf,failed=false;
   const cleanup=()=>{
     cancelAnimationFrame(raf);
     if(recorder?.state==='recording')recorder.stop();
     stream?.getTracks().forEach(t=>t.stop())
   };
   const fail=()=>{
     failed=true;cleanup();status.textContent='Video export unavailable on this device.'
   };
   try{
     const mime=['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
     if(!mime||!canvas.captureStream)return fail();
     canvas.width=720;canvas.height=1280;
     const ctx=canvas.getContext('2d',{alpha:false}),chunks=[];
     stream=canvas.captureStream(30);
     recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000});
     recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
     recorder.onerror=fail;
     recorder.onstop=()=>{
       if(failed||!box.isConnected)return;
       if(!chunks.length)return fail();
       const type=mime.split(';')[0],ext=type==='video/mp4'?'mp4':'webm';
       const file=new File(chunks,'Sketch-Wings-Highlight.'+ext,{type});
       const share=document.createElement('button'),save=document.createElement('button');
       share.type=save.type='button';
       share.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg> Instagram';
       save.textContent='Save '+ext.toUpperCase();
       const data={files:[file]};
       const supported=navigator.share&&navigator.canShare?.(data);
       status.textContent=supported?'Choose Instagram in the share menu.':'Save this clip to upload in Instagram.';
       save.onclick=()=>{
         const a=document.createElement('a');a.download=file.name;a.href=URL.createObjectURL(file);
         a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
       };
       share.onclick=async()=>{
         try{await navigator.share(data)}
         catch(e){if(e.name!=='AbortError')status.textContent='Sharing unavailable. Save the video instead.'}
       };
       if(supported)box.append(share);
       box.append(save)
     };
     let start;
     function tick(now){
       if(!box.isConnected||!anchor.closest('dialog[open]')){failed=true;cleanup();return}
       try{
         start??=now;
         const t=Math.min(3.6,(now-start)/1000);
         render(ctx,sample(t));
         if(t>=3.6)cleanup();else raf=requestAnimationFrame(tick)
       }catch{fail()}
     }
     recorder.start();raf=requestAnimationFrame(tick)
   }catch{fail()}
 }
 return {prepare}
})();
