import {ctx,artCanvas,mark,asBlob,defer} from './canvas'
import {fname} from './model'
import {zipFiles} from './pdf'
export async function practiceSheet(p,progress,spatial=false){
 if(!p.practice)throw Error('请先建立演练副本')
 const files={},rows=p.items.filter(i=>i.print)
 if(!rows.length)throw Error('请先添加有画面的点位')
 if(spatial){
  const {makeRoom,closeView}=await import('./room')
  const scene=await makeRoom(p,{quality:true})
  try{
   for(const [j,i] of rows.entries()){
    progress((j+1)+' / '+rows.length)
    const aspect=i.w/i.h>1.17?1.54:i.h/i.w>1.25?.665:1
    const w=aspect>1?1520:Math.round(1400*aspect),h=aspect>1?Math.round(w/aspect):1400
    const g=ctx(w,h)
    g.drawImage(scene.render(closeView(p,i,aspect),w,h,true),0,0)
    mark(g,'模拟演练 · '+i.code)
    files[fname(i.code)+' · 空间演练.jpg']=new Uint8Array(await (await asBlob(g.canvas,.927)).arrayBuffer())
    await defer()
   }
  }finally{scene.dispose()}
  return zipFiles(files)
 }
 for(const [j,i] of rows.entries()){
   progress((j+1)+' / '+rows.length)
   const canvas=await artCanvas(p,i,1450),a=canvas.width,b=canvas.height
   const g=ctx(a+Math.round(.09*a),b+Math.round(.09*b))
   const w=g.canvas.width,h=g.canvas.height
   const wash=g.createLinearGradient(0,0,w,h)
   wash.addColorStop(0,'#e1ddce');wash.addColorStop(1,'#b4b1a6')
   g.fillStyle=wash;g.fillRect(0,0,w,h)
   g.save();g.translate(w*.5,h*.5);g.rotate((j%3-1)*.008)
   g.shadowColor='#21232966';g.shadowBlur=15;g.shadowOffsetX=5;g.shadowOffsetY=8
   g.drawImage(canvas,-a*.5,-b*.5)
   g.restore()
   const light=g.createLinearGradient(0,0,w,.28*h)
   light.addColorStop(0,'#eef4ff20');light.addColorStop(.4,'#ffffff08');light.addColorStop(1,'#38250412')
   g.fillStyle=light;g.fillRect(0,0,w,h)
   mark(g,'模拟演练 · '+i.code)
   files[fname(i.code)+' · 演练.jpg']=new Uint8Array(await (await asBlob(g.canvas,.87)).arrayBuffer())
   await defer()
 }
 return zipFiles(files)
}
