// DINOv2 small, quantized by Xenova. Only public model assets leave this origin.
import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs";
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
async function load(){
  const res=await fetch("https://huggingface.co/Xenova/dinov2-small/resolve/main/onnx/model_quantized.onnx",{
    credentials:"omit",referrerPolicy:"no-referrer",cache:"force-cache",
    integrity:"sha256-Ov3IvGO1BVjW5XcPW3mbuCRVwjERg6LeQ4A/NDop2Rc="
  });
  if(!res.ok) throw Error("Model unavailable");
  const session=await ort.InferenceSession.create(new Uint8Array(await res.arrayBuffer()));
  const data=await (await fetch("./pin-v1.json?v=c746e28")).json();
  const refs=Object.entries(data).map(([id,s])=>{
    const v=Int8Array.from(atob(s),c=>c.charCodeAt(0));
    return {id:+id,v,n:Math.hypot(...v)};
  });
  return {session,refs};
}
let ready;
self.onmessage=async({data:{ticket,frames}})=>{
  try{
    const {session,refs}=await (ready??=load());
    const scores=refs.map(()=>-1);
    for(const pixels of frames){
      const size=224*224,input=new Float32Array(3*size);
      const mean=[.485,.456,.406],sd=[.229,.224,.225];
      for(let c=0;c<3;c++)for(let i=0;i<size;i++)
        input[c*size+i]=(pixels[4*i+c]/255-mean[c])/sd[c];
      const output=await session.run({pixel_values:new ort.Tensor("float32",input,[1,3,224,224])});
      const cls=Object.values(output)[0].data.subarray(0,384),norm=Math.hypot(...cls);
      refs.forEach(({v,n},j)=>{
        const dot=v.reduce((s,x,i)=>s+x*cls[i],0);
        scores[j]=Math.max(scores[j],dot/(norm*n));
      });
    }
    const rows=refs.map(({id},i)=>({id,score:scores[i]})).sort((a,b)=>b.score-a.score);
    postMessage({ticket,rows:rows.slice(0,3)});
  }catch{postMessage({ticket,error:true})}
};
