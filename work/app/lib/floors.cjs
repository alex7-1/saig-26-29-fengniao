'use strict'
const {createCanvas,canvasPainter}=require('./drawing.cjs')
// The saved extent is exactly the venue boundary. One grid cell is one metre.
const cached=new Map()
const template=id=>['hall-map','court-map'].includes(id)
function floor(id){
 if(!template(id))throw Error('无此底图')
 if(cached.has(id))return cached.get(id)
 const hall=id==='hall-map',w=hall?16:23,d=hall?20:14,s=hall?96:84
 const cv=createCanvas(s*w,s*d),g=canvasPainter(cv.getContext('2d'),s)
 const wall='#575E5A',wind='#ABC3C9',light='#DBE0DB',grid='#E9EDE8',txt='#86948C'
 g.rect(0,0,w,d,'#FFFFFF')
 for(let j=1;j<w;j++)g.line(j,0,j,d,j%5===0?light:grid,j%5===0?.025:.014)
 for(let j=1;j<d;j++)g.line(0,j,w,j,j%5===0?light:grid,j%5===0?.025:.014)
 g.rect(0,0,w,.08,wall);g.rect(0,0,.08,d,wall);g.rect(w-.08,0,.08,d,wall)
 g.rect(0,d-.08,w*.415,.08,wall);g.rect(w*.585,d-.08,w*.415,.08,wall)
 for(const x of [w*.415,w*.585]){
   const k=x>w/2?-1:1,r=.085*w
   g.line(x,d,x,d-r,wall,.04)
   let a=x,b=d-r
   for(let j=1;j<=32;j++){
    const t=j/32*Math.PI/2,xx=x+k*r*Math.sin(t),yy=d-r*Math.cos(t)
    g.line(a,b,xx,yy,txt,.018);a=xx;b=yy
   }
 }
 if(hall){
   for(const x of [0,w-.21]){
     for(let j=0;j<5;j++)g.rect(x,j*(d-.3)/4,.21,.3,wall)
   }
   for(let j=0;j<4;j++){
    const y=.44+j*(d-.3)/4
    g.rect(.02,y,.14,4.35,'#E3EFF1');g.rect(.14,y,.03,4.35,wind)
    g.rect(.06,y,.024,4.35,wind)
    g.rect(.02,y+2.17,.145,.024,wall)
   }
   g.text('西 窗',.4,6.41,.32,txt)
   g.text('展 厅',w/2,d*.48,.74,'#C6CEC8','center')
 }else{
   g.rect(18.6,0,4.1,2.2,'#F1F0E7');g.rect(18.6,0,4.1,.08,'#FFFFFF')
   g.text('拱门通道',20.65,1.26,.39,txt,'center')
   for(const x of [.67,w-.67]){
    g.oval(x,d-.86,.58,.58,'#D5E4D6');g.oval(x,d-.86,.28,.28,'#ADC1A9')
   }
   g.text('小 广 场',w*.50,d*.485,.7,'#C6CEC8','center')
 }
 g.text(w+' × '+d+' 米',w/2,d*.48+.68,.38,'#ADB7AE','center')
 g.text('北 ↑',w*.955,d*.5,.34,txt,'right')
 g.text('南口',w/2,d-.67,.33,txt,'center')
 g.text('每格 1 米',1.73,d-.56,.31,txt)
 const data=cv.toBuffer('image/jpeg',96)
 cached.set(id,data)
 return data
}
module.exports={floor,template}
