import React,{useEffect,useState} from 'react'
import {Glyph} from './key-glyph'
import {FolderOpen,ArrowUpRight,Trash2,FileUp,Undo2} from 'lucide-react'
import {initial,kinds,halls,palettes,make,storage,readProject,saveOrder,pal,source,cash,id} from './model'
import {native} from './native'
import {Logo,Field,Num,Themes,Pick,Seg,Dialog,toast,fail} from './common'
import {Art} from './art'
import {useLink,LinkInfo} from './creative'
import {Planner} from './planner'
import {viaPhone} from './link'
import {ThemeToggle} from './theme-toggle'
export function Cover({p,assigned=false}){
 const demo=assigned?p:make({...p,title:p.title.trim()||'展览现场',venue:p.venue||'蜂鸟布场',kind:'展览',width:18000,depth:15000})
 const [n,main,bg,sun]=pal(p)
 const art=demo.items.filter(i=>i.print)
 const front=assigned?(art.find(i=>i.kind==='main'&&i.w>=i.h)||art.find(i=>i.w>i.h&&i.kind!=='desk')):demo.items[0]
 const side=assigned?(art.find(i=>i.kind==='welcome'&&i.h>=i.w)||art.find(i=>i!==front&&i.h>=i.w)):{...demo.items[4],ink:1,word:p.stations?.split(/[、，,]/)[0]||'序章'}
 const desk=assigned?art.find(i=>i.kind==='desk'&&i!==front&&i!==side):demo.items[2]
 const fit=(item,max,high)=>assigned?{width:Math.min(max,item.w*high/item.h)+'%'}:undefined
 return <div className="preview" style={{'--base':main,'--paper':bg,'--sun':sun}}>
 <div className="roof"/><div className="brights"/><div className="gallerywall"/><div className="rail"/>
 {front&&<div className="set" style={fit(front,61,33)}><Art p={demo} i={front}/></div>}
 {side&&<div className="sign" style={fit(side,15.5,35)}><Art p={demo} i={side}/></div>}
 {desk&&<div className="desk" style={fit(desk,34,19)}><Art p={demo} i={desk}/></div>}
 <div className="glow"/><div className="roomlabel"><span>{p.width/1000} × {p.depth/1000} 米</span><span>{n}　/　布置示意</span></div></div>
}
export function SizeFields({p,edit}){return <div className="trio wide">{[['width','面宽',4000,80000],['depth','进深',4000,80000],['height','净高',2100,18000]].map(([k,t,min,max])=><Num key={k} label={t} suffix="米" value={p[k]} min={min} max={max} scale={1000} step="any" onChange={v=>edit({[k]:v})}/>)}</div>}
export function Home({enter,open,seed}){
 const first=()=>{
  const base=initial()
  if(!seed?.draft)return base
  const {kind,theme,...fields}=seed.draft
  return {...base,...fields,kind:kinds[kind]||base.kind,theme:Object.keys(palettes)[theme]||base.theme}
 }
 const connect=useLink(),[info,display]=useState(false)
 const [planning,plan]=useState(seed?.action==='plan')
 const [brief,write]=useState(seed?.brief||{company:'',goal:'',topic:''})
 const [p,set]=useState(first),[orders,list]=useState([]),[pending,ask]=useState(null),[busy,hold]=useState(false)
 const edit=d=>set(q=>({...q,...d}))
 const refresh=async()=>list(await storage.getAll())
 useEffect(()=>{refresh().catch(fail)},[])
 const last=orders.filter(t=>!t.archived),[archive,arch]=useState(false)
 async function start(e){e?.preventDefault();if(!p.title.trim()){toast('先填活动名称',true);return}hold(true);try{await enter(make(p))}catch(e){fail(e)}finally{hold(false)}}
 const load=async file=>enter(await readProject(file))
 useEffect(()=>{
  if(!seed)return
  if(seed.action==='create'){start();return}
  if(seed.action==='import'&&seed.file){load(seed.file).catch(fail);return}
  if(seed.action==='connect'){display(true);return}
  if(seed.action==='archive'){arch(true);return}
  const elem=document.querySelectorAll('.neworder input, .intake input, .intake textarea')[seed.idx]
  if(elem){
   elem.focus({preventScroll:true})
   if(seed.sel[0]!=null&&['text','textarea'].includes(elem.type))elem.setSelectionRange(...seed.sel)
  }
 },[])
 const recent=archive?orders.filter(t=>t.archived):last
 return <><header className="homehead"><Logo go={()=>window.scrollTo(0,0)}/><div className="actions">{native?<button className="flat" onClick={()=>location.href='/'}>原工作台</button>:<button className="flat" onClick={()=>display(true)}>{connect?(viaPhone()?'本人创作':'已连接'):'连接创作'}</button>}{orders.length>0&&<button className="flat" onClick={()=>document.getElementById('recent').scrollIntoView()}><FolderOpen/>我的项目</button>}<Pick onFile={load} accept=".fengniao,.json"><FileUp/>导入项目</Pick><ThemeToggle/></div></header>
 <main className="home"><div className="worktop">
 <section className="intake">
 <div className="marker"><i/>蜂鸟 · 活动策划师</div>
 <h1>这场活动怎么做？</h1>
 <Field label="公司业务" placeholder="做什么生意，服务谁？" maxLength={200} value={brief.company} onChange={company=>write({...brief,company})}/>
 <Field label="活动目标" area rows={3} maxLength={1800} placeholder="比如想让附近企业试订咖啡，不确定要不要办试饮会" value={brief.goal} onChange={goal=>write({...brief,goal})}/>
 <Field label="意向主题" maxLength={80} placeholder="还没想好可留空" value={brief.topic} onChange={topic=>write({...brief,topic})}/>
 <button className="primary" data-planner="" onClick={()=>plan(true)}>开始策划<ArrowUpRight/></button>
 <a href="#manual">已有方案，直接布场 ↓</a>
 </section>
 <div className="showcase"><Cover p={{...p,title:brief.topic||p.title||'展览现场'}}/><div className="coverfoot"><span>手动配色</span><Themes p={p} set={theme=>edit({theme})}/></div></div></div>
 <form id="manual" className="neworder" onSubmit={start}><div className="marker"><i></i>手动布场</div>
 <h1>新建布场</h1>
 <Field label="活动名称" maxLength={32} placeholder="写下活动名称" value={p.title} onChange={v=>edit({title:v})} required/>
 <div className="formrow"><Field label="活动场地" placeholder="场馆或展厅" value={p.venue} onChange={v=>edit({venue:v})} maxLength={50}/><Field type="date" label="活动日期" value={p.eventDate} onChange={v=>edit({eventDate:v})}/></div>
 <SizeFields p={p} edit={edit}/>
 <Seg options={Object.fromEntries(kinds.map(k=>[k,k==='自定'?'空场':k]))} value={p.kind} choose={kind=>edit({kind})}/>
 <button className="primary start" type="submit" disabled={busy}>{p.kind==='自定'?'打开空场':'开始布置'}<Glyph name="map"/></button></form>
 {planning&&<Planner brief={brief} write={write} base={p} enter={enter} close={()=>plan(false)} connect={()=>display(true)}/>}
 <section className="latest" id="recent"><div className="space"><h2>{archive?'回收站':'我的项目'} <small>{recent.length}</small></h2><button className="flat" onClick={()=>arch(!archive)}>{archive?<><Undo2/>返回</>:<><Trash2/>回收站</>}</button></div>
 {recent.map(q=><div key={q.uid} className="order"><button className="ordername" disabled={archive} onClick={()=>open(q)}><span className="square" style={{background:pal(q)[1]}}>{q.title.slice(0,1)}</span><div><h3>{q.practice?'[演练] ':''}{q.title}</h3><span>{q.venue||'场地待定'}　{q.items.length} 个点位</span></div></button><span className="orderdate">{new Date(q.updated).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}</span>
 <div className="actions">{archive?<><button onClick={async()=>{await storage.set({...q,archived:false});await refresh();arch(false)}}>恢复</button><button aria-label="彻底删除" onClick={()=>ask(q)} className="icon"><Glyph name="bin"/></button></>:<>
 <button aria-label="下载项目" title="下载项目" className="icon" onClick={()=>saveOrder(q)}><Glyph name="export"/></button>
 <button aria-label="复制项目" title="复制项目" className="icon" onClick={()=>enter({...q,title:q.title+' 副本',uid:id(),updated:Date.now()})}><Glyph name="copy"/></button>
 <button aria-label="移到回收站" title="移到回收站" className="icon" onClick={async()=>{await storage.set({...q,archived:true});await refresh();toast('已移到回收站')}}><Glyph name="bin"/></button>
 <button className="open" onClick={()=>open(q)}>继续<ArrowUpRight/></button></>}</div></div>)}
 {!recent.length&&<p className="muted">{archive?'回收站为空':native?'项目保存在本机，换设备前请下载。':'项目保存在这个浏览器。换设备前，先下载项目。'}</p>}</section></main>
 <footer className="bottom"><a href={__RESOURCES__.notices} target="_blank" rel="noopener noreferrer">组件许可</a><span>设计示意 · 尺寸以现场复尺为准</span></footer>
 {info&&<LinkInfo close={()=>display(false)}/>}
 {pending&&<Dialog close={()=>ask(null)} title="彻底删除" foot={<><button onClick={()=>ask(null)}>取消</button><button className="primary fn-danger" onClick={async()=>{await storage.remove(pending.uid);ask(null);await refresh()}}>彻底删除</button></>}><p>删除「{pending.title}」后无法恢复。</p></Dialog>}</>
}
