import * as T from 'three'
export function mount(canvas,mode){
let renderer
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false})}catch{canvas.className='fallback';return}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,50)
cam.position.z=11.2
let g=new T.TorusKnotGeometry(1.26,.56,192,28,2,3)
g.center()
const mat=new T.ShaderMaterial({uniforms:{phase:{value:0},wire:{value:mode}},vertexShader:`
varying vec3 N,P; varying vec2 U;
void main(){U=uv;P=(modelMatrix*vec4(position,1.)).xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,fragmentShader:`
varying vec3 N,P;varying vec2 U;uniform int wire;uniform float phase;
void main(){
vec3 n=normalize(N);
float a=dot(n,normalize(vec3(-.5,.8,.35)));
float v=.15+.62*smoothstep(-.48,.85,a)+.23*exp(-pow(abs(a-.72)*8.,2.))+.42*smoothstep(.65,1.,-a)+.3*pow(abs(n.x),5.);
float h=P.y*44.;
float lines=1.-smoothstep(.06,.22,abs(fract(h)-.5));
float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.54);
vec3 c=mix(vec3(.025,.09,.16),vec3(.98,1.,1.),v)-.11*lines*(1.-smoothstep(.32,.85,fwidth(h)))+.065*(grain-.5);
float wave=sin(phase-.32);
float distanceToScan=P.y-1.58*wave;
if(distanceToScan<0.||wire==1){
vec2 grid=abs(fract(U*vec2(110.,18.)-vec2(phase*1.59154943,0.))-.5)/max(fwidth(U*vec2(110.,18.)-vec2(phase*1.59154943,0.)),vec2(.001));
c=mix(vec3(.015,.19,.32),vec3(.04,.72,.97),v*.82)+vec3(.14,.43,.48)*(1.-smoothstep(.0,.85,min(grid.x,grid.y)));
}
float d=abs(distanceToScan);
c+=vec3(.0,.49,.64)*exp(-14.*d);
c=mix(c,vec3(.58,1.,1.),1.-smoothstep(.009,.009+max(.012,fwidth(P.y)),d));
gl_FragColor=vec4(c,1.);}
`})
const mesh=new T.Mesh(g,mat);scene.add(mesh)
let targetScroll=scrollY,offset=scrollY,slow=0,quality=.9
let x=.33,y=-.25,drag,frame
const media=matchMedia('(prefers-reduced-motion: reduce)')
let reduced=media.matches,visible=false,last=0,phase=0,rx=x,ry=y
function draw(now=performance.now()){
 frame=0
 if(!visible||document.hidden)return
 const dt=last?Math.min(.06,(now-last)/1000):0
 if(last&&!reduced){
  slow=dt>.026?slow+1:Math.max(0,slow-1)
  if(slow>=12&&quality>.74){
   quality*=.85;slow=0;fit()
  }
 }
 last=now
 if(!reduced&&!drag)phase=(phase+dt*Math.PI/5)% (2*Math.PI)
 const ease=reduced?1:1-Math.exp(-dt*10)
 rx+=(x-rx)*ease;ry+=(y-ry)*ease
 offset+=(targetScroll-offset)*ease
 mat.uniforms.phase.value=phase
 mesh.position.y=.083*Math.sin(phase*2)
 mesh.rotation.set(rx+(reduced?0:offset*.0015)+.34*Math.sin(phase),ry+.47*Math.sin(phase*2),-.32+.21*Math.sin(phase))
 renderer.render(scene,cam)
 canvas.classList.add("modelReady")
 if(!reduced)schedule()
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;if(visible)schedule();else{cancelAnimationFrame(frame);frame=0}})
observer.observe(canvas)
function wake(){last=0;schedule()}
function motion(){reduced=media.matches;wake()}
media.addEventListener('change',motion)
document.addEventListener('visibilitychange',wake)
function fit(){
 const size=canvas.clientWidth
 if(!size)return
 const pixels=Math.round(Math.min(size*devicePixelRatio,size*1.25,800)*quality)
 if(canvas.width!==pixels||canvas.height!==pixels)renderer.setSize(pixels,pixels,false)
}
const resize=new ResizeObserver(()=>{fit();schedule()})
resize.observe(canvas)
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,x,y];canvas.setPointerCapture(e.pointerId)}
canvas.onpointerup=canvas.onpointercancel=()=>drag=null
canvas.onpointermove=e=>{
if(drag){y=drag[3]+(e.clientX-drag[0])*.012;x=drag[2]+(e.clientY-drag[1])*.009}
else if(!reduced&&e.pointerType==='mouse'){x=.33+(e.offsetY/canvas.clientHeight-.5)*.55;y=-.25+(e.offsetX/canvas.clientWidth-.5)*.85}
schedule()}
canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();y+=e.key==='ArrowLeft'?-.2:e.key==='ArrowRight'?.2:0;x+=e.key==='ArrowUp'?-.2:e.key==='ArrowDown'?.2:0;schedule()}}
function scroll(){targetScroll=scrollY;if(!reduced&&scrollY<innerHeight*1.4)schedule()}
window.addEventListener('scroll',scroll,{passive:true})
return {setMode(next){mat.uniforms.wire.value=next;schedule()},dispose(){observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',wake);resize.disconnect();window.removeEventListener('scroll',scroll);cancelAnimationFrame(frame);g.dispose();mat.dispose();renderer.dispose();renderer.forceContextLoss()}}
}

