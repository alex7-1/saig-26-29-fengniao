import React from 'react'
import {key,pal,clamp} from './model'
import {drawGraphic} from './symbols'
export const font='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",system-ui,sans-serif'
import {weightOf,breakAt} from './titles'
export {weightOf,breakAt}
export function emblem(name,cx,cy,r,ink,hi,n=0){
 const out=[]
 const circle=(x,y,r,c)=>out.push({kind:'circle',cx:x,cy:y,r,fill:c})
 const line=(d,w,c)=>out.push({kind:'path',d,fill:'none',stroke:c,strokeWidth:w})
 const shape=(d,c)=>out.push({kind:'path',d,fill:c})
 circle(cx,cy,r,hi)
 if(name==='飞羽'){
  const k=n%3
  const pt=(x,y)=>(cx+x*r)+' '+(cy+y*r)
  const gull=(dx,dy,z,ang)=>{
   const q=(x,y)=>pt(dx+z*(x*Math.cos(ang)-y*Math.sin(ang)),dy+z*(y*Math.cos(ang)+x*Math.sin(ang)))
   shape('M'+q(-.96,-.24)+' Q'+q(-.34,-.42)+' '+q(.014,.02)+' Q'+q(.42,-.49)+' '+q(.96,-.31)+' Q'+q(.48,-.25)+' '+q(.14,.19)+' L'+q(-.08,.38)+' '+q(-.005,.19)+' Q'+q(-.28,-.15)+' '+q(-.96,-.24)+' Z',ink)
  }
  gull(-.11,.02,.72,[.16,-.18,.06][k])
  gull(.28,-.43,.34,-.2)
  if(k===1)gull(-.45,-.43,.23,.04)
  for(let t=0;t<3+k;t++){
   const y=.42+t*.078,x=Math.sqrt(1-y*y)*(.78-t*.035)
   line('M'+pt(-x,y)+' Q'+pt(-.34,y-.063)+' '+pt(0,y)+' T'+pt(x,y),r*.022,ink)
  }
 }else if(name==='窗格'){
  for(let t=-3;t<=3;t++){const a=t*.228,h=Math.sqrt(.82-a*a);line('M'+(cx+a*r)+' '+(cy-h*r)+'v'+2*h*r,r*.041,ink);line('M'+(cx-h*r)+' '+(cy+a*r)+'h'+2*h*r,r*.041,ink)}
 }else if(name==='星轨'||name==='涟漪'){
  for(let t=0;t<7;t++)out.push({kind:'ring',cx:cx+(n%3-1)*r*t*.016,cy:cy+r*t*.017,r:r*(.85-.114*t),fill:'none',stroke:ink,strokeWidth:r*.024})
  if(name==='星轨')circle(cx-r*.42,cy-r*.4,r*.16,ink)
 }else if(name==='花序'||name==='叶脉'){
  const count=name==='叶脉'?6+n%3:8
  for(let k=0;k<count;k++){
   let a=k*Math.PI*2/count+n*.4
   const pt=(x,y)=>(cx+r*(Math.cos(a)*x-Math.sin(a)*y))+' '+(cy+r*(Math.sin(a)*x+Math.cos(a)*y))
   shape('M'+pt(.05,0)+' Q'+pt(.46,-.49)+' '+pt(.9,0)+' Q'+pt(.55,.38)+' '+pt(.05,0),ink)
   if(name==='叶脉')line('M'+pt(.11,0)+'Q'+pt(.57,-.06)+' '+pt(.74,-.01),.02*r,hi)
  }
  circle(cx,cy,r*.146,hi);circle(cx,cy,r*.085,ink)
 }else if(name==='声波'){
  for(let j=0;j<13;j++){const h=r*(j-6)*.055,y=cy+h
   const q=(n%3===0?1:n%3===1?-1:.5)*r*.62
   line('M'+(cx-r*.89)+' '+y+' C'+(cx-.22*r)+' '+(y+q)+' '+(cx+.16*r)+' '+(y-q)+' '+(cx+.89*r)+' '+y,r*.018,ink)}
 }else if(name==='弧光'){
  for(let i=1;i<=9;i++){const t=i*.087*r;line('M'+(cx-t)+' '+(cy+r*.47)+' v'+(-r*.48)+' a'+t+' '+t+' 0 0 1 '+(2*t)+' 0 v'+r*.48,r*.021,ink)}
 }else if(name==='山影'){
  for(let i=0;i<8;i++){const x=cx-r*.79,y=cy+(i-4)*r*.087
   line('M'+x+' '+y+' l'+[.5*r,-.39*r,.46*r,.34*r,.28*r,-.19*r,.36*r,.3*r].join(' '),r*.025,ink)}
 }else{
  const a=r*(n%2?.2:-.25)
  for(let i=0;i<10;i++){let x=cx-.834*r,y=cy+(i-5)*.11*r
   line('M'+x+' '+y+' q'+[.42*r,a,.84*r,0].join(' ')+' t'+[.84*r,0].join(' '),r*.033,ink)}
 }
 return out
}
export function compose(p,i){
 const [pn,base,paper,sun,dark,style]=pal(p)
 const n=Math.max(0,p.items.findIndex(a=>a.id===i.id)),slot=i.ink%3||0
 const [bg,ink,accent]=[[base,paper,sun],[paper,dark,base],[sun,dark,base]][slot]
 const w=i.w,h=i.h,u=Math.min(w,h),m=.069*u,r=w/h,out=[]
 const line=(x,y,x2,y2,c=ink,t=u*.0026)=>out.push({kind:'path',d:'M'+x+' '+y+' L'+x2+' '+y2,stroke:c,strokeWidth:t,fill:'none'})
 const title=(x,y,s,size,mw,color=ink,weight=800,a='start')=>{
  if(!s)return
  const txt=String(s).replace(/\s+/g,' ').trim()
  out.push({kind:'text',x,y,text:txt,fill:color,fontSize:Math.min(size,mw/Math.max(.15,weightOf(txt))),fontWeight:weight,textAnchor:a})
 }
 const inks=slot===2?[paper,bg,dark]:[sun,bg,ink]
 const emblemAt=(x,y,z)=>out.push(...(i.graphic&&!i.usePreset?drawGraphic(i.graphic,x,y,z,inks):null)||emblem(i.motif||style,x,y,z,bg,accent,n))
 const num=key(n+1),word=i.word||i.name||p.title
 const cap=i.caption||((i.kind==='main'||i.kind==='desk')?p.slogan:'')||p.venue||p.title
 const when=p.eventDate?.replaceAll('-','.')||''
 const arrow=(x,y,d)=>{
  if(i.arrow==='off')return
  const side=i.arrow==='left'?-1:1,up=i.arrow==='up'
  const pt=(a,b)=>up?[x+d*(.5+b),y+d*(.33-.67*a)]:[x+d*(side>0?a:1-a),y+d*b]
  for(const [a,b] of [[0,0],[.8,-.18],[.8,.18]])line(...pt(a,b),...pt(1,0),ink,u*.012)
 }
 const header=()=>{title(m,m+u*.046,p.title,u*.047,w-m*2-u*.3,ink,700);title(w-m,m+u*.046,i.kind==='poster'?(when.slice(5)||'展览') :num,u*.047,u*.24,ink,700,'end');line(m,m+u*.084,w-m,m+u*.084)}
 if(r>=1.38){
  const size=Math.min(.35*h,.181*w),max=w-2*size-.244*h,lines=breakAt(word,r>2.65?9:6,2)
  const l=lines.length
  title(m,m+.05*h,i.kind==='main'?p.venue:p.title,.056*h,max,ink,650)
  title(w-m,m+.05*h,when||num,.048*h,w*.44,ink,600,'end')
  const s=Math.min(l>1?.225*h:.31*h,max/Math.max(...lines.map(weightOf)))
  lines.forEach((v,j)=>title(m,h*(.50+s/h*.36)+(j-(l-1)*.5)*s*1.14,v,s,max))
  title(m,h-m,cap,.076*h,max,ink,600)
  emblemAt(w-size-.117*h,h*.514,size)
  if(i.kind==='guide'||i.arrow&&i.arrow!=='auto')arrow(w-.38*h,h-m,.27*h)
 }else if(r<.82){
  header()
  const z=Math.min(w*.387,h*.185),x=w*.5,cy=h*.622
  const lines=breakAt(word,4,2)
  if(i.kind==='poster'){
   const no=p.items.filter(j=>j.kind==='poster').findIndex(j=>j.id===i.id)
   title(m,h*.263,key(no+1),.29*w,.56*w,slot===0?accent:ink,850)
   title(w-m,h*.25,i.name,.055*w,.37*w,ink,600,'end')
  }else if(when)title(m,h*.188,when,.072*w,.83*w,ink,600)
  const bottom=i.kind==='poster'?.398:.356
  lines.forEach((v,j)=>title(m,h*(bottom-(lines.length-1-j)*.104),v,Math.min(.254*w,.128*h)*(lines.length>1?.72:1),w-m*2))
  emblemAt(x,cy,z)
  title(m,h-.192*w,cap,.063*w,w-m*2,ink,600)
  line(m,h-.144*w,w-m,h-.144*w)
  title(m,h-m,i.footer||(i.kind==='poster'?when:i.name)||i.name,.045*w,w*.59,ink,550)
  if(['guide','welcome','poster'].includes(i.kind)||i.arrow&&i.arrow!=='auto')arrow(w-m-.197*w,h-.092*w,.197*w)
 }else{
  header();emblemAt(.67*w,.495*h,.25*u)
  title(m,h*.49,word,u*.17,w*.335)
  title(m,h-m,cap,u*.07,w-m*2,ink,650)
 }
 return {w,h,bg,ink,out}
}
export function Art({p,i,...rest}){
 const {w,h,bg,out}=compose(p,i)
 return <svg viewBox={`0 0 ${w} ${h}`} xmlns="http://www.w3.org/2000/svg" aria-label={i.word||i.name} role="img" fontFamily={font} {...rest}>
 <rect width={w} height={h} fill={bg}/>{i.asset?.url?<ArtImage i={i}/>:out.map(({kind,text,...a},k)=>kind==='text'?<text key={k} {...a}>{text}</text>:React.createElement(kind==='ring'?'circle':kind,{key:k,...a}))}</svg>
}
function ArtImage({i}){const a=i.asset,b=i.bleed||0,r=Math.max((i.w+2*b)/a.width,(i.h+2*b)/a.height),w=a.width*r,h=a.height*r
 return <image href={a.url} x={-b+(i.w+2*b-w)*(a.cx??.5)} y={-b+(i.h+2*b-h)*(a.cy??.5)} width={w} height={h} preserveAspectRatio="none"/>}
