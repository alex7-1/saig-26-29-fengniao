import {mountTour} from './tour-player'
import {pal,faceOf} from './model'
import {story,dayOf,number} from './story'
export function clientData(p,r){
 const v=story(p)
 return {title:p.title,venue:p.venue,date:dayOf(p),slogan:v.slogan,route:v.route,w:p.width,h:p.depth,palette:pal(p),shots:r.shots,tours:r.tours,map:r.map,items:p.items.map(i=>{
   const k=r.points.find(t=>t.id===i.id)
   return {tag:number(p,i),name:i.name,face:faceOf(p,i),place:i.place,code:i.code,w:i.w,h:i.h,x:i.x,y:i.y,qty:i.qty,material:i.material,art:k?.art,photo:k?.photo}
 })}
}
export function htmlTour(p,r,work){
 const json=JSON.stringify({...clientData(p,r),work}).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
 const title=p.title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data: blob:;base-uri 'none';form-action 'none'"><title>${title} · 展厅漫游</title><style>${__PLAYER_CSS__}</style></head><body><div id="show"></div><script type="application/json" id="data">${json}</script><script>${__PLAYER_JS__}</script></body></html>`
}
export function play(container,p,r){
 const root=container.shadowRoot||container.attachShadow({mode:'open'});root.replaceChildren()
 const style=document.createElement('style');style.textContent=__PLAYER_CSS__;root.appendChild(style)
 return mountTour(root,clientData(p,r))
}
