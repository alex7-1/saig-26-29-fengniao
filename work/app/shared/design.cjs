'use strict'
const {calc,sumRows,audit,dec,labels}=require('./audit.cjs')
const themes={
 orbit:{name:'深蓝橘红',main:'#101D38',ink:'#101D38',paper:'#F4EFDF',sun:'#F45130',dark:'#101D38',shape:'orbit'},
 river:{name:'江岸朱红',main:'#D93821',ink:'#8B1D13',paper:'#FFF0D6',sun:'#F89C40',dark:'#281C16',shape:'river'},
 bloom:{name:'花市松绿',main:'#116044',ink:'#06382F',paper:'#FEF7D9',sun:'#FFCC3A',dark:'#122B22',shape:'bloom'},
 tide:{name:'靛青海报',main:'#143E94',ink:'#102450',paper:'#F8F3DE',sun:'#FFA457',dark:'#102450',shape:'river'},
 night:{name:'暮色鎏金',main:'#222529',ink:'#473F32',paper:'#FAF2DF',sun:'#E2B86B',dark:'#161714',shape:'arch'}
}
const catalog={
 main:['主背景','桁架绷布','㎡','145.00','6',8000,3600,650],
 welcome:['迎宾牌','哑光写真板','㎡','95.50','6',1200,2200,400],
 desk:['签到台','木作贴画','套','860','6',2400,1000,600],
 guide:['导向牌','铝塑板背胶','块','238.00','6',700,2000,380],
 photo:['合影墙','异形背板','㎡','169','6',3600,2400,600],
 poster:['展示板','双面写真板','㎡','109.90','6',1000,2100,450],
 flag:['道旗','双面旗布','面','135.00','6',600,1800,380],
 booth:['市集帐篷','帆布帐篷','套','380','6',2400,2400,2400],
 stage:['地台','木台铺毯','㎡','112.50','6',8000,1800,1800],
 flower:['花艺','混合花材','组','325','6',700,900,450],
 vinyl:['贴画','哑面背胶','㎡','85','6',600,300,30],
 paper:['印刷品','300克哑粉纸','张','3.20','6',210,297,100],
 card:['证卡','磨砂卡纸','张','2.50','6',90,54,60],
 custom:['其他物料','待定','㎡','0','6',1000,1000,300],
}
catalog.flag[2]='套'
const printable=k=>!['booth','stage','flower'].includes(k)
const clone=x=>JSON.parse(JSON.stringify(x))
const round=x=>Math.round(x),clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const key=n=>String(n).padStart(2,'0')
function item(kind,index,set={}){
  const [name,material,unit,price,rate,w,h,foot]=catalog[kind]||catalog.custom
  return {id:'P'+key(index),code:'HB-'+key(index),kind,name,material,unit,price,rate,w,h,foot,qty:1,place:name,word:name,x:1500,y:1500,rot:0,bleed:3,print:printable(kind),ink:0,art:null,ref:null,...set}
}
const common={width:16000,depth:20000,height:6000,guests:120,title:'江风有信',venue:'江畔红砖展厅',kind:'展览',eventDate:'2026-12-26',theme:'river',photo:'hall',floor:null,frame:[0,0,1,1],blocks:[],origin:'hall',original:null,items:[],scene:null,view:{base:63,span:44,center:50,zoom:1},sample:true,note:'',client:'',budget:'',layoutVersion:1}
function exhibition(){
  const p={...clone(common),brief:'汉口设计周开幕展。沿窗留出观展回路，提供签到、导览和合影，中央不摆座椅。',concept:'老厂房保留暖色的砖墙和黑色屋架。用朱红的江浪串起主展墙、签到台和导向牌，留白像一封展开的信。主画面正对入口，合影位借西窗的侧光。',route:'从南侧入口靠左签到，到东侧展板看作品。向北到主背景，再沿西窗回到合影区。入口右侧留作返程通道。',schedule:'提前一天放线、搭主墙和地台。开场前两小时完成展板和签到台，提前一小时试灯、核对动线。闭场后先收画面，再拆结构。',checks:'复核西侧玻璃窗的反光、主墙的配重及地面保护。疏散出口、临时用电和结构由场馆与施工负责人现场确认。'}
  p.items=[
    item('main',1,{place:'北侧主墙',word:p.title,x:8000,y:1340,bleed:10}),
    item('stage',2,{place:'主墙前方',word:'开幕地台',x:8000,y:2665}),
    item('desk',3,{place:'入口左侧',word:'签到',x:3420,y:16600}),
    item('welcome',4,{place:'签到台后',word:'欢迎入场',x:2640,y:14700,ink:1}),
    item('guide',5,{place:'入口右侧',word:'展区',x:12100,y:16900,ink:1}),
    item('photo',6,{place:'西侧窗边',word:'见字如面',x:2960,y:9240}),
    item('poster',7,{place:'东侧北段',word:'作品选刊',x:12900,y:6740,ink:1}),
    item('poster',8,{place:'东侧南段',word:'设计手记',x:13750,y:10800,ink:1})
  ]
  return p
}
function market(){
  const p={...clone(common),width:23000,depth:14000,height:5000,guests:80,kind:'市集',title:'巷里有集',venue:'梧桐里小广场',eventDate:'2027-01-02',theme:'bloom',photo:'court',origin:'court',view:{base:73,span:63,center:50,zoom:1},brief:'白天的街角花市，左右各三顶摊篷。让右后方拱门畅通，入口需要服务、指路和导览。',concept:'在老砖墙前支起奶白的帆布摊篷。大朵雏菊从主背景延伸至指示牌，深绿与黄白的层次在树荫下也能辨认。花卉与陶器沿两侧陈列。',route:'从南边进入，左手问询，依次逛西侧花摊和北侧合影墙。沿东侧陶器摊回游或从东北拱门离场。中间保留通道。',schedule:'前一天确认场地边界与天气。开市前三小时搭好摊篷，提前两小时装标牌与背板，提前一小时各摊陈列。收市先撤商品再拆篷。',checks:'现场确认东北拱门和梧桐根部的保护范围。由场地和施工负责人结合天气复核配重与结构，恶劣天气按场方方案停搭。'}
  p.items=[
    item('main',1,{place:'北侧砖墙',word:p.title,x:10600,y:1440,w:6000,h:3000,bleed:8}),
    item('desk',2,{place:'南口左侧',word:'服务台',x:6230,y:11600,w:2000,ink:2}),
    item('guide',3,{place:'南口右侧',word:'花市',x:15900,y:11800}),
    item('welcome',4,{place:'花摊入口',word:'逛花市',x:7000,y:9040,w:900,h:1800,ink:2}),
    ...Array.from({length:6},(_,i)=>item('booth',i+5,{place:(i<3?'西侧花摊':'东侧陶摊')+String(i%3+1),word:i<3?'花市':'手作',x:i<3?2900:20000,y:3950+(i%3)*2890,rot:90})),
    item('flag',11,{place:'西排摊前',word:'鲜花',x:4750,y:7660,qty:3}),
    item('flag',12,{place:'东排摊前',word:'手作',x:18250,y:6230,qty:3,ink:2}),
    item('flower',13,{place:'主墙前',word:'花篮',x:9200,y:2310,qty:4})
  ]
  p.blocks=[{x:18600,y:0,w:4100,h:2200,name:'拱门留空'}]
  return p
}
const sheetSpec=[
 ['活动名片','江风有信',90,54,3,'350克白卡',200,'card',0],['入场票','入场券',180,72,3,'250克哑粉纸',150,'paper',1],
 ['工作证','工作人员',86,125,3,'磨砂合成纸',25,'card',2],['邀请函','敬邀莅临',148,210,3,'300克米白纸',60,'paper',1],
 ['桌牌','嘉宾席',210,95,3,'350克白卡',12,'paper',0],['书签','见字如面',52,160,2,'400克卡纸',200,'card',0],
 ['方贴','江风有信',80,80,2,'哑面不干胶',300,'vinyl',2],['导览卡','观展指南',105,148,3,'250克铜版纸',160,'paper',0],
 ['小海报','开幕展',297,420,5,'180克哑粉纸',8,'poster',1],['入口横贴','签到处',420,120,5,'可移背胶',2,'vinyl',0]
]
function press(){
 const p=exhibition()
 p.origin='press';p.title='江风有信';p.venue='开幕展印务';p.brief='活动印刷品，逐件核对裁切和材质。'
 p.items=sheetSpec.map(([name,word,w,h,bleed,material,qty,kind,ink],i)=>item(kind,i+1,{name,word,w,h,bleed,material,qty,ink,code:'JF-'+key(i+1),x:1800+i%5*3000,y:i<5?5800:12000,place:i<5?'前台':'展区'}))
 p.items.forEach((v,j)=>v.master=j+1)
 return p
}
function catalogPrice(i){return {sku:i.code,name:i.name,unit:i.unit,price:String(i.price),rate:String(i.rate)}}
function source(p){
  const prices=p.items.map(catalogPrice)
  const points=p.items.map(i=>({id:i.id,sku:i.code,place:i.place,w:i.unit==='㎡'?String(i.w):'',h:i.unit==='㎡'?String(i.h):'',qty:String(i.qty)}))
  const materials=points.map(({place,...r})=>r),quote=materials.map((m,i)=>calc(m,prices[i])||{id:m.id,sku:m.sku,qty:m.qty,price:prices[i].price,rate:prices[i].rate,area:'',net:'',tax:'',gross:''})
  const summary=sumRows(quote)||{net:'',tax:'',gross:'',upper:''}
  return {version:1,title:p.title,points,prices,materials,quote,summary}
}
function report(p){
  const src=source(p)
  const data=p.original?{...src,materials:p.original.materials,quote:p.original.quote,summary:p.original.summary}:src
  return {src,data,...audit(data)}
}
function snapshot(p){const {materials,quote,summary}=source(p);return {materials,quote,summary}}
function challenge(p,rand=Math.random){
  const rec=snapshot(p)
  const choose=(arr)=>arr.splice(Math.floor(rand()*arr.length),1)[0]
  const pool=rec.quote.map((r,i)=>i)
  const moves=[['quote','price'],['quote','rate'],['materials','qty'],['quote','gross'],['quote','tax'],['quote','qty']]
  const cnt=Math.min(4,pool.length)
  for(let n=0;n<cnt;n++){
    const i=choose(pool)
    if(n===cnt-1){const table=rand()<.5?'materials':'quote';rec[table].splice(i,1);continue}
    const [table,f]=choose(moves),r=rec[table][i]
    r[f]=['price','gross','tax'].includes(f)?(Number(r[f])+(1+Math.floor(rand()*500))/100).toFixed(2):String(Number(r[f])+1+Math.floor(rand()*3))
  }
  rec.summary.upper=rec.summary.upper==='壹元整'?'贰元整':'壹元整'
  return rec
}
function footprint(i){
 let w=i.w,d=i.kind==='stage'?i.h:i.foot
 return i.rot===90?{w:d,d:w}:{w,d}
}
function rect(i){const {w,d}=footprint(i);return {x:i.x-w/2,y:i.y-d/2,w,h:d}}
// Location text can specify an actual facing, unlike a bare 0/90 footprint.
// Only estimate the straight-ahead clearance when the facing is unambiguous.
function frontSpace(p,i){
 if(!i||!i.print)return null
 const match=String(i.place).match(/(?:朝向?|面向|正对)正?([东西南北])(?![东西南北])/)
 if(!match)return null
 const face=match[1],horizontal='东西'.includes(face)
 if(horizontal!==(i.rot===90))return null
 const a=rect(i),x=horizontal?'x':'y',y=horizontal?'y':'x',w=horizontal?'w':'h',h=horizontal?'h':'w'
 const forward='东南'.includes(face)
 const edge=forward?a[x]+a[w]:a[x]
 let gap=forward?(horizontal?p.width:p.depth)-edge:edge,to=face+'侧边界'
 for(const other of p.items){
   if(other.id===i.id||other.kind==='stage')continue
   const b=rect(other)
   if(b[y]>=a[y]+a[h]||a[y]>=b[y]+b[h])continue
   const diff=forward?b[x]-edge:edge-b[x]-b[w]
   if(diff>=0&&diff<gap){gap=diff;to=other.id}
 }
 return {id:i.id,face,gap,to,close:gap>=0&&gap<Math.min(1000,i.h*.6)}
}
const overlaps=(a,b,gap=0)=>a.x+a.w+gap>b.x&&a.x<b.x+b.w+gap&&a.y+a.h+gap>b.y&&a.y<b.y+b.h+gap
function layoutIssues(p){
 const errs=[]
 const mark=(a,hint)=>errs.push({id:a.id,hint})
 for(const [idx,i] of p.items.entries()){
   const r=rect(i)
   if(r.x<0||r.y<0||r.x+r.w>p.width||r.y+r.h>p.depth)mark(i,'超出场地')
   if(i.kind!=='stage'&&i.h>p.height)mark(i,'高于净空')
   for(const b of p.blocks)if(overlaps(r,b))mark(i,'占用'+b.name)
   for(let j=0;j<idx;j++)if(overlaps(r,rect(p.items[j])))mark(i,'与 '+p.items[j].id+' 重叠')
 }
 return errs
}
function place(p,i,others=p.items){
 const {w,d}=footprint(i)
 const limit=(v,w,m)=>round(clamp(v,w/2+1,m-w/2-1))
 const ox=limit(i.x,w,p.width),oy=limit(i.y,d,p.depth)
 const avoid=others.filter(j=>j!==i).map(rect).concat(p.blocks)
 const step=Math.max(150,Math.ceil(Math.min(p.width,p.depth)/80))
 const max=Math.min(200,Math.ceil(Math.max(p.width,p.depth)/step))
 for(let a=0;a<=max;a++){
   for(let b=-a;b<=a;b++){
    for(const [dx,dy] of [[b,-a],[b,a],[-a,b],[a,b]]){
      const x=limit(ox+dx*step,w,p.width),y=limit(oy+dy*step,d,p.depth)
      const r=rect({...i,x,y})
      if(!avoid.some(v=>overlaps(r,v,60)))return {...i,x,y}
    }
   }
 }
 return {...i,x:ox,y:oy}
}
function updateSpec(p,fields){
 let next={...p,...fields}
 if(p.width!==next.width||p.depth!==next.depth){
  next.items=p.items.map(i=>({...i,x:round(i.x*next.width/p.width),y:round(i.y*next.depth/p.depth)}))
  next.blocks=p.blocks.map(b=>({...b,x:round(b.x*next.width/p.width),y:round(b.y*next.depth/p.depth)}))
 }
 if(p.title!==next.title)next.items=next.items.map(i=>i.word===p.title?{...i,word:next.title}:i)
 return next
}
function propose(meta,creative=null){
 const outdoor=meta.kind==='市集'||meta.kind==='户外'||/市集|花市|摊篷/.test(meta.brief)
 let seed=creative?meta:outdoor?market():exhibition()
 let p={...seed,...meta,items:[],blocks:meta.blocks||[],origin:'new',sample:false,scene:null,original:null,view:meta.view||seed.view}
 const w=p.width,d=p.depth
 const stock=creative?[]:seed.items.map(i=>({...i,x:round(i.x*w/seed.width),y:round(i.y*d/seed.depth)}))
 if(!creative){
   const text=String(p.brief||'')
   if(/不[要设用做摆放]*(合影|打卡墙)/.test(text))stock.splice(stock.findIndex(i=>i.kind==='photo'),stock.some(i=>i.kind==='photo')?1:0)
   if(/论坛|发布会|会议|年会/.test(p.kind+text))for(let i of stock)if(i.kind==='poster') {i.name='议程板';i.word='活动议程'}
   if(/婚礼|宴会|晚宴/.test(p.kind+text))for(let i of stock)if(i.kind==='poster'){i.name='席位图';i.word='席位安排'}
   if(/茶歇|茶点|餐饮/.test(text))stock.push(item('desk',stock.length+1,{name:'茶歇台',place:'东侧茶歇',x:round(w*.8),y:round(d*.5),word:'茶歇'}))
   const m=text.match(/(?:主背景|主墙|主画面|主背板)[^\d]{0,5}(\d+(?:\.\d+)?)\s*(米|m|毫米|mm)?\s*[xX×*乘]\s*(\d+(?:\.\d+)?)\s*(米|毫米|mm|m)?/)
   if(m){const k=['mm','毫米'].includes(m[4]||m[2])||+m[1]>100?1:1000;stock[0].w=round(+m[1]*k);stock[0].h=round(+m[3]*k)}
   const flow=outdoor?'两侧分排陈列，右侧留作回游通道。':'中央留出完整的视线，侧面安排停留与交流。'
   p.concept='「'+p.title+'」以'+themes[p.theme].name+'为主色，'+(meta.guests||p.guests)+' 人按分区进场。主背景正对入口，导向牌与台面采用同一套图案。'+flow
   const dir=stock.filter(i=>['desk','guide','photo','main','poster','booth'].includes(i.kind)).sort((a,b)=>b.y-a.y)
   p.route='从南侧进入，依次经过'+[...new Set(dir.map(i=>i.name))].join('、')+'。返程沿场地边缘，避免在入口停留。'
   p.checks='进场前复测场地边界、净高和出入口，确认摆位与现场通道。'+(outdoor?'现场核对风雨预案及临时结构的固定方式。':'由场地方确认结构、地面保护和用电条件。')
   p.schedule=outdoor?seed.schedule:'提前一天核准画面和到场顺序。开场前四小时搭主背景，两小时前布置其余点位，最后一小时巡检、试灯。闭场后按相反顺序撤场。'
   for(let i of stock)if(i.kind==='main')i.word=p.title
 }else{
   for(const k of ['concept','route','schedule','checks'])p[k]=creative[k]
   stock.splice(0,stock.length,...creative.items.map((o,j)=>{
     const kind=Object.hasOwn(catalog,o.kind)?o.kind:'custom'
     const [defaultName,material,unit,price,rate,ow,oh,of]=catalog[kind]
     const str=s=>String(s||'').trim()
     const frac=v=>Number.isFinite(+v)?+v:.5
     return item(kind,j+1,{x:round(frac(o.x)*w),y:round(frac(o.y)*d),name:str(o.name)||defaultName,word:str(o.line)||str(kind==='main'?p.title:o.name)||defaultName,place:str(o.place)||defaultName,
       ...(codeRX.test(str(o.code))&&creative.items.filter(a=>str(a.code).toUpperCase()===str(o.code).toUpperCase()).length===1?{code:str(o.code)}:{}),
       material:str(o.material)||material,pendingPrice:kind==='custom'||!!str(o.material)&&str(o.material)!==material,
       bleed:+o.bleed>=1&&+o.bleed<=50?+o.bleed:3,w:round(+o.w||ow),h:round(+o.h||oh),foot:round(+o.foot||of),qty:round(+o.qty||1),rot:+o.rot===90?90:0,ink:j%3})
   }))
 }
 for(let [j,i] of stock.entries()){
  if(creative){
    if([i.w,i.h,i.foot].some(n=>n<1||n>30000)||i.qty<1||i.qty>999999)throw Error('方案中有物料超出可制作范围，请注明制作尺寸后重试')
    p.items.push(place(p,i))
    continue
  }
  const normal={...i,id:'P'+key(j+1),code:'HB-'+key(j+1),w:Math.min(i.w,round(w*(i.kind==='main'||i.kind==='stage'?.65:.35))),h:Math.min(i.h,p.height-100),foot:Math.min(i.foot,round(d*.25))}
  if(!creative&&/主背景|主墙|主画面|主背板/.test(p.brief)&&i.kind==='main'){normal.w=i.w;normal.h=i.h}
  if(normal.kind==='stage')normal.h=Math.min(normal.h,round(d*.22))
  p.items.push(place(p,normal))
 }
 if(!p.items.length&&creative)throw Error('没有收到点位，请重新生成')
 return p
}
function freshItem(p,kind='guide'){
 const used=new Set(p.items.flatMap(o=>[o.id,o.code]))
 let i=1
 while(used.has('P'+key(i))||used.has('HB-'+key(i)))i++
 return place(p,item(kind,i,{x:round(p.width*.25),y:round(p.depth*.4)}))
}
const codeRX=/^(?!\.)(?!CON$|PRN$|AUX$|NUL$|COM\d$|LPT\d$)[A-Z0-9_\-\u4e00-\u9fff]{1,20}$/i
function problems(p){
 const errors=[],ids=new Set(),codes=new Set()
 if(!p.title?.trim()||!p.venue?.trim())errors.push('请填写活动名和场地')
 if(!p.items.length)errors.push('请先添加点位')
 for(const i of p.items){
  if(!codeRX.test(i.code)||!codeRX.test(i.id))errors.push(i.id+' 编号无效')
  if(ids.has(i.id.toLowerCase())||codes.has(i.code.toLowerCase()))errors.push(i.id+' 编号重复')
  codes.add(i.code.toLowerCase());ids.add(i.id.toLowerCase())
  if(!i.material.trim()||!i.name.trim()||!i.place.trim())errors.push(i.id+' 请补全位置、物料和材质')
  if([i.w,i.h,i.qty,i.foot].some(n=>!Number.isInteger(n)||n<=0)||i.w>30000||i.h>30000)errors.push(i.id+' 尺寸或数量有误')
  if(i.print&&(!Number.isFinite(i.bleed)||i.bleed<1||i.bleed>50))errors.push(i.id+' 出血应为 1 至 50 毫米')
 }
 return [...new Set(errors)]
}
function printCheck(i){
 if(!i.print)return {status:'skip',msg:'免印',dpi:null}
 if(i.needsFile&&!i.art)return {status:'missing',msg:'缺少稿件',dpi:null,loss:0}
 let dpi=null,loss=0
 if(i.art){
  const a=i.art
  const w=i.w+2*i.bleed,h=i.h+2*i.bleed
  dpi=a.vector?null:Math.floor(Math.min(a.width/w,a.height/h)*25.4+.00001)
  loss=1-Math.min(a.width*h/(a.height*w),a.height*w/(a.width*h))
  if(dpi!==null&&dpi<minDpi(i))return {status:'bad',msg:'清晰度低',dpi,loss}
  if(loss>.045&&!i.art.approved)return {status:'crop',msg:'确认裁边',dpi,loss}
 }
 return {status:'ok',msg:'可出件',dpi,loss}
}
function minDpi(i){return Math.max(i.w,i.h)>1800?72:Math.max(i.w,i.h)>500?150:300}
function appearance(p,i){return [p.title,p.theme,p.eventDate,i.code,i.kind,i.word,i.name,i.ink,i.w,i.h,i.master,i.art?.id,i.art?.cx,i.art?.cy]}
function specification(p,i){return [i.id,i.place,i.x,i.y,i.rot,i.qty,i.material,i.foot,...appearance(p,i)]}
function signature(p,i){return JSON.stringify([i.ref?.id||p.scene?.id,...specification(p,i)])}
function visualKey(p){return JSON.stringify([p.venue,p.width,p.height,p.depth,p.photo,p.kind,p.view,p.items.map(i=>specification(p,i))])}
function currency(v){return v!=null&&v!==''?Number(v).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'}
function padMm(v){return +(v/1000).toFixed(3)}
function ts(t){return new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'})}
function fitCrop(i){
 const a=i.art;if(!a)return [0,0,1,1]
 const rw=(i.w+2*i.bleed)/(i.h+2*i.bleed),rr=a.width/a.height
 let x=0,y=0,w=1,h=1
 if(rr>rw){w=rw/rr;x=(1-w)*(a.cx??.5)}else {h=rr/rw;y=(1-h)*(a.cy??.5)}
 return [x,y,w,h]
}
module.exports={themes,catalog,printable,item,exhibition,market,press,clone,key,source,snapshot,report,challenge,footprint,rect,frontSpace,layoutIssues,place,updateSpec,propose,freshItem,codeRX,problems,printCheck,minDpi,appearance,signature,visualKey,currency,padMm,ts,fitCrop,clamp,sheetSpec}
