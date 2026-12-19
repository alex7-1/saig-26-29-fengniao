'use strict'
// Ten print masters for the fictional opening. All shapes stay vector in the PDF.
function stationery(g,p,item,left,top,w,h,th){
 const {main:red,ink:deep,paper:cream,sun:gold,dark}=th
 const b=item.bleed||0, W=w-b*2,H=h-b*2,U=Math.min(W,H)
 if(!item.master||W<=0||H<=0)return false
 const X=x=>left+b+W*x,Y=y=>top+b+H*y
 const fill=c=>g.rect(left,top,w,h,c)
 const box=(x,y,l,k,c)=>g.rect(X(x),Y(y),W*l,H*k,c)
 const line=(x,y,x2,y2,c,t=.003)=>g.line(X(x),Y(y),X(x2),Y(y2),c,U*t)
 const dot=(x,y,r,c)=>g.oval(X(x),Y(y),U*r,U*r,c)
 const type=(s,x,y,size,c,max=.84,align='left')=>g.text(s,X(x),Y(y),U*size,c,align,max*W)
 const date=p.eventDate?.replaceAll('-','.')||'日期待定'
 const word=item.word||item.name,head=p.title
 const z=Number(item.master)
 const motif=(x,y,size,c)=>{
   const pt=ps=>g.poly(ps.map(([a,t])=>[X(x)+size*U*a,Y(y)+size*U*t]),c)
   pt([[0,0],[.57,.24],[.49,.56]])
   pt([[0,.32],[.36,.5],[.30,.72]])
   pt([[.62,.24],[.76,.22],[1,.31],[.76,.34],[.48,.76],[.19,.97],[.40,.56],[.51,.64]])
 }
 function river(y,span,slope,colors,tilt=0){
  const pt=(t,k)=>y+Math.sin((t+.1*k)*Math.PI*2.35+z*.37)*span+Math.cos(t*4.3+.23*k+.1*z)*span*.51+tilt*(t-.5)-slope*t*t*t+k*.058
  for(const [k,c] of colors.entries()){
    const points=[]
    for(let i=0;i<130;i++){
      const t=-b/W+i/129*w/W
      points.push([X(t),Y(pt(t,k))])
    }
    g.poly([...points,[left+w,top+h],[left,top+h]],c)
  }
 }
 function bridge(x,y,width,height,c){
   const R=height*U/H
   line(x,y,x+width,y,c,.008)
   for(let j=0;j<20;j++){
     const a=j/20,t=(j+1)/20
     const f=u=>y-R*(.08+.91*Math.sin(Math.PI*u)**2)
     line(x+a*width,f(a),x+t*width,f(t),c,.005)
     line(x+a*width,y,x+t*width,f(t),c,.003)
     line(x+t*width,y,x+t*width,f(t),c,.0036)
   }
   for(const a of [.2,.5,.8])line(x+a*width,y,x+a*width,y+R*.38,c,.013)
 }
 function route(x,y,dist,count,c){
   line(x,y,x+dist,y,c,.007)
   for(let k=0;k<count;k++)dot(x+dist*k/(count-1),y,.017,c)
 }
 const title='汉口设计周'
 if(z===1){
   fill(red)
   motif(.049,.083,.101,cream);type(title,.129,.157,.058,cream)
   type('武汉  /  开幕展',.95,.157,.05,cream,.36,'right')
   type(word,.048,.501,.268,cream,.82)
   type(date,.05,.635,.066,cream)
   dot(.813,.594,.086,gold);bridge(.56,.701,.402,.101,cream)
   river(.796,.038,.045,[gold,red,cream,red,deep])
 }else if(z===2){
   fill(cream)
   box(.768,-b/H,.232+b/W,1+2*b/H,red)
   type(title+'     /     '+head,.04,.144,.062,deep,.66)
   line(.04,.21,.728,.21,deep,.002)
   type(word,.04,.614,.294,red,.47)
   type('江畔红砖展厅',.04,.820,.063,deep,.36)
   type(date,.04,.908,.05,deep,.42)
   dot(.635,.492,.127,gold);bridge(.434,.692,.28,.151,deep)
   type('入场联',.884,.170,.064,cream,.17,'center')
   type('01',.883,.624,.246,cream,.176,'center')
   type('一人一次',.884,.892,.053,cream,.175,'center')
   for(let k=0;k<15;k++)line(.782,.025+k*.065,.782,.057+k*.065,cream,.004)
 }else if(z===3){
   fill(gold)
   box(-b/W,-b/H,1+2*b/W,.22+b/H,deep)
   motif(.070,.073,.105,cream);type(head,.925,.143,.071,cream,.65,'right')
   type(word,.067,.446,.238,deep,.86)
   line(.071,.49,.93,.49,deep)
   type('汉口设计周    /    全场通行',.071,.558,.047,deep)
   type(date,.071,.651,.044,deep)
   bridge(.50,.68,.413,.132,deep)
   river(.766,.035,.01,[red,gold,cream,red,deep],.026)
 }else if(z===4){
   fill(cream)
   motif(.082,.069,.096,red);type(title,.917,.119,.045,deep,.55,'right')
   line(.082,.165,.917,.165,red,.0023)
   type(word,.08,.314,.161,red)
   type('共赴「'+head+'」开幕展',.083,.399,.052,deep,.85)
   type('沿江而行，在老厂房里重读汉口。',.083,.485,.040,deep)
   type(date+'     上午十时',.083,.568,.046,red)
   type('武汉   ·   江畔红砖展厅',.083,.625,.038,deep)
   dot(.786,.658,.087,gold);bridge(.489,.75,.429,.113,red)
   river(.835,.032,.018,[red,cream,gold,red,deep],.026)
 }else if(z===5){
   fill(red)
   motif(.043,.08,.095,cream);type(head+'     /     开幕展',.949,.162,.055,cream,.50,'right')
   type(word,.5,.590,.348,cream,.72,'center')
   line(.05,.69,.95,.69,gold,.002)
   river(.854,.043,.033,[deep,red,gold,cream,deep])
 }else if(z===6){
   fill(red)
   motif(.42,.05,.165,cream)
   for(const [k,s] of Array.from(word).entries())type(s,.5,.234+k*.119,.296,cream,.66,'center')
   type(head,.5,.697,.082,cream,.75,'center')
   dot(.66,.79,.146,gold);bridge(.107,.837,.79,.238,cream)
   river(.892,.028,.043,[gold,cream,red,deep])
 }else if(z===7){
   fill(gold);dot(.5,.485,.428,red)
   motif(.439,.148,.140,cream)
   type(word,.5,.503,.163,cream,.779,'center')
   type('汉 口  设计周',.50,.596,.048,cream,.56,'center')
   bridge(.293,.733,.414,.062,cream)
 }else if(z===8){
   fill(cream)
   type(head,.078,.115,.067,red,.54)
   type(title,.92,.109,.04,deep,.35,'right')
   line(.078,.158,.92,.158,deep)
   type(word,.075,.29,.145,deep)
   line(.129,.372,.129,.782,red,.011)
   for(const [j,s] of ['南口签到','东侧作品展','北侧主展墙','西窗合影','南口离场'].entries()){
     let y=.374+j*.098
     dot(.129,y,.031,red);dot(.129,y,.012,cream)
     type('0'+(j+1),.213,y+.016,.041,red,.10)
     type(s,.33,y+.016,.058,deep,.56)
   }
   river(.919,.025,.065,[red,cream,gold,deep])
 }else if(z===9){
   fill(cream)
   type(title,.065,.09,.055,deep)
   type('武汉   /   '+date,.935,.09,.037,deep,.40,'right')
   line(.067,.119,.934,.119,deep)
   type(head,.056,.298,.23,red,.883)
   type(word,.07,.415,.105,deep,.65)
   dot(.739,.581,.201,gold);bridge(.065,.674,.873,.154,deep)
   river(.772,.030,.044,[red,cream,red,deep,red])
   type('江畔红砖展厅',.067,.961,.040,cream,.55)
   type('10:00 — 17:00',.932,.961,.039,cream,.29,'right')
 }else if(z===10){
   fill(red)
   type(word,.05,.698,.507,cream,.56)
   type(head+'    /    开幕展',.052,.216,.072,cream,.43)
   line(.662,.49,.936,.49,cream,.063)
   line(.868,.252,.936,.49,cream,.063)
   line(.868,.728,.936,.49,cream,.063)
   route(.055,.867,.88,7,gold)
 }else return false
 return true
}
module.exports={stationery}
