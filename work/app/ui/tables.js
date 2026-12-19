import Papa from 'papaparse'
import readXlsx from 'read-excel-file'
import {unzipSync,strFromU8} from 'fflate'
import {item,exhibition,codeRX,source,place,clone,freshItem,printable} from '../shared/design.cjs'
import {readData,units,dec} from '../shared/audit.cjs'
const error=s=>{throw Error(s)}
const cols={
 code:['物料编号','物料码','物料号','编号','货号','sku','code'],id:['点位编号','点位号','点位','id'],place:['位置','点位名称','点位位置','place'],name:['物料名称','物料名','名称','品名','name'],w:['宽','宽度','成品宽','w','width'],h:['高','高度','成品高','h','height'],bleed:['出血','出血值','四周出血','bleed'],material:['材质','材料','material'],qty:['数量','份数','qty'],price:['单价','未税单价','价格','price'],rate:['税率','税点','rate'],unit:['单位','计价单位','unit'],x:['中心横距','横距','x'],y:['中心纵距','纵距','y'],foot:['占地深','深度'],rot:['转角'],area:['总面积','面积','area'],net:['未税金额','未税','net'],tax:['税额','tax'],gross:['含税金额','行合计','含税合计','gross']
}
function str(s){return String(s??'').trim()}
function normalize(s){return str(s).toLowerCase().replace(/毫米|mm|平方[米]?|㎡|%|元|（|）|\(|\)|\s|：|:/g,'')}
// 电子表格用 0.06 储存带百分号的 6%，普通数字仍按表头的“税率百分数”解释。
async function workbook(file){
 const buffer=new Uint8Array(await file.arrayBuffer())
 let size=0
 const xml=unzipSync(buffer,{filter:x=>{
   size+=x.originalSize
   if(size>96*1024*1024)error('工作簿展开后过大，请只保留数据页')
   return /^(xl\/(styles|workbook|_rels\/workbook\.xml\.rels|worksheets\/[^/]+))(\.xml)?$/.test(x.name)
 }})
 const doc=name=>xml[name]?new DOMParser().parseFromString(strFromU8(xml[name]),'application/xml'):null
 const nodes=(d,t)=>d?Array.from(d.getElementsByTagNameNS('*',t)):[]
 const styles=doc('xl/styles.xml')
 const percent=new Set(['9','10'])
 for(const fmt of nodes(styles,'numFmt')){
   const pattern=(fmt.getAttribute('formatCode')||'').replace(/"[^"]*"|\\./g,'')
   if(pattern.includes('%'))percent.add(fmt.getAttribute('numFmtId'))
 }
 const flags=nodes(nodes(styles,'cellXfs')[0],'xf').map(x=>percent.has(x.getAttribute('numFmtId')))
 const id=nodes(doc('xl/workbook.xml'),'sheet')[0]?.getAttribute('r:id')
 const target=nodes(doc('xl/_rels/workbook.xml.rels'),'Relationship').find(k=>k.getAttribute('Id')===id)?.getAttribute('Target')||'worksheets/sheet1.xml'
 const page=doc(target.startsWith('/')?target.slice(1):'xl/'+target)
 const cells=nodes(page,'c')
 if(cells.length>75000)error('请只保留数据页')
 const indices=new Map()
 const rows=await readXlsx(file,{transformData:data=>{
   for(const c of cells){
     if(!flags[Number(c.getAttribute('s')||0)])continue
     const ref=/^([A-Z]+)(\d+)$/.exec(c.getAttribute('r')||'')
     if(!ref)continue
     const x=Array.from(ref[1]).reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0)-1
     const y=Number(ref[2])-1
     if(typeof data[y]?.[x]==='number')indices.set(data[y],(indices.get(data[y])||new Set()).add(x))
   }
   return data
 }})
 for(const row of rows)for(const x of indices.get(row)||[])row[x]=String(+(row[x]*100).toFixed(8))+'%'
 return rows
}
export async function matrix(file){
 if(file.size>5500000)error('表格过大，请只保留数据页')
 let rows
 if(/\.xlsx$/i.test(file.name))rows=await workbook(file)
 else{
   let raw=await file.arrayBuffer()
   let text=new TextDecoder().decode(raw)
   if(text.includes('\ufffd'))text=new TextDecoder('gb18030').decode(raw)
   const result=Papa.parse(text,{skipEmptyLines:'greedy',delimitersToGuess:[',','\t',';']})
   if(result.errors.some(e=>e.type==='Quotes'))error('请检查表格引号')
   rows=result.data
 }
 if(!rows.length||rows.length>600)error('只读取有数据的第一张表，最多 600 行')
 const header=rows.findIndex(r=>r.some(h=>cols.code.includes(normalize(h))))
 if(header===-1)error('未找到「物料编号」列，请下载模板')
 const keys=rows[header].map(h=>Object.keys(cols).find(k=>cols[k].includes(normalize(h))))
 const numbers=new Set()
 keys.forEach(k=>{if(k&&numbers.has(k))error('表头重复，请检查列名');numbers.add(k)})
 return {rows:rows.slice(header+1).filter(row=>row.some(v=>str(v)!=='')),keys,header}
}
function validNumber(v,label,integer=true,min=1,max=30000){
 const n=Number(v)
 if(!str(v)||!Number.isFinite(n)||integer&&!Number.isInteger(n)||n<min||n>max)error(label+'填写有误')
 return n
}
const needed={sizes:['code','w','h','material'],points:['code','place','name','w','h','qty'],prices:['code','price','rate'],quote:['code','qty','area','price','rate','net','tax','gross'],materials:['code','qty']}
export async function importTable(p,file,type,{quoteSpecs=false}={}){
 const {rows,keys,header}=await matrix(file)
 for(let k of needed[type])if(!keys.includes(k))error('缺少「'+cols[k][0]+'」列')
 if(!rows.length)error('表内没有数据')
 const seen=new Set(),ids=new Set(),items=[],existing=new Map(p.items.map(i=>[i.code.toLowerCase(),i]))
 const quote=[],summary={net:'',tax:'',gross:'',upper:''}
 for(let [j,row] of rows.entries()){
   const raw=Object.fromEntries(keys.map((k,i)=>[k,str(row[i])])),pos='第 '+(header+2+j)+' 行'
   if(type==='quote'){
     const first=str(row.find(v=>str(v)))
     if(first==='合计'){for(let k of ['net','tax','gross'])summary[k]=raw[k];continue}
     if(first==='大写金额'){summary.upper=row.map(str).filter(Boolean)[1]||'';continue}
   }
   if(!codeRX.test(raw.code))error(pos+'物料编号有误')
   const code=raw.code.toLowerCase()
   if(!['quote','materials'].includes(type)&&seen.has(code))error(pos+'编号重复 '+raw.code)
   seen.add(code);const old=existing.get(code)
   const id=raw.id||old?.id||'P'+String(j+1).padStart(2,'0')
   if(!codeRX.test(id))error(pos+'点位编号有误')
   if(type==='materials'){
     const area=old?.unit==='㎡'
     items.push({id,sku:raw.code,w:area?raw.w||'':'',h:area?raw.h||'':'',qty:raw.qty})
     continue
   }
   if(type==='quote'){
     const {area,qty,price,rate,net,tax,gross}=raw
     const specs={}
     if(quoteSpecs)for(const k of ['unit','w','h','material'])if(keys.includes(k))specs[k]=raw[k]
     quote.push({id,sku:raw.code,area,qty,price,rate:rate.replace(/%$/,''),net,tax,gross,...specs});continue
   }
   if(ids.has(id.toLowerCase()))error(pos+'点位重复')
   ids.add(id.toLowerCase())
   if(type==='prices'){
     if(!old)error(pos+'找不到物料 '+raw.code)
     const rate=raw.rate.replace(/%$/,'')
     if(dec(raw.price)===null||dec(rate)===null||+rate>100||+raw.price>999999999.99)error(pos+'单价或税率有误')
     if(raw.unit&&!units.includes(raw.unit))error(pos+'单位不支持')
     items.push({...old,price:raw.price,rate,pendingPrice:false,unit:raw.unit||old.unit,material:raw.material||old.material,name:raw.name||old.name});continue
   }
   if(type==='sizes'&&!raw.material)error(pos+'缺少材质')
   const w=validNumber(raw.w,pos+'宽'),h=validNumber(raw.h,pos+'高'),qty=validNumber(raw.qty??old?.qty??1,pos+'数量',true,1,999999)
   const bleed=validNumber(raw.bleed??old?.bleed??3,pos+'出血',false,1,50)
   let base=old||item(type==='sizes'?'paper':'custom',j+1,{x:Math.round(p.width*(j%4+1)/5),y:Math.round(p.depth*((Math.floor(j/4)%8+1)/9))})
   const name=raw.name||old?.name||raw.code
   let i={...base,id,code:raw.code,name,w,h,qty,bleed,material:raw.material||old?.material||'待定',place:raw.place||old?.place||name,word:old?.word||name}
   if(type==='sizes'){i.print=true;if(!old?.art)i.needsFile=true}
   if(!old)i.pendingPrice=true
   if(raw.unit){
    if(!units.includes(raw.unit))error(pos+'计价单位不支持')
    i.unit=raw.unit
   }
   if(raw.price){
    if(dec(raw.price)===null||+raw.price>999999999.99)error(pos+'单价有误')
    i.price=raw.price;i.pendingPrice=false
   }
   if(raw.rate){
    const r=raw.rate.replace(/%$/,'')
    if(dec(r)===null||+r>100)error(pos+'税率有误')
    i.rate=r
   }
   if(i.art&&(w!==base.w||h!==base.h||bleed!==base.bleed))i.art={...i.art,approved:false}
   if(raw.x&&raw.y){i.x=validNumber(raw.x,pos+'横距',true,0,300000);i.y=validNumber(raw.y,pos+'纵距',true,0,300000)}
   else if(!old)i=place(p,i,items)
   if(raw.foot)i.foot=validNumber(raw.foot,pos+'占地深')
   if(raw.rot)i.rot=raw.rot==='90'?90:0
   items.push(i)
 }
 if(type==='quote'||type==='materials'){
  if(type==='quote'&&!quote.length)error('没有报价行')
  if(items.length>500||quote.length>500)error('原单最多 500 行')
  const src=source(p)
  if(type==='materials')return {data:{...p,original:{materials:items,quote:p.original?.quote||src.quote,summary:p.original?.summary||src.summary}},count:items.length}
  return {data:{...p,original:{materials:p.original?.materials||src.materials,quote,summary}},count:quote.length}
 }
 if(items.length>300)error('每次最多导入 300 项')
 const data={...p,items:type==='prices'?p.items.map(i=>items.find(t=>t.code===i.code)||i):items}
 return {data,count:items.length}
}
export async function readBackup(file){
 if(file.size>3500000)error('副本过大')
 let v
 try{v=readData(JSON.parse(await file.text()))}catch{error('请选择导出的核价副本')}
 let q={...exhibition(),name:undefined,title:v.title||'核价项目',sample:false,origin:'import',venue:'导入核对',brief:'',photo:null,eventDate:'',concept:'',schedule:'',checks:'',route:'',items:[],original:{materials:v.materials,quote:v.quote,summary:v.summary}}
 q.title=q.title.slice(0,40)+' · 导入'
 const ids=new Set(),sku=new Set()
 for(const point of v.points){
  const price=v.prices.find(r=>r.sku===point.sku)
  if(!price||!codeRX.test(point.id)||!codeRX.test(point.sku))error('请核对副本中的点位与定价')
  let id=point.id,code=point.sku
  if(ids.has(id)||sku.has(code)){
    const rowNo=q.items.length+1,prevId=id,prevCode=code
    if(ids.has(id))id=id.slice(0,14)+'-'+rowNo
    if(sku.has(code))code=code.slice(0,14)+'-'+rowNo
    for(const t of ['materials','quote'])for(const line of q.original[t])if(line.id===prevId&&line.sku===prevCode){line.id=id;line.sku=code}
  }
  ids.add(id);sku.add(code)
  const i={...freshItem(q,'custom'),id,code,place:point.place,qty:+point.qty,name:price.name,unit:price.unit,w:+point.w||1000,h:+point.h||1000,rate:price.rate,price:price.price,word:price.name}
  q.items.push(i)
 }
 if(!q.items.length)error('副本中没有点位')
 return q
}
