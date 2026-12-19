// Software path for computers without WebGL2. Uses the same meshes, camera and artwork.
import {Matrix4,Vector4,Color} from 'three'
import {ctx} from './canvas'
const pack=c=>((255<<24)|(Math.min(255,Math.round(c.b*255))<<16)|(Math.min(255,Math.round(c.g*255))<<8)|Math.min(255,Math.round(c.r*255)))>>>0
function splitNear(vertices){
 const result=[]
 let p=vertices.at(-1),d=p[2]+p[3]
 for(const q of vertices){
  const n=q[2]+q[3]
  if((n>0)!==(d>0)){let t=d/(d-n);result.push(p.map((x,j)=>x+(q[j]-x)*t))}
  if(n>0)result.push(q)
  p=q;d=n
 }
 return result
}
function drawTri(a,b,c,texture,buf,depth,w,h){
 const x0=a[0],x1=b[0],x2=c[0],y0=a[1],y1=b[1],y2=c[1]
 const A=x1-x0,B=y1-y0,C=x2-x0,D=y2-y0,det=A*D-B*C
 if(det>=-.00001)return
 const l=Math.max(0,Math.floor(Math.min(x0,x1,x2))),r=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2)))
 const t=Math.max(0,Math.floor(Math.min(y0,y1,y2))),bt=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)))
 if(l>r||t>bt)return
 const inv=1/det,du=D*inv,dv=-B*inv
 const tw=texture?.w||0,th=texture?.h||0,tex=texture?.data
 const k0=a[3],k1=b[3],k2=c[3]
 for(let y=t;y<=bt;y++){
  const mx=l+.5-x0,my=y+.5-y0
  let u=(mx*D-my*C)*inv,v=(my*A-mx*B)*inv
  for(let x=l,m=y*w+l;x<=r;x++,m++,u+=du,v+=dv){
   const f=1-u-v
   if(f<-.00001||u<-.00001||v<-.00001)continue
   const z=f*a[2]+u*b[2]+v*c[2]
   if(z>1||z>depth[m])continue
   depth[m]=z
   let f0=f*k0,f1=u*k1,f2=v*k2
   const K=1/(f0+f1+f2)
   f0*=K;f1*=K;f2*=K
   if(tex){
    const U=f0*a[4]+f1*b[4]+f2*c[4],V=f0*a[5]+f1*b[5]+f2*c[5]
    const tx=Math.min(tw-1,Math.max(0,Math.floor(U*tw))),ty=Math.min(th-1,Math.max(0,Math.floor((1-V)*th)))
    buf[m]=tex[ty*tw+tx]
   }else{
    const R=f0*a[6]+f1*b[6]+f2*c[6],G=f0*a[7]+f1*b[7]+f2*c[7],V=f0*a[8]+f1*b[8]+f2*c[8]
    buf[m]=0xff000000|((V+.5)<<16)|((G+.5)<<8)|((R+.5)|0)
   }
  }
 }
}
export class SoftwareRenderer{
 constructor(){this.g=ctx(2,2,true);this.domElement=this.g.canvas;this.cache=new WeakMap()}
 setSize(w,h){this.domElement.width=w;this.domElement.height=h}
 getTexture(pic){
  if(!pic)return null
  let item=this.cache.get(pic)
  if(!item){const {width:w,height:h}=pic
   const frame=pic.getContext('2d').getImageData(0,0,w,h)
   item={w,h,data:new Uint32Array(frame.data.buffer)}
   this.cache.set(pic,item)
  }
  return item
 }
 render(scene,camera){
  const {width:w,height:h}=this.domElement,g=this.g
  if(!this.frame||this.frame.width!==w||this.frame.height!==h){this.frame=g.createImageData(w,h);this.z=new Float64Array(w*h)}
  const data=new Uint32Array(this.frame.data.buffer)
  data.fill(pack(scene.background.clone().convertLinearToSRGB()));this.z.fill(Infinity)
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
  const proj=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const vec=new Vector4(),color=new Color()
  scene.traverseVisible(ob=>{
   if(!ob.isMesh)return
   const mat=ob.material,mvp=new Matrix4().multiplyMatrices(proj,ob.matrixWorld)
   const {position,uv,color:rgba}=ob.geometry.attributes,idx=ob.geometry.index.array,vert=[]
   for(let j=0;j<position.count;j++){
    vec.set(position.getX(j),position.getY(j),position.getZ(j),1).applyMatrix4(mvp)
    color.copy(mat.color)
    if(mat.vertexColors&&rgba){color.r*=rgba.getX(j);color.g*=rgba.getY(j);color.b*=rgba.getZ(j)}
    color.convertLinearToSRGB()
    vert.push([vec.x,vec.y,vec.z,vec.w,uv.getX(j),uv.getY(j),Math.min(255,color.r*255),Math.min(255,color.g*255),Math.min(255,color.b*255)])
   }
   const tex=this.getTexture(mat.map?.image)
   for(let j=0;j<idx.length;j+=3){
    const verts=splitNear([vert[idx[j]],vert[idx[j+1]],vert[idx[j+2]]])
    if(verts.length<3)continue
    const tri=verts.map(v=>[(v[0]/v[3]+1)*.5*w,(1-v[1]/v[3])*.5*h,v[2]/v[3],1/v[3],...v.slice(4)])
    drawTri(tri[0],tri[1],tri[2],tex,data,this.z,w,h)
    if(tri.length===4)drawTri(tri[0],tri[2],tri[3],tex,data,this.z,w,h)
   }
  })
  g.putImageData(this.frame,0,0)
 }
 dispose(){this.cache=new WeakMap();this.frame=this.z=null;this.domElement.width=1}
}
