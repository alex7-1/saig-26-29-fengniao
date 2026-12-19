import React,{useEffect,useRef,useState} from 'react'
import {Glyph} from './key-glyph'
import {ArrowRight,Download,BookOpen,MonitorPlay,Clapperboard,Images,FileSpreadsheet,Printer,MapPin,ArrowUpRight,Scan,FileText,Check} from 'lucide-react'
import {Heading,Dialog,Field,Seg,Pick,toast,fail} from './common'
import {story,signed} from './story'
import {download,key,layoutIssues,quoteErrors,fname} from './model'
import {cover} from './canvas'
import {Cover} from './home'
import {Art} from './art'
import {ReplayEditor} from './clips'
const cards=[
 ['tour','展厅漫游','两处全景，离线打开',Scan],
 ['book','展陈画册','封面、动线、图稿、费用',BookOpen],
 ['proposal','布置方案','项目资料与进场确认',FileText],
 ['movie','一分钟短片','全高清 · 60 秒 · 无声',Clapperboard],
 ['frames','全部图件','视角、全景、点位与画稿',Images],
 ['quote','物料报价','含税金额与大写核对',FileSpreadsheet],
 ['crew','施工包','定位图、物料单、验收单，不含价格',MapPin]
]
const cache=new WeakMap()
const renderKey=p=>JSON.stringify([p.title,p.theme,p.motif,p.customColors,p.shareFloor,p.venue,p.eventDate,p.width,p.depth,p.height,p.slogan,p.hall,p.blocks,p.angles,p.cameras,p.floorAsset?.url?.length,p.floorAsset?.id])
function recall(p){const data=cache.get(p.items);return data?.k===renderKey(p)?data.images:undefined}
const ph=v=>Math.max(1,Math.min(99,Math.round(v*100)))
function Player({p,r,close}){
 const ref=useRef()
 useEffect(()=>{let cleanup,done=false
  import('./tour').then(m=>{if(!done)cleanup=m.play(ref.current,p,r)}).catch(fail)
  return()=>{done=true;cleanup?.()}
 },[])
 return <Dialog title="漫游预览" big close={close} extra="tour-dialog"><div ref={ref}/></Dialog>
}
function Highlights({p,update,r,close}){
 const options=Object.fromEntries(p.items.map(i=>[i.id,i.code+' · '+i.name]))
 const [list,set]=useState(story(p).anchors.map(i=>i.id))
 function choose(n,id){
  const next=list.slice(),i=next.indexOf(id)
  if(i>=0)next[i]=list[n]
  next[n]=id;set(next)
 }
 function done(ids){
  update({...p,highlights:ids})
  close()
 }
 return <Dialog title="画册选图" big close={close} foot={<><button onClick={()=>done([])}>恢复自动</button><button onClick={close}>取消</button><button className="primary" onClick={()=>done(list)}>保存选图</button></>}>
 <p className="muted">画册与短片都按这个顺序展示近景。</p>
 <div className="highlight-rows">{list.map((id,k)=>{
  const i=p.items.find(t=>t.id===id),image=r?.points?.find(t=>t.id===id)?.photo
  return <section key={k}><div>{image?<img alt={i.name} src={image}/>:i.print?<Art p={p} i={i}/>:<b>{i.name}</b>}</div>
   <Field label={'第'+(k+1)+'张'} options={options} value={id} onChange={v=>choose(k,v)}/></section>})}</div></Dialog>
}
function Compare({r,p,close}){
 const [pos,slider]=useState(43)
 const photo=r.shots[0],save=(name,url)=>downloadBytes(name,url)
 async function downloadBytes(name,url){
  try{const {rawBytes}=await import('./pdf');download(rawBytes(url),fname(p.title)+' · '+name+'.jpg','image/jpeg')}catch(e){fail(e)}
 }
 return <Dialog title="布置前后" big close={close} foot={<><button onClick={()=>save('空场示意',r.empty)}><Download/>下载空场</button><button className="primary" onClick={()=>save('布置示意',photo.url)}><Download/>下载布置</button></>}>
 <div className="compare-room" style={{'--cut':pos+'%'}}><img src={photo.url} alt="布置后"/><img src={r.empty} alt="布置前"/><i/><b>空场</b><b>布置后</b>
 <input aria-label="空场对照" type="range" min="0" max="100" step="1" value={pos} onChange={e=>slider(Number(e.target.value))}/></div>
 <div className="compare-opts"><button aria-pressed={pos===100} onClick={()=>slider(100)}>看空场</button><button aria-pressed={pos===50} onClick={()=>slider(50)}>左右对比</button><button aria-pressed={pos===0} onClick={()=>slider(0)}>看布置</button></div></Dialog>
}
export function Hub({p,update,go,details}){
 const [comp,toggle]=useState(false),[focus,focusOn]=useState(false)
 const [settings,configure]=useState(null),[reel,editReel]=useState(false)
 const [run,set]=useState(null),[r,images]=useState(recall(p)),[show,open]=useState(false),[price,include]=useState(true),[finished,ready]=useState(null),[bad,error]=useState(''),[choose,pick]=useState(false)
 const active=useRef(null),[concept,display]=useState(false)
 useEffect(()=>{ready(null)},[price])
 useEffect(()=>{images(recall(p));ready(null);error('')},[p])
 useEffect(()=>()=>{active.current?.abort()},[])
 const warnings=layoutIssues(p),probs=quoteErrors(p)
 const perform=async (k,options={})=>{
  if(active.current)return
  const ctl=new AbortController();active.current=ctl
  const progress=(msg,v)=>set({k,msg,v})
  error('');ready(null);progress('准备文件',0)
  try{
   const [{makeDelivery}]=await Promise.all([import('./produce'),new Promise(resolve=>setTimeout(resolve,34))])
   ctl.signal.throwIfAborted()
   const out=await makeDelivery(p,k,{progress,showPrice:price,signal:ctl.signal,stock:recall(p),settings:options,onImages:a=>{cache.set(p.items,{k:renderKey(p),images:a});images(a)}})
   ctl.signal.throwIfAborted()
   if(out.preview){open(true);return}
   if(out.compare){toggle(out.compare);return}
   download(out.blob,out.name)
   ready(out)
  }catch(e){if(__DEBUG_LOCAL__)console.error(e.stack||e);if(e.name!=='AbortError')error(e.message||'文件制作中断，请刷新重试')}
  finally{active.current=null;set(null)}
 }
 const cancel=()=>{active.current?.abort();toast('正在停止')}
 const n=p.items.filter(i=>i.print).length,idx=Number(p.coverShot??1)
 return <main className="board hub">
 <Heading title="交付中心" sub={[p.title,p.items.length+' 个点位',n+' 件印刷',signed(p)].join('　·　')}><button onClick={details}><Glyph name="brief"/>活动资料</button>
 <button onClick={()=>configure({frames:true,film:false})} disabled={!!run}><Glyph name="copy"/>内部总包</button>
 <button className="primary" onClick={()=>perform('client')} disabled={!!run}><Glyph name="pack"/>客户包</button></Heading>
 {!!warnings.length&&<div className="warning space"><span>{warnings[0].id} {warnings[0].hint}</span><button onClick={()=>go('plan')}>调整位置</button></div>}
 {bad&&<div className="warning space" role="alert"><span>{bad}</span><button onClick={()=>error('')}>知道了</button></div>}
 {finished&&<div className="downloaded space" role="status"><span><Check/>{finished.name}　{(finished.blob.size/1048576).toFixed(1)} 兆</span><button onClick={()=>download(finished.blob,finished.name)}>重新下载</button></div>}
 <div className="deliver"><section>
 <div className="hubpreview">{r?<img src={r.shots[idx]?.url||r.shots[0].url} alt="展厅示意"/>:<Cover p={p} assigned/>}<button onClick={()=>perform('preview')} disabled={!!run}><MonitorPlay/>预览漫游</button></div>
 <div className="hubcaption space"><span>{r?'画册封面 · '+r.shots[idx]?.name:n?'本单画稿':'空场示意'}</span><button onClick={async()=>{if(!r)await perform('preview');else pick(true)}} className="flat" disabled={!!run}>{r?'选择封面':'看全景'}<ArrowUpRight/></button><button className="flat" disabled={!!run} onClick={()=>perform('compare')}>布置前后</button></div>
 <div className="clientdetails"><div className="space"><strong>客户文件</strong><button className="flat choose-highlights" disabled={!!run||!p.items.length} onClick={()=>focusOn(true)}>画册选图</button><Seg value={price?'yes':'no'} choose={k=>include(k==='yes')} options={{yes:'含报价',no:'不含报价'}}/></div>
 <p>{price?'展厅漫游、画册、布置方案、报价和逐行表格。':'展厅漫游、画册、布置方案。画册末页换成进场确认。'}</p>
 {!p.priced&&price&&<p className="red">尚未确认单价，文件会标为参考价。</p>}</div>
 {p.conceptImage?.url&&<div className="space" style={{marginTop:18}}><div className="actions"><img src={p.conceptImage.url} style={{width:68,height:43,objectFit:'cover',borderRadius:3}} alt=""/><span>创意示意</span></div><button onClick={()=>display(true)}>查看概念图</button></div>}
 </section>
 <section className="filelist">{cards.map(([k,t,d,Icon])=><button key={k} className="fileline" onClick={()=>perform(k)} aria-label={'下载'+t} disabled={!!run}><span className="fileicon"><Icon/></span><div><h3>{t}</h3><span>{k==='book'&&!price?'封面、动线、图稿、确认':d}</span></div><Download/></button>)}
 <div className="morefiles"><button onClick={()=>editReel(true)} disabled={!!run}><Clapperboard/>操作回放</button><button onClick={()=>perform('proof')} disabled={!!run} aria-label="下载核验记录"><FileText/>核验记录</button><button onClick={()=>go('press')}><Printer/>印厂包<ArrowRight/></button><button onClick={()=>go('quote')}><FileSpreadsheet/>核对报价<ArrowRight/></button></div>
 </section></div>
 {reel&&<ReplayEditor p={p} update={update} go={go} perform={perform} close={()=>editReel(false)}/>}
 {focus&&<Highlights p={p} r={r} update={update} close={()=>focusOn(false)}/>}
 {comp?.empty&&<Compare p={p} r={comp} close={()=>toggle(false)}/>}
 {show&&r&&<Player p={p} r={r} close={()=>open(false)}/>}
 {concept&&p.conceptImage?.url&&<Dialog title="创意示意" extra="site-zoom" big close={()=>display(false)} foot={<><button className="fn-danger" onClick={()=>{update({...p,conceptImage:null});display(false);toast('已移除，可撤销恢复')}}>移除概念图</button><button className="primary" onClick={()=>import('./produce').then(m=>m.pictureOf(p)).then(data=>download(data,fname(p.title)+' · 创意示意.jpg')).catch(fail)}>下载概念图</button></>}><img src={p.conceptImage.url} alt="模型生成的概念示意"/></Dialog>}
 {settings&&<Dialog title="内部总包" close={()=>configure(null)} foot={<><button onClick={()=>configure(null)}>取消</button><button className="primary" onClick={()=>{configure(null);perform('order',settings)}}><Download/>生成总包</button></>}>
 <div className="site-copy"><p>解压后打开「看这一单」，可查布置、{price?'报价、':''}现场进度和印件。总包含独立客户包、施工包{n?'、印厂包和原稿':''}，请分开发送。</p>
 <label className="simplecheck"><input type="checkbox" checked={price} onChange={e=>include(e.target.checked)}/>包含报价</label>
 <label className="simplecheck"><input type="checkbox" checked={settings.frames} onChange={e=>configure({...settings,frames:e.target.checked})}/>包含全部图件</label>
 <label className="simplecheck"><input type="checkbox" checked={settings.film} onChange={e=>configure({...settings,film:e.target.checked})}/>包含内部短片</label>
 <p className="muted">附交付核验和逐次记录，不含留图、打卡照片和可编辑项目。另存项目请点「导出」。</p>{settings.film&&<p className="muted">短片含现场进度，制作时请保持前台。</p>}</div>
 </Dialog>}
 {choose&&r&&<Dialog title="选择画册封面" big close={()=>pick(false)}><div className="shotchooser">{r.shots.slice(0,7).map((shot,n)=><button key={n} onClick={()=>{const q={...p,coverShot:n};update(q);images(r);pick(false)}}><img src={shot.url} alt=""/><span>{shot.name}</span></button>)}</div></Dialog>}
 {run&&<div className="busyshade" role="status"><div><div className="space"><b>{run.msg}</b><span>{ph(run.v)}%</span></div><progress value={run.v} max="1"/><button onClick={cancel}>停止制作</button></div></div>}
 </main>
}
