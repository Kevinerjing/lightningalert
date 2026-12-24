// Dedicated inference worker. Only the model and pinned ONNX runtime are fetched.
const MODEL='https://huggingface.co/StemSplitio/htdemucs-ft-vocals-onnx/resolve/main/htdemucs_ft_vocals_fp16weights.onnx'
const DIGEST='0cbe651f535415c9d26a7bb614f7d322dd5a080fa0298f2e50f478030a994dce'
const DIST='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.2/dist/'
const N=343980, overlap=N/4, step=N-overlap, size=165612636
let ort,session
const report=(text,value)=>postMessage({text,value})
async function weights(){
 let cache
 try{cache=await caches.open('wc-demucs-1')}catch{}
 const saved=await cache?.match(MODEL).catch(()=>null)
 let data
 if(saved)data=await saved.arrayBuffer()
 else{
  report('Downloading model · 166 MB',5)
  const response=await fetch(MODEL,{credentials:'omit'})
  if(!response.ok)throw Error('Model download failed')
  const reader=response.body.getReader(),buf=new Uint8Array(size)
  let at=0,last=0
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   buf.set(value,at);at+=value.length
   if(at-last>1000000){last=at;report('Model · '+Math.floor(at/1e6)+' / 166 MB',5+25*at/size)}
  }
  data=buf.buffer
 }
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('')
 if(sha!==DIGEST){await cache?.delete(MODEL);throw Error('Model verification failed')}
 if(!saved&&cache)try{await cache.put(MODEL,new Response(data))}catch{}
 return data
}
async function setup(){
 if(session)return
 report('Starting separation engine',4)
 ort=await import(DIST+'ort.wasm.min.mjs')
 ort.env.wasm.numThreads=1
 ort.env.wasm.wasmPaths=DIST
 const bytes=await weights()
 report('Preparing Demucs',31)
 session=await ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:['wasm'],graphOptimizationLevel:'disabled',enableCpuMemArena:false,enableMemPattern:false})
}
// PCM16 stereo, same length and sample clock for both tracks.
function wave(pair){
 const length=pair[0].length,raw=new ArrayBuffer(44+length*4),v=new DataView(raw)
 for(const [j,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let k=0;k<s.length;k++)v.setUint8(j+k,s.charCodeAt(k))
 for(const [j,x] of [[4,raw.byteLength-8],[16,16],[24,44100],[28,176400],[40,length*4]])v.setUint32(j,x,true)
 for(const [j,x] of [[20,1],[22,2],[32,4],[34,16]])v.setUint16(j,x,true)
 const pcm=new Int16Array(raw,44)
 for(let c=0;c<2;c++)for(let i=0;i<length;i++)pcm[2*i+c]=Math.round(32767*Math.max(-1,Math.min(1,pair[c][i])))
 return new Blob([raw],{type:'audio/wav'})
}
onmessage=async({data:mix})=>{
 try{
  await setup()
  const len=mix[0].length,count=1+Math.max(0,Math.ceil((len-N)/step))
  const vocals=[new Float32Array(len),new Float32Array(len)]
  const block=new Float32Array(2*N)
  for(let k=0;k<count;k++){
   const start=k*step,n=Math.min(N,len-start)
   report('Separating vocals · '+(k+1)+' / '+count,34+60*k/count)
   block.fill(0)
   for(let c=0;c<2;c++)block.set(mix[c].subarray(start,start+n),c*N)
   const input=new ort.Tensor('float32',block,[1,2,N])
   const {stems}=await session.run({mix:input})
   if(stems.dims.join()!=='1,4,2,'+N)throw Error('Unexpected model output')
   const data=stems.data
   for(let c=0;c<2;c++)for(let j=0;j<n;j++){
    const voice=data[(6+c)*N+j],i=start+j
    if(!Number.isFinite(voice))throw Error('Invalid voice data')
    const a=k&&j<overlap?j/overlap:1
    vocals[c][i]=a*voice+(1-a)*vocals[c][i]
   }
   stems.dispose();input.dispose()
  }
  report('Preparing synchronized tracks',95)
  for(let c=0;c<2;c++)for(let i=0;i<len;i++)mix[c][i]-=vocals[c][i]
  postMessage({result:{voice:wave(vocals),music:wave(mix)}})
 }catch(e){postMessage({error:e.message||'Separation failed'})}
}
