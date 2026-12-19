import React,{useEffect,useRef,useState} from 'react'
import {Loader2} from 'lucide-react'
import {Dialog,Field,Num} from './common'
import {ask,mobileLink,viaPhone,refreshLink} from './link'
import {useLink,applyCreative} from './creative'
import {Art} from './art'
import {SizeFields} from './home'
import {id,download,fname,purchase,source,cash,layoutIssues} from './model'
import {requestFor,backgroundFor,keyVisual,mainBackground} from './planning'
import './planner.css'

export function Planner({brief,write,base,enter,close,connect}){
 const linked=useLink()
 useEffect(()=>{if(!linked)refreshLink()},[linked])
 const [form,set]=useState({...brief,style:'',texture:'',colors:'',avoid:'',quality:'',level:'',confirmation:'',guests:base.guests,width:base.width,depth:base.depth,height:base.height})
 const [chosen,choose]=useState(null),[confirmed,confirm]=useState(false)
 const [result,show]=useState(null),[history,remember]=useState([]),[answer,respond]=useState('')
 const [consent,agree]=useState(false),[busy,wait]=useState(''),[error,issue]=useState(''),[draft,preview]=useState(null)
 const abort=useRef(),top=useRef(),[seconds,time]=useState(0)
 const edit=fields=>{set(p=>({...p,...fields}));agree(false)}
 const refine=fields=>{set(p=>({...p,...fields}));confirm(false)}
 const enabled=linked&&consent&&form.company.trim()&&form.goal.trim()
 useEffect(()=>()=>abort.current?.abort(),[])
 useEffect(()=>{
  if(top.current)top.current.parentElement.scrollTop=0
  if(!busy)return
  const start=Date.now(),timer=setInterval(()=>time(Math.floor((Date.now()-start)/1000)),1000)
  return ()=>clearInterval(timer)
 },[busy,!!draft,result])
 async function run(option){
  if(!enabled||abort.current)return
  if(option&&(!confirmed||!form.level||!form.texture.trim()||!form.quality.trim()))return
  const c=abort.current=new AbortController()
  issue('');time(0);wait(option?'设计画面和物料':'分析活动方向')
  try{
   const next=result&&answer.trim()?[...history,{question:(result.question||'调整意见')+'（上轮方向 '+result.options.map(o=>o.title+' '+o.idea).join(' / ')+'）',answer:answer.trim()}]:history
   const req=requestFor(form,next,option)
   const data=await ask(option?'design':'consult',req,c.signal)
   if(c.signal.aborted)return
   // 文字指定 Claude Opus 5.5 高档；本人电脑上线切换前仍可能回 GPT-6.3 Astra 高档，两者之外一律不收。
   if(!['claude-opus-5-5','gpt-6.3-astra'].includes(data?.model)||data.effort!=='high')throw Error('未使用指定模型，请检查创作连接')
   write({company:form.company,goal:form.goal,topic:form.topic})
   if(!option){remember(next);respond('');show(data);return}
   const project=applyCreative({...base,uid:id(),updated:Date.now(),title:option.title,
    width:form.width,depth:form.depth,height:form.height,guests:form.guests,kind:'自定',
    brief:option.idea+'\n'+option.flow+'\n'+option.style,sharedNeed:req.need,sharedStyle:req.style},data)
   if(form.level==='sample'&&!keyVisual(project))throw Error('小样缺少主画面，请调整后重试')
   const ready=mainBackground(project,backgroundFor(form.colors,form.mainInk))
   preview({...ready,planningLevel:form.level,planningPreferences:{texture:form.texture,colors:form.colors,avoid:form.avoid,quality:form.quality}})
  }catch(e){if(!c.signal.aborted)issue(e.message||'创作未完成')}
  finally{abort.current=null;wait('')}
 }
 function summary(){
  const text=[result.advice,...result.options.map(o=>[o.title,o.idea,o.flow,o.style].join('\r\n')),result.question].join('\r\n\r\n')
  download('\uFEFF'+text,fname(form.topic||'活动')+' · 策划建议.txt','text/plain;charset=utf-8')
 }
 async function saveSample(){
  try{
   const {artCanvas,asBlob,mark}=await import('./canvas')
   const canvas=await artCanvas(draft,keyVisual(draft))
   const context=canvas.getContext('2d');context.resetTransform()
   mark(context,'模型生成 · 风格小样示意')
   download(await asBlob(canvas),fname(draft.title)+' · 风格小样示意.jpg','image/jpeg')
  }catch(e){issue(e.message||'小样保存失败')}
 }
 const fields=[['company','公司业务',200],['goal','活动目标',1800],['topic','意向主题',80],['style','设计偏好',300]]
 const preferences=(change)=><fieldset><legend>质感要求</legend>
 <Field label="想要的质感" area maxLength={500} value={form.texture} onChange={texture=>change({texture})} placeholder="例如：温润木纹、哑光纸感、柔和灯光；未定可填请给建议"/>
 <Field label="配色要求" maxLength={200} value={form.colors} onChange={colors=>change({colors})} placeholder="喜欢或避开的颜色，可留空"/>
 <Field label="避开元素" maxLength={300} value={form.avoid} onChange={avoid=>change({avoid})} placeholder="例如：不要卡通、不要大面积金色，可留空"/>
 <Field label="质量要求" area maxLength={500} value={form.quality} onChange={quality=>change({quality})} placeholder="例如：先确认氛围，或重视细节、用于客户提案；未定可填请给建议"/>
 </fieldset>
 const issues=draft?layoutIssues(draft):[]
 const hero=draft&&keyVisual(draft)
 const backgrounds={'0':'主色底','1':'纸色底','2':'亮色底'}
 const recolor=mainInk=>{
  refine({mainInk})
  preview(p=>mainBackground(p,Number(mainInk)))
 }
 return <Dialog title={draft?(draft.planningLevel==='sample'?'风格小样':'布场初稿'):chosen?'确认设计':result?'活动方向':'活动策划师'} extra="planner" close={close} big={!!result} lock={!!busy}
 foot={busy?<button onClick={()=>abort.current?.abort()}>停止创作</button>:draft?<><button onClick={()=>{preview(null);choose(null);refine({mainInk:''});issue('')}}>换方向</button>
 {draft.planningLevel==='sample'?<><button onClick={saveSample}>保存小样</button><button className="primary" onClick={()=>{preview(null);refine({level:'full'});issue('')}}>继续细化</button></>:<><button onClick={()=>{try{purchase(draft)}catch(e){issue(e.message)}}}>采购单</button><button className="primary" onClick={()=>enter(draft)}>进入布场</button></>}</>:chosen?<><button onClick={()=>{choose(null);refine({mainInk:''})}}>返回方向</button><button disabled={!enabled||!confirmed||!form.level||!form.texture.trim()||!form.quality.trim()} className="primary" onClick={()=>run(chosen)}>确认生成</button></>:result?<><button onClick={()=>{show(null);remember([]);respond('');issue('');agree(false)}}>改需求</button><button onClick={summary}>下载建议</button>
 <button disabled={!enabled||!answer.trim()} className="primary" onClick={()=>run()}>继续讨论</button></>:<>
 <button onClick={close}>返回</button>{linked?<button className="primary" disabled={!enabled} onClick={()=>run()}>给我建议</button>:mobileLink?<><button onClick={refreshLink}>登录后刷新</button><a className="buttonlike" target="_blank" rel="noopener" href="/_owner/login">本人登录</a></>:<button className="primary" onClick={connect}>连接创作</button>}</>}>
 <div ref={top} className="consult">
 {error&&<div role="alert" className="warning">{error}</div>}
 {busy?<div className="making" role="status"><Loader2/><h3>{busy}</h3><p>已用 {seconds} 秒 · 请保留窗口</p></div>:draft?<div>
 <h2>{draft.title}</h2><p>{draft.concept}</p>
 {hero&&<Field label="主图底色" value={String(hero.ink%3)} options={backgrounds} onChange={recolor}/>}
 <div className="artrow">{draft.items.filter(i=>i.print).map(i=><div key={i.id}><Art p={draft} i={i}/><p>{i.code}　{i.name}</p></div>)}</div>
 <details><summary>活动流程</summary><p>{draft.schedule}</p><p>{draft.route}</p></details>
 {draft.planningLevel!=='sample'&&<div className="space"><h3>布场采购单</h3><strong>{draft.items.some(i=>i.price==='')?'有物料待询价':'参考报价 '+cash(source(draft).summary.gross)}</strong></div>}
 {draft.planningLevel==='sample'&&<p className="muted">仅供确认风格，不是完整布场方案。满意后再继续细化。</p>}
 <p className="muted">示意稿 · 尺寸待复尺，采购价待询。</p>
 {issues.length>0&&<div className="warning">{issues.length} 处布场提醒，进入布场后请核对</div>}
 {draft.items.map(i=><p className="supply" key={i.id}><b>{i.code}　{i.name} × {i.qty}</b><span>{i.material}　{i.w} × {i.h} 毫米</span></p>)}
 </div>:chosen?<><h3>{chosen.title}</h3><p>{chosen.idea}</p><p>{chosen.style}</p>
 {preferences(refine)}
 <Field label="主图底色" options={{'':'按配色',...backgrounds}} value={form.mainInk??''} onChange={mainInk=>refine({mainInk})}/>
 <Field label="出稿层次" options={{'':'请选择',sample:'先看小样',full:'整套初稿'}} value={form.level} onChange={level=>refine({level})}/>
 <p className="muted">小样只做一件主视觉，确认后再扩展。整套初稿包含物料和布局，等待较长；均需复核后制作。</p>
 <Field label="最后补充" area maxLength={800} value={form.confirmation} onChange={confirmation=>refine({confirmation})} placeholder={result.question||'还有哪些必须保留的细节？没有可留空'}/>
 <label className="simplecheck"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>已确认方向、质感、质量和本次出稿范围，同意发送以上公开文字</label>
 </>:result?<><h3>值得办吗？</h3><p>{result.advice}</p>
 <div className="directions">{result.options.map((o,j)=><section key={o.title}>
 <div className="space"><b>方向 {j+1}</b><div>{o.colors.map((c,k)=><i key={k} style={{backgroundColor:c}}/>)}</div></div>
 <h2>{o.title}</h2><p>{o.idea}</p><p>{o.flow}</p><p>{o.style}</p>
 <button disabled={!enabled||!!answer.trim()} onClick={()=>{choose(o);confirm(false);issue('')}}>选这套设计</button>
 </section>)}</div>
 <h3>{result.question||'还有哪些要求？'}</h3>
 <Field label="补充需求" area rows={2} maxLength={800} value={answer} onChange={respond} placeholder="回答问题，或说说哪一套想怎么改"/>
 {!linked&&<button onClick={connect}>重新连接</button>}
 <p className="muted">继续讨论或选定设计时，会带上本次公开需求和讨论内容。</p>
 </>:<>
 {fields.map(([k,label,maxLength])=><Field key={k} label={label} area={k==='goal'} rows={3} maxLength={maxLength} value={form[k]} onChange={v=>edit({[k]:v})} placeholder={k==='topic'?'可由策划师建议':k==='style'?'可留空':undefined}/>)}
 {preferences(edit)}
 <Num label="预计人数" value={form.guests} max={100000} onChange={guests=>edit({guests})}/>
 <SizeFields p={form} edit={edit}/>
 <p className="muted">尺寸可暂估。只填公开信息，勿填客户名称、联系方式或报价。</p>
 {linked?<label className="simplecheck"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>同意本次策划{viaPhone()?'通过蜂鸟转给本人电脑，':''}使用本人模型额度，发送以上内容、后续补充和所选方向</label>:mobileLink?<p className="muted">用蜂鸟本人账号登录后回到本页，手机无需下载。</p>:<p className="warning">请在已连接的电脑上使用策划师。</p>}
 </>}
 </div></Dialog>
}
