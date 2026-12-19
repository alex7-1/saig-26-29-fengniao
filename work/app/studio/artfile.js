import {ctx,load,dataOf} from './canvas'
import {fname} from './model'
import {printCheck} from '../shared/design.cjs'
export const info=i=>printCheck({...i,art:i.asset||null})
export const types='.pdf,.jpg,.jpeg,.png,.webp'
export const isAsset=x=>typeof x==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]/.test(x)
export const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')
const invalid=m=>{throw Error(m)}
export async function readArt(file){
 if(!file.size||file.size>48*1024*1024)invalid('请选择小于 48 兆的稿件')
 const bytes=await file.arrayBuffer(),a=new Uint8Array(bytes),id=await hash(bytes)
 const basic={id,name:fname(file.name),cx:.5,cy:.5,approved:false}
 if(a[0]===37&&a[1]===80&&a[2]===68&&a[3]===70){
  const pdf=await import('pdfjs-dist/build/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc=new URL(__RESOURCES__.worker,location.href).href
  const task=pdf.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false,useSystemFonts:true,enableXfa:false,verbosity:0})
  try{
   const doc=await task.promise
   if(doc.numPages!==1)invalid('每件画稿须为单页')
   const first=await doc.getPage(1)
   if(first.rotate%360)invalid('请在原稿中转正页面再导入')
   const orig=first.getViewport({scale:1}),edge=Math.max(orig.width,orig.height)
   const size=first.getViewport({scale:1960/edge})
   const g=ctx(size.width,size.height)
   await first.render({canvasContext:g,viewport:size,background:'#fff'}).promise
   const ops=await first.getOperatorList()
   let raster=0,vector=0
   for(const [j,t] of ops.fnArray.entries()){
    if([pdf.OPS.paintImageXObject,pdf.OPS.paintInlineImageXObject].includes(t)){
     const args=ops.argsArray[j],a=args[0],x=Number(args[1]||a?.width),y=Number(args[2]||a?.height)
     raster=Math.max(raster,x*y||0)
    }
    if([pdf.OPS.showText,pdf.OPS.constructPath].includes(t))vector++
   }
   const pix=raster&&vector<3?Math.sqrt(raster/(orig.width*orig.height)):0
   return {...basic,format:'pdf',vector:!pix,mixed:!!raster&&!!vector,width:pix?Math.round(pix*orig.width):orig.width,height:pix?Math.round(pix*orig.height):orig.height,raw:await dataOf(new Blob([bytes],{type:'application/pdf'})),url:g.canvas.toDataURL('image/jpeg',.97)}
  }finally{await task.destroy()}
 }
 const kind=a[0]===137&&a[1]===80?'png':a[0]===255&&a[1]===216?'jpg':a[0]===82&&a[1]===73?'webp':''
 if(!kind)invalid('支持单页 PDF、照片和透明底图片')
 const im=await createImageBitmap(file).catch(()=>invalid('文件无法读取'))
 const width=im.width,height=im.height
 if(width*height>130000000){im.close();invalid('图片过大，请改用矢量稿')}
 const r=Math.min(1,2050/Math.max(width,height)),g=ctx(width*r,height*r)
 g.fillStyle='#fff';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.drawImage(im,0,0,g.canvas.width,g.canvas.height)
 let raw
 if(kind==='webp'){const full=ctx(width,height);full.fillStyle='#fff';full.fillRect(0,0,width,height);full.drawImage(im,0,0);raw=full.canvas.toDataURL('image/png')}
 else raw=await dataOf(new Blob([bytes],{type:'image/'+(kind==='jpg'?'jpeg':'png')}))
 im.close()
 return {...basic,format:kind==='jpg'?'jpg':'png',vector:false,width,height,raw,url:g.canvas.toDataURL('image/jpeg',.972)}
}
export async function multiArt(p,files,progress){
 const codes=new Map(p.items.filter(i=>i.print).map(i=>[i.code.toLowerCase(),i]))
 const matches=new Map(),output=new Map(),issues=[]
 for(const file of files){
  const label=file.name.replace(/\.[^.]+$/,'').trim().toLowerCase()
  if(!codes.has(label)){issues.push(fname(file.name)+' 没有匹配编号');continue}
  if(matches.has(label)){matches.set(label,null);issues.push(codes.get(label).code+' 稿件重名');continue}
  matches.set(label,file)
 }
 if(!matches.size)throw Error(issues[0]||'请按物料编号命名')
 let j=0
 for(const [code,f] of matches){
  if(!f)continue
  progress('读入稿件 '+(++j)+' / '+matches.size)
  try{const a=await readArt(f);output.set(codes.get(code).id,a)}catch(e){issues.push(codes.get(code).code+' '+e.message)}
 }
 return {items:p.items.map(i=>{const a=output.get(i.id);return !a||i.asset?.id===a.id?i:{...i,needsFile:false,asset:a}}),issues,count:output.size}
}
