import {desktop} from './native'
import {normalize,storage,id} from './model'
import {dataOf} from './canvas'
import {readArt,hash} from './artfile'
import {stamp} from './checks'
const knownThemes={orbit:'声波',river:'潮线',bloom:'花序',night:'弧光',tide:'山影'}
export async function migrate(project,step){
 const {data:v,rev,latest}=await desktop('load',{project})
 const get=async k=>{
   if(!k)return null
   const raw=await fetch('/api/file/'+encodeURIComponent(k))
   if(!raw.ok)throw Error('有场地素材未能打开')
   const blob=await raw.blob(),pic=await createImageBitmap(blob)
   const card={url:await dataOf(blob),width:pic.width,height:pic.height,id:k}
   pic.close();return card
 }
 const q=normalize({...v,items:v.items.map(i=>({...i,asset:null,records:[]})),practice:!!v.drill})
 q.uid=id();q.origin='desktop';q.updated=Date.now();q.fromRevision=rev;q.priced=!q.items.some(i=>i.pendingPrice)
 q.hall=q.theme==='orbit'||q.theme==='night'?'night':'gallery'
 if(v.theme==='tide')q.theme='sky'
 q.motif=knownThemes[v.theme]||'飞羽'
 q.shareSpace=false;q.shareFloor=false
 q.floorAsset=await get(v.floor);q.spaceAsset=await get(v.photo)
 q.conceptImage=await get(v.scene?.id)
 for(const [j,i] of q.items.entries()){
   step(i.code+'　'+(j+1)+' / '+q.items.length)
   const art=i.art
   if(art?.id){
     const f=await desktop('art',{project,point:i.id},{blob:true})
     const name=i.code+'.'+(f.type.includes('pdf')?'pdf':f.type.includes('png')?'png':'jpg')
     i.asset={...await readArt(new File([f],name,{type:f.type})),cx:art.cx??.5,cy:art.cy??.5,approved:art.approved===true}
     i.needsFile=false
   }
   if(i.ref?.id)i.refAsset=await get(i.ref.id)
   delete i.art;delete i.ref
   const rec=latest?.[i.id]
   if(rec){
    const data={uid:id(),action:'本机记录',source:'原工作台',stamp:rec.previous?'旧版点位':stamp(q,i),time:rec.at||Date.now(),state:rec.status||'pending',qty:rec.count||0,reason:rec.reason||'原工作台验收记录'}
    if(rec.asset&&!rec.previous){
     const photo=await get(rec.asset)
     data.photo=photo.url
     data.hash=await hash(new TextEncoder().encode(data.photo))
    }
    i.records=[data]
   }
 }
 delete q.photo;delete q.floor;delete q.scene
 await storage.set(q)
 return q
}
