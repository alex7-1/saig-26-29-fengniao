import {Output,BufferTarget,Mp4OutputFormat,WebMOutputFormat,CanvasSource,canEncodeVideo} from 'mediabunny'
import {makeRoom,cameraPosition,viewerPose} from './room'
import {ctx,load,cover,contain,defer} from './canvas'
import {source,cash,pal,key,fname,rect as footprint} from './model'
import {story,dayOf,roomSize,signed,lineLimit,number} from './story'
import {font,breakAt} from './art.jsx'
import {report} from '../shared/design.cjs'
import {states,totals,latest} from './checks'
const W=1920,H=1080,rate=24,quality=6800000
const check=v=>{if(!v)throw Error('浏览器暂不能编码视频，请用新版 Chrome 或 Edge')}
export async function makeFilm(p,r,{progress,signal,showPrice=true,internal=false,replay=false}){
 const options={width:W,height:H,bitrate:quality}
 const codec=await canEncodeVideo('avc',options)?'avc':await canEncodeVideo('vp9',options)?'vp9':await canEncodeVideo('vp8',options)?'vp8':null
 check(codec)
 const mp4=codec==='avc',target=new BufferTarget()
 const output=new Output({format:mp4?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat(),target})
 const g=ctx(W,H),v=new CanvasSource(g.canvas,{codec,bitrate:quality,keyFrameInterval:2})
 output.addVideoTrack(v,{frameRate:rate})
 const [theme,main,cream,accent,dark]=pal(p),brand=story(p),money=source(p),group=p.items.filter(i=>i.print)
 const images=new Map(),pic=async url=>{
  if(!images.has(url))images.set(url,await load(url))
  return images.get(url)
 }
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const text=(s,x,y,sz,c=dark,max=W,align='left',wt=650)=>{
   g.fillStyle=c;g.font=wt+' '+sz+'px '+font;g.textAlign=align;g.fillText(String(s||''),x,y,max)
 }
 const info=(a,b,c)=>{
   rect(0,930,W,150,main);text(a,75,993,32,accent,340);text(b,75,1044,27,cream,1520,'left',520)
   text(c,1845,1018,26,cream,282,'right')
 }
 const top=(tag,desc)=>{
  rect(0,0,W,H,'#f8f6f0');text(tag,82,104,52,dark,1130)
  text(desc,W-78,99,26,main,580,'right');rect(80,144,1760,2,'#d7d4cb')
 }
 const pin=(j,x,y)=>{
  g.fillStyle=main;g.beginPath();g.arc(x,y,21,0,Math.PI*2);g.fill();text(number(p,p.items[j]),x,y+8,20,cream,34,'center')
 }
 let frame=0,room=null
 const send=async(a,b,title,draw)=>{
   for(let z=Math.round(a*rate);z<Math.round(b*rate);z++){
    signal.throwIfAborted()
    const ratio=(z-a*rate)/Math.max(1,(b-a)*rate-1)
    if(draw)await draw(ratio)
    if(z%8===0){progress(title+' · '+Math.floor(z/rate)+' 秒',z/(60*rate));await defer()}
    await v.add(z/rate,1/rate)
    frame++
   }
 }
 const still=async(a,b,title,render)=>{await render();await send(a,b,title)}
 const shot=k=>pic(r.shots[k].url)
 const banner=async (k,label,desc)=>{
  const im=await shot(k)
  cover(g,im,0,0,W,930)
  info(label,desc,'空间示意')
 }
 try{
  await output.start()
  await still(0,4,'封面',async()=>{
   rect(0,0,W,H,main)
   cover(g,await shot(Number(p.coverShot??1)),721,155,1115,764)
   text((replay?'操作回放':'活动展陈')+'    /    '+dayOf(p),83,147,30,cream,610)
   rect(83,188,567,2,cream)
   const lines=breakAt(p.title,5,3)
   lines.forEach((s,j)=>text(s,80,449+(j-(lines.length-1)*.52)*123,116,cream,568,'left',840))
   text(brand.slogan,84,693,37,cream,568)
   text(p.venue||'空间示意',84,898,34,cream,580);text(roomSize(p),84,956,28,accent,580)
  })
  if(replay){
   // Same timing as a one-minute case reel: 4 s cover + 4 × 10 s + 16 s tour.
   // Use only explicitly kept stills. Missing chapters get a labelled view.
   const prog=totals(p)
   const chapters=[
    ['plan','场地布置',roomSize(p)+'　·　'+p.items.length+' 个点位',r.map,'布场平面图'],
    ['quote','物料报价','按编号核对规格与数量',r.shots[1].url,'物料位置'],
    ['site',p.practice?'模拟验收':'现场验收','已完成 '+prog.done+' / '+p.items.length+' 个点位',r.overview||r.map,'点位一览'],
    ['press','印刷出件',group.length+' 项印刷画面',r.points.find(x=>x.art)?.art||r.map,'画稿预览']
   ]
   for(const [j,[stage,title,desc,fallback,tag]] of chapters.entries()){
    const source=(p.clips||[]).filter(v=>v.stage===stage)
    const list=source.length?source:[{url:fallback,caption:desc}]
    for(const [n,it] of list.entries()){
     const begin=4+10*j+10*n/list.length,end=4+10*j+10*(n+1)/list.length
     await still(begin,end,title,async()=>{
      const img=await pic(it.url)
      rect(0,0,W,H,'#eae9e5')
      if(img.width/img.height<1.13){
        rect(0,0,756,930,main)
        text('26–29     /     '+(p.practice?'模拟演练':'内部回放'),85,110,27,cream,535)
        text(String(26+j),79,398,177,accent,605,'left',820)
        text(title,82,497,62,cream,622)
        text(source.length?'画面 '+(n+1)+' / '+list.length:tag,84,790,32,cream,535)
        contain(g,img,794,22,1080,887)
      }else{
        contain(g,img,25,9,1870,912)
      }
      const right=source.length?(p.practice?'演练留图':'内部留图')+' · '+(n+1)+' / '+list.length:tag+' · 示意'
      info(String(j+26)+'　'+title,it.caption||desc,right)
     })
    }
   }
  }else{
  await still(4,10,'布场图',async()=>{
   top('场地布置',roomSize(p)+'　·　'+p.items.length+' 个点位')
   contain(g,await pic(r.map),72,169,1140,716)
   p.items.slice(0,10).forEach((i,j)=>{const y=211+j*69
    pin(j,1276,y);text(i.name,1321,y+10,30,dark,255);text(i.place,1820,y+9,24,'#696b69',223,'right',500)})
   info('01　平面落位',lineLimit(brand.route,47),'平面示意')
  })
  const approach=[...p.items.map(footprint),...p.blocks].every(b=>b.x+b.w<p.width*.48||b.x>p.width*.52||b.y+b.h<p.depth*.61)
  if(approach){
   room=await makeRoom(p,{quality:true,signal})
   const Wm=p.width/1000,Dm=p.depth/1000
   await send(10,16,'入口到主墙',q=>{
    const t=q*q*(3-2*q)
    const view=viewerPose([Wm*.50,Math.min(p.height*.0007,1.56),Dm*(.973-t*.312)],-5+8*t,-2+1.5*t,62-t*6)
    g.drawImage(room.render(view,1920,930),0,0,W,930)
    info('02　入口视线',lineLimit(brand.concept,50),'空间示意')
   })
  }else await still(10,16,'入口到主墙',()=>banner(0,'02　入口视线',lineLimit(brand.concept,50)))
  await still(16,21,'沿线看展',async()=>{
   top('展线与画面',p.title)
   const n=Math.max(1,brand.anchors.length),w=1748/n
   for(const [j,i] of brand.anchors.entries()){
    const x=89+w*j,pt=r.points.find(t=>t.id===i.id)
    contain(g,await pic(pt.photo),x+8,184,w-28,592)
    text(key(j+1)+'　'+(i.word||i.name),x+w*.5,850,40,main,w-68,'center',780)
   }
   info('03　点位近景',brand.anchors.map(i=>i.place).join('     /     '),'空间示意')
  })
  await still(21,27,'核对物料',async()=>{
   const title=showPrice?'物料与费用':'物料与尺寸'
   top(title,showPrice?signed(p):roomSize(p))
   const heads=['物料编号','名称','成品规格','工艺材料','数量',showPrice?'含税金额':'位置']
   const xs=[94,339,645,967,1431,1820]
   rect(80,168,1760,59,main);heads.forEach((h,k)=>text(h,xs[k],208,25,cream,258,k===5?'right':'left'))
   p.items.slice(0,10).forEach((i,j)=>{
    const y=275+j*62
    const values=[i.code,i.name,i.w+' × '+i.h+' mm',i.material,String(i.qty),showPrice?cash(money.quote[j].gross):i.place]
    values.forEach((s,k)=>text(s,xs[k],y,28,dark,[220,282,296,420,75,259][k],k===5?'right':'left',k===5?670:500))
    rect(80,y+16,1760,1,'#c8cbc5')
   })
   info('04　物料核对',showPrice?'含税合计　'+cash(money.summary.gross):'按点位编号复核尺寸、材质和数量。',p.items.length+' 种物料')
  })
  await still(27,34,'印刷画稿',async()=>{
   top(group.length?'印刷画稿':'搭建点位',group.length+' 件印刷')
   const rows=(group.length?group:p.items).slice(0,10)
   const cols=Math.min(5,Math.max(1,Math.ceil(rows.length/2)))
   for(const [j,i] of rows.entries()){
    const w=1760/cols,x=80+j%cols*w,y=180+Math.floor(j/cols)*363,d=r.points.find(v=>i.id===v.id)
    rect(x,y,w-18,265,'#eeece6');contain(g,await pic(d.art||d.photo),x+8,y+12,w-34,241)
    text(i.code+'　'+i.name,x,y+308,26,dark,w-28)
   }
   info('05　印刷出件','按编号核对文字、成品尺寸和出血。','画面预览')
  })
  await still(34,40,'现场确认',async()=>{
   if(internal){
    const stat=totals(p)
    top(p.practice?'验收演练':'现场复核','已完成 '+stat.done+' / '+p.items.length)
    const rows=p.items.slice(0,10)
    for(const [j,i] of rows.entries()){
     const a=latest(p,i),x=82+(j%2)*900,y=190+Math.floor(j/2)*139
     const data=r.points.find(t=>t.id===i.id)
     rect(x,y,836,115,'#ece9e1')
     contain(g,await pic(data.art||data.photo),x+8,y+7,113,101)
     text(i.code+'　'+i.name,x+148,y+49,28,dark,455)
     text(i.place,x+148,y+89,23,dark,450,'left',520)
     text(states[a.state],x+794,y+68,30,a.state==='done'?main:'#974325',153,'right')
    }
    info('06　现场进度','待复核 '+stat.pending+'　需补拍 '+stat.wrong+'　未到位 '+stat.missing,p.practice?'演练，非真实验收':'内部资料')
    return
   }
   top('现场确认',dayOf(p))
   cover(g,await shot(3),82,187,852,598)
   cover(g,await shot(4),967,187,871,598)
   text('主视觉与结构',82,854,34,dark,799);text('沿线点位与通道',966,854,34,dark,799)
   info('06　现场要点',lineLimit(brand.checks,49),'空间示意')
  })
  await still(40,44,'俯瞰',async()=>{rect(0,0,W,H,'#eceae4');contain(g,r.overview?await pic(r.overview):await shot(7),0,0,W,930);info('07　全场俯瞰',p.title+'    /    '+roomSize(p),'空间示意')})
  }
  if(!room)room=await makeRoom(p,{quality:true,signal})
  for(const [j,k] of ['entry','middle'].entries()){
   const pos=cameraPosition(p,k)
   const title=j?'展厅中央':'南门入口'
   await send(44+j*8,52+j*8,'全景漫游',q=>{
    const f=q*q*(3-2*q),angle=j?80-f*143:-67+f*128
    const view=viewerPose(pos,angle,-3+Math.sin(q*Math.PI)*1.5,j?56:61)
    const cv=room.render(view,1920,930)
    g.drawImage(cv,0,0,W,930)
    info(replay?'展厅漫游':'08　全景漫游',title+'　/　'+p.title,'空间示意')
   })
  }
  signal.throwIfAborted();progress('封装视频',.994);v.close();await output.finalize()
  return {name:fname(p.title)+(!showPrice&&!replay?'（不含报价）':'')+(replay?' · 操作回放.':' · 一分钟.')+(mp4?'mp4':'webm'),blob:new Blob([target.buffer],{type:mp4?'video/mp4':'video/webm'})}
 }catch(e){try{await output.cancel()}catch{}throw e}finally{room?.dispose();images.clear();g.canvas.width=2}
}
