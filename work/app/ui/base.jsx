import React,{useEffect,useState,useRef} from 'react'
import {X,LoaderCircle,CloudOff,ImagePlus,Check,ChevronDown,ChevronRight,ChevronLeft,Clock,Upload,Folder,Download,ArrowRight,Plus,Trash2,CheckCircle2,CircleAlert,Maximize2,MoreHorizontal} from 'lucide-react'
export {X,LoaderCircle,CloudOff,ImagePlus,Check,ChevronDown,ChevronRight,ChevronLeft,Clock,Upload,Folder,Download,ArrowRight,Plus,Trash2,CheckCircle2,CircleAlert,Maximize2,MoreHorizontal}
export const edition=__EDITION__
export const sections={plan:'布置方案',quote:'物料报价',press:'印刷出件',site:'现场验收'}
export const steps=edition==='suite'?Object.keys(sections):edition==='plan'?['plan','quote']:[edition]
export const flags={done:'已完成',pending:'待复核',wrong:'不符',missing:'缺项'}
let authKey=''
export const tell=(text,bad=false)=>window.dispatchEvent(new CustomEvent('toast',{detail:{text,bad}}))
export const fail=e=>{if(e?.name==='AbortError')return;tell(e?.message==='Failed to fetch'?'与本机断开，请重新启动':e?.message||'未能完成，请再试一次',true)}
export async function api(url,data,opts={}){
 let binary=data instanceof Blob
 const res=await fetch(url,{method:opts.method||(data!=null?'POST':'GET'),headers:{'X-Guard':authKey,...(data!=null?{'Content-Type':binary?'application/octet-stream':'application/json'}:{})},body:data==null?undefined:binary?data:JSON.stringify(data),signal:opts.signal})
 if(!res.ok){
  const info=await res.json().catch(()=>({}))
  throw Object.assign(Error(info.error||'没有完成这次操作'),{status:res.status,reason:info.reason})
 }
 if(opts.download){
  const cd=res.headers.get('Content-Disposition')||''
  const name=decodeURIComponent(cd.split("''").at(-1)||'项目文件')
  const bytes=await res.blob()
  saveBlob(bytes,name)
  return name
 }
 const body=await res.json()
 if(body.guard)authKey=body.guard
 return body
}
export function saveBlob(blob,name){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob)
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),40000)
}
export const fileUrl=id=>'/api/file/'+id
export const imgUrl=(r,kind='render',id='',thumb=false)=>'/api/p/'+r.id+'/image?kind='+kind+'&rev='+r.rev+'&point='+encodeURIComponent(id)+(thumb?'&thumb=1':'')
export const sendFile=async(file,kind)=>{
 if(!file)throw Error('请选择文件')
 if(file.size>48*1024*1024)throw Error('图片应小于 48 兆')
 return api('/api/file?kind='+kind,file)
}
export function Brand({home,field=false}){
 return <button className="brand plain" onClick={home} aria-label={field?'现场打卡':'返回项目'}><img src="/bird.svg" alt=""/><span>蜂鸟布场</span></button>
}
export function Toast(){
 const [toast,set]=useState(null)
 useEffect(()=>{let id;const on=e=>{set(e.detail);clearTimeout(id);id=setTimeout(()=>set(null),e.detail.bad?6300:2800)}
    window.addEventListener('toast',on);return()=>{window.removeEventListener('toast',on);clearTimeout(id)}
 },[])
 return toast?<div className={'toast '+(toast.bad?'error':'')} role="status" onClick={()=>set(null)}>{toast.bad?<CircleAlert/>:<CheckCircle2/>}<span>{toast.text}</span><X size={15}/></div>:null
}
export function Modal({title,onClose,children,foot,wide=false,small=false,locked=false,extra='',subtitle,tools}){
 const ref=useRef()
 const quit=useRef();quit.current=()=>{if(!locked)onClose?.()}
 useEffect(()=>{
   const prev=document.activeElement,root=ref.current
   const h=e=>{
    if(document.querySelectorAll('.veil')[document.querySelectorAll('.veil').length-1]!==root)return
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();quit.current()}
    if(e.key==='Tab'){
      const els=[...root.querySelectorAll('button:not([disabled]),a,input:not([disabled]),select,textarea,[tabindex="0"]')].filter(o=>o.offsetWidth>0)
      if(!els.length)return
      if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1).focus()}
      else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0].focus()}
    }
   }
   const focusEl=root.querySelector('[data-focus]')||root.querySelector('button')
   focusEl?.focus({preventScroll:true})
   window.addEventListener('keydown',h)
   return()=>{window.removeEventListener('keydown',h);if(prev?.isConnected)prev.focus({preventScroll:true})}
 },[])
 return <div ref={ref} className="veil" onMouseDown={e=>{if(e.target===e.currentTarget&&extra==='lightbox')quit.current()}}>
 <section role="dialog" aria-modal="true" aria-label={title} className={'modal '+(wide?'wide ':small?'small ':'')+extra}>
 <header><div><h2>{title}</h2>{subtitle&&<p className="hint">{subtitle}</p>}</div><div className="row">{tools}<button type="button" className="plain icon" aria-label="关闭" onClick={()=>quit.current()} disabled={locked}><X/></button></div></header>
 <div className="body">{children}</div>
 {foot&&<footer>{foot}</footer>}
 </section></div>
}
export function Confirm({title,text,ok='确认',onClose,run,danger=false}){
 const [busy,set]=useState(false)
 return <Modal title={title} onClose={onClose} small locked={busy} foot={<><button disabled={busy} onClick={onClose}>取消</button><button className={danger?'dangerSolid':'primary'} disabled={busy} onClick={async()=>{set(true);try{await run();onClose()}catch(e){fail(e);set(false)}}}>{busy?<LoaderCircle className="spin"/>:null}{ok}</button></>}><div className="confirmCopy">{text}</div></Modal>
}
export function Lightbox({src,title,close,foot}){
 return <Modal title={title} extra="lightbox" wide onClose={close} foot={foot}><img className="full" src={src} alt={title}/></Modal>
}
export function Btn({children,run,disabled=false,loading='处理中',...props}){
 const [busy,set]=useState(false)
 return <button type="button" {...props} disabled={disabled||busy} onClick={async e=>{if(busy)return;set(true);try{await run(e)}catch(e){fail(e)}finally{set(false)}}}>{busy?<><LoaderCircle className="spin"/>{loading}</>:children}</button>
}
export function Field({label,help,children,span=false,extra=''}){return <label className={'field '+(span?'span ':'')+extra}><span>{label}{help&&<small>{help}</small>}</span>{children}</label>}
export function Input({label,value,onChange,help,span,extra,...args}){return <Field {...{label,help,span,extra}}><input autoComplete="off" {...args} value={value??''} onChange={e=>onChange(e.target.value)}/></Field>}
export function NumberField({label,value,scale=1,onChange,suffix,extra='',span=false,help,...props}){
 const val=value==null?'':String(Math.round(value/scale*1e5)/1e5)
 const [draft,set]=useState(val),focus=useRef(false)
 useEffect(()=>{if(!focus.current)set(val)},[val])
 return <Field {...{label,help,span,extra}}><div className="unit"><input inputMode="decimal" type="number" step="any" {...props} value={draft} onFocus={e=>{focus.current=true;e.target.select()}} onBlur={()=>{focus.current=false;if(draft===''||!Number.isFinite(+draft))set(val)}} onChange={e=>{const s=e.target.value;set(s);if(s!==''&&Number.isFinite(+s))onChange(scale===1?+s:Math.round(+s*scale))}}/>{suffix&&<em>{suffix}</em>}</div></Field>
}
export function Select({label,value,onChange,options,help,span,extra}){return <Field {...{label,help,span,extra}}><select value={value} onChange={e=>onChange(e.target.value)}>{Array.isArray(options)?options.map(o=><option key={o}>{o}</option>):Object.entries(options).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></Field>}
export function Picker({accept='image/jpeg,image/png,image/webp',children,run,multiple=false,capture,extra='',title,disabled=false}){
 const [busy,set]=useState(false),[drag,setDrag]=useState(false)
 async function load(files){
   if(busy||disabled||!files.length)return
   set(true);try{await run(multiple?Array.from(files):files[0])}catch(e){fail(e)}finally{set(false)}
 }
 return <label title={title} className={'pick '+extra+(disabled||busy?' off':'')+(drag?' drag':'')} tabIndex={disabled?-1:0}
 onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.querySelector('input').click()}}}
 onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);load(e.dataTransfer.files)}}>
  <input type="file" multiple={multiple} aria-label={title} disabled={disabled||busy} accept={accept} capture={capture} onChange={e=>{load(e.target.files);e.target.value=''}}/>
  {busy?<><LoaderCircle className="spin"/>正在读取</>:children}</label>
}
export function Seg({opts,value,set,extra=''}){return <div className={'seg '+extra}>{Object.entries(opts).map(([k,label])=><button type="button" key={k} className={k===value?'selected':''} aria-pressed={k===value} onClick={()=>set(k)}>{label}</button>)}</div>}
export function Empty({title,children}){return <div className="empty"><h3>{title}</h3>{children}</div>}
export function Notice({children,kind=''}){return <div className={'notice '+kind}><CircleAlert/>{children}</div>}
export const tableTypes='.csv,.tsv,.xlsx'
export const pictureTypes='.png,.jpg,.jpeg,.webp,.pdf'
export function Busy({text='正在打开'}){return <div className="busy"><LoaderCircle className="spin"/>{text}</div>}
export function Fallback({children}){return <div className="empty">{children}</div>}
