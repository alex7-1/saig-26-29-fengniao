import React,{useState,useRef,useEffect,useMemo} from 'react'
import {ArrowRight,MapPinned,Pencil,PanelTop,Settings2,Plus,Crosshair,Cloud,Download,Maximize2,Move,RotateCcw,FileText,Image as ImageIcon,Scan,ChevronRight,Check,AlignCenter,Trash2,SlidersHorizontal,Ruler,Layers,Eye,Copy,Landmark,ChevronDown,ChevronUp,Map as MapIcon,Upload} from 'lucide-react'
import {api,Btn,Seg,Field,Input,NumberField,Select,Modal,Notice,Picker,Confirm,Lightbox,edition,steps,fileUrl,imgUrl,sendFile,tableTypes,pictureTypes,fail,tell} from './base.jsx'
import {themes,clamp,rect,frontSpace,footprint,padMm,currency,source,layoutIssues,visualKey,propose,exhibition,market,signature} from '../shared/design.cjs'
import {ProjectDetails,CopyView,Online} from './brief.jsx'
import {ItemEdit,Import} from './items.jsx'
import {attachArt} from './artfiles.js'
function FramePicker({c,close}){
 const {p}=c
 const [box,set]=useState(p.frame),image=useRef(),start=useRef()
 const pos=e=>{const b=image.current.getBoundingClientRect();return [clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1)]}
 return <Modal title="对齐底图" wide onClose={close} foot={<><button className="plain to-left" onClick={()=>set([0,0,1,1])}><RotateCcw/>全图</button><button onClick={close}>取消</button><button className="primary" onClick={()=>{c.set({frame:box});close()}}>对齐</button></>}>
 <p className="help">拖框选中场地边界，对应宽 {padMm(p.width)} 米、深 {padMm(p.depth)} 米。框外的页边和图签将隐藏。</p>
 <div className="aligner"><div ref={image}
 onPointerDown={e=>{start.current=pos(e);e.currentTarget.setPointerCapture(e.pointerId)}}
 onPointerMove={e=>{if(!start.current)return;const [a,b]=start.current,[x,y]=pos(e);if(Math.abs(a-x)>.015&&Math.abs(b-y)>.015)set([Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)])}}
 onPointerUp={()=>start.current=null} onPointerCancel={()=>start.current=null}>
 <img src={fileUrl(p.floor)} draggable="false"/>
 <div style={{left:box[0]*100+'%',top:box[1]*100+'%',width:box[2]*100+'%',height:box[3]*100+'%'}}/>
 </div></div></Modal>
}
function Block({c,close}){
 const [rows,set]=useState([...c.p.blocks])
 function edit(j,o){set(rows.map((b,k)=>k===j?{...b,...o}:b))}
 return <Modal wide title="留空区域" onClose={close} foot={<><button className="plain to-left" onClick={()=>{set([...rows,{name:'留空',x:0,y:0,w:1000,h:1000}])}}><Plus/>加一处</button><button onClick={close}>取消</button>
 <Btn className="primary" run={async()=>{if(rows.some(b=>!b.name||b.x<0||b.y<0||b.w<1||b.h<1||b.x+b.w>c.p.width||b.y+b.h>c.p.depth))throw Error('请核对留空区域的边界');c.set({blocks:rows});await c.flush();close()}}>保存</Btn></>}>
 <p className="help">填入门洞、柱子等不能摆放物料的范围。横距和纵距从场地左上角算起，单位为米。</p>
 {rows.map((b,j)=><div className="block-row" key={j}>
 <Input label="名称" value={b.name} maxLength={14} onChange={name=>edit(j,{name})}/>
 {['x','y','w','h'].map((k,l)=><NumberField key={k} label={['横距','纵距','宽度','深度'][l]} scale={1000} value={b[k]} onChange={v=>edit(j,{[k]:v})}/>)}
 <button className="plain icon red" aria-label="删除留空" onClick={()=>set(rows.filter((_,k)=>k!==j))}><Trash2/></button></div>)}
 {!rows.length&&<div className="empty">暂未划定</div>}</Modal>
}
export function Floor({c,active,pick}){
 const {p}=c
 const box=useRef(),drag=useRef()
 const bad=layoutIssues(p)
 const coord=e=>{const r=box.current.getBoundingClientRect();return [(e.clientX-r.left)/r.width*p.width,(e.clientY-r.top)/r.height*p.depth]}
 function move(item,x,y){
  const {w,d}=footprint(item)
  c.edit(item.id,{x:clamp(Math.round(x/10)*10,Math.ceil(w/2),Math.floor(p.width-w/2)),y:clamp(Math.round(y/10)*10,Math.ceil(d/2),Math.floor(p.depth-d/2))},'move'+item.id)
 }
 const [l,t,w,h]=p.frame
 return <div className="floor-stage">
 <div className="floor-fit" style={{'--ratio':p.width/p.depth,'--ink':themes[p.theme].main}}>
 <div className="planbox" ref={box} style={{'--u':100000/p.width+'%','--v':100000/p.depth+'%'}}>
 {p.floor&&<div className="blueprint"><img src={fileUrl(p.floor)} draggable="false" style={{width:100/w+'%',height:100/h+'%',left:-100*l/w+'%',top:-100*t/h+'%'}}/></div>}
 <b className="dim-x">{padMm(p.width)} 米</b><b className="dim-y">{padMm(p.depth)} 米</b><b className="entrance">入口</b>
 {p.blocks.map((r,j)=><div key={j} className="obstacle" style={{left:r.x/p.width*100+'%',top:r.y/p.depth*100+'%',width:r.w/p.width*100+'%',height:r.h/p.depth*100+'%'}}>{r.name}</div>)}
 {p.items.map(i=>{
   const r=rect(i),err=bad.find(v=>v.id===i.id)
   return <button key={i.id} type="button" className={'plain location-marker '+(active===i.id?'active ':'')+(err?'err':'')}
    title={i.place+' · '+i.name} aria-label={'移动'+i.id}
    style={{left:i.x/p.width*100+'%',top:i.y/p.depth*100+'%',width:r.w/p.width*100+'%',height:r.h/p.depth*100+'%'}}
    onPointerDown={e=>{pick(i.id);const [x,y]=coord(e);drag.current={dx:i.x-x,dy:i.y-y,id:i.id};e.currentTarget.setPointerCapture(e.pointerId)}}
    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){pick(i.id);return}const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();const step=e.shiftKey?500:50;move(i,i.x+step*d[0],i.y+step*d[1])}}}
    onPointerMove={e=>{const v=drag.current;if(!v||v.id!==i.id)return;const [x,y]=coord(e);move(i,x+v.dx,y+v.dy)}}
    onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
    <span>{i.id}</span></button>
 })}
 </div>
 </div>
 <span className="north">北 ↑</span>
 </div>
}
function Lens({c,close}){
 const [v,set]=useState(c.p.view)
 const [preview,draw]=useState(v)
 const [aim,A]=useState(false),anchor=useRef(null)
 function pointer(e){
   const r=e.currentTarget.getBoundingClientRect()
   return [clamp((e.clientX-r.left)*100/r.width,0,100),clamp((e.clientY-r.top)*100/r.height,15,95)]
 }
 function line(e){
   if(!anchor.current)return
   const [x,y]=pointer(e),[l,t]=anchor.current,span=Math.round(Math.abs(x-l))
   if(span<=8)return
   set({...v,span:Math.max(10,span),center:Math.round((x+l)/2),base:Math.round((t+y)/2)})
 }
 useEffect(()=>{const timer=setTimeout(()=>draw(v),240);return()=>clearTimeout(timer)},[v])
 return <Modal title="调整视角" onClose={close} wide foot={<><button className="plain to-left" onClick={()=>set(c.p.view)}>重置视角</button><button onClick={close}>取消</button><Btn className="primary" run={async()=>{c.set({view:v});await c.flush();tell('视角已更新');close()}}>应用</Btn></>}>
 {c.p.photo&&<div className="row between lens-tools"><span className="hint">{aim?'沿远端墙脚，从左端拖到右端。':'后墙底线对应场地最远端。'}</span><button onClick={()=>A(!aim)}>{aim?'看预览':'标后墙'}</button></div>}
 <div className="lens-wrap"><div className={'lens-edit '+(aim?'aim':'')} onPointerDown={e=>{if(aim){anchor.current=pointer(e);e.currentTarget.setPointerCapture(e.pointerId)}}} onPointerMove={line} onPointerUp={e=>{line(e);anchor.current=null}} onPointerCancel={()=>anchor.current=null}>
 <img className="lenspic" draggable="false" alt={aim?'原场地':'排布示意'} src={aim?imgUrl(c.rec,'base'):imgUrl(c.rec,'local')+'&preview='+[preview.base,preview.span,preview.center,preview.zoom].join(',')}/>
 {aim&&<div className="wall-line" style={{left:(v.center-v.span/2)+'%',top:v.base+'%',width:v.span+'%'}}/>}
 </div></div>
 <div className="cols2">{[['base','后墙落点',15,95],['span','后墙宽度',10,130],['center','中线位置',5,95],['zoom','透视强度',.2,1.3]].map(([k,label,min,max])=><Field key={k} label={label} help={v[k]}><input type="range" aria-label={label} min={min} max={max} step={k==='zoom'?.05:1} value={v[k]} onChange={e=>set({...v,[k]:+e.target.value})}/></Field>)}</div>
 </Modal>
}
export function Plan({c}){
 const [artNotes,artNote]=useState([]),[reading,loading]=useState('')
 async function attach(files){
   const {notes}=await attachArt(c,files,loading)
   artNote(notes)
 }
 const {p,rec}=c,[view,V]=useState('render'),[chosen,pick]=useState(p.items[0]?.id),[menu,M]=useState(null),[side,S]=useState('list')
 const active=p.items.find(i=>i.id===chosen)||p.items[0],close=()=>M(null),[draft,setDraft]=useState(null)
 const err=useMemo(()=>layoutIssues(p),[p]),sum=source(p).summary
 const fronts=useMemo(()=>p.items.map(i=>frontSpace(p,i)).filter(Boolean),[p])
 const near=fronts.find(f=>f.close),front=fronts.find(f=>f.id===active?.id)
 const origin=p.origin==='hall'?exhibition():p.origin==='court'?market():null
 const render=!!p.scene?.id&&p.scene.key===visualKey(p)
 const art=origin&&visualKey(origin)===visualKey(p)
 function select(id,change){pick(id);S('list');if(change)V('plan')}
 function pointSelect(id){select(id,false);document.getElementById('list-'+id)?.scrollIntoView({block:'nearest'})}
 const editable=view==='plan'
 const parts={render:'效果图',plan:'点位图',...(p.photo?{base:'原场地'}:{}),...((art||render)?{local:'排布预览'}:{})}
 const src=imgUrl(rec,view)
 useEffect(()=>{if(!parts[view])V('render')},[view,art,render,p.photo])
 return <>
 <div className="subbar">
 <Seg opts={parts} value={view} set={V}/>
 <div className="row"><button className="plain" onClick={()=>M({name:'info'})}><Pencil/>项目资料</button>
 {steps.includes('press')&&<Picker title="批量导稿" extra="plain" multiple accept={pictureTypes} run={attach}><Upload/>批量导稿</Picker>}
 <Btn disabled={!!reading} run={()=>c.download('pack')}><Download/>打包导出</Btn></div>
 </div>
 {reading&&<p className="help">{reading}</p>}
 {artNotes.length>0&&<Notice><span>{artNotes.slice(0,3).join('　')}{artNotes.length>3?' 等 '+artNotes.length+' 项':''}</span><button onClick={()=>artNote([])}>收起</button></Notice>}
 {err.length>0&&<div className="problem"><Notice><span>{err[0].id} {err[0].hint}{err.length>1&&' 等 '+err.length+' 处'}</span><button onClick={()=>select(err[0].id,true)}>去调整</button></Notice></div>}
 {!err.length&&near&&<Notice><span>{near.id} 正面离{near.to}仅 {padMm(near.gap)} 米，请核对观看空间。</span><button onClick={()=>{pointSelect(near.id);V('plan')}}>看位置</button></Notice>}
 {p.scene?.id&&!render&&<Notice><span>布置有变化，暂用排布图。原概念图还在。</span><button onClick={()=>M({name:'recheck'})}>核对原图</button></Notice>}
 {p.items.some(i=>i.pendingPrice)&&<Notice><span>有物料价格未确认，合计暂供参考。</span><button onClick={()=>c.go('quote')}>去核价</button></Notice>}
 <div className="plan-work">
 <section className="drawing">
 {editable?<Floor c={c} active={active?.id} pick={pointSelect}/>:<div className="hero-img">
 <img key={src} src={src} alt={view==='base'?'场地原貌':'活动效果示意'} onClick={()=>M({name:'view'})}/>
 <button className="magnify icon" aria-label="放大" onClick={()=>M({name:'view'})}><Maximize2/></button>
 </div>}
 {editable?<div className="image-options">
 <div className="row"><button className="plain" onClick={()=>M({name:'block'})}><Scan/>留空区域</button>
 {p.floor?<button className="plain" onClick={()=>M({name:'frame'})}><Crosshair/>对齐底图</button>:<Picker accept={pictureTypes} title="导入平面图" extra="plain" run={async f=>{const a=await sendFile(f,'floor');c.set({floor:a.id});M({name:'frame'})}}><MapIcon/>导入底图</Picker>}</div>
 <Btn className="plain" run={()=>c.download('plan')}><Download/>点位图</Btn></div>:<div className="image-options">
 <div className="row"><button className="plain" onClick={()=>M({name:'info',initial:'images'})}><ImageIcon/>换场地</button>
 {view!=='base'&&<button className="plain" onClick={()=>M({name:'lens'})}><SlidersHorizontal/>调整视角</button>}
 </div><div className="row">
 {render&&<button className="plain" onClick={()=>c.set({scene:null})}>恢复排布</button>}
 {view!=='base'&&<button className="plain" onClick={()=>M({name:'cloud'})}><Cloud/>概念图</button>}
 <Btn className="plain" run={()=>c.download(view==='base'?'photo':view==='local'?'local':'view')}><Download/>存图</Btn></div></div>}
 <div className="facts">{[['场地宽深',padMm(p.width)+' × '+padMm(p.depth)+' 米'],['净高',padMm(p.height)+' 米'],['预计到场',p.guests+' 人'],['含税合计','¥ '+currency(sum.gross)]].map(([label,v])=><div key={label}><span>{label}</span><strong>{v}</strong></div>)}</div>
 <div className="bio"><div className="row between"><h3>活动需求</h3><button className="plain" onClick={()=>M({name:'info'})}><Pencil/>修改</button></div><p>{p.brief||'未填写'}</p></div>
 </section>
 <aside className="plan-side">
 <div className="title-line"><div className="under-tabs"><button className={'plain '+(side==='list'?'active':'')} onClick={()=>S('list')}>点位清单 <small>{p.items.length}</small></button><button className={'plain '+(side==='copy'?'active':'')} onClick={()=>S('copy')}>方案文字</button></div>
 {side==='list'&&<div className="row"><button className="plain icon" title="导入点位" aria-label="导入点位" onClick={()=>M({name:'import'})}><Upload/></button><button className="icon dark" aria-label="新点位" onClick={()=>M({name:'item'})}><Plus/></button></div>}</div>
 {side==='copy'?<CopyView c={c} edit={()=>M({name:'info',initial:'copy'})}/>:<>
 <div className="point-list">
 {p.items.map(i=><div key={i.id} id={'list-'+i.id} className={'point-row '+(active?.id===i.id?'selected':'')}>
 <button className="plain point" onClick={()=>select(i.id,true)}><span className={'pid '+(err.some(e=>e.id===i.id)?'wrong':'')}>{i.id}</span><div><b>{i.name}</b><small>{i.place}</small></div>
 <div><span>{i.w} × {i.h}</span><small>{i.material}　× {i.qty}</small></div></button>
 <button className="plain icon" aria-label={'编辑'+i.id} onClick={()=>M({name:'item',id:i.id})}><Pencil/></button></div>)}
 </div>
 {active&&<section className="selected-item">
 <div className="row between"><h3>{active.id}　{active.name}</h3><button className="plain" onClick={()=>M({name:'item',id:active.id,copy:true})}><Copy/>复制</button></div>
 <div className="row location flex-wrap"><span>距左 {padMm(active.x)} 米</span><span>距上 {padMm(active.y)} 米</span><span>{active.rot}°</span>{front&&front.gap>=0&&<span className={front.close?'red':''}>前方 {padMm(front.gap)} 米</span>}</div>
 <div className="row"><button onClick={()=>M({name:'item',id:active.id})}><Ruler/>改尺寸</button><button onClick={()=>{V('plan');c.edit(active.id,{rot:active.rot?0:90})}}><RotateCcw/>旋转</button><Btn className="plain" run={()=>c.download('bom')}><Download/>清单</Btn></div>
 </section>}
 </>}
 </aside></div>
 {menu?.name==='info'&&<ProjectDetails c={c} close={close} initial={menu.initial}/>}
 {menu?.name==='item'&&<ItemEdit c={c} close={close} id={menu.id} copy={menu.copy} after={id=>select(id,editable)}/>}
 {menu?.name==='import'&&<Import c={c} kind="points" close={close} after={o=>select(o.items[0].id,true)}/>}
 {menu?.name==='frame'&&<FramePicker c={c} close={close}/>}
 {menu?.name==='block'&&<Block c={c} close={close}/>}
 {menu?.name==='lens'&&<Lens c={c} close={()=>{V('render');close()}}/>}
 {menu?.name==='view'&&<Lightbox src={src} close={close} title={parts[view]}/>}
 {menu?.name==='recheck'&&p.scene?.id&&<Modal wide title="核对原图" onClose={close} foot={<><button onClick={close}>暂不使用</button><button onClick={()=>M({name:'cloud'})}>重新绘制</button><Btn className="primary" run={async()=>{c.set({scene:{...p.scene,key:visualKey(p)}});await c.flush();V('render');close();tell('已保留原图')}}>沿用原图</Btn></>}>
 <img className="lenspic" src={fileUrl(p.scene.id)} alt="原概念图示意"/>
 <p className="help">请对照「{p.title}」的场地、物料和摆放位置。沿用后，这张示意图会写入客户方案。</p></Modal>}
 {menu?.name==='cloud'&&<Online p={p} type="art" close={close} success={r=>{setDraft(r);M({name:'review'})}}/>}
 {menu?.name==='review'&&draft&&<Modal wide title="概念图示意" onClose={close} foot={<><button onClick={close}>不用这张</button><Btn className="primary" run={async()=>{c.set({scene:{id:draft.file.id,key:visualKey(p)}});await c.flush();V('render');close()}}>用作示意</Btn></>}>
 <img className="lenspic" src={fileUrl(draft.file.id)} alt="概念图示意"/>
 <div className="row"><span className="chip">人工智能生成</span>{draft.review&&<b className={draft.review.match?'green':'red'}>{draft.review.match?'标题一致':'请核对标题'}　{draft.review.title}</b>}</div>
 <p className="help">{draft.error||draft.review?.tip} 请核对点位与现场差异。</p></Modal>}
 </>
}
