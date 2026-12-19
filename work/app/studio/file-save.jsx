import React,{useEffect,useState} from 'react'
import {Dialog} from './common'
import {directDownload} from './model'

export function FileSave(){
 const [out,set]=useState(null),[note,tell]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{
  const receive=e=>{
   if(!matchMedia('(pointer:coarse)').matches&&!/Android|iPhone|iPad|MicroMessenger/i.test(navigator.userAgent))return
   e.preventDefault();set(e.detail);tell('');wait(false)
  }
  window.addEventListener('bird-file',receive)
  return()=>window.removeEventListener('bird-file',receive)
 },[])
 const [url,link]=useState('')
 useEffect(()=>{if(!out)return;const u=URL.createObjectURL(out.blob);link(u);return()=>URL.revokeObjectURL(u)},[out])
 if(!out)return null
 const file=new File([out.blob],out.name,{type:out.blob.type||'application/octet-stream'})
 let canShare=false
 try{canShare=!!navigator.share&&!!navigator.canShare?.({files:[file]})}catch{}
 const preview=/^(image\/(png|jpeg|webp)|application\/pdf|text\/plain)(;|$)/i.test(file.type)
 async function share(){
  wait(true);tell('')
  try{await navigator.share({files:[file]});tell('已交给系统处理。')}
  catch(e){tell(e.name==='AbortError'?'已取消，文件仍可保存。':'此处无法分享，请用直接下载。')}
  finally{wait(false)}
 }
 return <Dialog title="文件已备好" extra="planner" close={()=>set(null)} lock={busy} foot={<>
  <button disabled={busy} onClick={()=>set(null)}>关闭</button>
  <button disabled={busy} onClick={()=>{directDownload(out.blob,out.name);tell('已交给系统，请查看下载列表。')}}>直接下载</button>
  {canShare&&<button disabled={busy} className="primary" onClick={share}>保存分享</button>}
 </>}><div className="consult"><strong>{out.name}</strong><p>{(out.blob.size/1024).toFixed(1)} 千字节</p>
 {preview&&url&&<a href={url} target="_blank" rel="noopener noreferrer">打开预览</a>}
 <p>文件在当前设备。{canShare?'点保存分享，选择存入文件或其他应用。':'当前页面不支持系统分享，可直接下载。'}若应用拦截下载，请从右上角用浏览器打开原页面。</p>
 {note&&<p role="status">{note}</p>}</div></Dialog>
}
