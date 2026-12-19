import React,{useState,useRef} from 'react'
import {Scan} from 'lucide-react'
import {Plus,Check,ArrowRight,Pencil,Trash2,Upload,Download,FileUp,Copy,ImagePlus,ImageDown,ArrowUpRight} from 'lucide-react'
import {api,Btn,Seg,Field,Input,NumberField,Select,Modal,Notice,Picker,Confirm,edition,steps,fileUrl,imgUrl,sendFile,tableTypes,pictureTypes,fail,tell} from './base.jsx'
import {catalog,clone,signature,freshItem,item,place,problems,layoutIssues,codeRX,source,printable} from '../shared/design.cjs'
import {units,dec} from '../shared/audit.cjs'
import {importTable} from './tables.js'
const types=Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,v[0]]))
export function Import({c,kind,close,after}){
 const [parsed,set]=useState(null),[err,msg]=useState('')
 const config={prices:['价格表','rates','按编号更新相应物料的单价、单位、税率和材质。'],points:['点位表','points','导入后会以新表替换点位清单。已有编号保留价格和稿件。'],sizes:['尺寸表','sizes','按物料编号匹配画稿。可只更新表内物料，也可替换全部。'],quote:['原报价','numbers','按原样记录表中金额和大写，和点位、价格表分开核对。']}
 const [name,file,hint]=kind==='materials'?['原物料单','points','对照已确认的点位表核对原物料。按件计价只检查编号与数量。']:config[kind]
 const preferMerge=kind==='sizes'&&edition==='suite'
 async function doImport(f){
  try{const res=await importTable(c.p,f,kind);set(res);msg('')}catch(e){set(null);msg(e.message)}
 }
 async function finish(merge){
   if(!parsed)return
   const data={...parsed.data}
   if(merge){
     const newset=new Map(data.items.map(i=>[i.code.toLowerCase(),i]))
     const oldCodes=new Set(c.p.items.map(i=>i.code.toLowerCase()))
     data.items=[...c.p.items.map(i=>newset.get(i.code.toLowerCase())||i),...data.items.filter(i=>!oldCodes.has(i.code.toLowerCase()))]
   }
   const reasons=problems(data)
   if(reasons.length)throw Error(reasons[0])
   c.commit(data);await c.flush();close();after?.(data);tell('已读入 '+parsed.count+' 行')
 }
 return <Modal title={'导入'+name} onClose={close} foot={<><Btn className="plain to-left" run={()=>c.download(file)}><Download/>下载模板</Btn><button onClick={close}>取消</button>{preferMerge&&<Btn disabled={!parsed} run={()=>finish(false)}>替换清单</Btn>}<Btn disabled={!parsed} className="primary" run={()=>finish(preferMerge)}>{preferMerge?'合并更新':kind==='sizes'||kind==='points'?'替换清单':'确认导入'}</Btn></>}>
 <p className="help">{hint}</p>
 <Picker accept={tableTypes} extra="dropbox" run={doImport} title={name}><FileUp/><b>选择或拖入表格</b><small>工作簿第一张表，或逗号分隔表</small></Picker>
 {kind==='prices'&&<p className="help">税率可填 6 或 6%，两种都按 6% 计。</p>}
 {parsed&&<p className="help green">共读到 {parsed.count} 项，请确认后导入。</p>}
 {err&&<Notice>{err}</Notice>}</Modal>
}
function PickReference({c,done,close}){
 const box=useRef(),start=useRef()
 const [area,select]=useState(null)
 const pos=e=>{const b=box.current.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))]}
 const save=async()=>{
   if(!area)return
   const rev=await c.flush()
   const a=await api(c.base+'/reference',{rev,box:area})
   done({id:a.id})
 }
 return <Modal title="截取参考图" wide onClose={close} foot={<><button onClick={close}>返回</button><Btn className="primary" run={save} disabled={!area}>使用选区</Btn></>}>
 <p className="help">在效果图上拖框，选中这处物料。</p>
 <div className="aligner"><div ref={box} onPointerDown={e=>{start.current=pos(e);e.currentTarget.setPointerCapture(e.pointerId)}}
 onPointerMove={e=>{if(!start.current)return;const [l,t]=start.current,[x,y]=pos(e);if(Math.abs(l-x)>.015&&Math.abs(t-y)>.015)select([Math.min(l,x),Math.min(t,y),Math.abs(l-x),Math.abs(t-y)])}}
 onPointerUp={()=>start.current=null} onPointerCancel={()=>start.current=null}>
 <img src={imgUrl(c.rec,'render')} draggable="false" alt="本场效果示意"/>
 {area&&<div style={{left:area[0]*100+'%',top:area[1]*100+'%',width:area[2]*100+'%',height:area[3]*100+'%'}}/>}
 </div></div></Modal>
}
export function ItemEdit({c,id,close,initial,copy=false,after}){
 const {p}=c
 const current=p.items.find(i=>i.id===id)
 const fresh=!current||copy
 const [d,put]=useState(()=>{
   if(copy&&current){
     const next=freshItem(p,current.kind)
     return {...current,id:next.id,code:next.code,x:next.x,y:next.y,ref:null}
   }
  return current?clone(current):{...freshItem(p,initial||'guide'),needsFile:edition==='press'}
 })
 const [ask,remove]=useState(false),[err,error]=useState('')
 const [crop,toggleCrop]=useState(false)
 const plan=steps.includes('plan'),print=steps.includes('press'),quote=steps.includes('quote')
 const set=fields=>{error('');put(old=>({...old,...fields}))}
 const apply=async()=>{
  if(!codeRX.test(d.id)||!codeRX.test(d.code)){error('编号用 1 到 20 位中文、字母、数字、横线或下划线');return}
  if(!d.place.trim()||!d.name.trim()||!d.material.trim())return error('请补全位置、名称和材质')
  if(quote&&(dec(d.price)===null||dec(d.rate)===null||+d.rate>100||+d.price>999999999.99))return error('请检查价格和税率，最多两位小数')
  if(d.art&&(!current||d.w!==current.w||d.h!==current.h||d.bleed!==current.bleed))d.art={...d.art,approved:false}
  const priceEdited=!!current&&['price','unit','rate'].some(k=>d[k]!==current[k])
  const specChanged=!!current&&['kind','material'].some(k=>d[k]!==current[k])
  const updated={...d,pendingPrice:priceEdited?false:!!d.pendingPrice||specChanged}
  let data={...p,items:fresh?[...p.items,updated]:p.items.map(i=>i.id===id?updated:i)}
  const issues=problems(data)
  if(issues.length)return error(issues[0])
  if(data.items.length>300)return error('每场最多 300 个点位')
  c.commit(data);await c.flush();after?.(d.id);close();tell(fresh?'已加到清单':'已更新点位')
 }
 function changeKind(kind){
  const next=place(p,item(kind,1,{id:d.id,code:d.code,x:d.x,y:d.y,word:kind==='main'?p.title:catalog[kind][0]}),p.items.filter(o=>fresh||o.id!==id))
  if(edition==='press'){next.print=true;next.needsFile=true}
  set(next)
 }
 return <Modal wide={plan} title={fresh?(copy?'复制物料':'添加物料'):'编辑物料'} onClose={close} foot={<>
 {!fresh&&<button className="plain red to-left" disabled={p.items.length===1} onClick={()=>remove(true)}><Trash2/>删除</button>}
 <button onClick={close}>取消</button><Btn className="primary" run={apply}><Check/>{fresh?'添加':'保存'}</Btn></>}>
 <div className={'edit-body '+(plan?'split':'')}>
 <div className="form cols2">
 <Select label="物料类型" options={types} value={d.kind} onChange={changeKind}/>
 <Input label="物料名称" value={d.name} onChange={name=>set({name})} maxLength={160}/>
 <Input label="物料编号" value={d.code} onChange={code=>set({code:code.trim()})} maxLength={20}/>
 <Input label="材质" value={d.material} onChange={material=>set({material})} maxLength={160}/>
 <Input label="点位编号" value={d.id} onChange={id=>set({id:id.trim()})} maxLength={20}/>
 <Input label="位置" value={d.place} onChange={place=>set({place})} maxLength={160}/>
 <NumberField label="宽度" value={d.w} suffix="毫米" onChange={w=>set({w})}/>
 <NumberField label={d.kind==='stage'?'深度':'高度'} value={d.h} suffix="毫米" onChange={h=>set({h})}/>
 <NumberField label="数量" value={d.qty} onChange={qty=>set({qty})}/>
 {quote?<Select label="计价单位" options={units} value={d.unit} onChange={unit=>set({unit})}/>:<Input label="画面文字" value={d.word} onChange={word=>set({word})}/>}
 {quote&&<><Input label="未税单价" help="元" value={d.price} inputMode="decimal" onChange={price=>set({price})}/><Input label="税率" help="%" value={d.rate} inputMode="decimal" onChange={rate=>set({rate})}/></>}
 </div>
 <div className="form cols2">
 {plan&&<>
 <NumberField label="距左" value={d.x} suffix="毫米" onChange={x=>set({x})}/>
 <NumberField label="距上" value={d.y} suffix="毫米" onChange={y=>set({y})}/>
 <NumberField label="占地深" value={d.kind==='stage'?d.h:d.foot} suffix="毫米" onChange={foot=>set(d.kind==='stage'?{h:foot}:{foot})}/>
 <Select label="摆放方向" value={String(d.rot)} options={{'0':'横放','90':'竖放'}} onChange={v=>set({rot:+v})}/>
 <Input label="画面文字" value={d.word} onChange={word=>set({word})} maxLength={500}/>
 <Select label="画稿底色" value={String(d.ink)} options={{'0':'主色','1':'米白','2':'点缀色'}} onChange={v=>set({ink:+v})}/>
 </>}
 {print&&<>{edition==='press'?<Select label="画稿底色" value={String(d.ink)} options={{'0':'主色','1':'米白','2':'点缀色'}} onChange={v=>set({ink:+v})}/>:<Select label="制作方式" options={{yes:'需要印刷',no:'只搭建'}} value={d.print?'yes':'no'} onChange={v=>set({print:v==='yes'})}/>}
 <NumberField label="单边出血" value={d.bleed} suffix="毫米" min={1} max={50} onChange={bleed=>set({bleed})}/></>}
 {steps.includes('site')&&<div className="span form"><Picker title="参考图" extra="ref-picker" accept={pictureTypes} run={async file=>{const a=await sendFile(file,'ref');set({ref:{id:a.id}})}}>{d.ref?<img src={fileUrl(d.ref.id)}/>:<ImagePlus/>}{d.ref?'更换参考图':'指定参考图'}</Picker>
 <div className="row between"><button className="plain" onClick={()=>toggleCrop(true)}><Scan/>从效果图截取</button>{d.ref&&<button className="plain" onClick={()=>set({ref:null})}>恢复自动参考</button>}</div></div>}
 </div></div>
 {err&&<Notice>{err}</Notice>}
 {crop&&<PickReference c={c} close={()=>toggleCrop(false)} done={ref=>{set({ref});toggleCrop(false)}}/>}
 {ask&&<Confirm title={'删除 '+current.id+'？'} text="此物料将从项目中移除。可通过历史版本恢复。" danger ok="删除" run={async()=>{const items=p.items.filter(i=>i.id!==current.id);c.set({items});await c.flush();after?.(items[0]?.id);close()}} onClose={()=>remove(false)}/>}
 </Modal>
}
