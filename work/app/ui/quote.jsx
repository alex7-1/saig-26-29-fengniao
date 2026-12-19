import React,{useState,useMemo} from 'react'
import {FileUp,Download,ArrowRight,Pencil,Check,Plus,Copy,Search,Trash2,SlidersHorizontal,ChevronDown,ChevronUp,RotateCcw,FileWarning,FileCheck2,AlertCircle,MoveRight,FileText,Dices,FileSpreadsheet,FileSearch,FileArchive} from 'lucide-react'
import {Btn,Field,Input,NumberField,Select,Modal,Notice,Seg,Confirm,Empty,edition,tell} from './base.jsx'
import {ItemEdit,Import} from './items.jsx'
import {report,currency,clone,source,snapshot,challenge,padMm} from '../shared/design.cjs'
import {labels,schema,units,dec} from '../shared/audit.cjs'
function PriceEdit({c,close}){
 const [rows,edit]=useState(c.p.items),[rate,all]=useState(''),[msg,note]=useState(c.p.note),[client,recipient]=useState(c.p.client)
 const [err,error]=useState('')
 function upd(j,field,val){edit(rows.map((i,n)=>n===j?{...i,[field]:val}:i))}
 const save=async()=>{
  for(const i of rows)if(dec(i.price)===null||+i.price>999999999.99||dec(i.rate)===null||+i.rate>100||!i.material.trim()){error(i.code+' 的价格、税率或材质有误');return}
  c.set({items:rows.map(i=>i.pendingPrice?{...i,pendingPrice:false}:i),note:msg,client})
  await c.flush();close();tell('应报金额已更新')
 }
 return <Modal title="价格表" wide onClose={close} foot={<><Btn className="plain to-left" run={()=>c.download('rates')}><Download/>导出原表</Btn><button onClick={close}>取消</button><Btn className="primary" run={save}>保存价格</Btn></>}>
 <div className="row rate-row"><label>统一税率</label><input aria-label="统一税率" inputMode="decimal" value={rate} onChange={e=>all(e.target.value)}/><span>%</span>
 <button onClick={()=>{if(dec(rate)===null||+rate>100)return error('请填写 0 到 100 的税率');edit(rows.map(i=>({...i,rate})));error('')}}>应用全部</button></div>
 {rows.some(i=>i.pendingPrice)&&<Notice>请核对新增物料的单价。保存后，零元行按免费处理。</Notice>}
 <div className="scroll prices"><table><thead><tr>{['编号','物料','材质','单位','未税单价（元）','税率（%）'].map(s=><th key={s}>{s}</th>)}</tr></thead>
 <tbody>{rows.map((i,j)=><tr key={i.id}><td>{i.code}</td><td>{i.name}{i.pendingPrice&&<small className="red">待确认</small>}</td>
 <td><input aria-label={i.id+'材质'} value={i.material} maxLength={160} onChange={e=>upd(j,'material',e.target.value)}/></td>
 <td><select aria-label={i.id+'单位'} value={i.unit} onChange={e=>upd(j,'unit',e.target.value)}>{units.map(s=><option key={s}>{s}</option>)}</select></td>
 {['price','rate'].map(k=><td key={k}><input aria-label={i.id+labels[k]} className="money-input" value={i[k]} maxLength={13} inputMode="decimal" onChange={e=>upd(j,k,e.target.value)}/></td>)}</tr>)}</tbody></table></div>
 <div className="cols2"><Input label="报价抬头" value={client} maxLength={40} placeholder="选填" onChange={recipient}/><Input label="单据备注" value={msg} maxLength={100} onChange={note} placeholder="如 报价有效期 7 天"/></div>
 {err&&<Notice>{err}</Notice>}</Modal>
}
function Original({c,rd,where,select}){
 const {p}=c
 const d=p.original||snapshot(p)
 function update(table,fn,k){c.commit(p=>({...p,original:{...(p.original||snapshot(p)),[table]:fn((p.original||snapshot(p))[table])}}),k)}
 const set=(t,j,f,v)=>update(t,o=>t==='summary'?{...o,[f]:v}:o.map((row,k)=>j===k?{...row,[f]:v}:row),[t,j,f].join('-'))
 const cell=(t,j,f,v)=>{
  const err=rd.issues.find(it=>it.table===t&&it.i===j&&it.field===f)
  return <input className={'cell '+f+(err?.related?' linked':err?' invalid':'')} maxLength={f==='upper'?100:39}
  aria-label={(t==='summary'?'原报合计':(d[t][j].id+' '+labels[t]))+labels[f]} title={err?err.title+' · '+err.want:labels[f]} value={v} onFocus={e=>e.target.select()} onChange={e=>set(t,j,f,e.target.value)}/>
 }
 const ids=new Set(d[where].map(i=>i.id+'|'+i.sku))
 const missing=rd.src[where].filter(i=>!ids.has(i.id+'|'+i.sku))
 return <><div className="under-tabs original-tabs">
 {['quote','materials'].map(t=><button key={t} className={'plain '+(t===where?'active':'')} onClick={()=>select(t)}>{t==='quote'?'原报明细':'原物料单'} <small>{d[t].length}</small></button>)}</div>
 <div className="scroll original"><table>
 <thead><tr>{schema[where].map(k=><th key={k}>{labels[k]}{k==='rate'?' %':k==='area'?' ㎡':['w','h'].includes(k)?' mm':''}</th>)}<th/></tr></thead>
 <tbody>{d[where].map((row,j)=><tr key={j} className="orig">{schema[where].map(f=><td key={f}>{cell(where,j,f,row[f])}</td>)}<td><button className="icon plain" title={'移除'+row.id} aria-label={'移除'+row.id} onClick={()=>update(where,arr=>arr.filter((_,k)=>j!==k))}><Trash2/></button></td></tr>)}</tbody></table></div>
 <div className="row flex-wrap addRow">{missing.map(i=><button key={i.id} onClick={()=>update(where,arr=>[...arr,{...i}])}><Plus/>补 {i.id}</button>)}
 <button className="plain" onClick={()=>update(where,arr=>[...arr,Object.fromEntries(schema[where].map(k=>[k,'']))])}><Plus/>空白行</button></div>
 <div className="original-totals">{schema.summary.map(f=><Field key={f} label={'原报'+labels[f]} extra={f==='upper'?'upper':''}>{cell('summary',0,f,d.summary[f])}</Field>)}</div>
 </>
}
function AuditView({rd,c}){
 const [links,setLinks]=useState(false),[where,tab]=useState('quote')
 const [modal,show]=useState(false)
 const {p}=c
 function repair(it){
   let o=clone(p.original||snapshot(p)),src=rd.src,t=it.table
   if(t==='summary')o.summary[it.field]=src.summary[it.field]
   else if(it.field==='missing'){
     const n=src[t].findIndex(x=>x.id+'|'+x.sku===it.key)
     if(n>=0){
       const next=src[t].slice(n+1)
       const before=o[t].findIndex(x=>next.some(y=>y.id===x.id&&y.sku===x.sku))
       o[t].splice(before===-1?o[t].length:before,0,src[t][n])
     }
   }
   else if(['extra','duplicate'].includes(it.field)){o[t].splice(it.i,1)}
   else{
     const current=o[t][it.i],target=src[t].find(x=>x.id===current.id&&x.sku===current.sku)
     if(!target)throw Error('请先核对编号')
     current[it.field]=target[it.field]
   }
   c.set({original:o})
 }
 return <div className="audit">
 <section className={'findings '+(!rd.issues.length?'passed':'')}>
 <header><div className="row">{rd.issues.length?<FileWarning/>:<FileCheck2/>}<h3>{rd.issues.length?'请核对 '+rd.primary.length+' 处':'未发现差异'}</h3>
 {rd.related.length>0&&<button className="plain" onClick={()=>setLinks(!links)}>关联 {rd.related.length} 处{links?<ChevronUp/>:<ChevronDown/>}</button>}</div>
 <div className="row">{rd.issues.length>0&&<button onClick={()=>show(true)}>按基准重填</button>}<Btn run={()=>c.download('audit')}><Download/>核对表</Btn></div></header>
 {!!rd.issues.length&&<div className="issue-list">{[...rd.primary,...(links?rd.related:[])].map((e,j)=>{
 const caption=e.id==='total'?'表尾':e.id||'空白'
 return <div className={'issue '+(e.related?'linked':'')} key={j}>
   <span className="mono">{caption}</span><b>{labels[e.table]}　{e.title}</b><div><s>{e.got}</s><ArrowRight/><span>{e.want}</span></div>
   {['materials','quote','summary'].includes(e.table)&&!e.related?<Btn className="plain accent" run={()=>repair(e)}>{e.field==='missing'?'补入':['extra','duplicate'].includes(e.field)?'删行':'修正'}</Btn>:null}</div>
 })}</div>}
 </section>
 <div className="audit-values"><div>原报明细　<b>¥ {currency(rd.quoted?.gross)}</b></div><div>原报表尾　<b>¥ {currency(rd.data.summary.gross)}</b></div><div>应报合计　<b>¥ {currency(rd.reference?.gross)}</b></div></div>
 <Original {...{c,rd,where,select:tab}}/>
 {modal&&<Confirm title="按当前点位和价格重填？" text="将重算原物料单、报价明细和汇总。可撤销，已保存的旧版仍在历史记录中。" ok="确认重填" onClose={()=>show(false)} run={async()=>{await c.flush();c.set({original:snapshot(p)});await c.flush()}}/>}
 </div>
}
function Sheet({c,rd,show}){
 const {p}=c,[filter,Q]=useState('')
 const rows=p.items.map((i,j)=>[i,rd.src.quote[j]]).filter(([i])=>[i.id,i.place,i.code,i.material,i.name].join('').toLowerCase().includes(filter.trim().toLowerCase()))
 const summary=rd.reference
 return <>
 <div className="amount-panel">
 <div><small>含税合计</small><strong>¥ {currency(summary?.gross)}</strong><span>{summary?.upper||'请核对金额'}</span></div>
 <div><small>未税金额</small><b>¥ {currency(summary?.net)}</b></div>
 <div><small>税额</small><b>¥ {currency(summary?.tax)}</b></div>
 <div><small>计价明细</small><b>{p.items.length} 项</b></div>
 </div>
 <div className="row between qtools"><div className="row"><label className="search"><Search/><input placeholder="查编号、物料或材质" value={filter} onChange={e=>Q(e.target.value)}/></label>
 <Btn className="plain" run={()=>c.download('numbers')}><Download/>明细</Btn></div>
 <div className="row"><button onClick={()=>show({kind:'points'})}><FileUp/>导入点位</button><button onClick={()=>show({edit:true})} className="dark"><Plus/>加物料</button></div></div>
 <div className="scroll quote-table"><table>
 <thead><tr>{['点位','物料 / 编号','尺寸（毫米）','数量','计费用量','未税单价','税率','税额','含税金额',''].map((l,k)=><th key={k} className={k>=3&&k<9?'right':''}>{l}</th>)}</tr></thead>
 <tbody>{rows.map(([i,a])=><tr key={i.id} onClick={()=>show({edit:true,id:i.id})}>
 <td>{i.id}<small>{i.place}</small></td>
 <td><b>{i.name}</b> <span className="gray">{i.code}</span><small>{i.material}</small></td>
 <td>{i.w} × {i.h}</td>
 <td className="right">{i.qty}</td>
 <td className="right">{i.unit==='㎡'?a.area:i.qty} {i.unit}</td><td className="right">{currency(a.price)}</td><td className="right">{a.rate}%</td><td className="right">{currency(a.tax)}</td>
 <td className="right"><b>{currency(a.gross)}</b></td><td><button className="plain icon" aria-label={'编辑'+i.id}><Pencil/></button></td></tr>)}</tbody>
 <tfoot><tr><td colSpan="3">{filter?'当前筛选':'合计'}　{rows.length} 项</td><td className="right">{rows.reduce((s,[i])=>s+i.qty,0)}</td><td colSpan="3"/><td className="right">{currency(rows.reduce((s,[,a])=>s+Math.round(+a.tax*100),0)/100)}</td><td className="right">{currency(rows.reduce((s,[,a])=>s+Math.round(+a.gross*100),0)/100)}</td><td/></tr></tfoot>
 </table></div>
 <div className="quote-notes">逐行计算未税额和税额，四舍五入到分后汇总。按面积计价的物料已计入数量。</div>
 </>
}
export function Quote({c}){
 const {p}=c,rd=useMemo(()=>report(p),[p]),[view,V]=useState(p.original&&rd.issues.length?'audit':'sheet'),[modal,show]=useState(null)
 const close=()=>show(null)
 function auditTab(v){
   if(v==='audit'&&!p.original)c.set({original:snapshot(p)})
   V(v)
 }
 return <>
 <div className="subbar">
 <Seg opts={{sheet:'应报清单',audit:'核对原单'+(rd.primary.length?' · '+rd.primary.length:'')}} value={view} set={auditTab}/>
 <div className="row quote-controls">
 {view==='sheet'?<><button onClick={()=>show({kind:'prices'})}><FileUp/>导入价格</button><button onClick={()=>show({rates:true})}><SlidersHorizontal/>价格表</button></>:<>
 <button className="plain" disabled={p.items.length<4} onClick={()=>show({try:true})}><Dices/>五处找错</button>
 <Btn className="plain" run={()=>c.download('backup')}><FileArchive/>存副本</Btn>
 <button onClick={()=>show({kind:'materials'})}><UploadIcon/>原物料单</button>
 <button onClick={()=>show({kind:'quote'})}><UploadIcon/>原报价</button></>}
 </div></div>
 {p.items.some(i=>i.pendingPrice)&&<Notice><span>有 {p.items.filter(i=>i.pendingPrice).length} 项价格待确认，合计暂供参考。</span><button onClick={()=>show({rates:true})}>核对价格</button></Notice>}
 {view==='sheet'?<Sheet {...{c,rd,show}}/>:<AuditView {...{c,rd}}/>}
 {modal?.edit&&<ItemEdit c={c} id={modal.id} initial="main" close={close}/>}
 {modal?.kind&&<Import c={c} kind={modal.kind} close={close}/>}
 {modal?.rates&&<PriceEdit c={c} close={close}/>}
 {modal?.try&&<Confirm title="在副本里试五处错漏？" text="复制点位与价格，随机改动五处原报内容。本项目保持不变。" onClose={close} ok="开始找错" run={()=>c.create({...p,title:p.title.slice(0,32)+' · 复核',original:challenge(p)}, {},'quote')}/>}
 </>
}
function UploadIcon(){return <FileUp/>}
