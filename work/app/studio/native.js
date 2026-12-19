let known=null
export const native=__DESKTOP__
export const guard=()=>known||=fetch('/api/me',{cache:'no-store'}).then(r=>r.json()).then(v=>v.guard)
export async function desktop(op,args={},opt={}){
 if(!native)throw Error('请从本机工作台打开')
 const r=await fetch('/api/studio/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Guard':await guard()},body:JSON.stringify(args),signal:opt.signal})
 if(!r.ok){
  const fault=await r.json().catch(()=>({}))
  throw Error(fault.error||'本机工作台未连接，请重新打开')
 }
 if(opt.blob)return await r.blob()
 return r.json()
}
export const nativeStore=(action,arg)=>desktop('save',{action,arg}).then(v=>v.result)
