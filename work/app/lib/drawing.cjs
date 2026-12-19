'use strict'
const fs=require('node:fs'),path=require('node:path')
const {createCanvas,GlobalFonts,loadImage:readBitmap}=require('@napi-rs/canvas')
// Some PNG provenance records contain XML. Decode the bitmap separately for canvas.
async function loadImage(bytes){
 const parsed=await require('sharp')(bytes,{limitInputPixels:80000000}).png().toBuffer()
 return readBitmap(parsed)
}
const {PDFDocument,rgb,PDFName,PDFNumber,degrees}=require('pdf-lib')
const fontkit=require('@pdf-lib/fontkit')
const {themes,clamp,fitCrop}=require('../shared/design.cjs')
const fontPath=path.join(__dirname,'..','fonts','Hui.ttf')
const bytes=fs.readFileSync(fontPath)
GlobalFonts.registerFromPath(fontPath,'Hui')
const point=72/25.4
const col=h=>rgb(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255)
const fresh=async title=>{
  let doc=await PDFDocument.create()
  doc.setCreator('蜂鸟布场');doc.setProducer('蜂鸟布场');doc.setTitle(title)
  doc.registerFontkit(fontkit)
  const font=await doc.embedFont(bytes,{subset:true})
  return {doc,font}
}
function sheet(book,w,h,u=1){
 const s=point/u,W=w*s,H=h*s
 const page=book.doc.addPage([W,H])
 if(u>1)page.node.set(PDFName.of('UserUnit'),PDFNumber.of(u))
 function text(str,x,y,size,c='#211F1D',align='left',mw=Infinity,bold=false){
   let val=String(str??'').replace(/[\u0000-\u001f]/g,' ')
   if(!val)return
   const wid=book.font.widthOfTextAtSize(val,size*s)/s
   const d=wid>mw?mw/wid:1
   let dx=align==='center'?wid*d/2:align==='right'?wid*d:0
   const opt={x:(x-dx)*s,y:H-y*s,size:size*s*d,font:book.font,color:col(c)}
   page.drawText(val,opt)
   return wid*d
 }
 function rect(x,y,width,height,c){page.drawRectangle({x:x*s,y:H-(y+height)*s,width:width*s,height:height*s,color:col(c)})}
 function line(x,y,xx,yy,c,width=.25){
  page.drawLine({start:{x:x*s,y:H-y*s},end:{x:xx*s,y:H-yy*s},color:col(c),thickness:width*s})
 }
 function oval(x,y,rx,ry,c,angle=0){page.drawEllipse({x:x*s,y:H-y*s,xScale:rx*s,yScale:ry*s,rotate:degrees(-angle),color:col(c)})}
 function poly(pts,c){if(pts.length<2)return;page.drawSvgPath('M'+pts.map(([x,y])=>x.toFixed(5)+' '+y.toFixed(5)).join(' L')+' Z',{x:0,y:H,scale:s,color:col(c)})}
 function image(im,x,y,w0,h0){page.drawImage(im,{x:x*s,y:H-(y+h0)*s,width:w0*s,height:h0*s})}
 return {book,page,s,w,h,H,text,rect,line,oval,poly,image,measure:(t,size)=>book.font.widthOfTextAtSize(t,size*s)/s}
}
function canvasPainter(ctx,scale=1){
 const text=(val,x,y,size,c='#211F1D',align='left',mw=Infinity,bold=false)=>{
   val=String(val||'');if(!val)return
   ctx.font=size*scale+'px Hui';ctx.fillStyle=c;ctx.textAlign=align;ctx.textBaseline='alphabetic'
   const wid=ctx.measureText(val).width/scale
   if(mw<wid)ctx.font=size*scale*mw/wid+'px Hui'
   ctx.fillText(val,x*scale,y*scale)
   if(bold){ctx.lineWidth=Math.min(size,size*mw/wid)*scale*.018;ctx.strokeStyle=c;ctx.strokeText(val,x*scale,y*scale)}
 }
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x*scale,y*scale,w*scale,h*scale)}
 const oval=(x,y,w,h,c,a=0)=>{ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x*scale,y*scale,w*scale,h*scale,a*Math.PI/180,0,Math.PI*2);ctx.fill()}
 const line=(x,y,xx,yy,c,width=.25)=>{ctx.strokeStyle=c;ctx.lineWidth=width*scale;ctx.beginPath();ctx.moveTo(x*scale,y*scale);ctx.lineTo(xx*scale,yy*scale);ctx.stroke()}
 const poly=(ps,c)=>{ctx.beginPath();ps.forEach(([x,y],j)=>ctx[j?'lineTo':'moveTo'](x*scale,y*scale));ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 return {rect,oval,line,text,poly}
}
function artwork(g,p,i,left,top,w,h){
 const th=themes[p.theme],u=Math.min(w,h),wide=w/h>1.45,tall=h/w>1.44
 if(i.master&&require('./stationery.cjs').stationery(g,p,i,left,top,w,h,th))return
 const variant=i.ink%3,bg=[th.main,th.paper,th.sun][variant],ink=[th.paper,th.main,th.ink][variant]
 const accent=variant===1?th.sun:variant===2?th.paper:th.sun
 const ble=Math.min(i.bleed||0,u*.09)
 const X=x=>left+x*w,Y=y=>top+y*h
 const tx=(v,x,y,sz,c=ink,align='left',lim=1,b=false)=>g.text(v,X(x),Y(y),sz*u,c,align,w*lim,b)
 const line=(x,y,xx,yy,c,t)=>g.line(X(x),Y(y),X(xx),Y(yy),c,u*t)
 const dot=(x,y,r,c)=>g.oval(X(x),Y(y),r*u,r*u,c)
 const pad=Math.max(.06,ble/w+u*.036/w),py=Math.max(.055,ble/h+u*.04/h)
 const idx=parseInt(i.id.replace(/\D/g,''),10)||1
 g.rect(left,top,w,h,bg)
 if(th.shape==='river'){
   const shift=(idx%4)*.5
   function wave(k,t){
    const base=wide?.753:tall?.75:.735
    return base+.068*Math.sin(6.5*t+shift+.4*k)+.055*Math.cos(3.9*t+2.7+.3*k)-.18*Math.pow(t,6)+k*.055
   }
   for(let k=0;k<6;k++){
     let pts=[]
     for(let m=0;m<=104;m++){const t=m/104;pts.push([X(t),Y(wave(k,t))])}
     g.poly([...pts,[X(1),Y(1)],[X(0),Y(1)]],[accent,bg,ink,bg,ink,variant===0?th.ink:th.main][k])
   }
   const bx1=X(.63),bx2=X(.90),by=Y(.572),rh=Math.min(w*.105,h*(wide?.137:.16))
   g.oval(bx2-rh*.48,by-rh*.81,rh*.32,rh*.32,accent)
   const start=bx1-rh*.15,span=bx2-start
   g.line(start,by,bx2,by,ink,.006*u)
   for(let j=0;j<=12;j++){
     let x=start+span*j/12,r=by-rh*(.04+Math.pow(Math.sin(j/12*Math.PI),2)*.49)
     if(j){let l=x-span/12,q=by-rh*(.04+Math.pow(Math.sin((j-1)/12*Math.PI),2)*.49)
       g.line(l,q,x,r,ink,.0042*u);g.line(l,by,x,r,ink,.003*u)}
     g.line(x,by,x,r,ink,.003*u)
   }
   for(let j=1;j<=3;j++)g.line(start+span*j/4,by,start+span*j/4,by+rh*.14,ink,.009*u)
 }else if(th.shape==='bloom'){
   function flower(x,y,r,fill,center){
     let a=idx*.14
     const cx=X(x),cy=Y(y),s=r*u
     for(let k=0;k<13;k++){const b=a+k*Math.PI*2/13;g.oval(cx+s*.61*Math.cos(b),cy+s*.61*Math.sin(b),s*.39,s*.128,fill,b*180/Math.PI)}
     g.oval(cx,cy,s*.27,s*.27,center)
   }
   const fx=wide?.83:.68,fy=wide?.49:.71,R=wide?.267:.246
   line(fx,fy,fx-.04,1,ink,.015)
   g.oval(X(fx-.11*u/w),Y(fy+.256*u/h),u*.11,u*.04,ink,31)
   flower(fx,fy,R,ink,accent);flower(.21,.81,.115,accent,ink)
   flower(.417,.70,.065,ink,accent)
 }else{
   const a=wide?.8:.69,b=wide?.5:.704
   dot(a,b,.203,accent)
   for(let j=0;j<14;j++){
    const r=(.13+j*.011)*u
    for(let k=0;k<40;k++){
      const pt=z=>[X(a)+r*Math.cos(z/40*Math.PI),Y(b)-r*Math.sin(z/40*Math.PI)]
      g.line(...pt(k),...pt(k+1),j<9?bg:ink,.002*u)
    }
    for(let t of [1,-1])g.line(X(a)+t*r,Y(b),X(a)+t*r,Y(1),ink,.002*u)
   }
 }
 const title=i.word||p.title
 const guide=i.kind==='guide'
 const center=['main','guide','desk','photo','welcome'].includes(i.kind)&&!(th.shape==='bloom'&&wide)
 const textX=center?.5:pad
 if(guide){
   tx(title,.5,.288,.244,ink,'center',.81,true)
   const arrow=[[.5,.345],[.701,.345+.20*w/h],[.65,.345+.25*w/h],[.535,.345+.139*w/h],[.535,.345+.45*w/h],[.465,.345+.45*w/h],[.465,.345+.139*w/h],[.35,.345+.25*w/h],[.299,.345+.20*w/h]]
   g.poly(arrow.map(([x,y])=>[X(x),Y(y)]),variant===0?ink:th.main)
 }else if(tall&&title.length===4&&i.kind!=='flag'){
   tx(title.slice(0,2),pad,.30,.264,ink,'left',.73,true)
   tx(title.slice(2),pad,.30+.285*w/h,.264,ink,'left',.73,true)
 }else{
   const sz=wide?.237:tall?.20:.172,lim=th.shape==='bloom'&&wide?.57:1-2*pad
   tx(title,textX,wide?.415:.378,sz,ink,center?'center':'left',lim,true)
 }
 if(!guide&&u>30){
   const small=u<98?.040:.033
   const cap=title===p.title?'武汉   /   '+p.kind:p.title
   tx(cap,pad,py+small*u/h,small,ink,'left',.60)
   tx(String(i.code),1-pad,py+small*u/h,small,ink,'right',.25)
   line(pad,py+(small+.031)*u/h,1-pad,py+(small+.031)*u/h,ink,.0019)
   if(p.eventDate)tx(p.eventDate.replaceAll('-','.'),pad,.598,wide?.057:.044,ink,'left',.44)
 }
}
function canvasArt(p,i,max=1000,bleed=true){
 const b=bleed?i.bleed:0,w=i.w+2*b,h=i.h+2*b
 const s=max/Math.max(w,h),cv=createCanvas(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)))
 const ctx=cv.getContext('2d');ctx.scale(cv.width/w,cv.height/h)
 artwork(canvasPainter(ctx),p,i,0,0,w,h)
 return cv
}
function drawCrop(ctx,img,i,x,y,w,h){
 const [sx,sy,sw,sh]=fitCrop(i)
 ctx.drawImage(img,sx*img.width,sy*img.height,sw*img.width,sh*img.height,x,y,w,h)
}
async function artView(p,i,assets,max=960){
 if(!i.art)return canvasArt(p,i,max)
 const image=await loadImage(assets.preview(i.art.id))
 const w=i.w+2*i.bleed,h=i.h+2*i.bleed,s=max/Math.max(w,h)
 const cv=createCanvas(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)))
 drawCrop(cv.getContext('2d'),image,i,0,0,cv.width,cv.height)
 return cv
}
function flow(g,str,x,y,width,size,leading,color,max=100){
 let line='',rows=0
 const copy=String(str||'')
 for(const ch of copy){
   if(ch==='\n'||g.measure(line+ch,size)>width){
     if(rows===max-1){g.text(line+'…',x,y,size,color,'left',width);return y+leading}
     g.text(line,x,y,size,color,'left',width);y+=leading;rows++;line=''
   }
   if(ch!=='\n')line+=ch
 }
 if(line){g.text(line,x,y,size,color,'left',width);y+=leading}
 return y
}
module.exports={fs,path,createCanvas,loadImage,canvasPainter,PDFDocument,PDFName,PDFNumber,point,col,fresh,sheet,canvasArt,artView,artwork,flow}
