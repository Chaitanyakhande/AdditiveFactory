import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {advanceFabricationTime} from './FabricationClock.js'

const clamp=(v)=>Math.max(0,Math.min(1,v))
const ease=(t,a,b)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const mix=T.MathUtils.lerp
const navy=0x142b40,cyan=0x08b9e8,steel=0x8396a5
const unit=1.32/80
const M=(color,metalness=.15,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness})
function printed(color){
 const mat=M(color,.12,.4)
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 afWorld; varying vec3 afNormal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nafWorld=(modelMatrix*vec4(position,1.)).xyz;afNormal=normal;')
  s.fragmentShader='varying vec3 afWorld; varying vec3 afNormal;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float edge=1.-smoothstep(.35,.85,abs(afNormal.y));
   float layer=afWorld.y*62.;
   float band=0.5+0.5*cos(layer*6.2831853);
   float detail=1.-smoothstep(.10,.45,fwidth(layer));
   outgoingLight*=1.-edge*.12*band*detail;
   #include <opaque_fragment>`)
 }
 return mat
}
function mesh(g,m,parent,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
}
function box(parent,w,h,d,m,x=0,y=0,z=0,r=.025){
 return mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.2,h*.2,d*.2)),m,parent,x,y,z)
}
function cylinder(parent,r,h,m,x=0,y=0,z=0,r2=r){
 return mesh(new T.CylinderGeometry(r,r2,h,40),m,parent,x,y,z)
}
function shapeFrom(commands){
 const shape=new T.Shape()
 for(const [type,...a] of commands){
  for(let i=0;i<a.length;i+=2){a[i]=(a[i]-90.5)*unit;a[i+1]=(90.5-a[i+1])*unit}
  if(type==='M')shape.moveTo(...a)
  if(type==='L')shape.lineTo(...a)
  if(type==='Q')shape.quadraticCurveTo(...a)
 }
 shape.closePath();return shape
}
const leftShape=shapeFrom([['M',57,75],['L',75,75],['Q',84,75,80,82],['L',56,122],['Q',54,126,49,126],['L',35,126],['Q',27,126,30,119],['L',49,83],['Q',53,75,57,75]])
const rightShape=shapeFrom([['M',76,38],['L',97,38],['Q',102,38,105,44],['L',145,111],['Q',151,126,138,126],['L',79,126],['Q',67,126,72,115],['L',82,102],['L',105,102],['L',72,46],['Q',68,38,76,38]])
function extrude(shape,depth){
 const g=new T.ExtrudeGeometry(shape,{depth:depth-.024,bevelEnabled:true,bevelThickness:.012,bevelSize:.011,bevelSegments:3,curveSegments:24,steps:1})
 g.rotateX(-Math.PI/2);g.translate(0,.012,0);return g
}
function lights(scene){
 scene.add(new T.HemisphereLight(0xeaf4ff,0x273746,1.65))
 for(const [x,y,z,c,i] of [[-4,7,6,0xffffff,3.0],[5,4,-4,0xb8eaff,2.1],[2,3,7,0xffffff,1.4]]){
  const light=new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light)
 }
}
function shadowTexture(){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,4,32,32,31)
 g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(.55,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 return new T.CanvasTexture(c)
}
function makePrint(){
 const scene=new T.Scene();lights(scene)
 const rig=new T.Group();scene.add(rig)
 const steelMat=M(steel,.62,.3),dark=M(0x172b3a,.48,.35),brass=M(0xc8994f,.55,.26),edge=M(0x647b8d,.6,.3)
 box(rig,8.1,.17,4.2,dark,0,-.19,0,.06)
 box(rig,7.95,.04,4.05,M(0x325062,.36,.52),0,-.085,0,.035)
 const lines=[]
 for(let x=-3.8;x<=3.81;x+=.24)lines.push(x,-.061,-1.91,x,-.061,1.91)
 for(let z=-1.9;z<=1.91;z+=.24)lines.push(-3.8,-.061,z,3.8,-.061,z)
 rig.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),new T.LineBasicMaterial({color:0x82b4c8,transparent:true,opacity:.16})))
 for(const x of [-3.79,3.79])for(const z of [-1.86,1.86]){
  cylinder(rig,.09,.027,steelMat,x,-.055,z)
  box(rig,.09,.012,.018,dark,x,-.034,z,.004)
 }
 const railGroup=new T.Group();rig.add(railGroup)
 for(const x of [-4.06,4.06]){
  box(railGroup,.17,.12,4.4,steelMat,x,.04,0,.025)
  box(railGroup,.08,.075,4.25,dark,x,.135,0)
 }
 const gantry=new T.Group();rig.add(gantry)
 for(const x of [-4.07,4.07]){
  box(gantry,.32,.19,.45,dark,x,.175,0)
  box(gantry,.18,1.32,.19,steelMat,x,.87,0)
 }
 box(gantry,8.2,.18,.22,edge,0,1.49,0,.025)
 box(gantry,8.2,.045,.035,dark,0,1.45,.13)
 const head=new T.Group();scene.add(head)
 box(head,.15,.65,.13,steelMat,0,1.06,-.14,.018)
 box(head,.49,.38,.39,dark,0,.62,0,.035)
 box(head,.41,.24,.04,steelMat,0,.65,.215,.015)
 for(let i=0;i<4;i++)box(head,.31,.021,.024,dark,0,.58+i*.052,.245,.004)
 cylinder(head,.12,.15,steelMat,0,.37,0)
 for(let i=0;i<4;i++)cylinder(head,.145,.025,edge,0,.32+i*.044,0)
 cylinder(head,.09,.13,brass,0,.17,0,.027)
 cylinder(head,.026,.035,brass,0,.092,0,.015)
 const glow=M(0x8cf6ff,0,.4);glow.emissive.setHex(0x00a8eb);glow.emissiveIntensity=.85
 const tip=mesh(new T.SphereGeometry(.025,12,8),glow,head,0,.065,0)
 const baseH=.24,partH=.115
 const base=mesh(new T.CylinderGeometry(1.32,1.32,baseH,160,1),printed(navy),scene,-2.5*unit,0,-1.5*unit)
 base.geometry.translate(0,baseH/2,0)
 const left=mesh(extrude(leftShape,partH),printed(cyan),scene,-2.82,0,.12)
 const right=mesh(extrude(rightShape,partH),printed(cyan),scene,2.83,0,-.10)
 const paths=[null,leftShape.getSpacedPoints(80),rightShape.getSpacedPoints(80)]
 const rigMats=new Map();rig.traverse(o=>{if(o.material)rigMats.set(o.material,o.material.opacity)})
 const shadow=shadowTexture()
 const shadows=[base,left,right].map((p,i)=>{
  const m=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,opacity:.7})
  const o=mesh(new T.PlaneGeometry(i===0?3.2:1.6,i===0?3.2:1.9),m,scene,0,-.048,0);o.rotation.x=-Math.PI/2;return o
 })
 const camera=new T.OrthographicCamera(-4,4,3,-3,.1,100)
 function update(t,w,h,badgeW){
  const build=(a,b,l)=>ease(t,a,b)
  const f=build(.12,.79,29),g=build(.90,1.24,14),j=build(1.36,1.73,14)
  base.visible=f>0;base.scale.y=Math.max(.001,f)
  left.visible=g>0;left.scale.y=Math.max(.001,g)
  right.visible=j>0;right.scale.y=Math.max(.001,j)
  const lift=ease(t,1.76,1.97),join=ease(t,1.95,2.22),seat=ease(t,2.22,2.43)
  left.position.set(mix(-2.82,0,join),.66*lift*(1-seat)+baseH*seat,mix(.12,0,join))
  right.position.set(mix(2.83,0,join),.72*lift*(1-seat)+baseH*seat,mix(-.10,0,join))
  // The tool follows successive perimeter paths as actual layer height grows.
  const travel1=ease(t,.79,.90),travel2=ease(t,1.24,1.36)
  const active=t<.90?0:t<1.36?1:2
  const start=[.12,.90,1.36][active],end=[.79,1.24,1.73][active],u=clamp((t-start)/(end-start))
  function toolXY(i,fraction){
   const focus=[base,left,right][i],turn=fraction*(i===0?5:3),phase=turn%1
   if(i===0)return [focus.position.x+Math.cos(phase*Math.PI*2)*1.25,focus.position.z+Math.sin(phase*Math.PI*2)*1.25]
   const path=paths[i],index=phase*(path.length-1),k=Math.floor(index),p=path[k],q=path[Math.min(k+1,path.length-1)]
   return [focus.position.x+mix(p.x,q.x,index-k),focus.position.z-mix(p.y,q.y,index-k)]
  }
  let [hx,hz]=toolXY(active,u),height=active===0?baseH*f:partH*(active===1?g:j)
  if(t>.79&&t<.90){const a=toolXY(0,1),b=toolXY(1,0);hx=mix(a[0],b[0],travel1);hz=mix(a[1],b[1],travel1);height=mix(baseH,0,travel1)+.15*Math.sin(Math.PI*travel1)}
  if(t>1.24&&t<1.36){const a=toolXY(1,1),b=toolXY(2,0);hx=mix(a[0],b[0],travel2);hz=mix(a[1],b[1],travel2);height=mix(partH,0,travel2)+.15*Math.sin(Math.PI*travel2)}
  const retreat=ease(t,1.73,1.99)
  head.position.set(mix(hx,3.7,retreat),Math.max(.015,height)-.045+.45*retreat,mix(hz,-1.8,retreat))
  gantry.position.z=head.position.z;gantry.visible=t<2.07;head.visible=t<2.06;tip.visible=t<1.73
  shadows.forEach((o,i)=>{const p=[base,left,right][i];o.visible=p.visible;o.position.x=p.position.x+(i===1?-.58:0);o.position.z=p.position.z+(i===1?.17:0);o.material.opacity=.69-p.position.y*.42})
  const reveal=ease(t,2.22,2.65),raise=.48*ease(t,2.43,2.65)
  base.position.y=raise;left.position.y+=raise;right.position.y+=raise
  const fade=1-ease(t,2.36,2.58);if(t>2.36)for(const [mat,opacity] of rigMats){mat.transparent=true;mat.opacity=opacity*fade;mat.depthWrite=false}
  const angle=mix(.74,Math.PI/2,reveal),az=mix(.15,0,reveal),dist=11
  const aspect=w/h
  const initial=Math.max(9.1/aspect,4.9,h/115),finalSpan=h/(badgeW/181/unit)
  const span=mix(initial,finalSpan,reveal)
  camera.left=-span*aspect/2;camera.right=span*aspect/2;camera.top=span/2;camera.bottom=-span/2;camera.updateProjectionMatrix()
  const yTarget=mix(.2,baseH+partH,reveal)+raise
  camera.position.set(Math.sin(az)*Math.cos(angle)*dist,yTarget+Math.sin(angle)*dist,Math.cos(az)*Math.cos(angle)*dist)
  camera.up.set(0,0,-1);camera.lookAt(0,yTarget,0)
  rig.visible=t<2.58;shadows.forEach(o=>{if(t>2.48)o.visible=false})
 }
 return {scene,camera,update,shadow}
}
// Two machined dies rendered directly over the original wordmark. The recessed
// letter texture is derived from the same logo pixels, so the brand never changes.
function cavityTexture(img,half){
 const c=document.createElement('canvas');c.width=338;c.height=91
 const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,193,half*90,338,91,0,0,338,91)
 const src=x.getImageData(0,0,338,91),out=x.createImageData(338,91)
 const mask=(i)=>i<0||i>=338*91?0:clamp((180-(src.data[i*4]+src.data[i*4+1]+src.data[i*4+2])/3)/120)
 for(let i=0;i<338*91;i++){
  const a=mask(i),edge=mask(i-339)-mask(i+339),r=(i/338|0),brush=(r%3===0?5:-2)
  const v=clamp((157+brush-110*a+edge*44)/255)*255
  out.data.set([v*.96,v,v*1.05,Math.round(128+127*a)],i*4)
 }
 x.putImageData(out,0,0);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex
}
function makeMold(img){
 const scene=new T.Scene();lights(scene)
 const camera=new T.OrthographicCamera(-3,3,1.5,-1.5,.1,30);camera.position.set(0,0,8);camera.lookAt(0,0,0)
 const steelMat=M(0x94aab9,.52,.29),dark=M(0x354f61,.5,.35),pin=M(0xc2d0d8,.5,.22)
 const fillLevel={value:0}
 const halves=[0,1].map(i=>{
  const p=new T.Group();scene.add(p)
  box(p,4.12,1.09,.27,steelMat,0,0,0,.045)
  box(p,3.92,.92,.06,dark,0,0,.15,.02)
  const face=new T.MeshStandardMaterial({map:cavityTexture(img,i),roughness:.34,metalness:.24})
  face.onBeforeCompile=s=>{
   s.uniforms.afFill=fillLevel
   s.fragmentShader='uniform float afFill;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a=1.0;').replace('#include <opaque_fragment>',`
    float letter=clamp((texture2D(map,vMapUv).a-.5)*2.,0.,1.);
    float fillAmount=smoothstep(1.-vMapUv.x-.035,1.-vMapUv.x+.035,afFill);
    float edge=exp(-45.*abs(afFill-(1.-vMapUv.x)))*(1.-smoothstep(.91,1.,afFill));
    outgoingLight=mix(outgoingLight,mix(vec3(.007,.045,.085),vec3(.015,.47,.7),edge),letter*fillAmount);
    #include <opaque_fragment>`)
  }
  mesh(new T.PlaneGeometry(3.76,.88),face,p,0,0,.19)
  for(const x of [-1.98,1.98])cylinder(p,.063,.035,pin,x,0,.15).rotation.x=Math.PI/2
  return p
 })
 const injector=new T.Group();scene.add(injector)
 cylinder(injector,.18,.95,steelMat,0,0,0).rotation.z=Math.PI/2
 cylinder(injector,.115,.32,pin,-.58,0,0,.045).rotation.z=Math.PI/2
 const feedMat=new T.MeshBasicMaterial({color:0x06c4ed,transparent:true,opacity:.92})
 const feed=box(scene,3.82,.027,.027,feedMat,0,0,.24,.008)
 function update(t,w,h,wordW,wordH){
  const open=1-ease(t,.02,.55)+ease(t,1.82,2.35)
  halves[0].position.y=.49+open*.73;halves[1].position.y=-.49-open*.73
  const approach=ease(t,.40,.76)-ease(t,1.55,1.92)
  injector.position.x=3.75-.96*approach;injector.visible=t>.31&&t<1.96
  const fill=ease(t,.79,1.63);fillLevel.value=fill;feed.visible=t>.78&&t<1.7;feed.scale.x=Math.max(.001,fill);feed.position.x=1.91*(1-fill);feedMat.opacity=1-ease(t,1.48,1.7)
  halves.forEach(p=>p.visible=t<2.42)
  const span=w/wordW*3.76,vert=span*h/w
  camera.left=-span/2;camera.right=span/2;camera.top=vert/2;camera.bottom=-vert/2;camera.updateProjectionMatrix()
 }
 return {scene,camera,update}
}
export function startFabrication(el,logo,{onProgress,onComplete,onFailure}={}){
 const canvas=el.querySelector('.af-render'),badge=el.querySelector('.af-badge'),mold=el.querySelector('.af-mold'),stage=el.querySelector('.af-stage')
 if(!canvas||!badge||!mold||innerWidth<600)return null
 let renderer,frame=0,stopped=false,print,machining
 try{
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
  if(!context)return null
  renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.debug.onShaderError=()=>{throw Error('Intro shader unavailable')};renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.25),1.65,Math.sqrt(3600000/(el.clientWidth*el.clientHeight))));renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.autoClear=false
  renderer.setSize(el.clientWidth,el.clientHeight,false)
  print=makePrint();machining=makeMold(logo)
 }catch(err){renderer?.dispose();return null}
 const bounds=stage.getBoundingClientRect(),b=badge.getBoundingClientRect(),m=mold.getBoundingClientRect()
 const moldRect={x:m.left-m.width*.415,y:m.top-m.height*.75,w:m.width*1.83,h:m.height*2.5}
 const totalH=el.clientHeight
 function region(rect,scene,camera){
  const y=totalH-rect.y-rect.h
  renderer.setViewport(rect.x,y,rect.w,rect.h);renderer.setScissor(rect.x,y,rect.w,rect.h);renderer.render(scene,camera)
 }
 let last=0,t=0,complete=false
 function draw(){
  if(stopped)return
  // Use the same monotonic, frame-limited clock for both scenes and the
  // handoff. A delayed callback or shader compile cannot rewind a print.
  const now=performance.now()
  if(last)t=advanceFabricationTime(t,now-last)
  last=now
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)
  print.update(Math.min(t,2.65),bounds.width,bounds.height,b.width)
  region({x:bounds.left,y:bounds.top,w:bounds.width,h:bounds.height},print.scene,print.camera)
  if(t<2.42){renderer.setScissorTest(false);renderer.clearDepth();renderer.setScissorTest(true);machining.update(t,moldRect.w,moldRect.h,m.width,m.height);region(moldRect,machining.scene,machining.camera)}
  onProgress?.(t)
  if(t>=2.84&&!complete){complete=true;onComplete?.()}
  if(!stopped&&!complete)frame=requestAnimationFrame(()=>{try{draw()}catch{lost()}})
 }
 function lost(){if(!stopped){dispose();el.classList.remove('af-3d-active');onFailure?.()}}
 function dispose(){
  if(stopped)return;stopped=true;cancelAnimationFrame(frame);canvas.removeEventListener('webglcontextlost',lost)
  const geometries=new Set(),materials=new Set(),textures=new Set([print.shadow])
  for(const s of [print.scene,machining.scene])s.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const mat of Array.isArray(o.material)?o.material:[o.material]){materials.add(mat);if(mat.map)textures.add(mat.map)}})
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose())
  renderer.dispose();renderer.forceContextLoss()
 }
 try{renderer.compile(print.scene,print.camera);renderer.compile(machining.scene,machining.camera);draw();last=performance.now()}catch(err){dispose();return null}
 canvas.addEventListener('webglcontextlost',lost);el.classList.add('af-3d-active');return {dispose}
}
