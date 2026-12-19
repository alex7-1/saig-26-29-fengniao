import {item,place,source,clamp,key,codeRX,catalog,layoutIssues,problems,rect} from '../shared/design.cjs'
import {units} from '../shared/audit.cjs'
export {catalog,source,clamp,key,rect,layoutIssues,units}
export {regularFont,discardFont} from './font-source'
export const palettes={
 river:['朱砂与苇白','#c93222','#fff4dc','#faac54','#331917','潮线'],
 cyan:['青黛与薄荷','#153d39','#fffcdf','#bbde76','#132f2c','叶脉'],
 sky:['群青与杏黄','#173884','#faf5e8','#ffad36','#11284d','山影'],
 orbit:['夜蓝与橘红','#101e3a','#f7eedb','#ff4e21','#111c32','声波'],
 bloom:['柏绿与花黄','#13563d','#faf6dd','#ffc838','#0d3725','花序'],
 night:['玄黑与鎏金','#242325','#fcf5e5','#d6ae6e','#202022','弧光']
}
export const validColors=c=>Array.isArray(c)&&c.length===4&&c.every(t=>typeof t==='string'&&/^#[a-f0-9]{6}$/i.test(t))
export const pal=p=>p.theme==='mine'&&validColors(p.customColors)?['定制色',...p.customColors,p.motif||'潮线']:palettes[p.theme]||palettes.river
export const id=()=>crypto.randomUUID()
export const today=()=>{const d=new Date();return [d.getFullYear(),key(d.getMonth()+1),key(d.getDate())].join('-')}
export const initial=()=>({title:'',venue:'',client:'',eventDate:'',guests:80,width:18000,depth:15000,height:5000,theme:'river',hall:'gallery',brief:'',slogan:'',concept:'',route:'',schedule:'',checks:'',note:'',kind:'展览',items:[],blocks:[],origin:'new',sample:false,drill:false,v:2})
export const kinds=['展览','快闪','发布会','自定']
export const halls={gallery:'日光白厅',loft:'红砖厂房',night:'夜场展厅'}
export const isCounter=i=>i.kind==='desk'||(i.kind==='vinyl'&&(i.mount==='counter'||(i.mount!=='stand'&&i.h>=500&&i.h<=1650&&/台面贴|桌贴|台前贴|前台贴|柜贴|柜台|接待台|取机台|归还台|展台贴/.test([i.name,i.place,i.word].join(' ')))))
export const clearPath=b=>b.mode==='clear'||(!b.mode&&/门区|门口|通道|过道|疏散|出口|入口|空地|留空|净空|动线/.test(b.name))
export const make=(input)=>{
 const p={...initial(),...input,uid:id(),items:[],updated:Date.now()}
 p.title=p.title.trim();p.venue=p.venue.trim()
 const W=p.width,D=p.depth,H=p.height
 const round=n=>Math.max(1,Math.round(n/10)*10)
 const sw=Math.min(1,W/16000,D/13000)
 const add=(kind,name,word,x,y,w,h,foot,face,ink,placeName)=>{
  const n=p.items.length+1,pr=kind!=='stage'
  const ni=item(kind,n,{name,word,w:round(w*sw),h:round(Math.min(h*(kind==='stage'?sw:1),H*.88)),foot:round(foot*sw),x:round(x*W),y:round(y*D),place:placeName,face,rot:'东西'.includes(face)?90:0,ink,bleed:w>3500?10:5,print:pr,caption:'',status:'missing'})
  p.items.push(place(p,ni))
 }
 if(p.kind==='自定')return p
 const shop=p.kind==='快闪',talk=p.kind==='发布会'
 const entries=(p.stations||'').split(/[、，,；;\n]/).map(s=>s.trim()).filter(Boolean)
 const label=(idx,fallback)=>entries[idx]||fallback
 add('main','主视觉墙',p.title,.5,.092,talk?7000:5500,2540,540,'南',0,'北侧主墙')
 add('welcome','入口立牌',shop?'欢迎光临':'入场',.323,.865,840,1840,410,'南',1,'南门左侧')
 add('desk',shop?'服务台':'签到台',shop?'咨询':'签到',.19,.794,2060,930,640,'南',2,'西南角')
 add('guide','导览牌',shop?'逛店指南':'观展指南',.124,.665,800,1710,410,'东',1,'西侧南段')
 add('poster','一号展板',label(0,shop?'新品首发':talk?'抵达':'初见'),.105,.461,960,1920,420,'东',0,'西侧中段')
 add('poster','二号展板',label(1,shop?'现场试用':talk?'交流':'探寻'),.115,.23,960,1920,420,'东',1,'西侧北段')
 add('poster','三号展板',label(2,shop?'限定款':talk?'分享':'回望'),.88,.234,960,1920,420,'西',2,'东侧北段')
 add('photo','合影墙',shop?'拍张照':'合影留念',.894,.482,3140,2260,510,'西',0,'东侧中段')
 add('desk',shop?'收银台':'互动台',shop?'结账':'盖章',.798,.72,1580,900,610,'南',1,'东南角')
 add('guide','出口导向',shop?'再会':'出口',.673,.864,680,1650,400,'南',0,'南门右侧')
 if(talk)add('stage','讲台','讲台',.5,.19,6900,1580,1580,'南',0,'主墙前方')
 return p
}
import {prepareGraphic} from './symbols'
export const motifs=['飞羽','潮线','叶脉','山影','声波','花序','弧光','星轨','窗格','涟漪']
const safePicture=(v,label='图片')=>{
 if(!v)return null
 if(!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]/i.test(String(v?.url||''))||typeof v.url!=='string')throw Error(label+'须保存在项目内')
 return v
}
const dimension=n=>Number.isFinite(n)&&n>0&&n<=300000
export function normalize(p){
 if(!p||!Array.isArray(p.items)||typeof p.title!=='string'||p.items.length>300)throw Error('请选择蜂鸟项目文件')
 const result={...initial(),...p,v:2,uid:id(),updated:Date.now()}
 for(const k of ['width','height','depth'])if(!Number.isFinite(p[k])||p[k]<1000||p[k]>200000)throw Error('请检查场地尺寸')
 for(const k of ['venue','slogan','concept','brief','note','title','client','stations','route','schedule','checks','kind','eventDate'])if(typeof result[k]!=='string')result[k]=''
 result.blocks=Array.isArray(p.blocks)?p.blocks.filter(b=>b&&[b.x,b.y,b.w,b.h].every(Number.isFinite)&&typeof b.name==='string'):[]
 if(!Object.hasOwn(palettes,p.theme)&&!(p.theme==='mine'&&validColors(p.customColors)))result.theme=p.theme==='tide'?'sky':'river'
 if(!Object.hasOwn(halls,result.hall))result.hall='gallery'
 for(const name of ['floorAsset','spaceAsset','conceptImage'])if(p[name])result[name]=safePicture(p[name])
 const clips=[],perStep={}
 if(p.clips!=null){
  if(!Array.isArray(p.clips)||p.clips.length>12)throw Error('请核对回放留图')
  for(const entry of p.clips){
   if(!entry||!['plan','quote','site','press'].includes(entry.stage)||!dimension(entry.width)||!dimension(entry.height)||Math.max(entry.width,entry.height)>2400||typeof entry.caption!=='string')throw Error('请核对留图信息')
   const {stage,width,height,url,caption}=entry
   perStep[stage]=(perStep[stage]||0)+1
   if(perStep[stage]>3||typeof url!=='string'||url.length>11000000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(url))throw Error('请核对留图格式')
   clips.push({stage,width,height,url,caption:caption.slice(0,54),id:id()})
  }
 }
 result.clips=clips
 result.shareFloor=p.shareFloor===true
 result.shareSpace=p.shareSpace===true
 result.coverShot=Number.isInteger(p.coverShot)&&p.coverShot>=0&&p.coverShot<7?p.coverShot:1
 result.routeOrder=Array.isArray(p.routeOrder)?p.routeOrder.filter(s=>typeof s==='string'):null
 result.highlights=Array.isArray(p.highlights)?[...new Set(p.highlights.filter(s=>typeof s==='string'))].slice(0,3):[]
 result.motif=motifs.includes(p.motif)?p.motif:'潮线'
 result.angles=Array.isArray(p.angles)?p.angles.slice(0,7).map(c=>c&&[c.at,c.to].every(row=>Array.isArray(row)&&row.length===3&&row.every(Number.isFinite))?{at:c.at,to:c.to,fov:clamp(Number(c.fov)||60,14,110)}:null):null
 result.cameras={}
 for(const name of ['entry','middle']){
  const c=p.cameras?.[name]
  if(c&&[c.x,c.y].every(Number.isFinite))result.cameras[name]={x:c.x,y:c.y,z:Number(c.z)||1560,yaw:Number.isFinite(c.yaw)?c.yaw:0,pitch:clamp(Number(c.pitch)||0,-84,84),fov:clamp(Number(c.fov)||76,22,105)}
 }
 if(p.original&&(!Array.isArray(p.original.quote)||!Array.isArray(p.original.materials)||!p.original.summary))throw Error('原报格式有误')
 const seen=new Set()
 result.items=p.items.map((s,ix)=>{
  if(!s||!Object.hasOwn(catalog,s.kind)||![s.x,s.y,s.w,s.h,s.foot,s.qty].every(n=>Number.isFinite(n)&&Math.abs(n)<1000000)||!codeRX.test(s.id)||seen.has(s.id))throw Error('请检查第 '+(ix+1)+' 项的尺寸与编号')
  seen.add(s.id)
  const t={...item(s.kind,ix+1),...s}
  for(const k of ['name','code','word','material','place','caption','price','rate','unit'])t[k]=String(t[k]??'')
  if(![t.w,t.h,t.foot,t.qty].every(n=>Number.isInteger(n)&&n>0)||t.qty>999999||Math.max(t.w,t.h,t.foot)>30000)throw Error('请核对第 '+(ix+1)+' 项的尺寸和数量')
  if(s.asset){
    const a=safePicture(s.asset,'画稿')
    if(!dimension(a.width)||!dimension(a.height)||typeof a.raw!=='string'||!/^data:(?:application\/pdf|image\/(?:png|jpeg));base64,/.test(a.raw)||!['png','jpg','pdf'].includes(a.format))throw Error('请核对第 '+(ix+1)+' 项的原稿')
  }
  if(s.refAsset)t.refAsset=safePicture(s.refAsset,'参考图')
  t.records=(Array.isArray(s.records)?s.records:[]).filter(r=>r&&['done','wrong','pending','missing'].includes(r.state)).map(r=>{
    if(r.photo)safePicture({url:r.photo},'打卡照片')
    return {...r,action:String(r.action||'打卡'),reason:String(r.reason||''),note:String(r.note||''),source:String(r.source||'本机')}
  })
  t.face=faceOf(p,t)
  if(t.graphic)t.graphic=prepareGraphic(t.graphic)
  if(!Number.isInteger(t.ink)||t.ink<0)t.ink=0
  return t
 })
 return result
}
export const faceOf=(p,i)=>['东','南','西','北'].includes(i.face)?i.face:i.place?.match(/(?:朝向?|面向|正对)正?([东西南北])/)?.[1]||(i.rot===90?(i.x<p.width/2?'东':'西'):'南')
export const rename=(p,title)=>({...p,title,items:p.items.map(i=>i.kind==='main'&&i.word===p.title?{...i,word:title}:i)})
export const changeItem=(p,i,delta)=>({...p,items:p.items.map(j=>j.id===i.id?{...i,...delta}:j)})
export const cash=n=>n!==''&&n!=null&&isFinite(Number(n))?'¥'+Number(n).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}):'待补'
export const fname=s=>(s||'项目').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/^[. ]+|[. ]+$/g,'').slice(0,58)||'项目'
export function quoteErrors(p){const errs=problems({...p,venue:p.venue||'未定'});const s=source(p)
 s.quote.forEach((v,j)=>{if(!String(p.items[j].price??'').trim())errs.push(p.items[j].name+' 待询价，请补单价')
 else if(v.gross==='')errs.push(v.id+' 请核对单价、数量和税率')})
 if(s.summary.gross&&!s.summary.upper)errs.push('含税合计超限，请核对数量和单价')
 return [...new Set(errs)]}
export function directDownload(blob,name){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),90000)}
export function download(data,name,type){
 const blob=data instanceof Blob?data:new Blob([data],{type:type||'application/octet-stream'})
 const offered=new CustomEvent('bird-file',{cancelable:true,detail:{blob,name}})
 if(!window.dispatchEvent(offered))return
 directDownload(blob,name)
}
export const csv=rows=>'\uFEFF'+rows.map(row=>row.map(v=>{const x=String(v??'');return '"'+(/^[\r\n\t ]*[=+\-@]/.test(x)?"'":'')+x.replaceAll('"','""')+'"'}).join(',')).join('\r\n')
export function purchase(p){
 if(!p.items.length||p.items.some(i=>!i.material.trim()||!i.name.trim()||!i.place.trim()||!(i.qty>0&&i.w>0&&i.h>0)))throw Error('请先补齐物料、位置和规格')
 const ids=new Set(p.items.map(i=>i.code.trim().toUpperCase()))
 if(ids.size!==p.items.length||ids.has(''))throw Error('请核对物料编号')
 const data=csv([['布场采购单（待询价）',p.title,p.eventDate],['物料码','物料名','材质工艺','宽度毫米','高度或进深毫米','实物数量','点位号','位置','采购或租赁','供应商','到货日期','采购单价','备注'],
  ...p.items.map(i=>[i.code,i.name,i.material,i.w,i.h,i.qty,i.id,i.place,'待确认','','','',''])])
 download(data,fname(p.title)+' · 布场采购单.csv','text/csv;charset=utf-8')
}
export function quoteCSV(p){
 const s=source(p)
 return csv([[p.title,p.venue,p.eventDate,p.client,p.priced?'已核单价':'参考价，待核'],['点位号','物料码','物料名','画面文字','位置','材质','宽度毫米','高度毫米','数量','单位','面积㎡','未税单价','税率%','未税金额','税额','含税合计'],...p.items.map((i,j)=>{const v=s.quote[j];return [i.id,i.code,i.name,i.word,i.place,i.material,i.w,i.h,i.qty,i.unit,v.area,i.price,i.rate,v.net,v.tax,v.gross]}),['合计',...Array(12).fill(''),s.summary.net,s.summary.tax,s.summary.gross],['大写金额',s.summary.upper]])
}
let database
const db=()=>database||=new Promise((resolve,reject)=>{const open=indexedDB.open('fengniao-desk',1)
 open.onupgradeneeded=()=>open.result.createObjectStore('orders',{keyPath:'uid'})
 open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(Error('浏览器不允许保存，请先下载项目'))})
import {native,nativeStore} from './native'
async function run(action,k){
 if(native)return nativeStore(action,k)
 const conn=await db()
 return new Promise((ok,fail)=>{
 const tx=conn.transaction('orders',action==='getAll'||action==='get'?'readonly':'readwrite'),st=tx.objectStore('orders')
 const request=k===undefined?st[action]():st[action](k)
 tx.oncomplete=()=>ok(request.result);tx.onabort=tx.onerror=()=>fail(Error('保存失败，请先下载项目'))
 })
}
export const storage={getAll:()=>run('getAll').then(arr=>arr.sort((a,b)=>b.updated-a.updated)),set:p=>run('put',p),get:k=>run('get',k),remove:k=>run('delete',k)}
export const saveOrder=p=>download(JSON.stringify({version:2,order:p}),fname(p.title)+(p.practice?' · 验收演练':'')+'.fengniao','application/json')
export async function readProject(file){
 if(file.size>480*1024*1024)throw Error('项目过大，请先精简原图')
 let t
 try{t=JSON.parse(await file.text())}catch{throw Error('请选择下载的蜂鸟项目')}
 return normalize(t.order||t.project||t.p||t)
}
