// Deliberately standalone. The same viewer is embedded in the exported offline file.
export function mountTour(root,data){
 'use strict'
 const o=data,rad=Math.PI/180,n2=n=>String(n+1).padStart(2,'0')
 const el=(name,cls,value)=>{const a=document.createElement(name);if(cls)a.className=cls;if(value!=null)a.textContent=value;return a}
 const put=(p,k,c,t)=>{const a=el(k,c,t);p.appendChild(a);return a}
 const btn=(p,k,t,title,fn)=>{const b=put(p,'button',k,t);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b}
 const img=(p,k,v,alt)=>{const i=put(p,'img',k);i.src=v;i.alt=alt;return i}
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v))
 const frame=put(root,'main','museum')
 frame.style.setProperty('--tone',o.palette[1]);frame.style.setProperty('--sheet',o.palette[2]);frame.style.setProperty('--spot',o.palette[3])
 const head=put(frame,'header','t-head'),brand=put(head,'div','t-brand')
 put(brand,'b','stamp',o.title.slice(0,1))
 const group=put(brand,'div','');put(group,'h1','',o.title);put(group,'p','',[o.venue,o.date].filter(Boolean).join('　/　'))
 const mast=put(head,'div','t-mast')
 put(mast,'b','',o.slogan);put(mast,'span','',o.w/1000+' × '+o.h/1000+' 米　/　'+o.items.length+' 个点位')
 const nav=o.work?put(frame,'nav','work-nav'):null
 const layout=put(frame,'section','tour-grid')
 const body=put(layout,'div','visuals'),area=put(body,'div','display')
 const canvas=put(area,'canvas','');canvas.setAttribute('aria-label','全景漫游');canvas.tabIndex=0
 const picture=put(area,'img','flatshot');picture.hidden=true;picture.alt='空间示意'
 const toast=put(area,'span','loading','正在打开全景…')
 const tabs=put(area,'div','tour-tabs')
 let seat=0,inside=false,yaw=0,pitch=-3,fov=75,engine=null,ticket=0,frameId=0,drag=null,spin=false,stopped=false,pinching=null,mode='panorama',photoIndex=0,selected=0
 const activePointers=new Map()
 const cards=o.tours.map((v,k)=>btn(tabs,'',v.name,v.name,()=>go(k)))
 const mapBtn=btn(tabs,'','平面图','平面图',()=>showMap())
 const zoom=put(area,'div','t-zoom')
 const minus=btn(zoom,'','＋','放大',()=>changeZoom(-9)),plus=btn(zoom,'','−','缩小',()=>changeZoom(9))
 const reset=btn(zoom,'','⟲','回正',()=>go(seat))
 const auto=btn(zoom,'spin','▷','自动环视',()=>turn(!spin))
 const badge=put(area,'span','t-badge','空间示意')
 const pins=put(area,'div','t-pins')
 const under=put(body,'div','t-under'),line=put(under,'div','t-text')
 const title=put(line,'h2','',o.tours[0].name)
 const hint=put(line,'span','','拖动环视，双指缩放')
 const prev=btn(under,'t-prev','←','上一视角',()=>show((mode==='photo'?photoIndex:o.shots.length)-1))
 const next=btn(under,'t-next','→','下一视角',()=>show((mode==='photo'?photoIndex:-1)+1))
 const strip=put(body,'div','t-strip')
 const small=o.shots.map((v,k)=>{const q=btn(strip,'','',v.name,()=>show(k));img(q,'',v.url,v.name);put(q,'span','',v.name);return q})
 const panel=put(layout,'aside','t-side'),rail=put(panel,'div','t-rail')
 put(rail,'strong','','点位画稿');put(rail,'small','',o.items.length+' 件')
 const list=put(panel,'div','t-list')
 const points=o.items.map((q,k)=>{
  const b=btn(list,'','',(q.tag||n2(k))+' '+q.name,()=>select(k));put(b,'span','index',q.tag||n2(k))
  const detail=put(b,'div','');put(detail,'b','',q.name);put(detail,'small','',q.place)
  if(q.art)img(b,'thumb',q.art,q.name);else put(b,'span','thumb','免印')
  return b
 })
 const foot=put(frame,'footer','t-foot');put(foot,'span','',o.route);put(foot,'span','','空间示意，尺寸以现场复尺为准')
 if(o.work){
  const w=o.work
  const jump=(t,node)=>btn(nav,'',t,t,()=>node.scrollIntoView({block:'start',behavior:'smooth'}))
  const link=(area,t,url)=>{
   const a=put(area,'a','work-doc',t)
   a.href='./'+url;a.target='_blank';a.rel='noopener'
  }
  const section=(t,text)=>{
   const sec=put(frame,'section','work-section')
   const h=put(sec,'div','work-head')
   put(h,'h2','',t)
   const actions=put(h,'div','work-actions')
   if(text)put(sec,'p','work-copy',text)
   return {sec,actions}
  }
  put(nav,'strong','','内部总览')
  jump('布置',head)
  const overview=section('场地布置',w.concept)
  const panel=put(overview.sec,'div','work-layout')
  if(w.overview)img(panel,'',w.overview,'点位俯瞰')
  const notes=put(panel,'div','work-info')
  for(const [a,b] of [['参观路线',o.route],['时间安排',w.schedule],['现场提醒',w.checks]]){
    put(notes,'b','',a);put(notes,'p','',b)
  }
  link(overview.actions,'看画册','客户确认/02 展陈画册.pdf')
  link(overview.actions,'布置方案','客户确认/03 布置方案.pdf')
  link(overview.actions,'客户包','给客户.zip')
  link(overview.actions,'交付核验','内部核对/交付核验.html')
  if(w.film)link(overview.actions,'一分钟短片','一分钟.'+w.film)
  if(w.price){
   const q=section('物料报价',w.price.label)
   jump('报价',q.sec)
   link(q.actions,'下载明细','客户确认/05 逐行报价.csv')
   link(q.actions,'看报价单','客户确认/04 物料报价.pdf')
   const amounts=put(q.sec,'div','work-numbers')
   for(const [t,n] of [['未税金额',w.price.net],['税额',w.price.tax],['含税合计',w.price.gross]]){
    const box=put(amounts,'div','')
    put(box,'span','',t);put(box,'strong','',n)
   }
   put(q.sec,'b','work-total','大写　'+w.price.upper)
   const wrap=put(q.sec,'div','work-table')
   const table=put(wrap,'table','')
   const row=put(put(table,'thead',''),'tr','')
   for(const t of ['编号','物料','规格（毫米）','数量','单位','未税单价','税率','含税金额'])put(row,'th','',t)
   const tbody=put(table,'tbody','')
   o.items.forEach((v,n)=>{
    const r=put(tbody,'tr',''),a=w.price.rows[n]
    for(const t of [v.code,v.name,v.w+' × '+v.h,v.qty,a.unit,a.amount,a.rate,a.gross])put(r,'td','',t)
   })
  }
  const inspection=section('现场复核',w.fieldCaption)
  jump('复核',inspection.sec)
  link(inspection.actions,'导出进度','现场进度.csv')
  link(inspection.actions,'逐次打卡','内部核对/逐次打卡.csv')
  link(inspection.actions,'施工包','给施工.zip')
  link(inspection.actions,'定位图','施工交接/01 布置与点位.pdf')
  link(inspection.actions,'物料单','施工交接/02 物料清单.pdf')
  link(inspection.actions,'验收单',w.practice?'施工交接/03 验收演练单.pdf':'施工交接/03 现场验收单.pdf')
  const items=put(inspection.sec,'div','work-states')
  o.items.forEach((v,j)=>{
   const a=btn(items,'','',v.code+' 复核',()=>select(j))
   const label=put(a,'div','')
   put(label,'b','',v.code+'　'+v.name);put(label,'small','',v.place)
   put(a,'b','progress-'+w.flags[j].state,w.flags[j].label)
  })
  if(w.press){
   const pr=section('印刷出件',w.press.length+' 件　/　成品净尺寸和四边出血，单位毫米')
   jump('出件',pr.sec)
   link(pr.actions,'原稿与尺寸','原稿与尺寸.zip')
   link(pr.actions,'印厂包','给印厂.zip')
   const board=put(pr.sec,'div','work-art')
   for(const j of w.press){
    const i=o.items[j],b=btn(board,'','',i.code+' 画面',()=>select(j))
    img(b,'',i.art,i.name+'画面');put(b,'b','',i.code+'　'+i.name)
    put(b,'small','',i.w+' × '+i.h+'　出血 '+w.flags[j].bleed)
   }
  }
  const tail=put(frame,'footer','t-foot');put(tail,'span','','内部工作资料，客户请单独发送客户包。解压到同一目录后可打开附件。')
  btn(tail,'','回到全景','回到全景',()=>head.scrollIntoView({block:'start'}))
 }
 const popup=put(frame,'dialog','point-dialog')
 const bar=put(popup,'div','t-dialoghead'),pointname=put(bar,'h2',''),close=btn(bar,'','×','关闭画稿',()=>popup.close())
 const pane=put(popup,'div','t-pair'),a1=put(pane,'div','t-p'),a2=put(pane,'div','t-p')
 const text=put(popup,'div','t-detail'),meta=put(text,'div',''),pt=put(meta,'b',''),mat=put(meta,'p','')
 const opts=put(text,'div','t-opts')
 btn(opts,'','看位置','看位置',()=>{popup.close();focus(selected)})
 btn(opts,'','←','上件',()=>select(selected-1));btn(opts,'','→','下件',()=>select(selected+1))
 function select(k){
  if(!o.items.length)return
  selected=(k+o.items.length)%o.items.length;const i=o.items[selected]
  pointname.textContent=(i.tag||n2(selected))+'　'+i.name
  pt.textContent=[i.code,i.place,i.face?'朝'+i.face:''].filter(Boolean).join('　/　')
  mat.textContent=i.w+' × '+i.h+' 毫米　'+i.material+'　'+i.qty+' 件'
  a1.replaceChildren();a2.replaceChildren()
  img(a1,'',i.photo,i.place+'空间示意')
  a2.hidden=!i.art;if(i.art)img(a2,'',i.art,i.name+'画面')
  if(!popup.open)popup.showModal()
  points.forEach((v,j)=>v.setAttribute('aria-pressed',j===selected))
 }
 function gpu(){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'})
  if(!gl)return null
  const p=gl.createProgram()
  function shader(type,src){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('波形贴图无法显示')
    gl.attachShader(p,sh);gl.deleteShader(sh)
  }
  shader(gl.VERTEX_SHADER,'attribute vec2 pos; varying vec2 uv;void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}')
  shader(gl.FRAGMENT_SHADER,'precision highp float; varying vec2 uv;uniform sampler2D maps;uniform vec4 view;uniform vec2 size; void main(){vec3 d=normalize(vec3(uv*size,1.0));vec3 v=vec3(d.x,d.y*view.w+d.z*view.z,d.z*view.w-d.y*view.z);float x=v.x*view.y+v.z*view.x;float z=v.z*view.y-v.x*view.x;const float pi=3.14159265;vec2 q=vec2(0.5+atan(x,z)/(2.0*pi),0.5-asin(clamp(v.y,-1.0,1.0))/pi);gl_FragColor=texture2D(maps,q);}')
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('全景未就绪')
  gl.useProgram(p)
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const a=gl.getAttribLocation(p,'pos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)
  const loc=gl.getUniformLocation(p,'view'),sz=gl.getUniformLocation(p,'size'),tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
  return {max:2560,load(im){
    const cap=Math.min(8192,gl.getParameter(gl.MAX_TEXTURE_SIZE))
    if(im.naturalWidth>cap){const sm=el('canvas');sm.width=cap;sm.height=cap/2;sm.getContext('2d').drawImage(im,0,0,sm.width,sm.height);im=sm}
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im)
  },paint(w,h,sy,cy,sp,cp,x,y){
    gl.viewport(0,0,w,h);gl.uniform4f(loc,sy,cy,sp,cp);gl.uniform2f(sz,x,y);gl.drawArrays(gl.TRIANGLES,0,3)
  },stop(){gl.getExtension('WEBGL_lose_context')?.loseContext()}}
 }
 function cpu(){
  const context=canvas.getContext('2d',{alpha:false})
  let src,W,H
  return {max:1560,slow:true,load(im){
   W=im.naturalWidth;H=im.naturalHeight
   const c=el('canvas');c.width=W;c.height=H
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0)
   src=new Uint32Array(g.getImageData(0,0,W,H).data.buffer);c.width=1
  },paint(w,h,sy,cy,sp,cp,r,t){
   const image=context.createImageData(w,h),pixels=new Uint32Array(image.data.buffer)
   let n=0
   for(let j=0;j<h;j++){const y=(1-(j+.5)/h*2)*t,Y=y*cp+sp,Z=cp-y*sp
    for(let i=0;i<w;i++){
     const X=((i+.5)/w*2-1)*r,a=(.5+Math.atan2(X*cy+Z*sy,Z*cy-X*sy)/(2*Math.PI))*W,b=(.5-Math.atan2(Y,Math.sqrt(X*X+Z*Z))/Math.PI)*H
     pixels[n++]=src[(limit(b,0,H-1)|0)*W+(limit(a,0,W-1)|0)]
    }
   }
   context.putImageData(image,0,0)
  },stop(){src=null}}
 }
 let last=0
 function paint(now){
   frameId=0;if(stopped)return
   if(mode==='map'){placeMap();return}
   if(mode!=='panorama'||!inside||!engine)return
   const w=area.clientWidth,h=area.clientHeight
   if(w<1||h<1)return
   if(spin&&now){if(last&&!popup.open)yaw+=Math.min(.7,(now-last)*.008);last=now}
   const scale=Math.min(devicePixelRatio||1,(engine.slow&&(drag||spin)?670:engine.max)/Math.max(w,h))
   const W=Math.round(w*scale),H=Math.round(h*scale)
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
   const t=Math.tan(fov*rad/2)/Math.sqrt(Math.max(w/h,.68))
   engine.paint(W,H,Math.sin(yaw*rad),Math.cos(yaw*rad),Math.sin(pitch*rad),Math.cos(pitch*rad),t*W/H,t)
   if(spin)queue()
 }
 function queue(){if(!frameId&&!stopped)frameId=requestAnimationFrame(paint)}
 function turn(v){spin=v;auto.textContent=spin?'Ⅱ':'▷';auto.setAttribute('aria-pressed',spin);last=0;queue()}
 function changeZoom(v){fov=limit(fov+v,21,105);queue()}
 function apply(){
   canvas.hidden=mode!=='panorama';picture.hidden=!canvas.hidden;zoom.hidden=canvas.hidden;pins.hidden=mode!=='map'
   cards.forEach((b,k)=>b.setAttribute('aria-pressed',mode==='panorama'&&k===seat))
   small.forEach((b,k)=>b.setAttribute('aria-pressed',mode==='photo'&&k===photoIndex))
   mapBtn.setAttribute('aria-pressed',mode==='map')
   toast.hidden=true
 }
 let loaded=-1
 async function go(k,angle=o.tours[k].yaw??0,tilt=o.tours[k].pitch??-3,zoom=o.tours[k].fov??76){
   turn(false);seat=k;mode='panorama';yaw=angle;pitch=tilt;fov=zoom
   title.textContent=o.tours[k].name
   hint.textContent='拖动环视，双指缩放'
   apply();const t=++ticket
   if(loaded===k&&engine){inside=true;queue();return}
   inside=false;toast.hidden=false;toast.textContent='正在打开全景…'
   try{
    if(!engine)engine=gpu()||cpu()
    const im=new Image();im.src=o.tours[k].url;await im.decode()
    if(t!==ticket||stopped)return
    engine.load(im);loaded=k;inside=true;toast.hidden=true;queue()
   }catch{if(t===ticket){show(0);hint.textContent='全景未加载，可先看各角度照片'}}
 }
 function focus(k){
  const o1=o.items[k]
  const scores=o.tours.map(({at},j)=>{
   const [px,py,pz]=at,x=o1.x/1000-px,z=o1.y/1000-pz,dist=Math.hypot(x,z)||.01
   const dir=({南:-z,北:z,东:-x,西:x})[o1.face]||0
   return {j,dist,z,x,score:dir/dist-dist*.032,pitch:Math.atan2(o1.h/2000-py,dist)/rad}
  })
  const pos=scores.sort((a,b)=>b.score-a.score)[0]
  go(pos.j,Math.atan2(pos.x,-pos.z)/rad,limit(pos.pitch,-54,44),limit(Math.atan(Math.max(o1.w,o1.h)/1000/pos.dist*.72)*2/rad,33,93))
  area.scrollIntoView({block:'nearest'})
 }
 function show(k){
  ticket++;turn(false);mode='photo';photoIndex=(k+o.shots.length)%o.shots.length
  const a=o.shots[photoIndex];apply();picture.src=a.url;picture.alt=a.name;title.textContent=a.name;hint.textContent=n2(photoIndex)+' / '+String(o.shots.length).padStart(2,'0')
  small[photoIndex].scrollIntoView?.({block:'nearest',inline:'nearest'})
 }
 function placeMap(){
  const w=area.clientWidth,h=area.clientHeight,pad=Math.min(o.w,o.h)*.05375,ww=o.w+pad*2,hh=o.h+pad*2
  const s=Math.min(w/ww,h/hh)
  ;[...pins.children].forEach((a,k)=>{a.style.left=(w-s*ww)/2+(o.items[k].x+pad)*s+'px';a.style.top=(h-s*hh)/2+(o.items[k].y+pad)*s+'px'})
 }
 function showMap(){
  ticket++;turn(false);mode='map';apply();title.textContent='平面布置';hint.textContent='点击编号看画稿';picture.src=o.map;picture.alt='平面布置';placeMap()
 }
 o.items.forEach((q,k)=>{btn(pins,'',q.tag||n2(k),'平面图 '+q.name,()=>select(k))})
 const distance=()=>{const [a,b]=[...activePointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});turn(false)
  if(activePointers.size===2){pinching={dist:distance(),f:fov};drag=null;return}
  drag={x:e.clientX,y:e.clientY,a:yaw,b:pitch}
 }
 canvas.onpointermove=e=>{
   if(!activePointers.has(e.pointerId))return
   activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(pinching&&activePointers.size>=2){fov=limit(pinching.f*pinching.dist/Math.max(1,distance()),21,105);queue();return}
   if(!drag)return
   const k=fov/Math.max(240,Math.min(area.clientWidth,area.clientHeight))
   yaw=drag.a-(e.clientX-drag.x)*k;pitch=limit(drag.b+(e.clientY-drag.y)*k,-87,87);queue()
 }
 canvas.onpointerup=canvas.onpointercancel=e=>{activePointers.delete(e.pointerId);drag=null;pinching=null;queue()}
 canvas.onwheel=e=>{e.preventDefault();changeZoom(e.deltaY*.06)}
 canvas.onkeydown=e=>{
  const delta={ArrowLeft:[-7,0],ArrowRight:[7,0],ArrowUp:[0,6],ArrowDown:[0,-6]}[e.key]
  if(delta){e.preventDefault();turn(false);yaw+=delta[0];pitch=limit(pitch+delta[1],-87,87);queue()}
 }
 const observer=new ResizeObserver(queue);observer.observe(area);go(0)
 return ()=>{stopped=true;ticket++;observer.disconnect();cancelAnimationFrame(frameId);engine?.stop();frame.remove()}
}
