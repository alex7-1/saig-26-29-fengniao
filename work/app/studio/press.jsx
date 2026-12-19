import React,{useEffect,useState} from 'react'
import {Glyph} from './key-glyph'
import {FileUp,ImageUp,FolderArchive,X} from 'lucide-react'
import {Heading,Dialog,Pick,toast,fail,Num,Field,Seg} from './common'
import {Art} from './art'
import {key,download,fname,changeItem,faceOf} from './model'
import {info,readArt,multiArt,types} from './artfile'
import {minDpi,codeRX} from '../shared/design.cjs'
import './delivery.css'
const trim=(v,n)=>Number(v.toFixed(n))
function preflight(i){
 const result=info(i)
 if(result.status!=='ok')return result
 const msg=!i.material.trim()?'请填材质':!i.name.trim()?'请填名称':
  !i.asset&&!String(i.word||'').trim()?'请填画面文字':
  i.w<10||i.h<10||Math.max(i.w/i.h,i.h/i.w)>60?'请核对尺寸':''
 return msg?{...result,status:'incomplete',msg}:result
}
export function ProofEdit({p,i,update,close,select,go}){
 const [next,set]=useState(i),test=preflight(next)
 const patch=d=>set(q=>({...q,...d})),edit=k=>v=>set(q=>({...q,[k]:v,asset:q.asset&&['w','h','bleed'].includes(k)?{...q.asset,approved:false}:q.asset}))
 function save(){
  if(!codeRX.test(next.code)||p.items.some(j=>j!==i&&j.code.toUpperCase()===next.code.toUpperCase()))return toast('请填写不重复的物料编号',true)
  update(changeItem(p,i,next));close()
 }
 const photo=next.asset
 const meta=async file=>{const a=await readArt(file);if(a.id!==photo?.id)patch({asset:a,needsFile:false})}
 return <Dialog big title={'核对画稿 · '+i.name} close={close} foot={<><button onClick={close}>取消</button><button className="primary" onClick={save}>保存画稿</button></>}>
 <div className="proofdialog"><div className="artframe"><Art p={p} i={next}/><span>成品　{next.w} × {next.h} 毫米</span></div>
 <div className="formrow">
 <Field label="物料编号" value={next.code} onChange={edit('code')} maxLength={20}/><Field label="物料名称" value={next.name} onChange={edit('name')} maxLength={32}/>
 <div className="trio wide"><Num label="宽度" value={next.w} min={10} onChange={edit('w')}/><Num label="高度" value={next.h} min={10} onChange={edit('h')}/><Num label="出血" value={next.bleed} min={1} max={50} onChange={edit('bleed')}/></div>
 <Field label="材质" value={next.material} maxLength={48} onChange={edit('material')}/><Num label="印刷数量" value={next.qty} max={100000} onChange={edit('qty')}/>
 {!photo&&<><Field label="画面文字" wide value={next.word} onChange={edit('word')} maxLength={32}/><Field label="小字" wide value={next.caption} onChange={edit('caption')} maxLength={50}/></>}
 {photo&&<><div className="wide assetinfo">{photo.name}　{test.dpi?test.dpi+' 像素/英寸':'矢量原稿'}{photo.mixed?' · 含位图，请核对清晰度':''}</div>
 {test.loss>.005&&<div className="wide crops"><p>四边含出血，约裁去 {trim(test.loss*100,1)}%</p>
 <Field type="range" min="0" max="1" step=".01" label="左右取景" value={photo.cx} onChange={v=>patch({asset:{...photo,cx:+v,approved:false}})}/>
 <Field type="range" min="0" max="1" step=".01" label="上下取景" value={photo.cy} onChange={v=>patch({asset:{...photo,cy:+v,approved:false}})}/>
 <button onClick={()=>patch({asset:{...photo,approved:true}})}>{photo.approved?'已确认':'确认裁边'}</button></div>}</>}
 <div className="wide actions"><Pick accept={types} onFile={meta}><ImageUp/>{photo?'换原稿':'上传原稿'}</Pick>
 {(photo||next.needsFile)&&<button onClick={()=>patch({asset:null,needsFile:false})}>用排版稿</button>}</div>
 <p className="wide muted">含出血　{next.w+2*next.bleed} × {next.h+2*next.bleed} 毫米</p>
 {test.status!=='ok'&&<div className="warning wide">{test.msg}{test.status==='bad'?'，至少需要 '+minDpi(next)+' 像素/英寸':''}</div>}
 </div></div></Dialog>
}
export function Press({p,update,go,select}){
 const [issuesOnly,filterIssues]=useState(false)
 const [current,edit]=useState(''),[progress,wait]=useState(''),[notice,list]=useState([]),[marks,mark]=useState(null),[tick,advance]=useState(0),[imported,preview]=useState(null),[showAll,all]=useState(false)
 const visible=p.items.filter(i=>i.print),chosen=marks?visible.filter(t=>marks.includes(t.id)):visible,ok=visible.filter(i=>preflight(i).status==='ok')
 const active=p.items.find(i=>i.id===current)
 const safe=fn=>async(...args)=>{if(progress)return;wait('正在准备');advance(0);try{await fn(...args)}catch(e){fail(e)}finally{wait('')}}
 const images=safe(async files=>{const r=await multiArt(p,files,wait);if(r.count)update({...p,items:r.items});list(r.issues);toast('已匹配 '+r.count+' 份画稿')})
 const sizes=safe(async file=>{
  const {importTable}=await import('../ui/tables.js')
  const {data,count}=await importTable(p,file,'sizes')
  const items=data.items.map(i=>{const old=p.items.find(v=>v.code===i.code)
   return {...i,face:faceOf(p,i),needsFile:!old||(old.needsFile&&!old.asset),asset:i.asset&&(!old||old.w!==i.w||old.h!==i.h||old.bleed!==i.bleed)?{...i.asset,approved:false}:i.asset}
  })
  preview({items,count})
 })
 const save=safe(async (raw,one=false)=>{
  const {makePrint,printPDF}=await import('./pdf')
  if(one){download(await printPDF(p,one),one.code+'.pdf','application/pdf');return}
  const out=await makePrint(p,{raw,list:chosen,progress:(t,d)=>{wait(t);advance(d)}})
  download(out,fname(p.title)+(raw?' · 原稿与尺寸':' · 给印厂')+'.zip','application/zip')
 })
 const template=safe(async()=>{const {sizes}=await import('./pdf');download(sizes(visible),'尺寸表.csv','text/csv')})
 function check(t){const set=new Set(chosen.map(i=>i.id));if(set.has(t.id))set.delete(t.id);else set.add(t.id);mark(Array.from(set))}
 return <main className="board"><Heading title="印刷出件" sub={ok.length+' / '+visible.length+' 件可印　·　尺寸单位为毫米'}>
 <button onClick={template}><Glyph name="bill"/>尺寸表</button>
 <Pick accept=".csv,.xlsx" onFile={sizes}><FileUp/>导入尺寸</Pick>
 <Pick multi accept={types} onFile={images}><ImageUp/>批量导稿</Pick>
 </Heading>
 {notice.length>0&&<div className="warning space"><span>{notice.slice(0,6).join('　·　')}</span><button className="icon" aria-label="关闭提示" onClick={()=>list([])}><X/></button></div>}
 <div className="panel pressbar"><div className="space"><div className="actions"><button className="flat" onClick={()=>mark(chosen.length===visible.length?[]:null)}>{chosen.length===visible.length?'取消全选':'全选'}</button><span>选中 {chosen.length} 件</span><button className="flat" onClick={()=>all(!showAll)}>{showAll?'只看印件':'增减印件'}</button></div><div className="actions"><button onClick={()=>save(true)} disabled={!chosen.length}><FolderArchive/>原稿包</button><button className="primary" onClick={()=>save(false)} disabled={!chosen.length}><Glyph name="print"/>印厂包</button></div></div>
 {showAll&&<div className="printselect">{p.items.map(i=><label key={i.id}><input type="checkbox" checked={i.print} onChange={()=>{update(changeItem(p,i,{print:!i.print}));mark(null)}}/>{i.name}</label>)}</div>}</div>
 {visible.length>0&&<div className="preflight"><button aria-pressed={!issuesOnly} onClick={()=>filterIssues(false)}>全部印件 <b>{visible.length}</b></button><button aria-pressed={issuesOnly} onClick={()=>filterIssues(true)}>待处理 <b>{visible.length-ok.length}</b></button></div>}
 {issuesOnly&&ok.length===visible.length&&visible.length>0&&<p className="panel ready-text">没有待处理的印件</p>}
 <div className="pressgrid">{(issuesOnly?visible.filter(t=>!ok.includes(t)):visible).map((i,n)=>{
 const t=preflight(i)
 return <article className="panel proofcard" key={i.id}><div className="space"><label><input type="checkbox" aria-label={'选中 '+i.code} checked={chosen.includes(i)} onChange={()=>check(i)}/>{i.code}</label><span className={t.status==='ok'?'oktext':'red'}>{t.status==='ok'?(i.asset?t.dpi?t.dpi+' 像素/英寸':'矢量原稿':'矢量排版'):t.msg}</span></div><button className="proofpicture" aria-label={'核对 '+i.code} onClick={()=>edit(i.id)}>{i.needsFile&&!i.asset?<span>缺少原稿</span>:<Art p={p} i={i}/>}</button>
 <h3>{i.name}</h3><p>{i.w} × {i.h}　出血 {i.bleed}　{ i.qty} 份</p><p>{i.material}</p>
 <div className="actions"><button onClick={()=>edit(i.id)}><Glyph name="proof"/>核对画稿</button><button onClick={()=>save(false,i)} disabled={t.status!=='ok'}><Glyph name="export"/>印刷稿</button></div></article>})}</div>
 {visible.length>0&&<p className="muted footnote">批量导稿按物料编号匹配，例如 {visible[0].code}.pdf。每份原稿用一页，按含出血的尺寸铺满。</p>}
 {!visible.length&&<p className="muted footnote">还没有印刷物料。请先添加点位或导入尺寸表。</p>}
 {active&&<ProofEdit {...{p,i:active,update,go,select}} close={()=>edit('')}/>}
 {progress&&<div className="busyshade" role="status"><div><b>{progress}</b><progress value={tick||undefined} max="1"/></div></div>}
 {imported&&<Dialog title="使用尺寸表" close={()=>preview(null)} foot={<><button onClick={()=>preview(null)}>取消</button><button className="primary" onClick={()=>{
 const others=p.items.filter(i=>!i.print&&!imported.items.some(t=>t.code===i.code))
 if(others.some(i=>imported.items.some(t=>t.id===i.id)))return toast('点位号重复，请核对尺寸表',true)
 update({...p,items:[...imported.items,...others]});preview(null);mark(null);toast('尺寸已更新')}}>更新印件</button></>}><p>用表中的 {imported.count} 件更新现有 {visible.length} 件印刷物料。同编号保留原稿，不在表里的印件将移除。免印点位保留。</p></Dialog>}
 </main>
}
