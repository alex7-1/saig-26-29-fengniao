import {sendFile,tell} from './base.jsx'
// One matching rule for the proposal and print queue. Identical originals keep
// their approved crop and do not invalidate site records.
export async function attachArt(c,files,progress){
 const available=c.p.items.filter(i=>i.print)
 const received=new Map(),notes=[],matches=new Map()
 const availableByCode=new Map(available.map(i=>[i.code.toLowerCase(),i]))
 for(const f of files){
   const code=f.name.replace(/\.[^.]+$/,'').trim().toLowerCase()
   const row=availableByCode.get(code)
   if(!row){notes.push(f.name+' 未匹配到编号');continue}
   if(received.has(row.code)){notes.push(row.code+' 匹配到多份稿件');received.set(row.code,null);continue}
   received.set(row.code,f)
 }
 let index=0,first
 try{
   for(const [code,f] of received){
     if(!f)continue
     try{
       progress('读入 '+(++index)+' / '+received.size)
       const art=await sendFile(f,'art')
       const row=availableByCode.get(code.toLowerCase())
       first??=row.id
       matches.set(code,{...art,name:f.name.slice(0,100),approved:false})
     }catch(e){notes.push(code+' '+e.message)}
   }
   if(matches.size){
     c.commit(p=>{
       let changed=false
       const items=p.items.map(row=>{
         const art=matches.get(row.code)
         if(!art||!row.print||row.art?.id===art.id)return row
         changed=true
         return {...row,art}
       })
       return changed?{...p,items}:p
     })
     await c.flush()
     tell('已匹配 '+matches.size+' 份')
   }
   const missing=available.filter(i=>!matches.has(i.code)&&!i.art)
   if(missing.length)notes.push(missing.length+' 项未导入画稿')
   return {first,notes}
 }finally{progress('')}
}
