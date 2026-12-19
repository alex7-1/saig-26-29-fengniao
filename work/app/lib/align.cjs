'use strict'
// Compare a near-frontal print with a phone shot. All coordinates are fractions
// of the image. No image, descriptor or cache is sent outside the local process.
const size=224
function pyramid(b){
 const levels=[]
 let a=new Float32Array(size*size)
 for(let i=0;i<a.length;i++)a[i]=(.299*b[3*i]+.587*b[3*i+1]+.114*b[3*i+2])/255
 for(let n=size;n>=28;n>>=1){
   levels.unshift(a)
   const z=new Float32Array(n*n/4)
   for(let y=0;y<n;y+=2)for(let x=0;x<n;x+=2){
    const j=y*n+x
    z[(y>>1)*(n>>1)+(x>>1)]=(a[j]+a[j+1]+a[j+n]+a[j+n+1])*.25
   }
   a=z
 }
 return levels
}
function match(a,b,n,pose,step=1,stats=false){
 const [cx,cy,w,h,dx,dy,p,q]=pose
 for(const x of [-.49,.49])for(const y of [-.49,.49]){
    const v=1+x*p+y*q
    if(Math.abs(cx-.5+(x*w+y*dx)/v)>.515||Math.abs(cy-.5+(y*h+x*dy)/v)>.515)return -1
 }
 let sa=0,sb=0,aa=0,bb=0,ab=0,m=0
 const border=Math.max(1,Math.floor(n*.029))
 const zones=stats?Array.from({length:64},()=>[0,0,0,0,0,0]):null
 const small=stats?Array.from({length:256},()=>[0,0,0,0,0,0]):null
 for(let j=border;j<n-border;j+=step){
   const y=(j+.5)/n-.5,rx=dx*y,ry=h*y,z=1+q*y
   for(let i=border;i<n-border;i+=step){
     const x=(i+.5)/n-.5,k=n/(z+p*x)
     const u=n*cx-.5+k*(x*w+rx),v=n*cy-.5+k*(x*dy+ry)
     const ix=Math.floor(u),iy=Math.floor(v)
     if(ix<0||iy<0||ix>=n-1||iy>=n-1)continue
     const A=a[j*n+i],f=u-ix,g=v-iy,t=iy*n+ix
     const B=(1-g)*(b[t]+f*(b[t+1]-b[t]))+g*(b[t+n]+f*(b[t+n+1]-b[t+n]))
     sa+=A;sb+=B;aa+=A*A;bb+=B*B;ab+=A*B;m++
     if(stats){
       const cell=zones[Math.floor(8*j/n)*8+Math.floor(8*i/n)]
       cell[0]+=A;cell[1]+=B;cell[2]+=A*A;cell[3]+=B*B;cell[4]+=A*B;cell[5]++
       const sub=small[Math.floor(16*j/n)*16+Math.floor(16*i/n)]
       sub[0]+=A;sub[1]+=B;sub[2]+=A*A;sub[3]+=B*B;sub[4]+=A*B;sub[5]++
     }
   }
 }
 const correlation=(x,y,r,s,t,k)=>(t-x*y/k)/Math.sqrt(Math.max(.0000001,(r-x*x/k)*(s-y*y/k)))
 const score=correlation(sa,sb,aa,bb,ab,m)
 if(!stats)return score
 const rich=zones.filter(([x,y,r,s,t,k])=>k>32&&Math.sqrt(Math.max(0,(r-x*x/k)/k))>.092)
 const locals=rich.map(v=>correlation(...v))
 const agreed=locals.filter(x=>x>.40).length
 const bad=locals.filter(x=>x<.14).length
 // Small areas identify a changed word even when the background and logo
 // dominate overall similarity. Center both tiles to discount local shading.
 const errors=small.filter(v=>v[5]>95).map(([x,y,r,s,t,k])=>{
   const av=Math.max(0,r/k-(x/k)**2),bv=Math.max(0,s/k-(y/k)**2)
   const cv=t/k-x*y/(k*k)
   const gain=Math.max(.56,Math.min(1.46,Math.sqrt(bv/(av+1e-8))))
   return Math.sqrt(Math.max(0,bv+gain*gain*av-2*gain*cv))
 }).sort((u,v)=>v-u)
 return {score:+score.toFixed(3),detail:rich.length,agreement:+(agreed/Math.max(1,rich.length)).toFixed(3),bad,
   patch:+(errors[0]||0).toFixed(3),cluster:+((errors.slice(0,4).reduce((a,b)=>a+b,0))/4).toFixed(3)}
}
function alignment(A,B,aspect){
 const first=[]
 const add=(cx,cy,w,h)=>{
   const pose=[cx,cy,w,h,0,0,0,0]
   const score=match(A[0],B[0],28,pose)
   if(score>0)first.push({score,pose})
 }
 for(const depth of [.58,.67,.75,.81,.86,.90,.94,.98,1])for(const gain of [.91,1,1.09]){
   const ratio=aspect*gain,w=Math.min(1,ratio)*depth,h=Math.min(1,1/ratio)*depth
   if(Math.min(w,h)<.34)continue
   for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)add(.5+x*.033,.5+y*.033,w,h)
 }
 first.sort((a,b)=>b.score-a.score)
 if(!first.length||first[0].score<.29)return null
 const seeds=[]
 for(const s of first){
   if(seeds.every(o=>o.pose.reduce((sum,v,j)=>sum+Math.abs(v-s.pose[j]),0)>.071))seeds.push(s)
   if(seeds.length===4)break
 }
 for(const [j,steps] of [[0,[.024,.012]],[1,[.01,.005]],[2,[.004,.002]],[3,[.0015,.00075]]]){
   const len=28<<j
   for(const s of seeds){
     const f=()=>match(A[j],B[j],len,s.pose,j===3?3:j===2?2:1)
     s.score=f()
     for(const step of steps){
       for(let repeat=0;repeat<4;repeat++){
         let changed=false
         for(let k=0;k<8;k++){
           const old=s.pose[k],delta=step*[1,1,2,2,2,2,4,4][k]
           let best=old
           for(const sign of [-1,1]){
             s.pose[k]=old+sign*delta
             if(k>3&&Math.abs(s.pose[k])>(k>5?.22:.18))continue
             if((k===2||k===3)&&(s.pose[k]<.32||s.pose[k]>1.05))continue
             const trial=f()
             if(trial>s.score+.000001){best=s.pose[k];s.score=trial;changed=true}
           }
           s.pose[k]=best
         }
         if(!changed)break
       }
     }
   }
   seeds.sort((a,b)=>b.score-a.score)
   seeds.length=Math.min(seeds.length,j===0?2:1)
 }
 const pose=seeds[0].pose,details=match(A[3],B[3],size,pose,1,true)
 if(!details||typeof details!=='object')return null
 return {...details,coverage:+(pose[2]*pose[3]).toFixed(3)}
}
module.exports={pyramid,alignment}
