'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=file=>fs.readFileSync(file,'utf8').trim()
function notices(){
 const list=['react','react-dom','scheduler','three','fflate','papaparse','read-excel-file','pdfjs-dist','qrcode','dijkstrajs','pdf-lib','@pdf-lib/upng','@pdf-lib/standard-fonts','@pdf-lib/fontkit','tslib','pako','mediabunny','lucide-react']
 const out=['蜂鸟布场 ｜ 第三方组件与字体','Riverside Text 是以 Noto Sans SC 为基础制作的字体子集。字形轮廓沿用原字体，字库已裁减，字形存储已重新对齐。',read('fonts/NotoSansSC-OFL.txt')]
 for(const k of list){
   const here=path.join('node_modules',k),v=JSON.parse(read(path.join(here,'package.json')))
   const target=fs.readdirSync(here).find(s=>/^(?:copyright|licen[cs]e|copying)(?:\.md|\.txt)?$/i.test(s))
   out.push('—'.repeat(48),k+' '+v.version+' · '+v.license,'https://registry.npmjs.org/'+k+'/-/'+k.split('/').at(-1)+'-'+v.version+'.tgz')
   if(k==='mediabunny')out.push('Mediabunny 按原版打包，源文件见上方同版本源码包的 src 目录。')
   if(target)out.push(read(path.join(here,target)))
   else if(k==='@pdf-lib/fontkit')out.push(read('notices/fontkit.txt'))
   else throw Error('missing licence for '+k)
 }
 return Buffer.from(out.join('\n\n')+'\n')
}
module.exports={notices}
