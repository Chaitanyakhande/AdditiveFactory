import * as T from 'three'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'
import {MeshoptSimplifier} from 'meshoptimizer'

// Preview only: original bytes/dimensions are never changed. Bake the transform
// into positions so every renderer and worker receives the same unit-size mesh.
export function parseModel(buffer,name){
 let obj
 if(/\.stl$/i.test(name)){
  if(buffer.byteLength<16)throw Error('Invalid STL')
  if(buffer.byteLength>=84&&new DataView(buffer).getUint32(80,true)*50+84>buffer.byteLength&&!/^\s*solid/i.test(new TextDecoder().decode(buffer.slice(0,120))))throw Error('Invalid STL')
  obj=new T.Group();obj.add(new T.Mesh(new STLLoader().parse(buffer)))
 }else if(/\.obj$/i.test(name)){
  const src=new TextDecoder().decode(buffer)
  if(src.split('\n').some(line=>line.length>8192))throw Error('Invalid OBJ')
  const raw=new OBJLoader().parse(src);obj=new T.Group()
  for(const m of [...raw.children])if(m.isMesh)obj.add(m)
 }else throw Error('Unsupported model')
 let count=0
 obj.traverse(m=>{if(m.isMesh){const p=m.geometry.attributes.position;if(!p||!p.array.every(Number.isFinite))throw Error('Invalid vertices');count+=m.geometry.index?.count??p.count}})
 if(count>3150000)throw new RangeError('This mesh exceeds 1,050,000 triangles. Export a lower resolution copy.')
 const box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3()),max=Math.max(...size.toArray())
 if(count<3||!Number.isFinite(max)||max<=0)throw Error('Empty model')
 const center=box.getCenter(new T.Vector3()),scale=2.8/max
 obj.traverse(m=>{if(!m.isMesh)return;const g=m.geometry;g.translate(-center.x,-center.y,-center.z);g.scale(scale,scale,scale);g.computeBoundingSphere()})
 obj.updateMatrixWorld(true)
 return {obj,triangles:count/3,dimensions:size.toArray().map(n=>Number(n.toFixed(3))).join(' × ')}
}
// Exact position welding (no simplification, no dropped triangles), then
// averaged normals on curved areas. Preserve hard creases by splitting corners
// whose face normal differs sharply from the averaged normal.
export async function prepareNormals(obj){
 await MeshoptSimplifier.ready
 if(!MeshoptSimplifier.supported)return obj
 const meshes=[];obj.traverse(m=>{if(m.isMesh)meshes.push(m)})
 for(const m of meshes){
  const old=m.geometry,p=old.attributes.position.array
  if(old.index){if(!old.attributes.normal)old.computeVertexNormals();continue}
  const remap=MeshoptSimplifier.generatePositionRemap(p,3)
  const [compact,count]=MeshoptSimplifier.compactMesh(remap)
  const positions=new Float32Array(count*3)
  for(let i=0;i<remap.length;i++){const dest=remap[i]*3;positions[dest]=p[i*3];positions[dest+1]=p[i*3+1];positions[dest+2]=p[i*3+2]}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setIndex(new T.BufferAttribute(remap,1));g.computeVertexNormals()
  const avg=g.attributes.normal.array,n=old.attributes.normal?.array
  if(n){
   // Retain supplied hard normals where averaging across perpendicular faces
   // would round an engineered corner. Original vertex coordinates stay exact.
   const posOut=new Float32Array(p.length),nOut=new Float32Array(p.length)
   posOut.set(positions);nOut.set(avg)
   let next=count
   for(let i=0;i<remap.length;i++){
    const j=remap[i]*3,k=i*3
    const len=Math.hypot(n[k],n[k+1],n[k+2])
    if(len>.01&&(n[k]*avg[j]+n[k+1]*avg[j+1]+n[k+2]*avg[j+2])/len<.78&&next<remap.length){
      const t=next*3;posOut[t]=p[k];posOut[t+1]=p[k+1];posOut[t+2]=p[k+2];nOut[t]=n[k]/len;nOut[t+1]=n[k+1]/len;nOut[t+2]=n[k+2]/len;remap[i]=next++
    }
   }
   g.setAttribute('position',new T.BufferAttribute(posOut.slice(0,next*3),3));g.setAttribute('normal',new T.BufferAttribute(nOut.slice(0,next*3),3))
  }
  g.computeBoundingSphere();m.geometry=g;old.dispose()
 }
 return obj
}
// Transfer typed arrays, not millions of JSON numbers. Mesh transforms are
// explicitly updated before serialization, including legacy gallery groups.
export function packModel(obj){
 obj.updateMatrixWorld(true)
 const meshes=[];obj.traverse(m=>{if(m.isMesh){const g=m.geometry;meshes.push({position:g.attributes.position.array,normal:g.attributes.normal?.array,index:g.index?.array,matrix:m.matrixWorld.toArray(),lineView:m.userData.lineView})}})
 return meshes
}
export function unpackModel(meshes){
 const obj=new T.Group()
 for(const d of meshes){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(d.position,3))
  if(d.normal)g.setAttribute('normal',new T.BufferAttribute(d.normal,3))
  if(d.index)g.setIndex(new T.BufferAttribute(d.index,1))
  if(!d.normal)g.computeVertexNormals()
  const m=new T.Mesh(g);if(d.lineView!==undefined)m.userData.lineView=d.lineView
  m.visible=d.lineView!==true
  m.matrix.fromArray(d.matrix);m.matrix.decompose(m.position,m.quaternion,m.scale);obj.add(m)
 }
 obj.updateMatrixWorld(true);return obj
}
export function fittedDistance(radius,aspect,fov=34,margin=1.13){
 const vertical=T.MathUtils.degToRad(fov/2),horizontal=Math.atan(Math.tan(vertical)*aspect)
 return radius*margin/Math.sin(Math.min(horizontal,vertical))
}

// Interaction-only LOD with a strict object-relative error bound. Meshopt
// collapses connected edges, preserving topology; never samples random faces.
// Original geometry remains the settled Solid / Mesh view.
export async function interactionGeometry(geometry){
 await MeshoptSimplifier.ready
 const p=geometry.attributes.position.array,idx=geometry.index?.array,n=geometry.attributes.normal?.array
 if(!MeshoptSimplifier.supported||!idx||idx.length<210000)return null
 const [indices,error]=MeshoptSimplifier.simplify(Uint32Array.from(idx),p,3,180000,.00065,['LockBorder'])
 if(indices.length>=idx.length*.8||error>.00065)return null
 const [remap,count]=MeshoptSimplifier.compactMesh(indices),positions=new Float32Array(count*3),normals=n?new Float32Array(count*3):null
 for(let i=0;i<remap.length;i++){
  const to=remap[i];if(to>=count)continue
  for(let j=0;j<3;j++){positions[to*3+j]=p[i*3+j];if(n)normals[to*3+j]=n[i*3+j]}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setIndex(new T.BufferAttribute(indices,1));if(normals)g.setAttribute('normal',new T.BufferAttribute(normals,3));else g.computeVertexNormals()
 return g
}
