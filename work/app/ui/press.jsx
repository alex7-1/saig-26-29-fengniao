import React,{useEffect,useMemo,useRef,useState} from 'react'
import {FileUp,Download,ArrowRight,Pencil,Check,Plus,ChevronLeft,ChevronRight,Copy,Search,Trash2,SlidersHorizontal,ChevronDown,ChevronUp,RotateCcw,FileWarning,FileCheck2,AlertCircle,MoveRight,FileText,Dices,FileSpreadsheet,FileSearch,FileArchive,ImagePlus,ImageIcon,Package,Layers,Settings2,Maximize2,Printer,CheckCheck,Scissors,ScanLine} from 'lucide-react'
import {Btn,Field,Input,NumberField,Select,Modal,Notice,Seg,Confirm,Picker,Empty,Lightbox,edition,tell,imgUrl,fileUrl,sendFile,pictureTypes} from './base.jsx'
import {ItemEdit,Import} from './items.jsx'
import {attachArt} from './artfiles.js'
import {report,currency,clone,source,snapshot,challenge,padMm,printCheck,minDpi,fitCrop,problems} from '../shared/design.cjs'
function Proof({i,pic}){
 const w=i.w+2*i.bleed,h=i.h+2*i.bleed
 const ratio=w/h,l=i.bleed/w*100,t=i.bleed/h*100
 const [x,y,a,b]=fitCrop(i)
 return <div className="proof-pad"><div className="press-area" style={{'--ratio':ratio,'--lx':l+'%','--ly':t+'%'}}>
 <div className="bleed"><img src={pic} alt={'画稿 '+i.code} style={i.art?{height:100/b+'%',width:100/a+'%',top:-y/b*100+'%',left:-x/a*100+'%'}:{}}/></div>
 <div className="trim"/>{['tl','tr','bl','br'].map(k=><i key={k} className={'crop '+k}/>)}
 <span className="width-label">{i.w} mm</span><span className="height-label">{i.h} mm</span>
 </div></div>
}
function Crop({c,i,close}){
 const [x,X]=useState(i.art.cx??.5),[y,Y]=useState(i.art.cy??.5)
 const [,,w,h]=fitCrop(i)
 const r={...i,art:{...i.art,cx:x,cy:y}}
 return <Modal title={'定位裁边 · '+i.code} onClose={close} foot={<><button onClick={close}>返回</button><Btn className="primary" run={async()=>{c.edit(i.id,{art:{...r.art,approved:true}});await c.flush();close()}}>确认画面</Btn></>}>
 <Proof i={r} pic={fileUrl(i.art.id)}/>
 <Field label={w<.999?'横向位置':'纵向位置'} help="虚线内为成品"><input type="range" min="0" max="1" step=".005" value={w<.999?x:y} onChange={e=>(w<.999?X:Y)(+e.target.value)}/></Field></Modal>
}
export function Press({c}){
 const {p,rec}=c
 const [chosen,C]=useState(p.items.find(i=>i.print)?.id),[menu,M]=useState(null),[removed,R]=useState([]),[mode,V]=useState('all'),[busy,B]=useState(''),[errors,setErrors]=useState([])
 const available=p.items.filter(i=>i.print)
 const i=available.find(i=>i.id===chosen)||available[0]
 const selected=available.filter(i=>!removed.includes(i.id))
 const issues=selected.filter(j=>printCheck(j).status!=='ok')
 const close=()=>M(null),src=i?i.art?fileUrl(i.art.id):imgUrl(rec,'art',i.id):'',test=i?printCheck(i):null
 async function attach(file,row){
  const art=await sendFile(file,'art')
  c.edit(row.id,{art:{...art,name:file.name.slice(0,100),approved:false}});await c.flush();tell('稿件已替换')
 }
 async function many(files){
  const {first,notes}=await attachArt(c,files,B)
  setErrors(notes)
  if(first)C(first)
 }
 function toggle(id){R(removed.includes(id)?removed.filter(k=>k!==id):[...removed,id])}
 const list=mode==='issues'?available.filter(j=>printCheck(j).status!=='ok'):available
 return <>
 <div className="subbar press-tools">
 <div className="row"><button onClick={()=>M({import:true})}><FileSpreadsheet/>尺寸表</button>
 <Picker multiple extra="" title="批量导稿" accept={pictureTypes} run={many}><FileUp/>批量导稿</Picker>
 <button className="plain" onClick={()=>M({edit:true})}><Plus/>加物料</button></div>
 <div className="row"><Btn className="plain" run={()=>c.download('sources')}><Download/>画稿与表</Btn>
 <Btn className="primary" disabled={!selected.length||!!busy} run={async()=>{if(issues.length){C(issues[0].id);V('issues');throw Error('先核对 '+issues.length+' 项，或取消勾选')}await c.download('batch',{codes:selected.map(t=>t.code).join(',')})}} loading="正在出件"><Printer/>批量出件 {selected.length}</Btn>
 </div></div>
 {busy&&<div className="progress-note">{busy}</div>}
 {!!errors.length&&<Notice><span>{errors.slice(0,4).join('　')}{errors.length>4&&'…'}</span><button onClick={()=>setErrors([])}>收起</button></Notice>}
 {!i?<Empty title="还没有印刷物料"><button onClick={()=>M({edit:true})}>添加物料</button></Empty>:
 <div className="printing">
 <section className="queue"><header>
 <label className="row"><input type="checkbox" checked={selected.length===available.length} aria-label="全选" onChange={()=>R(selected.length===available.length?available.map(t=>t.id):[])}/><b>物料 {available.length}</b></label>
 <button className={'plain '+(mode==='issues'?'accent':'')} onClick={()=>V(mode==='issues'?'all':'issues')}>{mode==='issues'?'全部':'待核对 '+available.filter(t=>printCheck(t).status!=='ok').length}</button></header>
 <div className="queue-list">{list.map(t=>{const check=printCheck(t)
 return <div key={t.id} className={'qr '+(i.id===t.id?'chosen':'')}>
 <input type="checkbox" checked={!removed.includes(t.id)} aria-label={'选中'+t.code} onChange={()=>toggle(t.id)}/>
 <button className="plain" onClick={()=>C(t.id)}>
 <div className="thumb">{check.status==='missing'?<ImageIcon className="gray"/>:<img loading="lazy" src={t.art?fileUrl(t.art.id):imgUrl(rec,'art',t.id,true)}/>}</div>
 <div><b>{t.name}</b><small>{t.code}　× {t.qty}</small></div>
 {check.status==='ok'?<Check size={16} className="green"/>:<AlertCircle size={16} className="red"/>}</button></div>})}
 {!list.length&&<Empty title="没有待核对项"><button onClick={()=>V('all')}>看全部</button></Empty>}</div></section>
 <div className="proof-view">
 <div className="proof-top"><div className="row"><span className="mono">{i.code}</span> <b>{i.name}</b></div>
 <button className="icon plain" title="查看原图" disabled={test.status==='missing'} onClick={()=>M({zoom:true})}><Maximize2/></button></div>
 {test.status==='missing'?<div className="proof-pad"><Picker title="选择稿件" run={f=>attach(f,i)} accept={pictureTypes} extra="dropbox empty-art"><ImagePlus/><b>选择或拖入稿件</b><small>{i.code}　{ i.w } × { i.h } 毫米</small></Picker></div>:<Proof i={i} pic={src}/>}
 <div className="proof-bot"><span><i/>裁切线</span><span>单边出血 {i.bleed} 毫米</span><b>印刷预览</b></div>
 </div>
 <aside className="press-detail"><div className="row between"><h3>出件信息</h3><button className="plain" onClick={()=>M({edit:true,id:i.id})}><Pencil/>编辑</button></div>
 <dl>{[['文件名',i.code+'.pdf'],['成品尺寸',i.w+' × '+i.h+' 毫米'],['含出血',(i.w+2*i.bleed)+' × '+(i.h+2*i.bleed)+' 毫米'],['材质',i.material],['数量',i.qty],['稿件',i.art?.name||(test.status==='missing'?'未上传':'内置排版')],['清晰度',test.status==='missing'?'—':test.dpi===null?'矢量图形':test.dpi+' 像素 / 英寸']].map(([n,v])=><div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl>
 {test.status==='missing'?<Notice>请先上传稿件。</Notice>:test.status==='bad'?<Notice>清晰度不足。请换至少 {Math.ceil((i.w+2*i.bleed)*minDpi(i)/25.4)} × {Math.ceil((i.h+2*i.bleed)*minDpi(i)/25.4)} 像素的原图。</Notice>:test.status==='crop'?<Notice>比例不同，需确认裁边。</Notice>:<p className="row green"><CheckCheck/>尺寸与清晰度通过</p>}
 {test.status==='missing'&&<button className="plain" onClick={()=>M({reset:true})}>使用内置稿</button>}
 {i.art&&<div className="row">
 {test.loss>.001&&<button className={test.status==='crop'?'dark':''} onClick={()=>M({crop:true})}><ScanLine/>定位裁边</button>}
 <button className="plain" onClick={()=>M({reset:true})}><RotateCcw/>用内置稿</button></div>}
 <Picker run={f=>attach(f,i)} title={'换稿'+i.code} accept={pictureTypes} extra="full-btn"><ImagePlus/>更换稿件</Picker>
 <Btn className="dark" disabled={test.status!=='ok'} run={()=>c.download('print',{point:i.id})}><Download/>单件下载</Btn>
 </aside>
 </div>}
 <p className="quote-notes">批量导稿按物料编号匹配文件名。导入图片或单页文档，原稿仅在本机处理。出件前请与印厂确认色彩和加工要求。</p>
 {menu?.edit&&<ItemEdit c={c} id={menu.id} initial="paper" close={close} after={C}/>}
 {menu?.import&&<Import c={c} kind="sizes" close={close} after={p=>{V('all');R([]);C(p.items.find(t=>t.print)?.id)}}/>}
 {menu?.zoom&&<Lightbox title={i.code+' · 原图'} src={src} close={close}/>}
 {menu?.crop&&<Crop c={c} i={i} close={close}/>}
 {menu?.reset&&<Confirm title="使用内置画稿？" text="将按物料文字重新排版。已有画稿保留在历史版本中。" ok="使用" run={async()=>{c.edit(i.id,{art:null,needsFile:false});await c.flush()}} onClose={close}/>}
 </>
}
