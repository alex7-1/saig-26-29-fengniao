'use strict'
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
process.chdir(root)
const mode=process.argv[2]||'suite'
const outdir=path.resolve(process.argv[3]||'public')
fs.mkdirSync(outdir,{recursive:true})
const html=(entry,title)=>`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fbfbf9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#21211f" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<style>@media (prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;background:#21211f;color:#d2d2d0}}</style>
<title>${title}</title>
<link rel="icon" type="image/svg+xml" href="/bird.svg">
<link rel="stylesheet" href="/${entry}.css">
</head><body>
<div id="root"></div><script src="/${entry}.js"></script>
</body></html>`
const entryPoints=['ui/app.jsx']
if(['suite','site'].includes(mode))entryPoints.push('ui/field.jsx')
fs.writeFileSync(path.join(outdir,'index.html'),html('app','蜂鸟布场'))
if(entryPoints.length===2)fs.writeFileSync(path.join(outdir,'field.html'),html('field','现场打卡'))
fs.copyFileSync('ui/bird.svg',path.join(outdir,'bird.svg'))
if(mode==='suite')require('node:child_process').execFileSync(process.execPath,['tools/studio.cjs',path.join(outdir,'studio')],{cwd:root,windowsHide:true})
require('esbuild').buildSync({entryPoints,bundle:true,platform:'browser',format:'iife',jsx:'automatic',target:['chrome104','safari15.4'],outdir,define:{__EDITION__:JSON.stringify(mode),'process.env.NODE_ENV':'"production"'},minify:true,legalComments:'eof',sourcemap:false,logLevel:'info'})
// 明暗主题：自动换算的暗色规则 + 手工微调（ui/theme.css），只在 html[data-theme=dark] 下生效
const {darkCss}=require('./dark.cjs')
const themeCss=require('esbuild').transformSync(fs.readFileSync('ui/theme.css','utf8'),{loader:'css',minify:true}).code
for(const name of ['app.css','field.css']){
 const file=path.join(outdir,name)
 if(!fs.existsSync(file))continue
 const css=fs.readFileSync(file,'utf8')
 fs.writeFileSync(file,css+darkCss(css)+themeCss)
}
