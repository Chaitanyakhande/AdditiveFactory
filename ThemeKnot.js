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
 // A single open ribbon: same vertex count/order as the knot, no extra seams.
 const uv=g.attributes.uv, pos=new Float32Array(uv.count*3), nor=new Float32Array(uv.count*3);
 for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i)*Math.PI*2,x=(u-.5)*5.3,y=.65*Math.sin(2*Math.PI*u),z=.32*Math.cos(2*Math.PI*u),slope=.65*2*Math.PI*Math.cos(2*Math.PI*u)/5.3,L=Math.hypot(1,slope),nx=-slope/L,ny=1/L;pos.set([x+nx*.36*Math.cos(v),y+ny*.36*Math.cos(v),z+.095*Math.sin(v)],i*3);const normal=new T.Vector3(nx*Math.cos(v)/.36,ny*Math.cos(v)/.36,Math.sin(v)/.095).normalize();nor.set(normal.toArray(),i*3)}
 g.setAttribute('ribbonPosition',new T.BufferAttribute(pos,3));g.setAttribute('ribbonNormal',new T.BufferAttribute(nor,3));
 material=new T.ShaderMaterial({uniforms:{phase:{value:0},direction:{value:1},kind:{value:0},glint:{value:0},melt:{value:0},unwrap:{value:0},energy:{value:0}},vertexShader:`
 attribute float knotAO;attribute vec3 ribbonPosition,ribbonNormal;uniform float melt,unwrap;varying vec3 N,V,P;varying vec2 U;varying float AO;
 void main(){AO=mix(knotAO,1.,unwrap*.55);U=uv;vec3 p=mix(position,ribbonPosition,unwrap),n=normalize(mix(normal,ribbonNormal,unwrap));float ripple=sin(U.x*25.13+U.y*6.28)*melt*.10;p.xz*=1.+melt*.16+ripple;p.y=p.y*(1.-melt*.88)-melt*.26;p.z*=1.-melt*.45;n=normalize(vec3(n.x,n.y/max(.16,1.-melt*.88),n.z));P=p;vec4 v=modelViewMatrix*vec4(p,1.);N=normalize(normalMatrix*n);V=-v.xyz;gl_Position=projectionMatrix*v;}
 `,fragmentShader:`
 varying vec3 N,V,P;varying vec2 U;varying float AO;uniform float phase,direction,kind,glint,melt,unwrap,energy;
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
 c-=groove*groove*(3.-2.*groove)*(1.-smoothstep(.13,.50,f))*.018*(1.-melt);
 float band=exp(-pow(d*32.,2.))*sin(phase*3.14159);
 if(kind<.5)c+=band*(vec3(.08,.40,.54)+vec3(.24,.35,.4)*key);
 c+=glint*(vec3(.07,.13,.18)*strip+vec3(.015,.06,.08)*rim);
 c=mix(c,c*(.72+.42*broad)+vec3(.13,.17,.19)*strip+.12*key,melt*.75);
 float pulse=exp(-pow((U.x-(phase*1.18-.09))*20.,2.))*sin(phase*3.14159);
 c+=energy*pulse*(vec3(.025,.48,.68)+rim*vec3(.08,.22,.25));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }`});
 scene=new T.Scene();camera=new T.PerspectiveCamera(32,1,.1,50);camera.position.z=10.55;mesh=new T.Mesh(g,material);scene.add(mesh);
 host.appendChild(canvas);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;ready=false;hide()});ready=true;return true;
 }catch(e){failed=true;renderer?.dispose();canvas?.remove();return false;}
}
function hide(){if(canvas){canvas.style.display='none';if(host&&canvas.parentElement!==host)host.appendChild(canvas);canvas.style.cssText=''}if(img)img.style.visibility=''}
function draw({p,mode,dark,turn=0,zoom=0,melt=0,unwrap=0,energy=0,float=false,scale=1,opacity=1}){
 if(!init())return false;
 try{
 const r=img.getBoundingClientRect(),w=Math.round(r.width);if(w<1)return false;
 const viewSize=Math.min(1000,Math.round(w*(mode==='portal'?2:1)));if(viewSize!==lastW){renderer.setSize(viewSize,viewSize,false);lastW=viewSize}
 if(float){const stage=document.getElementById('stage'),sr=stage.getBoundingClientRect();if(canvas.parentElement!==stage)stage.appendChild(canvas);canvas.style.cssText='position:absolute;inset:auto;left:'+(r.left-sr.left+r.width/2-w*scale/2)+'px;top:'+(r.top-sr.top+r.height/2-w*scale/2)+'px;margin:0;z-index:3;pointer-events:none;';}
 else if(canvas.parentElement!==host){host.appendChild(canvas);canvas.style.cssText=''}
 canvas.style.width=w*scale+'px';canvas.style.height=w*scale+'px';canvas.style.display='block';canvas.style.opacity=opacity;
 material.uniforms.phase.value=p;material.uniforms.direction.value=dark?1:-1;material.uniforms.kind.value=mode==='material'?0:1;material.uniforms.glint.value=Math.sin(Math.PI*p);material.uniforms.melt.value=melt;material.uniforms.unwrap.value=unwrap;material.uniforms.energy.value=energy;
 mesh.rotation.set(.33+turn*.22,-.25+turn,-.32-turn*.11);camera.position.z=10.55;
 mesh.scale.setScalar(1+zoom);
 renderer.render(scene,camera);img.style.visibility='hidden';return true;
 }catch{hide();return false}
}
window.themeKnot={draw,hide,preload:init};
const warm=()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)init()};
if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,300)
