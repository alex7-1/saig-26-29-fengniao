import {useEffect,useState} from 'react'
import {Moon,Sun} from 'lucide-react'
import {currentTheme,onTheme,toggleTheme} from './theme.js'

// 页头的「明/暗」按钮。太阳、月亮两个图标都画出来，由 html[data-theme] 决定显示哪个，
// 这样网页首屏的预渲染（还没接上 React）也能显示正确图标。
export function ThemeToggle({className=''}){
 const [theme,setTheme]=useState(()=>typeof document==='undefined'?'light':currentTheme())
 useEffect(()=>onTheme(setTheme),[])
 const dark=theme==='dark'
 return <button type="button" className={'themebtn '+className} onClick={()=>setTheme(toggleTheme())} aria-label="明暗切换" title={dark?'切换到亮色':'切换到暗色'}>
  <Sun className="theme-sun" aria-hidden="true"/><Moon className="theme-moon" aria-hidden="true"/><span>明/暗</span>
 </button>
}
