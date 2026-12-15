import * as T from 'three'
// Project the same meshes with a depth-sorted canvas painter on non-WebGL devices.
export function software(canvas){
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error('Canvas unavailable')
 let ratio=1
 const light=new T.Vector3(.4,.76,.52).normalize()
 const vp=new T.Matrix4(),mp=new T.Matrix4(),normal=new T.Matrix3(),p=new T.Vector3(),n=new T.Vector3(),basis=new T.Color()
 function render(scene,cam){
  const w=canvas.width,h=canvas.height
  if(!w||!h)return
  scene.updateMatrixWorld();cam.updateMatrixWorld()
  vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  ctx.clearRect(0,0,w,h)
  let triangles=[]
  scene.traverseVisible(m=>{
   if(!m.isMesh)return
   const g=m.geometry,index=g.index,attr=g.attributes.position,mat=m.material
   if(!attr)return
   mp.multiplyMatrices(vp,m.matrixWorld)
   normal.getNormalMatrix(m.matrixWorld)
   const count=index?index.count:attr.count,step=Math.max(1,Math.ceil(count/120000))*3
   const pts=new Map()
   function vertex(j){
    j=index?index.getX(j):j
    if(!pts.has(j)){
     p.fromBufferAttribute(attr,j)
     const test=mat.clippingPlanes?.[0],hidden=test&&test.distanceToPoint(p.clone().applyMatrix4(m.matrixWorld))<0
     p.applyMatrix4(mp)
     pts.set(j,[(1+p.x)*w/2,(1-p.y)*h/2,p.z,hidden])
    }
    return pts.get(j)
   }
   for(let i=0;i+2<count;i+=step){
    const a=vertex(i),b=vertex(i+1),c=vertex(i+2)
    if(a[3]&&b[3]&&c[3])continue
    const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    if(!mat.transparent&&area>0&&mat.side!==T.DoubleSide)continue
    let brightness=.72
    if(g.attributes.normal){n.fromBufferAttribute(g.attributes.normal,index?index.getX(i):i).applyNormalMatrix(normal);brightness=.34+Math.max(0,n.dot(light))*.88}
    const color=basis.copy(mat.color).multiplyScalar(brightness).getStyle()
    triangles.push([a,b,c,a[2]+b[2]+c[2],color,mat.opacity,mat.wireframe])
   }
  })
  triangles.sort((a,b)=>b[3]-a[3])
  ctx.lineWidth=.55*ratio
  for(let [a,b,c,z,color,opacity,wire] of triangles){
   ctx.globalAlpha=opacity;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath()
   ctx.strokeStyle=ctx.fillStyle=color;if(!wire)ctx.fill();ctx.stroke()
  }
  ctx.globalAlpha=1
 }
 return {render,setPixelRatio(v){ratio=v},setSize(w,h){canvas.width=w*ratio;canvas.height=h*ratio},dispose(){}}
}
