// 明暗主题：默认跟随系统；点页头「明/暗」后记住选择。
// 共用约定（现场赛各产品一致）：<html data-theme="light|dark">、color-scheme，记忆键 saig-theme。
// 共用部件（账号按钮、反馈页、豚豚浮窗）也读 html[data-theme]，这里只负责设置它。
const KEY='saig-theme'
const PAPER={light:'#fcfbf7',dark:'#21211f'}
const listeners=new Set()
let media=null

function saved(){
 try{const v=localStorage.getItem(KEY);return v==='light'||v==='dark'?v:''}catch{return ''}
}
function system(){
 try{return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch{return 'light'}
}
export function currentTheme(){
 const v=document.documentElement.dataset.theme
 return v==='dark'||v==='light'?v:(saved()||system())
}
function apply(theme){
 const root=document.documentElement
 root.dataset.theme=theme
 root.style.colorScheme=theme
 for(const m of document.querySelectorAll('meta[name="theme-color"]'))m.setAttribute('content',PAPER[theme])
 for(const fn of listeners)fn(theme)
}
// 首屏前调用一次；多次调用无副作用
export function initTheme(){
 apply(saved()||system())
 if(!media){
  try{
   media=matchMedia('(prefers-color-scheme: dark)')
   media.addEventListener('change',()=>{if(!saved())apply(system())})
  }catch{}
 }
}
export function toggleTheme(){
 const next=currentTheme()==='dark'?'light':'dark'
 try{localStorage.setItem(KEY,next)}catch{}
 apply(next)
 return next
}
export function onTheme(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
