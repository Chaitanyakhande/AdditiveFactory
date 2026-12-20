import {useVisible} from './Motion'
import {software} from './Software'
import React,{useState,useEffect,useRef} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'

const materials=[
 ['Nylon','SLS','For clips and hinges','Nylon is a plastic that can bend a little. Try it for a clip you need to open and close. A laser joins nylon powder to make the part, leaving a slightly grainy surface.',0xe7e4d9,.93],
 ['Resin','SLA / DLP','For tiny details','Resin starts as a liquid. Light hardens it into a shape that can show tiny letters and fine edges, useful for a miniature building or a display sample.',0x27bde6,.18],
 ['ABS','FDM','For a full-size test piece','ABS is a rigid plastic. Try it for a device case to check whether the lid closes and the screws line up. You may see thin lines from the printing process.',0x536277,.62],
 ['Polyurethane','Vacuum casting','For matching copies','Polyurethane is a plastic we pour into a mould. Depending on the type, the copy can feel firm like a case or flexible like a grip.',0xff9856,.34]
]
const blue=0x09b8f7,steel=0x9bb5c9,ink=0x284768
function bracket(){
 const s=new T.Shape()
 s.moveTo(-1,-.7);s.lineTo(1,-.7);s.lineTo(1,-.34);s.lineTo(.46,.58);s.absarc(0,.35,.515,.46,Math.PI-.46,false);s.lineTo(-1,-.34);s.closePath()
 const h=new T.Path();h.absarc(0,.35,.26,0,Math.PI*2,true);s.holes.push(h)
 return new T.ExtrudeGeometry(s,{depth:.58,bevelThickness:.04,bevelSize:.04,bevelSegments:4,curveSegments:48}).translate(0,0,-.29)
}
export function decodePreview(buffer){
 const [count,solid,wire]=new Uint32Array(buffer,0,3)
 const bytes=count>65535?4:2
 if(!count||count>250000||!solid||!wire||12+count*6+(solid+wire)*bytes!==buffer.byteLength)throw Error('Invalid preview')
 const points=new Int16Array(buffer,12,count*3)
 const position=new T.BufferAttribute(Float32Array.from(points,v=>v/20000),3)
 const obj=new T.Group()
 for(const mode of [false,true]){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',position)
  geometry.setIndex(new T.BufferAttribute(bytes===4?new Uint32Array(buffer.slice(12+count*6+(mode?solid*4:0),12+count*6+(mode?solid+wire:solid)*4)):new Uint16Array(buffer,12+count*6+(mode?solid*2:0),mode?wire:solid),1))
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry)
  mesh.userData.lineView=mode
  mesh.visible=!mode
  obj.add(mesh)
 }
 return {obj}
}
// Draw equally spaced section lines in model coordinates. Occlusion and
// silhouettes come from the same indexed surface used for solid shading.
function gridSurface(){
 const material=new T.MeshBasicMaterial({side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  const vars='varying vec3 localN; varying vec3 gridPoint; varying vec3 gridNormal;\n'
  shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   gridPoint=position; localN=normal;
   gridNormal=normalMatrix*normal;
  `)
  shader.fragmentShader=vars+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 n=normalize(gridNormal);
   float rim=pow(1.-abs(n.z),2.);
   float shade=.25+.75*abs(dot(n,normalize(vec3(-.4,.65,.7))));
   vec3 uv=gridPoint*7.0;
   vec3 rate=max(fwidth(uv),vec3(.00001));
   vec3 dist=abs(fract(uv+.5)-.5)/rate;
   vec3 lines=(1.-smoothstep(vec3(.05),vec3(1.),dist))*(1.-smoothstep(vec3(.19),vec3(.5),rate));
   lines*=1.-smoothstep(vec3(.52),vec3(.85),abs(normalize(localN)));
   float line=max(max(lines.x,lines.y),lines.z);
   vec3 base=vec3(.004,.028,.058)+vec3(.003,.09,.16)*shade*shade;
   outgoingLight=base+vec3(.1,.63,.82)*(line*(.21+.49*shade)+.5*rim);
   #include <opaque_fragment>
  `)
 }
 return material
}
function wireSurface(mesh){
 const g=mesh.geometry.toNonIndexed()
 const weights=new Uint8Array(g.attributes.position.count*3)
 for(let i=0;i<g.attributes.position.count;i++)weights[3*i+i%3]=1
 g.setAttribute('corner',new T.BufferAttribute(weights,3))
 mesh.geometry=g
 mesh.material=new T.MeshBasicMaterial({side:T.DoubleSide})
 mesh.material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 corner; varying vec3 edge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n edge=corner;')
  shader.fragmentShader='varying vec3 edge;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 fw=max(fwidth(edge),vec3(.000001));
   vec3 screenDist=edge/fw;
   float nearest=min(screenDist.x,min(screenDist.y,screenDist.z));
   float density=max(fw.x,max(fw.y,fw.z));
   float line=(1.0-smoothstep(.0,.95,nearest))*(1.0-.75*smoothstep(.14,.65,density));
   outgoingLight=mix(vec3(.006,.057,.095),vec3(.13,.73,1.),line*.76);
   #include <opaque_fragment>
  `)
 }
}
function assemble(world,id,shape,webgl){
 function add(g,c,x=0,y=0,z=0){
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,metalness:c===steel?.48:.07,roughness:.42,side:T.DoubleSide}))
 world.add(m);m.position.set(x,y,z);return m}
 const box=(x,y,z,w,h,d,c=steel)=>add(new RoundedBoxGeometry(w,h,d,2,.035),c,x,y,z)
 const cyl=(x,y,z,r,h,c)=>add(new T.CylinderGeometry(r,r,h,42),c,x,y,z)
 if(id===6){
 let group=shape.clone(true)
 group.traverse(m=>{
  if(!m.isMesh)return
  if(m.userData.lineView&&webgl)wireSurface(m)
  else m.material=new T.MeshStandardMaterial({color:0x499bbd,roughness:.4,metalness:.22,side:T.DoubleSide})
 })
 if(webgl&&shape.children.some(m=>m.userData.lineView)){
  const solid=group.children.find(m=>m.userData.lineView===false)
  const grid=new T.Mesh(solid.geometry,gridSurface())
  grid.userData.lineView='grid'
  grid.visible=false
  group.add(grid)
 }
 world.add(group);return ()=>{}}
 if(id===5){
 let g=new T.Shape();g.absarc(0,0,1.3,0,Math.PI*2)
 for(let j=0;j<9;j++){let h=new T.Path(),ang=j*Math.PI/4;h.absarc(j?Math.cos(ang)*1.01:0,j?Math.sin(ang)*1.01:0,j?.117:.475,0,Math.PI*2,true);g.holes.push(h)}
 let disc=add(new T.ExtrudeGeometry(g,{depth:.3,bevelSize:.035,bevelThickness:.035,bevelSegments:2,curveSegments:16}),steel);disc.rotation.x=-Math.PI/2;disc.position.y=-.35
 let hub=add(new T.LatheGeometry([[.48,0],[.71,0],[.71,.09],[.62,.16],[.62,.61],[.59,.65],[.48,.65],[.48,0]].map(v=>new T.Vector2(...v)),64),steel)
 let ribs=Array.from({length:8},(_,j)=>{let a=(j+.5)*Math.PI/4;let m=box(.76*Math.cos(a),.11,.76*Math.sin(a),.36,.28,.085);m.rotation.y=-a;return m})
 return i=>{for(let part of [disc,hub,...ribs]){let mat=part.material;mat.color.setHex(materials[i][4]);mat.roughness=materials[i][5];mat.metalness=0}}}
 const base=box(0,-.89,0,3.65,.17,2.45,ink)
 for(let j=-5;j<6;j++)box(j*.3,-.8,0,.009,.006,2.22,steel)
 if(id===0){
 let m=add(bracket(),blue),ghost=add(bracket(),steel);ghost.material.wireframe=true;ghost.material.transparent=true;ghost.material.opacity=.13
 let plane=new T.Plane(new T.Vector3(0,-1,0),0);m.material.clippingPlanes=[plane]
 let head=box(0,0,0,.5,.34,.5),tip=add(new T.CylinderGeometry(.125,.04,.18,24),0xffb549)
 return t=>{let f=T.MathUtils.clamp((t-.55)/1.7,0,1),y=-.74+1.65*f;plane.constant=y;let x=Math.sin(t*26)*(.96-.62*f);head.position.set(x,y+.37,0);tip.position.set(x,y+.1,0);head.visible=tip.visible=t<2.3;ghost.visible=t<2.3}}
 if(id===1){
 let m=add(bracket(),blue),moulds=[-1,1].map(k=>box(k*.68,0,0,1.35,1.58,1.05,steel)),flow=cyl(0,1.06,0,.048,.55,blue)
 moulds.forEach(m=>{m.material.transparent=true;m.material.opacity=.36;m.material.depthWrite=false})
 return (t,a,b)=>{m.scale.y=Math.max(.01,a);m.position.y=-.72*(1-a)+b*.19;flow.visible=t>.85&&t<1.85;moulds.forEach((p,j)=>p.position.x=(j?1:-1)*(.68+.62*b))}}
 if(id===2){
 let solid=add(bracket(),steel),wire=add(bracket(),blue),bar=box(0,0,0,.018,2,1,blue)
 wire.material.wireframe=true
 const p=new T.Plane(new T.Vector3(1,0,0)),q=new T.Plane(new T.Vector3(-1,0,0))
 solid.material.clippingPlanes=[p];wire.material.clippingPlanes=[q]
 return(t,a,b)=>{let x=2.24*T.MathUtils.clamp((t-.55)/1.65,0,1)-1.12;bar.position.x=x;bar.visible=t>.55&&t<2.2;p.constant=-x;q.constant=x}}
 if(id===3){
 const floors=Array.from({length:5},(_,j)=>[box(0,0,0,2.35,.08,1.45,0xe1edf1),box(0,0,0,2.08,.29,1.25,0x287b9f),...Array.from({length:7},(_,k)=>box((k-3)*.31,0,.64,.035,.31,.045))])
 const roof=box(0,0,0,2.4,.12,1.55,blue)
 return(t,a,b)=>{floors.forEach((floor,j)=>floor.forEach((p,k)=>{let u=T.MathUtils.clamp((t-.3-j*.29)*2.35,0,1);p.visible=u>0;p.position.y=-.75+j*.36+(k?.18:0)+.65*(1-u)}));roof.visible=t>1.85;roof.position.y=1.09+.32*(1-b)}}
 let m=add(bracket(),blue)
 const jaws=[-1,1].map(k=>{cyl(k*1.42,-.48,0,.115,.62,steel);return box(0,-.28,0,.48,.85,1.2,steel)})
 let check=box(0,.35,.42,1.35,.025,.025,0x57ffc8)
 return(t,a,b)=>{m.position.y=.44*(1-Math.min(1,t*1.6));jaws.forEach((p,j)=>p.position.x=(j?1:-1)*(1.64-.36*a));check.visible=b>0}
}
export function Viewer({id,value,shape,fallback,wire=false,scan=false,onRenderer}){
 const ref=useRef(),update=useRef(),reset=useRef(),switchMode=useRef(),[failed,fail]=useState(false)
 useEffect(()=>{
 const canvas=ref.current;if(!canvas)return
 let r
 try{
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true})
 r=context?new T.WebGLRenderer({canvas,context,antialias:true,alpha:true}):software(canvas)
 }catch{fail(true);return}
 onRenderer?.(!!r.isWebGLRenderer)
 r.localClippingEnabled=true;r.setPixelRatio(Math.min(devicePixelRatio,1.5))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.05,100)
 cam.position.set(3.5,id===5?4.8:2.75,id===5?4.2:6.2);cam.lookAt(0,0,0)
 const orbit=new OrbitControls(cam,canvas);orbit.enablePan=false;orbit.minDistance=3.5;orbit.maxDistance=14;orbit.saveState()
 const world=new T.Group();scene.add(world,new T.HemisphereLight(0xffffff,0x779abb,1.85))
 for(const p of [[4,7,4,2.4],[-4,3,-4,3],[-3,1,4,.8]]){let light=new T.DirectionalLight(0xffffff,p[3]);light.position.set(...p);scene.add(light)}
 if(id===6&&scan){
  scene.children.filter(x=>x.isLight).forEach((l,i)=>l.intensity=[1.05,2.1,3.6,.45,2.7][i])
  const rim=new T.DirectionalLight(0xb6edff,3)
  rim.position.set(-2,3,-5);scene.add(rim)
 }
 let animate=assemble(world,id,shape,r.isWebGLRenderer)
 switchMode.current=mode=>{
  if(id===6)world.traverse(m=>{if(m.isMesh){
   const view=mode==='grid'&&!r.isWebGLRenderer?true:mode
   if(m.userData.lineView!==undefined)m.visible=m.userData.lineView===view
   m.material.wireframe=view===true&&!(m.userData.lineView&&r.isWebGLRenderer)
  }})
  render()
 }
 let frame=0
 function render(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;r.render(scene,cam)})}
 update.current=t=>{animate(t,T.MathUtils.clamp((t-.8)/.98,0,1),T.MathUtils.clamp((t-1.85)/.76,0,1));render()}
 reset.current=()=>{orbit.reset();render()}
 orbit.addEventListener('change',render)
 const observer=new ResizeObserver(()=>{let w=canvas.clientWidth,h=canvas.clientHeight;if(!h||!w)return;cam.aspect=w/h;cam.updateProjectionMatrix();r.setSize(w,h,false);render()});observer.observe(canvas)
 update.current(value)
 let sweep=0
 if(scan&&r.isWebGLRenderer&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const start=performance.now()
  const plane=new T.Plane(new T.Vector3(0,1,0),-1.5)
  world.traverse(m=>{if(m.isMesh)m.material.clippingPlanes=[plane]})
  function reveal(now){
   const t=Math.min(1,(now-start)/1500)
   plane.constant=3*t-1.5
   render()
   if(t<1)sweep=requestAnimationFrame(reveal)
  }
  sweep=requestAnimationFrame(reveal)
 }
 return()=>{cancelAnimationFrame(sweep);cancelAnimationFrame(frame);observer.disconnect();orbit.dispose();world.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});r.dispose();update.current=null}
 },[id,shape,scan])
 useEffect(()=>switchMode.current?.(wire),[wire,id,shape])
 useEffect(()=>update.current?.(value),[value])
 if(failed)return fallback||<p>Enable WebGL for the 3D preview.</p>
 return <div className="viewport"><canvas ref={ref} aria-label="Interactive model. Drag to rotate and pinch or scroll to zoom."/><div><span>Drag to turn · Pinch or scroll to zoom</span><button type="button" onClick={()=>reset.current?.()}>Reset view ↺</button></div></div>
}
export function Materials({select}){
 const [idx,set]=useState(0),m=materials[idx],el=useRef()
 const visible=useVisible(el,'300px')
 const [loaded,mark]=useState(false)
 useEffect(()=>{if(visible)mark(true)},[visible])
 return <section ref={el} id="materials"><small>MATERIAL EXPLORER</small><h2>Which material suits your idea?</h2><p>Choose a material to see what it’s useful for. If you’re unsure, tell us what the part needs to do and we’ll help you decide.</p><div className="samples">{loaded?<Viewer id={5} value={idx}/>:<div style={{aspectRatio:1.5}}/>}<div><div className="swatches">{materials.map(([name,,,,color],i)=><button key={name} aria-pressed={idx===i} onClick={()=>set(i)}><i style={{background:'#'+color.toString(16).padStart(6,'0')}}/>{name}</button>)}</div><div aria-live="polite"><small>{m[1]}</small><h3>{m[2]}</h3><p>{m[3]}</p></div><a href="#contact" className="cta" onClick={()=>select(m[0])}>Request {m[0]} ↘</a><p className="fine">The colours are examples. Ask us which colours and finishes are available.</p></div></div></section>
}
export function parseModel(buffer,name){
 let obj
 if(/\.stl$/i.test(name)){
 if(buffer.byteLength<16)throw Error()
 if(buffer.byteLength>=84&&new DataView(buffer).getUint32(80,true)*50+84>buffer.byteLength&&!/^\s*solid/i.test(new TextDecoder().decode(buffer.slice(0,120))))throw Error()
 obj=new T.Group();obj.add(new T.Mesh(new STLLoader().parse(buffer)))
 }else if(/\.obj$/i.test(name)){
 let src=new TextDecoder().decode(buffer)
 if(src.split('\n').some(line=>line.length>8192))throw Error()
 const raw=new OBJLoader().parse(src);obj=new T.Group()
 for(let m of [...raw.children])if(m.isMesh)obj.add(m)
 }else throw Error()
 let count=0
 obj.traverse(m=>{if(m.isMesh){const pos=m.geometry.attributes.position;if(!pos||!pos.array.every(Number.isFinite))throw Error();count+=pos.count}})
 const box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3()),max=Math.max(...size.toArray())
 if(count>3150000)throw new RangeError("This mesh exceeds 1,050,000 triangles. Export a lower resolution copy.")
 if(count<3||!Number.isFinite(max)||max<=0)throw Error()
 obj.scale.setScalar(2.8/max);obj.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-2.8/max)
 return {obj,triangles:count/3,dimensions:size.toArray().map(n=>Number(n.toFixed(3))).join(' × ')}
}
export async function readModel(file,name=file.name){
 const binary=/\.stl$/i.test(name)&&file.size>=84&&(new DataView(await file.slice(0,84).arrayBuffer()).getUint32(80,true)*50+84===file.size)
 const limit=binary?50:8
 if(file.size>limit*1048576)throw new RangeError('File size is '+(file.size/1048576).toFixed(1)+' MB. Export a binary STL up to 50 MB or an ASCII STL or OBJ up to 8 MB.')
 if(!/\.(obj|stl)$/i.test(name))throw new RangeError('Export your model as STL or OBJ first.')
 return parseModel(await file.arrayBuffer(),name)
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
 if(demo&&model?.file)data.localFile=model.file
 data.service=[data.service,data.material===data.service?null:data.material,'Qty '+data.quantity,model?.file&&model.file.name+' · '+model.dimensions+' '+data.units].filter(Boolean).join(' / ')
 if(!demo&&model?.file){
 data.filename=model.file.name
 data.payload=await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Read error'));reader.readAsDataURL(model.file)})
 }
 return data
}
