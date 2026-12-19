'use strict'
// 这个后台任务直接从本目录运行，给正式站本人发起的创作供电：文字走 Claude Opus 5.5（本人用户级环境变量里的
// ANTHROPIC_API_KEY，本机直连，出口在德国），画图走 Codex。临时退回：任务环境设 FENGNIAO_TEXT=codex 再重启任务。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const creative=require('../lib/studio-create.cjs')
const folder=path.join(process.env.LOCALAPPDATA,'FengniaoPlanner')
const keyFile=path.join(folder,'device.dpapi')
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms))
function device(pair){
 fs.mkdirSync(folder,{recursive:true})
 const ps=script=>execFileSync(path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;"+script],{windowsHide:true,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
 if(pair&&!fs.existsSync(keyFile)){
  const enc=ps('$b=New-Object byte[] 32;[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,$null,"CurrentUser"))')
  fs.writeFileSync(keyFile,enc,{flag:'wx'})
 }
 const key=ps('$d=Get-Content -LiteralPath (Join-Path $env:LOCALAPPDATA "FengniaoPlanner/device.dpapi") -Raw;[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($d),$null,"CurrentUser"))')
 if(!/^[A-Za-z0-9+/]{43}=$/.test(key))throw Error('device')
 return key
}
function report(state){
 try{fs.writeFileSync(path.join(folder,'health.json'),JSON.stringify({time:new Date().toISOString(),state}))}catch{}
}
function transport(key){
 return async data=>{
  const res=await fetch('https://fengniao.jidingding.cn/studio-worker',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-Worker':key},body:JSON.stringify(data),signal:AbortSignal.timeout(data.op==='tick'?10000:40000)})
  if(!res.ok)throw Error('transport')
  return res.json()
 }
}
async function perform(send,{id,kind,data},run=creative.run){
 const c=new AbortController()
 let last=Date.now(),checking=false
 const pulse=setInterval(async()=>{
  if(checking)return
  checking=true
  try{
   const r=await send({op:'tick',id})
   if(r.stop)c.abort()
   last=Date.now()
  }catch{if(Date.now()-last>48000)c.abort()}
  finally{checking=false}
 },4500)
 try{
  let result
  try{
   if(!['consult','design','scene'].includes(kind))throw Error()
   const reply=await run(kind,data,c.signal)
   result={reply}
   if(Buffer.byteLength(JSON.stringify(result))>31*1024*1024)result={error:'生成图过大，请重试'}
  }catch(e){result={error:e.status===400||e.reason?e.message:'创作中断，请重试'}}
  for(let i=0;i<4&&!c.signal.aborted;i++){
   try{await send({op:'finish',id,result});return}
   catch{await sleep(1800)}
  }
 }finally{clearInterval(pulse)}
}
async function main(){
 const pair=process.argv.includes('--pair'),key=device(pair)
 if(pair){process.stdout.write(crypto.createHash('sha256').update(key).digest('hex'));return}
 const send=transport(key)
 let retry=1000,verified=0,online=false
 while(true){
  try{
   if(Date.now()>verified){
    try{await creative.run('probe',{},AbortSignal.timeout(22000));verified=Date.now()+300000}
    catch(e){report(e.reason||'unavailable');await send({op:'next',ready:false});await sleep(24000);continue}
   }
   if(!online)report('connecting')
   const job=await send({op:'next',ready:true})
   retry=1000;online=true
   if(job.id){report('creating');await perform(send,job)}
   report('online')
  }catch{online=false;report('reconnecting');await sleep(retry);retry=Math.min(15000,retry*2)}
 }
}
module.exports={perform}
if(require.main===module)main().catch(()=>{report('startup');process.exitCode=1})
