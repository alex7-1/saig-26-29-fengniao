import {compose,font} from './art.jsx'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {createElement} from 'react'
import {clamp,fname} from './model'
export const defer=()=>new Promise(r=>setTimeout(r,0))
export const ctx=(w,h,read=false)=>{const a=document.createElement('canvas');a.width=Math.max(1,Math.round(w));a.height=Math.max(1,Math.round(h));return a.getContext('2d',{alpha:false,willReadFrequently:read})}
export const asBlob=(can,quality=.94,mime='image/jpeg')=>new Promise((ok,no)=>can.toBlob(v=>v?ok(v):no(Error('图像过大，请降低清晰度')),mime,quality))
export const dataOf=blob=>new Promise((ok,no)=>{const file=new FileReader();file.onload=()=>ok(file.result);file.onerror=no;file.readAsDataURL(blob)})
export const load=async a=>{if(typeof a!=='string')return a
 const im=new Image();im.src=a
 try{await im.decode()}catch{throw Error('图片无法打开，请换一份')}
 return im
}
export function cover(g,img,x,y,w,h,dx=.5,dy=.5){
 const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,r=Math.max(w/iw,h/ih),sw=w/r,sh=h/r
 g.drawImage(img,(iw-sw)*dx,(ih-sh)*dy,sw,sh,x,y,w,h)
}
export function contain(g,img,x,y,w,h){
 const r=Math.min(w/img.width,h/img.height)
 const sw=img.width*r,sh=img.height*r
 g.drawImage(img,x+(w-sw)/2,y+(h-sh)/2,sw,sh)
 return [(w-sw)*.5+x,(h-sh)*.5+y,sw,sh]
}
export async function artCanvas(p,i,edge=1600,bleed=false){
 const extra=bleed?Number(i.bleed||0):0,W=i.w+2*extra,H=i.h+2*extra,r=edge/Math.max(W,H)
 const g=ctx(W*r,H*r),a=compose(p,i)
 g.fillStyle=a.bg;g.fillRect(0,0,g.canvas.width,g.canvas.height)
 g.scale(g.canvas.width/W,g.canvas.height/H);g.translate(extra,extra)
 if(i.asset?.url){
  const img=await load(i.asset.url),b=i.bleed||0
  cover(g,img,-b,-b,i.w+2*b,i.h+2*b,i.asset.cx??.5,i.asset.cy??.5)
 }else{
 for(const v of a.out){
  if(v.kind==='text'){
   g.save();g.font=v.fontWeight+' '+v.fontSize+'px '+font;g.fillStyle=v.fill;g.textAlign=v.textAnchor;g.fillText(v.text,v.x,v.y);g.restore()
  }else if(v.kind==='ring'){
   g.beginPath();g.arc(v.cx,v.cy,v.r,0,Math.PI*2);g.strokeStyle=v.stroke;g.lineWidth=v.strokeWidth;g.stroke()
  }else if(v.kind==='circle'){
   g.beginPath();g.arc(v.cx,v.cy,v.r,0,Math.PI*2);g.fillStyle=v.fill;g.fill()
  }else{
   const path=new Path2D(v.d)
   if(v.fill!=='none'){g.fillStyle=v.fill;g.fill(path)}
   if(v.stroke){g.strokeStyle=v.stroke;g.lineWidth=v.strokeWidth;g.stroke(path)}
  }
 }
 }
 return g.canvas
}
export const mark=(g,label='空间示意')=>{
 const s=Math.max(12,g.canvas.width*.012),pad=s*1.35
 g.save();g.font='600 '+s+'px '+font
 const n=g.measureText(label).width+pad*1.5,x=g.canvas.width-n-pad,y=g.canvas.height-pad-s*2
 g.fillStyle='#13202a99';g.beginPath();g.roundRect(x,y,n,s*2,s*.2);g.fill();g.fillStyle='#fff';g.fillText(label,x+pad*.75,y+s*1.36);g.restore()
}
export async function imageInput(file,edge=2000,type='image/jpeg'){
 if(file.size>48000000)throw Error('请换一张小于 48 兆的图片')
 if(!/^image\/(?:png|jpeg|webp|avif|bmp)$/i.test(file.type))throw Error('请选择照片或图片文件')
 const bmp=await createImageBitmap(file).catch(()=>{throw Error('图片无法读取')})
 const {width:w,height:h}=bmp,r=Math.min(1,edge/Math.max(w,h))
 const g=ctx(w*r,h*r);g.fillStyle='#fff';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.drawImage(bmp,0,0,g.canvas.width,g.canvas.height);bmp.close()
 return {width:g.canvas.width,height:g.canvas.height,name:fname(file.name),url:g.canvas.toDataURL(type,.96)}
}
export const planCanvas=async(p,width=1800)=>{
 const {PlanMap}=await import('./plan')
 const h=Math.round(width*(p.depth+Math.min(p.width,p.depth)*.108)/(p.width+Math.min(p.width,p.depth)*.108))
 const host=document.createElement('div'),root=createRoot(host)
 flushSync(()=>root.render(createElement(PlanMap,{p})))
 const svg=host.innerHTML.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" font-family="Microsoft YaHei, PingFang SC, sans-serif" width="'+width+'" height="'+h+'" ')
 root.unmount()
 const img=await load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg))
 const g=ctx(width,h);g.fillStyle='#f1f0eb';g.fillRect(0,0,width,h);g.drawImage(img,0,0)
 return g.canvas
}
