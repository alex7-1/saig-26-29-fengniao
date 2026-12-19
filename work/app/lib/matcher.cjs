'use strict'
// No URL, client code or cloud transport. The local visual encoder is used only for scene comparison.
const sharp=require('sharp'), path=require('node:path')
const {createHash}=require('node:crypto')
const {pyramid,alignment}=require('./align.cjs')
let loading
const results=new Map()
function load(){
 if(!loading){
  const ort=require('onnxruntime-node')
  loading=ort.InferenceSession.create(path.join(__dirname,'..','vendor','vision_model_quantized.onnx'),{executionProviders:['cpu'],intraOpNumThreads:3,interOpNumThreads:1,graphOptimizationLevel:'all'}).then(sess=>({sess,ort}))
 }
 return loading
}
const normalize=a=>{const h=Math.hypot(...a)||1;return Array.from(a,x=>x/h)}
const cos=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const intersection=(a,b)=>a.reduce((s,v,i)=>s+Math.min(v,b[i]),0)
async function feature(raw){
 const hash=createHash('sha256').update(raw).digest('hex')
 if(results.has(hash))return results.get(hash)
 const input=await sharp(raw).rotate().removeAlpha().toColourspace('srgb').resize(224,224,{fit:'fill'}).raw().toBuffer()
 const size=224*224,arr=new Float32Array(3*size),hist=new Float32Array(18),central=new Float32Array(18),blocks=new Float32Array(8*8*3)
 const {ort,sess}=await load()
 let light=0,sq=0,edge=0
 for(let j=0;j<size;j++){
  const x=j%224,y=Math.floor(j/224)
  for(let c=0;c<3;c++){
   const v=input[3*j+c]/255
   arr[j+c*size]=(v-[.48145466,.4578275,.40821073][c])/[.26862954,.26130258,.27577711][c]
   blocks[(Math.floor(y/28)*8+Math.floor(x/28))*3+c]+=v/(28*28)
  }
  const r=input[3*j]/255,g=input[3*j+1]/255,b=input[3*j+2]/255
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,lum=r*.299+g*.587+b*.114
  light+=lum/size;sq+=lum*lum/size
  if(x>0)edge+=Math.abs(input[3*j]-input[3*j-3])/(255*size)
  let bin
  // Keep the hue of dark, saturated print under indoor light. Neutral shadows
  // and near black pixels are still treated as achromatic.
  if(mx<.065||mx<.18&&d<.045)bin=12
  else if(d/Math.max(.15,mx)<.19||d<.07)bin=Math.min(17,13+Math.floor(lum*5))
  else{
   let h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4
   const hue=h*2,lo=Math.floor(hue),fraction=hue-lo
   bin=lo%12
   const hi=(lo+1)%12
   hist[hi]+=fraction/size;hist[bin]-=fraction/size
   if(x>=56&&x<168&&y>=28&&y<196){central[hi]+=fraction/(112*168);central[bin]-=fraction/(112*168)}
  }
  hist[bin]+=1/size
  if(x>=56&&x<168&&y>=28&&y<196)central[bin]+=1/(112*168)
 }
 const tensor=new ort.Tensor('float32',arr,[1,3,224,224])
 const response=await sess.run({pixel_values:tensor})
 const v=normalize(response.image_embeds.data)
 tensor.dispose();for(const obj of Object.values(response))obj.dispose()
 const meta=await sharp(raw).metadata()
 const out={hash,v,hist,central,blocks,std:Math.sqrt(Math.max(0,sq-light*light)),light,edge,aspect:meta.width/meta.height,pyramid:pyramid(input)}
 if(results.size>=100)results.delete(results.keys().next().value)
 results.set(hash,out)
 return out
}
function compare(ref,sample){
 const score=cos(ref.v,sample.v)
 const color=intersection(ref.hist,sample.hist),center=intersection(ref.central,sample.central)
 const delta=ref.blocks.reduce((s,v,i)=>s+Math.abs(v-sample.blocks[i]),0)/ref.blocks.length
 const metrics={similarity:+score.toFixed(3),color:+color.toFixed(3),center:+center.toFixed(3),delta:+delta.toFixed(3)}
 const result=(status,reason)=>({status,reason,metrics})
 if(sample.std<.035||sample.edge<.003||sample.light<.065||sample.light>.968)return result('pending','照片太暗、过亮或细节不足')
 if(ref.pyramid&&sample.pyramid&&score>.64&&color>.41&&center>.46){
   const a=alignment(ref.pyramid,sample.pyramid,ref.aspect/sample.aspect)
   if(a){
     metrics.layout=a.score;metrics.details=a.detail;metrics.agreement=a.agreement;metrics.bad=a.bad;metrics.coverage=a.coverage
     metrics.patch=a.patch;metrics.cluster=a.cluster
     // Never let similar logos and background colours overrule a changed
     // word or icon in a sufficiently detailed, aligned print.
     if(a.detail>=8&&a.coverage>.34){
       if(a.score>.94&&a.agreement>=.97&&a.bad===0&&a.patch<.16&&a.cluster<.14)return result('done','画面与版式相符，请核对小字')
       if(a.score>.60||score>.86)return result('pending','版式相近，请放大核对文字和图形')
     }
   }
 }
 const colorMismatch=center<.32||color<.26||(color<.40&&delta>.23)
 if(score<.58||(colorMismatch&&score<.88))return result('wrong',colorMismatch?'主要颜色与参考不符':'画面内容与参考不符')
 if((score>.86&&color>.60&&center>.54&&delta<.18)||(score>.96&&delta<.105))return result('done','画面与主色相近')
 if(score<.73&&delta>.22&&center<.51)return result('wrong','主体与参考差别较大')
 return result('pending','角度、遮挡或局部细节需复核')
}
async function inspect(ref,sample){
 try{return compare(await feature(ref),await feature(sample))}
 catch(e){if(process.env.FN_DIAG==='1')console.error('matcher',e.name,String(e.message).slice(0,100));return {status:'pending',reason:'本地识图暂不可用，请人工核对',metrics:null}}
}
module.exports={load,feature,compare,inspect}
