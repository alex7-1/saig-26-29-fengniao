import {PDFDocument,PDFName,PDFNumber,rgb,pushGraphicsState,popGraphicsState,rectangle,clip,endPath,setLineWidth,setTextRenderingMode,setStrokingColor,setLineJoin,LineJoinStyle,TextRenderingMode} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import {unpackType} from './font-data'
import {zipSync,strToU8} from 'fflate'
import {compose} from './art.jsx'
import {csv,fname,pal,key,regularFont,discardFont} from './model'
import {fitCrop,problems,printCheck} from '../shared/design.cjs'
import {defer} from './canvas'
const PT=72/25.4
const col=hex=>rgb(...hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255))
const fontPromises={}
export async function getBytes(k){
 if(!fontPromises[k])fontPromises[k]=(async()=>{
  let data
  if(k==='font')data=await regularFont()
  else{
   const r=await fetch(__RESOURCES__[k]);if(!r.ok)throw Error('字体未载入，请刷新后重试')
   data=new Uint8Array(await r.arrayBuffer())
  }
  const bytes=unpackType(data)
  const parsed=fontkit.create(bytes)
  return {bytes,parsed,codes:new Set(parsed.characterSet)}
 })().catch(e=>{delete fontPromises[k];if(k==='font')discardFont();throw e})
 return fontPromises[k]
}
const string=s=>String(s??'').replace(/[\u0000-\u001f\u007f\u200b\u200d\ufe0f]/g,' ').replaceAll(' ',' ')
function needed(p){
 return [p.title,p.client,p.venue,p.slogan,p.concept,p.route,p.checks,p.schedule,p.note,p.eventDate,...p.items.flatMap(i=>[i.code,i.place,i.word,i.name,i.material,i.unit,i.caption,i.footer])].filter(Boolean).map(string).join('')
}
export async function startPdf(p,name,extra=''){
 const words=Array.from(needed(p)+string(extra))
 let subset=await getBytes('font')
 const missing=text=>text.filter(v=>!subset.codes.has(v.codePointAt(0)))
 if(missing(words).length)subset=await getBytes('extended')
 const bad=[...new Set(missing(words))]
 if(bad.length)throw Error('字体不支持「'+bad.slice(0,5).join('')+'」，请换成文字')
 const doc=await PDFDocument.create()
 doc.registerFontkit({create:()=>subset.parsed})
 doc.setTitle(name);doc.setAuthor('蜂鸟布场');doc.setSubject(p.title);doc.setCreator('蜂鸟布场');doc.setProducer('蜂鸟布场')
 const face=await doc.embedFont(subset.bytes,{subset:true,customName:'RiversideText'})
 const widths=new Map()
 const chars=s=>{const t=string(s)
   for(const c of t)if(!subset.codes.has(c.codePointAt(0)))throw Error('字体不支持「'+c+'」')
   return t
 }
 const measure=s=>{const t=string(s);if(!widths.has(t))widths.set(t,face.widthOfTextAtSize(t,1));return widths.get(t)}
 const save=()=>doc.save({useObjectStreams:false,objectsPerTick:150})
 return {doc,face,save,measure,chars,images:new Map()}
}
export function rawBytes(data){
 const src=data.slice(data.indexOf(',')+1)
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(src)
 const decoded=atob(src),raw=new Uint8Array(decoded.length)
 for(let j=0;j<decoded.length;j++)raw[j]=decoded.charCodeAt(j)
 return raw
}
export function sheet(book,w,h,u=1){
 const s=PT/u,W=w*s,H=h*s,page=book.doc.addPage([W,H])
 if(u>1)page.node.set(PDFName.of('UserUnit'),PDFNumber.of(u))
 function line(x,y,x2,y2,c,t=.22){page.drawLine({start:{x:x*s,y:H-y*s},end:{x:x2*s,y:H-y2*s},thickness:t*s,color:col(c)})}
 function rect(x,y,a,b,c){page.drawRectangle({x:x*s,y:H-(y+b)*s,width:a*s,height:b*s,color:col(c)})}
 function circle(x,y,r,c){page.drawCircle({x:x*s,y:H-y*s,size:r*s,color:col(c)})}
 function path(d,x,y,c,t,fill){page.drawSvgPath(d,{x:x*s,y:H-y*s,scale:s,...(fill&&fill!=='none'?{color:col(fill)}:{}),...(c?{borderColor:col(c),borderWidth:t}:{})})}
 function text(value,x,y,sz,c,align='left',mw=Infinity,weight=500){
  const txt=book.chars(value);if(!txt)return 0
  const desired=book.measure(txt),scale=Math.min(sz,mw/Math.max(.0001,desired)),width=desired*scale
  const left=x-(align==='right'||align==='end'?width:align==='center'||align==='middle'?width*.5:0)
  const thick=weight>=790?.032:weight>=680?.022:weight>=600?.011:0
  if(thick)page.pushOperators(pushGraphicsState(),setStrokingColor(col(c)),setLineWidth(thick*scale*s),setLineJoin(LineJoinStyle.Round),setTextRenderingMode(TextRenderingMode.FillAndOutline))
  page.drawText(txt,{x:left*s,y:H-y*s,size:scale*s,font:book.face,color:col(c)})
  if(thick)page.pushOperators(popGraphicsState())
  return width
 }
 function bounds(x,y,w,h){page.pushOperators(pushGraphicsState(),rectangle(x*s,H-(y+h)*s,w*s,h*s),clip(),endPath())}
 const end=()=>page.pushOperators(popGraphicsState())
 function image(img,x,y,a,b){page.drawImage(img,{x:x*s,y:H-(y+b)*s,width:a*s,height:b*s})}
 async function picture(url,x,y,a,b,fit='cover',dx=.5,dy=.5){
   if(!url)return
   if(!book.images.has(url)){
    await defer()
    const raw=rawBytes(url)
    book.images.set(url,await (/^data:image\/png/.test(url)?book.doc.embedPng(raw):book.doc.embedJpg(raw)))
   }
   const img=book.images.get(url),r=(fit==='contain'?Math.min:Math.max)(a/img.width,b/img.height),iw=img.width*r,ih=img.height*r
   bounds(x,y,a,b);image(img,x+(a-iw)*dx,y+(b-ih)*dy,iw,ih);end()
 }
 return {s,W,H,page,text,line,rect,circle,path,bounds,end,image,picture,book}
}
export const printInfo=i=>printCheck({...i,art:i.asset||null})
export function validatePrint(p,list){
 const faults=problems({...p,venue:p.venue||'待定'})
 if(faults.length)return faults
 if(!list.length)return ['请选择印刷物料']
 const errors=[]
 for(const i of list){
  const test=printInfo(i)
  if(test.status!=='ok')errors.push(i.code+' '+test.msg)
  if(i.w<10||i.h<10||Math.max(i.w/i.h,i.h/i.w)>60)errors.push(i.code+' 尺寸不适用')
  if(!i.asset&&!String(i.word||'').trim())errors.push(i.code+' 请填写画面文字')
 }
 return errors
}
export function vectorDesign(g,p,i,left,top){
 const {w,h,bg,out}=compose(p,i),b=i.bleed
 g.rect(left-b,top-b,w+2*b,h+2*b,bg)
 for(const v of out){
   if(v.kind==='ring')g.page.drawCircle({x:(left+v.cx)*g.s,y:g.H-(top+v.cy)*g.s,size:v.r*g.s,borderWidth:v.strokeWidth*g.s,borderColor:col(v.stroke)})
   else if(v.kind==='circle')g.circle(left+v.cx,top+v.cy,v.r,v.fill)
   else if(v.kind==='text')g.text(v.text,left+v.x,top+v.y,v.fontSize,v.fill,v.textAnchor,Infinity,v.fontWeight)
   else g.path(v.d,left,top,v.stroke,v.strokeWidth,v.fill)
 }
}
export async function printPDF(p,i,clean=false){
 const errors=validatePrint(p,[i]);if(errors.length)throw Error(errors[0])
 const b=i.bleed,bw=i.w+2*b,bh=i.h+2*b,ext=clean?0:12,legend=clean?0:12
 const width=bw+ext*2,height=bh+ext*2+legend
 const doc=await startPdf({...p,items:p.items},i.code+' · '+i.name)
 const unit=Math.max(1,Math.ceil(Math.max(width,height)/5000))
 const g=sheet(doc,width,height,unit),s=g.s,x=ext,y=ext
 g.page.setTrimBox((x+b)*s,(ext+legend+b)*s,i.w*s,i.h*s)
 g.page.setBleedBox(x*s,(legend+ext)*s,bw*s,bh*s)
 g.page.setCropBox(0,0,width*s,height*s)
 g.bounds(x,y,bw,bh)
 if(!i.asset)vectorDesign(g,p,i,x+b,y+b)
 else{
  const a=i.asset
  const [sx,sy,sw,sh]=fitCrop({...i,art:a}),w=bw/sw,h=bh/sh,ox=x-sx*w,oy=y-sy*h
  if(a.format==='pdf'){
   const src=await PDFDocument.load(rawBytes(a.raw),{updateMetadata:false}),pdf=src.getPage(0)
   const r=pdf.getCropBox(),pg=await doc.doc.embedPage(pdf,{left:r.x,bottom:r.y,right:r.x+r.width,top:r.y+r.height})
   g.page.drawPage(pg,{x:ox*s,y:g.H-(oy+h)*s,width:w*s,height:h*s})
  }else await g.picture(a.raw||a.url,ox,oy,w,h)
 }
 g.end()
 if(!clean){
  const ink='#242422'
  for(const a of [-1,1])for(const d of [-1,1]){
    const lx=x+b+(a>0?i.w:0),ly=y+b+(d>0?i.h:0)
    g.line(lx+a*(b+1.5),ly,lx+a*(b+7.5),ly,ink,.1)
    g.line(lx,ly+d*(b+1.5),lx,ly+d*(b+7.5),ink,.1)
  }
  const size=Math.min(4,Math.max(2.5,width/55))
  g.text(i.code+'    '+i.name+'    × '+i.qty,4,height-legend+3,size,ink,'left',width-8,640)
  g.text(i.material+'    '+i.w+' × '+i.h+' mm    出血 '+b+' mm',4,height-3,size*.88,ink,'left',width-8)
  if(unit>1)g.text('原尺寸输出    页面单位 × '+unit,14,7,3.8,ink)
 }
 return doc.save()
}
export const sizes=list=>csv([['物料编号','物料名称','宽mm','高mm','出血mm','材质','数量','点位编号','位置'],...list.map(i=>[i.code,i.name,i.w,i.h,i.bleed,i.material,i.qty,i.id,i.place])])
export const zipFiles=files=>zipSync(Object.fromEntries(Object.entries(files).map(([k,b])=>[k,[typeof b==='string'?strToU8(b):b,{level:/\.(?:mp4|webm|jpg|png|pdf|zip)$/i.test(k)?0:3}]])),{level:2})
export async function makePrint(p,{list=p.items.filter(i=>i.print),raw=false,progress=()=>{},signal}={}){
 const errors=validatePrint(p,list);if(errors.length)throw Error(errors[0])
 const files={},rows=[['文件名','点位','位置','宽mm','高mm','出血mm','材质','数量','最低每英寸像素','画面']]
 for(const [j,i] of list.entries()){
  signal?.throwIfAborted()
  progress((raw?'整理原稿':'印刷出件')+' · '+i.code,j/list.length)
  const file=raw&&i.asset?rawBytes(i.asset.raw||i.asset.url):await printPDF(p,i,raw)
  const name=i.code+'.'+(raw&&i.asset?i.asset.format:'pdf')
  files[name]=file
  const t=printInfo(i)
  rows.push([name,i.id,i.place,i.w,i.h,i.bleed,i.material,i.qty,t.dpi||'矢量',t.loss>.045?'裁边已确认':'满版'])
  await defer()
 }
 if(raw)files['尺寸表.csv']=sizes(list)
 else files['出件表.csv']=csv(rows)
 return zipFiles(files)
}
