'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {zipSync,strToU8,unzipSync}=require('fflate')
const root=path.resolve(__dirname,'..'),dist=path.join(root,'../cache/connector')
fs.mkdirSync(dist,{recursive:true})
const files=['helper/连接蜂鸟.cmd','helper/app.html','helper/serve.cjs','lib/account.cjs','lib/creative.cjs','lib/studio-create.cjs','shared/design.cjs','shared/images.cjs','shared/audit.cjs','runtime/node.exe','runtime/LICENSE.txt']
// 文字创作用的 Claude 官方开发包及运行依赖，与 work/qa/package.cjs 的筛选一致。密钥只从本机环境变量读，不进包。
const modules={'@anthropic-ai/sdk':/^(?!src\/).+\.js$/,'@opentelemetry/api':/^dist\/.*\.cjs$/,'standardwebhooks':/^dist\/.*\.js$/,'@stablelib/base64':/^lib\/.*\.js$/,'fast-sha256':/^sha256\.js$/}
for(const [m,re] of Object.entries(modules)){
 const base=path.join(root,'node_modules',m)
 for(const f of fs.readdirSync(base,{recursive:true,withFileTypes:true})){
  if(!f.isFile())continue
  const rel=path.relative(base,path.join(f.parentPath,f.name)).replaceAll('\\','/')
  if(re.test(rel)||/^(LICENSE[^/]*|package\.json)$/i.test(rel))files.push('node_modules/'+m+'/'+rel)
 }
}
const box={}
for(const k of files){
 const bytes=fs.readFileSync(path.join(root,k))
 box[k.endsWith('.cmd')?'连接蜂鸟.cmd':k]=k.endsWith('.cmd')?strToU8(bytes.toString('utf8').replace(/\r?\n/g,'\r\n')):new Uint8Array(bytes)
}
box['使用说明.txt']=strToU8('蜂鸟布场 · Windows 64 位个人创作连接器\r\n\r\n1. 在这台电脑上设好本人的 Claude 密钥：在 Windows「编辑账户的环境变量」里新建 ANTHROPIC_API_KEY，值填本人的密钥。要画概念图，再安装 OpenAI 官方 Codex 客户端，用自己的 ChatGPT 账号登录。\r\n2. 解压全部文件，双击“连接蜂鸟.cmd”。\r\n3. 在打开的页面点“进入工作台”。在同一个浏览器里打开之前的项目，或新建一个项目。\r\n4. 点“定制创作”，只填可公开的主题、需求、风格和场地数字。每次创作需要确认。文字使用本人的 Claude Opus 5.5 高档额度；概念图使用本人的 GPT-6.3 Astra 高档额度，出图后由 Claude 复核标题。\r\n5. 结束后点“断开连接”或关闭黑色启动窗口。换电脑前先在工作台下载自己的项目。\r\n\r\n密钥和账号只留在本机，不要发给别人。连接器不接收现场照片、原稿和价目表。画册、漫游、视频、报价和印刷无需安装连接器。\r\n随包的 Node.js 运行环境许可见 runtime/LICENSE.txt，Claude 官方开发包及依赖的许可见 node_modules 内各自目录。')
// Pin the ZIP's local DOS timestamp to this release so identical files always
// yield the same public download URL, including on machines in other zones.
const buf=zipSync(box,{level:5,mtime:new Date(2026,11,18,17,35,2)})
const unpack=unzipSync(buf);for(const [n,b] of Object.entries(box))if(Buffer.compare(b,unpack[n]))throw Error('zip verification failed')
const hash=crypto.createHash('sha256').update(buf).digest('hex')
const name='studio-'+hash.slice(0,12)+'.zip'
fs.writeFileSync(path.join(dist,name),buf)
fs.writeFileSync(path.join(dist,'bundle.json'),JSON.stringify({name,hash,size:buf.length}))
console.log(buf.length,hash.slice(0,12),Object.keys(box).length+' files')
