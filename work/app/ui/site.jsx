import React,{useEffect,useState,useRef} from 'react'
import {FileUp} from 'lucide-react'
import {Camera,ClipboardCheck,ArrowRight,Pencil,Check,Plus,ChevronLeft,ChevronRight,Copy,Search,Trash2,SlidersHorizontal,ChevronDown,ChevronUp,RotateCcw,FileWarning,FileCheck2,AlertCircle,MoveRight,FileText,Dices,FileSpreadsheet,FileSearch,FileArchive,ImagePlus,ImageIcon,Package,Layers,Settings2,Maximize2,Printer,CheckCheck,Scissors,ScanLine,MapPin,UserRound,Smartphone,QrCode,Download,Share2,History,RefreshCw,Upload,LockKeyhole} from 'lucide-react'
import {api,Btn,Busy,Field,Input,NumberField,Select,Modal,Notice,Seg,Confirm,Picker,Empty,Lightbox,edition,flags,tell,fail,imgUrl,fileUrl,sendFile,pictureTypes} from './base.jsx'
import {ItemEdit,Import} from './items.jsx'
import {ts} from '../shared/design.cjs'
function Connect({c,close,change}){
 const [active,set]=useState(null),[host,H]=useState(''),[err,error]=useState(''),[visible,v]=useState(false)
 const path=c.base+'/invite'
 const update=r=>{set(r);H(r.address||r.interfaces[0]||'');change(r.enabled)}
 useEffect(()=>{api(path).then(update).catch(fail)},[])
 async function toggle(enable){error('');try{update(await api(path,{enable,address:host}))}catch(e){error(e.message)}}
 return <Modal title="手机打卡" onClose={close} small foot={<>{active?.enabled?<><Btn className="plain to-left red" run={()=>toggle(false)}>关闭联机</Btn><button onClick={close}>完成</button></>:<><button onClick={close}>取消</button><Btn className="primary" disabled={!host} run={()=>toggle(true)}>开启联机</Btn></>}</>}>
 {!active?<Busy/>:active.enabled?<div className="connect">
 <img src={active.qr} alt="内部联机码"/><h3>{c.p.title}</h3>
 <p>手机连同一网络，用相机扫码。<br/>本次有效至 {ts(active.until)}（北京时间）</p>
 <div className="row center"><button className="plain" onClick={()=>v(!visible)}>{visible?'隐藏地址':'查看地址'}</button>
 <Btn run={async()=>{await navigator.clipboard.writeText(active.link);tell('内部链接已复制')}}><Copy/>复制链接</Btn></div>
 {visible&&<input className="url" aria-label="本次内部地址" value={active.link} readOnly onClick={e=>e.target.select()}/>}
 <p className="help">仅给本场师傅。持码者可查看点位和参考图并打卡。关闭联机或停止程序后失效。</p></div>:
 <div className="form"><p>在可信的内部网络中使用。开启后，专用入口只允许查看本场点位和缩小的参考图、提交打卡。</p>
 {active.interfaces.length?<Select label="电脑地址" value={host} onChange={H} options={active.interfaces}/>:<Notice>请先接入内部无线网，再打开手机打卡。</Notice>}
 <p className="hint">每次只开放一个项目，有效四小时。Windows 如有网络提示，只允许专用网络。公网和访客隔离网络不适用。</p></div>}
 {err&&<Notice>{err}</Notice>}</Modal>
}
function Review({c,i,close,show,submit}){
 const path=c.base+'/log?point='+encodeURIComponent(i.id)
 const [rows,set]=useState(null),[idx,pick]=useState(0),[note,N]=useState(''),[state,S]=useState('done'),[zoom,Z]=useState(null)
 async function reload(){const r=await api(path);set(r);pick(0);N(r[0]?.note||'');S(r[0]?.status==='pending'?'done':r[0]?.status||'done')}
 useEffect(()=>{reload().catch(fail)},[path,c.rec.latest[i.id]?.id])
 const now=rows?.[idx],ref=imgUrl(c.rec,'point',i.id)
 async function approve(){const result=await api(c.base+'/review',{id:now.id,point:i.id,note,status:state});c.latest(result);tell('复核已记录');close()}
 return <Modal wide title={i.id+'　'+i.place} subtitle={i.name+'　'+i.material+'　'+i.w+' × '+i.h+' 毫米　× '+i.qty} onClose={close} foot={<><button className="plain to-left" onClick={()=>show({edit:true,id:i.id})}><Pencil/>编辑点位</button><button onClick={close}>关闭</button>
 {!!now&&idx===0&&now.current&&<Btn className="primary" run={approve}><ClipboardCheck/>确认复核</Btn>}</>}>
 <div className="review-grid">
 <div><h4>{i.art&&!i.ref?'导入画稿':'参考效果'}</h4><button className="plain review-img" onClick={()=>Z(ref)}><img src={ref} alt="参考效果"/></button></div>
 <div><h4>到场照片 {now&&<small>　{ts(now.at)}　实到 {now.count}</small>}</h4>{now?<button className="plain review-img" onClick={()=>Z(fileUrl(now.asset))}><img src={fileUrl(now.asset)} alt="到场照片"/></button>:<div className="review-img">{rows===null?<Busy/>:<Picker title="上传照片" run={file=>submit(file,i)}><Camera/>拍照打卡</Picker>}</div>}</div>
 </div>
 {now&&<>
 <div className="row flex-wrap gapmore log-options">{rows.map((r,j)=><button key={r.id} className={j===idx?'dark':''} onClick={()=>pick(j)}>{j===0?'最近一次':'第 '+(rows.length-j)+' 次'}　{flags[r.status]}</button>)}</div>
 <div className="row flex-wrap"><b className={'chip '+now.auto}>{flags[now.auto]}</b><span>{now.reason}</span><small>仅供复核</small></div>
 {!now.current&&<Notice>点位信息已变化，请重新打卡。</Notice>}
 {idx===0&&now.current&&<div className="review-controls"><Select label="复核结果" value={state} onChange={S} options={flags}/><Input label="现场备注" value={note} onChange={N} maxLength={76} placeholder="如 立牌需向左移动半米"/></div>}
 {now.approvals?.length>0&&<div className="review-history">{now.approvals.map((a,j)=><p key={j}>{ts(a.at)}　{flags[a.status]}　{a.note}</p>)}</div>}
 </>}
 {zoom&&<Lightbox title="现场核对" src={zoom} close={()=>Z(null)}/>}
 </Modal>
}
function Rehearse({c,close}){
 return <Modal title="打卡演练" subtitle="虚构场景，仅供内部测试" onClose={close} foot={<button onClick={close}>关闭</button>}>
 <p className="help">将三张图片分别下载，在「江风有信」的 P05 入口右侧依次上传。可看缺项、错误和补拍三种结果。</p>
 <div className="sample-shots">{[['hall','空场'],['site-2','装错'],['site-1','补拍']].map(([key,title])=><Btn key={key} aria-label={title} run={()=>api('/api/demo/'+key+'?dl=1',null,{download:true})}><img src={'/api/demo/'+key} alt=""/><span><Download/>{title}</span></Btn>)}</div></Modal>
}
export function Site({c}){
 const {p,rec}=c,[filter,F]=useState('all'),[q,Q]=useState(''),[modal,show]=useState(null),[net,active]=useState(false),[counts,K]=useState({}),[stale,conflict]=useState(false),[offline,disconnect]=useState(false)
 const close=()=>show(null)
 const rev=useRef(rec.rev);rev.current=rec.rev
 const now=useRef(rec.latest);now.current=rec.latest
 useEffect(()=>{
   let running=false,gone=false
   const tick=async()=>{
    if(gone||running||document.visibilityState==='hidden')return
    running=true;try{
      const data=await api(c.base+'/live')
      if(gone)return
      active(data.active);disconnect(false)
      if(data.rev>rev.current+0){conflict(true);return}
      if(data.rev===rev.current&&JSON.stringify(data.latest)!==JSON.stringify(now.current))c.latest(data.latest)
    }catch{if(!gone)disconnect(true)}finally{running=false}
   }
   tick();const t=setInterval(tick,2800)
   return()=>{gone=true;clearInterval(t)}
 },[rec.id])
 const total=p.items.length
 const labels={unseen:'未打卡',...flags}
 const stats={done:0,pending:0,wrong:0,missing:0,unseen:0}
 for(let i of p.items)stats[rec.latest[i.id]?.status||'unseen']++
 async function submit(file,i){
   const rev=await c.flush()
   const count=counts[i.id]??i.qty
   if(String(count).trim()===''||!Number.isInteger(+count)||+count<0||+count>999999)throw Error('请填写实到件数')
   const res=await api(c.base+'/submit?'+new URLSearchParams({point:i.id,count,rev}),file)
   c.latest(res.latest);tell(i.id+' '+flags[res.rec.status]+' · '+res.rec.reason)
 }
 const items=p.items.filter(i=>(filter==='all'||filter===(rec.latest[i.id]?.status||'unseen'))&&[i.id,i.place,i.code,i.name].join('').toLowerCase().includes(q.trim().toLowerCase()))
 return <>
 <div className="site-top">
 <div className="site-title"><div className="count-big">{stats.done}<small> / {total}</small></div><div><h3>已完成</h3><div className="meter">{Object.keys(stats).map(k=><i key={k} className={k} style={{width:(100*stats[k]/total)+'%'}}/>)}</div></div></div>
 <div className="row flex-wrap site-actions">
 {p.sample&&p.origin==='hall'&&<button className="plain" onClick={()=>show({demo:true})}>演练图片</button>}
 <button onClick={()=>show({import:true})}><FileUp/>导入点位</button>
 <button onClick={()=>show({edit:true})}><Plus/>加点位</button>
 <button className={net?'dark':'primary'} onClick={()=>show({connect:true})}><QrCode/>{net?'联机中':'手机打卡'}</button></div>
 </div>
 {offline&&<Notice>连接已断开，正在重试。请确认主机仍在运行。</Notice>}
 {stale&&<Notice>项目有更新<Btn run={async()=>{await c.flush();await c.refresh();conflict(false)}}>刷新</Btn></Notice>}
 <div className="site-toolbar"><div className="under-tabs">
 {Object.entries({all:'全部',...labels}).map(([k,label])=><button key={k} className={'plain '+(filter===k?'active':'')} onClick={()=>F(k)}>{label} <small>{k==='all'?total:stats[k]}</small></button>)}</div>
 <label className="search"><Search/><input placeholder="搜索点位" value={q} onChange={e=>Q(e.target.value)}/></label>
 </div>
 <div className="job-grid">{items.map(i=>{
   const event=rec.latest[i.id],state=event?.status||'unseen'
   return <article className="job" key={i.id}>
    <div className="row between"><button className="plain job-name" onClick={()=>show({review:i})}><span className="mono">{i.id}</span>{i.place}</button><span className={'chip '+state}>{labels[state]}</span></div>
    <p>{i.code}　{i.name}　{i.w} × {i.h} 毫米　× {i.qty}</p>
    <button className="plain compare" onClick={()=>show({review:i})}>
      <div><img src={imgUrl(rec,'point',i.id,true)} alt="参考"/><span>参考图</span></div>
      {event?.asset?<div><img src={fileUrl(event.asset)} alt="到场"/><span>填报 {event.count}</span></div>:<div className="no-img"><Camera/><b>等待拍照</b></div>}
    </button>
    <div className="job-note">{event?.note||event?.reason||'尚未打卡'}{event?.reviewed&&<b>已复核</b>}</div>
    <div className="row between"><label className="row actual">实到<input type="number" aria-label={i.id+'实到'} min={0} value={counts[i.id]??i.qty} onChange={e=>K({...counts,[i.id]:e.target.value})}/></label><div className="row">
    <button className="plain" onClick={()=>show({review:i})}>{event?'复核':'查看'}</button>
    <Picker title={i.id+'打卡'} extra="dark" accept="image/*" run={f=>submit(f,i)}><Camera/>{event?'补拍':'打卡'}</Picker></div></div>
   </article>
 })}</div>
 {!items.length&&<Empty title="没有符合条件的点位"><button onClick={()=>{Q('');F('all')}}>查看全部</button></Empty>}
 {modal?.edit&&<ItemEdit c={c} close={close} id={modal.id} initial="guide"/>}
 {modal?.review&&<Review c={c} i={modal.review} close={close} show={show} submit={submit}/>}
 {modal?.connect&&<Connect c={c} close={close} change={active}/>}
 {modal?.import&&<Import c={c} close={close} kind="points"/>}
 {modal?.demo&&<Rehearse c={c} close={close}/>}
 </>
}
