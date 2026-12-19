import React,{useEffect,useRef,useState} from 'react'
import {Glyph} from './key-glyph'
import {Camera,ChevronLeft,Maximize2,QrCode,RefreshCw,Search,ImagePlus} from 'lucide-react'
import {id,faceOf,changeItem,storage,download,fname} from './model'
import {hash,isAsset} from './artfile'
import {latest,records,inspect,append,review,totals,date,compress,states,progressSheet} from './checks'
import {beginShare,linkOf,stopShare,refreshShare,ver,fieldKey,getBoard,postReport,nextReport,ackReport} from './handoff'
import {Heading,Dialog,Pick,Field,Num,fail,toast} from './common'
import {Art} from './art'
import './site.css'
import {ThemeToggle} from './theme-toggle'

const pics='image/jpeg,image/png,image/webp,image/avif,image/bmp'
const retrieve=uid=>{try{const s=JSON.parse(sessionStorage.getItem(fieldKey+uid));if(s?.until>Date.now())return s}catch{}return null}
const submitted=(p,uid)=>p.items.some(i=>records(i).some(r=>r.uid===uid))
export function useField(live,update,persist=storage.set){
 const key=fieldKey+live.current.uid
 const [session,set]=useState(()=>retrieve(live.current.uid)),[status,mark]=useState(''),job=useRef(null)
 const receipt=useRef(null)
 const save=s=>{if(s)sessionStorage.setItem(key,JSON.stringify(s));else sessionStorage.removeItem(key);receipt.current=null;set(s);mark('')}
 const receive=async(s,alive)=>{
  if(job.current||!s)return
  const lock=job.current=Symbol()
  try{
   let count=0
   for(let j=0;j<20&&alive();j++){
    const r=await nextReport(s,()=>{if(alive())mark('正在接收照片')})
    if(!r||!alive())break
    let p=live.current
    if(!submitted(p,r.uid)){
     const i=p.items.find(x=>x.id===r.id)
     if(!i){await ackReport(s,r.uid);mark('已移除的点位收到打卡');continue}
     const version=r.version===await ver(p,i)?undefined:'旧版点位'
     let rec
     try{rec=await inspect(p,i,{...r,source:'手机',version});rec.ttSuit=r.ttSuit}
     catch{await ackReport(s,r.uid);mark('有照片无法读取，请重新拍摄');continue}
     if(!alive())break
     p=live.current
     if(!p.items.some(x=>x.id===i.id))continue
     update(append(p,i.id,rec))
    }
    await persist(live.current)
    if(!alive())break
    // Show a durable local receipt even if the acknowledgement or the next
    // poll fails. A retry of the same packet must not add another record.
    if(receipt.current?.uid!==r.uid){
     const total=(receipt.current?.total||0)+1
     const note='收到 '+total+' 张打卡照片'
     receipt.current={uid:r.uid,note,total}
     if(++count===1)toast(note)
    }
    mark(receipt.current.note)
    await ackReport(s,r.uid)
   }
   if(alive())mark(old=>old.includes('断开')?(receipt.current?.note||'已连接'):old)
  }catch(e){if(!alive())return
   if(e.expired){save(null);toast('打卡入口已关闭',true)}
   else if(e.invalidPacket)mark('照片不完整，请补拍')
   else if(e?.name==='QuotaExceededError')mark('本机空间不足，照片未接收')
   else mark((receipt.current?receipt.current.note+' · ':'')+'连接断开，正在重试')
  }finally{if(job.current===lock)job.current=null}
 }
 useEffect(()=>{
  if(!session)return
  let active=true
  const poll=()=>receive(session,()=>active)
  poll()
  const timer=setInterval(poll,4500)
  // A hidden tab may have its timer suspended. Resume immediately, sharing the poll lock.
  const resume=()=>{if(active&&!document.hidden)poll()}
  document.addEventListener("visibilitychange",resume)
  window.addEventListener("focus",resume)
  window.addEventListener("online",resume)
  return ()=>{
   active=false;clearInterval(timer)
   document.removeEventListener("visibilitychange",resume)
   window.removeEventListener("focus",resume)
   window.removeEventListener("online",resume)
  }
 },[session])
 return {session,save,status}
}
function Share({p,access,close}){
 const {session:s,save,status}=access
 const [qr,code]=useState(''),[busy,wait]=useState(false),[error,warn]=useState(''),[confirm,ask]=useState(false)
 const link=s?linkOf(s):''
 useEffect(()=>{if(!link)return
  let live=true
  import('qrcode').then(q=>(q.default||q).toDataURL(link,{width:440,margin:3,errorCorrectionLevel:'M'})).then(x=>{if(live)code(x)}).catch(()=>warn('请复制链接到手机'))
  return ()=>{live=false}
 },[link])
 async function perform(op){
  wait(true);warn('')
  try{
   if(op==='open')save(await beginShare(p))
   else if(op==='close'){await stopShare(s);save(null);toast('打卡入口已关闭');close()}
   else if(op==='sync'){await refreshShare(p,s);warn('已更新，手机上点“刷新”可查看')}
   else if(op==='copy'){try{await navigator.clipboard.writeText(link);warn('链接已复制')}catch{warn('可长按“打开打卡页”复制链接')}}
  }catch(e){warn(e.message);if(e.expired)save(null)}
  finally{wait(false)}
 }
 return <Dialog title="手机打卡" close={close} lock={busy} extra="share-dialog" foot={s?<>
 <button disabled={busy} className="flat" onClick={()=>confirm?perform('close'):ask(true)}>{confirm?'确定关闭':'关闭入口'}</button>
 <button disabled={busy} onClick={()=>perform('sync')}>更新点位</button><button disabled={busy} className="primary" onClick={()=>perform('copy')}>复制链接</button></>:<><button disabled={busy} onClick={close}>取消</button><button className="primary" disabled={busy} onClick={()=>perform('open')}>{busy?'正在开启':'开启打卡'}</button></>}>
 {s?<div className="share-qr">
 {qr?<img src={qr} alt="现场打卡二维码"/>:<p>准备二维码…</p>}
 <a data-field href={link} target="_blank" rel="noopener noreferrer">打开打卡页</a>
 <strong>有效至 {date(s.until)}</strong><p className="muted">{status||'电脑保留此项目，自动接收照片'}</p>
 {confirm?<p className="field-note alert">关闭后，未接收的打卡会清除。</p>:<p className="field-note">改稿后点“更新点位”。仅分享给现场人员。</p>}
 </div>:<div className="site-copy"><p>扫码人能看活动名、点位、画面缩略图和进度，可以提交照片及数量。报价和管理权限不会共享。</p>
 <p>点位和照片加密中转，接收后清除中转照片。入口两小时后失效，也可随时关闭。</p>
 <p>请保留当前窗口，结束前确认照片都已收到。</p></div>}
 {error&&<p role="status" className="field-note">{error}</p>}</Dialog>
}
function Frame({label,children,enlarge}){
 return <figure className="site-frame"><figcaption>{label}{children&&<button className="icon" title={'放大'+label} aria-label={'放大'+label} onClick={()=>enlarge(children)}><Maximize2/></button>}</figcaption><div>{children||<span>暂无照片</span>}</div></figure>
}
function Upload({confirm,qty,worker=false,disabled=false}){
 const [photo,load]=useState(''),[count,set]=useState(qty),[note,write]=useState(''),[busy,wait]=useState(false),[msg,hint]=useState(''),uid=useRef(id())
 async function file(f){
  wait(true);hint('');load('')
  try{const data=await compress(f);uid.current=id();load(data)}catch(e){hint(e.message)}
  finally{wait(false)}
 }
 async function upload(){
  if(!photo||busy)return
  hint('');wait(true)
  try{await confirm({photo,qty:count,note,uid:uid.current});load('');write('');uid.current=id()}
  catch(e){hint(e.message||'提交失败，请重试')}
  finally{wait(false)}
 }
 return <div className="site-upload">
 <div className="actions">
 {worker&&<Pick accept="image/*" cls={photo?'':'primary'} disabled={busy||disabled} onFile={file} capture="environment"><Camera/>拍摄现场</Pick>}
 <Pick accept={pics} cls={worker||photo?'':'primary'} disabled={busy||disabled} onFile={file}><ImagePlus/>{photo?'换张照片':worker?'从相册选':'本机打卡'}</Pick>
 {busy&&<span className="muted">处理中…</span>}</div>
 {msg&&<p className="field-note alert" role="alert">{msg}</p>}
 {photo&&<><img src={photo} alt="待提交照片"/><div className="site-submit">
 <Num label="实到数量" value={count} max={999999} onChange={set}/><Field label="备注" maxLength={160} placeholder="选填" value={note} onChange={write}/>
 </div><div className="actions"><button disabled={busy} onClick={()=>load('')}>取消</button><button className="primary" disabled={busy||disabled} onClick={upload}><Glyph name="proof"/>确认提交</button></div></>}
 </div>
}
function CheckPoint({p,i,live,update}){
 const r=latest(p,i),[note,write]=useState(''),[big,enlarge]=useState(null),[show,more]=useState(false)
 useEffect(()=>{write('')},[r.uid])
 const history=records(i)
 const mismatch=history.slice(Math.max(0,history.findLastIndex(t=>t.action==='打卡'))).some(t=>t.state==='wrong')
 const blocked=r.stale||r.qty!==i.qty||r.state==='done'
 const reasonNeeded=mismatch&&!blocked
 const setRef=async f=>{
  const url=await compress(f),value={url,id:await hash(new TextEncoder().encode(url))}
  const src=live.current,j=src.items.find(t=>t.id===i.id)
  if(j)update(changeItem(src,j,{refAsset:value}))
 }
 async function confirm(info){
  const rec=await inspect(p,i,info)
  rec.ttSuit=window.__ttField?.()
  if(!live.current.items.find(t=>t.id===i.id))throw Error('此点位已移除')
  update(append(live.current,i.id,rec));toast(states[rec.state]+' · '+i.code)
 }
 const decide=s=>{
  if(s==='done'&&(blocked||reasonNeeded&&!note.trim()))return
  update(review(p,i,s,note.trim()));write('');toast('已记录复核结果')
 }
 const disp=i.refAsset?.url?<img alt="参考照片" src={i.refAsset.url}/>:i.print?<Art p={p} i={i}/>:null
 return <section className="site-point"><div className="space"><div><h2>{i.name}</h2><p className="muted">{i.code}　{i.place}　朝{faceOf(p,i)}</p></div><b className={'check-state '+r.state}>{states[r.state]}</b></div>
 <div className="site-pair">
 <Frame label={i.refAsset?'参考照片':'画稿'} enlarge={enlarge}>{disp}</Frame>
 <Frame label={r.time?'实到 '+r.qty+' / '+i.qty+' 件':'应到 '+i.qty+' 件'} enlarge={enlarge}>{r.photo?<img alt="现场照片" src={r.photo}/>:null}</Frame>
 </div>
 <div className="space ref-actions">
 <div className="actions"><Pick cls="flat" accept={pics} onFile={setRef}>{i.refAsset?'更换参考':'设参考照'}</Pick>{i.refAsset&&<button className="flat" onClick={()=>update(changeItem(p,i,{refAsset:null}))}>还原</button>}</div>
 <span>{i.w} × {i.h} 毫米</span></div>
 {r.time&&<div className={'site-result '+r.state}><b>{r.reason}</b>{r.note&&<div>现场备注　{r.note}</div>}<small>{date(r.time)}　{r.source==='手机'?'现场员':'负责人'}{r.ttSuit&&<tt-field-face suit={r.ttSuit}/>} · {r.action}</small></div>}
 <Upload qty={i.qty} confirm={confirm}/>
 {r.photo&&<div className="site-review"><h3>人工复核</h3><Field label="复核意见" maxLength={160} value={note} onChange={write} placeholder={reasonNeeded?'改判完成请写理由':'选填'}/>
 <div className="actions"><button className="fn-danger" onClick={()=>decide('wrong')}>需补拍</button><button onClick={()=>decide('pending')}>待复核</button>
 <button className="primary" onClick={()=>decide('done')} disabled={blocked||reasonNeeded&&!note.trim()}><Glyph name="proof"/>确认完成</button></div>
 {(r.stale||r.qty!==i.qty)&&<small>请按当前点位和数量重新拍摄。</small>}</div>}
 {!!records(i).length&&<div className="site-log"><button className="flat" onClick={()=>more(!show)}>{show?'收起记录':'查看记录'} · {records(i).length}</button>
 {show&&[...records(i)].reverse().map((a,j)=><div key={j} className="log-row">
 {a.photo&&<button aria-label="查看原照" onClick={()=>enlarge(<img src={a.photo} alt="历史照片"/>)}><img alt="" src={a.photo}/></button>}
 <div><small>{date(a.time)}　{a.ttSuit&&(a.source==='手机'?'现场员':'负责人')}{a.ttSuit&&<tt-field-face suit={a.ttSuit}/>}{a.action} · {states[a.state]}</small><p>{a.reason}</p></div></div>)}</div>}
 {big&&<Dialog title="查看大图" big close={()=>enlarge(null)} extra="site-zoom">{big}</Dialog>}</section>
}
export function Site({p,live,access,selected,select,go,update,practice}){
 const [askPractice,explain]=useState(false),[doing,act]=useState('')
 const [syncing,sync]=useState(false)
 async function syncProgress(){
  if(syncing||!access.session)return
  sync(true)
  try{
   await refreshShare(p,access.session)
   toast(live.current===p?'已更新，手机上点“刷新”可查看':'点位又有变动，请再次同步')
  }catch(e){if(e.expired)access.save(null);fail(e)}
  finally{sync(false)}
 }
 async function printCheck(){
  if(doing)return
  act('整理验收单')
  try{
   const {checkPaper}=await import('./field-paper')
   const data=await checkPaper(p)
   download(data,fname(p.title)+(p.practice?' · 验收演练单.pdf':' · 现场验收单.pdf'),'application/pdf')
  }catch(e){fail(e)}finally{act('')}
 }
 async function rehearse(spatial=false){
  if(doing)return
  act('整理画稿')
  try{
   const {practiceSheet}=await import('./trial')
   const data=await practiceSheet(p,act,spatial);download(data,fname(p.title)+(spatial?' · 空间演练.zip':' · 演练照片.zip'),'application/zip')
  }catch(e){fail(e)}finally{act('')}
 }
 const [filter,choose]=useState(''),[query,search]=useState(''),[share,show]=useState(false)
 const sum=totals(p),rows=p.items.filter(i=>(!filter||latest(p,i).state===filter)&&[i.code,i.place,i.name,i.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const i=rows.find(t=>t.id===selected)||rows[0],detail=useRef()
 const open=x=>{select(x.id);if(matchMedia('(max-width:760px)').matches)detail.current?.scrollIntoView({block:'start'})}
 const relay=location.hostname==='fengniao.jidingding.cn'||__DESKTOP__
 return <main className="board site-page">
 <Heading title="现场验收" sub={'已完成 '+sum.done+' / '+p.items.length+' 个点位'}><button disabled={!p.items.length} onClick={()=>download(progressSheet(p),fname(p.title)+'-现场进度.csv','text/csv')}><Glyph name="export"/>导出进度</button>
 <button onClick={printCheck} disabled={!p.items.length||!!doing}><Glyph name="proof"/>验收单</button>
 {p.practice?<><button onClick={()=>rehearse()} disabled={!!doing}>{doing||'演练照片'}</button><button onClick={()=>rehearse(true)} disabled={!!doing}>空间演练</button></>:<button onClick={()=>explain(true)} disabled={!p.items.length||!!access.session}><Glyph name="test"/>验收演练</button>}
 {relay&&<button className="primary" onClick={()=>show(true)} disabled={!p.items.length}><QrCode/>{access.session?'打卡入口':'手机打卡'}</button>}</Heading>
 {askPractice&&<Dialog title="验收演练" close={()=>explain(false)} foot={<><button onClick={()=>explain(false)}>取消</button><button className="primary" onClick={practice}>建立副本</button></>}>
 <div className="site-copy"><p>复制当前布置和单价，单独记录演练进度。现场照片和原单对照不复制。</p><p>「演练照片」练习画稿比对，「空间演练」用展厅近景模拟拍照。请只在演练副本里使用。</p></div></Dialog>}
 {access.session&&<div className="site-active"><span>打卡已开启 · {date(access.session.until)} 截止</span><span>{access.status||'正在接收照片'}</span><button disabled={syncing} onClick={syncProgress}>{syncing?'同步中':'同步点位'}</button></div>}
 {p.items.length?<><progress className="check-progress" value={sum.done} max={p.items.length} aria-label="验收进度"/><div className="counts">{Object.entries({'':'全部',...states}).map(([k,n])=><button key={k} aria-pressed={k===filter} onClick={()=>choose(k)}>{n}<b>{k?sum[k]:p.items.length}</b></button>)}</div>
 <div className="site-columns"><section className="site-list"><label><Search/><input placeholder="搜索编号、点位" aria-label="搜索点位" value={query} onChange={e=>search(e.target.value)}/></label>
 <div>{rows.map(x=>{const t=latest(p,x);return <button key={x.id} aria-pressed={i===x} onClick={()=>open(x)}><div><strong>{x.code}　{x.name}</strong><small>{x.place||x.id}　·　{records(x).length} 条记录</small></div><b className={'check-state '+t.state}>{states[t.state]}</b></button>})}{!rows.length&&<p className="field-note">没有符合的点位</p>}</div></section>
 <div ref={detail}>{i&&<CheckPoint {...{p,i,live,update}} key={i.id}/>}</div></div></>:<button className="primary" onClick={()=>go('plan')}>添加点位</button>}
 {share&&<Share {...{p,access}} close={()=>show(false)}/>}</main>
}
export function Worker({s}){
 const [data,set]=useState(null),[point,choose]=useState(null),[msg,hint]=useState(''),[done,submit]=useState({}),[busy,wait]=useState(true),[expired,block]=useState(false)
 async function refresh(){
  hint('');wait(true)
  try{
   if(s.invalid)throw Object.assign(Error('入口无效，请重新扫码'),{expired:true})
   const q=await getBoard(s)
   if(!Array.isArray(q.items)||!q.items.every(i=>typeof i.id==='string'&&typeof i.name==='string'))throw Error('点位无法读取')
   set(q);choose(null)
  }catch(e){if(e.expired){block(true);set(null)}hint(e.message)}
  finally{wait(false)}
 }
 useEffect(()=>{refresh()},[])
 const send=async info=>{
  const q={id:point.id,version:point.version,...info,ttSuit:window.__ttField?.()}
  try{await postReport(s,q);submit(old=>({...old,[point.id]:{version:q.version,reviewedAt:point.reviewedAt,status:point.status}}));hint(point.code+' 已提交，请向负责人确认收件');choose(null);window.scrollTo(0,0)}
  catch(e){if(e.expired){block(true);set(null);hint('入口已关闭或过期')}throw e}
 }
 return <main className="worker"><header><img src="./bird.svg" alt=""/><strong>现场打卡</strong><button className="flat" onClick={refresh} disabled={busy||expired||!!point}><RefreshCw/>刷新</button><ThemeToggle/></header>
 {msg&&<p role="status" className="field-note">{msg}</p>}{busy&&<p>正在读取…</p>}
 {data&&<><h1>{data.title}</h1><p className="field-note">负责人<tt-field-face suit={data.ttSuit}/>　现场员<tt-field-face suit="me"/></p>{point?<section className="worker-point">
 <button className="flat" onClick={()=>choose(null)}><ChevronLeft/>全部点位</button>
 <h2>{point.code}　{point.name}</h2><p>{point.place}　朝{point.face}　·　应到 {point.qty} 件</p>
 {isAsset(point.preview)&&<img alt="画面缩略图" src={point.preview}/>}
 <Upload key={point.id} worker confirm={send} qty={point.qty}/><small>仅拍物料，避开人脸和私人信息。照片加密发给本单负责人。</small>
 </section>:<div className="worker-list">{data.items.map(i=><button key={i.id} disabled={busy} onClick={()=>{choose(i);hint('');window.scrollTo(0,0)}}>
 {isAsset(i.preview)&&<img alt="" src={i.preview}/>}<div><strong>{i.code}　{i.name}</strong><small>{i.place}　·　{i.qty} 件</small></div>
 <b className="check-state">{done[i.id]?.version===i.version&&done[i.id]?.reviewedAt===i.reviewedAt&&done[i.id]?.status===i.status?'已提交':i.status}</b></button>)}</div>}</>}
 </main>
}
