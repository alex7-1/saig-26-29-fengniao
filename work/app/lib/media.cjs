'use strict'
const sharp=require('sharp')
const {fs,path,createCanvas,loadImage,canvasPainter,artView,PDFDocument}=require('./drawing.cjs')
const {themes,clamp,exhibition,market,signature,visualKey,footprint}=require('../shared/design.cjs')
const root=path.join(__dirname,'..','res')
const memo=new Map()
function read(n){if(!/^(?:hall|court)(?:-final)?$|^site-[12]$/.test(n))throw Error('资源不存在')
 if(!memo.has(n))memo.set(n,fs.readFileSync(path.join(root,n+'.png')))
 return memo.get(n)}
const invalid=msg=>{throw Object.assign(Error(msg),{status:422})}
const isPdf=bytes=>bytes.subarray(0,5).toString()==='%PDF-'
function sniff(b){return b[0]===137&&b[1]===80?'image/png':isPdf(b)?'application/pdf':'image/jpeg'}
async function picture(raw,kind){
 try{
   if(raw.length>48*1024*1024||raw.length<64)invalid('文件应小于 48 兆')
   if(isPdf(raw))return await pdfPreview(raw,kind)
   let img=sharp(raw,{limitInputPixels:80000000,failOn:'error'})
   const meta=await img.metadata()
   if(!['png','jpeg','webp','avif','heif'].includes(meta.format)||meta.pages>1||meta.width<12||meta.height<12||Math.max(meta.width/meta.height,meta.height/meta.width)>60)invalid('请选择一张清晰的静态图片')
   const dims=meta.autoOrient||meta
   const preview=await img.clone().rotate().resize(2000,2000,{fit:'inside',withoutEnlargement:true}).flatten({background:'white'}).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()
   const out=kind==='art'?await img.rotate().png({compressionLevel:4}).toBuffer():preview
   if(out.length>130000000)invalid('图片过大，请减小尺寸')
   return {raw:out,preview,meta:{width:dims.width,height:dims.height,format:kind==='art'?'png':'jpg',vector:false}}
 }catch(e){if(e.status)throw e;invalid('无法读取文件，请用清晰的图片或单页文档')}
}
async function pdfPreview(raw,kind){
 if(!['art','floor','ref'].includes(kind))invalid('请上传照片')
 const lib=await import('pdfjs-dist/legacy/build/pdf.mjs')
 let doc
 try{
  doc=await lib.getDocument({data:new Uint8Array(raw),isEvalSupported:false,useSystemFonts:false,disableFontFace:true,disableAutoFetch:true,maxImageSize:80000000,stopAtErrors:true}).promise
  if(doc.numPages!==1)invalid('请将每张设计单独存成一页')
  const pg=await doc.getPage(1)
  if(kind==='art'&&pg.rotate!==0)invalid('请按正确方向另存设计稿')
  if(kind==='art'&&(await pg.getAnnotations()).some(a=>['Widget','FreeText','Stamp','Ink'].includes(a.subtype)))invalid('请合并批注和表单后再导入')
  const base=pg.getViewport({scale:1}),v=pg.getViewport({scale:1800/Math.max(base.width,base.height)})
  if(!Number.isFinite(v.width)||Math.min(v.width,v.height)<25)invalid('页面比例不适用')
  const cv=createCanvas(Math.ceil(v.width),Math.ceil(v.height))
  await pg.render({canvasContext:cv.getContext('2d'),viewport:v}).promise
  const preview=cv.toBuffer('image/jpeg',96)
  const ops=await pg.getOperatorList()
  const stack=[],con=lib.OPS
  let m=[1,0,0,1,0,0],ppi=Infinity
  function push(matrix){stack.push(m);if(matrix)m=lib.Util.transform(m,matrix)}
  for(let n=0;n<ops.fnArray.length;n++){
   const k=ops.fnArray[n],a=ops.argsArray[n]||[]
   if(k===con.save)push()
   if(k===con.paintFormXObjectBegin)push(a[0])
   if(k===con.restore||k===con.paintFormXObjectEnd)m=stack.pop()||m
   if(k===con.transform)m=lib.Util.transform(m,a)
   if([con.paintImageXObject,con.paintInlineImageXObject,con.paintImageMaskXObject,con.paintImageXObjectRepeat].includes(k)){
     const w=Number(a[0]?.width||a[1]),h=Number(a[0]?.height||a[2])
     if(!w||!h||k===con.paintImageXObjectRepeat)invalid('稿件含特殊图层，请合并后导入')
     ppi=Math.min(ppi,w/Math.hypot(m[0],m[1])*72,h/Math.hypot(m[2],m[3])*72)
   }
  }
  const vector=ppi===Infinity,scale=vector?1:ppi/72
  const pdf=await PDFDocument.load(raw,{updateMetadata:false}),page=pdf.getPage(0)
  if(!page.node.Contents())invalid('页面没有可印内容')
  const box=page.getCropBox()
  return {raw:kind==='art'?raw:preview,preview,meta:{format:kind==='art'?'pdf':'jpg',width:box.width*scale,height:box.height*scale,vector}}
 }catch(e){if(e.status)throw e;invalid('请用未加密、字体已嵌入的单页文档')}
 finally{if(doc)await doc.destroy()}
}
function sticker(ctx,w,h,caption){
 const sz=Math.max(11,Math.floor(Math.min(w,h)*.029))
 ctx.font=sz+'px Hui'
 const pw=ctx.measureText(caption).width+sz*1.35
 ctx.fillStyle='rgba(20,19,17,.84)';ctx.fillRect(0,h-sz*1.94,pw,sz*1.94)
 ctx.fillStyle='#FFFFFF';ctx.textAlign='left';ctx.textBaseline='alphabetic'
 ctx.fillText(caption,sz*.64,h-sz*.6)
}
async function label(raw,caption,maxW=2000){
 const img=await loadImage(raw)
 const sc=Math.min(maxW/img.width,1)
 const cv=createCanvas(Math.round(img.width*sc),Math.round(img.height*sc))
 const ctx=cv.getContext('2d')
 ctx.drawImage(img,0,0,cv.width,cv.height);sticker(ctx,cv.width,cv.height,caption)
 return cv.toBuffer('image/jpeg',94)
}
function sampleKey(p){return p.origin==='hall'||p.origin==='court'?p.origin:null}
function sceneOriginal(p){
 const k=sampleKey(p)
 return !!k&&visualKey(p)===visualKey(k==='hall'?exhibition():market())
}
const cropMap={
 hall:[[550,351,630,269],[537,564,652,82],[45,559,350,240],[114,327,179,311],[1460,346,180,469],[300,462,265,185],[1191,410,111,245],[1292,392,133,271]],
 court:[[661,482,540,268],[29,675,319,254],[1475,562,184,354],[553,599,129,169],[423,505,160,262],[269,474,178,327],[0,397,339,421],[1312,504,101,247],[1341,487,110,282],[1411,439,261,380],[118,487,169,100],[1420,515,112,83],[655,607,272,151]]
}
async function pointView(p,i,assets,mark=true){
 if(i.ref)return assets.preview(i.ref.id)
 const key=sampleKey(p),orig=key==='hall'?exhibition():market(),j=orig.items.findIndex(r=>r.id===i.id)
 if(key&&j>=0&&signature(p,i)===signature(orig,orig.items[j])){
   const [left,top,width,height]=cropMap[key][j]
   let section=await sharp(read(key+'-final')).extract({left,top,width,height}).resize({width:Math.max(width,430),height:1200,fit:'inside'}).jpeg({quality:96}).toBuffer()
   return mark?label(section,'效果示意 · 人工智能生成'):section
 }
 if(!i.print&&!i.art){
   const cv=createCanvas(850,630),ct=cv.getContext('2d'),g=canvasPainter(ct)
   g.rect(0,0,850,630,'#F4F1E9');g.rect(56,60,8,90,themes[p.theme].main)
   g.text(i.name,85,118,46,'#272621','left',680)
   drawObject(ct,p,i,null,425,512,550,300,0)
   g.text(i.w+' × '+i.h+' 毫米',775,582,26,'#474540','right',640)
   sticker(ct,850,630,'效果示意')
   return cv.toBuffer('image/jpeg',95)
 }
 const cv=await artView(p,i,assets,1024)
 if(mark)sticker(cv.getContext('2d'),cv.width,cv.height,'效果示意')
 return cv.toBuffer('image/jpeg',95)
}
function drawObject(ctx,p,i,art,x,y,w,h,skew=0){
 const th=themes[p.theme],g=canvasPainter(ctx)
 ctx.save()
 ctx.translate(x,y)
 ctx.save()
 const a=Math.max(2,Math.min(w*.24,h*.135))
 ctx.scale(Math.max(w*.83,2),a)
 const shade=ctx.createRadialGradient(.1,0,.06,.1,0,1.06)
 shade.addColorStop(0,'rgba(28,15,7,.54)');shade.addColorStop(.58,'rgba(32,18,8,.34)');shade.addColorStop(1,'rgba(25,15,5,0)')
 ctx.fillStyle=shade;ctx.fillRect(-1.1,-1.2,2.4,2.4);ctx.restore()
 if(i.kind==='booth'){
  const a=skew>0?-1:1,depth=Math.abs(skew)*w*.36
  for(const z of [-1,1]){
    g.rect(z*w*.49-w*.009,-h*.78,w*.018,h*.78,'#C6B799')
    g.rect(z*w*.448-w*.008+depth*a,-h*.73,w*.016,h*.64,'#988866')
  }
  const roof=ctx.createLinearGradient(-w*.51,0,w*.51,0)
  roof.addColorStop(0,'#E5CFA3');roof.addColorStop(.5,'#FFF9E5');roof.addColorStop(1,'#EAD7B8')
  g.poly([[-w*.55,-h*.77],[a*depth*.7,-h],[w*.55,-h*.77]],roof)
  g.poly([[a*w*.55,-h*.77],[a*(w*.55+depth),-h*.728],[a*depth*.7,-h]],'#B7A57F')
  g.poly([[a*w*.55,-h*.77],[a*(w*.55+depth),-h*.728],[a*(w*.55+depth),-h*.654],[a*w*.55,-h*.686]],th.ink)
  for(let t=0;t<12;t++){
    const x=-w*.55+t*w*1.1/12,c=t%2?th.main:th.paper
    g.rect(x,-h*.77,w*.092,h*.075,c);g.oval(x+w*.046,-h*.695,w*.046,h*.021,c)
    if(t%2)g.line(x,-h*.77,a*depth*.7,-h,'#E2CCA3',.9)
  }
  g.rect(-w*.47,-h*.355,w*.94,h*.355,'#DFC294')
  for(let j=0;j<20;j++){
    const l=w*((j+.5)/20-.5)*.922,top=-h*(.391+.042*Math.sin(j*17))
    g.rect(l-w*.023,top,w*.046,-h*.355-top,'#875A2F')
    for(let k=0;k<4;k++){
      const yy=top-h*(.03+.046*Math.abs(Math.sin(j+k*12)))
      g.line(l,top,l+w*.026*(k-2),yy,'#60662F',Math.max(1,w*.006))
      g.oval(l+w*.026*(k-2),yy,w*.017,w*.023,['#FADE95','#F0A658','#7E9545','#FFF5CE'][(j+k)%4])
    }
  }
  g.rect(-w*.45,-h*.31,w*.90,h*.25,th.main)
  g.text(i.word,0,-h*.143,h*.099,th.paper,'center',w*.80)
 }else if(i.kind==='stage'){
  g.poly([[-w*.5,0],[w*.5,0],[w*.46,-h*.71],[-w*.46,-h*.71]],th.main)
  g.rect(-w*.5,-h*.38,w,h*.38,th.ink)
  g.rect(-w*.5,-h*.38,w,h*.04,th.sun)
 }else if(i.kind==='flower'){
  for(let n=-3;n<=3;n++)g.oval(n*w*.09,-h*.5-Math.sin(n)*h*.19,w*.1,w*.18,n%2?th.sun:th.main,n*12)
  g.rect(-w*.27,-h*.4,w*.54,h*.4,'#BA7B3D')
 }else{
  const side=Math.min(w*.16,Math.max(3,Math.abs(skew)*w*.15))
  const d=skew>0?-1:1,edge=d*w/2
  g.poly([[edge,0],[edge+d*side,-side*.37],[edge+d*side,-h+side*.34],[edge,-h]],th.ink)
  ctx.transform(1,skew*.032,0,1,0,0)
  if(art)ctx.drawImage(art,-w*.5,-h,w,h)
  else g.rect(-w*.5,-h,w,h,th.main)
  const grad=ctx.createLinearGradient(-w*.5,0,w*.5,-h)
  grad.addColorStop(0,'rgba(24,7,5,.17)');grad.addColorStop(.55,'rgba(30,14,4,.03)');grad.addColorStop(1,'rgba(255,230,174,.15)')
  ctx.fillStyle=grad;ctx.fillRect(-w*.5,-h,w,h)
  if(!['desk','main'].includes(i.kind))g.rect(-w*.555,-Math.max(h*.018,2),w*1.11,Math.max(h*.018,2),'#342620')
 }
 ctx.restore()
}
const originBytes=(p,assets)=>p.photo==='hall'||p.photo==='court'?read(p.photo):p.photo?assets.preview(p.photo):null
async function render(p,assets,options={}){
 const pic=originBytes(p,assets),preset=sceneOriginal(p)
 if(options.base&&pic)return p.photo==='hall'||p.photo==='court'?label(pic,'虚构场地 · 人工智能生成'):pic
 if(!options.local&&p.scene?.id&&p.scene.key===visualKey(p))return label(assets.preview(p.scene.id),'概念示意 · 人工智能生成')
 if(!options.local&&preset)return label(read(p.origin+'-final'),'效果示意 · 人工智能生成')
 const img=pic?await loadImage(pic):null
 const W=1920,H=img?clamp(Math.round(W*img.height/img.width),680,2600):1080
 const cv=createCanvas(W,H),ctx=cv.getContext('2d')
 if(img){
  const r=Math.max(W/img.width,H/img.height)
  ctx.drawImage(img,(W-img.width*r)/2,(H-img.height*r)/2,img.width*r,img.height*r)
 }else{
   const grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#BDBBB4');grad.addColorStop(.60,'#FFFAEC');grad.addColorStop(.61,'#C5BFB3');grad.addColorStop(1,'#E8E4DA')
   ctx.fillStyle=grad;ctx.fillRect(0,0,W,H)
   for(let j=0;j<20;j++){ctx.strokeStyle='#00000009';ctx.beginPath();ctx.moveTo(j*100,0);ctx.lineTo(j*100,.60*H);ctx.stroke()}
 }
 const {base,span,center,zoom}=p.view
 const s0=span/100*W/p.width,eye=clamp(s0*2100,H*.13,H*.25)
 const sorted=p.items.slice().sort((a,b)=>a.y-b.y)
 for(const i of sorted){
   const t=i.y/p.depth
   const k=1/(1-clamp(t*.61*zoom,-.2,.83)),s=s0*k
   const x=W*center/100+(i.x-p.width/2)*s
   const y=H*base/100+eye*(k-1)
   const w=i.w*s*(i.rot===90&&i.kind!=='booth'?.66:1),h=(i.kind==='stage'?480:i.h)*s
   if(x+w*.6<0||x-w*.6>W||y-h>H)continue
   const art=i.print||i.art?await artView(p,i,assets,clamp(Math.ceil(Math.max(w,h)*1.25),200,1900)):null
   drawObject(ctx,p,i,art,x,y,w,h,(x-W/2)/(W/2))
 }
 const synthetic=['hall','court'].includes(p.photo)
 if(!synthetic&&pic)ctx.translate(0,-Math.max(23,H*.058))
 sticker(ctx,W,H,'效果示意'+(synthetic?' · 人工智能生成底图':'')+'    /    尺寸以点位图为准')
 return cv.toBuffer('image/jpeg',95)
}
module.exports={picture,read,sniff,pointView,originBytes,render,label,sceneOriginal,sticker}
