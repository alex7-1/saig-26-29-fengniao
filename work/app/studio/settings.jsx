import React,{useState} from 'react'
import {ArrowUp,ArrowDown,Check,Plus,Trash2,ImagePlus,FileUp,Download,X} from 'lucide-react'
import {Dialog,Field,Num,Pick,toast,fail,Seg,Themes} from './common'
import {readArt,types,hash} from './artfile'
import {imageInput} from './canvas'
import {key,pal,motifs,validColors,faceOf,clamp} from './model'
import {exportTable} from './audit'
import {routeItems} from './story'
import {Art} from './art'
import './settings.css'
const choices=Object.fromEntries(motifs.map(k=>[k,k]))
export function SourcePhoto({q,edit,space=false}){
 const tag=space?'spaceAsset':'floorAsset',share=space?'shareSpace':'shareFloor',a=q[tag]
 const [busy,wait]=useState(false),[error,set]=useState('')
 const upload=async file=>{
  set('');wait(true)
  try{
   const t=/\.pdf$/i.test(file.name)?await readArt(file):await imageInput(file,2650)
   const {url,width,height,name}=t
   const id=await hash(new TextEncoder().encode(url))
   edit({[tag]:{url,width,height,name,id},[share]:false})
  }catch(e){set(e.message)}
  finally{wait(false)}
 }
 return <div className="source-pick"><span>{space?'场地照片':'平面底图'}</span>
 {a?<img alt={space?'原照':'底图'} src={a.url}/>:null}
 <div className="actions"><Pick accept={types} disabled={busy} onFile={upload}>{busy?'正在读取':a?'换一张':space?'上传场地照':'上传平面图'}</Pick>
 {!!a&&<button className="icon" aria-label={space?'移除原照':'移除底图'} onClick={()=>edit({[tag]:null,[share]:false})}><Trash2/></button>}</div>
 {!!a&&<label className="simplecheck"><input type="checkbox" checked={q[share]===true} onChange={e=>edit({[share]:e.target.checked})}/>{space?'附入布置方案':'随平面图交付'}</label>}
 {!space&&a&&Math.abs(q.width/q.depth/(a.width/a.height)-1)>.05&&<small className="red">底图已铺满场地，长宽比有差异</small>}
 {error&&<small className="red" role="alert">{error}</small>}</div>
}
export function ArtTools({i,edit}){
 return <details className="wide art-more"><summary>图案与方向</summary><div className="formrow">
 {i.graphic&&<label className="simplecheck wide"><input type="checkbox" checked={!i.usePreset} onChange={e=>edit('usePreset')(!e.target.checked)}/>使用定制图案</label>}
 <Field label="图案" value={i.motif||''} disabled={!!i.graphic&&!i.usePreset} options={{'':'跟随主色',...choices}} onChange={edit('motif')}/>
 <Field label="箭头" value={i.arrow||'auto'} options={{auto:'默认',right:'向右',left:'向左',up:'向前',off:'隐藏'}} onChange={edit('arrow')}/>
 <Field label="底部小字" wide maxLength={32} placeholder="立牌下方" value={i.footer||''} onChange={edit('footer')}/></div></details>
}
export function PlanTools({p,live,update,select,close,tab}){
 const [view,change]=useState(tab||'material'),[q,edit]=useState(p),[incoming,set]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false)
 const [colors,color]=useState(pal(p).slice(1,5)),[motif,use]=useState(pal(p)[5])
 const mix={...q,theme:'mine',customColors:colors,motif}
 const apply=()=>{
   warn('')
   const current=live.current
   const patch={}
   if(incoming){
     if(current.items!==p.items){warn('点位或打卡已有更新，请重新导入');return}
     if(view!=='material'){change('material');warn('请确认点位表后保存，或点“放弃导入”');return}
     Object.assign(patch,{items:incoming,priced:false})
   }
   if(motif!==pal(p)[5]||colors.some((c,j)=>c!==pal(p)[j+1]))Object.assign(patch,{theme:'mine',customColors:colors,motif})
   if(q.routeOrder!==p.routeOrder)patch.routeOrder=routeItems(q).map(i=>i.id)
   if(q.blocks.some(b=>b.x+b.w>q.width||b.y+b.h>q.depth)){change('space');warn('请调整障碍物，不能超出场地');return}
   for(const k of ['blocks','floorAsset','spaceAsset','shareFloor','shareSpace'])if(q[k]!==p[k])patch[k]=q[k]
   if(Object.keys(patch).length)update({...current,...patch})
   if(incoming){select(incoming[0].id);toast('已更新 '+incoming.length+' 个点位')}
   close()
 }
 const table=async file=>{
   warn('');set(null);wait(true)
   try{
    const {importTable}=await import('../ui/tables.js')
    const {data}=await importTable({...p,items:p.items.map(i=>({...i,art:i.asset}))},file,'points')
    const items=data.items.map(i=>{
      const {art,...t}=i
      const old=p.items.find(x=>x.code===i.code)
      const facing=old?.rot===i.rot?old?.face:undefined
      return {...t,asset:art,face:facing||faceOf(p,{...i,face:null})}
    })
    set(items)
   }catch(e){warn(e.name==='TypeError'?'读表中断，请联网重试':e.message)}finally{wait(false)}
 }
 const reorder=(j,n)=>{
  const order=routeItems(q).map(v=>v.id)
  order.splice(n,0,order.splice(j,1)[0])
  edit({...q,routeOrder:order})
 }
 const startColor=(j,v)=>color(a=>a.map((c,k)=>j===k?v:c))
 const rows=routeItems(q)
 const fix=(n,v)=>edit({...q,blocks:q.blocks.map((b,k)=>k===n?{...b,...v}:b)})
 const remove=n=>edit({...q,blocks:q.blocks.filter((b,k)=>k!==n)})
 const part=d=>edit(o=>({...o,...d}))
 return <Dialog title="布场设置" close={close} lock={busy} extra="toolbox" foot={<><button onClick={close}>取消</button><button className="primary" disabled={busy} onClick={apply}>{view==='material'&&incoming?'更新点位':'保存设置'}</button></>}>
 <Seg value={view} choose={k=>{change(k);warn('')}} options={{material:'点位表',color:'配色',route:'动线',space:'场地'}}/>
 {view==='material'&&<div className="tool-content"><div className="actions"><button onClick={()=>exportTable(p,'points')}><Download/>{p.items.length?'下载点位表':'下载空表'}</button><Pick accept=".csv,.xlsx" onFile={table} disabled={busy}><FileUp/>{busy?'正在读表':'导入点位表'}</Pick></div>
 {incoming?<><button onClick={()=>set(null)}>放弃导入</button><p>用这 {incoming.length} 个点位替换现有 {p.items.length} 个。同编号保留画稿和历史，表外点位将移除。</p><div className="route-rows">{incoming.map(i=><div key={i.id}><b>{i.code}</b><span>{i.name}　{i.place}</span></div>)}</div></>:<p className="muted">尺寸、距离用毫米，坐标从左上角量到点位中心。支持表格和逗号分隔文件。</p>}
 </div>}
 {view==='color'&&<div className="tool-content">{p.items.some(i=>i.print&&!i.asset)&&<div className="color-art"><Art p={mix} i={p.items.find(i=>i.print&&!i.asset)}/></div>}
 <div className="color-grid">{['主色','底色','亮色','深色字'].map((name,k)=><label key={k}>{name}<input type="color" aria-label={name} value={colors[k]} onChange={e=>startColor(k,e.target.value)}/><small>{colors[k]}</small></label>)}</div>
 <Field label="主图案" value={motif} onChange={use} options={choices}/><p className="muted">自带画稿跟随主色。上传的原稿保留原色。</p></div>}
 {view==='route'&&<div className="tool-content route-rows">{!rows.length&&<p>请先添加点位。</p>}
 {rows.map((i,n)=><div key={i.id}><b>{key(n+1)}</b><span>{i.name}　<small>{i.place}</small></span><button aria-label={'上移 '+i.code} className="icon" disabled={n===0} onClick={()=>reorder(n,n-1)}><ArrowUp/></button><button aria-label={'下移 '+i.code} disabled={n===rows.length-1} onClick={()=>reorder(n,n+1)} className="icon"><ArrowDown/></button></div>)}
 {!!rows.length&&<p className="muted">画册与方案按此顺序列出。活动资料里已写好的路线文字请一并核对。</p>}</div>}
 {view==='space'&&<div className="tool-content">
 <div className="formrow"><SourcePhoto q={q} edit={part}/><SourcePhoto q={q} edit={part} space/></div>
 <p className="muted">未勾选的相片和底图只在本机与项目文件中保留。</p>
 <div className="space"><h3>避让区域</h3><button onClick={()=>part({blocks:[...q.blocks,{name:'立柱',x:Math.floor(q.width/2-250),y:Math.floor(q.depth/2-250),w:500,h:500}]})}><Plus/>添加障碍</button></div>
 {q.blocks.map((b,j)=><div key={j} className="block-row"><div className="space"><Field value={b.name} label="名称" onChange={v=>fix(j,{name:v})} maxLength={16}/><button className="icon" aria-label={'移除障碍 '+(j+1)} onClick={()=>remove(j)}><Trash2/></button></div>
 <Field label="区域用途" value={b.mode||'auto'} options={{auto:'按名称',clear:'预留通道',tall:'墙或立柱',low:'矮台'}} onChange={v=>fix(j,{mode:v==='auto'?undefined:v})}/>
 <div className="formrow">{[['x','左侧留空'],['y','上方留空'],['w','宽度'],['h','进深']].map(([k,n])=><Num label={n} suffix="毫米" key={k} value={b[k]} onChange={v=>fix(j,{[k]:v})} min={'xy'.includes(k)?0:50} max={'xw'.includes(k)?q.width:q.depth}/>)}</div></div>)}
 </div>}
 {error&&<p role="alert" className="red">{error}</p>}
 </Dialog>
}
