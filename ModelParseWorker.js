import {parseModel,prepareNormals,packModel} from './ModelGeometry'
self.onmessage=async({data:{buffer,name}})=>{
 let result
 try{result=parseModel(buffer,name)}catch(e){self.postMessage({error:e.message,range:e instanceof RangeError,invalid:true});return}
 try{
  try{await prepareNormals(result.obj)}catch(e){console.warn("Normal preparation skipped",e)}
  const meshes=packModel(result.obj),transfer=[]
  for(const m of meshes)for(const a of [m.position,m.normal,m.index])if(a&&!transfer.includes(a.buffer))transfer.push(a.buffer)
  self.postMessage({meshes,triangles:result.triangles,dimensions:result.dimensions},transfer)
 }catch(e){self.postMessage({error:e.message,range:e instanceof RangeError})}
}
