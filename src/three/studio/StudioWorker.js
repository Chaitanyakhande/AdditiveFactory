import * as T from 'three'
import {assemble} from './StudioScene'
import {software} from './Software'
import {unpackModel,interactionGeometry} from '../model/ModelGeometry'
const scenes=new Map()
let surface,renderer
const camera=new T.PerspectiveCamera(34,1,.05,100)
function dispose(scene){scene?.traverse(m=>{m.userData.fullGeometry?.dispose();m.userData.interactionGeometry?.dispose();m.geometry?.dispose();if(m.material&&!Array.isArray(m.material))m.material.dispose()})}
let queue=Promise.resolve()
self.onmessage=({data:d})=>{queue=queue.then(()=>handle(d))}
async function handle(d){
 try{
  if(d.type==='release'){const item=scenes.get(d.key);dispose(item?.scene);scenes.delete(d.key);return}
  if(!surface){surface=new OffscreenCanvas(2,2);renderer=software(surface)}
  let item=scenes.get(d.key)
  if(!item){
   const scene=new T.Scene(),world=new T.Group();scene.add(world)
   const shape=d.id===6&&d.shape?unpackModel(d.shape):null
   const animate=assemble(world,d.id,shape,false)
   item={scene,world,animate};scenes.set(d.key,item)
  }
  item.animate(d.value)
  if(d.id===6&&d.interacting&&!item.lodReady){
   item.lodReady=true
   const meshes=[];item.world.traverse(m=>{if(m.isMesh)meshes.push(m)})
   for(const m of meshes){m.userData.fullGeometry=m.geometry;try{m.userData.interactionGeometry=await interactionGeometry(m.geometry)}catch{}}
  }
  if(d.id===6)item.world.traverse(m=>{if(m.isMesh&&m.userData.fullGeometry)m.geometry=d.interacting&&m.userData.interactionGeometry?m.userData.interactionGeometry:m.userData.fullGeometry})

  if(d.id===6)item.world.traverse(m=>{if(m.isMesh){const view=d.wire==='grid'?true:d.wire;if(m.userData.lineView!==undefined)m.visible=m.userData.lineView===view;m.material.wireframe=view===true}})
  camera.position.fromArray(d.position);camera.quaternion.fromArray(d.quaternion);camera.aspect=d.aspect;camera.fov=d.fov;camera.near=d.near??.05;camera.far=d.far??100;camera.updateProjectionMatrix()
  renderer.setSize(d.width,d.height);renderer.render(item.scene,camera)
  const bitmap=surface.transferToImageBitmap()
  self.postMessage({key:d.key,bitmap,serial:d.serial},[bitmap])
 }catch(e){self.postMessage({key:d.key,error:String(e),serial:d.serial})}
}
