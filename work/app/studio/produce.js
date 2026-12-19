import {fname,quoteCSV,source,key,quoteErrors,layoutIssues} from './model'
import {bookPDF,proposalPDF,quotePDF} from './book'
import {zipFiles,rawBytes,makePrint} from './pdf'
import {htmlTour} from './tour'
import {renderSet} from './capture'
import {defer,ctx,mark,load,asBlob} from './canvas'
import {cash} from './model'
import {latest,states,totals,progressSheet} from './checks'
import {signed,story} from './story'
import {validatePrint} from './pdf'
import {templateFor} from './audit'
import {crew} from './field-paper'
const cached=new WeakMap()
const comparisons=new WeakMap()
const papers=new WeakMap()
async function paper(p,r,kind,withPrice){
 let pool=papers.get(p)
 if(!pool){pool=new Map();papers.set(p,pool)}
 const id=kind==='book'&&withPrice?'priced-book':kind
 if(!pool.has(id)){
  const data=await(kind==='quote'?quotePDF(p):kind==='proposal'?proposalPDF(p,r):bookPDF(p,r,withPrice))
  pool.set(id,data)
 }
 return pool.get(id)
}
export const checkCache=p=>cached.get(p)
export const clearCache=p=>{papers.delete(p);comparisons.delete(p);cached.delete(p)}
const named=(title,data,type='application/pdf')=>({name:title,blob:new Blob([data],{type})})
const ensure=(p,key,price)=>{
 const err=quoteErrors(p)
 if(key==='quote'){if(err.length)throw Error(err[0]);return}
 if(!p.items.length)throw Error('请先添加点位')
 const alert=layoutIssues(p)[0]
 if(alert)throw Error(alert.id+' '+alert.hint+'，请先调整位置')
 if(price&&err.length&&!/^(tour|preview|frames|proposal|crew|compare|replay)$/.test(key))throw Error(err[0])
}
export async function pictureOf(p){
 const src=await load(p.conceptImage.url)
 const g=ctx(src.naturalWidth,src.naturalHeight)
 g.drawImage(src,0,0)
 mark(g,'创意示意 · 生成图')
 return asBlob(g.canvas,.98)
}
async function units(p,r){
 const files={}
 if(p.conceptImage?.url)files['概念示意.jpg']=new Uint8Array(await (await pictureOf(p)).arrayBuffer())
 if(r.empty)files['布置前空场.jpg']=rawBytes(r.empty)
 for(const [j,t] of r.shots.entries())files['展厅视角/'+key(j+1)+' '+t.name+'.jpg']=rawBytes(t.url)
 for(const [j,t] of r.tours.entries())files['全景示意/'+key(j+1)+' '+t.name+'.jpg']=rawBytes(t.url)
 for(const [j,t] of r.points.entries()){
  const label=fname(p.items[j].code)
  files['点位近景/'+label+'.jpg']=rawBytes(t.photo)
  if(t.art)files['画稿预览/'+label+'.jpg']=rawBytes(t.art)
 }
 files['布场平面图.jpg']=rawBytes(r.map)
 if(r.overview)files['点位俯瞰图.jpg']=rawBytes(r.overview)
 return files
}
function workData(p,r,price,film){
 const src=source(p),s=src.summary,v=story(p)
 const press=p.items.map((i,n)=>i.print?n:null).filter(j=>j!==null)
 const flags=p.items.map(i=>{const a=latest(p,i);return {state:a.state,label:states[a.state],bleed:i.bleed}})
 const status=totals(p)
 return {flags,practice:!!p.practice,overview:r.overview,concept:v.concept,checks:v.checks,schedule:v.schedule,film,
  fieldCaption:(p.practice?'模拟演练，非真实验收。':'')+'已完成 '+status.done+' / '+p.items.length+' 个点位，待复核 '+status.pending+' 个，需补拍 '+status.wrong+' 个。现场照片仅保存在项目文件中。',
  press:press.length?press:null,price:price?{label:signed(p)+'　·　'+v.note,gross:cash(s.gross),tax:cash(s.tax),net:cash(s.net),upper:s.upper,
    rows:p.items.map((i,n)=>({amount:cash(i.price),rate:i.rate+'%',unit:i.unit,gross:cash(src.quote[n].gross)}))}:null}
}
export async function makeDelivery(p,k,{progress,signal,showPrice=true,stock,onImages,settings={}}={}){
 ensure(p,k,showPrice)
 if(['order','proof'].includes(k)&&p.items.some(i=>i.print)){
  const fault=validatePrint(p,p.items.filter(i=>i.print))[0]
  if(fault)throw Error('印刷出件 · '+fault)
 }
 const label=fname(p.title)+(!showPrice&&['book','proof','client','order'].includes(k)?'（不含报价）':''),yes=v=>signal.throwIfAborted()
 const set=(t,s)=>{yes();progress?.(t,s)}
 if(k==='quote'){set('核算物料',.3);return named(label+' · 物料报价.pdf',await paper(p,null,k))}
 if(k==='proof'){
  const {prove}=await import('./proof')
  const presses=p.items.some(i=>i.print)?await makePrint(p,{signal,progress:(msg,d)=>set(msg,d*.54)}):null
  const files=await prove(p,presses,{showPrice,signal,progress:(msg,d)=>set(msg,.54+d*.45)})
  return named(label+' · 核验记录.zip',zipFiles(files),'application/zip')
 }
 if(k==='crew'){
  const c=await crew(p,stock||checkCache(p),set)
  return named(label+(p.practice?' · 施工演练.zip':' · 给施工.zip'),c.zip,'application/zip')
 }
 const first=checkCache(p)
 let r=stock||first,needPan=!['book','proposal','movie','replay'].includes(k)
 if(k==='compare'){
  const pair=r||comparisons.get(p)||await renderSet(p,{signal,pairOnly:true,progress:set})
  if(!r)comparisons.set(p,pair)
  return {compare:pair}
 }
 const base=['movie','replay'].includes(k)?.21:k==='client'?.56:k==='order'?(settings.film?.13:.43):.78
 if(!r||(needPan&&!r.tours?.length)){
  r=await renderSet(p,{pano:needPan,reuse:r||comparisons.get(p),signal,progress:(t,d)=>set(t,d*base),panWidth:5120})
  comparisons.delete(p)
  cached.set(p,r);onImages?.(r)
 }
 yes()
 if(k==='preview')return {preview:r}
 if(k==='replay'){
  if(!p.clips?.length)throw Error('请先留图或导入截图')
  const {makeFilm}=await import('./film')
  return makeFilm(p,r,{progress:(t,d)=>set(t,base+d*(1-base)),signal,showPrice:false,replay:true,internal:true})
 }
 if(k==='movie'){const {makeFilm}=await import('./film');return makeFilm(p,r,{progress:(t,d)=>set(t,base+d*(1-base)),signal,showPrice})}
 if(k==='tour'){set('封装离线漫游',.94);return named(label+' · 展厅漫游.html',htmlTour(p,r),'text/html;charset=utf-8')}
 if(k==='frames'){set('整理图件',.9);return named(label+' · 图件.zip',zipFiles(await units(p,r)),'application/zip')}
 if(k==='book'){set('编排画册',.91);return named(label+' · 展陈画册.pdf',await paper(p,r,k,showPrice))}
 if(k==='proposal'){set('排版方案',.91);return named(label+' · 布置方案.pdf',await paper(p,r,k))}
 if(k==='client'||k==='order'){
  const advanced=k==='order',t=advanced?(settings.film?.3:.76):1
  set('编排画册',.64*t);const book=await paper(p,r,'book',showPrice)
  set('排版方案',.75*t);const proposal=await paper(p,r,'proposal')
  const files={'01 展厅漫游.html':htmlTour(p,r),'02 展陈画册.pdf':book,'03 布置方案.pdf':proposal}
  if(showPrice){set('核对报价',.84*t);files['04 物料报价.pdf']=await paper(p,r,'quote');files['05 逐行报价.csv']=quoteCSV(p)}
  set('整理客户文件',.94*t);await defer()
  const client=zipFiles(files)
  if(!advanced)return named(label+' · 给客户.zip',client,'application/zip')
  const pack={'给客户.zip':client,'现场进度.csv':progressSheet(p,{summary:true})}
  const field=await crew(p,r,(msg,d)=>set(msg,t+d*(settings.film?.011:.022)))
  pack['给施工.zip']=field.zip
  for(const [name,bytes] of Object.entries(field.files))pack['施工交接/'+name]=bytes
  for(const [k,v] of Object.entries(files))if(!k.endsWith('.html'))pack['客户确认/'+k]=v
  if(showPrice)pack['内部核对/点位表.csv']=templateFor(p,'points')
  pack['内部核对/物料单.csv']=templateFor(p,'materials')
  if(p.items.some(i=>i.print)){
   const span=settings.film?.033:.058
   for(const [n,raw] of [false,true].entries())pack[raw?'原稿与尺寸.zip':'给印厂.zip']=await makePrint(p,{raw,signal,progress:(msg,d)=>set(msg,t+(settings.film?.011:.022)+span*(d+n))})
  }
  const {prove}=await import('./proof')
  const proof=await prove(p,pack['给印厂.zip'],{showPrice,signal,progress:(msg,d)=>set(msg,settings.film?.377+d*.032:.898+d*.064)})
  for(const [name,data] of Object.entries(proof))pack['内部核对/'+name]=data
  if(settings.frames)for(const [k,v] of Object.entries(await units(p,r)))pack['图件/'+k]=v
  let film=''
  if(settings.film){
   const {makeFilm}=await import('./film')
   const made=await makeFilm(p,r,{progress:(msg,d)=>set(msg,.41+d*.54),signal,showPrice,internal:true})
   film=made.name.split('.').at(-1)
   pack['一分钟.'+film]=new Uint8Array(await made.blob.arrayBuffer())
  }
  set('制作本单总览',.97)
  pack['看这一单.html']=htmlTour(p,r,workData(p,r,showPrice,film))
  await defer()
  set('汇总交付物',.992)
  return named(label+' · 内部总包.zip',zipFiles(pack),'application/zip')
 }
 throw Error('请选择文件类型')
}
