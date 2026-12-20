import * as T from 'three'
import {createKnot,createRope,arcRanges,createSlices,smooth,FORM_END} from './KnotGeometry'
const INTRO_END=7.35
const SCAN_START=-.025,SCAN_END=1.025
export function mount(canvas,mode=2,onAvailable){
 let renderer
 try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})}catch{canvas.classList.add('fallback');onAvailable?.(false);return {setMode(){},replay(){},dispose(){}}}
 onAvailable?.(true)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,50)
 cam.position.z=11.2
 const g=createKnot(),group=new T.Group();scene.add(group)
 const mat=new T.ShaderMaterial({uniforms:{cad:{value:1},scan:{value:SCAN_START},layer:{value:0},edgeGlow:{value:0},flowPhase:{value:0},flowAmount:{value:0}},vertexShader:`
 varying vec3 N,P,V; varying vec2 U;
 void main(){U=uv;P=position;N=normalize(normalMatrix*normal);vec4 v=modelViewMatrix*vec4(position,1.);V=-v.xyz;gl_Position=projectionMatrix*v;}
 `,fragmentShader:`
 varying vec3 N,P,V;varying vec2 U; uniform float cad,scan,layer,edgeGlow,flowPhase,flowAmount;
 void main(){
 vec3 n=normalize(N),view=normalize(V);
 float a=dot(n,normalize(vec3(-.48,.78,.56))),b=dot(n,normalize(vec3(.78,-.18,.48)));
 float rim=pow(1.-abs(dot(n,view)),2.);
 float broad=.19+.57*smoothstep(-.62,.9,a)+.23*smoothstep(-.3,.9,b);
 float spec=pow(max(0.,dot(n,normalize(vec3(-.28,.55,1.)))),20.);
 float soft=pow(max(0.,dot(n,normalize(vec3(.68,.08,.8)))),8.);
 float h=P.y*42.;
 float lines=(1.-smoothstep(.07,.24,abs(fract(h)-.5)))*(1.-smoothstep(.25,.85,fwidth(h)));
 float grain=fract(sin(dot(floor(P.xz*310.),vec2(12.9898,78.233)))*43758.54);
 vec3 metal=mix(vec3(.045,.10,.15),vec3(.78,.86,.91),clamp(broad,0.,1.))+vec3(.40,.44,.47)*spec+vec3(.10,.14,.17)*soft+rim*.10;
 metal-=lines*(.07+.07*layer);metal+=(grain-.5)*.025;
 vec2 gridUV=U*vec2(72.,14.);vec2 w=max(fwidth(gridUV),vec2(.001));
 vec2 grid=abs(fract(gridUV+.5)-.5)/w;
 float gridLine=(1.-smoothstep(.12,.82,min(grid.x,grid.y)))*(1.-smoothstep(.50,1.25,max(w.x,w.y)));
 float diag=abs(fract(gridUV.x+gridUV.y+.5)-.5)/max(fwidth(gridUV.x+gridUV.y),.001);
 float triangulation=(1.-smoothstep(.08,.70,diag))* .22;
 vec3 base=mix(vec3(.009,.033,.062),vec3(.045,.20,.29),clamp(broad,0.,1.));
 vec3 blue=base+gridLine*vec3(.14,.64,.79)+triangulation*vec3(.08,.31,.40)+rim*vec3(.012,.12,.17);
 // The UV longitudinal axis follows the actual 3D tube; divide it at
 // the two strand seams so both print fronts run around their own path.
 float tube=fract(U.x-.015625);
 float path=tube<.359375?tube/.359375:(tube-.359375)/.640625;
 float d=path-scan;
 float metalAmount=(1.-cad)+cad*(1.-smoothstep(-.009,.009,d));
 // Satin reflections orbit the finished knot without changing its geometry.
 float wave=6.2831853*(U.x-flowPhase);
 float ribbon=pow(.5+.5*cos(wave+.24*sin(U.y*6.2831853)),7.);
 float fill=pow(.5-.5*cos(wave),4.);
 float sweep=ribbon*(.40+.60*max(0.,dot(n,view)));
 metal+=flowAmount*(vec3(.29,.33,.37)*sweep+vec3(.02,.10,.14)*fill*rim);
 metal*=1.-flowAmount*.12*(1.-ribbon)*(1.-fill);
 vec3 c=mix(blue,metal,clamp(metalAmount,0.,1.));
 c+=edgeGlow*vec3(.025,.43,.60)*exp(-48.*abs(d));
 c=mix(c,vec3(.72,1.,1.),edgeGlow*(1.-smoothstep(.004,.014,abs(d))));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }`})
 const mesh=new T.Mesh(g,mat);group.add(mesh)
 const ropes=arcRanges.map(arc=>{const r=createRope(g,arc),m=new T.Mesh(r.geometry,mat);m.frustumCulled=false;group.add(m);return {...r,mesh:m}})
 let slices=null,split=0
 function ensureSlices(){
  if(slices)return
  slices=createSlices(g,10).map(s=>{const mesh=new T.Mesh(s.geometry,mat);mesh.visible=false;group.add(mesh);return {...s,mesh}})
 }
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 let reduced=media.matches,chosen=mode,elapsed=reduced?INTRO_END:0,visible=false,last=0,phase=0,frame=0,disposed=false,lost=false
 let quality=1,slow=0,good=0,drag,x=.33,y=-.25,rx=x,ry=y,first=true
 const mix=T.MathUtils.lerp
 let cad=1,scan=SCAN_START,glow=0,flow=0,flowAmount=0,idle=0
 function draw(now=performance.now()){
  frame=0
  if(!visible||document.hidden||disposed||lost)return
  const real=last?(now-last)/1000:0,dt=Math.min(.05,real),timeline=Math.min(.18,real)
  if(last&&!reduced){
   slow=real>.026?slow+1:Math.max(0,slow-1)
   if(slow>=12&&quality>.62){quality=Math.max(.62,quality*.84);slow=0;good=0;fit()}
   if(real<.019){if(++good>360&&quality<.98){quality=Math.min(1,quality*1.08);good=0;fit()}}else good=0
  }
  last=now
  if(reduced)elapsed=INTRO_END
  else if(!drag&&elapsed<INTRO_END)elapsed=Math.min(INTRO_END,elapsed+timeline)
  const forming=elapsed<FORM_END
  if(forming){for(const r of ropes){r.mesh.visible=true;r.update(elapsed)}mesh.visible=false}
  else {for(const r of ropes)r.mesh.visible=false}
  const finish=T.MathUtils.clamp((elapsed-FORM_END)/(INTRO_END-FORM_END),0,1)
  const wantLayers=!forming&&elapsed>=INTRO_END&&chosen===1
  if(wantLayers)ensureSlices()
  const ease=reduced||first?1:1-Math.exp(-dt*7)
  split=mix(split,wantLayers?1:0,ease)
  if(split<.004)split=0
  if(split>.996)split=1
  if(slices)for(const s of slices){s.mesh.visible=!forming&&split>0;s.mesh.position.y=s.offset*split}
  mesh.visible=!forming&&split===0
  const showIntro=elapsed<INTRO_END
  const targetCad=showIntro?1:chosen===0?1:0
  const targetScan=showIntro?(forming?SCAN_START:mix(0,SCAN_END,finish)):chosen===0?SCAN_START:SCAN_END
  const targetGlow=showIntro&&!forming?1-smooth(.92,1,finish):0
  // Follow the timeline directly during the intro, rather than adding a
  // second easing delay to the progressing print fronts.
  cad=showIntro?1:mix(cad,targetCad,ease);scan=showIntro?targetScan:mix(scan,targetScan,ease);glow=showIntro?targetGlow:mix(glow,targetGlow,ease)
  if(!reduced&&!drag&&!forming){
   phase=(phase+dt*.64)%(Math.PI*2)
   flow=(flow+dt/5.5)%1
  }
  const alive=!reduced&&!forming
  idle=reduced?0:mix(idle,alive?1:0,ease*.36)
  flowAmount=reduced?0:mix(flowAmount,alive&&!showIntro&&chosen===2?1:0,ease*.48)
  mat.uniforms.cad.value=cad;mat.uniforms.scan.value=scan;mat.uniforms.layer.value=split;mat.uniforms.edgeGlow.value=glow
  mat.uniforms.flowPhase.value=flow;mat.uniforms.flowAmount.value=flowAmount
  rx=mix(rx,x,ease);ry=mix(ry,y,ease)
  // The incoming arcs start apart in the wider framing, then camera eases back
  // to the original close-up with the exact original knot orientation.
  const settle=smooth(2.5,FORM_END,elapsed)
  cam.position.z=mix(14.1,11.2,settle)+split*.85
  group.rotation.set(rx*settle+.20*Math.sin(phase)*idle,ry*settle+.40*(Math.sin(phase+.35)-Math.sin(.35))*idle,(-.32+.10*Math.sin(phase)*idle)*settle)
  group.position.y=.085*Math.sin(phase*2)*idle
  renderer.render(scene,cam)
  canvas.classList.add('modelReady');first=false
  if(!reduced)schedule()
 }
 function schedule(){if(!frame&&visible&&!document.hidden&&!disposed&&!lost)frame=requestAnimationFrame(draw)}
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=0;if(visible)schedule();else{cancelAnimationFrame(frame);frame=0}})
 observer.observe(canvas)
 function wake(){last=0;if(document.hidden){cancelAnimationFrame(frame);frame=0}else schedule()}
 function motion(){reduced=media.matches;if(reduced)elapsed=INTRO_END;wake()}
 media.addEventListener('change',motion);document.addEventListener('visibilitychange',wake)
 function fit(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return
  const ratio=Math.min(devicePixelRatio,1.8,Math.sqrt(960000/(w*h)))*quality
  const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio))
  cam.aspect=w/h;cam.updateProjectionMatrix()
  if(canvas.width!==pw||canvas.height!==ph)renderer.setSize(pw,ph,false)
 }
 const resize=new ResizeObserver(()=>{fit();schedule()});resize.observe(canvas);fit()
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,x,y];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;schedule()}
 canvas.onpointermove=e=>{if(drag){y=drag[3]+(e.clientX-drag[0])*.012;x=drag[2]+(e.clientY-drag[1])*.009;schedule()}}
 canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();y+=e.key==='ArrowLeft'?-.2:e.key==='ArrowRight'?.2:0;x+=e.key==='ArrowUp'?-.2:e.key==='ArrowDown'?.2:0;schedule()}}
 function contextLost(e){e.preventDefault();lost=true;canvas.classList.remove('modelReady');canvas.classList.add('fallback');onAvailable?.(false);cancelAnimationFrame(frame);frame=0}
 function contextRestored(){lost=false;canvas.classList.remove('fallback');last=0;fit();onAvailable?.(true);schedule()}
 canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored)
 return {setMode(next){chosen=next;if(next!==2){elapsed=INTRO_END;}if(reduced)first=true;schedule()},replay(){if(reduced)return;elapsed=0;split=0;chosen=2;cad=1;scan=SCAN_START;glow=0;phase=0;flow=0;flowAmount=0;idle=0;x=.33;y=-.25;last=0;schedule()},dispose(){disposed=true;observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',wake);resize.disconnect();canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onkeydown=null;cancelAnimationFrame(frame);g.dispose();for(const r of ropes)r.geometry.dispose();if(slices)for(const s of slices)s.geometry.dispose();mat.dispose();renderer.dispose();renderer.forceContextLoss()}}
}
