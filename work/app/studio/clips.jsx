import React,{useState} from 'react'
import {Camera,Upload,ChevronUp,ChevronDown,Trash2,Clapperboard,Download} from 'lucide-react'
import {Dialog,Pick,toast,fail} from './common'
import {fname,download,id} from './model'
import {totals} from './checks'
import {roomSize} from './story'
export const steps={plan:'场地布置',quote:'物料报价',site:'现场验收',press:'印刷出件'}
const seq=Object.keys(steps)
const rows=p=>p.clips||[]
const at=(p,stage)=>rows(p).filter(v=>v.stage===stage)
const caption=(p,stage)=>({
 plan:roomSize(p)+'，共 '+p.items.length+' 个点位。',
 quote:'逐项核对规格、数量、单价和税率。',
 site:(p.practice?'模拟验收':'现场进度')+'，已完成 '+totals(p).done+' / '+p.items.length+' 个点位。',
 press:'收齐画面后，核对 '+p.items.filter(i=>i.print).length+' 项成品尺寸和出血。'
})[stage]
function snap(p,stage,img){return {...img,caption:caption(p,stage),stage,id:id()}}
export function TakeStill({p,live,update,step}){
 const [pending,set]=useState(null),[busy,wait]=useState(false)
 if(!steps[step])return null
 const count=at(p,step).length
 const take=async()=>{
  wait(true)
  try{
   const {workspaceStill}=await import('./still')
   const pic=await workspaceStill()
   if(live.current.uid===p.uid)set(snap(p,step,pic))
  }catch{toast('请到交付中心的操作回放里导入截图',true)}
  finally{wait(false)}
 }
 const save=()=>{
  const now=live.current,all=rows(now)
  if(at(now,step).length>=3)return toast('请先在操作回放里移除一张',true)
  update({...now,clips:[...all,pending]});set(null);toast('已放入交付中心 · 操作回放')
 }
 return <><button type="button" className="take-proof" data-clip-action="" aria-label="留图" title="留图 · 用于操作回放" disabled={busy} onClick={count>=3?()=>toast('已有三张，可在交付中心的操作回放里改选'):take}><Camera/><span>{busy?'取图中':'留图'}</span></button>
 {pending&&<Dialog title={'留图 · '+steps[step]} big extra="fn-clip-dialog" close={()=>set(null)} foot={<><button onClick={()=>set(null)}>取消</button><button className="primary" onClick={save}>保留画面</button></>}>
 <div className="still-preview"><img src={pending.url} alt="待保留的工作台画面"/></div>
 <label className="clip-caption">回放字幕<input maxLength={54} value={pending.caption} onChange={e=>set({...pending,caption:e.target.value})}/></label>
 <p className="clip-tip">留图会保存在项目文件中，仅用于内部回放。请检查报价、照片和私人信息。</p>
 </Dialog>}</>
}
export function ReplayEditor({p,update,go,close,perform}){
 const [preview,zoom]=useState(null),all=rows(p)
 const change=clips=>update({...p,clips})
 const shift=(item,delta)=>{
   const list=at(p,item.stage),b=list[list.indexOf(item)+delta]
   if(b)change(all.map(x=>x===item?b:x===b?item:x))
 }
 const add=async(stage,file)=>{
  if(at(p,stage).length>=3)throw Error('每个环节最多三张')
  const {imageInput}=await import('./canvas')
  const {url,width,height}=await imageInput(file,2160)
  change([...all,snap(p,stage,{url,width,height})])
 }
 const takeAway=async()=>{
  const {zipFiles,rawBytes}=await import('./pdf')
  const pack={},info=[]
  seq.forEach((stage,j)=>at(p,stage).forEach((v,k)=>{
   const tag=(j+26)+' '+steps[stage]+' '+(k+1)
   pack[tag+'.jpg']=rawBytes(v.url);info.push(tag+'\r\n'+v.caption)
  }))
  pack['回放字幕.txt']='\uFEFF'+info.join('\r\n\r\n')
  download(zipFiles(pack),fname(p.title)+' · 内部留图.zip','application/zip')
 }
 return <Dialog title="操作回放" big extra="fn-clip-dialog" close={close} foot={<><button onClick={close}>完成</button>
 <button onClick={()=>takeAway().catch(fail)} disabled={!all.length}><Download/>留图包</button>
 <button className="primary" disabled={!all.length} onClick={()=>{close();perform('replay')}}><Clapperboard/>生成回放</button></>}>
 <div className="clip-intro"><strong>一分钟 · 内部使用</strong><span>四个环节各十秒，最后漫游展厅。空缺处用本单图件。</span></div>
 <div className="reel-sections">{seq.map((stage,j)=>{
  const items=at(p,stage)
  return <section key={stage}><div className="clip-section">
    <strong><b>{26+j}</b> {steps[stage]}</strong><span>{items.length} / 3</span>
    <div><button onClick={()=>{close();go(stage)}}>去留图</button><Pick disabled={items.length>=3} accept="image/png,image/jpeg,image/webp" onFile={file=>add(stage,file)} aria-label={'导入'+steps[stage]+'截图'}><Upload/>导入截图</Pick></div></div>
    {items.map((it,k)=><div className="clip-row" key={it.id}>
     <button className="clip-thumb" onClick={()=>zoom(it)} aria-label={'查看'+steps[stage]+'画面'+(k+1)}><img alt="" src={it.url}/></button>
     <label className="clip-caption">字幕 {k+1}<input maxLength={54} aria-label={steps[stage]+'字幕'+(k+1)} value={it.caption} onChange={e=>change(all.map(v=>v===it?{...v,caption:e.target.value}:v))}/></label>
     <div><button aria-label="前移" disabled={!k} onClick={()=>shift(it,-1)}><ChevronUp/></button><button aria-label="后移" disabled={k===items.length-1} onClick={()=>shift(it,1)}><ChevronDown/></button><button aria-label="移除留图" onClick={()=>change(all.filter(v=>v!==it))}><Trash2/></button></div></div>)}
  </section>
 })}</div>
 <p className="clip-tip">留图保留当时的数字和照片，不随修改更新。回放不进入客户包和内部总包。即使关闭报价，留图里原有的数字仍会显示。</p>
 {preview&&<Dialog title={steps[preview.stage]} big extra="fn-clip-dialog" close={()=>zoom(null)}><div className="still-preview"><img src={preview.url} alt="画面预览"/></div></Dialog>}
 </Dialog>
}
