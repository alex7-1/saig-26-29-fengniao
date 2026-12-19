import {PDFDocument,PDFName,PDFArray,decodePDFRawStream} from 'pdf-lib'
import {unzipSync} from 'fflate'
import {cash,csv,source} from './model'
import {defer} from './canvas'
import {records,totals,date,stamp,states,latest} from './checks'
import {report} from './audit'
import {auditPaper} from './field-paper'
import {signed} from './story'
const eq=(a,b)=>Math.abs(a-b)<.018
const decimal=v=>Number(v.toFixed(2))

export async function inspectPage(bytes,i){
 const doc=await PDFDocument.load(bytes,{updateMetadata:false})
 if(doc.getPageCount()!==1)throw Error(i.code+' 印件页数不符')
 const page=doc.getPage(0),scale=(page.node.get(PDFName.of('UserUnit'))?.asNumber()||1)*25.4/72
 const mm=box=>[box.x,box.y,box.width,box.height].map(v=>v*scale)
 const [x,y,w,h]=mm(page.getTrimBox()),[bx,by,bw,bh]=mm(page.getBleedBox())
 const edges=[x-bx,by+bh-y-h,bx+bw-x-w,y-by]
 if(!eq(w,i.w)||!eq(h,i.h)||edges.some(v=>!eq(v,i.bleed))||page.getRotation().angle!==0)throw Error(i.code+' 的成品尺寸或出血与订单不符')
 const [cx,cy,cw,ch]=mm(page.getCropBox())
 if(cx>bx-7.5||cy>by-7.5||cw+cx<bx+bw+7.5||ch+cy<by+bh+7.5)throw Error(i.code+' 的裁切线超出页面')
 // Inspect outer page graphics, never parse customer art for printer's marks.
 const streams=page.node.Contents()
 const parts=streams instanceof PDFArray?Array.from({length:streams.size()},(_,k)=>streams.lookup(k)):[streams]
 const matches=[]
 for(const raw of parts){
  const text=new TextDecoder('latin1').decode(decodePDFRawStream(raw).decode())
  const re=/([0-9.]+)\s+([0-9.]+)\s+m\s+([0-9.]+)\s+([0-9.]+)\s+l\s+S\b/g
  for(const a of text.matchAll(re))matches.push(a.slice(1).map(b=>Number(b)*scale))
 }
 const want=[]
 for(let a of [-1,1])for(let b of [-1,1]){
  const vx=x+(a===1?w:0),vy=y+(b===1?h:0),d=i.bleed+1.5
  want.push([vx+a*d,vy,vx+a*(d+6),vy],[vx,vy+b*d,vx,vy+b*(d+6)])
 }
 const count=want.filter(t=>matches.some(line=>line.every((v,n)=>eq(v,t[n])))).length
 if(count!==8)throw Error(i.code+' 裁切线不完整')
 return [i.code,i.name,i.qty,decimal(w),decimal(h),...edges.map(decimal),count,'尺寸和裁切线相符']
}
const cents=s=>{
 const [a,b='']=String(s).trim().split('.')
 if(!/^\d+$/.test(a)||!/^\d{0,2}$/.test(b))throw Error('请核对单价和税率')
 return BigInt(a)*100n+BigInt(b.padEnd(2,'0'))
}
const round=(a,b)=>(a+b/2n)/b
function calculate(p){
 const src=source(p)
 const rows=[['物料编号','数量','单位','未税单价','税率%','未税金额','税额','含税金额','复算']]
 let net=0n,tax=0n
 p.items.forEach((v,j)=>{
  const cell=src.quote[j],u=cents(cell.price)*BigInt(v.qty)
  const n=v.unit==='㎡'?round(u*BigInt(v.w)*BigInt(v.h),1000000n):u
  const t=round(n*cents(cell.rate),10000n)
  if(n!==cents(cell.net)||t!==cents(cell.tax)||n+t!==cents(cell.gross))throw Error(v.code+' 金额复算不符')
  rows.push([v.code,v.qty,v.unit,cell.price,cell.rate,cell.net,cell.tax,cell.gross,'相符'])
  net+=n;tax+=t
 })
 const ref=src.summary
 if(cents(ref.net)!==net||cents(ref.tax)!==tax||cents(ref.gross)!==net+tax)throw Error('合计复算不符')
 rows.push(['合计','','','','',ref.net,ref.tax,ref.gross,'逐行计税'])
 return {rows,ref}
}
function rowsFor(p){
 const all=[]
 for(const item of p.items){
  const ss=stamp(p,item),rs=records(item)
  for(const [j,r] of rs.entries()){
   const manual=r.action==='人工复核'
   const current=ss===r.stamp&&!r.stale
   const result=!current?'依据已变':j===rs.length-1?'最新':'历史'
   const scope=p.practice?'模拟演练':'现场记录'
   // Retain outcome, never raw notes, photo contents, identifiers or links.
   all.push({t:r.time,row:[date(r.time),item.code,item.name,j+1,manual?'人工复核':'打卡',r.qty??'',states[r.state]||'待复核',result,scope]})
  }
 }
 return [['时间','物料编号','名称','序号','操作','实到','当时结果','有效性','用途'],...all.sort((a,b)=>a.t-b.t).map(k=>k.row)]
}
const clean=s=>String(s??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[x])
const anchor=(path,title)=>'<a href="./'+encodeURIComponent(path)+'">'+clean(title)+'</a>'
const table=arr=>'<div class="scroll"><table>'+arr.map((row,j)=>'<tr>'+row.map(s=>j?'<td>'+clean(s)+'</td>':'<th>'+clean(s)+'</th>').join('')+'</tr>').join('')+'</table></div>'
function html(p,{press,history,summary,steps,price}){
 const stats=totals(p),submitted=history.length-1,n=press.length-1
 const current=[['编号','物料','应到','实到','当前状态','记录数'],...p.items.map(i=>{const r=latest(p,i);return [i.code,i.name,i.qty,r.qty??'—',states[r.state],records(i).length]})]
 const cards=[['本单点位',p.items.length+' 处'],['印件回读',n+' 份'],['裁切线',n*8+' 条'],['复核完成',stats.done+' / '+p.items.length]]
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; object-src \'none\'; base-uri \'none\'"><title>'+clean(p.title)+' · 交付核验</title><style>'+
 'body{background:#f3f2ef;color:#212326;font:15px/1.65 "Microsoft YaHei",sans-serif;margin:0}main{max-width:1080px;margin:auto;padding:34px 5% 76px}header{display:flex;justify-content:space-between;font-size:13px;border-top:3px solid #222;padding:16px 0 7px}b{color:#bd3421}h1{font-size:clamp(28px,4vw,47px);letter-spacing:-.03em;line-height:1.26;overflow-wrap:anywhere;margin:20px 0 26px}ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(4,1fr);background:#212326;color:#f8f6f1}li{padding:18px 22px;font-size:13px}li strong{font-size:26px;display:block}section{background:white;margin-top:18px;padding:24px 3%;break-inside:avoid}h2{font-size:21px;margin:0 0 10px}p,footer{margin:6px 0 15px;color:#565857;overflow-wrap:anywhere}footer{margin-top:20px;font-size:13px}a{color:#a52d1c;display:inline-block;padding:6px 0;text-underline-offset:4px;margin-right:20px}.scroll{overflow-x:auto;margin-top:18px}table{width:100%;border-collapse:collapse;font-size:14px;white-space:nowrap}td,th{padding:9px 11px;text-align:right;border-bottom:1px solid #ddd}td:nth-child(-n+2),th:nth-child(-n+2){text-align:left}th{background:#f6f5f2}td:nth-child(2){white-space:normal;min-width:80px;overflow-wrap:anywhere}tr:last-child td{border-bottom:0}@media(max-width:650px){ul{grid-template-columns:1fr 1fr}li{padding:14px 18px}li strong{font-size:22px}section{padding:16px 4%}header{font-size:12px}main{padding-top:18px}}@media print{main{padding:0}section{padding:8px 0}.scroll{overflow:visible}table{font-size:10px}th,td{padding:4px}a{display:none}}'+
 '</style></head><body><main><header><strong>蜂鸟布场　/　交付核验</strong><b>'+(p.practice?'模拟演练 · 非现场验收':'内部使用')+'</b></header><h1>'+clean(p.title)+'</h1><ul>'+cards.map(([k,v])=>'<li>'+k+'<strong>'+v+'</strong></li>').join('')+'</ul>'+
 (price?'<section><h2>报价复算　'+cash(summary.gross)+'</h2><p>'+clean(signed(p))+'　·　未税 '+cash(summary.net)+'　+　税额 '+cash(summary.tax)+'。按数量和尺寸逐行复算到分，合计相符。</p>'+anchor('计价核验.csv','逐行复算')+steps.map(([f,title,rd])=>'<p>'+anchor(f,title)+'单项差异 '+rd.primary.length+' 处，连带差异 '+rd.related.length+' 处。</p>').join('')+'</section>':'')+
 '<section><h2>'+(p.practice?'模拟验收':'现场进度')+'</h2><p>待复核 '+stats.pending+' 处，需补拍 '+stats.wrong+' 处，未到位 '+stats.missing+' 处。共 '+submitted+' 条记录，含人工复核。</p>'+anchor('逐次打卡.csv','逐次打卡')+table(current)+'</section>'+
 (n?'<section><h2>印件回读</h2><p>逐份打开生成的印件，核对成品框、四边出血和八条裁切线。尺寸单位为毫米。</p>'+anchor('印前核验.csv','逐件明细')+table([['编号','物料','成品尺寸','四边出血','裁切线'],...press.slice(1).map(row=>[row[0],row[1],row[3]+' × '+row[4],row.slice(5,9).join(' / '),row[9]+' 条'])])+'</section>':'')+
 '<footer>回读结果仅对应本次出件。画面文字、材质、色样、实际数量和安装方向需另行确认。记录不含照片和备注。</footer></main></body></html>'
}
export async function prove(p,zip,{showPrice,signal,progress=()=>{}}){
 const expected=p.items.filter(i=>i.print)
 const parts=zip?unzipSync(zip,{filter:e=>e.name.toLowerCase().endsWith('.pdf')}):{}
 if(Object.keys(parts).length!==expected.length)throw Error('印件数量与点位不符')
 const press=[['物料编号','名称','份数','宽mm','高mm','左出血mm','上出血mm','右出血mm','下出血mm','裁切线','回读结果']]
 for(const [n,i] of expected.entries()){
  signal?.throwIfAborted()
  progress('回读印件 · '+i.code,(n+1)/(expected.length+1))
  const bytes=parts[i.code+'.pdf']
  if(!bytes)throw Error('未找到印件 '+i.code)
  press.push(await inspectPage(bytes,i))
  await defer()
 }
 const history=rowsFor(p),files={'逐次打卡.csv':csv(history)}
 if(expected.length)files['印前核验.csv']=csv(press)
 const steps=[]
 let summary=null
 if(showPrice){
  const {rows,ref}=calculate(p)
  files['计价核验.csv']=csv(rows);summary=ref
  const origin=p.importedOriginal
  const offers=[]
  if(origin&&(Array.isArray(origin.materials)||Array.isArray(origin.quote)&&origin.summary))offers.push(['导入时核价.pdf','导入时核价',{...p,original:{materials:origin.materials||source(p).materials,quote:origin.quote||source(p).quote,summary:origin.summary||source(p).summary}}])
  if(p.original)offers.push(['当前核价.pdf','当前核价',p])
  for(const [file,title,q] of offers){
   signal?.throwIfAborted()
   const rd=report(q)
   files[file]=await auditPaper(q,rd)
   steps.push([file,title,rd])
  }
 }
 files['交付核验.html']=html(p,{press,history,summary,steps,price:showPrice})
 return files
}
