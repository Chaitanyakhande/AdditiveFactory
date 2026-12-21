import * as T from 'three'
import {knotSoftware} from './KnotSoftware'
let renderer=null,scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,50)
const meshes=new Map(),uniforms={}
for(const key of ['scan','edgeGlow','layer','flowPhase','flowAmount','cadScan'])uniforms[key]={value:0}
const material=new T.ShaderMaterial({uniforms})
self.onmessage=({data:d})=>{
 try{
  if(d.type==='init'){renderer=knotSoftware(d.canvas);return}
  if(d.type==='dispose'){renderer?.dispose();return}
  if(d.type!=='render'||!renderer)return
  const start=performance.now()
  scene.children.forEach(m=>m.visible=false)
  for(const obj of d.meshes){
   let mesh=meshes.get(obj.key)
   if(!mesh){mesh=new T.Mesh(new T.BufferGeometry(),material);mesh.matrixAutoUpdate=false;meshes.set(obj.key,mesh);scene.add(mesh)}
   if(obj.geometry){const g=mesh.geometry;for(const [name,arr] of Object.entries(obj.geometry.attrs))g.setAttribute(name,new T.BufferAttribute(arr,['uv'].includes(name)?2:['cutFace','knotAO'].includes(name)?1:3));if(obj.geometry.index)g.setIndex(new T.BufferAttribute(obj.geometry.index,1))}
   if(obj.dynamic)for(const [name,arr] of Object.entries(obj.dynamic))mesh.geometry.attributes[name].array.set(arr)
   mesh.matrix.fromArray(obj.matrix);mesh.matrixWorldNeedsUpdate=true;mesh.visible=true
  }
  for(const [k,v] of Object.entries(d.uniforms))uniforms[k].value=v
  cam.position.fromArray(d.camera.position);cam.quaternion.fromArray(d.camera.quaternion);cam.aspect=d.camera.aspect;cam.updateProjectionMatrix()
  if(d.width!==renderer.width||d.height!==renderer.height){renderer.setSize(d.width,d.height);renderer.width=d.width;renderer.height=d.height}
  renderer.render(scene,cam)
  self.postMessage({ok:true,cost:performance.now()-start})
 }catch(e){self.postMessage({error:String(e)})}
}
