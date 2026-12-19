// Declarative, absolute paths are the entire drawing interface. No markup is inserted.
const size={M:2,L:2,C:6,Q:4,Z:0}
function parse(d){
 if(typeof d!=='string'||d.length>56000||!/^\s*M[MLCQZ,\s0-9.+-]+$/.test(d))return null
 const t=d.match(/[MLCQZ]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g)
 if(!t?.length)return null
 const out=[]
 let k=0,mode='',moved=false
 while(k<t.length){
  if(Object.hasOwn(size,t[k]))mode=t[k++]
  if(!mode||!moved&&mode!=='M')return null
  const n=size[mode],row=t.slice(k,k+n).map(Number)
  if(row.length!==n||row.some(v=>!Number.isFinite(v)||v< -16||v>116))return null
  out.push([mode,...row])
  if(mode==='Z')mode=''
  if(mode==='M'){mode='L';moved=true}
  k+=n
 }
 return out.length>1?out:null
}
const color=x=>[1,2,3].includes(Number(x))?Number(x):0
export function prepareGraphic(shapes){
 if(!Array.isArray(shapes)||!shapes.length||shapes.length>600)return null
 const paths=[]
 for(const s of shapes){
  const tokens=parse(s?.d)
  if(!tokens)continue
  const stroke=color(s.stroke),fill=color(s.fill)||(!stroke?1:0)
  paths.push({d:tokens.map(v=>v.join(' ')).join(' '),fill,stroke,width:Math.max(.26,Math.min(16,Number(s.width)||1.7))})
 }
 return paths.length?paths:null
}
export function drawGraphic(shapes,cx,cy,r,ink){
 if(!Array.isArray(shapes)||!shapes.length)return null
 const clean=n=>Math.round(n*1000)/1000
 const items=[]
 for(const p of shapes){
  const tokens=parse(p?.d)
  if(!tokens)continue
  const d=tokens.map(([c,...row])=>[c,...row.map((n,j)=>clean((j%2?cy:cx)+(n-50)*.02*r))].join(' ')).join(' ')
  items.push({kind:'path',d,fill:ink[p.fill-1]||'none',...(p.stroke?{stroke:ink[p.stroke-1],strokeWidth:clean(p.width*r*.02)}:{})})
 }
 return items.length?items:null
}
