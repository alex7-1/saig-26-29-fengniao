import React,{useEffect,useRef,useState} from 'react'
import {Glyph} from './key-glyph'
import {purchase} from './model'
import {FileUp} from 'lucide-react'
import {source,cash,quoteCSV,quoteErrors,fname,download,units,key,changeItem,regularFont} from './model'
import {Heading,Field,Num,toast,Dialog,Pick,Seg,fail} from './common'
import {Audit,exportTable,uploadTable} from './audit'
import './audit.css'
export function Quote({p,update,select,go}){
 const [tab,view]=useState('calc'),[pdf,busy]=useState(false)
 const s=source(p),errors=quoteErrors(p)
 const confirm=()=>{if(errors.length){toast(errors[0],true);return}update({...p,priced:!p.priced})}
 const getCSV=()=>{if(errors.length){toast(errors[0],true);return}download(quoteCSV(p),fname(p.title)+' · 物料报价.csv','text/csv;charset=utf-8')}
 const task=useRef(null),[slow,showSlow]=useState(false)
 const cancel=()=>{task.current=null;busy(false);showSlow(false)}
 useEffect(()=>()=>{task.current=null},[])
 useEffect(()=>{
  if(task.current&&task.current.order!==p){
   cancel()
   toast('项目已变，请重新出单')
  }
 },[p])
 const getPDF=async()=>{
  if(errors.length){toast(errors[0],true);return}
  const job=task.current={order:p}
  busy(true)
  const delay=setTimeout(()=>{if(task.current===job)showSlow(true)},5000)
  try{
   const [{quotePDF}]=await Promise.all([import('./book'),regularFont()])
   if(task.current!==job)return
   const bytes=await quotePDF(p)
   if(task.current===job)download(bytes,fname(p.title)+' · 物料报价.pdf','application/pdf')
  }catch(e){if(task.current===job)fail(e.name==='TypeError'?Error('网络中断，请重试或下载表格'):e)}
  finally{clearTimeout(delay);if(task.current===job)cancel()}
 }
 return <main className="board"><Heading title="物料报价" sub={p.priced?'已核对单价':'当前为参考价，可逐项改价'}><button onClick={()=>{try{purchase(p)}catch(e){fail(e)}}}>采购单</button><button onClick={getCSV}><Glyph name="bill"/>下载表格</button><button disabled={pdf} onClick={getPDF}><Glyph name="export"/>{pdf?'制作中':'报价单'}</button><button className={p.priced?'':'primary'} onClick={confirm}><Glyph name={p.priced?'undo':'proof'}/>{p.priced?'取消确认':'确认单价'}</button></Heading>
 {slow&&<div className="warning space" role="status"><span>仍在排版，可先下载表格</span><button onClick={cancel}>取消出单</button></div>}
 <div className="space quotetabs"><Seg value={tab} choose={view} options={{calc:'核算报价',audit:'核对原单'}}/>{tab==='calc'&&<div className="actions"><button onClick={()=>exportTable(p,'prices')}>价目模板</button><Pick accept=".csv,.xlsx" onFile={file=>uploadTable(p,update,file,'prices')}><FileUp/>导入单价</Pick></div>}</div>
 {tab==='audit'?<Audit {...{p,update}}/>:<>
 <div className="panel"><div className="summary"><span>{p.items.length} 种物料</span><span>未税　{cash(s.summary.net)}</span><span>税额　{cash(s.summary.tax)}</span><strong>含税合计　{cash(s.summary.gross)}</strong></div>
 {errors.length>0&&<div className="warning">{errors[0]}</div>}
 <div className="scrolltable quotegrid"><table><thead><tr>{['编号','物料 / 规格（毫米）','工艺材料','数量','单位','面积（㎡）','未税单价','税率 %','含税金额'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
 {p.items.map((i,j)=>{
 const edit=k=>v=>update({...changeItem(p,i,{[k]:v}),priced:false})
 const v=s.quote[j]
 return <tr key={i.id}><td><button className="flat number" onClick={()=>{select(i.id);go('plan')}}>{i.code}</button></td>
 <td><b>{i.name}</b><small>{i.w} × {i.h}</small></td>
 <td><input aria-label={i.id+' 工艺材料'} className="matter" value={i.material} maxLength={54} onChange={e=>edit('material')(e.target.value)}/></td>
 <td><Num label={i.id+' 数量'} className="qty" value={i.qty} onChange={edit('qty')} min={1} max={100000}/></td>
 <td><select aria-label={i.id+' 单位'} value={i.unit} onChange={e=>edit('unit')(e.target.value)}>{units.map(t=><option key={t}>{t}</option>)}</select></td>
 <td>{v.area||'—'}</td>
 <td><input aria-label={i.id+' 单价'} className="money" inputMode="decimal" value={i.price} maxLength={11} onChange={e=>edit('price')(e.target.value)}/></td>
 <td><input aria-label={i.id+' 税率'} className="qty" inputMode="decimal" value={i.rate} maxLength={6} onChange={e=>edit('rate')(e.target.value)}/></td>
 <td><b>{cash(v.gross)}</b></td></tr>
 })}</tbody></table></div>
 <div className="notes"><Field label="报价说明" area wide maxLength={600} placeholder="请写明运输、安装、撤收和自备项目" value={p.note} onChange={v=>update({...p,note:v})}/></div>
 </div></>}</main>
}
