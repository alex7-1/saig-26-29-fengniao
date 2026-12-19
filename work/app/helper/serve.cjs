'use strict'
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const create=require('../lib/studio-create.cjs')
const site='https://fengniao.jidingding.cn'
function start({domain=site,launch=true}={}){
 const key=crypto.randomBytes(32).toString('base64url'),guard=crypto.randomBytes(32).toString('base64url')
 const client=fs.readFileSync(path.join(__dirname,'app.html'),'utf8')
 let local,active=false,job,bound=false
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+guard+"';style-src 'unsafe-inline'; connect-src 'self';base-uri 'none';object-src 'none';frame-ancestors 'none';form-action 'none'")
  const send=(info,status=200)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(info))}
  if(!local||'http://'+req.headers.host!==local||req.socket.remoteAddress!=='127.0.0.1')return send({error:'只允许本机访问'},403)
  if(req.method==='GET'&&req.url==='/'){
   res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
   return res.end(client.replace('__CSP__',guard).replace('__DOMAIN__',domain))
  }
  if(req.method==='GET'&&req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(req.method!=='POST'||req.url!=='/create'||req.headers.origin!==local||req.headers['x-local-client']!==key||!req.headers['content-type']?.startsWith('application/json'))return send({error:'请从连接器打开'},403)
  let data
  try{
   let raw='';req.setEncoding('utf8')
   for await (const part of req){raw+=part;if(raw.length>55000)return send({error:'活动描述过长'},413)}
   data=JSON.parse(raw)
  }catch{return send({error:'请求格式有误'},400)}
  if(data.kind==='stop'){send({ok:true});return close()}
  if(data.kind==='abort'){job?.abort();return send({ok:true})}
  if(!['probe','consult','design','scene'].includes(data.kind))return send({error:'任务无效'},400)
  if(active)return send({error:'上一项创作尚未结束'},409)
  const c=new AbortController();job=c;active=true
  res.on('close',()=>{if(!res.writableEnded)c.abort()})
  try{
    const reply=await create.run(data.kind,data.data,c.signal)
    send({reply})
  }catch(e){send({error:e.reason||e.status===400?e.message:'创作未完成，请检查连接',reason:e.reason||'failed'},400)}
  finally{active=false;job=null}
 })
 server.requestTimeout=18000;server.headersTimeout=8000;server.maxConnections=8
 const close=()=>{job?.abort();create.stop();server.close();server.closeIdleConnections()}
 return new Promise((ok,no)=>{
  server.once('error',no)
  server.listen(0,'127.0.0.1',()=>{
   local='http://127.0.0.1:'+server.address().port
   const url=local+'/#'+key
   if(launch){
    console.log('蜂鸟创作已启动，请在打开的网页里进入工作台。用完关闭这个窗口。')
    const cmd=path.join(process.env.SystemRoot,'System32','rundll32.exe')
    const opener=spawn(cmd,['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore',shell:false})
    opener.once('error',()=>{console.log('浏览器未自动打开，请先设置默认浏览器。');close()})
    process.once('SIGINT',close);process.once('SIGTERM',close)
   }
   ok({url,close})
  })
 })
}
if(require.main===module)start().catch(()=>{console.log('连接器启动失败。请在解压后的完整目录中双击启动。');process.exitCode=1})
module.exports={start}
