// Only start the regular typeface when an output is requested. Share the
// download with the PDF renderer while its larger JS modules load.
let current
async function loadRegular(retry=true){
 const abort=new AbortController()
 let timer
 const progress=()=>{
  clearTimeout(timer)
  timer=setTimeout(()=>abort.abort(),retry?9000:90000)
 }
 try{
  progress()
  const res=await fetch(__RESOURCES__.font,{signal:abort.signal})
  if(!res.ok)throw Error('字体未载入，请重试')
  if(!res.body)return new Uint8Array(await res.arrayBuffer())
  const stream=res.body.getReader(),blocks=[]
  let total=0
  for(;;){
   const {done,value}=await stream.read()
   if(done)break
   progress()
   total+=value.byteLength
   if(total>4000000){await stream.cancel();throw Error('字体文件异常')}
   blocks.push(value)
  }
  const bytes=new Uint8Array(total)
  let pos=0
  for(const block of blocks){bytes.set(block,pos);pos+=block.byteLength}
  return bytes
 }catch(e){
  if(retry&&abort.signal.aborted)return loadRegular(false)
  if(abort.signal.aborted)throw Error('网络中断，请重试或下载表格')
  throw e
 }finally{clearTimeout(timer)}
}
export function regularFont(){
 if(!current)current=loadRegular().catch(e=>{current=null;throw e})
 return current
}
export function discardFont(){current=null}
