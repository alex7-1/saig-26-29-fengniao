import {startPdf,sheet} from './pdf'
import {pal,source,cash,key,faceOf,halls,quoteErrors} from './model'
import {story,dayOf,roomSize,signed,lineLimit,chunk,number,nicePos,routeItems} from './story'
import {emblem,breakAt} from './art.jsx'
import {drawGraphic} from './symbols'
import {defer} from './canvas'
import {layoutIssues} from '../shared/design.cjs'
export function paragraph(g,text,{x,y,w,sz=3.45,color='#273043',max=4,step=sz*1.6,weight=500}){
 const lines=[],t=String(text||'').trim(),min=sz*.89
 const build=(s)=>{
  const rows=[];let line=''
  for(const c of Array.from(t)){
   if(c==='\n'||g.book.measure(line+c)*s>w&&line&&!/[。、，：；）〉！？”]/.test(c)){if(line)rows.push(line);line=''}
   if(c!=='\n')line+=c
  }
  if(line)rows.push(line)
  return rows
 }
 let size=sz,rows=build(sz)
 if(rows.length>max){size=min;rows=build(size)}
 if(rows.length>max){rows=rows.slice(0,max);rows[max-1]=lineLimit(rows[max-1]+'……',Math.max(3,Array.from(rows[max-1]).length-1))}
 rows.forEach((v,j)=>g.text(v,x,y+j*step,size,color,'left',w,weight));return rows.length*step
}
const unitPrice=v=>Number(v).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:4})
function badge(g,p,x,y,r,bg,fg){
 const [,,,,,type]=pal(p)
 for(const i of emblem(type,x,y,r,bg,fg)){
  if(i.kind==='ring')g.circle(i.cx,i.cy,i.r,i.stroke)
  else if(i.kind==='path')g.path(i.d,0,0,i.stroke,i.strokeWidth,i.fill)
  else g.circle(i.cx,i.cy,i.r,i.fill)
 }
}
export const quoteOK=p=>{const problems=quoteErrors(p);if(problems.length)throw Error(problems[0])}
async function composeBook(p,r,{includePrice=true,mode='book'}={}){
 const [theme,main,cream,accent,dark,shape]=pal(p)
 const paper='#faf8f2',rule='#d6d3c8',ink=dark,sub='#555755',lt='#787971'
 const visual=story(p),date=dayOf(p),qty=p.items.length,rows=p.items.filter(i=>i.print),unit=roomSize(p)
 const name=p.title+(mode==='proposal'?' · 布置方案':' · 展陈画册')
 const b=await startPdf(p,name,visual.concept+visual.route+visual.checks+visual.note+visual.schedule)
 const pages=[]
 const image=i=>r.points.find(o=>o.id===i?.id)
 const pict=k=>r.shots[k].url
 const photo=(v)=>p.conceptImage?.url&&v==='concept'?p.conceptImage.url:null
 const lead=Number(p.coverShot??1)
 function newPage(title,right='',inverse=false){
  const g=sheet(b,320,200),fg=inverse?cream:ink,bg=inverse?main:paper
  const faint=inverse?'#ffffff':rule
  g.rect(0,0,320,200,bg)
  badge(g,p,15.1,13.4,3.98,inverse?main:paper,inverse?accent:main)
  g.text(title,22.4,16,7.2,fg,'left',168,830)
  g.text(right,308,15.4,3.4,fg,'right',108,600)
  g.line(12,23.2,308,23.2,faint,.21)
  pages.push({g,inverse})
  return g
 }
 const hair=(g,y)=>g.line(12,y,308,y,rule,.19)
 const marker=(g,s,x,y)=>{g.circle(x,y,3.35,main);g.text(s,x,y+1.01,2.77,cream,'center',5.55,720)}
 const caption=(g,t,x,y,w)=>g.text(t,x,y,3.11,sub,'left',w,510)
 const between=(g,tag,s,x,y,w,lines=3,sz=3.4)=>{g.text(tag,x,y,4.35,main,'left',w,760);paragraph(g,s,{x,y:y+8,w,sz,max:lines,color:ink,step:5.74})}
 if(mode==='book'){
  const g=sheet(b,320,200)
  pages.push({g,inverse:true})
  g.rect(0,0,320,200,main)
  badge(g,p,16.3,14,4.55,main,accent)
  g.text(p.kind==='自定'?'空间设计':'活动展陈',25.5,15.5,4.3,cream,'left',72,700)
  g.text([p.client,'空间提案'].filter(Boolean).join('     /     '),308,15.4,3.64,cream,'right',163,660)
  g.line(12,24,308,24,cream,.17)
  const coverLines=breakAt(p.title,5,3),sz=coverLines.length===1?24.6:coverLines.length===2?18.5:15
  const top=coverLines.length===1?73:coverLines.length===2?58:49
  coverLines.forEach((t,k)=>g.text(t,11,top+k*sz*1.23,sz,cream,'left',100,860))
  const sy=top+(coverLines.length-1)*sz*1.23
  paragraph(g,visual.slogan,{x:12,y:sy+15,w:97,sz:5.35,max:2,step:8,color:cream,weight:610})
  if(shape==='声波'){
    for(let j=0;j<28;j++){
     const t=j/27,d=.7+Math.sin(Math.PI*t)*(.44+.56*Math.sin(t*7.68+1)**2)*6
     g.line(12+j*2.17,118-d,12+j*2.17,118+d,accent,1.08)
    }
  }else{
   const motif=visual.anchors.filter(i=>i.graphic&&!i.usePreset)
   if(motif.length){
    for(const [j,i] of motif.entries()){
     for(const stroke of drawGraphic(i.graphic,20+20*j,120,7.9,[accent,main,cream])||[])g.path(stroke.d,0,0,stroke.stroke,stroke.strokeWidth,stroke.fill)
    }
   }else{
    badge(g,p,19,119,6.65,main,accent)
    for(let j=0;j<17;j++)g.line(30+j*2.68,119,31.47+j*2.68,119,accent,.54)
    g.circle(78,119,1.14,accent)
   }
  }
  g.text(date,12,143,6.85,cream,'left',97,710)
  g.text(p.venue||halls[p.hall],12,155,4.24,cream,'left',96,550)
  await g.picture(pict(lead),118,31.5,190,126.5)
  g.line(12,166.4,308,166.4,cream,.18)
  visual.anchors.forEach((i,j)=>{
   g.text(key(j+1),12+j*61,184.6,4.16,accent,'left',9,720)
   g.text(i.word||i.name,23+j*61,184.6,4.16,cream,'left',46,700)
  })
  g.text('空间示意    /    '+unit,308,184.6,3.3,cream,'right',91,540)
 }
 if(mode==='proposal'){
  const g=newPage(p.title,'活动布置方案     /     '+date)
  await g.picture(pict(0),12,30,189,145)
  g.text('活动资料',210,38,5.6,main,'left',96,760)
  const fields=[['主办方',p.client||'待定'],['场地',p.venue||'待定'],['场地尺寸',unit],['室内净高',p.height/1000+' 米'],['到场人数',p.guests+' 人'],['点位数量',qty+' 个']]
  fields.forEach(([t,v],i)=>{
    const y=50+9*i;g.text(t,210,y,3.45,sub);g.text(v,308,y,3.55,ink,'right',70,620);g.line(210,y+3,308,y+3,rule,.16)
  })
  between(g,'设计说明',visual.concept,210,113,97,9,3.55)
 }
 const blocks=chunk(routeItems(p),10)
 for(const [k,part] of blocks.entries()){
  const g=newPage(mode==='book'?'从南门出发':'平面布置与点位',unit+'    /    净高 '+p.height/1000+' 米    /    '+p.guests+' 人')
  const map=mode==='book'&&r.overview?r.overview:r.map
  g.rect(12,30,184,143,'#f1f0eb')
  await g.picture(map,12,30,184,143,'contain')
  caption(g,mode==='book'&&r.overview?'斜俯视空间示意。编号对应右侧点位，具体尺寸以现场复尺为准。':'北向在上，位置按点位中心标注。实际摆放以现场复尺为准。',12,180,180)
  g.text('参观顺序'+(blocks.length>1?'    '+key(k+1):''),205,35,5,ink,'left',82,800)
  part.forEach((i,j)=>{
   const y=44.6+j*8.15
   marker(g,number(p,i),208.5,y-.95)
   g.text(i.name,215.3,y,3.62,ink,'left',40,650)
   g.text(nicePos(p,i),308,y,3.2,sub,'right',49)
   g.line(215,y+3,308,y+3,rule,.17)
  })
  between(g,'入场动线',visual.route,205,133,103,7,3.26)
 }
 if(mode==='book'){
  const g=newPage('沿线看展',visual.anchors.map(i=>i.word||i.name).join('    /    '),true)
  const positions=visual.anchors.length?visual.anchors:p.items.slice(0,3),n=positions.length,w=(296-7*(n-1))/n
  for(const [j,i] of positions.entries()){
   const x=12+j*(w+7),detail=image(i)
   const portrait=i.h>1.17*i.w
   await g.picture(detail?.photo||pict(j+2),x,31,w,115,portrait?'cover':'contain')
   g.text(key(j+1),x,157,6.2,accent,'left',12,830)
   g.text(i.word||i.name,x+13,157,5.8,cream,'left',w-36,785)
   g.text(i.code,x+w,156.5,3.1,cream,'right',21,560)
   paragraph(g,i.caption||[i.name,nicePos(p,i),i.material].join('　/　'),{x,y:168,w:w-2,sz:3.58,max:2,step:5.75,color:cream})
  }
 }
 if(mode==='proposal'){
  const g=newPage('展厅总览','按场地尺寸与物料坐标搭建    /    空间示意')
  await g.picture(pict(7),12,31,185,145,'contain')
  await g.picture(pict(1),203,31,105,66.2)
  await g.picture(pict(2),203,103,105,66.2)
  caption(g,'点位关系示意',12,180,130)
  caption(g,p.angles?.[1]?'自定视角与展线':'从入口看向展区',203,177,104)
  if(p.conceptImage?.url||p.shareSpace&&p.spaceAsset?.url){
   const g=newPage('场地与创意','空间示意')
   await g.picture((p.shareSpace&&p.spaceAsset?.url)||pict(0),12,32,144,106,'contain')
   await g.picture(p.conceptImage?.url||pict(5),163,32,145,106,'contain')
   g.text(p.shareSpace&&p.spaceAsset?.url?'场地原照':'场地示意',12,148,4.6,main,'left',132,730)
   g.text(p.conceptImage?.url?'创意示意 · 由图像模型生成':'空间示意',163,148,4.6,main,'left',136,730)
   paragraph(g,visual.concept,{x:12,y:161,w:296,sz:3.4,max:4,step:5.5,color:ink})
  }
 }
 {
  const g=newPage('空间与执行',date+'     /     '+(p.venue||halls[p.hall]))
  const a=mode==='proposal'?5:3,c=mode==='proposal'?6:4
  await g.picture(pict(a),12,31,145,88)
  await g.picture(pict(c),163,31,145,88)
  g.text(r.shots[a].name,12,129.5,4.9,ink,'left',145,770);g.text(r.shots[c].name,163,129.5,4.9,ink,'left',145,770)
  hair(g,136)
  between(g,'时间安排',visual.schedule,12,145.5,142,5,3.54)
  between(g,'现场复核',visual.checks,163,145.5,143,5,3.54)
 }
 const printPages=chunk(rows.length?rows:p.items,10)
 for(const [k,group] of printPages.entries()){
  const g=newPage(rows.length?'印刷画稿':'点位细节',rows.length+' 份印件    /    成品宽 × 高    /    单位毫米')
  const cols=Math.min(5,Math.max(3,Math.ceil(group.length/2))),ww=(296-(cols-1)*4.5)/cols
  for(const [n,i] of group.entries()){
    const x=12+n%cols*(ww+4.5),y=30+Math.floor(n/cols)*75.4,d=image(i)
    g.rect(x,y,ww,52.4,'#ecebe5')
    await g.picture(d?.art||d?.photo,x+2,y+2,ww-4,48.4,'contain')
    g.text(i.name,x,y+59,3.69,ink,'left',ww*.61,720)
    g.text(i.code,x+ww,y+59,3.01,sub,'right',ww*.35,520)
    g.text(i.w+' × '+i.h+(i.print?'　出血 '+i.bleed:'　免印'),x,y+65.5,3.07,sub,'left',ww)
  }
  g.text('此页用于核对画面。印刷请用对应编号的单件文件。',12,181,3.05,main,'left',239,620)
 }
 if(includePrice&&mode==='book')await quoteLeaves(p,b,newPage)
 if(mode==='proposal'||!includePrice){
  const g=newPage('进场确认',p.client||p.venue||p.title)
  await g.picture(pict(0),12,31,155,89)
  await g.picture(pict(6),173,31,135,89)
  const items=[['场地复尺','核对入口、净高、门区与现场通道。'],['画面签样','按编号确认文字、材质、方向和尺寸。'],['施工安排','确认进场交接、搭建时间和撤场顺序。']]
  items.forEach(([l,t],j)=>{const x=12+j*100;g.text(key(j+1),x,136,4.35,main,'left',13,840);g.text(l,x+11,136,4.35,ink,'left',84,750);paragraph(g,t,{x,y:145,w:91,max:2,sz:3.54,color:sub})})
  hair(g,161);g.text('确认人',12,175,3.9,ink);g.line(29,176,132,176,rule,.19);g.text('日期',174,175,3.9,ink);g.line(188,176,307,176,rule,.19)
 }
 for(const [{g,inverse},n] of pages.map((v,k)=>[v,k])){
  if(mode==='book'&&!n)continue
  const c=inverse?cream:sub
  g.line(12,186,308,186,inverse?cream:rule,.18)
  g.text(p.title+'   /   '+(mode==='book'?'展陈画册':'布置方案'),12,193.5,3.14,c,'left',114,590)
  g.text('空间示意    /    尺寸以现场复核为准',160,193.5,3.02,c,'center',117)
  g.text(key(n+1)+'   /   '+key(pages.length),308,193.5,3.17,c,'right',40,650)
 }
 return b.save()
}
async function quoteLeaves(p,b,newPage){
 quoteOK(p)
 const s=source(p),[theme,main,cream,accent,dark]=pal(p)
 const ink=dark,light='#dad9cf',rows=chunk(p.items,10),note=story(p).note
 for(const [index,part] of rows.entries()){
  const g=newPage('物料与费用',[p.client,signed(p),'人民币元'].filter(Boolean).join('     /     '))
  g.rect(12,30,296,10,main)
  const X=[15,43,86,149,187,207,249,305],align=['left','left','left','right','right','right','right','right']
  const colWidth=[26,41,46,16.5,35,18,40,52]
  ;['编号','物料名称','工艺材料','数量','未税单价','税率','税额','含税金额'].forEach((t,k)=>g.text(t,X[k],36.45,3.34,cream,align[k],colWidth[k],675))
  for(const [j,i] of part.entries()){
   const m=s.quote[index*10+j],y=47.22+j*9.68
   const values=[i.code,i.name,i.material,i.unit==='㎡'?m.area+'㎡':i.qty+i.unit,unitPrice(i.price),i.rate+'%',unitPrice(m.tax),unitPrice(m.gross)]
   values.forEach((val,l)=>{
    if(l===1){
     g.text(val,X[l],y-2,3.32,ink,'left',colWidth[l],610)
     g.text(i.w+' × '+i.h+' mm  ·  '+i.qty+(i.unit==='㎡'?'件':i.unit),X[l],y+1.86,2.77,ink,'left',colWidth[l])
    }else if(l===2&&g.book.measure(val)*3.2>colWidth[l]){
     const chars=Array.from(val),middle=Math.ceil(chars.length/2)
     for(const [row,line] of [chars.slice(0,middle),chars.slice(middle)].entries())
      g.text(line.join(''),X[l],y-2+row*3.86,3.14,ink,'left',colWidth[l])
    }else g.text(val,X[l],y,3.46,ink,align[l],colWidth[l],l===7?680:510)
   })
   g.line(12,y+3.16,308,y+3.16,light,.17)
  }
  if(index===rows.length-1){
   g.rect(12,140,296,18,'#ecebe4')
   g.text('含税合计',15,151.5,4.8,ink,'left',36,780)
   g.text('未税  '+cash(s.summary.net)+'      税额  '+cash(s.summary.tax),215,151.3,3.84,ink,'right',143,600)
   g.text(cash(s.summary.gross),304,152,8.35,ink,'right',86,830)
   g.text('大写　'+s.summary.upper,12,166,3.64,main,'left',255,670)
   paragraph(g,note,{x:12,y:174,w:282,sz:3.26,max:2,step:5.3,color:ink})
  }else g.text('接下页',308,177,3.5,ink,'right')
 }
}
export const bookPDF=(p,r,includePrice=true)=>composeBook(p,r,{includePrice})
export const proposalPDF=(p,r)=>composeBook(p,r,{mode:'proposal',includePrice:false})
export async function quotePDF(p){
 quoteOK(p)
 const b=await startPdf(p,p.title+' · 物料报价'),[theme,main,paper,sun,dark]=pal(p),summary=source(p).summary
 const pages=[]
 await quoteLeaves(p,b,(t,right)=>{
  const g=sheet(b,320,200);pages.push(g)
  g.text(p.title+' · 物料报价',12,16,7.4,dark,'left',179,785)
  g.text(right,308,15,3.5,main,'right',114,600)
  g.text([p.venue,dayOf(p)].filter(Boolean).join('    /    '),12,24,3.45,dark,'left',268)
  return g
 })
 pages.forEach((g,j)=>{g.line(12,186,308,186,'#d7d6ce',.2);g.text('报价说明以本次确认为准',12,193,3.15,dark);g.text(key(j+1)+'    /    '+key(pages.length),308,193,3.15,dark,'right')})
 return b.save()
}
