import React,{useState} from 'react'
import {Check,Download,FileUp,ArrowLeft,CheckCheck,RotateCcw,ChevronDown,ChevronUp,ArrowRight} from 'lucide-react'
import {source,cash,csv,fname,download} from './model'
import {report as amounts,snapshot,challenge} from '../shared/design.cjs'
import {labels,schema} from '../shared/audit.cjs'
import {Field,Pick,toast,Dialog,Seg,fail} from './common'
export const templateFor=(p,which)=>{
 const s=source(p)
 const fields={prices:['物料编号','物料名称','单位','未税单价','税率%','材质'],materials:['点位号','物料编号','宽度','高度','数量'],points:['点位号','物料编号','物料名称','位置','宽度','高度','数量','占地深','中心横距','中心纵距','材质','单位','转角','未税单价','税率%','出血']}[which]
 const rows=which==='prices'?p.items.map(i=>[i.code,i.name,i.unit,i.price,i.rate,i.material]):which==='materials'?s.materials.map(i=>[i.id,i.sku,i.w,i.h,i.qty]):p.items.map(i=>[i.id,i.code,i.name,i.place,i.w,i.h,i.qty,i.foot,i.x,i.y,i.material,i.unit,i.rot,i.price,i.rate,i.bleed])
 return csv([fields,...rows])
}
export const exportTable=(p,type)=>download(templateFor(p,type),fname(p.title)+' · '+({prices:'价目表',points:'点位表',materials:'物料单'})[type]+'.csv','text/csv')
const types='.csv,.xlsx'
export async function uploadTable(p,update,file,type){
 const {importTable}=await import('../ui/tables.js')
 const res=await importTable(p,file,type,{quoteSpecs:true})
 let incoming=res.data
 if(['materials','quote'].includes(type)){
  incoming={...incoming,original:incoming.original,importedOriginal:{...p.importedOriginal,[type]:incoming.original[type],...(type==='quote'?{summary:incoming.original.summary}:{})}}
 }else incoming={...incoming,priced:false}
 update(incoming);toast('已读入 '+res.count+' 行')
}
const descriptions={unit:'单位',w:'宽度',h:'高度',material:'材质'}
const specKeys=Object.keys(descriptions)
const specs=i=>({unit:i.unit,w:String(i.w),h:String(i.h),material:i.material})
const comparable=(k,v)=>{
 const s=String(v??'').trim()
 if(k==='unit'&&/^(平方米|m²|m2|平米)$/i.test(s))return '㎡'
 if((k==='w'||k==='h')&&/^\d+(\.0+)?$/.test(s))return String(Number(s))
 return s
}
export function report(p){
 const result=amounts(p)
 const refs=new Map()
 result.src.quote=result.src.quote.map((row,j)=>{
   const ref={...row,...specs(p.items[j])}
   refs.set(row.id+'|'+row.sku,ref)
   return ref
 })
 if(p.original)result.data.quote.forEach((row,i)=>{
   const key=row.id+'|'+row.sku,ref=refs.get(key)
   if(!ref)return
   for(const field of specKeys){
    if(!Object.hasOwn(row,field)||comparable(field,row[field])===comparable(field,ref[field]))continue
    const diff={table:'quote',i,key,id:row.id,uid:'quote.'+row.id+'.'+field,field,title:descriptions[field]+'不符',got:row[field]||'空白',want:ref[field],related:false}
    result.primary.push(diff);result.issues.push(diff)
   }
 })
 return result
}
export function Audit({p,update}){
 const [original,show]=useState(false),[tab,choose]=useState('quote')
 const rd=report(p),data=rd.data,ref=rd.src
 const columns=tab==='quote'?[...schema.quote,...specKeys.filter(k=>data.quote.some(row=>Object.hasOwn(row,k)))]:schema[tab]
 const [printing,working]=useState(false)
 async function print(){
  working(true)
  try{
   const {auditPaper}=await import('./field-paper')
   const blob=await auditPaper(p,rd)
   download(blob,fname(p.title)+' · '+(rd.issues.length?'差异明细':'核价通过')+'.pdf','application/pdf')
  }catch(e){fail(e)}finally{working(false)}
 }
 const upload=type=>file=>uploadTable(p,update,file,type)
 function setRaw(o){update({...p,original:o})}
 function repair(it){
  const o=structuredClone(p.original||snapshot(p)),t=it.table
  if(t==='summary')o.summary[it.field]=ref.summary[it.field]
  else if(it.field==='missing'){
   const n=ref[t].findIndex(x=>x.id+'|'+x.sku===it.key)
   if(n<0)return toast('请先核对编号',true)
   const next=ref[t].slice(n+1),before=o[t].findIndex(x=>next.some(y=>y.id===x.id&&y.sku===x.sku))
   o[t].splice(before===-1?o[t].length:before,0,ref[t][n])
  }else if(['extra','duplicate'].includes(it.field)){o[t].splice(it.i,1)}
  else{
   const current=o[t]?.[it.i],target=ref[t]?.find(x=>x.id===current?.id&&x.sku===current?.sku)
   if(!target||!(schema[t]?.includes(it.field)||t==='quote'&&specKeys.includes(it.field)))return toast('请先核对原单',true)
   current[it.field]=target[it.field]
  }
  setRaw(o)
 }
 function cell(t,j,k,v){
  const o=structuredClone(p.original||snapshot(p));if(t==='summary')o.summary[k]=v;else o[t][j][k]=v
  setRaw(o)
 }
 const detail=(errors)=>csv([['清单','点位号','检查项','原单','应报','类别'],...errors.map(e=>[labels[e.table],e.id,e.title,e.got,e.want,e.related?'连带':'单项']),['单项差异',rd.primary.length],['连带差异',rd.related.length],['应报金额',ref.summary.gross],['原报金额',data.summary.gross]])
 return <div className="auditpanel panel">
 <div className="space options"><div className="actions"><Pick accept={types} onFile={upload('materials')}><FileUp/>原物料单</Pick><Pick accept={types} onFile={upload('quote')}><FileUp/>原报价</Pick><button onClick={()=>exportTable(p,'materials')}>物料模板</button></div>
 <div className="actions"><button onClick={()=>show(!original)}>{original?'收起':'查看原单'}{original?<ChevronUp/>:<ChevronDown/>}</button><button disabled={!p.original} onClick={()=>download(detail(rd.issues),fname(p.title)+' · 核价记录.csv','text/csv')}><Download/>核价记录</button><button disabled={!p.original||printing} onClick={print}>{printing?'正在排版':'核对单'}</button></div></div>
 {!p.original?<div className="auditnone"><h2>等待原单</h2><p>导入要核对的报价或物料单。可用「下载表格」导出的报价格式。</p><div className="actions"><button onClick={()=>{setRaw({...snapshot(p),quote:ref.quote});show(true)}}>用当前报价</button>{p.practice&&p.items.length>=4&&<button onClick={()=>setRaw(challenge(p))}>五处错报</button>}</div></div>:<>
 <div className="audittotal"><div><span>应报合计</span><strong>{cash(ref.summary.gross)}</strong></div><div><span>原报合计</span><strong>{cash(data.summary.gross)}</strong></div><div><span>单项差异</span><strong className={rd.primary.length?'red':'oktext'}>{rd.primary.length} 处</strong></div><div><span>连带差异</span><strong>{rd.related.length} 处</strong></div></div>
 <div className="caps">应报大写　{ref.summary.upper}</div>
 {rd.issues.map((v,k)=><div className={'issue'+(v.related?' related':'')} key={v.uid+k}><b>{v.table==='summary'?'合计':v.id}　{labels[v.table]}</b><span>{v.title}</span><div><s>{v.got}</s><ArrowRight/><strong>{v.want}</strong></div>{v.related?<small>随明细复核</small>:['materials','quote','summary'].includes(v.table)?<button onClick={()=>repair(v)}>按应报改</button>:<small>请核对基础表</small>}</div>)}
 {!rd.issues.length&&<div className="caps oktext"><CheckCheck/>　明细、税额、合计和大写一致</div>}
 </>}
 {original&&<div className="original"><div className="space"><Seg value={tab} choose={choose} options={{quote:'原报价',materials:'原物料单'}}/><button disabled={!p.importedOriginal?.[tab]} onClick={()=>setRaw({...dataPick(p),[tab]:p.importedOriginal[tab],...(tab==='quote'?{summary:p.importedOriginal.summary}:{})})}><RotateCcw/>恢复导入</button></div>
 <div className="scrolltable"><table><thead><tr>{columns.map(f=><th key={f}>{descriptions[f]||labels[f]}</th>)}</tr></thead><tbody>
 {data[tab].map((row,j)=><tr key={j}>{columns.map(k=><td key={k}><input aria-label={labels[tab]+(j+1)+' '+(descriptions[k]||labels[k])} value={row[k]||''} onChange={e=>cell(tab,j,k,e.target.value)}/></td>)}</tr>)}
 </tbody></table></div>
 {tab==='quote'&&<div className="formrow">{schema.summary.map(k=><Field key={k} label={'原报'+labels[k]} value={data.summary[k]} onChange={v=>cell('summary',0,k,v)}/>)}</div>}</div>}
 </div>
}
function dataPick(p){return p.original||snapshot(p)}
