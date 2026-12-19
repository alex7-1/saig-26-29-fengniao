'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),esbuild=require('esbuild')
const base=path.resolve(__dirname,'..')
process.chdir(base)
const out=path.resolve(process.argv[2]||'../cache/www')
const dir=s=>{fs.mkdirSync(s,{recursive:true});return s}
const write=(k,data)=>{const file=path.join(out,k);dir(path.dirname(file));fs.writeFileSync(file,data)}
const usesFonts=fs.existsSync('studio/pdf.js')
// 明暗主题：编译后的每份样式表末尾追加自动换算的暗色规则，再接手工微调（studio/theme.css）
const {darkCss}=require('./dark.cjs')
const themeCss=esbuild.transformSync(fs.readFileSync('studio/theme.css','utf8'),{loader:'css',minify:true}).code
const themed=text=>text+darkCss(text)+themeCss
const themeHead='<meta name="color-scheme" content="light dark"><style>@media (prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;background:#21211f;color:#d2d2d0}:root:not([data-theme=light]) .fn-opening{color:#d2d2d0}:root:not([data-theme=light]) .fn-opening b{color:#ff7f6a}}</style>'
const assets=new Map()
const asset=(label,file)=>{const data=fs.readFileSync(file),sha=crypto.createHash('sha256').update(data).digest('hex').slice(0,12),name='assets/'+label+'-'+sha+(file.endsWith('.mjs')?'.js':path.extname(file));assets.set(name,data);return './'+name}
const fontFolder=fs.existsSync('fonts/bird-regular.woff')?'fonts':'../cache/type'
const resources=usesFonts?{font:asset('regular',fontFolder+'/bird-regular.woff'),extended:asset('extended',fontFolder+'/bird-extended.woff'),license:asset('OFL','fonts/NotoSansSC-OFL.txt')}:{}
const notices=require('./notices.cjs').notices()
const legal='assets/licenses-'+crypto.createHash('sha256').update(notices).digest('hex').slice(0,12)+'.txt'
assets.set(legal,notices)
resources.notices='./'+legal
if(usesFonts)resources.worker=asset('reader','node_modules/pdfjs-dist/build/pdf.worker.min.mjs')
const connFile='../cache/connector/bundle.json'
if(fs.existsSync(connFile)){
 const conn=JSON.parse(fs.readFileSync(connFile,'utf8'))
 if(!/^studio-[a-f0-9]{12}\.zip$/.test(conn.name))throw Error('connector name')
 resources.connector='/tools/'+conn.name
}else resources.connector=''
const player=esbuild.buildSync({entryPoints:['studio/tour-entry.js'],write:false,bundle:true,platform:'browser',format:'iife',target:'es2020',minify:true}).outputFiles[0].text
const playerCSS=['tour','order'].map(name=>fs.readFileSync('studio/'+name+'.css','utf8')).join('\n')
const program=esbuild.buildSync({entryPoints:['studio/main.jsx'],outdir:out,write:false,platform:'browser',format:'esm',splitting:true,entryNames:'[name]-[hash]',chunkNames:'part-[hash]',jsx:'automatic',bundle:true,target:['chrome113','safari16.4'],minify:process.env.FN_DEV!=='1',legalComments:'eof',define:{'process.env.NODE_ENV':'"production"',__DEBUG_LOCAL__:String(process.env.FN_DEV==='1'),__DESKTOP__:String(!!process.argv[2]),__RESOURCES__:JSON.stringify(resources),__PLAYER_JS__:JSON.stringify(player),__PLAYER_CSS__:JSON.stringify(playerCSS)}})
const rel=f=>path.relative(out,f.path).split(path.sep).join('/')
const main=ext=>rel(program.outputFiles.find(f=>rel(f).startsWith('main-')&&f.path.endsWith(ext)))
const names=[]
function save(k,d){write(k,d);names.push(k)}
const cssOut=new Map(program.outputFiles.filter(f=>f.path.endsWith('.css')).map(f=>[rel(f),themed(f.text)]))
for(const f of program.outputFiles)save(rel(f),cssOut.get(rel(f))??f.contents)
for(const [k,v] of assets)save(k,v)
save('bird.svg',fs.readFileSync('ui/bird.svg'))
let initial='',header='',styles='<link rel="stylesheet" href="./'+main('.css')+'">'
if(!process.argv[2]){
 // Pre-render the actual new-project form. Only the empty form is compiled
 // into the public site. Boot needs neither a database nor a model connection.
 const compiler=esbuild.buildSync({
  stdin:{resolveDir:base,contents:"import {createElement} from 'react'; import {renderToStaticMarkup} from 'react-dom/server'; import {Home} from './studio/home.jsx'; process.stdout.write(renderToStaticMarkup(createElement(Home,{})))"},
  loader:{'.css':'empty'},platform:'node',bundle:true,jsx:'automatic',write:false,format:'cjs',target:'node22',
  external:['react','react-dom','lucide-react'],define:{'process.env.NODE_ENV':'"production"',__DEBUG_LOCAL__:'false',__DESKTOP__:'false',__RESOURCES__:JSON.stringify(resources),'location.hostname':'""','location.hash':'""','location.pathname':'"/"'}
 })
 const run=require('node:child_process').execFileSync
 const markup=run(process.execPath,['-'],{cwd:base,input:compiler.outputFiles[0].contents,windowsHide:true,env:{...process.env,NODE_ENV:'production'},maxBuffer:5e6}).toString().replace(/^<link [^>]+>/,'')
 if(!markup.includes('新建布场')||!markup.includes('导入项目')||/<script/i.test(markup))throw Error('invalid empty workspace')
 const startup=esbuild.buildSync({entryPoints:['studio/first.js'],write:false,minify:true,bundle:true,platform:'browser',format:'iife',target:'es2020'}).outputFiles[0].contents
 const boot='part-'+crypto.createHash('sha256').update(startup).digest('hex').slice(0,8).toUpperCase()+'.js'
 save(boot,startup)
 const refs=new Map(program.outputFiles.map(f=>[rel(f),f]))
 const seen=new Set()
 const visit=k=>{
   const f=refs.get(k)
   if(!f||seen.has(k))return
   seen.add(k)
   for(const a of f.text.matchAll(/(?:from\s*|import\s*)["']\.\/(part-[A-Z0-9]{8}\.js)["']/g))visit(a[1])
 }
 visit(main('.js'))
 const preload=[...seen].sort((a,b)=>refs.get(b).contents.length-refs.get(a).contents.length)
 header='<link rel="preload" href="./'+boot+'" as="script" fetchpriority="high">'
 header+='<style>.fn-opening{margin:12vh auto;padding:24px;max-width:720px;color:#232323;font:16px/1.6 system-ui,sans-serif}.fn-opening b{display:block;color:#c73824;margin-bottom:12px;font-size:23px}</style>'
 initial='<main class="fn-opening"><b>蜂鸟布场</b>正在打开…<noscript>请允许浏览器运行脚本，再重新打开。</noscript></main><template id="first-screen">'+markup+'</template>'
 initial+='</div><script src="./'+boot+'"></script>'
 // A separate render-blocking CSS request stalled even the small form on
 // mobile. Send exactly the compiled stylesheet with the public document.
 // Start fetching modules while the document is still streaming.
 header+=preload.map(k=>'<link rel="modulepreload" href="./'+k+'">').join('')
 const css=cssOut.get(main('.css'))
 if(/<\/style|<\/head|<\/body/i.test(css))throw Error('invalid embedded stylesheet')
 styles='<style data-workspace="'+main('.css')+'">'+css+'</style>'
}else initial='</div>'
save('index.html',`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#fcfbf7" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#21211f" media="(prefers-color-scheme: dark)">${themeHead}<meta name="description" content="从场地布置、物料报价到印刷和现场验收。蜂鸟布场，活动展陈工作台。"><title>蜂鸟布场 · 展陈工作台</title><link rel="icon" href="./bird.svg" type="image/svg+xml">${header}${styles}</head><body><div id="root">${initial}<script type="module" src="./${main('.js')}"></script></body></html>`)
if(!process.argv[2]&&process.env.FN_DEV!=='1'){
 const release=dir('../cache/publish')
 const manifest=names.sort().map(k=>crypto.createHash('sha256').update(fs.readFileSync(path.join(out,k))).digest('hex')+'  '+k).join('\n')+'\n'
 fs.writeFileSync(path.join(release,'manifest.sha256'),manifest)
 require('node:child_process').execFileSync('tar.exe',['-cf',path.resolve(release,'web.tar'),'-C',out,...names],{windowsHide:true})
 console.log(names.length+' public files',fs.statSync(path.join(release,'web.tar')).size,'bytes',main('.js'))
}
