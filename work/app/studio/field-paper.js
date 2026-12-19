import {startPdf,sheet,zipFiles} from './pdf'
import {pal,key,faceOf,cash} from './model'
import {labels} from '../shared/audit.cjs'
import {chunk,dayOf,roomSize,number} from './story'
import {latest,states,totals,date,records} from './checks'
import {ctx,artCanvas,planCanvas,asBlob,dataOf,defer} from './canvas'

const ink='#1c272b',sub='#545d60',rule='#ced2d1',dim='#f3f5f4',white='#ffffff'
const outline=(g,x,y,w=3.25)=>{
 g.line(x,y,x+w,y,sub);g.line(x+w,y,x+w,y+w,sub);g.line(x+w,y+w,x,y+w,sub);g.line(x,y+w,x,y,sub)
}
const photo=async can=>dataOf(await asBlob(can,.93))
const label=i=>i.kind==='stage'?'台面':i.print?'画面':'构件'
const size=i=>i.w+' × '+i.h
const rows=p=>p.items.map(it=>({it,j:number(p,it)}))
const paint=p=>pal(p)[4]||ink
const rowline=(g,y)=>g.line(12,y,285,y,rule,.18)
function head(g,ary,x0=12,y=31){
 g.rect(x0,y,285-x0,9,dim)
 for(const [x,t] of ary)g.text(t,x,y+5.88,3.04,sub,'left',50,650)
}
async function pages(p,title,extra='',footer=''){
 const spec='施工交接 布置与点位 图号 位置 名称 物料编号 中心横距 中心纵距 正面 朝向 北 南 东 西 距左 距上 毫米 尺寸以现场复测为准 净高 开场 核对 照片 到货 物料清单 签收 台面 画面 构件 宽 深 高 占地 材质 数量 记录 演练 进度 应到 实到 负责人 验收单 最后记录 序号 复核 已完成 待复核 需补拍 未到位 仅供模拟 无真实验收效力 日期'
 const b=await startPdf(p,p.title+' · '+title,extra+spec)
 const accent=paint(p)
 const page=(n,total,suffix='')=>{
   const g=sheet(b,297,210)
   g.rect(12,10,1.65,13.43,accent)
   g.text(title,17,17,6.35,accent,'left',66,830)
   g.text(p.title,17,23.2,3.54,sub,'left',110,620)
   g.text([p.venue||'场地待定',dayOf(p)].join('　 /　'),285,15,3.8,ink,'right',152,660)
   g.text(suffix,285,23,3.1,sub,'right',150,520)
   g.line(12,27,285,27,accent,.33)
   rowline(g,194)
   g.text(footer||(p.practice?'模拟演练 · 非现场验收':'施工交接 · 尺寸以现场复测为准'),12,200,3.13,p.practice?'#a83726':sub,'left',127,650)
   g.text(key(n+1)+'   /   '+key(total),285,200,3.3,sub,'right',50,630)
   return g
 }
 return {page,save:b.save,accent}
}
export async function planPaper(p,r){
 const {page,save,accent}=await pages(p,'布置与点位','横距从左墙向右量，纵距从上墙向下量。标记在物料占地的中心。图上方为北，入口在南侧。图中编号与物料清单一致。')
 const groups=chunk(rows(p),12)
 const image=r?.map||await photo(await planCanvas(p.shareFloor?p:{...p,floorAsset:null},1810))
 for(const [n,list] of groups.entries()){
  const g=page(n,groups.length,roomSize(p)+'　 /　 净高 '+p.height/1000+' 米　 /　 '+p.items.length+' 个点位')
  g.rect(12,31,134,137,'#f1f0eb')
  await g.picture(image,12,31,134,137,'contain')
  head(g,[[152,'图号'],[164,'物料与位置'],[231,'距左'],[252,'距上'],[272,'正面']],150)
  for(const [j,{it:i,j:id}] of list.entries()){
   const y=40+12.65*j
   g.text(id,153,y+7.82,3.6,accent,'left',9,730)
   g.text(i.name,164,y+5.02,3.56,ink,'left',62,700)
   g.text(i.code+'  ·  '+i.place,164,y+10.06,2.88,sub,'left',62)
   g.text(i.x,231,y+7.82,3.49,ink,'left',19,600)
   g.text(i.y,252,y+7.82,3.49,ink,'left',18,600)
   g.text(faceOf(p,i),275,y+7.82,3.55,accent,'center',11,680)
   g.line(150,y+12.65,285,y+12.65,rule,.16)
  }
  g.text('定位方法　 /　 毫米',12,175.3,3.65,accent,'left',132,760)
  g.text('距左从左墙向右量，距上从上墙向下量。两者都量到物料占地的中心。',12,182.2,3.18,ink,'left',133)
  g.text('图上方为北，入口在南侧。图中编号与物料清单一致。',12,188.4,3.18,ink,'left',133)
  await defer()
 }
 return save()
}
export async function materialPaper(p,r){
 const {page,save,accent}=await pages(p,'物料清单','物料编号、物料名称、示意、规格、位置、件数、清点、宽×高、宽×深、到货、经手人、日期。图稿仅供辨认，印刷使用单独的印厂文件。')
 const groups=chunk(rows(p),10)
 for(const [n,list] of groups.entries()){
  const g=page(n,groups.length,p.items.length+' 个点位　 /　 共 '+p.items.reduce((a,i)=>a+Number(i.qty),0)+' 件　 /　 毫米')
  head(g,[[14,'图号'],[27,'示意'],[52,'物料编号'],[93,'名称与位置'],[153,'材质'],[200,'规格'],[246,'数量'],[271,'清点']])
  for(const [j,{it:i,j:id}] of list.entries()){
   const y=40+14.02*j
   g.text(id,14,y+8.45,3.63,accent,'left',9,740)
   if(i.print){
    const src=r?.points?.find(t=>t.id===i.id)?.art||await photo(await artCanvas(p,i,360))
    await g.picture(src,24,y+1.23,21.5,11.56,'contain')
   }else g.text(label(i),34.7,y+8.4,3.07,sub,'center',19)
   g.text(i.code,52,y+8.45,3.6,ink,'left',38,660)
   g.text(i.name,93,y+5.72,3.61,ink,'left',57,710)
   g.text(i.place,93,y+11.1,2.97,sub,'left',57)
   g.text(i.material,153,y+8.45,3.23,ink,'left',44)
   g.text(size(i),200,y+5.72,3.5,ink,'left',40,640)
   g.text(label(i)+'  ·  '+(i.kind==='stage'?'宽 × 深':'宽 × 高'),200,y+11.1,2.89,sub,'left',41)
   g.text(i.qty,249,y+8.45,3.53,ink,'center',20,660)
   outline(g,272,y+5.25)
   rowline(g,y+14.02)
  }
  g.text('图稿仅供辨认，印刷使用单独的印厂文件。',12,189.5,3.11,sub,'left',125)
  g.text('清点人',167,189.5,3.25,ink);g.line(182,190,224,190,sub,.2)
  g.text('日期',233,189.5,3.25,ink);g.line(243,190,284,190,sub,.2)
  await defer()
 }
 return save()
}
export async function checkPaper(p){
 if(!p.items.length)throw Error('请先添加点位')
 const summary=totals(p),title=p.practice?'验收演练单':'现场验收单'
 const {page,save,accent}=await pages(p,title,'最后记录 结果 处理建议 数量不符 核对小字、固定与位置 画稿或位置已变，需重验 需重新拍摄 对照画稿和数量 到场后补拍 实到为最近一次打卡数量。记录并非验收签字。复核人 日期 所有点位均为演练，不能用作现场签收。')
 const groups=chunk(rows(p),11)
 for(const [n,list] of groups.entries()){
  const g=page(n,groups.length,['done','pending','wrong','missing'].map(k=>states[k]+' '+summary[k]).join('　 /　 '))
  head(g,[[14,'图号'],[27,'物料编号'],[65,'名称与位置'],[118,'应到'],[135,'实到'],[154,'结果'],[181,'处理建议'],[237,'最后记录']])
  for(const [j,{it:i,j:id}] of list.entries()){
   const y=40+j*12.7,t=latest(p,i),seen=records(i).length>0
   const color=t.state==='done'?accent:t.state==='missing'?sub:'#a53724'
   const hint=t.stale?'画稿或位置已变，需重验':seen&&t.qty!==undefined&&Number(t.qty)!==Number(i.qty)?'数量不符':({missing:'到场后补拍',wrong:'需重新拍摄',pending:'对照画稿和数量',done:'核对小字、固定与位置'})[t.state]
   g.text(id,14,y+7.9,3.6,accent,'left',10,680)
   g.text(i.code,27,y+7.9,3.54,ink,'left',36,660)
   g.text(i.name,65,y+5.14,3.43,ink,'left',50,690)
   g.text(i.place,65,y+10.14,2.99,sub,'left',50)
   g.text(i.qty,121,y+7.9,3.44,ink,'center',13)
   g.text(t.qty??'—',138,y+7.9,3.44,ink,'center',13)
   g.text(states[t.state],154,y+7.9,3.43,color,'left',24,710)
   g.text(hint,181,y+7.9,3.17,sub,'left',53)
   g.text(date(t.time)||'—',237,y+7.9,3.15,sub,'left',46)
   rowline(g,y+12.7)
  }
  if(p.practice)g.text('所有点位均为演练，不能用作现场签收。',12,189.4,3.65,'#a53724','left',200,760)
  else{
   g.text('实到为最近一次打卡数量。记录并非验收签字。',12,189.4,3.15,sub,'left',140)
   g.text('复核人',167,189.5,3.25,ink);g.line(182,190,224,190,sub,.2)
   g.text('日期',233,189.5,3.25,ink);g.line(243,190,284,190,sub,.2)
  }
 }
 return save()
}
export async function crew(p,r,progress){
 const files={}
 progress('核对坐标',.05)
 files['01 布置与点位.pdf']=await planPaper(p,r)
 progress('整理物料',.33)
 files['02 物料清单.pdf']=await materialPaper(p,r)
 progress('编排验收单',.78)
 files[p.practice?'03 验收演练单.pdf':'03 现场验收单.pdf']=await checkPaper(p)
 progress('整理施工包',.96)
 return {zip:zipFiles(files),files}
}
export async function auditPaper(p,rd){
 if(!p.original)throw Error('请先读入原单')
 const {data,src,issues,primary,related}=rd
 const rows=issues.map(t=>[t.related?'连带':'单项',labels[t.table],t.id==='total'?'合计':t.id,t.title,t.got,t.want])
 const foot=(p.practice?'模拟演练 · ':'')+'内部核价 · 先逐行计税，再汇总'
 const {page,save,accent}=await pages(p,'报价核对单',foot+rows.flat().join('')+'核对人 原单 应报 差异 连带 单项 类别 清单 点位号 检查项 含税合计 金额 明细、税额、合计和大写一致 先处理单项，再核对连带差异。',foot)
 const groups=rows.length?chunk(rows,11):[[]]
 for(const [n,list] of groups.entries()){
  const g=page(n,groups.length,'单项差异 '+primary.length+' 处　 /　 连带差异 '+related.length+' 处')
  const s=data.summary,ref=src.summary
  for(const [k,text] of ['原单含税合计','应报含税合计','应报大写金额'].entries()){
   const x=[12,94,176][k]
   g.text(text,x,35.6,3.04,sub)
   g.text([cash(s.gross),cash(ref.gross),ref.upper][k],x,44,k===2?4:5.25,accent,'left',k===2?109:77,740)
  }
  head(g,[[15,'类别'],[34,'清单'],[69,'点位号'],[97,'检查项'],[159,'原单'],[221,'应报']],12,50)
  if(!list.length)g.text('明细、税额、合计和大写一致',14,74,4.2,accent,'left',248,720)
  for(const [j,row] of list.entries()){
   const y=59+j*10.8
   for(const [k,v] of row.entries())g.text(v??'—',[15,34,69,97,159,221][k],y+6.85,3.35,k===0?(row[0]==='单项'?'#ad321e':sub):k===5?accent:ink,'left',[17,32,25,59,59,62][k],k===5?720:530)
   rowline(g,y+10.8)
  }
  if(list.length)g.text('先处理单项，再核对连带差异。',12,189.5,3.17,sub)
  g.text('核对人',167,189.5,3.25,ink);g.line(182,190,224,190,sub,.2)
  g.text('日期',233,189.5,3.25,ink);g.line(243,190,284,190,sub,.2)
 }
 return save()
}
