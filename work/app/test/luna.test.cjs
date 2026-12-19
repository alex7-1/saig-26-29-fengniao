'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {frontSpace,source,signature,report,snapshot,printCheck,visualKey}=require('../shared/design.cjs')
const {pyramid}=require('../lib/align.cjs')
const {compare}=require('../lib/matcher.cjs')
function empty(){
 const d=[
  [4800,2400,'228.65','㎡'],[800,1800,'362.50','块'],[2000,900,'112.75','㎡'],[800,1600,'339.80','块'],
  [900,1800,'205.35','㎡'],[900,1800,'205.35','㎡'],[900,1800,'205.35','㎡'],
  [650,1500,'295.60','套'],[1500,800,'112.75','㎡'],[1800,900,'112.75','㎡']
 ]
 return {title:'声音展',venue:'一号厅',width:18000,depth:15000,height:5000,theme:'orbit',items:d.map(([w,h,price,unit],k)=>{
  const n=String(k+1).padStart(2,'0')
  return {id:'P'+n,code:'MO-'+n,place:'朝南',kind:'welcome',print:true,word:'展',name:'物料'+n,material:'硬板',w,h,price,unit,foot:500,bleed:k===0?10:5,rot:0,qty:1,rate:'6',x:k===1?6250:9500,y:k===1?11550:1250}
 })}
}
test('southbound plaque with shallow standing space',()=>{
 const p=empty(),i=p.items[1]
 assert.deepEqual(frontSpace(p,i),{id:i.id,face:'南',gap:3200,to:'南侧边界',close:false})
 i.y=14250;assert(frontSpace(p,i).close)
 assert.equal(frontSpace(p,i).gap,500)
 i.place='南门右侧';assert.equal(frontSpace(p,i),null)
 i.place='面向东南';assert.equal(frontSpace(p,i),null)
})
test('same axis overlap and all facing directions',()=>{
 const p=empty(),i=p.items[1],a=p.items[0]
 p.items=[i,a];a.x=i.x;a.y=i.y-1100;i.place='朝北'
 assert.deepEqual(frontSpace(p,i),{id:i.id,face:'北',gap:600,to:a.id,close:true})
 i.place='朝东';assert.equal(frontSpace(p,i),null)
 i.rot=90;assert.equal(frontSpace(p,i).gap,11500)
 i.place='正对西';assert.equal(frontSpace(p,i).gap,6000)
 a.rot=90;a.y=i.y;a.x=i.x-1000;assert.equal(frontSpace(p,i).gap,500)
})
test('line rounding across area, kit and unit prices',()=>{
 const p=empty(),s=source(p)
 assert.equal(s.quote[0].area,'11.52');assert.equal(s.quote[1].area,'')
 assert.deepEqual(s.summary,{net:'5150.87',tax:'309.06',gross:'5459.93',upper:'伍仟肆佰伍拾玖元玖角叁分'})
})
test('five independent issues and clean audit after correction',()=>{
 const p=empty();p.original=snapshot(p)
 assert.equal(report(p).issues.length,0)
 const r=p.original.quote
 r[0].area='11.25';r[2].qty='2';r[5].price='250.35';r.splice(8,1)
 p.original.summary.upper='伍仟肆佰伍拾玖元叁角玖分'
 assert.deepEqual(report(p).primary.map(q=>q.field).sort(),['area','missing','price','qty','upper'])
 p.original=snapshot(p);assert.equal(report(p).issues.length,0)
})
test('moving one sign preserves other site checks and does not change price',()=>{
 const p=empty(),i=p.items[1]
 const price=source(p).summary,stamp=p.items.map(k=>signature(p,k)),scene=visualKey(p)
 i.y=14250;assert.notEqual(visualKey(p),scene)
 assert.deepEqual(p.items.filter((k,j)=>signature(p,k)!==stamp[j]).map(k=>k.id),['P02'])
 assert.deepEqual(source(p).summary,price)
 i.needsFile=true;assert.equal(printCheck(i).status,'missing')
 i.art={id:'a',vector:true,width:810,height:1810};assert.equal(printCheck(i).status,'ok')
 i.art.height=900;assert.equal(printCheck(i).status,'crop')
})
test('a replaced glyph cannot be hidden behind a similar overall colour',()=>{
 function bands(changed){
  const rgb=Buffer.alloc(224*224*3)
  for(let y=0;y<224;y++)for(let x=0;x<224;x++){
   const j=y*224+x,flag=changed&&x>=61&&x<80&&y>95&&y<109
   let c=((x*7+y*13+Math.floor(x/31)**2)%52<16)!==flag?218:34
   rgb[3*j]=rgb[3*j+1]=rgb[3*j+2]=c
  }
  return {pyramid:pyramid(rgb),aspect:1,std:.3,light:.42,edge:.14,hist:[1],central:[1],blocks:[.44],v:[1]}
 }
 const a=bands(false)
 assert.equal(compare(a,a).status,'done')
 assert.equal(compare(a,bands(true)).status,'pending')
})
