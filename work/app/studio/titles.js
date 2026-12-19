export const weightOf=s=>Array.from(String(s)).reduce((a,c)=>a+(/[\x00-\x7F]/.test(c)?/[ilI., ]/.test(c)?.33:.65:1),0)
// Allow line-end punctuation to hang with the preceding word. The caller fits
// the whole line to its real width. Keep manual breaks and graphemes intact.
const segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null
const closeMark=/^[，、。！？：；”’）》】〉」』〕…％,.!?:;%\)\]\}]/u
const openEnd=/[“‘（《【〈「『〔\(\[\{]$/u
export function breakAt(s,limit,n=2){
 const value=String(s||'').replace(/\r\n?/g,'\n')
 const chars=segments?Array.from(segments.segment(value),v=>v.segment):Array.from(value)
 const lines=[]
 let str=''
 for(const c of chars){
  if(c==='\n'){
   if(str.trim()&&lines.length+1<n){lines.push(str.trim());str=''}
   continue
  }
  if(!str&&!c.trim())continue
  if(str&&lines.length+1<n&&weightOf(str+c)>limit&&!closeMark.test(c)&&!openEnd.test(str)){
   lines.push(str.trimEnd());str=''
  }
  if(str||c.trim())str+=c
 }
 if(str.trim())lines.push(str.trim())
 return lines
}

