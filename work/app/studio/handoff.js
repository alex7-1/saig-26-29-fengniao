import {artCanvas,defer} from './canvas'
import {faceOf,id} from './model'
import {stamp,latest,states} from './checks'
import {hash} from './artfile'
import {native,guard} from './native'
const utf=new TextEncoder()
const b64=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const crypt=key=>crypto.subtle.importKey('raw',decode(key),{name:'AES-GCM'},false,['encrypt','decrypt'])
export const ver=(p,i)=>hash(utf.encode(stamp(p,i)))
export const fieldKey='fengniao-site:'
export const linkOf=session=>(native?'https://fengniao.jidingding.cn':location.origin)+'/#field='+session.link+'.'+session.key
const gen=n=>crypto.getRandomValues(new Uint8Array(n))
async function seal(value,key,scope){
 const iv=gen(12)
 const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode(scope)},await crypt(key),utf.encode(JSON.stringify(value)))
 return new Blob([iv,body],{type:'application/octet-stream'})
}
async function open(bytes,key,scope){
 try{
  const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:utf.encode(scope)},await crypt(key),bytes.slice(12))
  return JSON.parse(new TextDecoder().decode(result))
 }catch{throw Error('打卡资料已失效')}
}
async function api(action,key,body,uid,receiving){
 const headers={'X-Workshop':'field-1'}
 if(key)headers['X-Session']=key
 if(uid)headers['X-Entry']=uid
 const ctrl=new AbortController()
 let timer=setTimeout(()=>ctrl.abort(),body?.size>128000?90000:28000)
 try{
 if(native)headers['X-Guard']=await guard()
 const r=await fetch((native?'/api/studio/field/':'/field/v1/')+action,{method:'POST',headers,body,credentials:native?'same-origin':'omit',cache:'no-store',signal:ctrl.signal})
 if(r.status===410)throw Object.assign(Error('入口已关闭或过期'),{expired:true})
 if(r.status===413)throw Error('资料过大，请减少点位或缩小照片')
 if(r.status===429)throw Error('新建太频繁，请稍后再试')
 if(!r.ok)throw Error('暂时无法传送，请保留本页稍后重试')
 // A response header is not a receipt. A stalled or partial download must
 // leave the encrypted original queued for the next poll.
 if(r.status!==204&&(action==='next'||action==='read')){
  receiving?.()
  clearTimeout(timer);timer=setTimeout(()=>ctrl.abort(),90000)
  const bytes=await r.arrayBuffer()
  const n=Number(r.headers.get('content-length'))
  if(bytes.byteLength<30||(n>0&&!r.headers.has('content-encoding')&&n!==bytes.byteLength))throw Error('传送中断，请重试')
  return {bytes,headers:r.headers,status:r.status}
 }
 if(action==='create')return await r.json()
 return r
 }catch(e){if(e.name==='AbortError'||e.name==='TypeError')throw Error('连接中断，请保留本页重试');throw e}
 finally{clearTimeout(timer)}
}
async function board(p){
 const items=[]
 const edge=Math.max(140,Math.min(470,Math.round(1280/Math.sqrt(Math.max(1,p.items.length)))))
 for(const [j,i] of p.items.entries()){
  const version=await ver(p,i)
  const record=latest(p,i)
  items.push({id:i.id,code:i.code,name:i.name,place:i.place,face:faceOf(p,i),qty:i.qty,w:i.w,h:i.h,version,preview:i.print?(await artCanvas(p,i,edge)).toDataURL('image/jpeg',.76):null,status:states[record.state],reviewedAt:record.time||0})
  if(j%10===0)await defer()
 }
 return {ttSuit:window.__ttField?.(),title:p.title+(p.practice?' · 验收演练':''),items}
}
export async function beginShare(p){
 const key=b64(gen(32)),raw=await board(p)
 const data=await seal(raw,key,'board')
 const r=await api('create','',data)
 return {key,owner:r.owner,link:r.link,until:Date.now()+r.ttl*1000}
}
export const refreshShare=async(p,s)=>{await api('replace',s.owner,await seal(await board(p),s.key,'board'))}
export const stopShare=async s=>{try{await api('close',s.owner)}catch(e){if(!e.expired)throw e}}
export async function nextReport(s,receiving){
 const r=await api('next',s.owner,null,null,receiving)
 if(r.status===204)return null
 const uid=r.headers.get('x-entry')
 if(!/^[a-z0-9-]{36}$/.test(uid||''))throw Error('请重试收件')
 try{
  const d=await open(r.bytes,s.key,'photo:'+uid)
  if(typeof d.id!=='string'||typeof d.photo!=='string'||typeof d.version!=='string')throw Error('打卡格式无效')
  return {uid,id:d.id,photo:d.photo,version:d.version,qty:d.qty,note:d.note,ttSuit:typeof d.ttSuit==='string'&&/^[0-7][0-5][0-5][0-7][0-5][0-5]$/.test(d.ttSuit)?d.ttSuit:undefined}
 }catch(e){await ackReport(s,uid);throw Object.assign(e,{invalidPacket:true})}
}
export const ackReport=async(s,uid)=>{await api('ack',s.owner,null,uid)}
export async function getBoard(s){
 const r=await api('read',s.link)
 return await open(r.bytes,s.key,'board')
}
export async function postReport(s,q){
 const uid=q.uid
 await api('post',s.link,await seal(q,s.key,'photo:'+uid),uid)
}
export function getField(){
 if(location.hash.startsWith('#field=')){
  const [link,key]=location.hash.slice(7).split('.')
  const s={link,key}
  history.replaceState(null,'',location.pathname+'#checkin')
  if(!/^[A-Za-z0-9_-]{36}$/.test(link)||!/^[A-Za-z0-9_-]{43}$/.test(key))return {invalid:true}
  sessionStorage.setItem('field',JSON.stringify(s))
  return s
 }
 if(location.hash==='#checkin')return JSON.parse(sessionStorage.getItem('field')||'null')||{invalid:true}
 return null
}
