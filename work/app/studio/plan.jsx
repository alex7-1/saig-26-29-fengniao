import React,{useEffect,useRef,useState} from 'react'
import {ChevronDown,X,Download} from 'lucide-react'
import {Glyph} from './key-glyph'
import {Board,finishes,metres} from './stage-board'
import {info} from './artfile'
import {freshItem,place,frontSpace} from '../shared/design.cjs'
import {Field,Num,Themes,Seg,Dialog,toast,fail,Heading} from './common'
import {rename,changeItem,layoutIssues,rect,pal,clamp,faceOf,halls,catalog,download,isCounter} from './model'
import {SizeFields} from './home'
import {Creative} from './creative'
import {PlanTools,ArtTools} from './settings'
import {Art} from './art'
import {number} from './story'
import './room.css'
const Explorer=React.lazy(()=>import('./explorer'))
export function PlanMap({p,selected,select,move,done,marks=[]}){
 const ref=useRef(),drag=useRef(null)
 const w=p.width,h=p.depth,g=Math.min(w,h)*.043,gap=g*1.25,bad=layoutIssues(p).map(v=>v.id)
 const pt=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(ref.current.getScreenCTM().inverse())
 const pick=(e,i)=>{e.preventDefault();select?.(i.id);if(!move)return;const t=pt(e);drag.current={id:i.id,dx:t.x-i.x,dy:t.y-i.y};ref.current.setPointerCapture(e.pointerId)}
 function point(e){
  const d=drag.current
  if(!d)return
  const i=p.items.find(v=>v.id===d.id)
  if(!i)return
  const t=pt(e),b=rect(i)
  move(i,{x:Math.round(clamp(Math.round((t.x-d.dx)/50)*50,b.w*.5,w-b.w*.5)),y:Math.round(clamp(Math.round((t.y-d.dy)/50)*50,b.h*.5,h-b.h*.5))})
 }
 const up=e=>{if(drag.current){drag.current=null;done?.()}}
 return <svg role="img" aria-label="布场平面图" className="map" ref={ref} viewBox={[-gap,-gap,w+gap*2,h+gap*2].join(' ')} onPointerMove={point} onPointerUp={up} onPointerCancel={up}>
 <rect width={w} height={h} fill="#fdfcf8"/>
 {p.floorAsset?.url&&<image href={p.floorAsset.url} width={w} height={h} opacity=".78" preserveAspectRatio="none"/>}
 {Array.from({length:Math.floor(w/1000)},(_,j)=><path key={'x'+j} d={`M${j*1000} 0v${h}`} stroke="#bdbab1" opacity=".42" strokeWidth={g*.015}/>)}
 {Array.from({length:Math.floor(h/1000)},(_,j)=><path key={'y'+j} d={`M0 ${j*1000}h${w}`} stroke="#bdbab1" opacity=".42" strokeWidth={g*.015}/>)}
 <path d={`M${w*.39} ${h}H0V0H${w}V${h}H${w*.61}`} stroke="#555552" fill="none" strokeWidth={g*.13}/>
 <g fontSize={g*.51} fill="#62625e" textAnchor="middle"><text x={w*.5} y={h+gap*.68}>南入口 ↑</text><text x={w*.5} y={-gap*.38}>{w/1000} 米</text><text transform={`translate(${-gap*.38} ${h*.5}) rotate(-90)`}>{h/1000} 米</text><text x={w+gap*.52} y={gap*.4}>北</text></g>
 {p.blocks.map((b,k)=><g key={k}><rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#e2dfd8" stroke="#9e9c94" strokeWidth={g*.03} strokeDasharray={g*.09}/><text x={b.x+b.w/2} y={b.y+b.h/2} fontSize={g*.45} textAnchor="middle">{b.name}</text></g>)}
 {p.items.map((i,n)=>{
 const b=rect(i),s=i.id===selected,f=faceOf(p,i)
 const ink=bad.includes(i.id)?'#d93421':s?'#e3422c':pal(p)[1]
 const a=f==='南'?0:f==='北'?180:f==='东'?-90:90
 return <g key={i.id} className="pin" data-point={number(p,i)} aria-label={i.name+' '+i.id+' '+i.code} role="button" tabIndex={0} onKeyDown={e=>{if(['Enter',' '].includes(e.key))select?.(i.id)}} onPointerDown={e=>pick(e,i)} style={{touchAction:move?'none':'auto'}}>
 <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={g*.07} fill={ink} opacity={s?.88:.63}/><g transform={`translate(${i.x} ${i.y}) rotate(${a})`}><path d={`M${-g*.21} ${g*.51}h${g*.42}l${-g*.21} ${g*.23}z`} fill={ink}/></g>
 <circle cx={i.x} cy={i.y} r={g*.64} fill="#ffffff01"/><circle cx={i.x} cy={i.y} r={g*(s?.51:.44)} stroke="#fff" strokeWidth={g*.044} fill={ink}/>
 <text x={i.x} y={i.y+g*.157} textAnchor="middle" fill="#fff" fontSize={g*Math.min(.44,1.15/number(p,i).length)} fontWeight="bold">{number(p,i)}</text></g>})}
 {marks.map((m,k)=><g key={k}><circle cx={m.x} cy={m.y} r={g*.42} fill="#d23c22"/><text x={m.x} y={m.y+g*.14} fontSize={g*.44} textAnchor="middle" fill="#fff">{m.label}</text></g>)}
 </svg>
}
export function Details({p,update,close}){
 const [q,set]=useState(p),edit=d=>set(q=>({...q,...d})),change=k=>v=>edit({[k]:v})
 function apply(){
  if(!q.title.trim())return toast('请填写活动名称',true)
  update({...rename({...q,title:p.title},q.title.trim()),priced:q.priced});close()
 }
 return <Dialog title="活动资料" close={close} foot={<><button onClick={close}>取消</button><button className="primary" onClick={apply}>保存资料</button></>}>
 <div className="formrow"><Field label="活动名称" maxLength={32} value={q.title} onChange={change('title')}/><Field label="活动场地" value={q.venue} onChange={change('venue')} maxLength={50}/>
 <Field label="主办方" value={q.client} onChange={change('client')} maxLength={50}/><Field label="活动日期" type="date" value={q.eventDate} onChange={change('eventDate')}/>
 <SizeFields p={q} edit={edit}/>
 <Field label="空间风格" value={q.hall} onChange={change('hall')} options={halls}/><Num label="到场人数" min={1} max={100000} value={q.guests} onChange={change('guests')}/>
 <Field label="主题短句" wide value={q.slogan} onChange={change('slogan')} maxLength={40} placeholder="用在主视觉和封面上"/>
 <Field label="活动要求" wide value={q.brief} onChange={change('brief')} maxLength={4000} area placeholder="希望怎样布置，有什么需要避开的地方？"/>
 <Field label="设计说明" wide value={q.concept} onChange={change('concept')} maxLength={500} area/>
 <Field label="参观路线" wide value={q.route} onChange={change('route')} maxLength={500} area/>
 <Field label="时间安排" wide value={q.schedule} onChange={change('schedule')} maxLength={600} area/>
 <Field label="现场提醒" wide value={q.checks} onChange={change('checks')} maxLength={500} area/>
 </div></Dialog>
}
const directions=['北','东','南','西']
function Section({name,extra,children}){
 return <section className="fn-inspector-section"><div className="section-label"><span>{name}</span>{extra&&<span className="num">{extra}</span>}</div>{children}</section>
}
export function Inspector({p,i,update,select,close,opened,add}){
 const [show,set]=useState(false),[busy,wait]=useState(false),[error,tell]=useState('')
 const body=useRef()
 useEffect(()=>{if(body.current)body.current.scrollTop=0},[i?.id])
 const panel='fn-inspector'+(opened?' mobile-open':'')
 if(!i)return <aside className={panel}><div className="fn-inspector-head"><strong>物料属性</strong><button className="icon-btn-sm fn-fold" aria-label="收起面板" onClick={close}><X/></button></div><div className="fn-inspector-body"><button onClick={add}><Glyph name="add"/>添加点位</button></div></aside>
 const setI=delta=>update(changeItem(p,i,delta)),edit=k=>v=>setI(i.asset&&['w','h'].includes(k)&&i[k]!==v?{[k]:v,asset:{...i.asset,approved:false}}:{[k]:v})
 const turn=v=>setI({face:v,rot:'东西'.includes(v)?90:0})
 function copy(){
  const j=freshItem(p,i.kind),added=place(p,{...i,id:j.id,code:j.code,name:i.name+' 副本',x:i.x+1000,records:[],status:'missing'})
  update({...p,items:[...p.items,added]});select(j.id)
 }
 function remove(){const items=p.items.filter(t=>i!==t);update({...p,items});select(items[0]?.id);toast('已移除点位，可点撤销恢复')}
 const hint=i.print?info(i):null,angle=directions.indexOf(faceOf(p,i))*90
 const getPrint=async()=>{
  wait(true);tell('')
  try{const {printPDF}=await import('./pdf');download(await printPDF(p,i),i.code+'.pdf','application/pdf')}
  catch(e){tell(e.message)}finally{wait(false)}
 }
 return <aside className={panel} aria-label="物料属性">
 <div className="fn-inspector-head">
 <div className="fn-inspector-title"><span className="fn-inspector-badge">{number(p,i)}</span>
 <label className="point-picker"><span>{i.name||'未命名'}</span><ChevronDown/>
 <select aria-label="当前点位" className="pointchoice" value={i.id} onChange={e=>select(e.target.value)}>{p.items.map(a=><option value={a.id} key={a.id}>{number(p,a)}　{a.name} · {a.code}</option>)}</select></label></div>
 <div className="fn-inspector-head-actions"><button aria-label="复制点位" title="复制点位" className="icon-btn-sm" onClick={copy}><Glyph name="copy"/></button><button className="icon-btn-sm fn-danger" title="移除点位" aria-label="移除点位" onClick={remove}><Glyph name="bin"/></button><button className="icon-btn-sm fn-fold" aria-label="收起面板" onClick={close}><X/></button></div></div>
 <div ref={body} className="fn-inspector-body">
 {i.print&&<Section name="物料画稿" extra={i.code+' · '+(hint.status!=='ok'?hint.msg:i.asset?(hint.dpi?hint.dpi+' 像素/英寸':'矢量原稿'):'矢量排版')}>
 <button className="artwork-card" aria-label="放大画稿" onClick={()=>{tell('');set(true)}}>
 {i.needsFile&&!i.asset?<span>缺少原稿</span>:<Art p={p} i={i}/>}
 <span className="artwork-overlay"><span className="artwork-spec">{metres(i.w)} × {metres(i.h)} m</span><span className="artwork-zoom-tag">查看画稿</span></span></button></Section>}
 <Section name="名称与文案" extra={!i.print?i.code:null}><input className="field-input" aria-label="物料名称" value={i.name} onChange={e=>edit('name')(e.target.value)} maxLength={24}/>
 {i.print&&<input className="field-input" aria-label="画面文字" placeholder="画面文字" value={i.word} onChange={e=>edit('word')(e.target.value)} maxLength={32}/>}</Section>
 <Section name="尺寸（毫米）" extra={'X '+metres(i.x)+' · Y '+metres(i.y)+' m'}>
 <div className="dim-grid"><Num label="宽度" value={i.w} onChange={edit('w')}/><Num label="占深" value={i.foot} onChange={edit('foot')}/><Num label={i.kind==='stage'?'长度':'高度'} value={i.h} onChange={edit('h')}/></div></Section>
 <Section name="朝向"><div className="angle-presets">{directions.map((d,k)=><button key={d} aria-label={d} aria-pressed={angle===k*90} className={'angle-btn'+(angle===k*90?' active':'')} onClick={()=>turn(d)}><Glyph name="orient" turn={k*90}/>{d} {k*90}°</button>)}</div>
 <div className="range-row"><input type="range" min="0" max="270" step="90" value={angle} aria-label="朝向角度" onChange={e=>turn(directions[Number(e.target.value)/90])}/><span className="range-val">{angle}°</span></div></Section>
 <Section name="材质工艺"><div className="material-grid">{finishes.map(([s,c])=><button key={s} onClick={()=>edit('material')(s)} aria-pressed={i.material===s} className={'mat-chip'+(i.material===s?' active':'')}><span className="mat-swatch" style={{background:c}}/>{s}</button>)}</div>
 <input aria-label="工艺材料" className="field-input" maxLength={40} value={i.material} onChange={e=>edit('material')(e.target.value)} placeholder="自填材质"/></Section>
 <Section name="摆放位置"><input className="field-input" aria-label="摆放位置" value={i.place} maxLength={26} onChange={e=>edit('place')(e.target.value)}/>
 <div className="dim-grid pair"><Num label="距左" suffix="毫米" min={0} max={p.width} value={i.x} onChange={edit('x')}/><Num label="距上" suffix="毫米" min={0} max={p.depth} value={i.y} onChange={edit('y')}/></div>
 {i.kind==='vinyl'&&<Field wide label="张贴位置" value={i.mount||'auto'} options={{auto:isCounter({...i,mount:'auto'})?'按名称 · 柜台正面':'按名称 · 独立展板',counter:'柜台正面',stand:'独立展板'}} onChange={edit('mount')}/>}
 {isCounter(i)&&<Field wide label="桌面道具" value={i.prop||'auto'} options={{auto:'按用途',writing:'纸笔',mail:'投信箱与邮戳',audio:'耳机与播放器',tea:'茶杯和托盘',none:'空桌面'}} onChange={edit('prop')}/>}</Section>
 {i.print&&<Section name="画面设置"><Field label="小字" value={i.caption} onChange={edit('caption')} wide maxLength={48} placeholder={p.slogan||p.venue||p.title}/><div className="space wide"><span>底色</span><Seg options={{0:'深色',1:'浅色',2:'亮色'}} value={String(i.ink%3)} choose={v=>edit('ink')(Number(v))}/></div>{!i.asset&&<ArtTools {...{i,edit}}/>}</Section>}
 </div>
 <div className="points-footer"><div className="section-label">点位切换<span className="num">{p.items.length} 个点位</span></div>
 <div className="points-grid">{p.items.map(a=><button key={a.id} className={'point-pill'+(a.id===i.id?' active':'')} onClick={()=>select(a.id)} aria-label={'切换 '+a.code} title={a.code+' · '+a.name} aria-pressed={a.id===i.id}>{number(p,a)}</button>)}</div></div>
 {show&&<Dialog close={()=>set(false)} title={i.code+' · '+i.name} big foot={<><span className="art-note">{error||((hint?.status!=='ok'?hint?.msg+' · ':'')+i.w+' × '+i.h+' 毫米 · '+i.material)}</span><button className="primary" onClick={getPrint} disabled={busy||hint?.status!=='ok'}><Download/>{busy?'正在排版':'下载印前稿'}</button></>}><div className="largeart"><Art p={p} i={i}/></div></Dialog>}</aside>
}
function Tool({label,active,children,...rest}){
 return <button aria-label={label} title={label} className={'tool-btn'+(active?' active':'')} aria-pressed={active} {...rest}>{children}</button>
}
export function Plan({p,live,update,select,selected,details,drag,dragEnd,view,setView,historyTools,saved}){
 const [tools,openTools]=useState(false),[adding,add]=useState(false),[create,openCreative]=useState(false)
 const [full,expand]=useState(false),[opened,open]=useState(false),[grid,toggle]=useState(true),[zoom,scale]=useState(1),[pan,hand]=useState(false),[reset,center]=useState(0),[palette,colors]=useState(false)
 const room=view==='room',edit=()=>open(true)
 useEffect(()=>{const esc=e=>{if(document.querySelector('dialog[open]'))return
  if(e.key==='Escape'){expand(false);open(false);hand(false)}
  if(!e.target.matches('input,textarea,select')&&!e.ctrlKey&&!e.metaKey&&e.key==='v')hand(false)
 };window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[])
 useEffect(()=>{expand(false);open(false)},[view])
 const warnings=layoutIssues(p)
 if(!warnings.length)for(const t of p.items){
  const gap=frontSpace(p,{...t,place:'朝'+faceOf(p,t)})
  if(gap?.close)warnings.push({id:t.id,hint:'正面仅余 '+Math.round(gap.gap)+' 毫米'})
 }
 const i=p.items.find(t=>t.id===selected)||p.items[0]
 const insert=kind=>{const a=freshItem(p,kind);a.face='南';a.status='missing';update({...p,items:[...p.items,a]});select(a.id);add(false);open(true)}
 const size=metres(p.width)+' × '+metres(p.depth)+' m'
 const fit=()=>{scale(1);center(v=>v+1);hand(false)}
 return <><div className="workspace">
 <aside className="fn-rail" aria-label="画布工具">
 <div className="tool-group">{!room&&<><Tool label="选择与移动" active={!pan} onClick={()=>hand(false)}><Glyph name="select"/></Tool><Tool label="平移画布" active={pan} onClick={()=>hand(!pan)}><Glyph name="pan"/></Tool>
 <Tool label="切换网格" title={grid?"隐藏网格，仍吸附 50 毫米":"显示网格，仍吸附 50 毫米"} aria-describedby="snap-unit" aria-pressed={grid} onClick={()=>toggle(!grid)}><Glyph name="grid"/></Tool></>}
 <Tool label="添加点位" onClick={()=>add(true)}><Glyph name="add"/></Tool>
 {!room&&<Tool label="重置视图" onClick={fit}><Glyph name="fit"/></Tool>}</div>
 <div className="tool-divider" aria-hidden="true"/>
 <div className="tool-group fn-history">{historyTools}</div>
 {!room&&<div className="tool-group"><Tool label="放大" disabled={zoom>=4} onClick={()=>scale(Math.min(4,zoom*1.25))}><Glyph name="zoom"/></Tool><Tool label="缩小" disabled={zoom<=.5} onClick={()=>scale(Math.max(.5,zoom/1.25))}><Glyph name="less"/></Tool></div>}
 </aside>
 <main className={'stage-wrap'+(room?' in-room':'')}>
 <h1 className="sr-only">场地布置</h1>
 <div className="stage-hud-top"><div className="stage-pill"><span className="dot"/><span>{room?'展厅示意':'平面布置'}</span><span className="mono">{size}</span><span className="mono">{p.items.length} 点位</span></div>
 <div className="stage-pill fn-tools"><Tool label="定制创作" onClick={()=>openCreative(true)}><Glyph name="draw"/></Tool><Tool label="布场设置" onClick={()=>openTools(true)}><Glyph name="ruler"/></Tool><Tool label="活动资料" onClick={details}><Glyph name="brief"/></Tool><Tool label="选择主色" onClick={()=>colors(true)}><Glyph name="swatch"/></Tool><div className="mini-history" role="group" aria-label="操作历史">{historyTools}</div></div></div>
 {room?<React.Suspense fallback={<div className="veil">正在打开展厅…</div>}><Explorer {...{p,i,select,update,full}} expand={()=>expand(!full)}/></React.Suspense>:<Board {...{p,select,drag,dragEnd,grid,zoom,reset,edit,warnings}} selected={i?.id} panMode={pan}/>}
 {warnings.length>0&&<button className="warnbtn stage-alert" onClick={()=>{select(warnings[0].id);open(true)}}>{warnings[0].id} {warnings[0].hint}　共 {warnings.length} 处</button>}
 <button className="mobile-inspector-btn" onClick={i?edit:()=>add(true)}><Glyph name={i?"draw":"add"}/>{i?number(p,i)+' 编辑':'添加'}</button>
 </main>
 {opened&&<button aria-label="关闭属性" className="panel-shield" onClick={()=>open(false)}/>}
 <Inspector {...{p,i,update,select,opened}} close={()=>open(false)} add={()=>add(true)}/>
 </div>
 <footer className="statusbar"><div className="status-group"><span className="status-item">{room?halls[p.hall]:<>缩放 <strong>{Math.round(zoom*100)}%</strong></>}</span><span className="status-item" id="snap-unit">{room?'拖动环视，点击展板选中':<>网格吸附 <strong>50 毫米</strong></>}</span><span className="status-item">主入口 <strong>南侧居中</strong></span></div>
 <div className="status-group">{i&&<span className="status-item">选中 {i.code}　X {metres(i.x)}m · Y {metres(i.y)}m</span>}<span className="status-item"><strong>{size}</strong></span><span className="status-item"><strong>{p.items.length} 个点位</strong></span><span role="status">{saved}</span></div></footer>
 {palette&&<Dialog title="选择主色" close={()=>colors(false)}><Themes p={p} set={theme=>{update({...p,theme});colors(false)}}/></Dialog>}
 {tools&&<PlanTools {...{p,live,update,select}} close={()=>openTools(false)}/>}
 {create&&<Creative {...{p,update,select}} close={()=>openCreative(false)}/>}
 {adding&&<Dialog title="添加点位" close={()=>add(false)}><div className="choices">{Object.entries(catalog).map(([v,[n]])=><button key={v} onClick={()=>insert(v)}><Glyph name="add"/>{n}</button>)}</div></Dialog>}</>
}
