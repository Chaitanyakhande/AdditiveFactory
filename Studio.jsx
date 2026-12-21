import {workshopScene} from './WorkshopScene'
import {useVisible} from './Motion'
import {software} from './Software'
import React,{useState,useEffect,useRef} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'

const materials=[
 ['Nylon','SLS','For clips and hinges','Nylon is a plastic that can bend a little. Try it for a clip you need to open and close. A laser joins nylon powder to make the part, leaving a slightly grainy surface.',0xe7e4d9,.93],
 ['Resin','SLA / DLP','For tiny details','Resin starts as a liquid. Light hardens it into a shape that can show tiny letters and fine edges, useful for a miniature building or a display sample.',0x27bde6,.18],
 ['ABS','FDM','For a full-size test piece','ABS is a rigid plastic. Try it for a device case to check whether the lid closes and the screws line up. You may see thin lines from the printing process.',0x536277,.62],
 ['Polyurethane','Vacuum casting','For matching copies','Polyurethane is a plastic we pour into a mould. Depending on the type, the copy can feel firm like a case or flexible like a grip.',0xff9856,.34]
]
export const quoteMaterials=materials.map(([name])=>name)
const blue=0x09b8f7,steel=0x9bb5c9,ink=0x284768
function bracket(){
 const s=new T.Shape()
 s.moveTo(-1,-.7);s.lineTo(1,-.7);s.lineTo(1,-.34);s.lineTo(.46,.58);s.absarc(0,.35,.515,.46,Math.PI-.46,false);s.lineTo(-1,-.34);s.closePath()
 const h=new T.Path();h.absarc(0,.35,.26,0,Math.PI*2,true);s.holes.push(h)
 return new T.ExtrudeGeometry(s,{depth:.58,bevelThickness:.04,bevelSize:.04,bevelSegments:3,curveSegments:28}).translate(0,0,-.29)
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
 if(id>=7)return workshopScene(world,id,webgl)
 function add(g,c,x=0,y=0,z=0){
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,metalness:c===steel?.48:.07,roughness:.42,side:T.DoubleSide}))
 world.add(m);m.position.set(x,y,z);return m}
 const box=(x,y,z,w,h,d,c=steel)=>add(new RoundedBoxGeometry(w,h,d,2,.035),c,x,y,z)
 const cyl=(x,y,z,r,h,c)=>add(new T.CylinderGeometry(r,r,h,28),c,x,y,z)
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
 let disc=add(new T.ExtrudeGeometry(g,{depth:.3,bevelSize:.035,bevelThickness:.035,bevelSegments:4,curveSegments:48}),steel);disc.rotation.x=-Math.PI/2;disc.position.y=-.35
 let hub=add(new T.LatheGeometry([[.48,0],[.71,0],[.71,.09],[.62,.16],[.62,.61],[.59,.65],[.48,.65],[.48,0]].map(v=>new T.Vector2(...v)),64),steel)
 let ribs=Array.from({length:8},(_,j)=>{let a=(j+.5)*Math.PI/4;let m=box(.76*Math.cos(a),.11,.76*Math.sin(a),.36,.28,.085);m.rotation.y=-a;return m})
 const parts=[disc,hub,...ribs],mode={value:0}
 if(webgl)for(const part of parts)part.material.onBeforeCompile=shader=>{
  shader.uniforms.afMaterial=mode
  shader.vertexShader='varying vec3 afP; varying vec3 afN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n afP=(modelMatrix*vec4(position,1.)).xyz; afN=normal;')
  shader.fragmentShader='varying vec3 afP; varying vec3 afN; uniform float afMaterial;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grain=fract(sin(dot(floor(afP*320.),vec3(9.13,37.7,61.4)))*43758.5453);
    float fade=1.-smoothstep(.25,1.4,length(fwidth(afP*300.)));
    float layer=cos(afP.y*205.);
    if(afMaterial<.5)outgoingLight*=1.+.09*(grain-.5)*fade;
    if(afMaterial>1.5&&afMaterial<2.5)outgoingLight*=1.-.085*(.5+.5*layer)*(1.-smoothstep(.4,2.4,fwidth(afP.y*205.)));
    #include <opaque_fragment>`)
 }
 return i=>{mode.value=i;for(let part of parts){let mat=part.material;mat.color.setHex(materials[i][4]);mat.roughness=materials[i][5];mat.metalness=0}}}
 const phase=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
 box(0,-.9,0,3.78,.16,2.5,ink)
 box(0,-.815,0,3.64,.026,2.36,0x43627a)
 for(const k of [-1,1])for(const j of [-1,1])cyl(k*1.67,-.793,j, .058,.024,ink)
 for(let j=-6;j<=6;j++)box(j*.24,-.8,0,.007,.005,1.86,steel)
 const glow=(m,color)=>{m.material.emissive.setHex(color);return m}
 function layer(part){
  const plane=new T.Plane(new T.Vector3(0,-1,0),0)
  part.material.clippingPlanes=[plane]
  return plane
 }
 if(id===0){
  const m=add(bracket(),blue),plane=layer(m)
  m.position.y=-.055
  const ghost=new T.LineSegments(new T.EdgesGeometry(m.geometry,22),new T.LineBasicMaterial({color:0xa4eaff,transparent:true,opacity:.38}))
  ghost.position.copy(m.position);world.add(ghost)
  const head=new T.Group();world.add(head)
  const bits=[box(0,.53,0,.48,.31,.42,ink),box(0,.54,.215,.32,.023,.01,blue),
   cyl(0,.29,0,.105,.23,steel),add(new T.CylinderGeometry(.105,.024,.18,24),0xe9ae58,0,.09),
   ...[0,1,2].map(i=>cyl(0,.21+.055*i,0,.16,.028,steel))]
  head.add(...bits)
  const dot=glow(add(new T.SphereGeometry(.034,12,8),0xffffff),0x2bdcff);head.add(dot)
  const top={value:0}
  m.material.onBeforeCompile=s=>{
   s.uniforms.heightAF=top
   s.vertexShader='varying float levelAF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlevelAF=position.y;')
   s.fragmentShader='varying float levelAF;uniform float heightAF;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight*=.92+.08*cos(levelAF*155.);
    outgoingLight+=vec3(.09,.55,.8)*(1.-smoothstep(.0,.04,abs(heightAF-levelAF)));
    #include <opaque_fragment>`)
  }
  return t=>{
   const f=phase(t,.69,2.35),y=-.795+1.65*f
   plane.constant=y;top.value=y+.055
   const dy=y+.055-.35
   const width=dy>.22?Math.sqrt(Math.max(0,.55**2-dy**2)):Math.min(1,.49+(.22-dy)*.59)
   const hole=Math.sqrt(Math.max(0,.29**2-dy**2))
   const path=t*32,side=Math.cos(path)
   const x=side*(width-hole)+hole*Math.tanh(8*side)
   head.position.set(x,y+.55*(1-phase(t,.32,.74))+phase(t,2.35,2.8),.24*Math.sin(path))
   head.visible=t<2.78;dot.visible=t>.7&&t<2.35;ghost.visible=f<1
   ghost.material.opacity=.22+.24*Math.sin(t*3)**2
  }
 }
 if(id===1){
  const copy=add(bracket(),blue),plane=layer(copy)
  const sides=[-1,1].map(k=>{
   const block=box(0,0,0,2.35,1.57,.55,0xb9e7ef)
   Object.assign(block.material,{transparent:true,opacity:.28,depthWrite:false,side:T.FrontSide})
   const rim=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.35,1.57,.55)),new T.LineBasicMaterial({color:0xa9ddf1,transparent:true,opacity:.55}))
   block.add(rim);return block
  })
  const stream=cyl(.35,1,0,.043,1,blue)
  const funnel=add(new T.CylinderGeometry(.23,.065,.26,36),steel,.35,1.27)
  const bubbles=Array.from({length:9},(_,i)=>add(new T.SphereGeometry(.026,8,6),0xbcf5ff,.68*Math.sin(i*2),0,.36))
  return t=>{
   const closed=phase(t,.2,.85)-phase(t,1.99,2.61),f=phase(t,.92,1.93)
   sides.forEach((s,i)=>s.position.z=(i?1:-1)*(.3+.78*(1-closed)))
   copy.position.y=.32*phase(t,2.4,2.88)
   plane.constant=-.76+1.72*f+copy.position.y
   const gap=Math.max(.02,1.15-plane.constant)
   stream.visible=t>.9&&t<1.92;stream.position.y=1.15-gap/2;stream.scale.y=gap
   funnel.visible=t>.65&&t<2.12;funnel.position.y=1.27+.5*(1-phase(t,.65,.92)+phase(t,1.88,2.12))
   bubbles.forEach((b,i)=>{const u=phase(t,1.18+i*.045,1.86+i*.025);b.visible=u>0&&u<1;b.position.y=-.56+1.35*u;b.scale.setScalar(1-u)})
  }
 }
 if(id===2){
  const solid=add(bracket(),steel),cad=add(bracket(),blue)
  if(webgl){cad.material.dispose();cad.material=gridSurface()}
  const p=new T.Plane(new T.Vector3(1,0,0)),q=new T.Plane(new T.Vector3(-1,0,0))
  solid.material.clippingPlanes=[p];cad.material.clippingPlanes=[q]
  const coords=[]
  for(let j=0;j<36;j++)for(let i=0;i<54;i++){
   const x=i*.038-1,y=j*.046-.7
   if(Math.hypot(x,y-.35)<.27||Math.abs(x)>Math.min(1,.47+(.58-y)*.57)&&Math.hypot(x,y-.35)>.52)continue
   coords.push(x,y,.34,x,y,-.34)
  }
  const points=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(coords,3)),new T.PointsMaterial({color:0x8eeaff,size:.019}))
  const left=new T.Plane(new T.Vector3(1,0,0)),right=new T.Plane(new T.Vector3(-1,0,0))
  points.material.clippingPlanes=[left,right];world.add(points)
  const bar=glow(box(0,.04,0,.014,1.75,.82,blue),0x008ddb)
  Object.assign(bar.material,{transparent:true,opacity:.62,depthWrite:false})
  return t=>{
   const x=2.28*phase(t,.52,1.97)-1.14,tail=2.28*phase(t,1.81,2.73)-1.14
   bar.position.x=x;bar.visible=t>.52&&t<1.97
   p.constant=-x;right.constant=x;left.constant=-tail;q.constant=tail
  }
 }
 if(id===3){
  // Each module shares the same dimensions; the slab, glazing and next floor
  // touch exactly. Assemble bottom-to-top without intersecting moving pieces.
  const baseTop=-.802,pitch=.323,slab=.055,width=2.34,depth=1.45
  const concrete=new T.MeshStandardMaterial({color:0xd7e0e2,roughness:.58,metalness:.05})
  const glass=new T.MeshStandardMaterial({color:0x39758b,roughness:.24,metalness:.22})
  const frames=new T.MeshStandardMaterial({color:0xa7c0c9,roughness:.45,metalness:.28})
  const mechanical=new T.MeshStandardMaterial({color:0x587181,roughness:.57})
  const detail=(w,h,d,x=0,y=0,z=0)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
  function combine(geometries,material){
   const merged=mergeGeometries(geometries)
   geometries.forEach(g=>g.dispose())
   return new T.Mesh(merged,material)
  }
  const mold=new T.Group()
  const floorSlab=new T.Mesh(new T.BoxGeometry(width,slab,depth),concrete)
  floorSlab.position.y=slab/2
  mold.add(floorSlab)
  const facade=new T.Mesh(new T.BoxGeometry(2.12,pitch-slab,1.24),glass)
  facade.position.y=(pitch+slab)/2
  mold.add(facade)
  const trim=[]
  for(const z of [-.627,.627]){
   for(let i=0;i<=7;i++)trim.push(detail(.018,pitch-slab,.018,-1.05+2.10*i/7,(pitch+slab)/2,z))
   trim.push(detail(2.12,.019,.019,0,slab+.011,z))
  }
  for(const x of [-1.068,1.068]){
   for(let i=0;i<=4;i++)trim.push(detail(.018,pitch-slab,.018,x,(pitch+slab)/2,-.61+1.22*i/4))
   trim.push(detail(.019,.019,1.24,x,slab+.011,0))
  }
  mold.add(combine(trim,frames))
  const floors=Array.from({length:5},()=>{const f=mold.clone();world.add(f);return f})
  const roof=new T.Group();world.add(roof)
  const roofSlab=new T.Mesh(new T.BoxGeometry(width,slab,depth),concrete);roofSlab.position.y=slab/2;roof.add(roofSlab)
  const parapet=.062
  roof.add(combine([detail(width-.06,parapet,.045,0,slab+parapet/2,depth/2-.047),detail(width-.06,parapet,.045,0,slab+parapet/2,-depth/2+.047),detail(.045,parapet,depth-.14,width/2-.05,slab+parapet/2,0),detail(.045,parapet,depth-.14,-width/2+.05,slab+parapet/2,0)],concrete))
  // Rooftop access housing is integrated into this module, not a second floating piece.
  const housing=new T.Mesh(new T.BoxGeometry(.58,.15,.47),mechanical);housing.position.set(.53,slab+.075,-.28);roof.add(housing)
  const cap=new T.Mesh(new T.BoxGeometry(.64,.035,.53),concrete);cap.position.set(.53,slab+.15+.0175,-.28);roof.add(cap)
  const plan=new T.Group();world.add(plan)
  const outlineMat=new T.LineBasicMaterial({color:0x63d9f6,transparent:true,opacity:.8})
  const sketch=new T.EdgesGeometry(new T.BoxGeometry(width,pitch,depth))
  for(let j=0;j<5;j++){const line=new T.LineSegments(sketch,outlineMat);line.position.y=(j+.5)*pitch;plan.add(line)}
  const roofSketch=new T.EdgesGeometry(new T.BoxGeometry(width,slab,depth))
  const topLine=new T.LineSegments(roofSketch,outlineMat);topLine.position.y=5*pitch+slab/2;plan.add(topLine)
  plan.position.y=baseTop
  return t=>{
   const shrink=1.16-.16*phase(t,.04,.82)
   plan.scale.setScalar(shrink)
   plan.visible=t<1
   outlineMat.opacity=.82*(1-phase(t,.87,1))
   floors.forEach((floor,j)=>{
    const start=1+j*.19,end=start+.18
    const u=phase(t,start,end)
    floor.visible=t>=start
    floor.position.set(0,baseTop+j*pitch+.38*(1-u),0)
   })
   const u=phase(t,2.02,2.66)
   roof.visible=t>=2
   roof.position.set(0,baseTop+5*pitch+.47*(1-u),0)
  }
 }

 const m=add(bracket(),blue)
 const jaws=[-1,1].map(k=>{
  cyl(k*1.56,-.49,0,.12,.62,steel)
  const screw=cyl(k*1.44,-.34,0,.08,.71,ink);screw.rotation.z=Math.PI/2
  const jaw=box(0,-.31,0,.36,.91,1.14,steel)
  jaw.add(box(-k*.19,0,0,.045,.8,1,ink))
  return jaw
 })
 const gauge=glow(box(0,.35,.42,1.35,.018,.018,0x57ffc8),0x15885d)
 return t=>{
  m.position.set(0,.55*(1-phase(t,0,.78))-.05,.64*(1-phase(t,.13,.87)))
  jaws.forEach((p,j)=>p.position.x=(j?1:-1)*(1.56-.34*phase(t,.89,1.76)))
  gauge.visible=t>1.95;gauge.position.y=-.6+1.34*phase(t,1.95,2.79)
 }
}
export function Viewer({id,value,shape,fallback,driver,wire=false,scan=false,onRenderer}){
 const ref=useRef(),update=useRef(),reset=useRef(),switchMode=useRef(),[failed,fail]=useState(false)
 useEffect(()=>{
 const canvas=ref.current;if(!canvas)return
 let r
 try{
 const aa=id===5||id>=7;const context=canvas.getContext('webgl2',{antialias:aa,alpha:true,powerPreference:"high-performance"})
 if(!context&&driver){fail(true);return}
 r=context?new T.WebGLRenderer({canvas,context,antialias:aa,alpha:true}):software(canvas)
 }catch{fail(true);return}
 onRenderer?.(!!r.isWebGLRenderer)
 r.localClippingEnabled=true;r.setPixelRatio(Math.min(devicePixelRatio,id===3||id===5||id>=7?1.65:innerWidth<700?1:1.15))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.05,100)
 cam.position.set(id===3?3.4:3.5,id===5?3.8:id===3?2.6:2.75,id===5?4.7:id===3?6.6:6.2);cam.lookAt(0,0,0)
 const orbit=new OrbitControls(cam,canvas);orbit.enablePan=false;orbit.minDistance=3.5;orbit.maxDistance=14;orbit.saveState()
 const wheel=e=>{if(!e.ctrlKey)e.stopImmediatePropagation()}
 canvas.addEventListener('wheel',wheel,{capture:true,passive:true})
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
 let frame=0,visible=true,disposed=false
 function render(){if(!frame&&visible&&!document.hidden&&!disposed)frame=requestAnimationFrame(()=>{frame=0;if(visible&&!document.hidden&&!disposed)r.render(scene,cam)})}
 const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)render();else{cancelAnimationFrame(frame);frame=0}});io.observe(canvas)
 const wake=()=>{if(!document.hidden)render()};document.addEventListener('visibilitychange',wake)
 update.current=t=>{animate(t,T.MathUtils.clamp((t-.8)/.98,0,1),T.MathUtils.clamp((t-1.85)/.76,0,1));render()}
 reset.current=()=>{orbit.reset();render()}
 orbit.addEventListener('change',render)
 const observer=new ResizeObserver(()=>{let w=canvas.clientWidth,h=canvas.clientHeight;if(!h||!w)return;cam.aspect=w/h;cam.updateProjectionMatrix();r.setSize(w,h,false);render()});observer.observe(canvas)
 if(driver)driver.current=update.current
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
 return()=>{disposed=true;io.disconnect();document.removeEventListener('visibilitychange',wake);cancelAnimationFrame(sweep);cancelAnimationFrame(frame);observer.disconnect();canvas.removeEventListener('wheel',wheel,true);orbit.dispose();world.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});r.dispose();if(r.isWebGLRenderer)r.forceContextLoss();update.current=null;if(driver)driver.current=null}
 },[id,shape,scan])
 useEffect(()=>switchMode.current?.(wire),[wire,id,shape])
 useEffect(()=>update.current?.(value),[value])
 if(failed)return fallback||<p>Enable WebGL for the 3D preview.</p>
 return <div className={id===3?"viewport buildingViewport":"viewport"}><canvas ref={ref} aria-label="Interactive model. Drag to rotate and pinch or scroll to zoom."/><div><span><span className="desktopOrbitHint">Drag to turn · Ctrl + scroll to zoom</span><span className="mobileOrbitHint">Drag to rotate · Pinch to zoom</span></span><button type="button" onClick={()=>reset.current?.()}>Reset view ↺</button></div></div>
}
export function Materials({select}){
 const [idx,set]=useState(0),m=materials[idx],el=useRef()
 const visible=useVisible(el,'300px')
 const [loaded,mark]=useState(false)
 useEffect(()=>{if(visible)mark(true)},[visible])
 const properties=[['Slightly grainy','Clips · hinges · functional parts'],['Smooth, detailed','Miniatures · display prototypes'],['Visible print layers','Housings · fit checks'],['Moulded surface','Matching copies · trial batches']]
 return <section ref={el} id="materials"><div className="materialHeading"><div><small>MATERIAL EXPLORER</small><h2>Find the right material<em>.</em></h2></div><p>Compare how each material looks and what it’s useful for. We can help you decide based on your part.</p></div><div className="samples"><div className="materialStage"><div className="stageLabel"><span>{m[0]}</span><span>Illustrative sample</span></div>{loaded?<Viewer id={5} value={idx}/>:<div style={{aspectRatio:1.5}}/>}</div><div className="materialInfo"><div className="swatches">{materials.map(([name,,,,color],i)=><button key={name} aria-pressed={idx===i} onClick={()=>set(i)}><i style={{background:'#'+color.toString(16).padStart(6,'0')}}/>{name}</button>)}</div><div aria-live="polite"><small>{m[1]}</small><h3>{m[2]}</h3><p>{m[3]}</p><dl className="materialProperties"><div><dt>Surface</dt><dd>{properties[idx][0]}</dd></div><div><dt>Examples</dt><dd>{properties[idx][1]}</dd></div></dl></div><a href="#contact" className="cta" onClick={()=>select(m[0])}>Request {m[0]} ↘</a><p className="fine">Colours and finishes are illustrative; ask us about options for your project.</p></div></div></section>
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
 delete data.quoteChoice
 if(demo&&model?.file)data.localFile=model.file
 data.service=[data.service,data.material===data.service?null:data.material,'Qty '+data.quantity,data.finish&&data.finish!=='Help me choose'?'Finish: '+data.finish:null,data.deadline?'Deadline: '+data.deadline:null,model?.file&&model.file.name+' · '+model.dimensions+' '+data.units].filter(Boolean).join(' / ')
 if(!demo&&model?.file){
 data.filename=model.file.name
 data.payload=await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Read error'));reader.readAsDataURL(model.file)})
 }
 return data
}

