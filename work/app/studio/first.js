// Small first-paint controller. Same markup as Home, no external scripts,
// project data, server request or background storage. The full workspace
// takes over the draft, pending file or first action when it becomes ready.
import {initTheme,toggleTheme} from './theme.js'
initTheme()
const root=document.getElementById('root')
const template=document.getElementById('first-screen')
const portal=location.hash.startsWith('#field=')||location.hash==='#checkin'
if(portal)document.documentElement.dataset.fnField='yes'
if(!portal&&template){
 root.replaceChildren(template.content)
 const form=root.querySelector('form'),submit=form.querySelector('button[type=submit]')
 const all=(selector)=>Array.from(root.querySelectorAll(selector))
 const fields=all('.neworder input')
 const inputs=all('.neworder input, .intake input, .intake textarea')
 const planner=root.querySelector('[data-planner]')
 const brief=()=>Object.fromEntries(all('.intake input, .intake textarea').map((f,j)=>[['company','goal','topic'][j],f.value]))
 const pick=root.querySelector('input[type=file]')
 const waiting=root.querySelector('.latest .muted')
 let action='',file=null,busy=false,resume=null,inIME=false
 const connect=root.querySelector('.homehead .flat')
 const recent=root.querySelector('.latest button')
 const original=submit.textContent
 const mark=(node,t)=>{node.textContent=t;node.setAttribute('aria-busy','true')}
 const selected=q=>all(q).findIndex(b=>b.getAttribute('aria-pressed')==='true')
 const get=(i,fallback,min,max)=>{
  const n=fields[i].valueAsNumber
  return Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n*1000))):fallback
 }
 const snapshot=()=>({
  title:fields[0].value,venue:fields[1].value,eventDate:fields[2].value,
  width:get(3,18000,4000,80000),depth:get(4,15000,4000,80000),height:get(5,5000,2100,18000),
  kind:selected('.neworder .seg button'),theme:selected('.swatches button')
 })
 const unblock=()=>{if(resume&&!busy&&!inIME){const go=resume;resume=null;go()}}
 const begin=()=>{inIME=true}
 const finish=()=>{inIME=false;setTimeout(unblock,0)}
 root.addEventListener('compositionstart',begin,true)
 root.addEventListener('compositionend',finish,true)
 const select=(group,fn)=>{
   const buttons=all(group)
   buttons.forEach((b,k)=>{b.onclick=()=>{
    buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
    fn(b,k)
   }})
 }
 select('.neworder .seg button',(b,k)=>{if(!action)submit.textContent=k===3?'打开空场':original})
 select('.swatches button',b=>{
   const check=root.querySelector('.swatches svg')
   if(check)b.append(check)
 })
 form.onsubmit=e=>{
   e.preventDefault()
   if(!fields[0].value.trim()){fields[0].focus();return}
   action='create'
   mark(submit,'正在打开…')
 }
 if(connect)connect.onclick=()=>{action='connect';mark(connect,'正在打开…')}
 if(planner)planner.onclick=()=>{action='plan';mark(planner,'正在打开…')}
 if(recent)recent.onclick=()=>{action='archive';mark(recent,'正在打开…')}
 const themebtn=root.querySelector('.themebtn')
 if(themebtn)themebtn.onclick=()=>{const t=toggleTheme();themebtn.title=t==='dark'?'切换到亮色':'切换到暗色'}
 if(pick){
   const b=pick.nextElementSibling
   b.onclick=()=>{busy=true;pick.click()}
   pick.onchange=()=>{
    busy=false
    if(pick.files?.length){file=pick.files[0];action='import';mark(b,'正在导入…')}
    unblock()
   }
   pick.oncancel=()=>{busy=false;unblock()}
 }
 if(waiting)waiting.textContent='正在读取本机项目…'
 const draftKey='fn-first-retry'
 try{
   const stored=sessionStorage.getItem(draftKey)
   if(stored){
    sessionStorage.removeItem(draftKey)
    const v=JSON.parse(stored)
    if(v.until>Date.now()&&Array.isArray(v.values)){
     fields.forEach((f,j)=>{if(typeof v.values[j]==='string')f.value=v.values[j]})
     all('.intake input, .intake textarea').forEach((f,j)=>{if(typeof v.intake?.[j]==='string')f.value=v.intake[j]})
     all('.neworder .seg button')[v.kind]?.click()
     all('.swatches button')[v.theme]?.click()
    }
   }
 }catch{}
 const stall=setTimeout(()=>{
   if(!root.takeFirst)return
   const bar=document.createElement('div')
   bar.className='toast';bar.setAttribute('role','status')
   bar.append('网络较慢，可继续填写。')
   const retry=document.createElement('button')
   retry.type='button';retry.textContent='重新载入'
   retry.onclick=()=>{
    const {kind,theme}=snapshot()
    try{sessionStorage.setItem(draftKey,JSON.stringify({values:fields.map(i=>i.value),intake:all('.intake input, .intake textarea').map(i=>i.value),kind,theme,until:Date.now()+120000}))}catch{}
    location.reload()
   }
   bar.append(retry);root.append(bar)
 },17000)
 root.takeFirst=async()=>{
  if(inIME||busy)await new Promise(ok=>{resume=ok})
  clearTimeout(stall)
  root.removeEventListener('compositionstart',begin,true)
  root.removeEventListener('compositionend',finish,true)
  const idx=inputs.indexOf(document.activeElement)
  const sel=idx>=0?[inputs[idx].selectionStart,inputs[idx].selectionEnd]:[]
  delete root.takeFirst
  return {draft:snapshot(),brief:brief(),action,file,idx,sel}
 }
}
