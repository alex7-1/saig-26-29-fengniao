'use strict'
// Recreate public redistributable components only in an empty checkout.
// No account data, paid calls, execution of downloaded scripts, or business files.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const app=path.resolve(__dirname,'../app'),cache=path.resolve(__dirname,'../cache'),working=path.join(cache,'public-dependencies')
const digest=buf=>crypto.createHash('sha256').update(buf).digest('hex')
const specs=[
 ['runtime/node.exe','https://nodejs.org/dist/v24.20.0/win-x64/node.exe','5c976096e04e5c2c1f091938926234cc9fbebfe9787ddd149351b3b0ecc707b5','standard.exe'],
 ['runtime/LICENSE.txt','https://raw.githubusercontent.com/nodejs/node/v24.20.0/LICENSE','ed34dd8e3f0a78dbaf00d0444ce8e285b015b765379c2e17880455f70370f8e9','LICENSE.txt'],
 ['vendor/vision_model_quantized.onnx','https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx','583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299','reference.onnx'],
 ['vendor/clip-license.txt','https://raw.githubusercontent.com/openai/CLIP/main/LICENSE','987e63b32f6c89ff5160e429458a872ff048e6860b590a3912e938f9da8f14db','clip-license.txt'],
 ['notices/GPL-3.0-only.txt','https://raw.githubusercontent.com/spdx/license-list-data/main/text/GPL-3.0-only.txt','fb981668c18a279e285fc4d83fba1e836cc84dd4daa73c9697d3cfd2d8aca6e0','GPL-3.0-only.txt'],
 ['notices/LGPL-3.0-only.txt','https://raw.githubusercontent.com/spdx/license-list-data/main/text/LGPL-3.0-only.txt','996af0513df21f7496288951c41428a03c174e9e4a9d63665c57d670f845ccb1','LGPL-3.0-only.txt'],
 ['notices/onnx-third-party.txt','https://raw.githubusercontent.com/microsoft/onnxruntime/v1.31.1/ThirdPartyNotices.txt','143764b952fdb1a7c69ce653bfba74a7744d6a8a573bfb73e235fba356c83de3','onnx-third-party.txt']
]
function restore(local){
 const source=local?path.resolve(local):working
 fs.mkdirSync(working,{recursive:true})
 for(const [rel,url,expected,k] of specs){
   const f=path.join(app,rel),copy=path.join(source,k)
   if(fs.existsSync(f)){
     if(digest(fs.readFileSync(f))!==expected)throw Error('本地版本不同，未覆盖 '+rel)
     console.log('match',rel);continue
   }
   if(!local)execFileSync('curl.exe',['--silent','--show-error','--fail','--location','--proto','=https','--proto-redir','=https','--retry','3','--max-time','420','--output',copy,url],{windowsHide:true,stdio:'inherit'})
   let bytes=fs.readFileSync(copy)
   if(k==='LICENSE.txt')bytes=Buffer.from(bytes.toString('utf8').split(/\r?\n/).join('\r\n'))
   if(digest(bytes)!==expected)throw Error('公开文件校验失败 '+rel)
   fs.mkdirSync(path.dirname(f),{recursive:true})
   fs.writeFileSync(f,bytes,{flag:'wx'})
   console.log('restored',rel)
 }
}
if(require.main===module)restore(process.argv[2])
module.exports={restore,specs}
