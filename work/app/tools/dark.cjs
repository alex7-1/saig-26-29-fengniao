'use strict'
// 暗色主题生成器。
// 原样式里有大量写死的浅色。这里在构建时逐条读取编译后的样式表，只挑出跟颜色有关的声明，
// 按“背景 / 文字 / 边线 / 阴影”分别换算成暗色，包在 :root[data-theme=dark] 下面追加到同一份样式末尾。
// 所有颜色规则都加同样的前缀，原来谁覆盖谁的顺序不变；浅色模式完全不受影响。
// 颜色换算在 OKLab 里做：只动明度，尽量保留色相，超出 sRGB 时降饱和度。

const DARK=':root[data-theme=dark]'

// ---------- 颜色换算 ----------
const NAMED={white:[255,255,255],black:[0,0,0],red:[255,0,0],gray:[128,128,128],grey:[128,128,128],silver:[192,192,192],whitesmoke:[245,245,245],gainsboro:[220,220,220],lightgray:[211,211,211],lightgrey:[211,211,211],darkgray:[169,169,169],orange:[255,165,0],green:[0,128,0],blue:[0,0,255],yellow:[255,255,0],ivory:[255,255,240],snow:[255,250,250],beige:[245,245,220],linen:[250,240,230]}
const lin=c=>(c/=255)<=0.04045?c/12.92:((c+0.055)/1.055)**2.4
const gam=c=>255*(c<=0.0031308?12.92*c:1.055*c**(1/2.4)-0.055)
function toLab([r,g,b]){
 r=lin(r);g=lin(g);b=lin(b)
 const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b)
 return [0.2104542553*l+0.7936177850*m-0.0040720468*s,1.9779984951*l-2.4285922050*m+0.4505937099*s,0.0259040371*l+0.7827717662*m-0.8086757660*s]
}
function fromLab([L,A,B]){
 const l=(L+0.3963377774*A+0.2158037573*B)**3,m=(L-0.1055613458*A-0.0638541728*B)**3,s=(L-0.0894841775*A-1.2914855480*B)**3
 return [gam(4.0767416621*l-3.3077115913*m+0.2309699292*s),gam(-1.2684380046*l+2.6097574011*m-0.3413193965*s),gam(-0.0041960863*l-0.7034186147*m+1.7076147010*s)]
}
const inGamut=c=>c.every(v=>v>=-0.5&&v<=255.5)
// 明度 L、饱和度 C、色相 h → sRGB；超出范围就逐步降饱和度
function lch(L,C,h){
 L=Math.min(1,Math.max(0,L))
 let lo=0,hi=C,rgb=fromLab([L,C*Math.cos(h),C*Math.sin(h)])
 if(!inGamut(rgb)){for(let i=0;i<18;i++){const mid=(lo+hi)/2,t=fromLab([L,mid*Math.cos(h),mid*Math.sin(h)]);if(inGamut(t))lo=mid;else hi=mid};rgb=fromLab([L,lo*Math.cos(h),lo*Math.sin(h)])}
 return rgb.map(v=>Math.round(Math.min(255,Math.max(0,v))))
}
function parse(tok){
 tok=tok.trim().toLowerCase()
 if(NAMED[tok])return [...NAMED[tok],1]
 let m=tok.match(/^#([0-9a-f]{3,8})$/)
 if(m){
  let h=m[1]
  if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('')
  if(h.length!==6&&h.length!==8)return null
  return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),h.length===8?parseInt(h.slice(6,8),16)/255:1]
 }
 m=tok.match(/^rgba?\(([^)]*)\)$/)
 if(m){
  const p=m[1].split(/[\s,/]+/).filter(Boolean)
  if(p.length<3)return null
  const ch=v=>v.endsWith('%')?parseFloat(v)*2.55:parseFloat(v)
  const a=p[3]===undefined?1:p[3].endsWith('%')?parseFloat(p[3])/100:parseFloat(p[3])
  const out=[ch(p[0]),ch(p[1]),ch(p[2]),a]
  return out.some(Number.isNaN)?null:out
 }
 return null
}
function fmt([r,g,b],a){
 const hex=v=>v.toString(16).padStart(2,'0')
 if(a>=0.999)return '#'+hex(r)+hex(g)+hex(b)
 return '#'+hex(r)+hex(g)+hex(b)+hex(Math.round(Math.max(0,Math.min(1,a))*255))
}
const bgNeutral=L=>0.235+(1-L)*0.65
// role: bg 背景面、fg 文字、border 边线、shadow 阴影、auto 图形填充（按深浅猜）、keep 品牌色
function mapColor(tok,role){
 const c=parse(tok)
 if(!c)return tok
 const [r,g,b,a]=c
 if(a===0)return tok
 const [L,A,B]=toLab([r,g,b]),C=Math.hypot(A,B),h=Math.atan2(B,A)
 const sat=C>0.06
 let out
 if(role==='auto')role=L>=0.6?'bg':'fg'
 if(role==='keep')return tok
 if(role==='shadow'){
  if(L<0.5)return fmt([r,g,b],Math.min(0.85,a*1.6))
  role='bg'
 }
 if(role==='bg'){
  if(a<0.25&&L<0.5)out=lch(0.92,Math.min(C,0.04),h)          // 浅底上的淡深色叠层（悬停、细线）→ 暗底上的淡浅色叠层
  else if(a<0.7&&L<0.5)return fmt([r,g,b],Math.min(0.8,a*1.35)) // 半透明深色遮罩：保持深色，略加重
  else if(sat&&L<0.8)out=[r,g,b]                               // 鲜艳色块（按钮、色票）保持
  else if(sat)out=lch(bgNeutral(L)+0.05,Math.min(C*0.7,0.07),h) // 浅色提示底 → 带同色相的暗底
  else if(L>=0.5)out=lch(bgNeutral(L),C*0.6,h)                 // 白、米白、浅灰面 → 深灰面
  else if(L>=0.3)out=[r,g,b]
  else out=lch(0.33+L*0.1,C,h)                                 // 纯黑、近黑块 → 抬亮一点，和页面底色分开
 }else if(role==='fg'){
  if(sat)out=L>=0.72?[r,g,b]:lch(0.74,Math.min(C,0.17),h)
  else if(L>=0.75)out=[r,g,b]                                  // 本来就是放在深色上的浅字
  else out=lch(0.98-0.45*L,C*0.6,h)
 }else if(role==='border'){
  if(sat)out=L>=0.6?[r,g,b]:lch(0.66,Math.min(C,0.17),h)
  else if(L>=0.5)out=lch(0.29+(1-L)*0.6,C*0.6,h)
  else out=lch(0.98-0.45*L,C*0.6,h)
 }
 return fmt(out,a)
}

// ---------- 样式表解析 ----------
const COLOR_RE=/#[0-9a-fA-F]{3,8}\b|rgba?\([^()]*\)|(?<![\w-])(?:white|black|red|gray|grey|silver|whitesmoke|gainsboro|lightgr[ae]y|darkgray|orange|green|blue|yellow|ivory|snow|beige|linen)(?![\w-])/gi
// 把 url(...) 先藏起来，避免改到图标数据；颜色词前后不能连着字母或连字符，避免改到变量名（如 --ink-black）
function mask(value){
 const saved=[]
 const out=value.replace(/url\((?:[^()'"]|'[^']*'|"[^"]*")*\)/gi,m=>(saved.push(m),'\u0000'+(saved.length-1)+'\u0000'))
 return {out,restore:s=>s.replace(/\u0000(\d+)\u0000/g,(_,i)=>saved[i])}
}
function splitTop(s,sep){
 const parts=[];let depth=0,q='',cur=''
 for(const ch of s){
  if(q){cur+=ch;if(ch===q)q='';continue}
  if(ch==='"'||ch==="'"){q=ch;cur+=ch;continue}
  if(ch==='('||ch==='[')depth++
  else if(ch===')'||ch===']')depth--
  if(ch===sep&&depth===0){parts.push(cur);cur='';continue}
  cur+=ch
 }
 parts.push(cur)
 return parts
}
function readBlock(css,i){
 // i 指向 '{' 之后；返回匹配 '}' 的位置
 let depth=1,q=''
 for(;i<css.length;i++){
  const ch=css[i]
  if(q){if(ch==='\\'){i++;continue}if(ch===q)q='';continue}
  if(ch==='"'||ch==="'"){q=ch;continue}
  if(ch==='/'&&css[i+1]==='*'){i=css.indexOf('*/',i+2)+1;if(i===0)i=css.length;continue}
  if(ch==='{')depth++
  else if(ch==='}'&&--depth===0)return i
 }
 return css.length
}
function parseSheet(css){
 const nodes=[];let i=0
 while(i<css.length){
  if(/\s/.test(css[i])){i++;continue}
  if(css.startsWith('/*',i)){const e=css.indexOf('*/',i+2);i=e<0?css.length:e+2;continue}
  let j=i,q='',paren=0
  for(;j<css.length;j++){
   const ch=css[j]
   if(q){if(ch==='\\'){j++;continue}if(ch===q)q='';continue}
   if(ch==='"'||ch==="'"){q=ch;continue}
   if(ch==='(')paren++
   else if(ch===')')paren--
   else if(paren===0&&(ch==='{'||ch===';'))break
  }
  const prelude=css.slice(i,j).trim()
  if(css[j]!=='{'){i=j+1;continue}
  const end=readBlock(css,j+1),body=css.slice(j+1,end)
  i=end+1
  if(prelude[0]==='@'){
   const name=prelude.slice(1).split(/[\s(]/)[0].toLowerCase()
   if(['media','supports','container','layer','document'].includes(name))nodes.push({at:prelude,children:parseSheet(body)})
   continue // keyframes、font-face 等跳过
  }
  nodes.push({selector:prelude,body})
 }
 return nodes
}

// ---------- 声明换算 ----------
const ROLE={
 color:'fg','caret-color':'fg','-webkit-text-fill-color':'fg','text-decoration-color':'fg','text-emphasis-color':'fg','accent-color':'keep',
 background:'bg','background-color':'bg','background-image':'bg',
 'border-color':'border','border-top-color':'border','border-right-color':'border','border-bottom-color':'border','border-left-color':'border','outline-color':'border','column-rule-color':'border',
 'border-block-color':'border','border-inline-color':'border','border-block-start-color':'border','border-block-end-color':'border','border-inline-start-color':'border','border-inline-end-color':'border',
 'box-shadow':'shadow','text-shadow':'shadow',fill:'auto',stroke:'auto','stop-color':'auto','flood-color':'auto','scrollbar-color':'bg'
}
const BORDER_SHORT={border:'border-color','border-top':'border-top-color','border-right':'border-right-color','border-bottom':'border-bottom-color','border-left':'border-left-color',outline:'outline-color','column-rule':'column-rule-color','border-block':'border-block-color','border-inline':'border-inline-color','border-block-start':'border-block-start-color','border-block-end':'border-block-end-color','border-inline-start':'border-inline-start-color','border-inline-end':'border-inline-end-color'}
// 变量按名字猜本来的用途
function varRole(name){
 const t=name.slice(2).toLowerCase().split('-')
 if(t[0]==='bg')return 'bg'
 const any=list=>t.some(w=>list.includes(w))
 if(any(['accent','lit','mark','select','brand','danger','warn','ok','red','orange','green','blue','gold','teal','sun']))return 'keep'
 if(any(['line','border','rule','control','input','status','stroke','handle','outline','edge']))return 'border'
 if(any(['ink','dim','text','fg','glyph','muted','sub','row','mono','label','caption']))return 'fg'
 return 'bg'
}
function hasColor(v){COLOR_RE.lastIndex=0;return COLOR_RE.test(v)}
function mapValue(value,role,colorVars){
 const {out,restore}=mask(value)
 let v=out.replace(COLOR_RE,t=>mapColor(t,role))
 // var(--x) 在不同用途里换成对应的暗色变体，变体没定义时退回原变量
 v=v.replace(/var\(\s*(--[\w-]+)\s*(,)?/g,(m,name,comma)=>colorVars.has(name)?'var('+name+'--'+role+',var('+name+(comma?',':')'):m)
 return fixFallbacks(restore(v))
}
function fixFallbacks(v){
 // 精确处理带默认值的 var：var(--x--fg,var(--x,DEFAULT)) 需要在 DEFAULT 后补 ')'
 let out='',i=0
 const key=/var\(--[\w-]+--(?:bg|fg|border|shadow|auto|keep),var\(--[\w-]+,/g
 let m
 while((m=key.exec(v))){
  out+=v.slice(i,m.index)+m[0]
  // 找到原来 var(...) 结束的位置，在那里多补一个 ')'
  let depth=2,j=key.lastIndex
  for(;j<v.length;j++){
   if(v[j]==='(')depth++
   else if(v[j]===')'){depth--;if(depth===1){out+=v.slice(key.lastIndex,j+1)+')';break}}
  }
  i=j+1;key.lastIndex=i
 }
 return out+v.slice(i)
}
function declarations(body){
 return splitTop(body,';').map(d=>d.trim()).filter(Boolean).map(d=>{
  const k=d.indexOf(':')
  if(k<0)return null
  let prop=d.slice(0,k).trim(),value=d.slice(k+1).trim(),important=''
  if(/!\s*important$/i.test(value)){important='!important';value=value.replace(/!\s*important$/i,'').trim()}
  return {prop:prop.startsWith('--')?prop:prop.toLowerCase(),value,important}
 }).filter(Boolean)
}
function convert(decls,colorVars){
 const out=[]
 const push=(p,v,imp)=>out.push(p+':'+v+(imp?' '+imp:''))
 for(const {prop,value,important} of decls){
  if(prop.startsWith('--')){
   if(!colorVars.has(prop))continue
   const natural=varRole(prop)
   if(hasColor(value)){
    push(prop,mapValue(value,natural,new Set()),important)
    for(const r of ['bg','fg','border','shadow','auto'])push(prop+'--'+r,mapValue(value,r,new Set()),important)
   }else{
    // 变量引用变量：各用途的变体也跟着引用
    for(const r of ['bg','fg','border','shadow','auto'])push(prop+'--'+r,(mapValue(value,r,colorVars)),important)
   }
   continue
  }
  if(prop==='color-scheme'){push(prop,'dark',important);continue}
  if(BORDER_SHORT[prop]){
   const {out:masked}=mask(value)
   const parts=splitTop(masked.trim(),' ').filter(Boolean)
   const colorish=parts.filter(p=>hasColor(p)||/^var\(--[\w-]+/.test(p)&&colorVars.has(p.match(/^var\((--[\w-]+)/)[1])||/^(currentcolor|transparent)$/i.test(p))
   if(colorish.length)push(BORDER_SHORT[prop],(mapValue(colorish.join(' '),'border',colorVars)),important)
   continue
  }
  if(prop==='filter'||prop==='-webkit-filter'){
   if(/drop-shadow/i.test(value)&&hasColor(value))push(prop,mapValue(value,'shadow',colorVars),important)
   continue
  }
  const role=ROLE[prop]
  if(!role)continue
  if(prop==='background'){
   const {out:masked}=mask(value)
   if(!/url\(|gradient\(|\u0000|var\(/i.test(masked)&&!/\s/.test(masked.trim())){
    // 单色简写：拆成背景色并清掉背景图，保持原来的覆盖效果（变量可能是渐变，原样保留简写）
    push('background-color',(mapValue(value,'bg',colorVars)),important)
    push('background-image','none',important)
    continue
   }
  }
  push(prop,(mapValue(value,role,colorVars)),important)
 }
 return out
}
function prefix(selector){
 return splitTop(selector,',').map(s=>{
  s=s.trim()
  if(/^:root(?![\w-])/.test(s))return DARK+s.slice(5)
  if(/^html(?![\w-])/.test(s))return 'html[data-theme=dark]'+s.slice(4)
  return DARK+' '+s
 }).join(',')
}
function collectVars(nodes,set){
 for(const n of nodes){
  if(n.children){collectVars(n.children,set);continue}
  for(const d of declarations(n.body))if(d.prop.startsWith('--')&&hasColor(d.value))set.add(d.prop)
 }
 // 变量引用颜色变量的，也算颜色变量
 let grew=true
 while(grew){
  grew=false
  const walk=list=>{for(const n of list){if(n.children){walk(n.children);continue}for(const d of declarations(n.body))if(d.prop.startsWith('--')&&!set.has(d.prop)&&[...d.value.matchAll(/var\(\s*(--[\w-]+)/g)].some(m=>set.has(m[1]))){set.add(d.prop);grew=true}}}
  walk(nodes)
 }
 return set
}
function emit(nodes,colorVars){
 let out=''
 for(const n of nodes){
  if(n.children){const inner=emit(n.children,colorVars);if(inner)out+=n.at+'{'+inner+'}';continue}
  const decls=convert(declarations(n.body),colorVars)
  if(decls.length)out+=prefix(n.selector)+'{'+decls.join(';')+'}'
 }
 return out
}
// 输入整份样式表，返回只在暗色下生效的追加部分
function darkCss(css,extraVars=[]){
 const nodes=parseSheet(css)
 const vars=collectVars(nodes,new Set(extraVars))
 return emit(nodes,vars)
}
module.exports={darkCss,mapColor}

if(require.main===module){
 const fs=require('node:fs')
 const src=fs.readFileSync(process.argv[2],'utf8')
 const out=darkCss(src)
 if(process.argv[3])fs.writeFileSync(process.argv[3],out)
 else process.stdout.write(out)
}
