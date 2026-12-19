import React,{useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Download,Loader2,Plug,PlugZap,PenTool,PencilRuler,PenLine,Check,CircleCheck,Image,ArrowRight,X} from 'lucide-react'
import {ask,isConnected,leave,mobileLink,viaPhone} from './link'
import {propose} from '../shared/design.cjs'
import {pal,validColors,motifs,faceOf,download,fname,id} from './model'
import {Field,Num,Seg,Dialog,toast,fail,Pick} from './common'
import {Art} from './art'
import {prepareGraphic} from './symbols'
import {ctx,load} from './canvas'
import './creative.css'
export function useLink(){const [connected,change]=useState(isConnected)
 useEffect(()=>{const update=e=>change(e.detail);change(isConnected());window.addEventListener('studio-connection',update);return()=>window.removeEventListener('studio-connection',update)},[])
 return connected
}
export function LinkInfo({close}){
 const connected=useLink()
 const bundle=__RESOURCES__.connector
 if(viaPhone())return <Dialog title="本人创作" close={close} foot={<><a className="buttonlike" href="/_owner/">账号管理</a><button onClick={close}>返回</button></>}>
 <p>已登录蜂鸟本人账号。策划和设计由你的电脑完成，电脑需保持开机、联网和登录。</p></Dialog>
 return <Dialog title="连接创作" close={close} foot={<><button onClick={close}>关闭</button>{connected?<button onClick={()=>leave().then(close).catch(fail)}>断开连接</button>:<a className="buttonlike" download="蜂鸟创作连接器.zip" href={bundle}><Download size={17}/>下载连接器</a>}</>}>
 {mobileLink&&<div className="connectinfo"><a href="/_owner/login" target="_blank" rel="noopener">本人登录</a><p>用蜂鸟本人账号登录后回到本页，手机无需下载。</p></div>}
 <div className="connectinfo">{connected?<><h3>已连接本人电脑</h3><p>文字用 Claude Opus 5.5 高档，概念图用 GPT-6.3 Astra 高档。数据只按每次确认的范围发送。</p></>:<>
 <p>普通布场、全景、画册和短片都可以直接做。需要按文字定制方案或另绘概念图时，再连接本人电脑。</p>
 <ol><li>在 Windows 电脑上设好本人的 Claude 密钥。要画概念图，再打开 <a href="https://openai.com/codex/" target="_blank" rel="noopener noreferrer">Codex 官方客户端</a>，用本人账号登录。</li><li>下载并完整解压连接器，双击「连接蜂鸟」。</li><li>在新页面点「进入工作台」，用同一个浏览器继续项目。</li></ol>
 <p className="muted">仅使用本人的 Claude 和 ChatGPT 额度。密钥和账号只留在本人电脑，用完可随时断开。</p>
 </>}</div></Dialog>
}
export function applyCreative(p,v){
 const spec=propose({...p,original:null,items:[],sample:false},v)
 const flags=validColors(v.colors)

 const q={...spec,uid:p.uid,routeOrder:null,coverShot:1,conceptImage:null,slogan:v.slogan||p.slogan,concept:v.concept,brief:p.brief,original:null,importedOriginal:null,priced:false,theme:flags?'mine':p.theme,customColors:flags?v.colors:p.customColors,motif:motifs.includes(v.illustration)?v.illustration:'潮线',createdWith:(v.model||'gpt-6.3-astra')+'/'+(v.effort||'high')}
 let n=0
 q.items=q.items.map((i,j)=>{
   const m=v.items[j]
   const ink=/(?:纸色|纸白|奶油白|米白)底/.test(i.material)?1:i.kind==='poster'?(n++%3):i.kind==='main'?0:i.kind==='welcome'?1:i.kind==='desk'?2:i.ink
   const price=i.pendingPrice&&Number(i.price)===0?'':i.price
   return {...i,price,ink,caption:m.caption||'',footer:m.footer||'',graphic:prepareGraphic(m.paths),motif:motifs.includes(m.illustration)?m.illustration:'',arrow:['up','right','left','off'].includes(m.arrow)?m.arrow:'auto',face:m.face||faceOf(q,i),status:'missing'}
 })
 return q
}
export function Creative({p,update,close,select}){
 const linked=useLink()
 const [kind,pick]=useState('design'),[topic,name]=useState(p.title),[need,notes]=useState(p.sharedNeed||''),[style,look]=useState(p.sharedStyle||''),[consent,agree]=useState(false),[busy,wait]=useState(false),[draft,show]=useState(null),[error,issue]=useState(''),[guests,count]=useState(p.guests||80)
 const controller=useRef(null),wasConnected=useRef(linked)
 const [elapsed,time]=useState(0)
 useEffect(()=>{
  if(!busy)return
  const t=Date.now();time(0)
  const timer=setInterval(()=>time(Math.floor((Date.now()-t)/1000)),1000)
  return ()=>clearInterval(timer)
 },[busy])
 useEffect(()=>()=>controller.current?.abort(),[])
 const submit=async()=>{
  if(!linked||busy||!consent||!topic.trim()||!need.trim())return
  wait(true);issue('');const c=new AbortController();controller.current=c
  try{
   const req={topic:topic.trim(),need:need.trim(),style:style.trim(),width:p.width/1000,depth:p.depth/1000,height:p.height/1000,guests,consent:true}
   const result=await ask(kind,req,c.signal)
   // 概念图由 GPT-6.3 Astra 高档画；文字指定 Claude Opus 5.5 高档，本人电脑上线切换前仍可能回 GPT-6.3 Astra 高档。
   if(!(kind==='scene'?['gpt-6.3-astra']:['claude-opus-5-5','gpt-6.3-astra']).includes(result?.model)||result?.effort!=='high')throw Error('未使用指定模型，请检查创作连接')
   if(kind==='design')show({...applyCreative(p,result),sharedNeed:need,sharedStyle:style,guests})
   else show(result)
  }catch(e){if(e.name!=='AbortError')issue(e.message||'创作尚未完成')}
  finally{wait(false);controller.current=null}
 }
 const accept=()=>{
   if(kind==='design'){update(draft);select(draft.items[0]?.id)}
   else update({...p,conceptImage:draft,sharedNeed:need,sharedStyle:style})
   close();toast(kind==='design'?'已应用新方案，单价请核对':'概念图已加入布置方案')
 }
 if(!linked&&!draft){
  if(wasConnected.current)return <Dialog title="连接中断" close={close} foot={<button onClick={close}>关闭</button>}>
   <p role="alert">请重新打开连接器。可先复制本次要求。</p>
   <Field label="活动要求" area readOnly value={need}/><Field label="画面风格" area readOnly value={style}/>
  </Dialog>
  return <LinkInfo close={close}/>
 }
 return <Dialog title="定制创作" big={!!draft} close={close} lock={busy} foot={busy?<button onClick={()=>controller.current?.abort()}>停止创作</button>:draft?<><button onClick={()=>show(null)}>修改要求</button><button className="primary" onClick={accept}>{kind==='design'?'使用方案':'加入方案'}</button></>:<><button onClick={close}>取消</button><button disabled={!consent||!topic.trim()||!need.trim()} className="primary" onClick={submit}>{kind==='design'?'生成方案':'绘制概念图'}</button></>}>
 {busy?<div className="making"><Loader2/><h3>{kind==='scene'?'绘制并复核标题':'设计点位和画面'}</h3><p>{kind==='scene'?'GPT-6.3 Astra 画图 · Opus 5.5 复核':'Claude Opus 5.5 · 高'}　{Math.floor(elapsed/60)} 分 {String(elapsed%60).padStart(2,'0')} 秒</p><p className="muted">整套创作需几分钟，请保留此窗口。</p></div>:draft?kind==='design'?<>
 <div className="space"><h2>{draft.slogan||p.title}</h2><span>{draft.items.length} 个点位</span></div>
 <p className="draftcopy">{draft.concept}</p><p className="draftcopy">{draft.route}</p>
 <div className="artrow">{draft.items.filter(i=>i.print).map(i=><div key={i.id}><Art p={draft} i={i}/><p>{i.code}　{i.name}</p></div>)}</div>
 <p className="muted">使用后会替换当前点位、画稿和原报价对照，可点撤销恢复。未核对的单价按参考价显示。</p>
 </>:<div className="conceptpreview"><img src={draft.url} alt="创作概念图"/><div><h3>生成示意 · {draft.review?.match?'标题相符':'请核标题'}</h3><p>{draft.review?.title}</p><p>{draft.review?.tip}</p></div></div>:<>
 <div className="creativeform"><Seg value={kind} choose={k=>{pick(k);agree(false)}} options={{design:'设计布场',scene:'概念图'}}/>
 <Field wide label="公开主题" maxLength={100} value={topic} onChange={name}/>
 <Field wide label="活动要求" area rows={5} value={need} onChange={notes} placeholder="活动做什么，场地有什么特点，想要几件物料？"/>
 <Field wide label="画面风格" area rows={2} value={style} onChange={look} placeholder={pal(p)[0]}/>
 <div className="space"><div><strong>场地尺寸</strong><p>{p.width/1000} × {p.depth/1000} × {p.height/1000} 米</p></div><Num label="到场人数" value={guests} max={100000} onChange={count}/></div>
 <label className="simplecheck"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>确认只发送以上公开文字和数字{viaPhone()?'，由蜂鸟转给本人电脑':''}{kind==='scene'?'，并复核本次生成图':''}</label>
 <p className="muted">{kind==='scene'?'画图用本人 ChatGPT 额度，复核用本人 Claude 额度。':'使用本人的 Claude Opus 5.5 高档额度。'}请勿填写客户资料、联系方式或报价。</p>
 {error&&<div role="alert" className="warning">{error}</div>}</div></>}
 </Dialog>
}
