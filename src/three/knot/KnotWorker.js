import {createKnot,createSlices} from './KnotGeometry'
self.onmessage=({data})=>{
 try{
  const source=createKnot(data?.segments,data?.radial)
  const slices=createSlices(source,10).map(({geometry,offset})=>{
   const {position,normal,uv,cutFace}=geometry.attributes
   const values={position:position.array,normal:normal.array,uv:uv.array,cutFace:cutFace.array,index:geometry.index.array,offset}
   geometry.dispose();return values
  })
  source.dispose()
  self.postMessage({slices},slices.flatMap(s=>[s.position.buffer,s.normal.buffer,s.uv.buffer,s.cutFace.buffer,s.index.buffer]))
 }catch(error){self.postMessage({error:String(error?.message||error)})}
}
