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
  // Additional Leitrim Hawks Wings and Profile views. Keep one score per design.
  const extra={"1": "CPYRDO/pFv8WHP8DS/4rNAcGLKrfB+r1C8ovEgxU4h/pJzUIDDbW7yhpSln5rwvI29Lr+6/9wC/SDZvcG/wXhc5TFs7t+d8i7O7sMcMh3dc5Cd3t7P/dEg337+wIIw/mFExtMxsF9Tkk6d0d1+pALgiaAvzI0u/rDR/19hsePOcF2BL5/AtJXesrHSgFI+siAdoz6rjVFPQW1CLsGNfICdfaCywc5eI5GxDwCQ5DAAoZzPFTJt8SyMPqAczxIsoTF+U5JTPX/fANADPw2CX0Hg/f8wUd3sAF3AoQ3Qnt+jj+Bw7W59PSyhJLDu/lxdnL2RBIzdrsKPUWD1w78v3s8swHBwjJ9goIBg/bCtkAFO7B1kX+JRwL7goZ+vAVBAv3AhX+ttoTDSf+1/0GJwIqEtgw/lDT6eUJ8CvR7CHC3Rj15wrfC+Qk8vOBCN4X5uEOAAIK/O06/lkKNQHpJQg3xiIV1iyQ2lXsFC4Fxf8UO/rl4Rgw9SHQ6QLZ1/bS+e8j", "15": "DxIyXO3KBRzvISDq9hghKiEZCcLw/h78FM86KOH9D9Ir9ugAFRPQqjfrUg/yqyvm5P8aLODd7xnT6Rna/B7qkuIrMeHEMuAbHg7lQfAY0vn0FdEm3f0HGB3fxvUwCOgoJiFg6iwr5xj/3+Avuj0D4PwN2T3QERLzaf7y7AwAIfP+9yshD9Y2OccbKzDJGDtIKNocVeXZIfsSEiHyBvSy6975EwPq1dEcQfAfIL8QDCsj3fhNFNAS9yYF++PH7uTUNAAPM0n7EM/kFkUfAAa/Pf7k4dojW9048ccFBgD0CUO6Ftbrku+fDekg+gP7rp3NvD8LiOm7NALvHDM3Iy4B6wZtDxDXKOYF+wXrI9eMEeq1DjjkYDXt1wRpCRD6ChP92h8kxbTL4xbngfMICgw43tUr9Sb11sfy9EOnwN8P+P7aGBLj8kcz2RTlABf7GaK2B+wcCgIiRAII2gzELCwYyQId0y0ByUu8LwFXCP0oLtr2zRnf6CGe4ge53PSu6xI+"};
  const refs=Object.entries(data).map(([id,base])=>({id:+id,views:[base,extra[id]].filter(Boolean).map(s=>{
    const v=Int8Array.from(atob(s),c=>c.charCodeAt(0));
    return {v,n:Math.hypot(...v)};
  })}));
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
      refs.forEach(({views},j)=>views.forEach(({v,n})=>{
        const dot=v.reduce((s,x,i)=>s+x*cls[i],0);
        scores[j]=Math.max(scores[j],dot/(norm*n));
      }));
    }
    const rows=refs.map(({id},i)=>({id,score:scores[i]})).sort((a,b)=>b.score-a.score);
    postMessage({ticket,rows:rows.slice(0,50)});
  }catch{postMessage({ticket,error:true})}
};

