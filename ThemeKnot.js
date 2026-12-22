// Standalone preview renderer. Nothing on the production site imports this.
import * as T from 'three'
import {createKnot} from './KnotGeometry'
import {bakeKnotOcclusion} from './KnotLighting'
let renderer,mesh,scene,camera,material,canvas,img,host,ready=false,failed=false,lastW=0;
function init(){
 if(ready||failed)return ready;
 host=document.querySelector('#base .knot');img=host?.querySelector('img');if(!img)return false;
 canvas=document.createElement('canvas');canvas.className='transition-knot';canvas.setAttribute('aria-hidden','true');
 try{
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true});
 renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
 const g=createKnot(320,64);g.setAttribute('knotAO',new T.BufferAttribute(bakeKnotOcclusion(g),1));
 material=new T.ShaderMaterial({uniforms:{phase:{value:0},direction:{value:1},kind:{value:0},glint:{value:0}},vertexShader:`
 attribute float knotAO;varying vec3 N,V,P;varying vec2 U;varying float AO;
 void main(){AO=knotAO;P=position;U=uv;vec4 v=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);V=-v.xyz;gl_Position=projectionMatrix*v;}
 `,fragmentShader:`
 varying vec3 N,V,P;varying vec2 U;varying float AO;uniform float phase,direction,kind,glint;
 void main(){
 vec3 n=normalize(N),v=normalize(V);float facing=clamp(dot(n,v),0.,1.),rim=pow(1.-facing,2.);vec3 r=2.*facing*n-v;
 float a=dot(n,vec3(-.447,.727,.522)),b=dot(n,vec3(.835,-.193,.514));
 float broad=clamp(.18+.57*smoothstep(-.62,.9,a)+.24*smoothstep(-.3,.9,b),0.,1.);
 float key=smoothstep(.15,.83,dot(r,vec3(-.47,.72,.51)))*exp(-4.4*pow(r.x+.43,2.));
 float strip=pow(max(0.,dot(r,vec3(-.36,.78,.51))),12.);
 float fill=smoothstep(.25,.95,dot(r,vec3(.82,-.18,.54)));
 float silver=(.055+.37*broad+.38*key+.31*strip+.22*fill+.12*smoothstep(.2,.95,-r.y)+.12*rim)*AO;
 vec3 light=silver*vec3(.93,.98,1.02)+vec3(0.,.014,.028);
 vec3 dark=light*vec3(1.05,1.12,1.22)+vec3(.015,.026,.035)*rim;
 float d=(phase*1.18-.09)-U.x;
 float conversion=kind<.5?smoothstep(-.04,.04,d):phase;
 float shade=direction>0.?conversion:1.-conversion;
 vec3 c=mix(light,dark,shade);
 float f=max(fwidth(P.y*26.),.001);float groove=1.-2.*abs(fract(P.y*26.)-.5);
 c-=groove*groove*(3.-2.*groove)*(1.-smoothstep(.13,.50,f))*.018;
 float band=exp(-pow(d*32.,2.))*sin(phase*3.14159);
 if(kind<.5)c+=band*(vec3(.08,.40,.54)+vec3(.24,.35,.4)*key);
 c+=glint*(vec3(.07,.13,.18)*strip+vec3(.015,.06,.08)*rim);
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }`});
 scene=new T.Scene();camera=new T.PerspectiveCamera(32,1,.1,50);camera.position.z=10.55;mesh=new T.Mesh(g,material);scene.add(mesh);
 host.appendChild(canvas);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;ready=false;hide()});ready=true;return true;
 }catch(e){failed=true;renderer?.dispose();canvas?.remove();return false;}
}
function hide(){if(canvas)canvas.style.display='none';if(img)img.style.visibility=''}
function draw({p,mode,dark,turn=0,zoom=0}){
 if(!init())return false;
 try{
 const w=Math.round(img.getBoundingClientRect().width);if(w<1)return false;
 if(w!==lastW){renderer.setSize(w,w,false);lastW=w}
 canvas.style.width=w+'px';canvas.style.height=w+'px';canvas.style.display='block';
 material.uniforms.phase.value=p;material.uniforms.direction.value=dark?1:-1;material.uniforms.kind.value=mode==='material'?0:1;material.uniforms.glint.value=Math.sin(Math.PI*p);
 mesh.rotation.set(.33+turn*.22,-.25+turn,-.32-turn*.11);camera.position.z=10.55;
 mesh.scale.setScalar(1+zoom);
 renderer.render(scene,camera);img.style.visibility='hidden';return true;
 }catch{hide();return false}
}
window.themeKnot={draw,hide,preload:init};
const warm=()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)init()};
if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,300)
