import * as T from 'three'
import {assemble} from './StudioScene'
import {software} from './Software'
const scenes=new Map()
let surface,renderer
const camera=new T.PerspectiveCamera(34,1,.05,100)
function dispose(scene){scene?.traverse(m=>{m.geometry?.dispose();if(m.material&&!Array.isArray(m.material))m.material.dispose()})}
self.onmessage=({data:d})=>{
 try{
  if(d.type==='release'){const item=scenes.get(d.key);dispose(item?.scene);scenes.delete(d.key);return}
  if(!surface){surface=new OffscreenCanvas(2,2);renderer=software(surface)}
  let item=scenes.get(d.key)
  if(!item){
   const scene=new T.Scene(),world=new T.Group();scene.add(world)
   const shape=d.id===6&&d.shape?new T.ObjectLoader().parse(d.shape):null
   const animate=assemble(world,d.id,shape,false)
   item={scene,world,animate};scenes.set(d.key,item)
  }
  item.animate(d.value)
  if(d.id===6)item.world.traverse(m=>{if(m.isMesh){const view=d.wire==='grid'?true:d.wire;if(m.userData.lineView!==undefined)m.visible=m.userData.lineView===view;m.material.wireframe=view===true}})
  camera.position.fromArray(d.position);camera.quaternion.fromArray(d.quaternion);camera.aspect=d.aspect;camera.fov=d.fov;camera.updateProjectionMatrix()
  renderer.setSize(d.width,d.height);renderer.render(item.scene,camera)
  const bitmap=surface.transferToImageBitmap()
  self.postMessage({key:d.key,bitmap,serial:d.serial},[bitmap])
 }catch(e){self.postMessage({key:d.key,error:String(e),serial:d.serial})}
}
