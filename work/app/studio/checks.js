import {pyramid,alignment} from '../lib/align.cjs'
import {faceOf,pal,id,key,csv} from './model'
import {ctx,artCanvas,load,imageInput} from './canvas'
import {isAsset,hash} from './artfile'
export const states={missing:'未到位',pending:'待复核',wrong:'需补拍',done:'已完成'}
export const records=i=>Array.isArray(i.records)?i.records:[]
export const stamp=(p,i)=>JSON.stringify([p.title,pal(p),p.venue,p.eventDate,p.slogan,p.items.indexOf(i),i.id,i.code,i.kind,i.name,i.word,i.caption,i.material,i.place,i.x,i.y,i.w,i.h,i.foot,faceOf(p,i),i.qty,i.ink,i.motif,i.mount&&i.mount!=='auto'?[i.prop,i.mount]:i.prop,i.usePreset,i.graphic,i.arrow,i.footer,i.print,i.asset?.id,i.asset?.cx,i.asset?.cy,i.asset?.approved,i.refAsset?.id])
export function latest(p,i){
 const rec=records(i).at(-1)
 if(!rec)return {state:'missing',reason:'尚未打卡'}
 if(rec.stamp!==stamp(p,i))return {...rec,state:'pending',stale:true,reason:'位置或画稿已变，需重新验收'}
 return rec
}
export function totals(p){
 const res={done:0,wrong:0,missing:0,pending:0}
 for(const i of p.items){const flag=latest(p,i).state;res[flag]=(res[flag]||0)+1}
 return res
}
export const date=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):''
export function progressSheet(p,{summary=false}={}){
 const label=r=>!summary?r.reason:r.stale?'依据已变':!r.time?'尚未打卡':r.action==='人工复核'?'人工复核':r.action==='打卡'?'画面比对':'项目记录'
 return csv([['物料编号','点位编号','物料名称','位置','应到','实到','状态',summary?'复核方式':'原因','记录数','最后时间','用途'],...p.items.map(i=>{const r=latest(p,i);return [i.code,i.id,i.name,i.place,i.qty,r.qty??'',states[r.state],label(r),records(i).length,date(r.time),p.practice?'模拟演练':'现场记录']})])
}
async function feature(pic){
 const im=typeof pic==='string'?await load(pic):pic
 const g=ctx(224,224,true)
 g.drawImage(im,0,0,224,224)
 const {data}=g.getImageData(0,0,224,224),sz=224**2,raw=new Uint8Array(3*sz),hist=new Float32Array(20)
 let l=0,l2=0,e=0
 for(let j=0;j<sz;j++){
  const r=data[j*4],v=data[j*4+1],b=data[j*4+2];raw[j*3]=r;raw[j*3+1]=v;raw[j*3+2]=b
  const mx=Math.max(r,v,b),mn=Math.min(r,v,b),d=mx-mn,lum=(r*.299+v*.587+b*.114)/255
  l+=lum/sz;l2+=lum*lum/sz
  if(j%224>0)e+=Math.abs(raw[j*3]-raw[j*3-3])/(sz*255)
  let bin
  if(mx<19||d/Math.max(32,mx)<.18||d<14)bin=12+Math.min(7,Math.floor(lum*8))
  else{
   const hue=2*(mx===r?((v-b)/d+6)%6:mx===v?(b-r)/d+2:(r-v)/d+4)
   bin=Math.floor(hue)%12
   const frac=hue-Math.floor(hue)
   hist[(bin+1)%12]+=frac/sz;hist[bin]-=frac/sz
  }
  hist[bin]+=1/sz
 }
 return {p:pyramid(raw),hist,std:Math.sqrt(Math.max(0,l2-l*l)),ratio:im.width/im.height,edge:e,light:l}
}
async function compare(p,i,url){
 const ref=i.refAsset?.url||await artCanvas(p,i,1000),a=await feature(ref),b=await feature(url)
 if(b.edge<.002||b.std<.028||b.light<.045||b.light>.97)return {state:'pending',reason:'画面太暗、太亮或细节不足'}
 const color=a.hist.reduce((s,v,j)=>s+Math.min(v,b.hist[j]),0)
 if(color<.16)return {state:'wrong',reason:'主色与参考明显不同'}
 const t=alignment(a.p,b.p,a.ratio/b.ratio)
 if(t?.score>.943&&t?.detail>=8&&t?.coverage>.34&&t?.agreement>.969&&t.bad===0&&t.patch<.16&&t.cluster<.14&&color>.48)return {state:'done',reason:'图形与版式相近，小字需现场确认'}
 if(t?.score>.57)return {state:'pending',reason:'版面近似，请核对文字和细节'}
 if(color<.38&&(!t||t.score<.32))return {state:'wrong',reason:'颜色和版面差异较大'}
 return {state:'pending',reason:'请核对角度、遮挡和细节'}
}
export async function inspect(p,i,{photo,qty,uid,note='',source='本机',version}){
 const count=Number(qty)
 if(!Number.isInteger(count)||count<=0||count>999999||!isAsset(photo)||photo.length>2880000)throw Error('请核对数量和现场照片')
 const im=await load(photo)
 if(im.naturalWidth*im.naturalHeight>5200000)throw Error('请缩小现场照片')
 const digest=await hash(new TextEncoder().encode(photo))
 const duplicate=p.items.find(t=>t.id!==i.id&&records(t).some(r=>r.hash===digest))
 let verdict
 if(version&&version!==stamp(p,i))verdict={state:'pending',reason:'打卡依据已变化，请重新拍摄'}
 else if(duplicate)verdict={state:'wrong',reason:'照片已用于 '+duplicate.code+'，请单独拍摄'}
 else if(count!==i.qty)verdict={state:'wrong',reason:'数量不符，应到 '+i.qty+' 件'}
 else if(!i.print&&!i.refAsset)verdict={state:'pending',reason:'未设参考图，需人工确认'}
 else try{verdict=await compare(p,i,photo)}catch{verdict={state:'pending',reason:'请人工确认画面'}}
 return {uid:uid||id(),stamp:version||stamp(p,i),time:Date.now(),photo,qty:count,note:String(note).slice(0,160),action:'打卡',source,hash:digest,...verdict}
}
export const append=(p,itemId,r)=>({...p,items:p.items.map(i=>i.id===itemId?{...i,records:[...records(i),r]}:i)})
export const review=(p,i,state,note)=>{const prev=latest(p,i)
 return append(p,i.id,{...prev,uid:id(),stamp:prev.stale?prev.stamp:stamp(p,i),time:Date.now(),action:'人工复核',stale:prev.stale,reason:note||({pending:'重新核对',wrong:'请重新拍摄',done:'已由负责人核对',missing:'尚未到场'})[state],state})}
export async function compress(file){
 let pic=await imageInput(file,1570)
 if(pic.url.length>2160000)pic=await imageInput(file,1200)
 if(pic.url.length>2160000)throw Error('照片过大，请缩小后再传')
 return pic.url
}
