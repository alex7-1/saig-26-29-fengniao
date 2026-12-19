'use strict'
const {fresh,sheet,artwork,PDFDocument}=require('./drawing.cjs')
const {pushGraphicsState,popGraphicsState,rectangle,clip,endPath}=require('pdf-lib')
const {printCheck,fitCrop,problems}=require('../shared/design.cjs')
const {zipSync,strToU8}=require('fflate')
const {unparse}=require('papaparse')
const csv=rows=>Buffer.from('\ufeff'+unparse(rows,{escapeFormulae:/^[=+@\t\r-]/,newline:'\r\n'}),'utf8')
function sizes(p){
 const rows=p.items.filter(i=>i.print)
 return csv([['物料编号','物料名称','宽mm','高mm','出血mm','材质','数量','点位编号','位置'],...rows.map(i=>[i.code,i.name,i.w,i.h,i.bleed,i.material,i.qty,i.id,i.place])])
}
const denied=msg=>{throw Object.assign(Error(msg),{status:422})}
function validate(p,selected){
 const faults=problems(p)
 if(faults.length)denied(faults[0])
 if(!selected.length)denied('请先选印刷物料')
 for(const i of selected){
   const test=printCheck(i)
   if(test.status!=='ok')denied(i.code+' '+test.msg)
   if(i.w<10||i.h<10||Math.max(i.w/i.h,i.h/i.w)>60)denied(i.code+' 尺寸不适用')
 }
}
async function marked(p,i,assets,original=false){
 validate(p,[i])
 const b=i.bleed,bw=i.w+2*b,bh=i.h+2*b
 const extra=original?0:12,legend=original?0:12
 const W=bw+2*extra,H=bh+extra*2+legend
 const userUnit=Math.max(1,Math.ceil(Math.max(W,H)/5000))
 const book=await fresh(i.code+' '+i.name)
 const g=sheet(book,W,H,userUnit),pg=g.page,s=g.s
 const ox=extra,oy=extra
 if(!original){
   pg.setTrimBox((ox+b)*s,(extra+b+legend)*s,i.w*s,i.h*s)
   pg.setBleedBox(ox*s,(extra+legend)*s,bw*s,bh*s)
   pg.setCropBox(0,0,W*s,H*s)
 }
 if(!i.art)artwork(g,p,i,ox,oy,bw,bh)
 else{
   const a=i.art
   const raw=assets.raw(a.id)
   const [sx,sy,sw,sh]=fitCrop(i)
   const w=bw/sw,h=bh/sh,x=ox-sx*w,y=oy-sy*h
   pg.pushOperators(pushGraphicsState(),rectangle(ox*s,g.H-(oy+bh)*s,bw*s,bh*s),clip(),endPath())
   if(a.format==='pdf'){
     const src=await PDFDocument.load(raw,{updateMetadata:false}),source=src.getPage(0)
     const box=source.getCropBox()
     const art=await book.doc.embedPage(source,{left:box.x,bottom:box.y,right:box.x+box.width,top:box.y+box.height})
     pg.drawPage(art,{x:x*s,y:g.H-(y+h)*s,width:w*s,height:h*s})
   }else{
     let art=a.format==='png'?await book.doc.embedPng(raw):await book.doc.embedJpg(raw)
     g.image(art,x,y,w,h)
   }
   pg.pushOperators(popGraphicsState())
 }
 if(!original){
   const ink='#161616',hair=.10
   for(const dx of [-1,1])for(const dy of [-1,1]){
     const x=ox+b+(dx>0?i.w:0),y=oy+b+(dy>0?i.h:0)
     g.line(x+dx*(b+1.5),y,x+dx*(b+7.5),y,ink,hair)
     g.line(x,y+dy*(b+1.5),x,y+dy*(b+7.5),ink,hair)
   }
   const size=Math.min(4,Math.max(2.5,W/55))
   g.text(i.code+'   '+i.name+'   × '+i.qty,4,H-legend+3,size,ink,'left',W-8)
   g.text(i.material+'    '+i.w+' × '+i.h+' mm    出血 '+b+' mm',4,H-3,Math.min(3.4,size),ink,'left',W-8)
   if(userUnit>1)g.text('原大输出    页面单位 × '+userUnit,14,7,3.8,ink)
 }
 return Buffer.from(await book.doc.save({useObjectStreams:false}))
}
async function bundle(p,assets,codes=null,raw=false){
 const selected=p.items.filter(i=>i.print&&(!codes||codes.includes(i.code)))
 validate(p,selected)
 const files={},records=[]
 let bytes=0
 for(const i of selected){
    const source=raw&&i.art
    const out=source?assets.raw(i.art.id):await marked(p,i,assets,raw)
    bytes+=out.length
    if(bytes>350*1024*1024)denied('文件较大，请分批出件')
    files[i.code+(source&&!i.art.vector&&i.art.format==='png'?'.png':'.pdf')]=out
    const c=printCheck(i)
    records.push([i.code+'.pdf',i.id,i.place,i.w,i.h,i.bleed,i.material,i.qty,c.dpi||'矢量',c.loss>.045?'已确认居中或定位裁切':'满版'])
 }
 if(raw)files['尺寸表.csv']=sizes({...p,items:selected})
 else files['出件表.csv']=csv([['文件名','点位','位置','宽mm','高mm','出血mm','材质','数量','最低每英寸像素','画面'],...records])
 return Buffer.from(zipSync(files,{level:1}))
}
module.exports={csv,sizes,marked,bundle}
