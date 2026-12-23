import {knotWorkerRenderer} from './KnotRenderClient'
import * as T from 'three'
import {knotSoftware} from './KnotSoftware'
import {createKnot,createRope,rangesFor,createSlices,smooth,FORM_END} from './KnotGeometry'
import {layerPoses,LAYER_DURATION} from './KnotLayers'
import {bakeKnotOcclusion} from './KnotLighting'
import {journeyPose,journeyProcess} from './KnotJourney'
const INTRO_END=7.35
const SCAN_START=-.025,SCAN_END=1.025
export function mount(canvas,mode=2,onAvailable,input=canvas,journeyTarget=null){
 const openStage=input!==canvas
 let framing={scale:1,x:0,y:0},entryKey=''
 const stage=journeyTarget?canvas.parentElement:null,hero=stage?.closest('.hero'),steps=journeyTarget?.nextElementSibling
 let journey={progress:0,visible:true},journeyFrame=0
 let renderer,gpu=null,cpu=null,softwareCanvas=null,usingSoftware=false
 function enableSoftware(){
  if(cpu){usingSoftware=true;renderer=cpu;return true}
  try{
   // The WebGL canvas may already own a context. Keep the input canvas in
   // place and add an independent, transparent 2D rendering surface.
   softwareCanvas=document.createElement('canvas')
   softwareCanvas.className='knotSoftware';softwareCanvas.setAttribute('aria-hidden','true')
   cpu=knotWorkerRenderer(softwareCanvas,()=>{
    // A worker error must not strand an already-transferred canvas.
    softwareCanvas?.remove();softwareCanvas=document.createElement('canvas');softwareCanvas.className='knotSoftware';softwareCanvas.setAttribute('aria-hidden','true');canvas.parentElement.insertBefore(softwareCanvas,canvas.nextSibling)
    cpu=knotSoftware(softwareCanvas);renderer=cpu;usingSoftware=true;fit();schedule()
   })
   if(!cpu){softwareCanvas=document.createElement('canvas');softwareCanvas.className='knotSoftware';softwareCanvas.setAttribute('aria-hidden','true');cpu=knotSoftware(softwareCanvas)}
   canvas.parentElement.insertBefore(softwareCanvas,canvas.nextSibling)
   renderer=cpu;usingSoftware=true;canvas.dataset.renderer='software'
   canvas.classList.remove('fallback');return true
  }catch{softwareCanvas?.remove();softwareCanvas=null;return false}
 }
 try{gpu=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})}
 catch{try{gpu=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'default',failIfMajorPerformanceCaveat:true})}catch{try{gpu=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'default',failIfMajorPerformanceCaveat:true})}catch{}}}
 if(gpu){const gl=gpu.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');if(info&&/swiftshader|llvmpipe|software renderer|microsoft basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))){gpu.dispose();gpu.forceContextLoss();gpu=null}}
 if(gpu){renderer=gpu;canvas.dataset.renderer='webgl'}
 else if(!enableSoftware()){canvas.classList.add('fallback');onAvailable?.(false);return {setMode(){},replay(){},resetView(){},dispose(){}}}
 onAvailable?.(true)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,100)
 cam.position.z=11.2
 const g=usingSoftware?createKnot(256,64):createKnot(),group=new T.Group();scene.add(group)
 const addAO=geo=>{if(!geo.attributes.knotAO)geo.setAttribute('knotAO',new T.BufferAttribute(bakeKnotOcclusion(geo)??new Float32Array(geo.attributes.position.count).fill(1),1));return geo}
 const markSurface=geo=>{geo.setAttribute('cutFace',new T.BufferAttribute(new Float32Array(geo.attributes.position.count),1));return addAO(geo)}
 markSurface(g)
 const mat=new T.ShaderMaterial({uniforms:{cad:{value:1},scan:{value:SCAN_START},layer:{value:0},edgeGlow:{value:0},flowPhase:{value:0},flowAmount:{value:0},cadScan:{value:0}},vertexShader:`
 attribute float cutFace,knotAO; varying float Cut,AO; varying vec3 N,P,V; varying vec2 U;
 void main(){Cut=cutFace;AO=knotAO;U=uv;P=position;N=normalize(normalMatrix*normal);vec4 v=modelViewMatrix*vec4(position,1.);V=-v.xyz;gl_Position=projectionMatrix*v;}
 `,fragmentShader:`
 varying float Cut,AO; varying vec3 N,P,V;varying vec2 U; uniform float cad,scan,layer,edgeGlow,flowPhase,flowAmount,cadScan;
 void main(){
 vec3 n=normalize(N),view=normalize(V);
 // Match the desktop studio lighting rather than the previous flat fill.
 float wave=6.2831853*(U.x-flowPhase);
 float waveSlope=cos(wave+.55*sin(U.y*6.2831853))*flowAmount;
 n=normalize(n+vec3(.035*waveSlope,.022*sin(wave)*flowAmount,0.));
 float a=dot(n,vec3(-.447,.727,.522)),b=dot(n,vec3(.835,-.193,.514));
 float facing=clamp(dot(n,view),0.,1.);
 float rim=(1.-facing)*(1.-facing);
 float broad=clamp(.18+.57*smoothstep(-.62,.9,a)+.24*smoothstep(-.3,.9,b),0.,1.);
 vec3 metal=vec3(0.),blue=vec3(0.);
 // Uniform mode branches avoid running both materials on every pixel.
 if(scan>-.014){
  vec3 reflected=2.*facing*n-view;
  float band=reflected.x+.43;
  float key=smoothstep(.15,.83,dot(reflected,vec3(-.47,.72,.51)))*exp(-4.4*band*band);
  float strip=pow(max(0.,dot(reflected,vec3(-.36,.78,.51))),12.);
  float softFill=smoothstep(.25,.95,dot(reflected,vec3(.82,-.18,.54)));
  float bounce=smoothstep(.2,.95,-reflected.y)*.12;
  float silver=(.055+.37*broad+.38*key+.31*strip+.22*softFill+bounce+.12*rim)*AO;
  metal=silver*vec3(.93,.98,1.02)+vec3(0.,.014,.028);
  if(flowAmount>.001){
   float ribbon=pow(.5+.5*cos(wave+.24*sin(U.y*6.2831853)),7.);
   float fill=pow(.5-.5*cos(wave),4.);
   float sweep=ribbon*(.4+.6*max(0.,n.z));
   metal+=flowAmount*(vec3(.105,.13,.15)*sweep+vec3(.016,.062,.08)*fill*rim);
   metal*=1.-flowAmount*.075*(1.-ribbon)*(1.-fill);
  }
  vec3 cutMetal=vec3(.05,.135,.17)+vec3(.11,.185,.20)*broad;
  metal=mix(metal,cutMetal,Cut*layer*.66);
  // Screen-space filtering makes the deposited lines fade at subpixel sizes.
  float h=P.y*26.;
  float fw=max(fwidth(h),.001);
  float groove=1.-2.*abs(fract(h)-.5);
  float lines=groove*groove*(3.-2.*groove)*(1.-smoothstep(.13,.50,fw));
  metal-=lines*(.018+.02*layer);
 }
 if(scan<1.014){
  // Retain the precise, separately anti-aliased CAD grid.
  vec2 gridUV=U*vec2(72.,14.);vec2 w=max(fwidth(gridUV),vec2(.001));
  vec2 grid=abs(fract(gridUV+.5)-.5)/w;
  vec2 aa=(1.-smoothstep(vec2(.06),vec2(.85),grid))*(1.-smoothstep(vec2(.48),vec2(1.05),w));
  float gridLine=max(aa.x,aa.y);
  float diag=abs(fract(gridUV.x+gridUV.y+.5)-.5)/max(fwidth(gridUV.x+gridUV.y),.001);
  float triangulation=(1.-smoothstep(.08,.72,diag))*.14*(1.-smoothstep(.45,1.12,w.x+w.y));
  vec3 base=mix(vec3(.018,.065,.092),vec3(.055,.25,.34),broad);
  blue=base+gridLine*vec3(.16,.52,.66)+triangulation*vec3(.08,.26,.32)+rim*vec3(.015,.085,.11);
  float probe=abs(fract(U.x-flowPhase+.5)-.5);
  blue+=cadScan*vec3(.025,.14,.18)*exp(-24.*probe)*(.4+.6*gridLine);
 }
 // One unwrapped longitudinal coordinate spans the entire closed knot.
 // Its endpoints share the same physical seam, so only one front moves.
 float path=clamp(U.x,0.,1.);
 float d=path-scan;
 float metalAmount=(1.-cad)+cad*(1.-smoothstep(-.009,.009,d));
 vec3 c=mix(blue,metal,clamp(metalAmount,0.,1.));
 c+=edgeGlow*vec3(.025,.43,.60)*exp(-48.*abs(d));
 c=mix(c,vec3(.72,1.,1.),edgeGlow*(1.-smoothstep(.004,.014,abs(d))));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }`})
 const mesh=new T.Mesh(g,mat);group.add(mesh)
 const ropes=rangesFor(g).map(arc=>{const r=createRope(g,arc),m=new T.Mesh(markSurface(r.geometry),mat);m.frustumCulled=false;group.add(m);return {...r,mesh:m}})
 let slices=null,split=0,sliceWorker=null,sliceFailed=false
 function installSlices(values){
  if(disposed||slices)return
  slices=values.map(s=>{
   const geometry=s.geometry||new T.BufferGeometry()
   if(!s.geometry){for(const [key,size] of [['position',3],['normal',3],['uv',2],['cutFace',1]])geometry.setAttribute(key,new T.BufferAttribute(s[key],size));if(s.index)geometry.setIndex(new T.BufferAttribute(s.index,1));geometry.computeBoundingSphere()}
   addAO(geometry);geometry.computeBoundingBox();const pivot=geometry.boundingBox.getCenter(new T.Vector3())
   const mesh=new T.Mesh(geometry,mat);mesh.visible=false;group.add(mesh);return {geometry,offset:s.offset,mesh,pivot}
  })
  schedule()
 }
 function requestSlices(allowSync=false){
  if(slices||sliceWorker)return
  if(sliceFailed||typeof Worker!=='function'){if(allowSync)installSlices(createSlices(g,10));return}
  try{
   const worker=new Worker('/knot-worker.js?v=3');sliceWorker=worker
   function finish(){worker.terminate();sliceWorker=null}
   worker.onmessage=({data})=>{finish();if(data.slices)installSlices(data.slices);else{sliceFailed=true;schedule()}}
   worker.onerror=()=>{finish();sliceFailed=true;schedule()}
   worker.postMessage({segments:g.parameters.tubularSegments,radial:g.parameters.radialSegments})
  }catch{sliceFailed=true;if(allowSync)installSlices(createSlices(g,10))}
 }
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 let reduced=media.matches,chosen=mode,elapsed=reduced||mode!==2?INTRO_END:0,visible=false,last=0,phase=0,frame=0,disposed=false,lost=false
 let quality=1,slow=0,good=0,softwareCost=0,x=.33,y=-.25,rx=x,ry=y,first=true
 const pointers=new Map()
 let vx=0,vy=0,zoom=1,rz=1,resume=1,lastInput=-Infinity,lastMove=0,pinch=0,compact=false
 const clamp=T.MathUtils.clamp
 const zoomBy=f=>{zoom=clamp(zoom*f,.78,1.28);lastInput=performance.now();schedule()}
 function resetView(){x=.33;y=-.25;vx=vy=0;zoom=1;phase=0;idle=0;resume=0;lastInput=performance.now();schedule()}
 const mix=T.MathUtils.lerp
 let cad=1,scan=mode===0?SCAN_START:mode===1?SCAN_END:SCAN_START,glow=0,flow=0,flowAmount=0,idle=0,cadScan=0
 function draw(now=performance.now()){
  frame=0
  if((!visible&&!journeyTarget)||(!journey.visible&&journeyTarget)||document.hidden||disposed||lost)return
  // Keep the software path responsive and avoid monopolizing the CPU.
  if(usingSoftware&&!reduced&&last&&now-last<25){schedule();return}
  const real=last?(now-last)/1000:0,dt=Math.min(.05,real),timeline=Math.min(.18,real)
  if(last&&!reduced){
   slow=(usingSoftware?softwareCost>48:real>.026)?slow+1:Math.max(0,slow-1)
   if(slow>=12&&quality>(usingSoftware?.90:.82)){quality=Math.max(usingSoftware?.90:.82,quality*(usingSoftware?.92:.84));slow=0;good=0;fit()}
   if(usingSoftware?softwareCost<29:real<.019){if(++good>(usingSoftware?360:compact?120:180)&&quality<.98){quality=Math.min(1,quality*1.08);good=0;fit()}}else good=0
  }
  last=now
  if(reduced||journey.progress>.025)elapsed=INTRO_END
  else if(elapsed<INTRO_END)elapsed=Math.min(INTRO_END,elapsed+timeline)
  const forming=elapsed<FORM_END
  if(forming){for(const r of ropes){r.mesh.visible=true;if(!renderer.busy)r.update(elapsed)}mesh.visible=false}
  else {for(const r of ropes)r.mesh.visible=false}
  const finish=T.MathUtils.clamp((elapsed-FORM_END)/(INTRO_END-FORM_END),0,1)
  const story=journey.progress>0&&!reduced?journeyProcess(journey.progress,chosen===0?SCAN_START:SCAN_END,chosen===1?1:0):null
  const wantLayers=!forming&&elapsed>=INTRO_END&&(chosen===1||story?.split>0)
  if(wantLayers)requestSlices(true)
  else if(elapsed>1.8&&!reduced)requestSlices()
  const ease=reduced||first?1:1-Math.exp(-dt*7)
  const splitTarget=story?(slices?story.split:0):wantLayers&&slices&&(reduced||scan>=1.014)?1:0
  // A linear master clock and disjoint per-gap windows give nine distinct
  // release events. Changing modes reverses from the exact current pose.
  if(reduced)split=splitTarget
  else if(story){split=mix(split,splitTarget,1-Math.exp(-dt*17));if(Math.abs(split-splitTarget)<.001)split=splitTarget}
  else{const step=timeline/LAYER_DURATION;split+=clamp(splitTarget-split,-step,step)}
  if(slices){
   const poses=layerPoses(slices.length,split,phase,reduced)
   for(let i=0;i<slices.length;i++){
    const s=slices[i],p=poses[i],c=s.pivot,co=Math.cos(p.yaw),si=Math.sin(p.yaw)
    s.mesh.visible=!forming&&split>0
    // Rotate about this slab's own centre, strictly around the vertical axis.
    // No tilt means adjacent horizontal cut planes cannot intersect.
    s.mesh.rotation.set(0,p.yaw,0)
    s.mesh.position.set(p.x+c.x-co*c.x-si*c.z,p.y,p.z+c.z+si*c.x-co*c.z)
   }
  }
  mesh.visible=!forming&&split===0
  const showIntro=elapsed<INTRO_END
  const targetScan=story?story.scan:showIntro?(forming?SCAN_START:mix(SCAN_START,SCAN_END,finish)):chosen===0&&(split===0||reduced)?SCAN_START:SCAN_END
  // Animate the same single front in either direction at a steady rate.
  // Reversing the selected mode reverses its current position immediately.
  const beforeScan=scan
  if(showIntro||reduced||first&&chosen!==2)scan=targetScan
  else if(story){scan=mix(scan,targetScan,1-Math.exp(-dt*17));if(Math.abs(scan-targetScan)<.001)scan=targetScan}
  else{const step=timeline*(SCAN_END-SCAN_START)/2.55;scan+=clamp(targetScan-scan,-step,step)}
  cad=1
  const advancing=!reduced&&!forming&&(showIntro||Math.abs(scan-beforeScan)>1e-6)
  glow=advancing?smooth(-.02,.015,scan)*(1-smooth(.985,1.02,scan)):0
  const active=pointers.size>0
  if(!active&&!reduced){
   x=clamp(x+vx*dt,-1.48,1.48);y+=vy*dt
   const decay=Math.exp(-dt*5.8);vx*=decay;vy*=decay
   if(Math.abs(vx)+Math.abs(vy)<.012)vx=vy=0
  }
  resume=reduced?0:mix(resume,!active&&now-lastInput>850?1:0,1-Math.exp(-dt*3))
  if(!reduced&&!forming){
   phase=(phase+dt*.42*resume)%(Math.PI*2)
   flow=(flow+dt/6.2)%1
  }
  const alive=!reduced&&!forming
  idle=reduced?0:mix(idle,alive?1:0,ease*.36)
  flowAmount=reduced?0:mix(flowAmount,alive&&!showIntro&&chosen===2&&scan>.99&&split===0?1:0,ease*.48)
  mat.uniforms.cad.value=cad;mat.uniforms.scan.value=scan;mat.uniforms.layer.value=split;mat.uniforms.edgeGlow.value=glow
  cadScan=reduced?0:mix(cadScan,alive&&!showIntro&&chosen===0&&scan<0&&split===0?1:0,ease*.48)
  mat.uniforms.flowPhase.value=flow;mat.uniforms.flowAmount.value=flowAmount;mat.uniforms.cadScan.value=cadScan
  const controlEase=reduced||first?1:1-Math.exp(-dt*(active?24:12))
  rx=mix(rx,x,controlEase);ry=mix(ry,y,controlEase);rz=mix(rz,zoom,controlEase)
  // The incoming arcs start apart in the wider framing, then camera eases back
  // to the original close-up with the exact original knot orientation.
  const settle=smooth(2.5,FORM_END,elapsed)
  const viewZoom=story?mix(rz,1,smooth(0,.25,journey.progress)):rz
  cam.position.z=(mix(compact?13.4:14.1,compact?10.25:11.2,settle)+split*2.15)/viewZoom*framing.scale
  const halfH=cam.position.z*Math.tan(Math.PI*cam.fov/360)
  cam.position.x=-framing.x*halfH*cam.aspect;cam.position.y=-framing.y*halfH
  group.rotation.set((.33*settle+rx-.33)+.13*Math.sin(phase)*idle,(-.25*settle+ry+.25)+.23*Math.sin(phase)*idle,(-.32+.07*Math.sin(phase)*idle)*settle)
  group.position.y=.065*Math.sin(phase*2)*idle
  const renderStart=usingSoftware?performance.now():0
  try{renderer.render(scene,cam);if(usingSoftware)softwareCost=softwareCost*.85+(renderer.cost??(performance.now()-renderStart))*.15}catch{
   let recovered=false
   if(!usingSoftware&&enableSoftware()){try{quality=1;fit();renderer.render(scene,cam);recovered=true}catch{}}
   if(!recovered){lost=true;cpu?.dispose();softwareCanvas?.remove();cpu=null;softwareCanvas=null;usingSoftware=false;delete canvas.dataset.renderer;canvas.classList.remove('modelReady');canvas.classList.add('fallback');onAvailable?.(false);return}
  }
  canvas.classList.add('modelReady');first=false
  if(!reduced)schedule()
 }
 function schedule(){if(!frame&&(journeyTarget?journey.visible:visible)&&!document.hidden&&!disposed&&!lost)frame=requestAnimationFrame(draw)}
 const observer=new IntersectionObserver(([e])=>{if(visible!==e.isIntersecting)last=0;visible=e.isIntersecting;if(visible||journeyTarget&&journey.visible)schedule();else{cancelAnimationFrame(frame);frame=0}})
 observer.observe(canvas)
 function wake(){last=0;if(document.hidden){cancelAnimationFrame(frame);frame=0;pointers.clear();vx=vy=0;pinch=0}else schedule()}
 function motion(){reduced=media.matches;if(reduced)elapsed=INTRO_END;updateJourney();wake()}
 media.addEventListener('change',motion);document.addEventListener('visibilitychange',wake)
 function updateJourney(){
  if(!hero||disposed)return
  const a=hero.getBoundingClientRect(),b=input.getBoundingClientRect(),c=journeyTarget.getBoundingClientRect()
  if(a.width<1||a.height<1||b.height<1)return
  const next=journeyPose(a,b,c,window.innerHeight,!reduced&&c.height>0)
  const was=journey.visible;journey=next
  const traveling=next.progress>.10?"true":"false";if(hero.dataset.traveling!==traveling)hero.dataset.traveling=traveling
  framing={scale:next.scale,x:next.x,y:next.y}
  stage.style.transform=next.offset?'translate3d(0,'+next.offset+'px,0)':''
  if(steps){const label=journeyProcess(next.progress,SCAN_END,0).stage;if(steps.dataset.stage!==label)steps.dataset.stage=label}
  if(!was&&next.visible)last=0
  if(!next.visible){cancelAnimationFrame(frame);frame=0}else schedule()
 }
 function onJourneyScroll(){if(!journeyFrame)journeyFrame=requestAnimationFrame(()=>{journeyFrame=0;updateJourney()})}
 function fit(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return
  const target=input.getBoundingClientRect(),bounds=hero?hero.getBoundingClientRect():canvas.getBoundingClientRect()
  compact=target.width<=480
  if(openStage&&target.height>0&&bounds.width>0){
   framing={scale:h/target.height,x:2*(target.left+target.width/2-bounds.left)/bounds.width-1,y:1-2*(target.top+target.height/2-bounds.top)/bounds.height}
   const key=[w,h,target.width,target.height,framing.x,framing.y].map(n=>n.toFixed(2)).join(':')
   if(key!==entryKey){
    entryKey=key
    const halfH=(compact?13.4:14.1)*framing.scale*Math.tan(Math.PI*cam.fov/360),halfW=halfH*w/h
    const cx=-framing.x*halfW,cy=-framing.y*halfH
    for(const rope of ropes){
     const y=compact?halfH*(rope.side<0?.28:-.28)/framing.scale:cy+halfH*(rope.side<0?-.56:.58)
     rope.setEntry(cx+rope.side*(halfW+1.6),y,0,compact?1.55:1.95)
    }
   }
  }
  const ratio=usingSoftware?Math.min(Math.max(1.35,devicePixelRatio),1.8,Math.sqrt(950000/(w*h)))*quality:Math.min(Math.max(devicePixelRatio,compact?1:1.3),compact?2.1:1.8,Math.sqrt((compact?1250000:1800000)/(w*h)))*quality
  const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio))
  cam.aspect=w/h;cam.updateProjectionMatrix()
  const surface=usingSoftware?softwareCanvas:canvas
  if(usingSoftware){softwareCanvas.style.width=w+'px';softwareCanvas.style.height=h+'px'}
  if(!usingSoftware&&(surface.width!==pw||surface.height!==ph)||usingSoftware&&(surface.dataset.pixelW!==String(pw)||surface.dataset.pixelH!==String(ph))){renderer.setSize(pw,ph,false);surface.dataset.pixelW=String(pw);surface.dataset.pixelH=String(ph)}
 }
 const resize=new ResizeObserver(()=>{fit();updateJourney();schedule()});resize.observe(canvas);if(openStage)resize.observe(input);if(journeyTarget){resize.observe(journeyTarget);window.addEventListener("scroll",onJourneyScroll,{passive:true})};fit();updateJourney()
 const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
 input.onpointerdown=e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp})
  input.setPointerCapture(e.pointerId);vx=vy=0;pinch=distance();lastMove=e.timeStamp;lastInput=performance.now();schedule()
 }
 input.onpointermove=e=>{
  const old=pointers.get(e.pointerId);if(!old)return
  const dx=e.clientX-old.x,dy=e.clientY-old.y,step=clamp((e.timeStamp-old.t)/1000,.008,.10)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp})
  lastMove=e.timeStamp;lastInput=performance.now()
  if(pointers.size>=2){const d=distance();if(d>6&&pinch>6)zoomBy(d/pinch);pinch=d;vx=vy=0}
  else{
   const speed=e.pointerType==='touch'?.0085:.0095
   y+=dx*speed;x=clamp(x+dy*speed,-1.48,1.48)
   vx=mix(vx,clamp(dy*speed/step,-3.8,3.8),.55);vy=mix(vy,clamp(dx*speed/step,-3.8,3.8),.55)
  }
  schedule()
 }
 function endPointer(e){
  if(!pointers.has(e.pointerId))return
  const hadPinch=pointers.size>1;pointers.delete(e.pointerId);pinch=distance()
  if(hadPinch||e.type!=='pointerup'||e.timeStamp-lastMove>110||reduced)vx=vy=0
  lastInput=performance.now();schedule()
 }
 input.onpointerup=input.onpointercancel=input.onlostpointercapture=endPointer
 function wheel(e){if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomBy(Math.exp(-e.deltaY*.002))}
 input.addEventListener('wheel',wheel,{passive:false})
 input.onkeydown=e=>{
  if(e.key.startsWith('Arrow')){e.preventDefault();y+=e.key==='ArrowLeft'?-.2:e.key==='ArrowRight'?.2:0;x=clamp(x+(e.key==='ArrowUp'?-.2:e.key==='ArrowDown'?.2:0),-1.48,1.48);vx=vy=0;lastInput=performance.now();schedule()}
  else if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1.12)}
  else if(e.key==='-'){e.preventDefault();zoomBy(1/1.12)}
  else if(e.key==='Home'){e.preventDefault();resetView()}
 }
 function contextLost(e){
  e.preventDefault();if(!gpu||usingSoftware)return
  pointers.clear();vx=vy=0;pinch=0
  if(enableSoftware()){lost=false;quality=1;last=0;fit();onAvailable?.(true);schedule()}
  else{lost=true;canvas.classList.remove('modelReady');canvas.classList.add('fallback');onAvailable?.(false);cancelAnimationFrame(frame);frame=0}
 }
 function contextRestored(){
  if(!gpu)return
  if(usingSoftware){cpu?.dispose();softwareCanvas?.remove();cpu=null;softwareCanvas=null;usingSoftware=false;renderer=gpu}
  canvas.dataset.renderer='webgl';lost=false;quality=1;canvas.classList.remove('fallback');last=0;fit();onAvailable?.(true);schedule()
 }
 canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored)
 return {setMode(next){chosen=next;if(next!==2){elapsed=INTRO_END;}if(reduced)first=true;schedule()},resetView,replay(){if(reduced)return;elapsed=0;split=0;chosen=2;cad=1;scan=SCAN_START;glow=0;phase=0;flow=0;flowAmount=0;cadScan=0;idle=0;resume=1;x=rx=.33;y=ry=-.25;zoom=rz=1;vx=vy=0;lastInput=-Infinity;last=0;schedule()},dispose(){disposed=true;window.removeEventListener("scroll",onJourneyScroll);cancelAnimationFrame(journeyFrame);if(stage)stage.style.transform="";if(hero)delete hero.dataset.traveling;observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',wake);resize.disconnect();canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);input.removeEventListener('wheel',wheel);input.onpointerdown=input.onpointermove=input.onpointerup=input.onpointercancel=input.onlostpointercapture=input.onkeydown=null;sliceWorker?.terminate();sliceWorker=null;pointers.clear();cancelAnimationFrame(frame);g.dispose();for(const r of ropes)r.geometry.dispose();if(slices)for(const s of slices)s.geometry.dispose();mat.dispose();cpu?.dispose();softwareCanvas?.remove();gpu?.dispose();gpu?.forceContextLoss()}}
}

