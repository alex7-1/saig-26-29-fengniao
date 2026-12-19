import React,{useEffect,useRef,useState} from 'react'
import {Glyph} from './key-glyph'
import {Camera,Maximize2,ArrowUp,ArrowDown,ArrowLeft,ArrowRight,X,Download} from 'lucide-react'
import {makeRoom,cameraPosition,closeView,topView,views,viewerPose} from './room'
import {clamp,download,fname} from './model'
import {mark,ctx,asBlob} from './canvas'
import {toast,fail,Seg,Dialog} from './common'
import {sphereMap} from './capture'
const rad=Math.PI/180
function orient(v){
 const dx=v.to[0]-v.at[0],dy=v.to[1]-v.at[1],dz=v.to[2]-v.at[2]
 return {at:[...v.at],yaw:Math.atan2(dx,-dz)/rad,pitch:Math.atan2(dy,Math.hypot(dx,dz))/rad,fov:v.fov}
}
export default function Explorer({p,i,select,update,expand,full=false,mode='entry',onReady}){
 const wrap=useRef(),slot=useRef(),ref=useRef(),gesture=useRef(),pose=useRef(null),controls=useRef({})
 const [active,choose]=useState(mode),[pending,wait]=useState('搭建展厅'),[soft,slow]=useState(false),[busy,start]=useState(''),[revision,redraw]=useState(0)
 const W=p.width/1000,D=p.depth/1000
 const defaults=k=>k==='entry'||k==='middle'?{at:cameraPosition(p,k),yaw:p.cameras?.[k]?.yaw??(k==='entry'?-4:0),pitch:p.cameras?.[k]?.pitch??-2,fov:p.cameras?.[k]?.fov??66}:k==='top'?topView(p):k==='point'&&i?orient(closeView(p,i,Math.min(1.63,(wrap.current?.clientWidth||800)/(wrap.current?.clientHeight||500)))):orient(views(p)[+k]||views(p)[0])
 const draw=()=>{
  const room=ref.current,el=wrap.current
  if(!room||!el||!pose.current)return
  const w=Math.max(16,el.clientWidth),h=Math.max(16,el.clientHeight),r=room.software?Math.min(1.13,1100/w):Math.min(2,window.devicePixelRatio||1.25,2180/w)
  const v=pose.current
  const cv=room.render(v.top?v:viewerPose(v.at,v.yaw,v.pitch,v.fov),Math.ceil(w*r),Math.ceil(h*r))
  if(cv.parentNode!==slot.current){slot.current.replaceChildren(cv)}
 }
 const jump=k=>{choose(k);pose.current=defaults(k);draw()}
 const step=(f,s)=>{
  if(pose.current?.top||!pose.current)return
  const v=pose.current,tx=v.yaw*rad
  v.at[0]=clamp(v.at[0]+Math.sin(tx)*f+Math.cos(tx)*s,.065,W-.065)
  v.at[2]=clamp(v.at[2]-Math.cos(tx)*f+Math.sin(tx)*s,.065,D-.065)
  draw()
 }
 const zoom=z=>{const v=pose.current;if(!v)return
  if(v.top)v.scale=clamp((v.scale||Math.max(W,D)*1.12)*(1+z*.013),1,Math.max(W,D)*3)
  else v.fov=clamp(v.fov+z,22,106)
  draw()
 }
 controls.current={draw,jump,zoom,step}
 useEffect(()=>{
  let dead=false,room
  const aborter=new AbortController()
  wait('搭建展厅')
  const t=setTimeout(async()=>{
   try{
    room=await makeRoom(p,{quality:full,signal:aborter.signal})
    if(dead){room.dispose();return}
    ref.current=room;slow(room.software)
    if(!pose.current||active==='point')controls.current.jump(active)
    else controls.current.draw()
    onReady?.();wait('')
   }catch(e){if(!dead){wait('刷新展厅');fail(e)}}
  },160)
  const r=new ResizeObserver(()=>controls.current.draw())
  r.observe(wrap.current)
  return()=>{dead=true;clearTimeout(t);r.disconnect();aborter.abort();room?.dispose();ref.current=null}
 },[p,revision,full])
 useEffect(()=>{if(active==='point'&&i)jump('point')},[i?.id])
 useEffect(()=>{
  const el=slot.current
  const scroll=e=>{e.preventDefault();controls.current.zoom(e.deltaY*.052)}
  el.addEventListener('wheel',scroll,{passive:false})
  return()=>el.removeEventListener('wheel',scroll)
 },[])
 const down=e=>{
  if(!ref.current||busy)return
  const v=pose.current;gesture.current={x:e.clientX,y:e.clientY,a:v.yaw,b:v.pitch,top:v.top,move:false}
  e.currentTarget.setPointerCapture(e.pointerId)
 }
 const move=e=>{
  const g=gesture.current;if(!g||busy)return
  const x=e.clientX-g.x,y=e.clientY-g.y
  if(Math.abs(x)+Math.abs(y)<4&&!g.move)return
  g.move=true
  if(g.top)return
  const v=pose.current,s=v.fov/Math.max(240,wrap.current.clientHeight)
  v.yaw=g.a-x*s;v.pitch=clamp(g.b+y*s,-84,84)
  draw()
 }
 const up=e=>{const g=gesture.current;gesture.current=null
  if(!g||g.move||!ref.current||busy)return
  const r=slot.current.getBoundingClientRect(),id=ref.current.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  if(id)select(id)
 }
 async function snap(pano){
  if(!ref.current||!pose.current)return
  start(pano?'正在合成全景':'正在出图')
  try{
   const v=pose.current
   const c=pano?await sphereMap(ref.current,v.at,5120):ref.current.render(v.top?v:viewerPose(v.at,v.yaw,v.pitch,v.fov),2560,1600,true)
   if(pano)download(await asBlob(c,.95),fname(p.title)+' · 全景示意.jpg')
   else{const g=ctx(c.width,c.height);g.drawImage(c,0,0);mark(g);download(await asBlob(g.canvas,.96),fname(p.title)+' · 空间示意.jpg')}
  }catch(e){fail(e)}finally{start('');draw()}
 }
 const keep=()=>{
  if(pose.current?.top)return
  const pos=pose.current.at
  const name=active==='entry'?'入口':'中央'
  const {yaw,pitch,fov}=pose.current
  update({...p,cameras:{...p.cameras,[active==='entry'?'entry':'middle']:{x:Math.round(pos[0]*1000),y:Math.round(pos[2]*1000),z:Math.round(pos[1]*1000),yaw,pitch,fov}}})
  toast('已设为'+name+'全景机位')
 }
 const setCover=()=>{
  if(!pose.current||pose.current.top)return
  const {at,yaw,pitch,fov}=pose.current
  const angles=(p.angles||[]).slice()
  angles[1]=viewerPose([...at],yaw,pitch,fov)
  update({...p,angles,coverShot:1})
  toast('已设为封面，可撤销恢复')
 }
 const keydown=e=>{
  const ab={ArrowUp:[.45,0],ArrowDown:[-.45,0],ArrowLeft:[0,-.45],ArrowRight:[0,.45],w:[.45,0],s:[-.45,0],a:[0,-.45],d:[0,.45]}[e.key]
  if(ab){e.preventDefault();step(...ab)}
 }
 return <div className={'explorer'+(full?' fullscreen':'')} ref={wrap}>
 <div className="viewport" ref={slot} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>gesture.current=null} tabIndex={0} aria-label="三维展厅" onKeyDown={keydown}/>
 <div className="views"><Seg value={active} choose={jump} options={{entry:'入口',middle:'中央',top:'俯瞰',...(i?{point:'近看'}:{})}}/><button className="icon" title={full?'收起':'全屏'} aria-label={full?'收起':'全屏'} onClick={expand}>{full?<X/>:<Maximize2/>}</button></div>
 <div className="lens"><button className="icon" aria-label="放大" onClick={()=>zoom(-7)}><Glyph name="zoom"/></button><button className="icon" aria-label="缩小" onClick={()=>zoom(7)}><Glyph name="less"/></button><button className="icon" aria-label="复位" onClick={()=>jump(active)}><Glyph name="fit"/></button></div>
 {active!=='top'&&<div className="walk"><button aria-label="前进" onClick={()=>step(.56,0)}><ArrowUp/></button><button aria-label="左移" onClick={()=>step(0,-.56)}><ArrowLeft/></button><button aria-label="后退" onClick={()=>step(-.56,0)}><ArrowDown/></button><button aria-label="右移" onClick={()=>step(0,.56)}><ArrowRight/></button></div>}
 <div className="snap">
 <button onClick={()=>snap(false)} disabled={!!busy||!!pending}><Camera/>保存视角</button>
 {active!=='top'&&<button onClick={()=>snap(true)} disabled={!!busy||!!pending}><Download/>全景图</button>}
 {(active==='entry'||active==='middle')&&<button onClick={keep} disabled={!!busy||!!pending}><Glyph name="lens"/>定机位</button>}
 {active!=='top'&&<button className="cover-choice" onClick={setCover} disabled={!!busy||!!pending}>设为封面</button>}
 </div>
 <span className="watermark">空间示意{soft?' · 兼容显示':''}</span>
 {(pending||busy)&&<div className="veil">{pending==='刷新展厅'?<button onClick={()=>redraw(revision+1)}>刷新展厅</button>:<span>{busy||pending}…</span>}</div>}
 </div>
}
