import * as T from 'three'
import {floorMap,wallMap,landscape,seeded} from './surfaces'
import {artCanvas,ctx,load,cover,defer} from './canvas'
import {clamp,faceOf,pal,key,rect,isCounter,clearPath} from './model'
import {SoftwareRenderer} from './raster'
const rad=Math.PI/180
export const yawOf=(p,i)=>({东:90,西:-90,南:0,北:180})[faceOf(p,i)]||0
const darken=(hex,amount)=>new T.Color(hex).multiplyScalar(amount)
function lightGeometry(geo){
 const ns=geo.getAttribute('normal'),po=geo.getAttribute('position'),colors=[]
 for(let j=0;j<ns.count;j++){
   const x=ns.getX(j),y=ns.getY(j),z=ns.getZ(j),k=(.76-.12*x+.32*y+.055*z)*(.94+.115*po.getY(j))
   colors.push(k*1.03,k*1.01,k*.99)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geo
}
export function cameraPosition(p,k){
 const W=p.width/1000,D=p.depth/1000
 const c=p.cameras?.[k]
 const px=c?c.x/1000:W*.5,pz=c?c.y/1000:D*(k==='entry'?.904:.495),eye=clamp(c?.z/1000||1.56,.5,p.height/1000-.12)
 const blocked=[...p.items.filter(i=>i.kind!=='stage').map(rect),...p.blocks.filter(b=>!clearPath(b))]
 const free=(x,z,gap)=>x>.08&&x<W-.08&&z>.08&&z<D-.08&&!blocked.some(a=>x*1000>a.x-gap&&x*1000<a.x+a.w+gap&&z*1000>a.y-gap&&z*1000<a.y+a.h+gap)
 if(free(px,pz,c?20:340))return [px,eye,pz]
 for(let j=1;j<=48;j++){
  const r=Math.max(.31,Math.max(W,D)*.023)*j
  for(let n=0;n<16;n++){
   const az=n*Math.PI/8,x=px+Math.sin(az)*r,z=pz+Math.cos(az)*r
   if(free(x,z,375))return [x,eye,z]
  }
 }
 return [clamp(px,.12,W-.12),eye,clamp(pz,.12,D-.12)]
}
export function pointInfo(p,i){
 const f=yawOf(p,i)*rad
 const dx=Math.sin(f),dz=Math.cos(f)
 const counter=isCounter(i),stand=counter||['stage','booth','main','photo'].includes(i.kind),mini=!counter&&['card','paper','vinyl'].includes(i.kind)&&i.h<700
 const e=i.kind==='stage'?.2:i.h/1000,y=mini?.85:stand?0:.092,b=i.foot/1000,w=i.w/1000
 const offset=counter?b*.5:i.kind==='main'||i.kind==='photo'?Math.min(.22,b*.38):.027
 const x=i.x/1000+dx*offset,z=i.y/1000+dz*offset
 return {x,z,y,w,e,b,f,dx,dz,mini,offset,center:[x,y+e*.5,z]}
}
const shot=(name,at,to,fov=54)=>({name,at,to,fov})
export function views(p){
 const W=p.width/1000,D=p.depth/1000,H=p.height/1000
 const main=p.items.find(i=>i.kind==='main')||p.items[0]
 const first=p.items.filter(isCounter).sort((a,b)=>Number(faceOf(p,b)==='南')-Number(faceOf(p,a)==='南')||b.y-a.y||a.x-b.x)[0]||p.items[1]||main
 const m=main?pointInfo(p,main):{center:[W*.5,H*.28,D*.1]}
 const left=p.items.filter(i=>i.x<.42*p.width).sort((a,b)=>a.y-b.y)
 const right=p.items.filter(i=>i.x>.58*p.width).sort((a,b)=>a.y-b.y)
 const at=(x,y,z)=>[x*W,y,D*z]
 const list=[
 shot('入口全景',at(.5,1.52,.981),at(.49,1.72,.18),64),
 shot('进场与接待',at(first?.x>W*500?.522:.478,1.48,.962),first?pointInfo(p,first).center:at(.2,1.1,.71),52),
 shot('西侧展线',at(.48,1.51,.782),at(.135,1.4,.356),59),
 shot('主视觉',at(.319,1.58,.53),m.center,54),
 shot('东侧展线',at(.444,1.53,.145),at(.825,1.31,.514),58),
 shot('场内全景',at(.54,1.57,.73),at(.46,1.6,.15),63),
 shot('返程与出口',at(.43,1.52,.44),at(.59,1.32,.899),58),
 shot('布置总览',at(.5,W*.79,1.48),at(.5,0,.49),40)]
 const sign=p.items.filter(i=>i.kind==='welcome').sort((a,b)=>b.y-a.y)[0]
 if(sign&&first&&sign!==first&&faceOf(p,sign)==='南'&&faceOf(p,first)==='南'&&first.y>p.depth*.55&&sign.y>p.depth*.56){
   const sx=sign.x/1000,bx=first.x/1000,sz=pointInfo(p,sign).z,bz=pointInfo(p,first).z
   const eye=[clamp(.42*sx+.58*bx,.3,W-.3),1.39,D-.245]
   const angles=[]
   for(const [x,z,w] of [[sx,sz,sign.w/1000],[bx,bz,first.w/1000]]){
    for(const dir of [-1,1])angles.push(Math.atan2(x-eye[0]+dir*w*.528,eye[2]-z))
   }
   const lo=Math.min(...angles),hi=Math.max(...angles),a=(lo+hi)*.5
   const fov=clamp(2*Math.atan(Math.tan(Math.min(1.05,(hi-lo)*.535))/1.48)/rad,54,78)
   if(eye[2]>Math.max(bz,sz)+.82&&hi-lo<1.98){
    list[1]=shot('进场与接待',eye,[eye[0]+Math.sin(a),1.212,eye[2]-Math.cos(a)],fov)
   }
 }
 if(left.length>1)list[2].to[0]=left.reduce((s,t)=>s+t.x/1000,0)/left.length
 if(right.length>1)list[4].to[0]=right.reduce((s,t)=>s+t.x/1000,0)/right.length
 const custom=Object.fromEntries((p.angles||[]).map((v,n)=>[n,v]))
 return list.map((v,n)=>({...v,...custom[n],name:custom[n]?'自定视角':v.name}))
}
export function closeView(p,i,ratio=.75){
 const {x,z,y,w,e,b,f,dx,dz,center}=pointInfo(p,i)
 const above=isCounter(i)&&i.prop!=='none'?(.615*Math.min(1,w/1.26)):0
 center[1]+=above*.485
 const m=Math.max(e+above,w/ratio)
 const d=.5*m*1.24/Math.tan(24*rad)
 const shift=(isCounter(i)?.108:.038)*d
 const eye=clamp(y+e*.53+Math.min(.3,e*.14)+above*.77,.65,p.height/1000-.1)
 const clampZ=(t,k)=>clamp(t,.085,k/1000-.085)
 const at=[clampZ(x+dx*d+dz*shift,p.width),eye,clampZ(z+dz*d-dx*shift,p.depth)]
 const span=Math.max(.08,Math.hypot(at[0]-x,at[2]-z)),fov=clamp(Math.atan(m*.608/span)/rad*2,36,103)
 return shot(i.name,at,center,fov)
}
function interior(p,room,textures,quality){
 const W=p.width/1000,D=p.depth/1000,H=p.height/1000,ceiling=Math.min(W*.081,H*.27)
 const night=p.hall==='night',brick=p.hall==='loft'
 const {box,face,rod,sphere,root,wall}=room
 const white=brick?'#433d35':'#f3f2ef',steel='#848b8e',frame=brick?'#252424':night?'#243443':'#505558',light='#fffced',shadow='#8b8b85',door=brick?'#585a57':'#9e9d99'
 const doorW=Math.min(W*.178,2.95),doorH=Math.min(H*.66,2.65)
 const floor=face(root,W/2,0,D/2,W,D,floorMap(p,quality?2048:1440),-Math.PI/2,0)
 const baseColor=brick?'#716453':'#aaa9a1'
 const slab=box(root,W/2,-.119,D/2,W+.14,.232,D+.14,baseColor)
 floor.userData.slab=slab
 for(const b of p.blocks||[]){
  if(clearPath(b))continue
  const x=(b.x+b.w*.5)/1000,z=(b.y+b.h*.5)/1000
   const tall=b.mode==='tall'||(!b.mode&&/柱|墙|隔断/.test(b.name)),a=b.w/1000,d=b.h/1000
  box(root,x,.041,z,a+.04,.082,d+.04,'#8e8d85')
  if(tall){
   box(wall,x,H*.5,z,a,H,d,white)
   box(room.low,x,.48,z,a,.96,d,white)
  }else box(root,x,.085,z,a,.015,d,'#989688')
 }
 const wallPlane=(name,x,z,w,yaw,m)=>{const a=face(wall,x,H*.5,z,w,H,m,0,yaw);a.name=name}
 wallPlane('北',W/2,0,W,0,wallMap(p,W,H,0))
 wallPlane('东',W,D/2,D,-Math.PI/2,wallMap(p,D,H,1))
 wallPlane('南',W/2,D,W,Math.PI,wallMap(p,W,H,2))
 for(let a of [0,D])box(wall,W*.5,.087,a,W,.174,.075,baseColor)
 box(wall,W,.087,D/2,.08,.174,D,baseColor)
 const doorAt=(cx,z,wd,h)=>{
   const off=z===0?1:-1
   box(wall,cx,h*.5,z+off*.041,wd+.09,h+.08,.067,'#333737')
   for(const sign of [-1,1]){
    box(wall,cx+sign*wd*.25,h*.5,z+off*.081,wd*.5-.013,h,.068,door)
    box(wall,cx+sign*.09,1,z+off*.149,.035,.23,.069,'#646767')
    box(wall,cx+sign*.19,1.05,z+off*.2,.265,.032,.037,'#a8a6a0')
    box(wall,cx+sign*wd*.51,h*.5,z+off*.112,.04,h+.016,.055,'#545553')
   }
   box(wall,cx,h+.019,z+off*.112,wd+.068,.043,.06,'#656462')
 }
 doorAt(W*.855,0,doorW*.83,doorH);doorAt(W*.5,D,Math.min(W*.33,3.8),doorH)
 const count=Math.max(2,Math.min(16,Math.round(D/3.3))),N=count*2,sw=D/N
 wallPlane('窗',-.088,D/2,D+.34,Math.PI/2,landscape(night))
 box(wall,.017,.127,D/2,.18,.254,D,white)
 box(wall,.017,H-.09,D/2,.18,.18,D,white)
 for(let j=0;j<=N;j++){
  const z=j*sw
  box(wall,.009,H*.5,z,.095,H,.052,frame)
  if(j%2===0)box(wall,.082,H*.5,z,.14,H,.138,white)
  else box(wall,.038,H*.5,z,.073,H,.035,'#8e9497')
 }
 box(wall,.003,H*.69,D*.5,.065,.037,D,frame)
 // Barrel roof with curved transverse steel ribs and suspended luminaires.
 const roof=x=>H+ceiling*(1-(2*x/W-1)**2)
 const span=Math.max(22,Math.min(54,Math.round(W*2)))
 for(let j=0;j<span;j++){
  const x=j*W/span,x1=(j+1)*W/span,mid=(x+x1)/2,y=roof(mid),len=Math.hypot(x1-x,roof(x1)-roof(x))
  const roll=Math.atan2(roof(x1)-roof(x),x1-x)
  const roofPanel=box(wall,mid,y+.08,D*.5,len+.018,.161,D+.1,darken(brick?'#aaa59a':night?'#bcbec4':'#d6d5d0',.98-.19*Math.abs(2*mid/W-1)**2),true)
  roofPanel.rotation.z=roll
  for(let k=0;k<=count;k++){
    const beam=box(wall,mid,y-.094,k*D/count,len+.025,.188,.132,white);beam.rotation.z=roll
  }
  for(const z of [.022,D-.022]){
   const edge=box(wall,mid,(H+y)*.5,z,len+.03,Math.max(.05,y-H+.07),.077,brick?'#b99981':'#eeeae1')
  }
 }
 for(let k=0;k<=count;k++){
  const z=k*D/count
  box(wall,W-.039,H*.5,z,.115,H,.136,white)
 }
 const n=Math.max(3,Math.min(10,Math.round(W/3.7)))
 for(let j=0;j<n;j++){
  const x=W*(.144+.712*j/(n-1)),y=roof(x)
  for(let k=0;k<count;k++){
    const z=(k+.5)*D/count,len=D/count*.903
    box(wall,x,y-.34,z,.081,.073,len,steel)
    box(wall,x,y-.381,z,.069,.023,len-.04,light,true)
    for(const a of [-1,1])box(wall,x,y-.202,z+a*len*.433,.01,.355,.01,steel)
  }
 }
 const low=room.low
 for(const z of [0,D]){
  const hole=z===0?doorW*.85:Math.min(W*.33,3.8)
  const mid=z===0?W*.855:W*.5,edge=mid+hole/2
  box(low,(mid-hole/2)*.5,.126,z,mid-hole/2,.252,.124,white)
  box(low,(W+edge)*.5,.126,z,W-edge,.252,.124,white)
 }
 for(const x of [0,W])box(low,x,.126,D*.5,.124,.252,D,white)
 low.visible=false
 return floor
}
function objects(p,i,j,map,room){
 const {root,box,face,rod,sphere}=room,body=new T.Group()
 root.add(body)
 const {w,e,b,y,f,mini,offset}=pointInfo(p,i),[pn,base,paper,sun,dark]=pal(p)
 const silver='#c3c4c0',bodycol='#f4f1e9',black='#323436'
 body.position.set(i.x/1000,0,i.y/1000);body.rotation.y=f
 body.userData={id:i.id}
 const desk=isCounter(i),wall=['main','photo'].includes(i.kind)
 const put=(x,y,z,a,h,d,c)=>box(body,x,y,z,a,h,d,c)
 const flat=(x,y,z,a,h,m)=>face(body,x,y,z,a,h,m,0,0)
 const back=[base,paper,sun][i.ink%3]||base
 if(i.kind==='stage'){
   put(0,.098,0,w,.196,i.h/1000,'#4e4b45')
   put(0,.201,0,w,.015,i.h/1000,'#a29f95')
 }else if(desk){
  put(0,e*.5,0,w,e,b,bodycol)
  put(0,e+.016,0,w+.047,.032,b+.037,'#fdfbf4')
  put(0,.027,0,w+.012,.05,b+.016,silver)
  if(map)flat(0,e*.5,b*.5+.011,w,e,map)
  const k=Math.min(1,w/1.26),s=e+.038
  const tag=i.name+i.word
  const prop=!i.prop||i.prop==='auto'?(/投寄|寄信|投信|信箱/.test(tag)?'mail':/耳机|领机|取机|还机|试听/.test(tag)?'audio':/茶|领杯/.test(tag)?'tea':'writing'):i.prop
  if(b>.18&&prop!=='none'){
   for(let q=0;q<5;q++){
    const m=put(-w*.26+k*.006*q,s+q*.015,-b*.1,.257*k,.014,.194,[base,paper,sun,base,paper][q]);m.rotation.y=(q-2)*.037
   }
   if(prop==='mail'){
    const x=-.044*w,h=.492*k,d=Math.min(.33,b*.72),front=d*.5
    put(x,s+h*.5,0,.455*k,h,d,sun)
    put(x,s+h+.018,0,.488*k,.036,d+.03,base)
    put(x,s+h*.727,front+.003,.322*k,.054,.012,base)
    put(x,s+h*.761,front+.023,.351*k,.019,.053,dark)
    put(x,s+h*.42,front+.012,.213*k,.124*k,.014,paper)
    for(let n of [-1,1]){
     const stroke=put(x+n*.053*k,s+h*.463,front+.021,.124*k,.008,.01,dark);stroke.rotation.z=n*.549
    }
    for(const n of [0,1]){
     const a=w*.165+.121*n*k
     put(a,s+.015,.045,.086*k,.023,.082,black)
     put(a,s+.034,.045,.083*k,.017,.079,n===1?sun:'#b39069')
     rod(body,a,s+.073,.045,.016*k,.071,'#875939')
     sphere(body,a,s+.116,.045,.032*k,'#66412e')
    }
   }else if(prop==='audio'){
    for(let q=0;q<3;q++){
     const a=w*.255-q*.266*k,d=.086*k
     put(a,s+.012,0,.142*k,.022,.153,base)
     put(a,s+.137,0,.016,.255,.017,silver)
     put(a,s+.264,0,.142*k,.022,.044,silver)
     for(let j=0;j<13;j++){
      const t=Math.PI*j/12
      const bar=put(a+d*Math.cos(t),s+.195+d*Math.sin(t),.012,.013*k,.026*k,.025,black)
      bar.rotation.z=t
     }
     for(const n of [-1,1]){
      put(a+n*d,s+.162,.012,.014,.076,.026,silver)
      put(a+n*d,s+.117,.012,.043*k,.084,.067,black)
      put(a+n*d*.7,s+.117,.012,.019*k,.077,.064,'#5e6060')
     }
     put(a,s+.036,.096,.067*k,.021,.111,black).rotation.x=.085
    }
   }else if(prop==='tea'){
    put(w*.066,s+.015,0,.62*k,.03,.254,'#996b45')
    for(let n=0;n<4;n++){
     const x=w*.066+(n-1.5)*.136*k
     rod(body,x,s+.076,0,.049*k,.092,paper);rod(body,x,s+.122,0,.038*k,.004,'#7c5425')
    }
   }else for(let q=0;q<3;q++){
     put(.166*w+q*.072*k,s+.065,0,.028*k,.135,.044,q===1?base:silver)
     put(.166*w+q*.072*k,s+.144,0,.05*k,.029,.065,black)
   }
   put(w*.36,s+.079,-.04,.105*k,.151,.11,back)
   put(w*.36,s+.155,-.04,.107*k,.009,.112,'#c7c9c4')
   for(let q=0;q<6;q++){
    const pen=put(w*.36+((q%3)-1)*.025*k,s+.18,(q<3?-.054:-.03),.009*k,.12,.009,q===0?sun:black);pen.rotation.z=.16*(2-q)
   }
  }
 }else if(i.kind==='flower'){
  const rand=seeded(j+120)
  rod(body,0,e*.18,0,w*.32,e*.36,'#aa8a6f')
  for(let q=0;q<25;q++){
   const x=(rand()-.5)*w*.78,z=(rand()-.5)*b
   const stem=put(x*.5,e*.48,z*.5,.015,e*.54,.018,'#465b39')
   stem.rotation.z=-x/e;stem.rotation.x=z/e
   sphere(body,x,e*(.68+rand()*.255),z,w*.115,[paper,sun,base,'#587444'][q%4])
  }
 }else if(i.kind==='booth'){
  for(const x of [-1,1])for(const z of [-1,1])put(x*(w*.5-.035),e*.41,z*(b*.5-.035),.05,e*.82,.05,silver)
  for(const x of [-1,1]){const a=put(x*w*.25,e*.90,0,Math.hypot(w*.5,e*.19)+.052,.044,b+.056,base);a.rotation.z=-x*Math.atan2(e*.19,w*.5)}
  for(const z of [-1,1])put(0,e*.805,z*b*.5,w,.245,.023,base)
  put(0,.42,b*.2,w*.78,.84,b*.27,paper)
 }else if(wall){
  put(0,e*.5,0,w,e,offset*2,back)
  if(map)flat(0,e*.5,offset+.003,w,e,map)
  for(const x of [-1,1])put(x*w*.41,.029,0,.189,.058,b,silver)
 }else{
  const thick=mini?.018:.051,height=mini?.846:y
  if(mini){put(0,height*.5,0,Math.max(w+.21,.52),height,Math.max(.43,b),bodycol)}
  else for(const s of [-1,1]){
   const xx=s*w*.35
   put(xx,.021,0,Math.min(.096,.12*w),.042,b,silver);put(xx,.086,0,.036,.14,.037,'#999a95')
   for(const t of [-1,1])put(xx,.01,t*b*.425,.055,.022,.042,black)
  }
  put(0,height+e/2,0,w,e,thick,back)
  if(map){
   flat(0,height+e/2,thick*.5+.0018,w,e,map)
   if(i.double||/双面/.test(i.material))face(body,0,height+e/2,-thick*.5-.0018,w,e,map,0,Math.PI)
  }
 }
 return body
}
export async function makeRoom(p,{quality=false,software=false,signal}={}){
 const root=new T.Scene(),wall=new T.Group(),low=new T.Group()
 root.background=new T.Color('#e6e4dd');root.add(wall,low)
 const cube=lightGeometry(new T.BoxGeometry()),cyl=lightGeometry(new T.CylinderGeometry(1,.82,1,18)),orb=lightGeometry(new T.SphereGeometry(1,9,7)),plane=new T.PlaneGeometry()
 const mats=new Map(),pics=[]
 const solid=(group,geo,x,y,z,w,h,d,c,lit=false)=>{
  const k=(c.isColor?c.getHexString():c)+lit
  if(!mats.has(k))mats.set(k,new T.MeshBasicMaterial({color:c,vertexColors:!lit}))
  const ob=new T.Mesh(geo,mats.get(k));ob.position.set(x,y,z);ob.scale.set(w,h,d);group.add(ob);return ob
 }
 const box=(group,...args)=>solid(group,cube,...args)
 const sphere=(group,x,y,z,r,c)=>solid(group,orb,x,y,z,r,r,r,c)
 const rod=(group,x,y,z,r,h,c)=>solid(group,cyl,x,y,z,r,h,r,c)
 const face=(group,x,y,z,w,h,src,ax=0,ay=0)=>{
  const pic=new T.CanvasTexture(src);pic.colorSpace=T.SRGBColorSpace;pic.anisotropy=6
  const mat=new T.MeshBasicMaterial({map:pic});pics.push(mat)
  const ob=new T.Mesh(plane,mat);ob.position.set(x,y,z);ob.scale.set(w,h,1);ob.rotation.set(ax,ay,0);group.add(ob);return ob
 }
 const model={root,wall,low,box,face,rod,sphere},floor=interior(p,model,null,quality)
 const pieces={}
 for(const [j,i] of p.items.entries()){
  signal?.throwIfAborted()
  const size=quality?Math.min(2100,Math.max(620,5200/Math.sqrt(Math.max(1,p.items.length)))):Math.min(1160,Math.max(400,3500/Math.sqrt(Math.max(1,p.items.length))))
  const map=i.print?await artCanvas(p,i,size):null
  pieces[i.id]=objects(p,i,j,map,model)
  if(j%4===0)await defer()
 }
 let renderer
 const surface=document.createElement('canvas'),gl=software?null:surface.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 if(gl)try{renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:false,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1)}catch{}
 if(!renderer)renderer=new SoftwareRenderer()
 const ceiling=p.height/1000,ray=new T.Raycaster()
 let camera,disposed=false
 const aux=new SoftwareRenderer(),mask=new T.MeshBasicMaterial({color:'#000000'}),white=new T.MeshBasicMaterial({color:'#ffffff'})
 const output=ctx(1,1),gloss=document.createElement('canvas').getContext('2d',{alpha:true,willReadFrequently:true})
 // Mirror the same camera across the actual floor. A white floor pass keeps
 // the reflection behind plinths, legs and printed surfaces in either renderer.
 function reflection(spec,w,h,cv){
   const ww=Math.round(w*.30),hh=Math.round(h*.30)
   if(output.canvas.width!==w||output.canvas.height!==h){output.canvas.width=w;output.canvas.height=h}
   if(gloss.canvas.width!==ww||gloss.canvas.height!==hh){aux.setSize(ww,hh);gloss.canvas.width=ww;gloss.canvas.height=hh}
   output.drawImage(cv,0,0)
   const reflected=camera.clone()
   reflected.position.y*=-1;reflected.up.x*=-1;reflected.up.z*=-1
   reflected.lookAt(spec.to[0],-spec.to[1],spec.to[2])
   const saved=root.background.clone(),before=new Map()
   try{
    floor.visible=false;floor.userData.slab.visible=false
    aux.render(root,reflected)
    gloss.save()
    gloss.translate(0,hh);gloss.scale(1,-1)
    gloss.filter='blur('+Math.max(1.6,ww*.008)+'px)'
    gloss.drawImage(aux.domElement,0,0)
    gloss.restore()
    floor.visible=true;floor.userData.slab.visible=true
    root.background.set('#000000')
    root.traverseVisible(o=>{if(o.isMesh){before.set(o,o.material);o.material=o===floor?white:mask}})
    aux.render(root,camera)
    const b=gloss.getImageData(0,0,ww,hh),a=b.data,z=aux.frame.data
    for(let j=3;j<a.length;j+=4)a[j]=z[j-3]?Math.round(a[j]*(p.hall==='night'?.185:.129)):0
    gloss.putImageData(b,0,0)
    output.drawImage(gloss.canvas,0,0,w,h)
    gloss.clearRect(0,0,ww,hh)
   }finally{
    root.background.copy(saved);floor.visible=true;floor.userData.slab.visible=true
    for(const [o,m] of before)o.material=m
   }
   return output.canvas
 }
 function render(spec,w,h,finish=false){
  if(disposed)throw Error('展厅已关闭')
  const over=!!spec.top,aspect=w/h,W=p.width/1000,D=p.depth/1000
  const scale=spec.scale||Math.max((W*.97+D*.25+.28)/aspect,(D*.97+W*.25)*.738+Math.min(ceiling,4)*.36)*1.087
  root.background.set(over?'#cccac4':'#edece8')
  wall.visible=!over;low.visible=over
  if(over)camera=new T.OrthographicCamera(-aspect*scale/2,aspect*scale/2,scale/2,-scale/2,.015,500)
  else camera=new T.PerspectiveCamera(spec.fov||58,aspect,.02,500)
  camera.position.fromArray(spec.at);camera.up.fromArray(spec.up||[0,1,0])
  camera.lookAt(...spec.to)
  const cv=renderer.domElement
  if(cv.width!==w||cv.height!==h)renderer.setSize(w,h,false)
  renderer.render(root,camera)
  return finish&&!over&&spec.to[1]<=spec.at[1]+.75?reflection(spec,w,h,cv):cv
 }
 function positions(){
  return p.items.map(i=>{
    const t=pointInfo(p,i)
    const v=new T.Vector3(i.x/1000,Math.min(1.68,t.center[1]),i.y/1000).project(camera)
    return [(v.x+1)*.5,(1-v.y)*.5]
  })
 }
 function pick(x,y){
  if(!camera)return
  ray.setFromCamera(new T.Vector2(x*2-1,-y*2+1),camera)
  const hit=ray.intersectObjects(Object.values(pieces),true)[0]
  return hit?.object.parent?.userData?.id
 }
 function dispose(){
  disposed=true
  for(const m of [...mats.values(),...pics]){m.map?.dispose();m.dispose()}
  for(const g of [cube,cyl,plane,orb])g.dispose()
  aux.dispose();white.dispose();mask.dispose();gloss.canvas.width=1;output.canvas.width=1
  renderer.dispose();renderer.forceContextLoss?.()
  root.clear()
 }
 return {render,dispose,pick,positions,software:renderer instanceof SoftwareRenderer}
}
export const topView=p=>{
 const W=p.width/1000,D=p.depth/1000,M=Math.max(W,D)
 return {...shot('布置总览',[W*.5+M*.25,M*1.14,D*.5+M*.97],[W*.5,.34,D*.5],45),top:true}
}
export const viewerPose=(pos,yaw,pitch,fov)=>{const t=yaw*rad,v=pitch*rad
 return {at:pos,to:[pos[0]+Math.sin(t)*Math.cos(v),pos[1]+Math.sin(v),pos[2]-Math.cos(t)*Math.cos(v)],fov}}
