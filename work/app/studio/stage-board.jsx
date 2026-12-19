import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {rect,faceOf,clamp,changeItem,clearPath} from './model'
import {number} from './story'

export const finishes=[
 ['松木夹板','#d6b892','#efe4d4',/木|板材/],
 ['哑光烤漆','#e8e8e6','#f4f4f2',/哑光|烤漆|写真/],
 ['透明亚克力','#cfe3f5','#e6f0fa',/亚克力|透明|玻璃/],
 ['拉丝金属','#9ca0a6','#e4e6e9',/金属|铝|钢|铁/],
 ['软膜灯箱','#f5c57a','#fdf2df',/灯箱|软膜|绷布|帆布/]
]
export const metres=n=>Number((n/1000).toFixed(3))
const side={北:'top',东:'right',南:'bottom',西:'left'}
const limitPan=(x,extent,screen)=>clamp(x,-Math.max(0,(extent-screen)/2+45),Math.max(0,(extent-screen)/2+45))
export function Board({p,selected,select,drag,dragEnd,grid,zoom,panMode,reset,edit,warnings}){
 const wrap=useRef(),track=useRef(null),tap=useRef(false)
 const [[W,H],resize]=useState([0,0]),[pan,slide]=useState([0,0])
 useLayoutEffect(()=>{
  const el=wrap.current
  const size=()=>resize([el.clientWidth,el.clientHeight])
  const watcher=new ResizeObserver(size)
  watcher.observe(el);size()
  return ()=>watcher.disconnect()
 },[])
 useEffect(()=>slide([0,0]),[reset,W,H,p.width,p.depth])
 const mobile=W<600
 const scale=Math.max(.0001,Math.min((W-(mobile?64:110))/p.width,(H-(mobile?110:120))/p.depth,.0432)*zoom)
 const width=p.width*scale,height=p.depth*scale
 const px=limitPan(pan[0],width,W),py=limitPan(pan[1],height,H)
 function start(e,i){
  if(e.button!==0||track.current)return
  e.preventDefault();e.stopPropagation()
  tap.current=false
  if(panMode)i=null
  if(i)select(i.id)
  const el=wrap.current
  track.current={id:i?.id,initial:i,x:e.clientX,y:e.clientY,px,py,which:e.pointerId}
  el.setPointerCapture(e.pointerId)
 }
 function move(e){
  const t=track.current
  if(!t||e.pointerId!==t.which)return
  const x=e.clientX-t.x,y=e.clientY-t.y
  if(!t.moved&&Math.hypot(x,y)<4)return
  t.moved=true
  if(!t.id){slide([limitPan(t.px+x,width,W),limitPan(t.py+y,height,H)]);return}
  const i=p.items.find(a=>a.id===t.id)
  if(!i)return
  const b=rect(i)
  const adjust=(s,d,bound,len)=>Math.round(clamp(Math.round((s+d/scale)/50)*50,len/2,Math.max(len/2,bound-len/2)))
  drag(changeItem(p,i,{x:adjust(t.initial.x,x,p.width,b.w),y:adjust(t.initial.y,y,p.depth,b.h)}))
 }
 function stop(e){
  const t=track.current
  if(!t||e.pointerId!==t.which)return
  track.current=null
  if(t.id&&t.moved)dragEnd()
  else if(t.id&&e.type==='pointerup'&&matchMedia('(max-width:820px)').matches)tap.current=true
 }
 const shift=(i,e)=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i.id);edit();return}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!d)return
  e.preventDefault();select(i.id)
  const b=rect(i),unit=e.shiftKey?200:50
  drag(changeItem(p,i,{x:Math.round(clamp(i.x+unit*d[0],b.w/2,p.width-b.w/2)),y:Math.round(clamp(i.y+unit*d[1],b.h/2,p.depth-b.h/2))}));dragEnd()
 }
 return <div className={'plan-viewport'+(panMode?' is-pan':'')} ref={wrap} onClick={()=>{if(tap.current){tap.current=false;edit()}}} onPointerDown={e=>start(e,null)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
 <div className="plan-board-wrapper" style={{width,height,transform:'translate('+px+'px,'+py+'px)'}}>
 <div className="dim-top">{metres(p.width)} m</div><div className="dim-left"><span>{metres(p.depth)} m</span></div>
 <div className={'floor-plan'+(grid?' show-grid':'')} role="group" aria-label="布场平面图" style={{backgroundSize:1000*scale+'px '+1000*scale+'px'}}>
 {p.floorAsset?.url&&<img className="plan-underlay" src={p.floorAsset.url} draggable={false} alt="场地底图"/>}
 {p.blocks.map((b,n)=><div className={'arch-column'+(clearPath(b)?' clear-path':'')} key={n} title={b.name} style={{width:b.w*scale,height:b.h*scale,left:b.x*scale,top:b.y*scale}}>{b.w*scale>36?b.name:''}</div>)}
 <div className="entrance-mark"/><div className="entrance-label">主入口</div>
 {p.items.map(i=>{
   const box=rect(i),w=box.w*scale,h=box.h*scale,tag=number(p,i),is=i.id===selected
   const color=finishes.find(f=>f[3].test(i.material))?.[2]||'#f4f4f2'
   const warning=warnings.find(t=>t.id===i.id)
   const tiny=w<(W<600?44:55)||h<25,compact=w<85||h<51,face=faceOf(p,i)
   const name=i.name||'未命名'
   return <div key={i.id} role="button" className={'plan-item pin'+(is?' selected':'')+(warning?' blocked':'')+(tiny?' tiny':compact?' compact':'')} data-point={tag} tabIndex={0} aria-pressed={is}
    aria-label={name+' '+i.id+' '+i.code} title={i.code+' · '+name+' · 朝'+face+(warning?' · '+warning.hint:'')}
    style={{left:box.x*scale,top:box.y*scale,width:w,height:h,backgroundColor:color}}
    onKeyDown={e=>shift(i,e)} onPointerDown={e=>start(e,i)}>
    <span className={'plan-item-front face-'+side[face]}/>
    {['tl','tr','bl','br'].map(pos=><span key={pos} className={'sel-handle '+pos}/>)}
    <span className={'point-label'+(tiny?(i.x<p.width*.5?' on-right':' on-left'):'')+(w>60?' wide-mark':'')}>
    <span className="plan-item-code">{tag}</span>
    {(!tiny||W>=600||is)&&<span className="plan-item-name">{name}</span>}
    {!compact&&<span className="plan-item-dim">{metres(i.w)}×{metres(i.kind==='stage'?i.h:i.foot)} m</span>}
    </span>
   </div>
 })}
 </div></div></div>
}
