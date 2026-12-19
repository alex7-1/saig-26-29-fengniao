'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {imageAddress}=require('../shared/images.cjs')
// 文字（策划、方案、复核）：Claude Opus 5.5 高档，经官方接口，用本人放在环境变量 ANTHROPIC_API_KEY 的密钥。
// 画图：Claude 不能画图，仍由本机 Codex 的 GPT-6.3 Astra 高档完成。两边互不替补，不静默换模型。
const model='claude-opus-5-5',effort='high'
const drawModel='gpt-6.3-astra',drawEffort='high'
// 地址写死为官方接口：环境里即使另设了 ANTHROPIC_BASE_URL，密钥也不会发到别处。
const endpoint='https://api.anthropic.com'
// FENGNIAO_TEXT=codex 时文字仍走原来的 Codex（正式站页面上线前保持原样用）。
const textProvider=()=>process.env.FENGNIAO_TEXT==='codex'?'codex':'claude'
const hasKey=()=>!!(process.env.ANTHROPIC_API_KEY||'').trim()
const messages={
 missing:'这台电脑未找到 Codex。请安装官方客户端，并用 ChatGPT 登录。',
 login:'请在本机 Codex 中用 ChatGPT 账号登录。',
 access:'当前账号没有开放 GPT-6.3 Astra 高档，请检查模型权限。',
 balance:'ChatGPT 本期额度已用完。请查看额度恢复时间或在账号内补充。',
 network:'连接中断，请检查网络再试。已保存的项目不受影响。',
 limit:'服务繁忙，请稍后重试。',
 format:'这次回复未能完整读入，请重新生成。',
 blocked:'这次内容未能生成，请检查公开描述。',
 timeout:'服务响应较久，请稍后重试。',
 cancelled:'已停止创作。',
 noimage:'本次没有收到图片，请确认账号可使用图像生成，再重试。',
 error:'这次创作没有完成，请重试。'
}
const notes={
 missing:'没有找到 Claude 密钥，请本人设好后重开程序。',
 login:'Claude 密钥无效，请本人换一个。',
 access:'这个密钥用不了 Opus 5.5，请检查账户。',
 model:'回复不是 Opus 5.5 写的，结果没有采用。',
 balance:'Claude 额度用完了，暂时不能生成文字。',
 network:'连不上 Claude，请检查网络再试。',
 limit:'Claude 正忙，请稍后再试。',
 format:'结果没通过核对，请重新生成。',
 long:'回复太长被截断，请重新生成。',
 blocked:'模型拒绝了这次内容，请改写公开描述再试。',
 timeout:'等太久没有回音，请稍后再试。',
 cancelled:'已停止创作。',
 error:'这次没有生成成功，请重试。'
}
const raise=(table,reason,status=503,key=reason)=>Object.assign(Error(table[key]||table.error),{status,reason})
const codexFault=(reason,status)=>raise(messages,reason,status)
const claudeFault=(reason,status,key)=>raise(notes,reason,status,key)
// 供解析文字结果的调用方使用，提示跟着当前文字模型走。
const fault=(reason,status)=>textProvider()==='codex'?codexFault(reason,status):claudeFault(reason,status)
const diagnostic=(...a)=>{if(process.env.FN_DIAG==='1')console.error('account',...a)}
function classify(obj){
 const s=typeof obj==='string'?obj:JSON.stringify(obj||'')
 const reason=/usage.limit|credit|quota|billing|insufficient|额度|余额|用量上限/i.test(s)?'balance':
  /model.not.found|unsupported.model|model.*not supported|not.*available.*model|reasoning.effort|model_not_available|access.denied|forbidden/i.test(s)?'access':
  /not.logged|authenti|unauthoriz|token.*expired|401/i.test(s)?'login':
  /rate.limit|overload|429/i.test(s)?'limit':
  /moderation|content.policy|safety/i.test(s)?'blocked':
  /connection|websocket|timeout|connect|stream.*disconnect|network/i.test(s)?'network':'error'
 diagnostic('failure',reason)
 return codexFault(reason)
}
function locate(){
 const env=process.env
 const files=[env.FENGNIAO_CODEX,env.LOCALAPPDATA&&path.join(env.LOCALAPPDATA,'Programs','OpenAI','Codex','bin','codex.exe'),env.APPDATA&&path.join(env.APPDATA,'npm','node_modules','@openai','codex','node_modules','@openai','codex-win32-x64','vendor','x86_64-pc-windows-msvc','codex','codex.exe')]
 for(const d of (env.PATH||'').split(path.delimiter)){
    if(!path.isAbsolute(d)||!/(\\OpenAI[\\.]|\\Codex\\|\\openai\\|\\WindowsApps(?:\\|$))/i.test(d))continue
    files.push(path.join(d,'codex.exe'))
 }
 return files.find(f=>{try{return f&&path.isAbsolute(f)&&/codex\.exe$/i.test(f)&&fs.statSync(f).isFile()}catch{return false}})||null
}
function cleanEnv(){
 const out={}
 for(const k of ['SystemRoot','SystemDrive','windir','ComSpec','PATHEXT','Path','USERPROFILE','USERNAME','USERDOMAIN','HOMEDRIVE','HOMEPATH','ProgramFiles','ProgramFiles(x86)','ProgramData','LOCALAPPDATA','APPDATA','TEMP','TMP','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS','CODEX_HOME','HTTPS_PROXY','HTTP_PROXY','NO_PROXY','SSL_CERT_FILE'])if(process.env[k])out[k]=process.env[k]
 return out
}
function processFor(binary,cwd,image){
 const config={model:drawModel,model_reasoning_effort:drawEffort,model_provider:'openai',web_search:'disabled',approval_policy:'never',sandbox_mode:'read-only',project_doc_max_bytes:0,mcp_servers:{},'history.persistence':'none','analytics.enabled':false}
 const args=['app-server','--listen','stdio://']
 for(const [k,v] of Object.entries(config))args.push('-c',k+'='+JSON.stringify(v))
 for(const key of ['plugins','apps','hooks','memories','multi_agent','multi_agent_v2','shell_tool','unified_exec','view_image'])args.push('--disable',key)
 args.push(image?'--enable':'--disable','image_generation')
 return spawn(binary,args,{cwd,env:cleanEnv(),windowsHide:true,shell:false,stdio:['pipe','pipe','pipe']})
}
const jobs=new Set()
function stopAll(){for(const end of [...jobs])end()}
// 画图（以及 FENGNIAO_TEXT=codex 时的文字）：本机官方 Codex 客户端，ChatGPT 登录额度。
function codex({text='',photo=null,draw=false,probe=false,signal,notify=()=>{}}={}){
 return new Promise((ok,no)=>{
   const binary=locate()
   if(!binary)return no(codexFault('missing'))
   if(signal?.aborted)return no(codexFault('cancelled',499))
   const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'fn-creative-'))
   const child=processFor(binary,cwd,draw)
   const lines=createInterface({input:child.stdout,crlfDelay:Infinity})
   const pending=new Map(),outputs=new Map()
   let ended=false,seq=0,threadId='',picture=null
   const timeout=setTimeout(()=>end(codexFault('timeout')),probe?25000:840000)
   const cancel=()=>end(codexFault('cancelled',499))
   signal?.addEventListener('abort',cancel,{once:true});jobs.add(cancel)
   function end(err,val){
     if(ended)return
     ended=true;clearTimeout(timeout);jobs.delete(cancel);signal?.removeEventListener('abort',cancel)
     for(const req of pending.values())req.no(err||codexFault('cancelled'))
     pending.clear()
     try{child.stdin.end()}catch{}
     const timer=setTimeout(()=>{if(child.exitCode===null)child.kill()},1500);timer.unref()
     if(err)no(err);else ok(val)
   }
   child.once('error',()=>end(codexFault('missing')))
   child.on('exit',code=>{
     if(!ended){diagnostic('exit',code);end(codexFault('network'))}
     try{fs.rmdirSync(cwd)}catch{}
   })
   child.stderr.resume()
   child.stdin.on('error',()=>{if(!ended)end(codexFault('network'))})
   function send(data){if(!ended)child.stdin.write(JSON.stringify(data)+'\n')}
   function ask(method,params){
     if(ended)return Promise.reject(codexFault('cancelled'))
     return new Promise((ok,no)=>{
       const id=++seq
       pending.set(id,{ok,no,method})
       send({id,method,params})
     })
   }
   function obtain(item){
     if(typeof item.result==='string'&&item.result.length>2000){
       return Buffer.from(item.result.replace(/^data:image\/[a-z]+;base64,/,''),'base64')
     }
     if(typeof item.savedPath==='string'){
       try{
         const f=fs.realpathSync.native(item.savedPath)
         const bases=[cwd,path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'generated_images')]
         if(bases.some(base=>{const rel=path.relative(base,f);return !rel.startsWith('..')&&!path.isAbsolute(rel)})&&/\.(jpe?g|png|webp)$/i.test(f)&&fs.statSync(f).size<48*1024*1024)return fs.readFileSync(f)
       }catch{}
     }
   }
   lines.on('line',line=>{
     if(ended)return
     let m
     try{m=JSON.parse(line)}catch{return}
     if(m.method&&m.id!=null){
       send({id:m.id,error:{code:-32601,message:'No interactive tool available'}})
       return
     }
     if(m.id!=null){
       const entry=pending.get(m.id)
       if(!entry)return
       pending.delete(m.id)
       if(m.error){diagnostic(entry.method,'rejected',m.error.code);entry.no(classify(m.error))}
       else entry.ok(m.result)
       return
     }
     const v=m.params||{}
     if(!threadId||v.threadId&&threadId!==v.threadId)return
     if(m.method==='item/started'&&v.item?.type==='imageGeneration')notify('drawing')
     if(m.method==='item/completed'){
       const it=v.item
       if(it?.type==='agentMessage')outputs.set(it.id,it.text)
       if(it?.type==='imageGeneration'){
         diagnostic('image',it.status,!!it.result,!!it.savedPath,!!it.fileId)
         if(it.failure)return end(classify(it.failure))
         picture=obtain(it)||picture
       }
     }
     if(m.method==='turn/completed'){
       const turn=v.turn||{}
       if(turn.status!=='completed')return end(classify(turn.error||turn.status))
       const answer=Array.from(outputs.values()).filter(Boolean).at(-1)||''
       if(draw&&!picture)return end(codexFault('noimage'))
       if(!draw&&!answer)return end(codexFault('format'))
       end(null,{model:drawModel,effort:drawEffort,picture,text:answer})
     }
   })
   ;(async()=>{
    await ask('initialize',{clientInfo:{name:'fengniao_studio',title:'蜂鸟布场',version:'1.1.0'},capabilities:{experimentalApi:false}})
    send({method:'initialized'})
    const auth=await ask('account/read',{refreshToken:false})
    if(auth.account?.type!=='chatgpt')throw codexFault('login')
    const list=await ask('model/list',{limit:100,includeHidden:true})
    const target=list.data?.find(m=>m.id===drawModel||m.model===drawModel)
    if(!target||!target.supportedReasoningEfforts?.some(x=>x.reasoningEffort===drawEffort))throw codexFault('access')
    if(probe)return end(null,{connected:true,model:drawModel,effort:drawEffort,account:'chatgpt'})
    const start=await ask('thread/start',{
     model:drawModel,modelProvider:'openai',ephemeral:true,cwd,approvalPolicy:'never',sandbox:'read-only',
     config:{model_reasoning_effort:drawEffort},developerInstructions:'你是活动布置工作室的专业创作助手。这是独立的客户创作请求。不要读取本机文件、执行命令、连接第三方或联系他人。只处理本次给出的公开资料。'+(draw?'使用内置图像生成完成任务。':'直接给出所需内容。')
    })
    if(start.model!==drawModel||start.modelProvider!=='openai'||start.reasoningEffort!==drawEffort){diagnostic('wrong model',start.model===drawModel,start.reasoningEffort);throw codexFault('access')}
    threadId=start.thread.id
    diagnostic('ready',drawModel,drawEffort,!!start.thread.ephemeral)
    const input=[{type:'text',text,text_elements:[]}]
    if(photo)input.push({type:'image',url:imageAddress(photo.toString('base64'),photo[0]===137?'image/png':photo[0]===255?'image/jpeg':'image/webp')})
    await ask('turn/start',{threadId,model:drawModel,effort:drawEffort,input})
   })().catch(end)
 })
}
// 文字：Claude 官方接口。只认 ANTHROPIC_API_KEY，不读 claude.ai 登录或其他凭据。
let client=null,clientKey=''
function anthropic(){
 const key=(process.env.ANTHROPIC_API_KEY||'').trim()
 if(!key)throw claudeFault('missing')
 if(!client||clientKey!==key){
  const {Anthropic}=require('@anthropic-ai/sdk')
  client=new Anthropic({apiKey:key,authToken:null,baseURL:endpoint,maxRetries:2,timeout:120000})
  clientKey=key
 }
 return client
}
const spendCodes=['enforced_spend_limit_reached','contract_spend_limit_reached','linked_organization_spend_limit_reached','linked_organization_billing_unavailable','organization_on_hold']
function explain(err,late){
 if(err?.reason)return err
 const A=require('@anthropic-ai/sdk')
 if(err instanceof A.APIUserAbortError||err?.name==='AbortError')return late()?claudeFault('timeout'):claudeFault('cancelled',499)
 if(err instanceof A.APIConnectionTimeoutError)return claudeFault('timeout')
 if(err instanceof A.APIConnectionError){diagnostic('claude network',err.cause?.code||'');return claudeFault('network')}
 if(err instanceof A.APIError){
  const said=String(err.apiMessage||'')
  diagnostic('claude rejected',err.status,err.type,err.errorCode,err.requestID)
  if(err instanceof A.PaymentRequiredError||err.type==='billing_error'||spendCodes.includes(err.errorCode)||/credit balance|spend limit/i.test(said))return claudeFault('balance')
  if(err instanceof A.AuthenticationError)return claudeFault('login')
  if(err instanceof A.PermissionDeniedError||err instanceof A.NotFoundError)return claudeFault('access')
  if(err instanceof A.RateLimitError||err instanceof A.InternalServerError||err.type==='overloaded_error')return claudeFault('limit')
  if(err.type==='timeout_error')return claudeFault('timeout')
  return claudeFault('error')
 }
 diagnostic('claude failure',err?.name||typeof err)
 return claudeFault('error')
}
// Claude 单张图片上限约 5 MB，较大的生成图先缩到长边 1568 像素再复核。
async function picturePart(photo){
 const kind=photo[0]===137?'image/png':photo[0]===255?'image/jpeg':photo.subarray(8,12).toString('latin1')==='WEBP'?'image/webp':''
 if(kind&&photo.length<=3.6*1024*1024)return {type:'image',source:{type:'base64',media_type:kind,data:photo.toString('base64')}}
 let small
 try{small=await require('sharp')(photo).resize({width:1568,height:1568,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer()}
 catch{throw claudeFault('format')}
 return {type:'image',source:{type:'base64',media_type:'image/jpeg',data:small.toString('base64')}}
}
const system='你是活动布置工作室的专业创作助手。这是独立的客户创作请求，只处理本次给出的公开资料，直接给出所需内容。'
async function claude({text='',photo=null,schema=null,probe=false,signal}={}){
 const api=anthropic()
 if(signal?.aborted)throw claudeFault('cancelled',499)
 const ac=new AbortController()
 let late=false
 const timer=setTimeout(()=>{late=true;ac.abort()},probe?25000:840000)
 const stop=()=>ac.abort()
 signal?.addEventListener('abort',stop,{once:true});jobs.add(stop)
 try{
  if(probe){
   // 只读模型信息：核对密钥、权限和连通，不花额度。
   const info=await api.models.retrieve(model,null,{signal:ac.signal,timeout:20000,maxRetries:1})
   if(info?.id!==model)throw claudeFault('access')
   return {connected:true,model,effort,account:'api-key'}
  }
  const content=[]
  if(photo)content.push(await picturePart(photo))
  content.push({type:'text',text})
  const body={
   model,max_tokens:64000,system,
   thinking:{type:'adaptive'},
   output_config:{effort,...(schema?{format:{type:'json_schema',schema}}:{})},
   messages:[{role:'user',content}]
  }
  const begun=Date.now()
  const reply=await api.messages.stream(body,{signal:ac.signal}).finalMessage()
  const ms=Date.now()-begun
  diagnostic('claude done',reply.model,reply.stop_reason,ms,JSON.stringify(reply.usage))
  if(reply.stop_reason==='refusal')throw claudeFault('blocked')
  if(reply.model!==model)throw claudeFault('access',503,'model')
  if(reply.stop_reason==='max_tokens')throw claudeFault('format',503,'long')
  const answer=reply.content.filter(b=>b.type==='text').map(b=>b.text).join('').trim()
  if(!answer)throw claudeFault('format')
  return {model,effort,picture:null,text:answer,usage:reply.usage,ms}
 }catch(e){throw explain(e,()=>late)}
 finally{clearTimeout(timer);jobs.delete(stop);signal?.removeEventListener('abort',stop)}
}
// 对外接口不变：draw 走画图；文字（含带图复核）走 Claude；probe 检查对应的一边。
function stream(options={}){
 if(options.draw||textProvider()==='codex')return codex(options)
 return claude(options)
}
module.exports={stream,locate,hasKey,textProvider,model,effort,drawModel,drawEffort,stopAll,fault}
