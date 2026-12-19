'use strict'
// 文字改用 Claude Opus 5.5 后的离线检查：用假的网络层代替真实接口，不需要密钥，不花额度。
const test=require('node:test')
const assert=require('node:assert/strict')
delete process.env.FENGNIAO_TEXT
process.env.ANTHROPIC_API_KEY='test-key-offline'
const sent=[]
let next=null
const sse=(events)=>new Response(events.map(e=>'event: '+e.type+'\ndata: '+JSON.stringify(e)+'\n\n').join(''),{status:200,headers:{'content-type':'text/event-stream','request-id':'req_test'}})
const reply=({text='{}',model='claude-opus-5-5',stop='end_turn'}={})=>sse([
 {type:'message_start',message:{id:'msg_test',type:'message',role:'assistant',model,content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:120,output_tokens:1}}},
 {type:'content_block_start',index:0,content_block:{type:'text',text:''}},
 {type:'content_block_delta',index:0,delta:{type:'text_delta',text}},
 {type:'content_block_stop',index:0},
 {type:'message_delta',delta:{stop_reason:stop,stop_sequence:null},usage:{output_tokens:345}},
 {type:'message_stop'}
])
const failure=(status,type,code,message='x')=>new Response(JSON.stringify({type:'error',error:{type,message,...(code?{details:{error_code:code}}:{})},request_id:'req_test'}),{status,headers:{'content-type':'application/json','x-should-retry':'false'}})
globalThis.fetch=async(url,init={})=>{
 const u=new URL(String(url)),headers=new Headers(init.headers)
 sent.push({host:u.host,path:u.pathname,key:headers.get('x-api-key'),auth:headers.get('authorization'),body:init.body?JSON.parse(init.body):null})
 const r=typeof next==='function'?next(u):next
 if(r instanceof Error)throw r
 return r
}
const account=require('../lib/account.cjs')
const create=require('../lib/studio-create.cjs')
const creative=require('../lib/creative.cjs')
const signal=()=>new AbortController().signal
const brief={consent:true,topic:'虚构花店开业',need:'社区花店开业试饮，二十人',style:'浅绿',width:10,depth:8,height:3.5,guests:20}
async function reason(p){try{await p}catch(e){return [e.reason,e.message]}assert.fail('应当失败')}

test('文字走 Claude Opus 5.5 高档，地址固定为官方接口，格式按结构化输出',async()=>{
 const options=[0,1].map(i=>({title:'方向'+i,idea:'想法',flow:'流程',style:'风格',colors:['#112233','#445566','#778899']}))
 next=reply({text:JSON.stringify({advice:'先小范围试办。',question:'',options})})
 sent.length=0
 const r=await create.run('consult',brief,signal())
 assert.equal(r.model,'claude-opus-5-5');assert.equal(r.effort,'high');assert.equal(r.options.length,2)
 const s=sent.at(-1)
 assert.equal(s.host,'api.anthropic.com');assert.equal(s.path,'/v1/messages')
 // 官方开发包 1.23 起把密钥放在 Authorization 头里；只认 ANTHROPIC_API_KEY 这一把。
 assert.equal(s.key??s.auth?.replace(/^Bearer /,''),'test-key-offline')
 assert.equal(s.body.model,'claude-opus-5-5');assert.equal(s.body.stream,true)
 assert.equal(s.body.output_config.effort,'high')
 assert.equal(s.body.output_config.format.type,'json_schema')
 assert.deepEqual(s.body.output_config.format.schema,create.consultShape)
 assert.equal(s.body.fallbacks,undefined);assert.equal(s.body.temperature,undefined)
 assert(!JSON.stringify(s.body).includes('test-key-offline'))
})

test('方案点位按原规则读入，画图仍标出图模型',async()=>{
 const item={kind:'main',code:'A01',name:'主背景',place:'入口北侧',line:'花开有时',caption:'欢迎来店',material:'KT 板',w:3000,h:2400,foot:300,bleed:5,qty:1,face:'南',rot:0,x:.5,y:.2,paths:[{d:'M 10 10 L 90 90',stroke:1,width:2},{d:'M 20 80 Q 50 10 80 80 Z',fill:1}]}
 next=reply({text:JSON.stringify({slogan:'花开',concept:'思路',route:'动线',schedule:'安排',checks:'复核',colors:['#224433','#f7f3ea','#d9534f','#222222'],illustration:'叶脉',items:[item,{...item,kind:'unknown-kind',code:'A02',face:'东'}]})})
 const r=await create.run('design',brief,signal())
 assert.equal(r.model,'claude-opus-5-5');assert.equal(r.items.length,2)
 assert.equal(r.items[0].paths.length,2);assert.equal(r.items[1].kind,'custom');assert.equal(r.items[1].rot,90)
 assert.equal(account.drawModel,'gpt-6.3-astra');assert.equal(account.drawEffort,'high')
})

test('回包不是 claude-opus-5-5 时作废',async()=>{
 next=reply({text:'{}',model:'claude-opus-5'})
 assert.deepEqual(await reason(account.stream({text:'x',signal:signal()})),['access','回复不是 Opus 5.5 写的，结果没有采用。'])
})

test('拒答、截断和读不懂都给中文提示',async()=>{
 next=reply({text:'',stop:'refusal'})
 assert.deepEqual(await reason(account.stream({text:'x'})),['blocked','模型拒绝了这次内容，请改写公开描述再试。'])
 next=reply({text:'{"a":',stop:'max_tokens'})
 assert.deepEqual(await reason(account.stream({text:'x'})),['format','回复太长被截断，请重新生成。'])
 next=reply({text:'不是 JSON'})
 assert.deepEqual(await reason(create.run('consult',brief,signal())),['format','结果没通过核对，请重新生成。'])
})

test('密钥、额度、繁忙、网络和取消分别提示',async()=>{
 const cases=[
  [failure(401,'authentication_error'),'login','Claude 密钥无效，请本人换一个。'],
  [failure(402,'billing_error'),'balance','Claude 额度用完了，暂时不能生成文字。'],
  [failure(429,'rate_limit_error','linked_organization_spend_limit_reached'),'balance','Claude 额度用完了，暂时不能生成文字。'],
  [failure(400,'invalid_request_error',null,'Your credit balance is too low to access the Anthropic API.'),'balance','Claude 额度用完了，暂时不能生成文字。'],
  [failure(429,'rate_limit_error'),'limit','Claude 正忙，请稍后再试。'],
  [failure(529,'overloaded_error'),'limit','Claude 正忙，请稍后再试。'],
  [failure(404,'not_found_error'),'access','这个密钥用不了 Opus 5.5，请检查账户。'],
  [failure(403,'permission_error'),'access','这个密钥用不了 Opus 5.5，请检查账户。']
 ]
 for(const [r,why,text] of cases){next=r;assert.deepEqual(await reason(account.stream({text:'x'})),[why,text],why)}
 next=new TypeError('fetch failed')
 assert.deepEqual(await reason(account.stream({text:'x'})),['network','连不上 Claude，请检查网络再试。'])
 const c=new AbortController();c.abort()
 assert.equal((await reason(account.stream({text:'x',signal:c.signal})))[0],'cancelled')
})

test('账号检查只读模型信息，不花额度；没有密钥时直接提示',async()=>{
 next=u=>u.pathname==='/v1/models/claude-opus-5-5'?new Response(JSON.stringify({type:'model',id:'claude-opus-5-5',display_name:'Claude Opus 5.5',created_at:'2026-01-01T00:00:00Z'}),{status:200,headers:{'content-type':'application/json'}}):failure(500,'api_error')
 sent.length=0
 assert.deepEqual(await account.stream({probe:true}),{connected:true,model:'claude-opus-5-5',effort:'high',account:'api-key'})
 assert.equal(sent.length,1);assert.equal(sent[0].path,'/v1/models/claude-opus-5-5')
 const key=process.env.ANTHROPIC_API_KEY;delete process.env.ANTHROPIC_API_KEY
 assert.deepEqual(await reason(account.stream({probe:true})),['missing','没有找到 Claude 密钥，请本人设好后重开程序。'])
 assert.equal(creative.info().find(m=>m.id==='plan').name,'Claude Opus 5.5 · 高')
 assert.equal(creative.info().find(m=>m.id==='art').name,'GPT-6.3 Astra · 高')
 process.env.ANTHROPIC_API_KEY=key
})

test('概念图复核带图发给 Claude',async()=>{
 next=reply({text:JSON.stringify({title:'花开有时',match:true,tip:'标题清楚'})})
 const png=Buffer.from('89504e470d0a1a0a0000000d49484452','hex')
 const r=await creative.critique(png,'花开有时',signal())
 assert.deepEqual(r,{title:'花开有时',match:true,tip:'标题清楚'})
 const body=sent.at(-1).body
 assert.equal(body.messages[0].content[0].type,'image');assert.equal(body.messages[0].content[0].source.media_type,'image/png')
})

test('正式站后台任务上线后文字走 Claude，设 FENGNIAO_TEXT=codex 可临时退回',()=>{
 delete process.env.FENGNIAO_TEXT
 require('../ops/worker.cjs')
 assert.equal(process.env.FENGNIAO_TEXT,undefined)
 assert.equal(account.textProvider(),'claude')
 process.env.FENGNIAO_TEXT='codex'
 assert.equal(account.textProvider(),'codex')
 assert.equal(account.fault('format').message,'这次回复未能完整读入，请重新生成。')
 delete process.env.FENGNIAO_TEXT
})
