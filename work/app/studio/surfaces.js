import {ctx} from './canvas'
import {pal,rect,faceOf} from './model'
export const seeded=(x=129)=>()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
const soft=(g,c,x,y,w,h,alpha=1)=>{
 g.save();g.translate(x,y);g.scale(w,h)
 const glow=g.createRadialGradient(0,0,0,0,0,1);glow.addColorStop(0,c);glow.addColorStop(1,c.slice(0,7)+'00')
 g.globalAlpha=alpha;g.fillStyle=glow;g.fillRect(-1,-1,2,2);g.restore()
}
const dim=(g,x1,y1,x2,y2,colors)=>{
 const grad=g.createLinearGradient(x1,y1,x2,y2)
 for(let [k,c] of colors)grad.addColorStop(k,c)
 g.fillStyle=grad;g.fillRect(0,0,g.canvas.width,g.canvas.height)
}
const grain=(g,v=5,s=122)=>{
 const {width:w,height:h}=g.canvas,r=seeded(s),a=g.getImageData(0,0,w,h),u=a.data
 for(let k=0;k<u.length;k+=4){const d=(r()+r()-1)*v;u[k]+=d;u[k+1]+=d;u[k+2]+=d}g.putImageData(a,0,0)
}
export function floorMap(p,e,overview=false){
 const u=e/Math.max(p.width,p.depth),w=Math.ceil(p.width*u),h=Math.ceil(p.depth*u)
 const g=ctx(w,h,true),rand=seeded()
 const night=p.hall==='night',brick=p.hall==='loft'
 dim(g,0,0,w,h,night?[[0,'#a4a4a5'],[.47,'#d4cec6'],[1,'#a6a4a2']]:brick?[[0,'#a99781'],[.4,'#c7b9a2'],[1,'#c3ab8a']]:[[0,'#d3d1c9'],[.55,'#e1dfd8'],[1,'#cdcbc4']])
 const tile=(brick?1350:1950)*u
 for(let i=0;i<2400;i++){
   const k=rand()>.5?'#ffffff':'#696453'
   soft(g,k,w*rand(),h*rand(),tile*.7,tile*.8,.007+rand()*.007)
 }
 for(let x=0;x<w;x+=tile)for(let y=0;y<h;y+=tile){
  g.fillStyle=rand()>.5?'#ffffff07':'#42312404';g.fillRect(x,y,tile,tile)
 }
 // West glazing, daylight caustics and broad reflected skylight.
 if(!overview){
  g.save();g.transform(1,.32,-.05,1,0,-h*.23)
  for(let j=0;j<16;j++){
   const ty=j*h/11
   const c=g.createLinearGradient(0,0,w*.7,0)
   c.addColorStop(0,night?'#9cb9ee59':'#fffff492');c.addColorStop(.82,night?'#dce4ff07':'#fff4d613');c.addColorStop(1,'#fffff700')
   g.fillStyle=c;g.fillRect(0,ty,w*.7,h*.084)
   const z=g.createLinearGradient(0,0,w*.53,0);z.addColorStop(0,'#34537720');z.addColorStop(1,'#45556e00')
   g.fillStyle=z;g.fillRect(0,ty-5,w*.54,5)
  }g.restore()
  soft(g,night?'#919ccb':'#faf8ed',0,h*.53,w*.37,h*.68,.48)
  for(let k=0;k<6;k++)soft(g,night?'#fff5d5':'#ffffff',w*(.18+.125*k),h*.58,w*.06,h*.85,.17)
 }
 for(let x=0;x<=w;x+=tile){
  g.fillStyle='#48463e60';g.fillRect(x,0,Math.max(1,u*7),h);g.fillStyle='#ffffff4f';g.fillRect(x+u*7,0,1,h)
 }
 for(let y=0;y<=h;y+=tile){
  g.fillStyle='#48463e5a';g.fillRect(0,y,w,Math.max(1,u*7));g.fillStyle='#ffffff48';g.fillRect(0,y+u*7,w,1)
 }
 for(const [a,b,x,y] of [[0,0,0,u*780],[0,0,u*450,0],[w,0,w-u*940,0],[0,h,0,h-u*560]])dim(g,a,b,x,y,[[0,'#2d27235d'],[.16,'#3a343021'],[1,'#41403800']])
 const blur=(x,y,b,d,sz,col)=>{g.save();g.filter='blur('+Math.max(1,sz)+'px)';g.fillStyle=col;g.fillRect(x,y,b,d);g.restore()}
 for(const [j,i] of p.items.entries()){
  const b=rect(i),x=b.x*u,y=b.y*u,l=b.w*u,d=b.h*u
  const base=pal(p)[[1,2,3][i.ink%3]]
  const tall=i.kind!=='stage'&&i.h>=1300
  if(!overview&&i.print){
   const f=faceOf(p,i),a=f==='东'?1:f==='西'?-1:0,c=f==='南'?1:f==='北'?-1:0
   soft(g,base,x+l/2+a*u*560,y+d/2+c*u*560,l*.85+u*470+u*880*Math.abs(a),d*.9+u*470+u*900*Math.abs(c),.13)
  }
  g.save();g.translate(x,y);g.transform(1,.05,.33,1,0,0)
  blur(l*.02+u*67,u*35,l+(tall?u*470:u*230),d+(tall?u*335:u*135),u*165,'#37333250')
  g.restore()
  blur(x-u*28,y-u*30,l+u*86,d+u*62,u*79,'#28252152')
  if(['main','desk','stage','photo','booth'].includes(i.kind))blur(x-u*7,y-u*8,l+u*16,d+u*15,u*23,'#302b277d')
  else if(i.print){
   for(let q of [.14,.86]){const xx=x+(i.rot===90?0:l*q),yy=y+(i.rot===90?d*q:0)
    blur(xx-u*22,yy-u*22,i.rot===90?l+u*44:u*90,i.rot===90?u*90:d+u*44,u*18,'#211d1a96')}
  }
 }
 grain(g,night?13:14)
 return g.canvas
}
export function wallMap(p,w,h,side){
 const night=p.hall==='night',loft=p.hall==='loft',ran=seeded(side*41+100)
 const x=1536,y=Math.max(384,Math.min(1536,Math.round(x*h/w))),g=ctx(x,y,true)
 dim(g,0,0,0,y,loft?[[0,'#694738'],[.53,'#bf8063'],[1,'#91664e']]:night?[[0,'#8e8d92'],[.26,'#d0cdca'],[.6,'#eee8df'],[1,'#b3b0ac']]:[[0,'#b8b8b5'],[.15,'#e6e5df'],[.63,'#f5f2e7'],[1,'#d7d2ca']])
 if(loft){
  const u=x/w,bw=u*.315,bh=u*.12
  for(let row=0;row<y/bh;row++){
   const dx=row%2?-bw/2:0
   for(let i=0;i<x/bw+1;i++){
    const a=dx+i*bw,b=row*bh
    g.fillStyle=ran()>.5?'#ffbf953c':'#582a2340';g.fillRect(a,b,bw,bh)
    g.lineWidth=Math.max(.7,bh*.08);g.strokeStyle='#e3d1b987';g.strokeRect(a,b,bw,bh)
   }
  }
 }
 for(let j=0;j<1300;j++)soft(g,ran()>.5?'#ffffff':'#675e50',ran()*x,ran()*y,ran()*90+7,ran()*83+9,ran()*.013)
 const n=Math.max(3,Math.floor(w/4))
 for(let i=0;i<n;i++)soft(g,night?'#ffefd3':'#fff9e6',(i+.5)*x/n,y*.435,x/n*.69,y*.52,night?.56:.4)
 dim(g,0,0,x,0,[[0,'#493f3944'],[.026,'#4c474110'],[.13,'#4c474100'],[.87,'#4c474100'],[.969,'#4c47410c'],[1,'#493f3947']])
 dim(g,0,0,0,y,[[0,'#28262036'],[.13,'#31302c06'],[.9,'#17131500'],[1,'#3c362d4b']])
 for(const i of p.items){
  const pos=side===0?i.x/p.width:side===1?1-i.y/p.depth:1-i.x/p.width,dist=(side===0?i.y:side===1?p.width-i.x:p.depth-i.y)/1000
  if(dist<2.8)soft(g,'#34302b',pos*x,y*.92,Math.min(x,(i.w/1000+1.6)*x/w),Math.min(y,(i.h/1000+.5)*y/h),.35*(1-dist/2.8))
 }
 grain(g,loft?25:10)
 return g.canvas
}
export function landscape(night){
 const w=2048,h=832,g=ctx(w,h,true),r=seeded(709)
 dim(g,0,0,0,h,night?[[0,'#0e203b'],[.67,'#27537e'],[1,'#0b1929']]:[[0,'#8facc6'],[.45,'#d2dee6'],[.76,'#f5f3e7'],[1,'#a2aea3']])
 for(let i=0;i<40;i++){
  const u=i*60-95,b=55+r()*186,y=(i%2?.28:.49)*h+r()*219
  g.fillStyle=night?i%2?'#112843':'#112036':i%2?'#aab8bf':'#8fa2a8'
  g.fillRect(u,y,b,h)
  g.fillStyle=night?'#071933':'#c3cdd1'
  g.fillRect(u,y,b*.245,h)
  for(let j=0;j<b*.68;j+=13)for(let v=0;v<h-y;v+=17)if(r()>.14){
   g.fillStyle=night?(r()>.88?'#ead299':'#142443'):(r()>.74?'#ece7db':'#879fa8')
   g.fillRect(u+b*.27+j,v+y+10,7,9)
  }
 }
 for(let i=0;i<158;i++){
  const x=r()*w,y=h*(.575+r()*.29),a=r()*57+17
  g.fillStyle=night?'#091521':'#646c60';g.fillRect(x-4,y,8,h-y)
  for(let k=0;k<58;k++){
   const xx=x+(r()-.5)*a*1.6,yy=y+(r()-.5)*a*1.75
   g.fillStyle=night?(k%3?'#081b2d':'#102636'):['#81938a','#879884','#9ca992','#72887d','#b7c1a8'][k%5];g.beginPath();g.arc(xx,yy,a*(.18+r()*.24),0,Math.PI*2);g.fill()
  }
 }
 dim(g,0,h*.8,0,h,night?[[0,'#142d4a19'],[1,'#0a1a2cde']]:[[0,'#eef5f09f'],[1,'#a4b7aadd']])
 g.filter='blur(3px)';g.drawImage(g.canvas,0,0);g.filter='none'
 grain(g,7)
 return g.canvas
}
