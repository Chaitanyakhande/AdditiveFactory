import {assemble,materials,quoteMaterials,wireSurface} from './StudioScene'
export {quoteMaterials}
import {useVisible} from './Motion'
import {software} from './Software'
import {studioGPU,workerClient} from './StudioRenderer'
import React,{useState,useEffect,useRef} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {parseModel,prepareNormals,packModel,unpackModel,fittedDistance} from './ModelGeometry'
export {parseModel}

export function decodePreview(buffer){
 const [count,solid,wire]=new Uint32Array(buffer,0,3)
 const bytes=count>65535?4:2
 if(!count||count>250000||!solid||!wire||solid%3||wire%3||12+count*6+(solid+wire)*bytes!==buffer.byteLength)throw Error('Invalid preview')
 const points=new Int16Array(buffer,12,count*3)
 const position=new T.BufferAttribute(Float32Array.from(points,v=>v/20000),3)
 const obj=new T.Group()
 for(const mode of [false,true]){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',position)
  geometry.setIndex(new T.BufferAttribute(bytes===4?new Uint32Array(buffer.slice(12+count*6+(mode?solid*4:0),12+count*6+(mode?solid+wire:solid)*4)):new Uint16Array(buffer,12+count*6+(mode?solid*2:0),mode?wire:solid),1))
  if(!geometry.index.array.every(i=>i<count))throw Error('Invalid preview indices')
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry)
  mesh.userData.lineView=mode
  mesh.visible=!mode
  obj.add(mesh)
 }
 return {obj}
}
export function Viewer({id,value,shape,fallback,driver,wire=false,scan=false,onRenderer,playing=false,timeScale=2.6}){
 const ref=useRef(),update=useRef(),reset=useRef(),switchMode=useRef(),video=useRef(),[renderState,setRenderState]=useState('loading')
 const current=useRef(value),currentWire=useRef(wire),playingRef=useRef(playing)
 current.current=value;currentWire.current=wire;playingRef.current=playing
 useEffect(()=>{
 const canvas=ref.current;if(!canvas)return
 setRenderState('loading')
 let surface
 try{surface=canvas.getContext('2d',{alpha:true})}catch{}
 if(!surface){setRenderState(id===6?'error':'video');return}
 let gpu=studioGPU(),client=null,local=null,scene=null,world=null,animate=null,frame=0,visible=false,disposed=false,inflight=false,dirty=true,serial=0,last=0,quality=1,lastSent=0,watchdog=0,settleTimer=0,movingUntil=0,fitting=false
 let w=0,h=0,desired=value,view=wire,customShape=null,failed=false,loaded=false
 const cam=new T.PerspectiveCamera(34,1,.05,100)
 // Gallery, material and workshop models share a consistent, elevated view.
 const start=id===6?[3.5,2.45,6.7]:id===5?[2.5,2.5,3.9]:id===3?[3.4,2.6,6.6]:id>=11?[3.0,2.0,6.3]:[3.5,2.75,6.2]
 cam.position.set(...start);cam.lookAt(0,0,0)
 const orbit=new OrbitControls(cam,canvas);orbit.enablePan=false;orbit.enableDamping=false;orbit.rotateSpeed=.72;orbit.zoomSpeed=.65
 let initial=cam.position.length(),fitted=false; const bound=id===6&&shape?new T.Box3().setFromObject(shape).getBoundingSphere(new T.Sphere()):null;orbit.minDistance=initial*.85;orbit.maxDistance=initial*1.65
 orbit.minPolarAngle=.25;orbit.maxPolarAngle=Math.PI*.86;orbit.saveState()
 const setReady=type=>{if(!loaded){loaded=true;setRenderState(type);onRenderer?.(type==='webgl')}canvas.dataset.renderer=type}
 function buildScene(accelerated){
  if(scene)return
  scene=new T.Scene();world=new T.Group();scene.add(world,new T.HemisphereLight(0xffffff,0x657e95,1.15))
  for(const p of [[-4,7,5,3.0],[5,2,4,1.35],[0,5,-6,2.15]]){const light=new T.DirectionalLight(0xffffff,p[3]);light.position.set(...p);scene.add(light)}
  animate=assemble(world,id,shape,accelerated)
 }
 function modeSelect(){
  if(id!==6||!world)return
  if(gpu&&view===true){
   const raw=[];world.traverse(m=>{if(m.isMesh&&m.userData.lineView===undefined)raw.push(m)})
   for(const m of raw){m.userData.lineView=false;const overlay=m.clone();overlay.userData.lineView=true;wireSurface(overlay);m.parent.add(overlay)}
  }
  world.traverse(m=>{if(m.isMesh){
   const mode=view==='grid'&&!gpu?true:view
   if(m.userData.lineView!==undefined)m.visible=m.userData.lineView===mode
   m.material.wireframe=mode===true&&!(m.userData.lineView&&gpu)
  }})
 }
 function cleanScene(){if(!scene)return;world.traverse(m=>{if(id!==6||m.userData.generatedWire)m.geometry?.dispose();m.material?.dispose()});scene=world=animate=null}
 function fallbackVideo(){
  if(disposed||failed)return
  failed=true;clearTimeout(watchdog);client?.dispose();client=null;cleanScene();local?.dispose();local=null
  setRenderState(id===6?'error':'video');onRenderer?.(false)
 }
 function enableWorker(){
  if(disposed||client||failed)return
  cleanScene()
  if(id===6&&shape){try{customShape=packModel(shape)}catch{fallbackVideo();return}}
  client=workerClient((bitmap,number)=>{
   clearTimeout(watchdog);inflight=false
   if(disposed){bitmap.close();return}
   if(visible&&number===serial){if(canvas.width!==bitmap.width||canvas.height!==bitmap.height){canvas.width=bitmap.width;canvas.height=bitmap.height}surface.clearRect(0,0,canvas.width,canvas.height);surface.drawImage(bitmap,0,0,canvas.width,canvas.height);setReady('worker')}
   bitmap.close()
   const cost=performance.now()-lastSent
   if(cost>100&&quality>.88)quality=Math.max(.88,quality*.97)
   else if(cost<23&&quality<1)quality=Math.min(1,quality+.018)
   if(dirty&&visible)schedule()
  },()=>{inflight=false;fallbackVideo()},id===6)
  if(!client){
   if(id!==6){fallbackVideo();return}
   try{local=software(canvas);buildScene(false)}catch{fallbackVideo()}
  }
 }
 if(gpu)buildScene(true);else enableWorker()
 function fit(){
  w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return
  cam.aspect=w/h;cam.updateProjectionMatrix()
  if(bound&&Number.isFinite(bound.radius)&&bound.radius>0){
   fitting=true
   const d=fittedDistance(bound.radius,cam.aspect,cam.fov)
   const multiplier=fitted?cam.position.distanceTo(orbit.target)/initial:1
   initial=d;orbit.minDistance=d*.94;orbit.maxDistance=d*3.2
   orbit.target.copy(bound.center)
   const direction=cam.position.clone().sub(orbit.target).normalize()
   cam.position.copy(bound.center).addScaledVector(direction,d*T.MathUtils.clamp(multiplier,.94,3.2))
   cam.near=Math.max(.005,(d*.94-bound.radius)*.5);cam.far=d*4+bound.radius*2;cam.updateProjectionMatrix();orbit.update()
   if(!fitted){orbit.saveState();fitted=true}
   fitting=false;return
  }
  const radius=id===5?1.43:id===3?2.2:2.15
  const minFit=radius/Math.sin(T.MathUtils.degToRad(34/2))*Math.max(1,1/cam.aspect)
  // Allow a closer look but prevent the extreme crop seen in the recording.
  orbit.minDistance=Math.min(initial*.98,Math.max(initial*.85,minFit*.82))
 }
 function schedule(){dirty=true;if(!frame&&visible&&!document.hidden&&!disposed&&!failed)frame=requestAnimationFrame(draw)}
 function draw(now){
  frame=0;if(!visible||document.hidden||disposed||failed||!w||!h||inflight)return
  const pixels=gpu?1800000:id===6?1250000:900000,scale=Math.min(gpu?Math.max(1.35,Math.min(devicePixelRatio,2)):Math.max(1.20,Math.min(devicePixelRatio,1.55)),Math.sqrt(pixels/(w*h)))*(gpu||id===6?1:Math.max(.88,quality))
  const width=Math.max(2,Math.round(w*scale)),height=Math.max(2,Math.round(h*scale))
  dirty=false
  if(gpu){
   try{
    if(gpu.getContext().isContextLost())throw Error('Context lost')
    animate(desired);modeSelect()
    gpu.setSize(width,height,false);gpu.render(scene,cam)
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    surface.clearRect(0,0,width,height);surface.drawImage(gpu.domElement,0,0,width,height);setReady('webgl')
   }catch{gpu=null;enableWorker();schedule()}
  }else if(client){
   // Send at most one frame at a time, coalescing pointer moves and timeline ticks.
   inflight=true;lastSent=performance.now();serial++
   client.request({type:'render',id,value:desired,wire:view,width,height,interacting:id===6&&performance.now()<movingUntil,aspect:cam.aspect,fov:cam.fov,near:cam.near,far:cam.far,position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),serial,shape:customShape})
   customShape=null;watchdog=setTimeout(()=>{inflight=false;fallbackVideo()},id===6?30000:10000)
  }else if(local){
   try{animate(desired);modeSelect();local.setSize(Math.min(1000,width),Math.min(750,height));local.render(scene,cam);setReady('software')}catch{fallbackVideo()}
  }
  last=now
 }
 const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)schedule();else{cancelAnimationFrame(frame);frame=0;video.current?.pause()}});io.observe(canvas)
 const wake=()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;video.current?.pause()}else schedule()}
 document.addEventListener('visibilitychange',wake)
 const wheel=e=>{if(!e.ctrlKey)e.stopImmediatePropagation()}
 canvas.addEventListener('wheel',wheel,{capture:true,passive:true})
 const key=e=>{
  let handled=true
  if(e.key==='Home')reset.current?.()
  else if(e.key==='+'||e.key==='='||e.key==='-'){const f=e.key==='-'?1.10:.91;cam.position.sub(orbit.target).setLength(T.MathUtils.clamp(cam.position.length()*f,orbit.minDistance,orbit.maxDistance)).add(orbit.target);orbit.update()}
  else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const spherical=new T.Spherical().setFromVector3(cam.position.clone().sub(orbit.target));spherical.theta+=(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0)*.10;spherical.phi=T.MathUtils.clamp(spherical.phi+(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0)*.10,orbit.minPolarAngle,orbit.maxPolarAngle);cam.position.setFromSpherical(spherical).add(orbit.target);cam.lookAt(orbit.target);orbit.update()}
  else handled=false
  if(handled){e.preventDefault();schedule()}
 }
 function changed(){if(id===6&&!fitting){movingUntil=performance.now()+220;clearTimeout(settleTimer);settleTimer=setTimeout(()=>{movingUntil=0;schedule()},240)}schedule()}
 canvas.addEventListener('keydown',key);orbit.addEventListener('change',changed)
 const observer=new ResizeObserver(()=>{fit();schedule()});observer.observe(canvas);fit()
 update.current=t=>{desired=t;schedule();if(failed&&video.current){const el=video.current,target=Math.min(el.duration||8,Math.max(0,t*2.6));const active=playingRef.current&&visible&&!document.hidden&&t<2.96;
   if(Number.isFinite(target)&&Math.abs(el.currentTime-target)>(active?.35:.035))el.currentTime=target
   if(active){el.playbackRate=2.6/timeScale;if(el.paused)el.play().catch(()=>{})}else el.pause()}}
 reset.current=()=>{if(bound){cam.position.set(...start).normalize().multiplyScalar(initial).add(bound.center);orbit.target.copy(bound.center);orbit.update()}else orbit.reset();schedule()}
 switchMode.current=m=>{view=m;schedule()}
 if(driver)driver.current=update.current
 schedule()
 return()=>{disposed=true;clearTimeout(watchdog);clearTimeout(settleTimer);io.disconnect();observer.disconnect();document.removeEventListener('visibilitychange',wake);canvas.removeEventListener('wheel',wheel,true);canvas.removeEventListener('keydown',key);cancelAnimationFrame(frame);orbit.dispose();client?.dispose();local?.dispose();cleanScene();update.current=null;if(driver)driver.current=null}
 },[id,shape,scan])
 useEffect(()=>switchMode.current?.(wire),[wire,id,shape])
 useEffect(()=>update.current?.(value),[value])
 useEffect(()=>{if(!playing)video.current?.pause();update.current?.(current.current)},[playing])
 const fallbackMode=renderState==='video'||renderState==='error'
 return <div className={id===3?'viewport managedViewport buildingViewport':'viewport managedViewport'}><div className="studioSurface"><canvas ref={ref} tabIndex={fallbackMode?-1:0} aria-label="Interactive 3D model. Drag or use arrow keys to rotate; pinch or plus and minus to zoom." style={{visibility:fallbackMode?'hidden':'visible'}}/>{renderState==='loading'&&(id===6?<div className="studioLoading" role="status">Preparing full-detail 3D preview…</div>:<img className="studioFallback" src={id===5?'/studio/material-'+value+'.webp':'/studio/process-'+id+'.webp'} alt="" aria-hidden="true"/>)}{renderState==='video'&&(id===5?<img className="studioFallback" src={'/studio/material-'+value+'.webp'} alt="Rendered material sample"/>:<video ref={video} className="studioFallback" src={'/studio/process-'+id+'.mp4'} muted playsInline poster={'/studio/process-'+id+'.webp'} preload="metadata" aria-label="Pre-rendered 3D process demonstration" onLoadedMetadata={()=>update.current?.(current.current)}/>)}{renderState==='error'&&<div className="studioLoading">Preview is unavailable on this device. Your file is still attached.</div>}</div><div className="studioToolbar"><span>{fallbackMode?'Rendered preview':<><span className="desktopOrbitHint">Drag to turn · Ctrl + scroll to zoom</span><span className="mobileOrbitHint">Drag to rotate · Pinch to zoom</span></>}</span>{!fallbackMode&&<button type="button" onClick={()=>reset.current?.()}>Reset view ↺</button>}</div></div>
}
export function Materials({select}){
 const [idx,set]=useState(0),m=materials[idx],el=useRef()
 const visible=useVisible(el,'300px')
 const [loaded,mark]=useState(false)
 useEffect(()=>{if(visible)mark(true)},[visible])
 const properties=[['Slightly grainy','Clips · hinges · functional parts'],['Smooth, detailed','Miniatures · display prototypes'],['Visible print layers','Housings · fit checks'],['Moulded surface','Matching copies · trial batches']]
 return <section ref={el} id="materials"><div className="materialHeading"><div><small>MATERIAL EXPLORER</small><h2>Find the right material<em>.</em></h2></div><p>Compare how each material looks and what it’s useful for. We can help you decide based on your part.</p></div><div className="samples"><div className="materialStage"><div className="stageLabel"><span>{m[0]}</span><span>Illustrative sample</span></div>{loaded?<Viewer id={5} value={idx}/>:<div className="stageReserve"/>}</div><div className="materialInfo"><div className="swatches">{materials.map(([name,,,,color],i)=><button key={name} aria-pressed={idx===i} onClick={()=>set(i)}><i style={{background:'#'+color.toString(16).padStart(6,'0')}}/>{name}</button>)}</div><div aria-live="polite"><small>{m[1]}</small><h3>{m[2]}</h3><p>{m[3]}</p><dl className="materialProperties"><div><dt>Surface</dt><dd>{properties[idx][0]}</dd></div><div><dt>Examples</dt><dd>{properties[idx][1]}</dd></div></dl></div><a href="#contact" className="cta" onClick={()=>select(m[0])}>Request {m[0]} ↘</a><p className="fine">Colours and finishes are illustrative; ask us about options for your project.</p></div></div></section>
}
export async function parseModelAsync(buffer,name){
 if(typeof Worker!=='function'){const result=parseModel(buffer,name);await prepareNormals(result.obj);return result}
 return new Promise((resolve,reject)=>{
  const worker=new Worker('/model-parse-worker.js?v=2')
  const done=()=>{clearTimeout(timer);worker.terminate()}
  const timer=setTimeout(()=>{done();reject(new RangeError('Model preparation timed out. Your original file is unchanged.'))},45000)
  worker.onmessage=({data:d})=>{done();if(d.error)reject(d.range?new RangeError(d.error):Error(d.error));else resolve({obj:unpackModel(d.meshes),triangles:d.triangles,dimensions:d.dimensions})}
  worker.onerror=()=>{done();reject(Error('Model preparation unavailable'))}
  worker.postMessage({buffer,name},[buffer])
 })
}
export async function readModel(file,name=file.name){
 const binary=/\.stl$/i.test(name)&&file.size>=84&&(new DataView(await file.slice(0,84).arrayBuffer()).getUint32(80,true)*50+84===file.size)
 const limit=binary?50:8
 if(file.size>limit*1048576)throw new RangeError('File size is '+(file.size/1048576).toFixed(1)+' MB. Export a binary STL up to 50 MB or an ASCII STL or OBJ up to 8 MB.')
 if(!/\.(obj|stl)$/i.test(name))throw new RangeError('Export your model as STL or OBJ first.')
 return parseModelAsync(await file.arrayBuffer(),name)
}
export function QuoteFields({material,select,model,setModel,demo}){
const input=useRef(),seq=useRef(0)
async function load(e){
 const file=e.target.files[0],token=++seq.current
 if(!file)return setModel(null)
 setModel({loading:true})
 try{
 const result=await readModel(file)
 if(token===seq.current)setModel({...result,file})
 }catch(err){if(token===seq.current)setModel({error:true,reason:err instanceof RangeError?err.message:"No readable mesh found. Re-export the model as a binary STL or OBJ with faces."})}}
return <><div className="qfields"><label>Material<select name="material" value={material} onChange={e=>select(e.target.value)}><option>Help me choose</option>{materials.map(([m])=><option key={m}>{m}</option>)}</select></label><label>How many pieces?<input type="number" name="quantity" min="1" max="999999" required defaultValue="1"/></label></div>
<label>3D design file (optional)<input type="file" ref={input} accept=".stl,.obj" onChange={load}/></label>
<p className="fine">No file yet? Skip this step. If you have a 3D design, you can preview it here. {demo?'Saving the demo keeps a copy in this browser. Use test files only.':'Your file is sent with the enquiry when you submit.'}</p><details className="fileHelp"><summary>Which files can I use?</summary><p>We can preview STL and OBJ files. Binary STL files can be up to 50 MB. Text (ASCII) STL and OBJ files can be up to 8 MB. The preview supports up to 1,050,000 triangles, the small shapes that form the surface.</p></details>
{model&&<div className="attachment">{model.loading?'Reading model…':model.error?<p role="alert">{model.reason}</p>:<><Viewer id={6} shape={model.obj} value={0}/><p>{model.triangles.toLocaleString("en-US")} triangles · Overall size · {model.dimensions}</p><label>Which unit did you use for the design?<select name="units"><option>mm</option><option>cm</option><option>in</option><option>m</option></select></label></>}<button type="button" onClick={()=>{seq.current++;input.current.value='';setModel(null)}}>Remove file ×</button></div>}</>}
export async function quoteData(form,model,demo){
 const data=Object.fromEntries(new FormData(form))
 delete data.quoteChoice
 if(demo&&model?.file)data.localFile=model.file
 data.service=[data.service,data.material===data.service?null:data.material,'Qty '+data.quantity,data.finish&&data.finish!=='Help me choose'?'Finish: '+data.finish:null,data.deadline?'Deadline: '+data.deadline:null,model?.file&&model.file.name+' · '+model.dimensions+' '+data.units].filter(Boolean).join(' / ')
 if(!demo&&model?.file){
 data.filename=model.file.name
 data.payload=await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Read error'));reader.readAsDataURL(model.file)})
 }
 return data
}

