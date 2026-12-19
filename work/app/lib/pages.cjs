'use strict'
const {sheet,fresh,flow}=require('./drawing.cjs')
const {render,originBytes,label}=require('./media.cjs')
const {themes,report,problems,currency,layoutIssues,rect,padMm,ts}=require('../shared/design.cjs')
const {zipSync}=require('fflate')
const {csv}=require('./press.cjs')
const ink='#201F1D',muted='#625F58',rule='#CFCBC2',paper='#F6F5F0',red='#CF331B'
function brand(g,x,y,w,c){
 const part=ps=>g.poly(ps.map(([a,b])=>[x+a*w,y+b*w]),c)
 part([[.01,.04],[.58,.27],[.51,.60]])
 part([[.01,.34],[.39,.53],[.31,.72]])
 part([[.64,.26],[.77,.24],[.99,.32],[.77,.35],[.44,.81],[.22,.96],[.44,.55],[.54,.65]])
}
function frame(book,p,title,n,max,sub=''){
 const g=sheet(book,297,210)
 const color=themes[p.theme].main
 brand(g,13,9,10,color)
 g.text(p.title,26,16.3,4.3,ink,'left',119)
 g.text(p.venue,209,16.3,3.55,muted,'right',60)
 g.text(p.eventDate||'日期待定',283,16.3,3.55,muted,'right',70)
 g.line(14,22,283,22,ink,.38)
 g.text(title,14,36.8,8.5,ink,'left',172)
 g.text(sub,283,36,3.9,muted,'right',112)
 g.line(14,193.5,283,193.5,rule,.2)
 g.text(p.sample?'虚构项目   /   示例数据':p.drill?'模拟订单   /   场景为示意，金额为测算':'项目文件',14,201.1,3.15,muted)
 g.text(String(n).padStart(2,'0')+'    /    '+String(max).padStart(2,'0'),283,201.1,3.25,muted,'right')
 return g
}
async function photograph(g,buf,x,y,w,h,tint='#ECEAE2'){
 const b=await g.book.doc.embedJpg(buf),k=Math.min(w/b.width,h/b.height)
 const ww=b.width*k,hh=b.height*k
 g.rect(x,y,w,h,tint);g.image(b,x+(w-ww)*.5,y+(h-hh)*.5,ww,hh)
}
function linesFor(book,val,width,size) {
 const raw=String(val??'').replace(/[\u0000-\u001f]/g,' ')
 if(book.font.widthOfTextAtSize(raw,size*.9)<=width-4.1)return [raw]
 const lines=[]
 let s='',w=0
 for(const c of raw){
  const cw=book.font.widthOfTextAtSize(c,size)
  if(w+cw>width-4.1&&s){lines.push(s);s='';w=0}
  w+=cw;s+=c
 }
 return [...lines,s]
}
const heightFor=(cells,ht,font)=>ht+(Math.max(1,...cells.map(c=>c.length))-1)*font*1.35
function byHeight(book,items,fields,widths,ht,room,font=3.35){
 const heights=items.map(i=>heightFor(fields(i).map((v,j)=>linesFor(book,v,widths[j],font)),ht,font))
 const groups=[]
 for(let i=0;i<items.length;){
  let j=i,sum=0
  while(j<items.length&&sum+heights[j]<=room+.001)sum+=heights[j++]
  if(j===i)fail('有单条文字过长，请缩短后再导出')
  if(j<items.length&&j-i>4&&items.length-j<4){
   let last=heights.slice(j).reduce((a,b)=>a+b,0)
   while(j-i>4&&sum>last+heights[j-1]&&last+heights[j-1]<room){j--;sum-=heights[j];last+=heights[j]}
  }
  groups.push(items.slice(i,j));i=j
 }
 return groups
}
function table(g,heads,rows,widths,{x=14,y=44,ht=8.5,numbers=[],font=3.35,hfont=3.06,code=true,colors=[],wrap=false}={}){
 const sum=widths.reduce((a,b)=>a+b,0)
 g.rect(x,y,sum,ht,ink)
 let yy=y
 function row(vals,j){
   const cells=vals.map((v,k)=>wrap&&j?linesFor(g.book,v,widths[k],font):[String(v??'')])
   const height=heightFor(cells,ht,font)
   if(j%2===0&&j)g.rect(x,yy,sum,height,paper)
   let left=x
   for(const [k,lines] of cells.entries()){
    const right=numbers.includes(k),w=widths[k]
    const c=j===0?'#FFFFFF':colors[j-1]?.[k]||(k===0&&code?muted:ink)
    for(const [n,line] of lines.entries())g.text(line,left+(right?w-2.3:2.3),yy+height*.5+(j?font:hfont)*.37+(n-(lines.length-1)/2)*font*1.35,j?font:hfont,c,right?'right':'left',w-4.1)
    left+=w
   }
   yy+=height
   if(j)g.line(x,yy,x+sum,yy,rule,.14)
 }
 row(heads,0);rows.forEach((v,j)=>row(v,j+1))
 return yy
}
const planWidths=[16,31,17,17,33,12],bomWidths=[19,33,47,38,43,53,17,19],quoteWidths=[18,26,40,15,34,27,17,31,28,33],siteWidths=[20,38,35,27,21,35,93]
const planRow=i=>[i.id,i.place,i.x,i.y,i.w+' × '+i.h,i.rot+'°']
const bomRow=i=>[i.id,i.code,i.place,i.name,i.w+' × '+i.h,i.material,i.qty,i.print?'印制':'搭建']
function batches(a,n){const out=[];for(let i=0;i<a.length;i+=n)out.push(a.slice(i,i+n));return out}
function fail(msg){throw Object.assign(Error(msg),{status:422})}
function coordinates(p){
 return csv([['点位编号','物料编号','位置','物料名称','中心横距mm','中心纵距mm','宽mm','高mm','占地深mm','转角','材质','数量'],...p.items.map(i=>[i.id,i.code,i.place,i.name,i.x,i.y,i.w,i.h,i.kind==='stage'?i.h:i.foot,i.rot,i.material,i.qty])])
}
function priceCsv(p){
 return csv([['物料编号','物料名称','材质','单位','未税单价','税率%'],...p.items.map(i=>[i.code,i.name,i.material,i.unit,i.price,i.rate])])
}
function quoteCsv(p,original=false){
 const r=report(p),q=original?r.data:r.src
 const columns=['点位编号','物料编号','总面积㎡','数量','未税单价','税率%','未税金额','税额','含税金额']
 return csv([columns,...q.quote.map(t=>[t.id,t.sku,t.area,t.qty,t.price,t.rate,t.net,t.tax,t.gross]),['合计','','','','','',q.summary.net,q.summary.tax,q.summary.gross],['大写金额',q.summary.upper]])
}
async function planBoard(g,p,assets,group,start){
 const accent=themes[p.theme].main
 const ry=47,left=20,bw=122,bh=125
 const k=Math.min(bw/p.width,bh/p.depth)
 const w=p.width*k,h=p.depth*k
 const x=left+(bw-w)/2,y=ry+(bh-h)/2+4
 g.rect(14,43,134,143,'#F7F6F2')
 if(p.floor){
   const im=await g.book.doc.embedJpg(assets.preview(p.floor))
   const [u,v,a,b]=p.frame
   const {pushGraphicsState,popGraphicsState,rectangle,clip,endPath}=require('pdf-lib')
   g.page.pushOperators(pushGraphicsState(),rectangle(x*g.s,g.H-(y+h)*g.s,w*g.s,h*g.s),clip(),endPath())
   g.image(im,x-u*w/a,y-v*h/b,w/a,h/b);g.page.pushOperators(popGraphicsState())
 }
 if(!p.floor){
   g.rect(x,y,w,h,'#FFFFFF')
   const inc=Math.max(1000,Math.ceil(Math.max(p.width,p.depth)/40000)*1000)
   for(let j=inc;j<p.width;j+=inc)g.line(x+j*k,y,x+j*k,y+h,'#E3E1DA',.13)
   for(let j=inc;j<p.depth;j+=inc)g.line(x,y+j*k,x+w,y+j*k,'#E3E1DA',.13)
 }
 for(const [x1,y1,x2,y2] of [[0,0,w,0],[0,0,0,h],[w,0,w,h],[0,h,.415*w,h],[.585*w,h,w,h]])g.line(x+x1,y+y1,x+x2,y+y2,ink,.56)
 g.text(padMm(p.width)+' 米',x+w/2,y-1.6,2.85,muted,'center',33)
 g.text(padMm(p.depth)+' 米',x+w/2,y+h+4.8,2.6,muted,'center',28)
 g.text('北',140,49,2.7,muted)
 for(const b of p.blocks){g.rect(x+b.x*k,y+b.y*k,b.w*k,b.h*k,'#E1DED5');g.text(b.name,x+(b.x+b.w/2)*k,y+(b.y+b.h/2)*k+1,2.6,muted,'center',b.w*k*.88)}
 const boxes=[],chosen=new Set(group.map(i=>i.id))
 for(const item of p.items){
   const a=rect(item),cx=x+item.x*k,cy=y+item.y*k
   g.rect(x+a.x*k,y+a.y*k,a.w*k,a.h*k,chosen.has(item.id)?accent:'#C4BFB7')
   if(!chosen.has(item.id))continue
   const labelW=Math.max(9,Math.min(19,item.id.length*1.95+2))
   let ux=cx,uy=cy,found=false
   for(const radius of [0,5,8,11,14,18,23,29,34,40,44]){
     for(let theta=0;theta<Math.PI*2;theta+=Math.PI/8){
       ux=Math.min(146-labelW*.5,Math.max(16+labelW*.5,cx+Math.sin(theta)*radius))
       uy=Math.min(173,Math.max(53,cy+Math.cos(theta)*radius))
       if(!boxes.some(b=>Math.abs(ux-b.x)<(b.w+labelW)/2+1&&Math.abs(uy-b.y)<6.6)){found=true;break}
     }
     if(found)break
   }
   boxes.push({x:ux,y:uy,w:labelW})
   if(Math.hypot(ux-cx,uy-cy)>3)g.line(ux,uy,cx,cy,ink,.26)
   g.rect(ux-labelW/2,uy-2.56,labelW,5.12,ink)
   g.text(item.id,ux,uy+.97,2.55,'#FFFFFF','center',labelW-1.2)
 }
 g.text('入口朝南      /      横距自左，纵距自上',81,183,2.85,muted,'center')
 table(g,['点位','位置','横距','纵距','宽 × 高','转角'],group.map(planRow),planWidths,{x:157,y:44,ht:8.7,numbers:[2,3,4,5],font:3.26,wrap:true})
 g.text('坐标取占地中心，单位为毫米。地台按宽 × 深。',157,178,3.05,muted)
 g.text('色块为占地，黑签为点位编号。最终以现场复尺为准。',157,184,3.05,muted)
}
async function cover(g,p,assets,hero){
 const accent=themes[p.theme].main
 await photograph(g,hero,14,44,154,87)
 g.text('场地',14,144,3.7,muted);g.text(p.venue,14,154,5.2,ink,'left',85)
 g.text('预计到场',110,144,3.7,muted);g.text(p.guests+' 人',110,154,5.2,ink)
 g.line(14,160,168,160,rule,.18)
 g.text('宽 '+padMm(p.width)+' 米      进深 '+padMm(p.depth)+' 米      净高 '+padMm(p.height)+' 米',14,170,4,ink,'left',153)
 if(p.brief)flow(g,p.brief,14,179,153,3.3,5,muted,2)
 const parts=[['设计思路',p.concept],['到场路线',p.route],['搭建安排',p.schedule],['现场复核',p.checks]]
 for(const [j,[name,s]] of parts.entries()){
   const y=48+j*36.2
   g.text(name,178,y,4.42,accent);g.line(200,y-1.4,283,y-1.4,rule,.23)
   flow(g,s,178,y+7,105,3.55,5.35,ink,5)
 }
}
function detailedCopy(book,p,add){
 const paragraphs=[['活动需求',p.brief],['设计思路',p.concept],['到场路线',p.route],['搭建安排',p.schedule],['现场复核',p.checks]]
 function lines(text,width,size){
   let a=[],s='',x=0
   for(const c of String(text||'').replaceAll('\r','')){
     const w=c==='\n'?0:book.font.widthOfTextAtSize(c,size)
     if(c==='\n'||x+w>width){a.push(s);s='';x=0}
     if(c!=='\n'){s+=c;x+=w}
   }
   if(s)a.push(s)
   return a
 }
 if(!paragraphs.some(([,s],j)=>lines(s,j?105:153,j?3.55:3.3).length>(j?5:2)))return
 let columns=[[]],col=columns[0]
 for(const [name,value] of paragraphs){
   if(!value)continue
   const rows=lines(value,124,3.8)
   let first=true
   while(rows.length){
     if(col.length>17){col=[];columns.push(col)}
     col.push({title:first?name:name+'（续）'})
     first=false
     for(const line of rows.splice(0,21-col.length))col.push({line})
     col.push({})
   }
 }
 for(const [index,pair] of batches(columns,2).entries())add('proposal','方案详述','活动执行    /    '+(index+1),g=>{
   for(const [c,lines] of pair.entries()){
     let x=14+c*139
     for(const [l,obj] of lines.entries()){
       const y=49+l*6.53
       if(obj.title)g.text(obj.title,x,y,4.4,themes[p.theme].main)
       else if(obj.line)g.text(obj.line,x,y,3.8,ink,'left',125)
     }
   }
 })
}
async function proposal(p,assets,section='all',index=null){
 const issues=problems(p)
 if(issues.length)fail(issues[0])
 const validation=layoutIssues(p)
 if(['all','proposal','plan'].includes(section)&&validation.length)fail(validation[0].id+' '+validation[0].hint)
 const r=report(p)
 if(!r.usable&&['all','quote'].includes(section))fail('请核对价格和点位')
 if(['all','quote'].includes(section)&&p.items.some(i=>i.pendingPrice))fail('有物料未确认价格，请先保存价格表')
 const book=await fresh(p.title+' · 项目方案')
 const pg=[]
 const add=(part,name,sub,draw)=>{if(section==='all'||section===part)pg.push({part,name,sub,draw})}
 let effect
 const hero=async()=>effect||(effect=await render(p,assets))
 add('proposal','活动布置方案',p.kind+'   /   '+p.items.length+' 个点位',async g=>cover(g,p,assets,await hero()))
 if(['all','proposal'].includes(section))detailedCopy(book,p,add)
 if(pg.some(page=>page.name==='方案详述'))pg[0].sub+='    /    全文见下页'
 for(const group of byHeight(book,p.items,planRow,planWidths,8.7,117,3.26)){
  add('plan','布置点位图',padMm(p.width)+' × '+padMm(p.depth)+' 米     /     '+group[0].id+' – '+group.at(-1).id,g=>planBoard(g,p,assets,group))
 }
 add('effect','现场效果示意','主视角    /    从入口望向主背景',async g=>photograph(g,await hero(),14,43,269,145,'#EEECE6'))
 const withArt=p.items.filter(i=>i.print&&i.art)
 for(const group of batches(withArt,10)){
  add('artwork','画稿一览','按物料编号核对    /    出血及裁线见印刷文件',async g=>{
    for(const [j,i] of group.entries()){
      const x=14+(j%5)*54.7,y=44+Math.floor(j/5)*73
      await photograph(g,assets.preview(i.art.id),x,y,50,53,'#F1F1EE')
      g.text(i.code+'   '+i.name,x,y+59,3.21,ink,'left',50)
      g.text(i.w+' × '+i.h+' 毫米',x,y+64,2.88,muted,'left',50)
    }
    g.text('画面为原稿缩览，施工位置以点位图为准。',14,188,3,muted)
  })
 }
 for(const group of byHeight(book,p.items,bomRow,bomWidths,8.55,123)){
  add('bom','物料清单',p.items.length+' 个点位    /    尺寸单位为毫米',g=>{
   table(g,['点位','编号','位置','物料','宽 × 高','材质','数量','工序'],group.map(bomRow),bomWidths,{numbers:[4,6],ht:8.55,wrap:true})
   g.text('地台按宽 × 深。重复品按一处交接，数量见各行。',14,187,3.3,muted)
  })
 }
 const quoteRow=i=>{
   const a=r.src.quote[p.items.indexOf(i)]
   return [i.id,i.code,i.name,a.qty,i.unit==='㎡'?a.area+' ㎡':a.qty+' '+i.unit,currency(a.price),a.rate+'%',currency(a.net),currency(a.tax),currency(a.gross)]
 }
 const sets=section==='all'||section==='quote'?byHeight(book,p.items,quoteRow,quoteWidths,8.6,97):[]
 for(const [j,group] of sets.entries()){
   add('quote','项目报价单',p.client?('致  '+p.client):'人民币    /    单价未税',g=>{
    table(g,['点位','编号','物料','数量','计费用量','单价','税率','未税金额','税额','含税金额'],group.map(quoteRow),quoteWidths,{numbers:[3,4,5,6,7,8,9],ht:8.6,wrap:true})
    if(j===sets.length-1){
      let s=r.src.summary
      g.line(14,155,283,155,ink,.45)
      g.text('人民币大写',14,164,3.48,muted)
      g.text(s.upper,14,175,5.04,ink,'left',138)
      g.text('未税合计   '+currency(s.net)+'     税额   '+currency(s.tax),283,164,3.62,muted,'right',118)
      g.text('价税合计    ¥ '+currency(s.gross),283,176,6.1,themes[p.theme].main,'right',118)
    }
    if(p.note)g.text(p.note,14,182.4,3.15,muted,'left',266)
    g.text('按每行未税金额、税额分别四舍五入到分后汇总。报价仅含表列项目。',14,188,3.08,muted,'left',266)
   })
 }
 if(!pg.length)fail('找不到这份文件')
 if(index)index.push(...pg.map(u=>u.part))
 for(const [j,row] of pg.entries())await row.draw(frame(book,p,row.name,j+1,pg.length,row.sub))
 return Buffer.from(await book.doc.save())
}
async function exportPlan(p,assets){
 const index=[],pdf=await proposal(p,assets,'all',index)
 const {PDFDocument}=require('pdf-lib')
 const src=await PDFDocument.load(pdf)
 const files={'客户方案.pdf':pdf,'效果示意.jpg':await render(p,assets),'点位尺寸.csv':coordinates(p),'物料报价.csv':quoteCsv(p)}
 for(const [title,parts] of [['布置与点位',['proposal','plan']],['物料清单',['bom']],['项目报价',['quote']]]){
   const out=await PDFDocument.create()
   for(const page of await out.copyPages(src,index.flatMap((part,i)=>parts.includes(part)?[i]:[])))out.addPage(page)
   files[title+'.pdf']=await out.save()
 }
 return Buffer.from(zipSync(files,{level:1}))
}
const states={unseen:'未打卡',done:'已完成',pending:'待复核',wrong:'不符',missing:'缺项'}
const stColors={unseen:muted,done:'#126948',pending:'#895400',wrong:red,missing:muted}
function progressCsv(p,latest){
 return csv([['点位编号','位置','物料编号','物料名称','计划数量','填报数量','状态','打卡时间（北京时间）','复核说明'],...p.items.map(i=>{const r=latest[i.id]
 return [i.id,i.place,i.code,i.name,i.qty,r?.count??0,states[r?.status||'unseen'],r?.at?new Date(r.at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):'',r?.note||r?.reason||'未打卡']})])
}
async function progress(p,latest){
 const book=await fresh(p.title+' · 现场进度')
 const siteRow=i=>{
   const ev=latest[i.id],state=ev?.status||'unseen'
   return [i.id,i.place,i.name,(ev?.count??0)+' / '+i.qty,states[state],ev?ts(ev.at):'—',ev?.note||ev?.reason||'未打卡']
 }
 const chunks=byHeight(book,p.items,siteRow,siteWidths,9.2,123)
 const stats=Object.keys(states).map(k=>states[k]+' '+p.items.filter(i=>(latest[i.id]?.status||'unseen')===k).length).join('     ')
 for(const [idx,grp] of chunks.entries()){
  const g=frame(book,p,p.drill?'现场进度表 · 模拟验收':'现场进度表',idx+1,chunks.length,stats)
  const cls=grp.map(i=>({4:stColors[latest[i.id]?.status||'unseen']}))
  table(g,['点位','位置','物料','填报 / 计划','状态','打卡时间','核对记录'],grp.map(siteRow),siteWidths,{numbers:[3],colors:cls,ht:9.2,wrap:true})
  g.text('截至 '+new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+'（北京时间）   /   内部使用，照片留在项目中。',14,187,3.22,muted)
 }
 return Buffer.from(await book.doc.save())
}
async function diffDoc(p){
 const r=report(p),a=r.issues.length?r.issues:[{id:'—',table:'summary',title:'未发现差异',got:'—',want:'—'}]
 const groups=batches(a,12),book=await fresh(p.title+' · 差异核对')
 const map={summary:'合计',materials:'物料单',quote:'原报价',points:'点位',prices:'价格表'}
 for(const [k,part] of groups.entries()){
  const g=frame(book,p,'报价核对表',k+1,groups.length,'需核对 '+r.primary.length+'    /    关联 '+r.related.length)
  table(g,['点位','来源','差异','原填','应填或建议'],part.map(v=>[v.id==='total'?'合计':v.id,map[v.table],v.title+(v.related?'（关联）':''),v.got,v.want]),[21,26,65,75,82],{ht:9})
  g.text('应报合计     ¥ '+currency(r.reference?.gross)+'      /      原报明细     ¥ '+currency(r.quoted?.gross)+'     /     原报表尾     ¥ '+currency(r.data.summary.gross),14,174,4.07,ink,'left',268)
  g.text('依据点位和价格表计算。先处理原填差异，再复查关联的行金额和表尾。',14,185,3.36,muted)
 }
 return Buffer.from(await book.doc.save())
}
module.exports={proposal,exportPlan,progress,progressCsv,quoteCsv,coordinates,priceCsv,diffDoc,states}
