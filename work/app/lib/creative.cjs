'use strict'
const account=require('./account.cjs')
const {catalog}=require('../shared/design.cjs')
const states={}
// 撰写方案和概念图复核走文字模型，概念效果图走画图模型，两边分开检查、分开显示。
const connected={text:false,draw:false}
const side=id=>id==='art'||account.textProvider()==='codex'?'draw':'text'
const display=id=>side(id)==='draw'?'GPT-6.3 Astra · 高':'Claude Opus 5.5 · 高'
function info(){
 return ['plan','art','vision'].map(id=>{
  const s=side(id),local=s==='draw'?account.locate():account.hasKey()
  return {id,name:display(id),state:states[id]||(connected[s]?'ready':local?'available':'missing')}
 })
}
async function status(){
 const ids=s=>['plan','art','vision'].filter(id=>side(id)===s)
 await Promise.all(['text','draw'].filter(s=>ids(s).length).map(async s=>{
  try{await account.stream({probe:true,draw:s==='draw'});connected[s]=true
   for(const key of ids(s))if(['access','missing','login','network'].includes(states[key]))delete states[key]
  }catch(e){connected[s]=false;for(const k of ids(s))states[k]=e.reason||'network'}
 }))
 return info()
}
const clean=s=>String(s??'').trim()
// 结构化输出格式，沿用原提示要的 JSON 结构；code、material、bleed 只在资料给了时才有。
const str={type:'string'},num={type:'number'}
const shape=(properties,optional=[])=>({type:'object',additionalProperties:false,properties,required:Object.keys(properties).filter(k=>!optional.includes(k))})
const briefShape=shape({concept:str,route:str,schedule:str,checks:str,items:{type:'array',items:shape({
 kind:{type:'string',enum:Object.keys(catalog)},name:str,place:str,line:str,w:num,h:num,foot:num,qty:{type:'integer'},rot:{type:'integer',enum:[0,90]},x:num,y:num,
 code:str,material:str,bleed:num
},['code','material','bleed'])}})
const reviewShape=shape({title:str,match:{type:'boolean'},tip:str})
function publicData(o){
 if(o?.consent!==true)throw Object.assign(Error('请先确认发送范围'),{status:400})
 const d={topic:clean(o.topic),need:clean(o.need),style:clean(o.style),width:+o.width,depth:+o.depth,height:+o.height,guests:+o.guests}
 if(!d.topic||d.topic.length>100||d.need.length>10000||d.style.length>1000||[d.width,d.depth,d.height,d.guests].some(n=>!Number.isFinite(n)||n<=0))throw Object.assign(Error('请核对主题和场地数字'),{status:400})
 if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){11,}|(?:手机号|身份证|住址|银行卡号|密码|客户名|单价|报价单)\s*[:：]|sk-[a-zA-Z0-9_-]{18,}/i.test([d.topic,d.need,d.style].join(' ')))throw Object.assign(Error('请去掉联系方式、客户资料和报价后再发送'),{status:400})
 return d
}
async function run(id,params,convert){
 try{
   const r=await account.stream(params)
   const result=convert(r)
   connected[side(id)]=true;states[id]='ok'
   return result
 }catch(e){
   if(e.reason!=='cancelled')states[id]=e.reason||'error'
   if(e.reason)throw e
   throw account.fault('format')
 }
}
function object(text){
 try{return JSON.parse(text.slice(text.indexOf('{'),text.lastIndexOf('}')+1))}
 catch{throw account.fault('format')}
}
async function brief(o,signal){
 const d=publicData(o)
 const text='请为这场活动独立设计一份可交客户的中文布场方案。按需求决定创意、点位种类与数量、尺寸、朝向和叙事。考虑人流、视线与搭建可行性，未确认的信息说明假设。价格由本机价表另算。\n活动资料（场地单位为米）\n'+JSON.stringify(d)+
 '\n为了导入布场软件，直接返回一个 JSON 对象，concept 是设计思路、route 是动线、schedule 是执行顺序、checks 是现场复核事项，以上四项为中文字符串。items 为点位列表。如活动资料给了物料编号、材质、四边出血，分别用 code、material 和 bleed（毫米）原样保留。每个点位包含 kind（用料类型）、name（物料名）、place（简短位置，单面展示时可注明朝南等方向，坐标另列）、line（画面文字）、w 和 h（宽高毫米，地台为宽深）、foot（占地深毫米）、qty（件数）、rot（平面转角 0 或 90 度）、x 和 y（中心横纵坐标，左上为原点，相对场地宽深 0 到 1，北在上，入口默认南面中央）。多位置分开列。用料类型对照为 '+JSON.stringify(Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,v[0]])))+'。特别用料可用 custom 并给 material 材质名。'
 return run('plan',{text,schema:briefShape,signal},r=>{
   const out=object(r.text)
   if(!Array.isArray(out.items)||out.items.length<1||out.items.length>300)throw account.fault('format')
   const result={}
   for(const k of ['concept','route','schedule','checks']){
     if(typeof out[k]!=='string'||!out[k].trim())throw account.fault('format')
     result[k]=out[k].trim()
   }
   result.items=out.items.map(i=>({...i,kind:Object.hasOwn(catalog,i.kind)?i.kind:'custom'}))
   return result
 })
}
const scenePrompt=d=>'请用内置图像生成功能为这场活动创作一张能交客户的空间效果图。根据活动要求自主决定构图、材质、照明和视觉语言。主标题准确，空间尺度可信。构图适合横版提案，画面由软件另加示意标识。\n公开创作资料（场地单位为米）\n'+JSON.stringify(d)
async function scene(o,signal){
 const d=publicData(o)
 return run('art',{text:scenePrompt(d),draw:true,signal},r=>r.picture)
}
async function critique(jpg,topic,signal){
 const text='复核这张刚生成的活动概念图与公开主题「'+clean(topic)+'」的一致性。直接返回 JSON 对象，title 为识读出的主标题，match 为是否一致的布尔值，tip 为最值得设计师改进或复核的中文建议。看不清时请明说。'
 return run('vision',{text,photo:jpg,schema:reviewShape,signal},r=>{
   const data=object(r.text)
   return {title:clean(data.title),match:data.match===true,tip:clean(data.tip)}
 })
}
module.exports={info,status,brief,scene,critique,publicData,scenePrompt,stop:account.stopAll}
