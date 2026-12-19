import React,{Component,useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {storage,saveOrder,normalize,id} from './model'
import {Toast,toast,fail,Logo,Dialog} from './common'
import {Home} from './home'
import {Details,Plan} from './plan'
import {Quote} from './quote'
import {Press} from './press'
import {Hub} from './hub'
import {Site,useField,Worker} from './site'
import {getField} from './handoff'
import {native} from './native'
import {initTheme} from './theme.js'
import {ThemeToggle} from './theme-toggle'
import './base.css'
import './hub.css'
import './workspace.css'
import './studio-desk.css'
import './modules.css'
import './clips.css'
import {TakeStill} from './clips'
import {Glyph} from './key-glyph'
import {FileSave} from './file-save'
import './keys.css'
initTheme()
const sections={plan:'场地布置',quote:'物料报价',site:'现场验收',press:'印刷出件',hub:'交付中心'}
const pages={plan:Plan,quote:Quote,press:Press,site:Site,hub:Hub}
class Guard extends Component{
 state={error:false}
 static getDerivedStateFromError(){return {error:true}}
 render(){return this.state.error?<main className="board"><h1>这一页未能打开</h1><p>重新打开后可从我的项目继续。</p><button className="primary" onClick={()=>location.reload()}>返回首页</button></main>:this.props.children}
}
function Workspace({order,returnHome,branch,first,wasSaved}){
 const [view,setView]=useState('map')
 const [p,set]=useState(order),[selected,select]=useState(order.items[0]?.id),[step,stepTo]=useState(first||(order.practice?'site':'plan')),[dialog,show]=useState(''),[saved,status]=useState(wasSaved?'已保存':'未保存')
 const history=useRef({back:[],redo:[],before:null}),live=useRef(order),tick=useRef(0),editing=useRef(null)
 const synced=useRef(wasSaved?order:null),flight=useRef(null)
 const persist=q=>{
   clearTimeout(tick.current)
   const prev=flight.current
   if(prev?.value===q)return prev.done
   if(!prev&&synced.current===q)return Promise.resolve()
   const task={value:q}
   const write=async()=>{
    try{
     if(prev)await prev.done.catch(()=>{})
     await storage.set(q)
     synced.current=q
     if(live.current===q)status('已保存')
    }catch(e){if(live.current===q)status('未保存');throw e}
    finally{if(flight.current===task)flight.current=null}
   }
   flight.current=task;task.done=write()
   return task.done
 }
 const commit=q=>persist(q).catch(e=>{if(q===live.current)fail(e)})
 const put=q=>{const next={...q,updated:Date.now()};live.current=next;set(next);status('保存中');clearTimeout(tick.current);tick.current=setTimeout(()=>commit(next),420)}
 const change=q=>{
  const past=live.current
  if(past.priced&&q.priced&&past.items!==q.items&&JSON.stringify(past.items.map(a=>[a.id,a.code,a.w,a.h,a.qty,a.price,a.unit,a.rate,a.material]))!==JSON.stringify(q.items.map(a=>[a.id,a.code,a.w,a.h,a.qty,a.price,a.unit,a.rate,a.material])))q={...q,priced:false}
  return q
 }
 const push=old=>{const h=history.current;h.back.push(old);if(h.back.length>60)h.back.shift();h.redo=[]}
 const update=q=>{
   let field=document.activeElement
   if(!['INPUT','TEXTAREA'].includes(field?.tagName))field=null
   if(!field||field!==editing.current)push(live.current)
   editing.current=field
   put(change(q))
 }
 const drag=q=>{const h=history.current;if(!h.before)h.before=live.current;put(q)}
 const dragEnd=()=>{const h=history.current;if(h.before){push(h.before);h.before=null;set({...live.current})}}
 const jump=(from,to)=>{const a=history.current[from].pop();if(!a)return;history.current[to].push(live.current);editing.current=null;put(a)}
 const home=async()=>{clearTimeout(tick.current);try{await persist(live.current);if(synced.current===live.current)returnHome()}catch{saveOrder(live.current);toast('本机未保存，请保存项目副本',true)}}
 const go=s=>{if(s==='plan'&&step!=='plan')setView('map');stepTo(s);show('');window.scrollTo(0,0)}
 useEffect(()=>{
  const dirty=()=>synced.current!==live.current
  const flush=()=>{if(dirty()&&document.visibilityState!=='visible')commit(live.current)}
  const leaving=e=>{if(!dirty())return;commit(live.current);e.preventDefault();e.returnValue=true}
  const out=()=>{editing.current=null}
  const keys=e=>{if(e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return
   if(e.ctrlKey||e.metaKey){if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?jump('redo','back'):jump('back','redo')}if(e.key.toLowerCase()==='s'){e.preventDefault();saveOrder(live.current)}}}
  window.addEventListener('beforeunload',leaving);document.addEventListener('visibilitychange',flush);document.addEventListener('focusout',out);window.addEventListener('keydown',keys)
  return()=>{window.removeEventListener('beforeunload',leaving);document.removeEventListener('visibilitychange',flush);document.removeEventListener('focusout',out);window.removeEventListener('keydown',keys);clearTimeout(tick.current)}
 },[])
 const access=useField(live,update,persist)
 const practice=async()=>{
  try{
   const v=live.current
   await persist(v)
   const fork={...v,uid:id(),updated:Date.now(),practice:true,original:null,importedOriginal:null,items:v.items.map(t=>({...t,refAsset:null,records:[],status:'missing'}))}
   await storage.set(fork);branch(fork);window.scrollTo(0,0)
  }catch(e){fail(e)}
 }
 const Page=pages[step],props={p,access,live,update,select,selected,go,practice,details:()=>show('details'),drag,dragEnd}
 const historyTools=<><button aria-label="撤销" title="撤销" className="tool-btn" disabled={!history.current.back.length} onClick={()=>jump('back','redo')}><Glyph name="undo"/></button><button aria-label="重做" title="重做" className="tool-btn" disabled={!history.current.redo.length} onClick={()=>jump('redo','back')}><Glyph name="redo"/></button></>
 return <div className={'app-shell fn-work '+(step==='plan'?'fn-edit':'fn-page fn-'+step)}>
 <header className="desktop topbar"><div className="brand-group"><button className="brand-logo" onClick={home} aria-label="我的项目" title="我的项目"><img src="./bird.svg" alt=""/>蜂鸟布场</button>
 <span className="brand-sep"/><button className="project-meta" onClick={props.details} title={p.title}><strong>{p.title}</strong></button></div>
 <nav className="module-nav" aria-label="工作台模块">{Object.entries(sections).map(([v,n],j)=><button key={v} aria-label={n} onClick={()=>go(v)} className={'module-tab'+(v===step?' active':'')} aria-current={v===step?'page':undefined}><span aria-hidden="true" className="tab-num">0{j+1}</span>{n}</button>)}</nav>
 <div className="topbar-actions">
 {step==='plan'?<div className="view-switch" role="group" aria-label="视图切换">{[['map','平面图','2D','平面'],['room','看展厅','3D','展厅']].map(([k,label,mode,text])=><button className={'view-btn'+(view===k?' active':'')} key={k} aria-label={label} aria-pressed={view===k} title={label} onClick={()=>setView(k)}><Glyph name={k}/><span className="mode-unit">{mode} </span>{text}</button>)}</div>:<><span className="save-state">{saved}</span><div role="group" aria-label="操作历史" className="page-history">{historyTools}</div></>}
 <ThemeToggle className="view-btn"/>
 <TakeStill {...props} step={step}/>
 <button onClick={()=>saveOrder(p)} title="下载项目" aria-label="下载项目" className="btn-primary fn-export"><Glyph name="export"/>导出</button></div>
 </header>
 {p.practice&&<div className="practice-flag">演练副本 · 进度不计入原项目</div>}
 <Page {...props} view={view} setView={setView} historyTools={historyTools} saved={saved}/>
 {dialog==='details'&&<Details {...props} close={()=>show('')}/>}</div>
}
function App({early}){
 const seed=useRef(early),failed=useRef(null)
 const [order,open]=useState(null),[start,jump]=useState(''),[progress,wait]=useState(''),[failure,issue]=useState('')
 useEffect(()=>{
   if(!native||!location.hash.startsWith('#project='))return
   const project=location.hash.slice(9)
   wait('读取原项目')
   import('./bridge').then(m=>m.migrate(project,wait)).then(q=>{
    history.replaceState(null,'',location.pathname);jump('hub');open(q)
    toast('已另存到交付中心，原项目保留')
   }).catch(e=>issue(e.message)).finally(()=>wait(''))
 },[])
 if(progress||failure)return <main className="board"><div className="heading"><h1>{failure?'暂时无法导入':'准备交付副本'}</h1></div><p>{failure||progress}</p>{failure&&<div className="actions"><button onClick={()=>location.href='/'}>返回工作台</button><button onClick={()=>location.reload()}>重新导入</button></div>}</main>
 async function enter(q){try{await storage.set(q);failed.current=null}catch(e){failed.current=q;fail(e)}open(q);window.scrollTo(0,0)}
 if(order)seed.current=null
 return <Guard><Toast/><FileSave/>{order?<Workspace key={order.uid} wasSaved={order!==failed.current} order={order} first={start} branch={q=>{jump('');open(q)}} returnHome={()=>{jump('');open(null)}}/>:<Home seed={seed.current} enter={enter} open={open}/>}</Guard>
}
const fieldSession=getField()
if(fieldSession)document.documentElement.dataset.fnField='yes'
const root=document.getElementById('root')
const mount=early=>createRoot(root).render(fieldSession?<Guard><Worker s={fieldSession}/></Guard>:<App early={early}/>)
if(!fieldSession&&!native&&root.takeFirst)root.takeFirst().then(mount,()=>mount())
else mount()
