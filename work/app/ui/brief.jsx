import React,{useState,useEffect,useRef} from 'react'
import {Cloud,FileImage,Map,ImagePlus,Trash2,ArrowRight,Plus,ChevronLeft,Check,PencilLine,Layers,LoaderCircle,MapPinned,ChevronRight,ShieldCheck} from 'lucide-react'
import {api,Btn,Field,Input,NumberField,Modal,Notice,Picker,Select,Seg,Confirm,edition,steps,fileUrl,sendFile,fail,tell,pictureTypes} from './base.jsx'
import {exhibition,market,press,updateSpec,visualKey,propose,item,themes,clone,signature,layoutIssues,problems} from '../shared/design.cjs'
const themeList=Object.fromEntries(Object.entries(themes).map(([k,v])=>[k,v.name]))
const areas=['展览','发布会','市集','论坛','年会','婚礼','户外','其他']
const labels={concept:'设计思路',route:'到场路线',schedule:'搭建安排',checks:'现场复核'}
export function Samples({c,close}){
 const options=[['hall','江风有信','室内展厅 · 8 个点位'],['court','巷里有集','户外花市 · 13 个点位'],['press','开幕展印务','10 份设计稿与尺寸表']]
 return <Modal title="打开示例" onClose={close} small><div className="samples">{options.filter(([key])=>key==='press'?steps.includes('press'):edition!=='press').map(([k,name,info])=><Btn key={k} run={()=>c.create(null,{base:k},k==='press'?'press':steps[0])}>
 <b className={'mark '+k}>{name.slice(0,1)}</b><div>{name}<small>{info}</small></div><ChevronRight/></Btn>)}</div></Modal>
}
export function ArtTheme({v,set}){
 return <div className="field span" role="group" aria-label="主色"><span>主色</span><div className="swatches">{Object.entries(themes).map(([k,val])=><button type="button" aria-label={val.name} aria-pressed={v===k} className={v===k?'chosen':''} key={k} onClick={()=>set(k)}><b style={{background:val.main}}/>{val.name}{v===k&&<Check/>}</button>)}</div></div>
}
export function PhotoBox({p,set,type='photo'}){
 const v=p[type],name=type==='photo'?'空场照片':'场地平面图'
 return <div className="image-row"><Picker title={name} extra="image-box" accept={type==='photo'?'.jpg,.jpeg,.png,.webp':pictureTypes} run={async file=>{const a=await sendFile(file,type);set({[type]:a.id,...(type==='floor'?{frame:[0,0,1,1]}:{view:{base:64,span:51,center:50,zoom:1}})})}}>
 {v?<><img src={fileUrl(v)} alt={name}/><span>换{type==='photo'?'照片':'底图'}</span></>:<>{type==='photo'?<ImagePlus/>:<Map/>}<b>{name}</b><small>{type==='photo'?'照片或图片':'图片或单页文档'}</small></>}</Picker>
 {v&&<button type="button" className="icon plain remove-image" aria-label={'移除'+name} onClick={()=>set({[type]:null,frame:type==='floor'?[0,0,1,1]:p.frame})}><Trash2/></button>}</div>
}
function fieldsGood(d){
 if(!d.title.trim()||!d.venue.trim())return '请填写活动名和场地'
 if(d.width==null||d.depth==null||d.height==null)return '请填写场地宽、进深和净高'
 if(d.width<1000||d.depth<1000||d.height<800||d.width>300000||d.depth>300000||d.height>40000)return '请检查场地尺寸'
 if(!Number.isInteger(d.guests)||d.guests<1)return '请填写到场人数'
 return ''
}
function BriefFields({d,set,simple=false}){
 return <div className="form cols2">
 <Input label="活动名称" value={d.title} onChange={title=>set({title})} placeholder="如 江岸春日市集" maxLength={40} data-focus/>
 <Input label="场地名称" value={d.venue} onChange={venue=>set({venue})} placeholder="如 1 号展厅" maxLength={40}/>
 <Input label="活动日期" type="date" value={d.eventDate} onChange={eventDate=>set({eventDate})}/>
 <Select label="活动类型" value={d.kind} onChange={kind=>set({kind})} options={areas}/>
 {!simple&&<>
 <div className="cols4 span">
 <NumberField label="场地宽" value={d.width} min={1} scale={1000} suffix="米" onChange={width=>set({width})}/>
 <NumberField label="进深" value={d.depth} min={1} scale={1000} suffix="米" onChange={depth=>set({depth})}/>
 <NumberField label="净高" value={d.height} scale={1000} min={.8} suffix="米" onChange={height=>set({height})}/>
 <NumberField label="到场人数" value={d.guests} min={1} suffix="人" onChange={guests=>set({guests})}/>
 </div>
 <Field label="活动需求" span><textarea placeholder="如 120 人，主背景 6×3 米，设签到、合影和茶歇区。" value={d.brief} maxLength={5000} onChange={e=>set({brief:e.target.value})}/></Field>
 <ArtTheme v={d.theme} set={theme=>set({theme})}/>
 <label className="row span"><input type="checkbox" checked={!!d.drill} onChange={e=>set({drill:e.target.checked})}/>模拟订单</label>
 </>}
 </div>
}
function defaultBrief(){
 const plan=steps.includes('plan')
 return {kind:'展览',width:plan?null:12000,depth:plan?null:10000,height:plan?null:4000,guests:plan?null:50,
  theme:'river',title:'',venue:'',brief:'',photo:null,floor:null,items:[],blocks:[],frame:[0,0,1,1],
  view:{base:64,span:51,center:50,zoom:1},sample:false,origin:'new',eventDate:'',concept:'',route:'',schedule:'',checks:'',
  original:null,scene:null,note:'',client:'',budget:'',layoutVersion:1}
}
function draft(p,which){
 const u={topic:p.title,need:[p.kind,p.brief,which==='art'?p.concept:''].filter(Boolean).join('\n'),style:themes[p.theme].name,width:p.width/1000,depth:p.depth/1000,height:p.height/1000,guests:p.guests}
 return {...u,consent:true,type:which}
}
export function Online({p,type,close,success}){
 const [o,update]=useState(()=>draft(p,type)),[busy,wait]=useState(false),[error,setError]=useState(''),[progress,clock]=useState(0)
 const art=type==='art'
 const request=useRef()
 useEffect(()=>()=>request.current?.abort(),[])
 useEffect(()=>{if(!busy)return;const t=setInterval(()=>clock(v=>v+1),1000);return()=>clearInterval(t)},[busy])
 async function send(){
  wait(true);clock(0);setError('')
  try{
   request.current=new AbortController()
   const r=await api('/api/creative',o,{signal:request.current.signal})
   await success(r)
  }catch(e){setError(e.name==='AbortError'?'已停止，项目没有改变':e.message);wait(false)}
 }
 return <Modal title={art?'绘制概念图':'联网写方案'} onClose={close} locked={busy} foot={<><button onClick={()=>busy?request.current?.abort():close()}>{busy?'停止':'返回'}</button><button className="primary" disabled={busy||!o.topic.trim()} onClick={send}>{busy?<><LoaderCircle className="spin"/>创作中 {progress} 秒</>:<>确认发送<ArrowRight/></>}</button></>}>
 <div className="form">
 <div className="row between"><b>{art?'GPT-6.3 Astra · 高':'Claude Opus 5.5 · 高'}</b><span className="chip">{art?'ChatGPT 账号额度':'Claude 额度'}</span></div>
 <p className="hint">只发送下方公开内容{art?'，生成后由 Claude 复核新图':''}。请去掉客户资料。照片、底图和稿件留在本机。</p>
 <Input disabled={busy} label="公开主题" value={o.topic} maxLength={100} onChange={topic=>update({...o,topic})}/>
 <Field label="公开要求"><textarea disabled={busy} rows={5} maxLength={10000} value={o.need} onChange={e=>update({...o,need:e.target.value})}/></Field>
 <Input disabled={busy} label="视觉风格" maxLength={1000} value={o.style} onChange={style=>update({...o,style})}/>
 <p className="hint">{o.width} × {o.depth} 米　净高 {o.height} 米　{o.guests} 人</p>
 {error&&<Notice>{error}</Notice>}</div>
 </Modal>
}
export function NewProject({c,close}){
 const [d,put]=useState(defaultBrief),[online,show]=useState(false),[busy,wait]=useState(false),[err,setErr]=useState('')
 const isPlan=steps.includes('plan'),simple=!isPlan
 function set(o){setErr('');put(old=>({...old,...o}))}
 async function create(result=null){
   const problem=fieldsGood(d)
   if(problem){setErr(problem);return}
   wait(true)
   try{
    const p=simple?{...d,items:[item(edition==='press'?'paper':edition==='site'?'guide':'main',1,{code:'HB-01',place:edition==='press'?'前台':'入口',x:Math.round(d.width/2),y:Math.round(d.depth*.2),word:d.title})]}:propose({...d,view:['市集','户外'].includes(d.kind)&&d.photo!=='hall'?market().view:d.view},result)
    if(edition==='press')p.items[0].needsFile=true
    await c.create(p);tell(simple?'已建项目':'已排好 '+p.items.length+' 个点位')
   }catch(e){setErr(e.message);wait(false);show(false)}
 }
 const inputError=fieldsGood(d)
 return <Modal title="新建项目" wide={isPlan} onClose={close} locked={busy} foot={<>
 <button className="plain to-left" disabled={busy} onClick={close}>取消</button><button className={simple?'primary':''} disabled={busy} onClick={()=>create()}>{simple?'新建项目':'本机排布'}<ArrowRight/></button>
 {isPlan&&<button className="primary" disabled={busy} onClick={()=>{if(inputError)return setErr(inputError);show(true)}}><Cloud/>联网写方案</button>}</>}>
 <div className={isPlan?'brief-split':''}><BriefFields d={d} set={set} simple={simple}/>
 {isPlan&&<div className="form uploads"><div className="row between"><b>场地资料</b><small>仅在本机</small></div><PhotoBox p={d} set={set}/><PhotoBox p={d} set={set} type="floor"/>
 <div className="base-pick"><span>试用场地</span>
 <button className={'plain '+(d.photo==='hall'?'red':'')} onClick={()=>set({photo:'hall',floor:'hall-map',view:exhibition().view,guests:d.guests||120,width:16000,depth:20000,height:6000,venue:'江畔红砖展厅',kind:'展览',theme:'river',blocks:[]})}>红砖展厅</button><button className={'plain '+(d.photo==='court'?'red':'')} onClick={()=>set({photo:'court',floor:'court-map',view:market().view,guests:d.guests||80,width:23000,depth:14000,height:5000,venue:'梧桐里小广场',kind:'市集',theme:'bloom',blocks:market().blocks})}>户外广场</button></div>
 </div>}</div>{err&&<Notice>{err}</Notice>}
 {online&&<Online p={d} type="plan" close={()=>show(false)} success={r=>create(r.content)}/>}</Modal>
}
export function ProjectDetails({c,close,initial='brief'}){
 const [d,put]=useState(()=>clone(c.p)),[which,tab]=useState(initial),[again,ask]=useState(false),[net,cloud]=useState(false)
 const full=steps.includes('plan'),set=obj=>put(p=>({...p,...obj}))
 const save=async()=>{
  const err=fieldsGood(d);if(err)throw Error(err)
  const {title,width,depth,items,blocks,...rest}=d
  const p=updateSpec(c.p,{title,width,depth,...rest})
  c.commit(p);await c.flush();close();tell('项目信息已更新')
 }
 return <Modal wide={full} title="项目资料" onClose={close} foot={<>
 {full&&<button className="plain to-left" onClick={()=>ask(true)}>重新排布</button>}
 <button onClick={close}>取消</button><Btn className="primary" run={save}>保存资料</Btn></>}>
 {full&&<Seg opts={{brief:'活动需求',copy:'方案文字',images:'场地资料'}} value={which} set={tab} extra="mb"/>}
 {which==='brief'&&<BriefFields d={d} set={set} simple={!full}/>}
 {which==='copy'&&<div className="form cols2">{Object.entries(labels).map(([k,label])=><Field key={k} label={label}><textarea rows={7} value={d[k]} maxLength={12000} onChange={e=>set({[k]:e.target.value})}/></Field>)}</div>}
 {which==='images'&&<div className="cols2"><PhotoBox p={d} set={set}/><PhotoBox p={d} set={set} type="floor"/></div>}
 {again&&<Modal small title="重新安排点位？" onClose={()=>ask(false)} foot={<><button onClick={()=>ask(false)}>取消</button><button onClick={()=>cloud(true)}>联网重排</button><Btn className="primary" run={async()=>{if(fieldsGood(d))throw Error(fieldsGood(d));c.commit(propose(d));await c.flush();close();tell('已重新排布')}}>本机重排</Btn></>}><p>重排会替换当前的点位、价格、原报和稿件。旧版可在历史版本里找回。</p></Modal>}
 {net&&<Online p={d} type="plan" close={()=>cloud(false)} success={async r=>{c.commit(propose(d,r.content));await c.flush();close()}}/>}
 </Modal>
}
export function CopyView({c,edit}){
 return <div className="schemeCopy">{Object.entries(labels).map(([k,v])=><section key={k}><h3>{v}</h3><p>{c.p[k]||'尚未填写'}</p></section>)}<button onClick={edit}><PencilLine/>编辑文字</button></div>
}
