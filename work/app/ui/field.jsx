import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'





import {CircleAlert} from 'lucide-react'
import {Camera,Check,Plus,ChevronRight,Search,ImagePlus,ImageIcon,RefreshCw,ShieldCheck,ArrowUp,ArrowLeft,CloudOff,LoaderCircle,MapPin,RotateCcw} from 'lucide-react'
import {seal,unseal} from '../shared/transport.cjs'
import {imageAddress} from '../shared/images.cjs'
import {Picker,Toast,Modal,Notice,Lightbox,Busy,Btn,Empty,tell,fail,flags} from './base.jsx'
import './common.css'
import './mobile.css'
import {initTheme} from '../studio/theme.js'
import {ThemeToggle} from '../studio/theme-toggle.jsx'
initTheme()
function readInvite(){
 let value=location.hash.slice(1)
 try{if(!value)value=sessionStorage.getItem('work')}catch{}
 if(location.hash)history.replaceState(null,'','/')
 if(!/^[a-f0-9]{64}$/.test(value))return null
 try{sessionStorage.setItem('work',value)}catch{}
 return value
}
let inviteKey=readInvite()
const ended='联机已结束，请向负责人重新扫码'
async function call(action,data={}){
 if(!inviteKey)throw Error(ended)
 const request=Array.from(crypto.getRandomValues(new Uint32Array(2))).join('.')
 let res
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),60000)
 try{res=await fetch('/field',{method:'POST',headers:{'content-type':'application/octet-stream'},body:seal({action,request,...data},inviteKey),signal:abort.signal})}catch{throw Error('连接中断，请确认手机与电脑在同一网络')}finally{clearTimeout(timer)}
 if([403,404,410].includes(res.status)){inviteKey=null;try{sessionStorage.removeItem('work')}catch{};throw Error(ended)}
 if(!res.ok)throw Error('本次未送达，请稍后重试')
 const out=unseal(new Uint8Array(await res.arrayBuffer()),inviteKey)
 if(!out.ok)throw Error(out.error)
 if(request!==out.request)throw Error('送达状态不明，请刷新确认')
 return out.r
}
async function reduce(file){
 const url=URL.createObjectURL(file)
 try{
   const img=new Image()
   img.src=url
   await img.decode()
   const cv=document.createElement('canvas'),s=Math.min(1,1820/Math.max(img.naturalWidth,img.naturalHeight))
   cv.width=Math.round(img.naturalWidth*s);cv.height=Math.round(img.naturalHeight*s)
   const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,cv.width,cv.height)
   return cv.toDataURL('image/jpeg',.91).split(',')[1]
 }catch{throw Error('手机无法读取这张照片，请换一张')}
 finally{URL.revokeObjectURL(url)}
}
const prev=new Map()
function Photo({i,zoom}){
 const ref=useRef(),[src,set]=useState(null)
 useEffect(()=>{
   let active=true
   const load=()=>{if(!active)return
    if(prev.has(i.sig))set(prev.get(i.sig))
    else call('ref',{point:i.id}).then(r=>{const s=imageAddress(r.image);if(prev.size>50)prev.delete(prev.keys().next().value);prev.set(i.sig,s);if(active)set(s)}).catch(()=>{})}
   const watch=new IntersectionObserver(obs=>{if(obs.some(e=>e.isIntersecting)){watch.disconnect();load()}},{rootMargin:'200px'})
   watch.observe(ref.current)
   return()=>{active=false;watch.disconnect()}
 },[i.sig])
 return <button ref={ref} className="plain reference" onClick={()=>src&&zoom({src,title:i.place+' · 参考图'})}>{src?<img src={src} alt="参考图"/>:<ImageIcon/>}</button>
}
function FieldApp(){
 const [p,set]=useState(null),[err,E]=useState(''),[q,Q]=useState(''),[tab,T]=useState('all'),[pic,zoom]=useState(null),[counts,K]=useState({}),[busy,B]=useState(''),[retry,R]=useState(null),[receipt,G]=useState(null)
 const pending=useRef(false),seq=useRef(0)
 async function refresh(){
   const my=++seq.current
   try{const r=await call('list');if(my!==seq.current)return;set(r);E('')}
   catch(e){E(e.message);if(e.message===ended){set(null);R(null);prev.clear();try{sessionStorage.removeItem('work')}catch{}}}
 }
 useEffect(()=>{refresh();const id=setInterval(()=>{if(!pending.current&&!document.hidden)refresh()},14000)
 return()=>clearInterval(id)},[])
 async function send(i,file,again=null){
  pending.current=true;B(i.id);R(null)
  const count=counts[i.id]??i.qty
  let data=again
  try{
   const photo=again?.photo||await reduce(file)
   if(!again&&(String(count).trim()===''||!Number.isInteger(+count)||+count<0||+count>999999))throw Error('请填写实到件数')
   data=again||{point:i.id,sig:i.sig,count:+count,photo,ticket:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('.')}
   const a=await call('submit',data)
   G({i,...a});tell(i.id+' 打卡已送达')
   await refresh()
  }catch(e){if(data&&e.message!==ended&&!e.message.includes('重拍'))R({i,data});E(e.message)}
  finally{pending.current=false;B('')}
 }
 if(!p)return err?<Empty title="现场打卡"><p>{err}</p><Btn run={refresh}>重新连接</Btn></Empty>:<Busy text="读取点位"/>
 const list=p.items.filter(i=>(tab==='all'||(tab==='todo'?i.status!=='done':i.status===tab))&&[i.id,i.place,i.name,i.code].join('').toLowerCase().includes(q.toLowerCase().trim()))
 const done=p.items.filter(i=>i.status==='done').length
 const index=receipt?p.items.findIndex(i=>i.id===receipt.i.id):-1
 const rest=index<0?[]:[...p.items.slice(index+1),...p.items.slice(0,index)]
 const upcoming=rest.find(i=>!i.at)||rest.find(i=>i.status==='missing'||i.status==='wrong')||rest.find(i=>i.status==='pending')
 function next(){
   if(!upcoming)return
   Q(upcoming.id);T('all');G(null);window.scrollTo(0,0)
 }
 return <><header className="mobile-header">
 <div className="row between"><span className="row mini-brand"><img src="/bird.svg"/>现场打卡</span><span className="row"><Btn className="plain" run={refresh}><RefreshCw/>刷新</Btn><ThemeToggle className="plain"/></span></div>
 <h1>{p.title} {p.drill&&<b className="chip">模拟订单</b>}</h1><div className="row between"><span className="row"><MapPin/>{p.venue}</span><b>已完成 {done} / {p.items.length}</b></div></header>
 <main className="field-main"><section className="mobile-tools"><div className="row mobile-tabs">{[['all','全部'],['todo','未完成'],['wrong','不符'],['pending','复核']].map(([key,title])=><button key={key} className={'plain '+(tab===key?'on':'')} onClick={()=>T(key)}>{title}</button>)}</div>
 <div className="mobile-search"><Search/><input aria-label="搜索点位" placeholder="查点位或物料" value={q} onChange={e=>Q(e.target.value)}/>{q&&<button className="plain" onClick={()=>Q('')}>清空</button>}</div></section>
 {(err||retry)&&<Notice><span>{retry?retry.i.id+' '+(err||'有照片待上传'):err}</span>{retry?<><button onClick={()=>{R(null);E('')}}>放弃</button><button onClick={()=>send(retry.i,null,retry.data)}>重传</button></>:<button onClick={refresh}>重连</button>}</Notice>}
 {receipt&&<div className={'receipt '+receipt.status}>{receipt.status==='done'?<Check/>:<CircleAlert/>}<span>{receipt.i.id} 已送达 · {flags[receipt.status]}<small>{receipt.reason}</small></span><div className="receipt-nav">{upcoming&&<button className="plain" onClick={next}>下一处 {upcoming.id}</button>}<button className="plain" onClick={()=>G(null)}>收起</button></div></div>}
 {list.map(i=><article key={i.id} className="field-card">
 <div className="row between"><h3><span>{i.id}</span>{i.place}</h3><b className={'chip '+(i.at?i.status:'unseen')}>{i.at?flags[i.status]:'未打卡'}</b></div>
 <section><Photo i={i} zoom={zoom}/><div><h4>{i.name}　× {i.qty}</h4><p>{i.code}</p><p>{i.w} × {i.h} 毫米</p><p>{i.material}</p>
 <label>实到<input aria-label={i.id+'实到'} type="number" inputMode="numeric" value={counts[i.id]??i.qty} min={0} max={999999} onChange={e=>K({...counts,[i.id]:e.target.value})}/></label></div></section>
 {i.reason&&!(receipt?.i?.id===i.id&&receipt?.reason===i.reason)&&<p className="reason">{i.reason}</p>}
 <div className="row actions">
 <Picker title={i.id+'选照片'} accept="image/*" disabled={!!busy||!!retry} extra="plain" run={file=>send(i,file)}><ImagePlus/>相册</Picker>
 <Picker title={i.id+'拍照打卡'} accept="image/*" capture="environment" disabled={!!busy||!!retry} extra={i.status==='done'?'dark':'primary'} run={file=>send(i,file)}><Camera/>{i.at?'补拍':'拍照打卡'}</Picker></div>
 </article>)}
 {!list.length&&<Empty title={tab==='todo'?'这一组已完成':'暂无点位'}><button onClick={()=>{T('all');Q('')}}>查看全部</button></Empty>}
 <p className="legal"><ShieldCheck/>照片仅供本项目内部验收</p>
 </main>
 {pic&&<Lightbox {...pic} close={()=>zoom(null)}/>}
 <Toast/></>
}
createRoot(document.getElementById('root')).render(<FieldApp/>)
