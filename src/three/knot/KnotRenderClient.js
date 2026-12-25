export function knotWorkerRenderer(canvas,onError){
 if(typeof Worker!=='function'||!canvas.transferControlToOffscreen)return null
 let worker
 try{
  worker=new Worker('/knot-render-worker.js?v=2')
  const surface=canvas.transferControlToOffscreen()
  worker.postMessage({type:'init',canvas:surface},[surface])
 }catch{worker?.terminate();return null}
 let w=2,h=2,busy=false,disposed=false,known=new Map(),cost=25
 const fail=()=>{if(disposed)return;disposed=true;worker.terminate();onError?.()}
 worker.onerror=fail
 worker.onmessage=({data:d})=>{if(d.error){fail();return}cost=d.cost;busy=false}
 return {
  get cost(){return cost}, get busy(){return busy},
  setSize(width,height){w=width;h=height},
  render(scene,cam){
   if(busy||disposed)return
   scene.updateMatrixWorld();cam.updateMatrixWorld()
   const meshes=[];let uniforms
   scene.traverseVisible(m=>{
    if(!m.isMesh)return
    const g=m.geometry,obj={key:g.uuid,matrix:m.matrixWorld.toArray()}
    const version=g.attributes.position.version
    if(!known.has(g.uuid)){const attrs={};for(const name of ['position','normal','uv','cutFace','knotAO']){const a=g.attributes[name];if(a)attrs[name]=a.array}obj.geometry={attrs,index:g.index?.array};known.set(g.uuid,version)}
    else if(known.get(g.uuid)!==version){obj.dynamic={position:g.attributes.position.array,normal:g.attributes.normal.array,uv:g.attributes.uv.array};known.set(g.uuid,version)}
    uniforms={};for(const key of ['scan','edgeGlow','layer','flowPhase','flowAmount','cadScan'])uniforms[key]=m.material.uniforms[key].value
    meshes.push(obj)
   })
   if(!uniforms)return
   busy=true
   worker.postMessage({type:'render',meshes,uniforms,width:w,height:h,camera:{position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),aspect:cam.aspect}})
  },
  dispose(){disposed=true;worker.terminate();known.clear()}
 }
}
