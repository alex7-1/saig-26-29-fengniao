import {pal,source,key,faceOf,halls} from './model'
export const clean=s=>String(s||'').replace(/[*#\u200B]/g,'').trim()
export const dayOf=p=>p.eventDate?.replaceAll('-','.')||'日期待定'
export const roomSize=p=>[p.width/1000,p.depth/1000].join(' × ')+' 米'
export const signed=p=>p.priced?'已核单价':'参考价，待核'
export const routeItems=p=>{
 if(!p.routeOrder?.length)return p.items
 const map=new Map(p.items.map(i=>[i.id,i]))
 const rows=[]
 for(const id of p.routeOrder){if(map.has(id)){rows.push(map.get(id));map.delete(id)}}
 return [...rows,...map.values()]
}
export function story(p){
 const entries=routeItems(p),poster=entries.filter(i=>i.kind==='poster')
 const exhibits=poster.filter(i=>!/说明|导览|导向|指南|须知|怎么|提示|规则/.test(i.name+i.word))
 const chosen=(Array.isArray(p.highlights)?p.highlights:[]).map(id=>entries.find(i=>i.id===id)).filter(Boolean)
 const anchors=[...chosen,...(exhibits.length>=3?exhibits:poster),...poster,...entries.filter(i=>i.print&&!poster.includes(i)&&['welcome','guide','main','desk','photo'].includes(i.kind)),...entries].filter((i,n,a)=>a.indexOf(i)===n).slice(0,3)
 const queue=entries.filter(i=>/入口|入场|迎宾/.test(i.word+i.name)),steps=p.routeOrder?.length?entries:queue.length?[...queue,...entries.filter(i=>!queue.includes(i))]:entries
 const primary=steps.find(i=>i.kind==='main')||steps[0]
 const groups=anchors
 const labels=groups.map(i=>'「'+(i.word||i.name)+'」')
 const ref=primary?(primary.place+'的'+primary.name):'主视觉'
 const theme=pal(p)
 const result={
   slogan:clean(p.slogan)||[p.kind==='自定'?'场地布置':p.kind+'空间',p.venue].filter(Boolean).join('  ·  '),
   concept:clean(p.concept)||('全场以'+theme[0]+'为主色，'+theme[5]+'图案从'+ref+'延续到印刷品。'+(labels.length?'沿途依次呈现'+labels.join('、')+'。':'')),
   route:clean(p.route)||('从南门入场，经'+steps.slice(0,4).map(i=>i.name).join('、')+'。'+(steps.length>4?'沿展线继续到'+steps.at(-1).name+'，再返回入口。':'按现场指引离场。')),
   schedule:clean(p.schedule)||'提前一天核准画稿、物料和送货安排。开场前四小时搭主结构，两小时前摆放展板，最后一小时试灯、核对方向与位置。闭场后先收画面，再拆结构。',
   checks:clean(p.checks)||'进场复测门宽、净高和预留通道。请场地方和搭建负责人现场复核结构固定、用电和疏散路线。',
   note:clean(p.note)||'数量按本次清单计算。运输、进场、安装和撤收的范围，以双方确认的明细为准。'
 }
 return {...result,anchors,steps}
}
export const chunk=(arr,n)=>Array.from({length:Math.ceil(arr.length/n)},(_,i)=>arr.slice(i*n,i*n+n))
export const nicePos=(p,i)=>i.place.includes('朝')||i.place.includes('面向')?i.place:i.place+' · 朝'+faceOf(p,i)
// 图号来自固定点位号，不能把删除、排序后的行号当作图号。
export function number(p,i){
 const tag=/^P(\d{2,4})$/.exec(i.id)
 if(tag)return tag[1]
 const custom=p.items.filter(t=>!/^P\d{2,4}$/.test(t.id))
 return 'A'+(1+custom.findIndex(t=>t.id===i.id))
}
export function lineLimit(text,len=60){
 const t=clean(text).replace(/\s+/g,' ')
 if(Array.from(t).length<=len)return t
 const first=Array.from(t).slice(0,len).join('')
 const i=Math.max(first.lastIndexOf('。'),first.lastIndexOf('！'),first.lastIndexOf('？'))
 return i>=len*.36?first.slice(0,i+1):first.replace(/[，。、；\s]+$/,'')+'…'
}
