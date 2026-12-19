'use strict'
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const {DatabaseSync}=require('node:sqlite')
const {open,fail,check,hash,sign,byID}=require('./lib/store.cjs')
const {bridge}=require('./lib/field.cjs')
const creative=require('./lib/creative.cjs')
const {picture,pointView,render,read,label}=require('./lib/media.cjs')
const {artView}=require('./lib/drawing.cjs')
const {exportPlan,proposal,diffDoc,quoteCsv,coordinates,priceCsv,progress,progressCsv}=require('./lib/pages.cjs')
const {sizes,marked,bundle}=require('./lib/press.cjs')
const {source,report,visualKey,signature,propose}=require('./shared/design.cjs')
const sharp=require('sharp')
sharp.cache({memory:58,files:0,items:24})
const mode=fs.existsSync(path.join(__dirname,'edition.txt'))?fs.readFileSync(path.join(__dirname,'edition.txt'),'utf8').trim():process.env.FN_MODE||'suite'
const modes=['suite','plan','quote','press','site']
if(!modes.includes(mode))throw Error('不支持的版本')
const permits=key=>mode==='suite'||mode===key||mode==='plan'&&key==='quote'
const web=path.join(__dirname,'public')
const home=process.env.FN_DATA||path.resolve(__dirname,'..','本机数据')
const portPath=path.join(home,'running.json')
const host='127.0.0.1'
function secure(res){
 for(const [k,v] of Object.entries({
  'Cache-Control':'no-store, private','Pragma':'no-cache','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'"
 }))res.setHeader(k,v)
}
async function raw(req,limit=3000000){
 if(Number(req.headers['content-length']||0)>limit)fail(413,'文件过大，请缩小后再传')
 const chunks=[];let size=0
 for await(const part of req){size+=part.length;if(size>limit)fail(413,'文件过大，请缩小后再传');chunks.push(part)}
 return Buffer.concat(chunks)
}
async function body(req){
 const bytes=await raw(req,3500000)
 try{const b=JSON.parse(bytes.toString('utf8'));if(b&&typeof b==='object'&&!Array.isArray(b))return b}catch{}
 fail(400,'请求内容不完整')
}
const ascii={'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8','svg':'image/svg+xml','woff2':'font/woff2','woff':'font/woff','txt':'text/plain; charset=utf-8','png':'image/png','jpg':'image/jpeg','pdf':'application/pdf','json':'application/json; charset=utf-8','zip':'application/zip','csv':'text/csv; charset=utf-8'}
function send(res,bytes,type='json',name,status=200){
 if(res.destroyed||res.headersSent)return
 if(type==='json'&&!(bytes instanceof Uint8Array))bytes=Buffer.from(JSON.stringify(bytes))
 if(name)res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'-')))
 res.writeHead(status,{'Content-Type':ascii[type],'Content-Length':bytes.length})
 res.end(bytes)
}
const resize=async(bytes,width)=>sharp(bytes).resize(width,width,{fit:'inside',withoutEnlargement:true}).jpeg({quality:89}).toBuffer()
const slug=s=>String(s||'项目').trim().slice(0,40)
const oneOf=(v,a)=>{if(!a.includes(v))fail(404,'找不到这项功能');return v}
function engine(store,destruct){
 const field=bridge(store,web,secure,raw)
 const cookie='fn_'+crypto.randomBytes(7).toString('hex')
 const sessions=new Map(),jobs=new Set(),attempts=new Map()
 const get=(req)=>hash((req.headers.cookie||'').split(/;\s*/).find(s=>s.startsWith(cookie+'='))||'')
 function login(req,res,member){
  sessions.delete(get(req))
  for(const [k,s] of sessions)if(s.until<Date.now())sessions.delete(k)
  const str=cookie+'='+sign()
  const s={...member,guard:sign(),until:Date.now()+12*3600e3}
  sessions.set(hash(str),s);res.setHeader('Set-Cookie',str+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200')
  return s
 }
 function give(s){return {name:s.name,guest:s.id===1,guard:s.guard,mode,models:permits('plan')?creative.info():[]}}
 let downloads=0
 async function run(req,res,origin){
   secure(res)
   if(req.headers.host!==origin.slice(7)||req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')fail(403,'请从本机打开')
   const u=new URL(req.url,origin),api=u.pathname,q=k=>u.searchParams.get(k)
   if(u.origin!==origin)fail(403,'请从本机打开')
   const isGet=req.method==='GET'
   if(api==='/health')return send(res,{ok:true,mode,instance:destruct.instance})
   if(api==='/stop'&&req.method==='POST'&&destruct.valid(req.headers['x-stop'])){send(res,{ok:true});return setTimeout(destruct.stop,150)}
   if(isGet&&['/','/index.html','/app.js','/app.css','/bird.svg','/type.woff2'].includes(api)){
    let file=api==='/'?'index.html':api.slice(1)
    if(!fs.existsSync(path.join(web,file)))fail(404,'缺少页面文件，请完整解压')
    return send(res,fs.readFileSync(path.join(web,file)),file.split('.').at(-1))
   }
   if(mode==='suite'&&isGet&&api.startsWith('/studio/'))return require('./lib/desk-api.cjs').serveStudio(web,api,res,send)
   let s=sessions.get(get(req))
   if(s?.until<=Date.now()){sessions.delete(get(req));s=null}
   if(api==='/api/me'&&isGet)return send(res,give(s||login(req,res,{id:1,name:'本机'})))
   if(!s)fail(401,'请重新打开并登录')
   if(!isGet&&(!['POST','PUT'].includes(req.method)||req.headers['x-guard']!==s.guard))fail(403,'请刷新页面重试')
   if(api==='/api/account'&&!isGet){
     const b=await body(req)
     const action=oneOf(b.action,['local','login','register','change'])
     let mem={id:1,name:'本机'}
     if(action!=='local'){
       const now=Date.now(),a=attempts.get('local')||{n:0,t:now}
       if(now-a.t>60000){a.t=now;a.n=0}
       attempts.set('local',a)
       if(++a.n>15)fail(429,'尝试过多，请稍后重试')
       mem=await store.auth(action,b.name,b.pass,s.id,b.old)
       if(action==='change')for(const [k,o]of sessions)if(o.id===s.id)sessions.delete(k)
       a.n=0
     }
     field.stop()
     return send(res,give(login(req,res,mem)))
   }
   const owner=s.id,assets=store.assets(owner)
   if(mode==='suite'&&api.startsWith('/api/studio/')&&req.method==='POST')return require('./lib/desk-api.cjs').handle({home,api,req,res,owner,assets,store,send,raw,body,jobs})
   if(api==='/api/projects'){
     if(isGet)return send(res,store.list(owner))
     const b=await body(req)
     const p=b.copy?store.existing(owner,b.copy).data:b.data||store.make(b.base)
     if(b.copy)p.title=p.title.slice(0,42)+' 副本'
     const row=store.create(owner,p)
     return send(res,{id:row.id,rev:row.rev})
   }
   if(api==='/api/file'&&!isGet){
     const kind=oneOf(q('kind'),['art','photo','floor','ref'])
     const info=await picture(await raw(req,48*1024*1024),kind)
     return send(res,assets.add(kind,info))
   }
   if(api.startsWith('/api/file/')&&isGet){
     let key=api.split('/')[3]
     if(['hall','court'].includes(key))return send(res,await label(read(key),'虚构场地 · 人工智能生成',1150),'jpg')
     return send(res,assets.preview(key),'jpg')
   }
   if(api.startsWith('/api/demo/')&&isGet&&permits('site')){
     const name=oneOf(api.split('/').pop(),['site-1','site-2','hall'])
     return send(res,await label(read(name),'演练示意 · 人工智能生成',1460),'jpg',q('dl')?name+'.jpg':null)
   }
   if(api==='/api/connection'&&!isGet&&permits('plan'))return send(res,{models:await creative.status()})
   if(api==='/api/creative'&&!isGet&&permits('plan')){
     const b=await body(req),type=oneOf(b.type,['plan','art'])
     const id=owner+type
     if(jobs.has(id))fail(409,'已有创作在处理，请稍候')
     jobs.add(id)
     const ac=new AbortController()
     const disconnect=()=>{if(!res.writableEnded)ac.abort()}
     res.once('close',disconnect)
     try{
       if(type==='plan')return send(res,{content:await creative.brief(b,ac.signal)})
       const pic=await creative.scene(b,ac.signal),meta=await picture(pic,'scene')
       let review=null,error=null
       try{review=await creative.critique(await resize(meta.preview,1850),b.topic,ac.signal)}catch(e){error=e.status?e.message:'请自行核对文字'}
       if(ac.signal.aborted)return
       const file=assets.add('scene',meta)
       return send(res,{file,review,error})
     }finally{jobs.delete(id);res.removeListener('close',disconnect)}
   }
   const hit=api.match(/^\/api\/p\/([a-f0-9-]{36})(?:\/([a-z]+))?(?:\/([a-z]+))?$/)
   if(!hit)fail(404,'找不到此页')
   const [,id,kind,action]=hit,row=store.existing(owner,id),p=row.data
   const point=q('point')
   if(!kind){
    if(isGet)return send(res,{...row,latest:store.latest(id,p)})
    const b=await body(req),r=store.save(owner,id,b.rev,b.data)
    return send(res,{rev:r.rev,updated:r.updated,latest:store.latest(id,r.data)})
   }
   if(kind==='archive'&&!isGet){const b=await body(req);if(field.forProject(id))field.stop();return send(res,store.archive(owner,id,b.value))}
   if(kind==='versions'){
    if(isGet)return send(res,store.versions(owner,id))
    const b=await body(req)
    check(Number.isInteger(b.target)&&b.target>0)
    const data=store.versions(owner,id,b.target)
    return send(res,store.save(owner,id,b.rev,data))
   }
   if(kind==='image'&&isGet){
     const type=oneOf(q('kind'),['cover','render','base','local','art','point'])
     let buf
     if(type==='point')buf=await pointView(p,byID(p,point),assets)
     else if(type==='art')buf=(await artView(p,byID(p,point),assets,1100)).toBuffer('image/jpeg',96)
     else if(type==='cover'&&['press','quote'].includes(mode))buf=p.items.length?(await artView(p,p.items[0],assets,850)).toBuffer('image/jpeg',93):await label(read('hall'),'虚构场地 · 人工智能生成',850)
     else if(type==='local'&&q('preview')){
       const [base,span,center,zoom]=q('preview').split(',').map(Number)
       check(base>=5&&base<=95&&span>=5&&span<=140&&center>=0&&center<=100&&zoom>=.2&&zoom<=1.35,'请检查视角')
       buf=await render({...p,view:{base,span,center,zoom}},assets,{local:true})
     }else buf=await render(p,assets,{local:type==='local',base:type==='base'})
     if(q('thumb')||type==='cover')buf=await resize(buf,type==='cover'?1280:560)
     return send(res,buf,'jpg')
   }
   if(kind==='download'&&isGet){
    if(q('rev')&&Number(q('rev'))!==row.rev)fail(409,'项目刚有更新，请刷新')
    if(downloads>2)fail(429,'文件处理中，请稍后')
    downloads++
    try{
      function dl(bytes,type,title){send(res,bytes,type,slug(p.title)+'-'+title+'.'+type)}
      if(permits('plan')){
       if(['all','proposal','plan','effect','bom'].includes(action))return dl(await proposal(p,assets,action),'pdf',({all:'客户方案',proposal:'布置方案',plan:'点位图',effect:'效果示意',bom:'物料清单'})[action])
       if(action==='pack')return dl(await exportPlan(p,assets),'zip','客户文件')
       if(action==='view')return dl(await render(p,assets),'jpg','效果示意')
       if(action==='local')return dl(await render(p,assets,{local:true}),'jpg','排布示意')
       if(action==='photo')return dl(await render(p,assets,{base:true}),'jpg','场地')
      }
      if(permits('quote')){
       if(action==='quote')return dl(await proposal(p,assets,'quote'),'pdf','报价单')
       if(action==='audit')return dl(await diffDoc(p),'pdf','核对表')
       if(action==='rates')return dl(priceCsv(p),'csv','价格表')
       if(action==='numbers'||action==='received')return dl(quoteCsv(p,action==='received'),'csv',action==='numbers'?'报价明细':'原报价')
       if(action==='backup')return dl(Buffer.from(JSON.stringify(report(p).data,null,2)),'json','核价副本')
      }
      if(action==='points')return dl(coordinates(p),'csv','点位表')
      if(permits('site')){
       if(action==='progress')return dl(await progress(p,store.latest(id,p)),'pdf','进度表')
       if(action==='stats')return dl(progressCsv(p,store.latest(id,p)),'csv','进度明细')
       if(action==='reference')return dl(await pointView(p,byID(p,point),assets),'jpg',point+'-效果示意')
      }
      if(permits('press')){
       if(action==='sizes')return dl(sizes(p),'csv','尺寸表')
       if(action==='print'||action==='original'){
         const item=byID(p,point)
         return send(res,await marked(p,item,assets,action==='original'),'pdf',item.code+'.pdf')
       }
       if(action==='batch'||action==='sources'){
          const ids=q('codes')?.split(',')||null
          return dl(await bundle(p,assets,ids,action==='sources'),'zip',action==='batch'?'印刷出件':'稿件与尺寸')
       }
      }
      fail(404,'找不到文件')
    }finally{downloads--}
   }
   if(permits('site')){
    if(kind==='reference'&&!isGet){
      const {rev,box}=await body(req)
      if(rev!==row.rev)fail(409,'图纸已有更新，请刷新后再试')
      check(Array.isArray(box)&&box.length===4&&box.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'请在图内框选')
      const [x,y,a,b]=box
      check(a>.014&&b>.014&&x+a<=1.00001&&y+b<=1.00001,'请重新圈出物料')
      const base=await render(p,assets)
      const rawPic=sharp(base),{width:w,height:h}=await rawPic.metadata()
      const left=Math.floor(x*w),top=Math.floor(y*h)
      let cut=await rawPic.extract({left,top,width:Math.min(w-left,Math.ceil(a*w)),height:Math.min(h-top,Math.ceil(b*h))}).resize(1100,1100,{fit:'inside'}).jpeg({quality:96}).toBuffer()
      const generated=p.scene?.id||['hall','court'].includes(p.photo)
      const preview=await label(cut,generated?'效果示意 · 人工智能生成':'效果示意')
      return send(res,assets.add('ref',await picture(preview,'ref')))
    }
    if(kind==='live'&&isGet)return send(res,{rev:row.rev,latest:store.latest(id,p),active:field.forProject(id)})
    if(kind==='invite'){
      if(isGet)return send(res,await field.detail(row))
      const b=await body(req)
      if(!b.enable){if(field.forProject(row.id))field.stop();return send(res,await field.detail(row))}
      return send(res,await field.start(row,b.address))
    }
    if(kind==='log'&&isGet)return send(res,store.history(row,point))
    if(kind==='review'&&!isGet)return send(res,store.review(row,await body(req)))
    if(kind==='submit'&&!isGet){
     if(q('rev')&&+q('rev')!==row.rev)fail(409,'点位有变，请刷新重试')
     const i=byID(p,point)
     const pic=await picture(await raw(req,24000000),'site')
     const rec=await store.submit(row,point,Number(q('count')??i.qty),pic,hash(signature(p,i)))
     return send(res,{rec,latest:store.latest(id,p)})
    }
   }
   fail(404,'功能不可用')
 }
 return {run,close:()=>{field.stop();creative.stop()}}
}
const studioEntry=mode==='suite'&&fs.existsSync(path.join(__dirname,'studio-first.txt'))?'/studio/':''
const openBrowser=url=>{
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))return
 url+=studioEntry
 const job=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'});job.on('error',()=>{});job.unref()
}
async function previous(){
 try{
  const {port,proof}=JSON.parse(fs.readFileSync(portPath,'utf8'))
  if(!Number.isInteger(port)||port<1||port>65535)return null
  const url='http://'+host+':'+port
  const r=await fetch(url+'/health',{signal:AbortSignal.timeout(1200),redirect:'error'})
  if(r.ok){
   const data=await r.json()
   if(data.mode===mode&&typeof proof==='string'&&data.instance===hash(proof))return {url,proof}
  }
 }catch{}
 return null
}
async function start(){
 const old=await previous()
 if(process.argv.includes('--stop')){
   if(old)await fetch(old.url+'/stop',{method:'POST',headers:{'X-Stop':old.proof},redirect:'error'})
   console.log(old?'已发出停止请求':'服务未运行');return
 }
 if(old){
   if(process.argv.includes('--open'))openBrowser(old.url)
   console.log('已在运行 '+old.url+studioEntry);return
 }
 fs.mkdirSync(home,{recursive:true})
 const mutex=new DatabaseSync(path.join(home,'instance.sqlite'))
 mutex.exec('BEGIN EXCLUSIVE')
 const store=open(home,mode)
 let origin,stopped=false
 const stop=()=>{
   if(stopped)return
   stopped=true
   api.close();server.close();server.closeAllConnections()
   try{fs.unlinkSync(portPath)}catch{}
   store.close();mutex.close();process.exitCode=0;setTimeout(()=>process.exit(0),100).unref()
 }
 const proof=sign(),api=engine(store,{stop,valid:s=>s===proof,instance:hash(proof)})
 const server=http.createServer((req,res)=>api.run(req,res,origin).catch(e=>{
    if(process.env.FN_DIAG==='1'&&!e.status)console.error(e.name,String(e.stack).split('\n').slice(0,4).join('\n'))
    return send(res,{error:e.status?e.message:'操作没有完成，请检查文件后再试',reason:e.reason},'json',null,e.status||500)
 }))
 server.requestTimeout=300000;server.headersTimeout=20000
 server.listen(Number(process.env.FN_PORT||0),host,()=>{
   const port=server.address().port
   origin='http://'+host+':'+port
   fs.writeFileSync(portPath,JSON.stringify({port,proof}))
   console.log('蜂鸟布场 '+origin+studioEntry)
   if(process.argv.includes('--open'))openBrowser(origin)
 })
 process.once('SIGINT',stop);process.once('SIGTERM',stop)
}
if(require.main===module)start().catch(e=>{console.error('请确认完整解压到可写目录，并检查是否已在运行。');if(process.env.FN_DIAG==='1')console.error(e.message);process.exitCode=1})
module.exports={start,engine}
