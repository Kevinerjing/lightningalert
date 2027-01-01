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
  const extra={"1":"CPYRDO/pFv8WHP8DS/4rNAcGLKrfB+r1C8ovEgxU4h/pJzUIDDbW7yhpSln5rwvI29Lr+6/9wC/SDZvcG/wXhc5TFs7t+d8i7O7sMcMh3dc5Cd3t7P/dEg337+wIIw/mFExtMxsF9Tkk6d0d1+pALgiaAvzI0u/rDR/19hsePOcF2BL5/AtJXesrHSgFI+siAdoz6rjVFPQW1CLsGNfICdfaCywc5eI5GxDwCQ5DAAoZzPFTJt8SyMPqAczxIsoTF+U5JTPX/fANADPw2CX0Hg/f8wUd3sAF3AoQ3Qnt+jj+Bw7W59PSyhJLDu/lxdnL2RBIzdrsKPUWD1w78v3s8swHBwjJ9goIBg/bCtkAFO7B1kX+JRwL7goZ+vAVBAv3AhX+ttoTDSf+1/0GJwIqEtgw/lDT6eUJ8CvR7CHC3Rj15wrfC+Qk8vOBCN4X5uEOAAIK/O06/lkKNQHpJQg3xiIV1iyQ2lXsFC4Fxf8UO/rl4Rgw9SHQ6QLZ1/bS+e8j","15":"DxIyXO3KBRzvISDq9hghKiEZCcLw/h78FM86KOH9D9Ir9ugAFRPQqjfrUg/yqyvm5P8aLODd7xnT6Rna/B7qkuIrMeHEMuAbHg7lQfAY0vn0FdEm3f0HGB3fxvUwCOgoJiFg6iwr5xj/3+Avuj0D4PwN2T3QERLzaf7y7AwAIfP+9yshD9Y2OccbKzDJGDtIKNocVeXZIfsSEiHyBvSy6975EwPq1dEcQfAfIL8QDCsj3fhNFNAS9yYF++PH7uTUNAAPM0n7EM/kFkUfAAa/Pf7k4dojW9048ccFBgD0CUO6Ftbrku+fDekg+gP7rp3NvD8LiOm7NALvHDM3Iy4B6wZtDxDXKOYF+wXrI9eMEeq1DjjkYDXt1wRpCRD6ChP92h8kxbTL4xbngfMICgw43tUr9Sb11sfy9EOnwN8P+P7aGBLj8kcz2RTlABf7GaK2B+wcCgIiRAII2gzELCwYyQId0y0ByUu8LwFXCP0oLtr2zRnf6CGe4ge53PSu6xI+","31":"FxL2aOXCH/giARNfBwocTCvwA9HTIPY1JJgPLAk6oVnY3BRW1Ra29AbZRRQDq8Wz1vZmCc4GAjED1uofLDfTpfImPqft6dLrxDLLRavW1e6c+BMbBLkNIfknJeAzFOnlAxQsOuryNQWu+x24KuPt3w2pJhn7FWgbL//b8n/nVA0EBBEa4sxeCvow3tToEwZA0xPQO9fsKiDks/QHDs7T6toh+NDF0StlVlH6PgZCPitgF9ZOJ/TyFw0/JfsXBKPa+RomGkfiAPkT8eYH6vscA+noEOMrzMcI8dYk5zQA/g0IOfT6mero9vg8pMA09P7k7EMt//PJJ+MLASG53QfeD8wzCRdFJyz4/cr+UbgC8QnjBDL/CvEACNAP/iM2ytYn8gvmmCDYvWTL2dYd6Rjs7v5XP/SarqXzFHfTGD3/6uwpCvEr/fQ1Jm274gIxywjpBNInzvwFRBXtBgzJNA4EnvTrv9nlzW66GAIaGuD01QQHQe7l/NfC0N6r0eD3yhIO","16":"5f7xKfLO5BnHHCQ4Ntb0SCTk+MjhORn3LMQlBdpZvjX75BYh6gbGyzARVwYLoya44whH09QLwqxTI/wFCdnood46NdjZDB7w3vbdIsQM+uHUFcogECsSEPXt5soqUhnmJP8dGfwNEivr2QI1++L+8t6w2eu65AgZKhr7r39M+/Au6friRsNJMdhlT/Ek+jAsEMQ7F77IDfv0+d3IESHq+/PE4OEL6Qc5JvnxVv40BvH8pMc71rcrx/rgAg4aGt0cDi8ONVvmRNruGPgmBREuGCIjGxIH//4h6BYj4w4mORXN8PvN7+X06hdV6/8w4ACw0hcpGcXPKeExByru2SDW5Q/b+hHeCiwACPkI5MrPIr3pByvIShD+DB37Bw4M80jr0gvpzyrUBPPyw+ftXERJw+DY4R/+t/z341PAFg4G4AcEGAzN0vVt+e3l5MAb0di8Nv4K9+YcFzImDgDqRiwJ7g7oAgn/2xUIDxEw1OImCvYdCyQP2cy18vz9tufRD/kq","9":"zf/4KAHq1t9COyPIMdxMvjADRycNAycB04EEGxcZGfbsYBNGDVDU2QoGS8Pdzx72Mcfj4e4LMfcJGgIU2hLfy87uD9IZcCYGACT1+sIYNejrGdgd1CQDphj47PgJ7vwGFEMmINUkOfgP3Q3lK+npKgqr+x/ePQvcziGx/DAkPszs7NLVUPIBHajpEPsY8/0OAxAvIqYX5QXc6FgmtAEEIGUDTgUAB/AN7h4NMk1Br/kG9xkwzuYO8rAwG+chAf8jAgUxMxaE5PnjGg3ZAe8tLGMi+PUA2N8V7EzBPTb1EygO4uHnAvwL6Q3Z58MD+OoSwrsK7c4BDaTNAiEnXgTx7xIj4wsKKPY0Qj7rtu36Msk08Lz1+OAO0s++zwUL/RDsDBsophnPzcDk8u4v0ivWDZ0S397A6csg1EIrIiPGDwzyD/wABAJax/TLS9sl6x/gCu0XMBjxCyQrTg//GxVxJh/buhCn6xvj/wjo5ATc1ujx0gXmCUPJLiP5xQX70FMn","22":"8gXQP8nmFv718BowOAMh1u7SGqf0Bynt+Ng65AQM5yIR5CUH4Bnaxsv0JV/lpSDQ4f9RyuEDyPj5CBwT1A7eAus3BSO66SMG2CAVEboDy8/fDPkn9AIAHOET6gU7L+MOWC4oHSTyzhjkEyH/qrws6O++9vfRBfHOFhXoARkKC/8B8PzhFO9cK9v3NhnFHfkYFAztEODyKQMNIt4DKN359wTB8SMJycr2KfgtJP8PBisMAgxdTQ7pu1Sx4wUh69YF79cMSQUQHQ1H6+EGBTsi9z8f9P317doOCPomJgwIAvjMMNPwgbPf0gor/vcJJOmu4isfIun0Gq3KJkg1/wP7JOr1CPTUOvn45/XaBgX4CNj63DLl/CUOAv4c6xcYFhcPHfIU5Evg+Srx4f8pGiPPCRwhByP6BAQhEQ3f+/H++eUP+d/1Eed0yUuxH/wTI94KEhAWNcoX9xMJDvcBFxT/sBYQ+gL35xjjESYd5PYhzts8ChYD+RsD5+/m5xLdtg4E","80":"COzUR5bq7/HZ8vlDIfRe9vsPGu7Z8kH3GvYKIfEt0UQJ+B0w9evy1wcNTlLomyHH6hgy2K/1zgDQOSsN/AX+u840Dt7n5/gL7vILOsIn59ISIfT49w3c4to4KBkyKRL1HzYZKxfm2DICCQAe1OsV9eGr3v2m7/vb8B67Dh39GPzR2PWXOPJdP7syJgnwBBNCHOkMz67iFSAa7xf6KtW39sG2Cz0M6LX9PcgUGzcw2h4R3MIuI9bhxDjdAAsUDewV7//wSBDVLN0C/QAN6EMb9hwb5PUEy/ED2gAPPA8ELwfvT83Ix7/+0vcj7AAWAdui4AomCrvdL4H3H2Yk5AnsERP/4yPYBgAC1SLe9RH3Ic7p81jWP0QHG+0F+PYbHR8X+kXTzBP04BX1zjk/DBIuFOr12DoE5v76Dg3cARXg6gVU6+T9JgdcyUuII98ZG+fjDBsCIvTuEyLsFQIp7DYL3gjq9gHX6xrRDydx6xwiA74u5zDj5AzxAN/uxefe6+8E","64":"A+za/un2TSC7/g8if+wXBwwEAtzXIAv0GtIuz/c+6hoEIyDd7BPA2ht5LSwAkzbl5BgM9bsKxvQG9tYIBhv4rc5INO3SIxXV+swG7M/m2e3v8bYQ6iwBCArbCxsMQALnHzEfVf8dKUraDB/s9yEVNNWs2wPnL9jsCRPtyzQ5DDjYFBEGI/YyWMQQMCrz/OAVBNgQ8vHY5BkE+BIMFPqu9vvVA+YM5xcL+vUa8xwY39QF07xWIv4MxQWk6P0iF80NAQ7tFR7fDeAVGeYO6AIAKxYMBQ7b3NTgAxURGAs8Ff/qHQbopO4Myw0fDu734eXA1RtRDsAN7MnrJTD76/ML+/Yk7TWnIvgY6NfdB+epIOi+1zDcLTcFHiIOAyTXBSUDDCw5xjrMPgwendDyFf0X4BcODCLs8NYK8yfCBAzt7gM/Bu0T+BFI7RLT+dI5I9wDI/j9EBAOIvswL/j1Cw8V9Bzk/O/bzgf750AUDRQp/O8UGQfW6hbyFPna3ATEFPf3"};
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

