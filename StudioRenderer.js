import * as T from 'three'
let shared=null,unavailable=false,worker=null,next=0,callbacks=new Map()
export function studioGPU(){
 if(unavailable)return null
 if(shared&&!shared.getContext().isContextLost())return shared
 try{
  const canvas=document.createElement('canvas')
  const params={alpha:true,antialias:true,failIfMajorPerformanceCaveat:true,powerPreference:'default'}
  const context=canvas.getContext('webgl2',params)
  if(!context)throw Error('No accelerated WebGL2')
  const debug=context.getExtension('WEBGL_debug_renderer_info')
  if(debug&&/swiftshader|llvmpipe|software renderer/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL))){context.getExtension('WEBGL_lose_context')?.loseContext();throw Error('Software WebGL')}
  shared=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  shared.localClippingEnabled=true
  shared.setPixelRatio(1)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable=true})
  canvas.addEventListener('webglcontextrestored',()=>{unavailable=false;shared=null})
  return shared
 }catch{unavailable=true;return null}
}
export function workerClient(onFrame,onError){
 if(typeof Worker!=='function'||typeof OffscreenCanvas==='undefined')return null
 try{
  if(!worker){
   worker=new Worker('/studio-worker.js?v=1')
   worker.onmessage=({data})=>{const cb=callbacks.get(data.key);if(!cb){data.bitmap?.close();return}data.error?cb.onError(data.error):cb.onFrame(data.bitmap,data.serial)}
   worker.onerror=()=>{for(const cb of callbacks.values())cb.onError('3D worker unavailable');callbacks.clear();worker?.terminate();worker=null}
  }
  const key=++next
  callbacks.set(key,{onFrame,onError})
  return {request(data){worker?.postMessage({...data,key})},dispose(){callbacks.delete(key);worker?.postMessage({type:'release',key})}}
 }catch{return null}
}
