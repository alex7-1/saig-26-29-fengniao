import React,{useEffect,useRef,useState} from 'react'
import {X,ArrowUpRight,Check,Plus,ChevronDown,Download,ChevronLeft} from 'lucide-react'
import {palettes,pal,clamp,validColors} from './model'
export const toast=(msg,bad=false)=>window.dispatchEvent(new CustomEvent('bird-note',{detail:{msg,bad}}))
export const fail=e=>{if(e?.name!=='AbortError')toast(e?.message||'未能完成，请再试一次',true)}
export function Toast(){const [data,set]=useState(null)
 useEffect(()=>{let t;function show(e){set(e.detail);clearTimeout(t);t=setTimeout(()=>set(null),e.detail.bad?8000:3400)}
 window.addEventListener('bird-note',show);return()=>{window.removeEventListener('bird-note',show);clearTimeout(t)}},[])
 return data?<button role="status" onClick={()=>set(null)} className={'toast'+(data.bad?' danger':'')}><span>{data.msg}</span><X size={15}/></button>:null}
export function Dialog({title,children,foot,close,big,lock=false,extra=''}){const ref=useRef(null)
 useEffect(()=>{const el=ref.current;el.showModal();return()=>el.close()},[])
 return <dialog ref={ref} className={(big?'big ':'')+extra} onCancel={e=>{e.preventDefault();if(!lock)close()}}><div className="dialoghead"><h2>{title}</h2><button className="icon" aria-label="关闭" onClick={close} disabled={lock}><X/></button></div><div className="dialogbody">{children}</div>{foot&&<div className="dialogfoot">{foot}</div>}</dialog>}
export function Field({label,value,onChange,wide,area=false,suffix,options,...props}){
 const common={value:value??'',onChange:e=>onChange(e.target.value),'aria-label':label,...props}
 return <label className={'field'+(wide?' wide':'')}><span>{label}{suffix&&<small> / {suffix}</small>}</span>{area?<textarea rows={3} {...common}/>:options?<select {...common}>{Object.entries(options).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select>:<input {...common}/>}</label>
}
export function Num({label,value,onChange,min=1,max=30000,scale=1,step=1,...props}){
 const [draft,set]=useState(null)
 const flush=x=>{set(null);if(x.trim()!==''&&Number.isFinite(+x))onChange(clamp(Math.round(Number(x)*scale),min,max))}
 return <Field label={label} type="number" step={step} min={min/scale} max={max/scale} value={draft??value/scale} onChange={x=>{set(x);if(x&&Number.isFinite(+x)&&Number(x)*scale>=min&&Number(x)*scale<=max)onChange(Math.round(Number(x)*scale))}} onBlur={e=>flush(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}} {...props}/>
}
export function Themes({p,set}){const opts=validColors(p.customColors)?{...palettes,mine:pal({...p,theme:'mine'})}:palettes;return <div className="swatches" aria-label="主色">{Object.entries(opts).map(([v,[name,main,paper,sun]])=><button type="button" aria-label={name} title={name} aria-pressed={p.theme===v} onClick={()=>set(v)} style={{background:'linear-gradient(112deg,'+main+' 63%,'+sun+' 63%)',color:paper}} key={v}>{p.theme===v?<Check/>:null}</button>)}</div>}
export const Logo=({go})=><button className="logo" onClick={go} aria-label="蜂鸟布场首页"><img src="./bird.svg" alt=""/>蜂鸟布场</button>
export function Pick({children,accept,onFile,cls='',multi=false,capture,...props}){const ref=useRef(null)
 return <><input type="file" hidden ref={ref} accept={accept} capture={capture} multiple={multi} onChange={e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)Promise.resolve().then(()=>onFile(multi?files:files[0])).catch(fail)}}/><button type="button" className={cls} onClick={()=>ref.current.click()} {...props}>{children}</button></>}
export const Seg=({value,choose,options})=><div className="seg">{Object.entries(options).map(([v,n])=><button type="button" key={v} onClick={()=>choose(v)} aria-pressed={v===value}>{n}</button>)}</div>
export const Heading=({title,sub,children})=><div className="heading"><div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div><div className="actions">{children}</div></div>
