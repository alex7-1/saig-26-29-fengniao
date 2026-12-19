import {ctx,load,dataOf} from './canvas'
// Only the product workspace is copied. No desktop, adjacent tabs, injected
// widgets, open dialogs, field links or hidden form data enter the image.
export async function workspaceStill(){
 const source=document.querySelector('#root .fn-work')
 if(!source||document.querySelector('dialog[open]'))throw Error('请先关掉弹窗')
 const {width:full}=source.getBoundingClientRect()
 const w=Math.min(innerWidth,Math.round(full)),h=innerHeight
 if(!(w>=250&&h>100))throw Error('请先展开工作台')
 const html=document.implementation.createHTMLDocument('')
 const view=html.createElement('div')
 view.setAttribute('xmlns','http://www.w3.org/1999/xhtml')
 view.style.cssText='position:relative;overflow:hidden;background:#faf9f7;width:'+w+'px;height:'+h+'px'
 const rules=[]
 for(const sheet of document.styleSheets){
   if(!sheet.href||new URL(sheet.href).origin!==location.origin)continue
   for(const rule of sheet.cssRules)if(!/^@(import|font-face|page)/.test(rule.cssText))rules.push(rule.cssText)
 }
 const css=html.createElement('style')
 css.textContent=rules.join('\n').replace(/url\((?!['"]?(?:data:|#))[^)]+\)/gi,'none')+'\n*{animation:none!important;transition:none!important;caret-color:transparent!important;scrollbar-width:none!important}.fn-work{width:100%;margin:0}.fn-work *:focus{outline:none!important}'
 view.append(css)
 const safe=source.cloneNode(true),list=source.querySelectorAll('*'),nodes=safe.querySelectorAll('*')
 let badge=''
 for(let k=0;k<list.length;k++){
  const live=list[k],copy=nodes[k],name=live.localName
  if(!safe.contains(copy))continue
  if(live.matches('script,style,dialog,iframe,object,embed,link,video,audio,source,[hidden],input[type=file],input[type=password],a[data-field],[data-secret],[data-tuntun-dock]')||getComputedStyle(live).display==='none'){copy.remove();continue}
  for(const a of Array.from(copy.attributes))if(/^on/i.test(a.name)||/^(srcset|formaction|download|nonce|action|srcdoc|data-secret)$/i.test(a.name)||(/href$/i.test(a.name)&&!a.value.startsWith('#')&&!(name==='image'&&/^data:image\/(?:png|jpeg|webp);base64,/i.test(a.value))))copy.removeAttribute(a.name)
  if(name==='img'){
    const url=live.currentSrc||live.src
    if(live.alt==='现场打卡二维码'){copy.remove();continue}
    if(/^data:image\/(?:jpeg|png|webp);base64,/.test(url))copy.src=url
    else if(url===new URL('./bird.svg',document.baseURI).href){
     if(!badge)badge=await dataOf(await (await fetch(url,{credentials:'omit'})).blob())
     copy.src=badge
    }else if(!url.startsWith('data:image/svg+xml'))copy.removeAttribute('src')
  }else if(name==='canvas'){
    if(live.width&&live.height){
     const im=html.createElement('img')
     for(const a of copy.attributes)im.setAttribute(a.name,a.value)
     im.style.width=live.clientWidth+'px';im.style.height=live.clientHeight+'px'
     im.src=live.toDataURL('image/jpeg',.93);copy.replaceWith(im)
    }
  }else if(name==='input'){
   copy.setAttribute('value',live.value);copy.toggleAttribute('checked',live.checked)
  }else if(name==='option')copy.toggleAttribute('selected',live.selected)
  else if(name==='textarea')copy.textContent=live.value
  if((live.scrollTop||live.scrollLeft)&&name!=='textarea'&&copy.children.length){
   // Cropped scroll regions retain the currently visible part.
   const by=live.scrollTop,bx=live.scrollLeft
   for(const it of copy.children)if(it.style)it.style.translate=(-bx)+'px '+(-by)+'px'
  }
 }
 if(scrollY){
  safe.style.position='relative';safe.style.top=(-scrollY)+'px'
  const top=safe.querySelector('.topbar')
  if(top&&source.querySelector('.topbar').getBoundingClientRect().top>=-1){top.style.position='relative';top.style.top=scrollY+'px'}
 }
 safe.querySelectorAll('[data-clip-action]').forEach(n=>{n.removeAttribute('disabled');const label=n.querySelector('span');if(label)label.textContent='留图'})
 view.append(safe)
 const markup=new XMLSerializer().serializeToString(view)
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><foreignObject width="'+w+'" height="'+h+'">'+markup+'</foreignObject></svg>'
 const url=await dataOf(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
 const im=await load(url)
 const scale=Math.min(2,2160/Math.max(w,h))
 const g=ctx(w*scale,h*scale,true)
 g.fillStyle='#fff';g.fillRect(0,0,g.canvas.width,g.canvas.height)
 g.drawImage(im,0,0,g.canvas.width,g.canvas.height)
 const pix=g.getImageData(0,0,g.canvas.width,g.canvas.height).data
 let ink=0
 for(let j=0;j<pix.length;j+=52)if(pix[j]<179||pix[j+1]<179||pix[j+2]<179)ink++
 if(ink<60)throw Error('请改用导入截图')
 return {width:g.canvas.width,height:g.canvas.height,url:g.canvas.toDataURL('image/jpeg',.955)}
}
