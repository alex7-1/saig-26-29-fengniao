import {toast} from './common'
import {native,desktop} from './native'
let address=null,connected=false,canConsult=false
const waiting=new Map()
const port=location.hash.match(/^#create=(\d{2,5})$/)?.[1]
const state=value=>{connected=!!value;window.dispatchEvent(new CustomEvent('studio-connection',{detail:connected}))}
export const isConnected=()=>native||connected
export const mobileLink=!native&&!port&&location.hostname==='fengniao.jidingding.cn'&&location.protocol==='https:'&&!/^#(field=|checkin)/.test(location.hash)
let owner=false,checking=false
export const viaPhone=()=>mobileLink&&owner
const post=(path,b,signal)=>fetch('/_owner/'+path,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),signal})
export async function refreshLink(){
 if(!mobileLink||checking||document.hidden)return
 checking=true
 try{
  const res=await post('check',{},AbortSignal.timeout(14000))
  owner=res.ok&&(await res.json()).ok===true
  state(owner)
 }catch{}finally{checking=false}
}
if(mobileLink){
 refreshLink()
 for(const event of ['focus','pageshow','online','visibilitychange'])window.addEventListener(event,refreshLink)
}
async function phone(kind,data,signal){
 const id=crypto.randomUUID(),until=Date.now()+1800000
 const cancel=()=>post('planning',{op:'stop',id},AbortSignal.timeout(12000)).catch(()=>{})
 signal?.addEventListener('abort',cancel,{once:true})
 let body={op:'start',id,kind,data},backoff=1000
 try{
  while(Date.now()<until){
   signal?.throwIfAborted()
   const c=new AbortController(),stop=()=>c.abort()
   const timer=setTimeout(stop,40000)
   signal?.addEventListener('abort',stop,{once:true})
   let got
   try{
    const res=await post('planning',body,c.signal)
    signal?.throwIfAborted()
    if(res.status===401||res.status===403){owner=false;state(false);got={error:'登录已过期，请重新登录'}}
    else if(res.status===413)got={error:'请缩短活动描述'}
    else if(res.ok)got=await res.json()
    else if(res.status<500)got={error:'未能连接本人电脑'}
   }catch{signal?.throwIfAborted()}
   finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
   if(!got){
    if(backoff>=16000)throw Error('网络中断，请恢复网络后重试')
    await new Promise(ok=>setTimeout(ok,backoff));backoff*=2;continue
   }
   signal?.throwIfAborted()
   if(got.error)throw Error(got.error)
   if(got.reply){cancel();return got.reply}
   body={op:'read',id};backoff=1000
  }
  throw Error('创作超时，请重试')
 }finally{signal?.removeEventListener('abort',cancel)}
}
function drop(){state(false);for(const [,v] of waiting){clearTimeout(v.timer);v.fail(Error('请重新打开连接器'))}waiting.clear()}
if(port&&window.opener&&Number(port)>1024&&Number(port)<65536){
 address='http://127.0.0.1:'+port
 history.replaceState(null,'',location.pathname+location.search)
 window.addEventListener('message',e=>{
  if(e.source!==window.opener||e.origin!==address||e.data?.app!=='fengniao')return
  const {req,reply,error,reason}=e.data
  if(req==='closed'){drop();return}
  const job=waiting.get(req)
  if(!job)return
  clearTimeout(job.timer);waiting.delete(req)
  if(error)job.fail(Object.assign(Error(error),{reason}))
  else job.ok(reply)
 })
 ask('hello').then(d=>{if(d?.connected){canConsult=d.consult===true;state(true)}}).catch(drop)
 const check=()=>{if(!window.opener||window.opener.closed){clearInterval(watch);drop()}}
 const watch=setInterval(check,1500)
 window.addEventListener('focus',check)
}
export function ask(kind,data={},signal){
 if(native)return desktop('create',{kind,data},{signal})
 if(viaPhone())return phone(kind,data,signal)
 if(kind==='consult'&&connected&&!canConsult)return Promise.reject(Error('连接器版本较旧，请断开后下载新版'))
 return new Promise((ok,fail)=>{
   if(!address||!window.opener||window.opener.closed){drop();fail(Error('请先连接本机创作'));return}
   const req=crypto.randomUUID(),timer=setTimeout(()=>{waiting.delete(req);fail(Error('创作连接已超时，请重试'))},kind==='hello'?15000:30*60*1000)
   waiting.set(req,{ok,fail,timer})
   signal?.addEventListener('abort',()=>{if(!waiting.has(req))return;waiting.delete(req);clearTimeout(timer);ask('abort').catch(()=>{});fail(new DOMException('已停止','AbortError'))},{once:true})
   window.opener.postMessage({app:'fengniao',req,kind,data},address)
 })
}
export async function leave(){try{await ask('stop')}finally{drop()}}
