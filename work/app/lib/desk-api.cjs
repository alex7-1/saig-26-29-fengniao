'use strict'
const fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {fail}=require('./store.cjs')
const {run}=require('./studio-create.cjs')
const rx=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
function serveStudio(root,api,res,send){
 const file=api==='/studio/'?'index.html':api.slice(8)
 if(!/^(?:index\.html|bird\.svg|(?:part|main)-[A-Z0-9]{8}\.(?:css|js)|assets\/[a-zA-Z]+-[a-f0-9]{12}\.(?:txt|woff|js))$/.test(file))fail(404,'找不到文件')
 const loc=path.join(root,'studio',file)
 if(!fs.existsSync(loc))fail(404,'找不到文件，请更新程序')
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'")
 return send(res,fs.readFileSync(loc),file.split('.').at(-1))
}
function data(home,owner,action,arg){
 const db=new DatabaseSync(path.join(home,'studio.sqlite'))
 const key=action==='put'?arg?.uid:arg
 try{
  db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS projects(owner INTEGER NOT NULL,uid TEXT NOT NULL,updated INTEGER NOT NULL,record TEXT NOT NULL,PRIMARY KEY(owner,uid))')
  if(action==='getAll')return db.prepare('SELECT record FROM projects WHERE owner=? ORDER BY updated DESC').all(owner).map(r=>JSON.parse(r.record))
  if(typeof key!=='string'||!rx.test(key))fail(400,'项目编号无效')
  if(action==='get')return JSON.parse(db.prepare('SELECT record FROM projects WHERE owner=? AND uid=?').get(owner,key)?.record||'null')
  if(action==='put'&&typeof arg.title==='string'&&Array.isArray(arg.items)&&arg.items.length<=300&&Number.isSafeInteger(arg.updated)){
    const result=db.prepare('INSERT INTO projects VALUES(?,?,?,?) ON CONFLICT(owner,uid) DO UPDATE SET updated=excluded.updated,record=excluded.record WHERE projects.updated<=excluded.updated').run(owner,key,arg.updated,JSON.stringify(arg))
    if(!result.changes)fail(409,'另一个窗口已保存新版，请先下载项目')
    return true
  }
  if(action==='delete'){
    db.prepare('DELETE FROM projects WHERE owner=? AND uid=?').run(owner,key)
    return true
  }
  fail(400,'请检查项目内容')
 }finally{db.close()}
}
async function handle({home,api,req,res,owner,assets,store,send,raw,body,jobs}){
 if(api.startsWith('/api/studio/field/')){
  const op=api.split('/').at(-1)
  if(!['create','replace','next','ack','close'].includes(op))fail(404,'未识别的打卡请求')
  const bytes=await raw(req,2440000),site='https://fengniao.jidingding.cn'
  const headers={'origin':site,'x-workshop':'field-1'}
  for(const name of ['x-session','x-entry']){
   const v=req.headers[name]
   if(v&&/^[a-zA-Z0-9_-]{36}$/.test(v))headers[name]=v
  }
  const r=await fetch(site+'/field/v1/'+op,{method:'POST',headers,body:bytes,redirect:'error',signal:AbortSignal.timeout(21000)})
  const data=Buffer.from(await r.arrayBuffer())
  if(r.headers.get('x-entry'))res.setHeader('X-Entry',r.headers.get('x-entry'))
  res.writeHead(r.status,{'Content-Type':op==='next'?'application/octet-stream':'application/json','Content-Length':data.length})
  res.end(data);return
 }
 if(api==='/api/studio/save'){
  const buf=await raw(req,490*1024*1024)
  let b
  try{b=JSON.parse(buf.toString('utf8'))}catch{fail(400,'项目文件有误')}
  return send(res,{result:data(home,owner,b.action,b.arg)})
 }
 const b=await body(req)
 if(api==='/api/studio/create'){
   const action=b.kind
   if(!['consult','design','scene','probe'].includes(action))fail(404,'未识别的创作任务')
   const id=owner+'-desk'
   if(jobs.has(id))fail(409,'请等当前创作完成')
   jobs.add(id)
   const ac=new AbortController(),cancel=()=>{if(!res.writableEnded)ac.abort()}
   res.once('close',cancel)
   try{return send(res,await run(action,b.data,ac.signal))}
   finally{jobs.delete(id);res.removeListener('close',cancel)}
 }
 if(!rx.test(b.project))fail(400,'项目编号无效')
 const row=store.existing(owner,b.project),p=row.data
 if(api==='/api/studio/load')return send(res,{data:p,rev:row.rev,latest:store.latest(row.id,p)})
 if(api==='/api/studio/art'){
  const i=p.items.find(i=>i.id===b.point)
  if(!i?.art?.id)fail(404,'未找到原画稿')
  const meta=assets.meta(i.art.id)
  if(meta.kind!=='art')fail(404,'画稿格式有误')
  return send(res,assets.raw(i.art.id),meta.format==='pdf'?'pdf':meta.format==='png'?'png':'jpg')
 }
 fail(404,'未找到此页')
}
module.exports={serveStudio,handle}
