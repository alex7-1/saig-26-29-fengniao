'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {exhibition,market,press,source,challenge,report,problems,layoutIssues,printCheck,signature,visualKey}=require('../shared/design.cjs')
const {calc,caps}=require('../shared/audit.cjs')
const {publicData}=require('../lib/creative.cjs')
const {model,effort,drawModel,drawEffort}=require('../lib/account.cjs')
const {marked,bundle}=require('../lib/press.cjs')
const {PDFDocument}=require('pdf-lib')
const {unzipSync}=require('fflate')
test('场地尺寸、点位与含税合计各自独立',()=>{
 const a=exhibition(),b=market()
 assert.equal(a.items.length,8);assert.equal(b.items.length,13)
 for(const p of [a,b]){
  assert.deepEqual(problems(p),[])
  assert.equal(layoutIssues(p).length,0)
  assert.equal(report(p).issues.length,0)
 }
 assert.equal(source(a).summary.gross,'9611.94')
 assert.equal(source(b).summary.gross,'8747.87')
 a.items[0].price='151'
 assert.equal(source(a).summary.gross,'9795.11')
 assert.equal(source(b).summary.gross,'8747.87')
})
test('独立核价和五处找错',()=>{
 let seed=298
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let n=0;n<40;n++){
   const p=n%2?exhibition():market()
   p.original=challenge(p,rand)
   assert.equal(report(p).primary.length,5)
 }
 assert.equal(caps(105n),'壹元零伍分')
 assert.equal(caps(10001000102n),'壹亿零壹万零壹元零贰分')
})
test('更改参考图只影响对应点位，改价不动参考图',()=>{
 const p=exhibition(),o=p.items[0],j=p.items[1],key=visualKey(p),a=signature(p,o),b=signature(p,j)
 o.price='198';assert.equal(signature(p,o),a)
 o.ref={id:'fixture'}
 assert.notEqual(signature(p,o),a);assert.equal(signature(p,j),b)
 assert.equal(visualKey(p),key)
})
test('联网创作只用指定模型档位，仅接收用户确认的公开资料',()=>{
 assert.equal(model,'claude-opus-5-5')
 assert.equal(effort,'high')
 assert.equal(drawModel,'gpt-6.3-astra')
 assert.equal(drawEffort,'high')
 const input={topic:'花市',need:'户外展览',guests:40,width:12,height:5,depth:10,style:'手绘'}
 assert.throws(()=>publicData(input))
 assert.deepEqual(publicData({...input,consent:true,photo:'本机',items:[1],cost:18}),input)
 assert.throws(()=>publicData({...input,consent:true,need:'客户名：禁止传送'}))
})
test('缺稿、低清、裁边和原始画稿导出',async()=>{
 const p=press(),i=p.items[0]
 assert.equal(printCheck({...i,needsFile:true}).status,'missing')
 i.art={id:'a',width:300,height:180,format:'png'}
 assert.equal(printCheck(i).status,'bad')
 i.art.width=i.art.height=2100
 assert.equal(printCheck(i).status,'crop')
 i.art.approved=true
 assert.equal(printCheck(i).status,'ok')
 const data=Buffer.from('source')
 const zip=await bundle(p,{raw:id=>data},[i.code],true)
 assert.deepEqual(Buffer.from(unzipSync(zip)[i.code+'.png']),data)
})
test('单件校验成品及出血宽高',async()=>{
 const p=press(),i=p.items[0],doc=await PDFDocument.load(await marked(p,i,{}))
 const pg=doc.getPage(0)
 for(const [box,d] of [[pg.getTrimBox(),0],[pg.getBleedBox(),i.bleed*2]]){
  assert(Math.abs(box.width*25.4/72-i.w-d)<.001)
  assert(Math.abs(box.height*25.4/72-i.h-d)<.001)
 }
})
