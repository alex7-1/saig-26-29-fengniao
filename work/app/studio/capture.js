import {makeRoom,cameraPosition,views,topView,closeView} from './room'
import {ctx,mark,defer,asBlob,dataOf,artCanvas,planCanvas} from './canvas'
import {key,pal,clamp} from './model'
import {font} from './art'
import {number} from './story'
const axes=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[0,1,0],[0,-1,0]]
export async function sphereMap(room,at,w=4096,signal){
 const N=Math.ceil(w/3.24),faces=[]
 const g=ctx(N,N,true)
 for(let j=0;j<6;j++){
  signal?.throwIfAborted()
  const shot=room.render({at,to:at.map((v,k)=>v+axes[j][k]),up:j<4?[0,1,0]:j===4?[0,0,1]:[0,0,-1],fov:90},N,N,true)
  g.drawImage(shot,0,0);faces.push(g.getImageData(0,0,N,N).data)
  await defer()
 }
 const h=w/2,out=ctx(w,h,true),data=out.createImageData(w,h),a=data.data
 const xs=new Float64Array(w),zs=new Float64Array(w)
 for(let x=0;x<w;x++){let fi=((x+.5)/w-.5)*Math.PI*2;xs[x]=Math.sin(fi);zs[x]=-Math.cos(fi)}
 for(let j=0;j<h;j++){
  let f=(.5-(j+.5)/h)*Math.PI,y=Math.sin(f),c=Math.cos(f)
  for(let k=0;k<w;k++){
    const x=xs[k]*c,z=zs[k]*c,ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z)
    let face,scale,u,v
    if(ay>=ax&&ay>=az){face=y>=0?4:5;scale=ay;u=x;v=y>=0?z:-z}
    else if(ax>=az){face=x>=0?1:3;scale=ax;u=x>=0?z:-z;v=y}
    else{face=z<=0?0:2;scale=az;u=z<=0?x:-x;v=y}
    const tx=Math.max(0,Math.min(N-1.0001,(1+u/scale)*N*.5-.5)),ty=Math.max(0,Math.min(N-1.0001,(1-v/scale)*N*.5-.5))
    const ox=tx|0,oy=ty|0,fx=tx-ox,fy=ty-oy,b=faces[face],src=(oy*N+ox)*4,pix=(j*w+k)*4,row=N*4
    for(let i=0;i<3;i++){let p=src+i
     a[pix+i]=(b[p]*(1-fx)+b[p+4]*fx)*(1-fy)+(b[p+row]*(1-fx)+b[p+row+4]*fx)*fy}
    a[pix+3]=255
  }
  if(j%144===0){signal?.throwIfAborted();await defer()}
 }
 out.putImageData(data,0,0)
 return out.canvas
}
const jpg=async(can,q=.94)=>dataOf(await asBlob(can,q))
export async function badges(p,raw,nodes){
 const {width:w,height:h}=raw,g=ctx(w,h)
 g.drawImage(raw,0,0)
 const [theme,main,cream,sun,dark]=pal(p)
 const radius=w*Math.max(.0108,Math.min(.021, .091/Math.sqrt(Math.max(1,p.items.length))))
 const dots=[]
 for(const [j,[nx,ny]] of nodes.entries()){
  const x=nx*w,y=ny*h
  let a=x,b=y,ok=false
  for(let n=0;n<63&&!ok;n++){
   const k=n===0?0:1+Math.floor(n/10),q=n*2.40058
   a=clamp(x+radius*k*1.12*Math.cos(q),1.25*radius,w-radius*1.25)
   b=clamp(y+radius*k*1.12*Math.sin(q),1.25*radius,h-radius*1.25)
   ok=dots.every(d=>Math.hypot(d.a-a,d.b-b)>=2.18*radius)
  }
  dots.push({a,b,j})
  if(a!==x||b!==y){
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=.116*radius;g.strokeStyle=dark;g.stroke()
  }
 }
 g.textAlign='center';g.textBaseline='middle'
 for(const {a,b,j} of dots){
  g.beginPath();g.arc(a,b,radius,0,Math.PI*2);g.fillStyle=p.items[j].kind==='welcome'?main:dark
  g.shadowColor='#2120238a';g.shadowBlur=radius*.29;g.shadowOffsetY=radius*.21;g.fill()
  g.shadowColor='transparent';g.lineWidth=.083*radius;g.strokeStyle=cream;g.stroke()
  g.font='bold '+radius*(j>=99?.83:.993)+'px '+font
  g.fillStyle=cream;g.fillText(number(p,p.items[j]),a,b+radius*.042,radius*1.72)
 }
 return jpg(g.canvas,.96)
}
export async function renderSet(p,{signal,progress=()=>{},pano=true,details=true,output=2048,panWidth=5120,software=false,pairOnly=false,reuse}={}){
 const check=()=>signal?.throwIfAborted()
 const snaps=views(p);snaps[7]=topView(p)
 let empty=reuse?.empty
 if(!empty){
  progress('记录布置前空场',.01)
  const vacant=await makeRoom({...p,items:[]},{quality:true,signal,software})
  try{
   check()
   const h=Math.round(output*.63),g=ctx(output,h)
   g.drawImage(vacant.render(snaps[0],output,h,true),0,0)
   mark(g,'空场示意')
   empty=await jpg(g.canvas,.938)
  }finally{vacant.dispose()}
 }
 progress('搭建展厅',pairOnly?.39:.026)
 check()
 const room=await makeRoom(p,{quality:true,signal,software})
 const shots=reuse?.shots?.slice()||[],tours=[],points=reuse?.points?.slice()||[]
 let overview=reuse?.overview
 const total=8-shots.length+(pano?10:0)+(details?p.items.length-points.length:0)+1
 let n=0
 const step=(title,d=1)=>{check();progress(title,.04+n*.935/total);n+=d}
 const photo=async(v,w,h,raw=false)=>{
  check()
  const can=room.render(v,w,h,true),g=ctx(w,h)
  g.drawImage(can,0,0);if(!raw)mark(g)
  if(v.top)overview=await badges(p,g.canvas,room.positions())
  const url=await jpg(g.canvas,.938);await defer();return url
 }
 try{
  if(pairOnly){
   progress('对比布置效果',.77)
   return {empty,shots:[{name:snaps[0].name,url:await photo(snaps[0],output,Math.round(output*.63))}]}
  }
  for(const [k,v] of snaps.entries()){
   if(shots[k])continue
   step('拍摄'+v.name)
   shots.push({name:v.name,url:await photo(v,output,Math.round(output*(k===7?.794:.63)))})
  }
  if(pano){
   for(const [name,code] of [['南门入口','entry'],['展厅中央','middle']]){
    step('合成全景 · '+name,5)
    const at=cameraPosition(p,code)
    const cv=await sphereMap(room,at,panWidth,signal)
    const url=await jpg(cv,.945)
    const a=p.cameras?.[code]
    tours.push({name,at,url,yaw:a?.yaw,pitch:a?.pitch,fov:a?.fov});cv.width=1
   }
  }
  if(details){
   for(const [j,i] of p.items.entries()){
    if(points[j])continue
    step('点位近景 · '+key(j+1))
    const q=i.w/i.h>1.17?1.54:i.h/i.w>1.25?.665:1
    const w= q>1?1596:Math.round(1488*q),h=q>1?Math.round(w/q):1488
    const view=closeView(p,i,q)
    points.push({id:i.id,photo:await photo(view,w,h),art:i.print?await jpg(await artCanvas(p,i,1650),.96):null})
   }
  }
  step('绘制总图')
  const map=reuse?.map||await jpg(await planCanvas(p.shareFloor?p:{...p,floorAsset:null},1920),.96)
  return {shots,points,tours,map,overview,empty}
 }finally{room.dispose()}
}
