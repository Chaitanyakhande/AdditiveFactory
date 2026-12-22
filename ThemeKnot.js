// Standalone preview renderer. Nothing on the production site imports this.
import * as T from 'three'
import {createKnot} from './KnotGeometry'
import {fluidSurface,studioEnvironment,meltProgress} from './ThemeFluid'
import {bakeKnotOcclusion} from './KnotLighting'
let renderer,mesh,scene,camera,material,canvas,img,host,ready=false,failed=false,lastW=0,flowVertex=null,flowUV=null,flowOrigin=null,liquid=null,environment=null,fullSize='',lastRatio=0;
function init(){
 if(ready||failed)return ready;
 host=document.querySelector('#base .knot');img=host?.querySelector('img');if(!img)return false;
 canvas=document.createElement('canvas');canvas.className='transition-knot';canvas.setAttribute('aria-hidden','true');
 try{
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true});
 renderer.setClearColor(0,0);lastRatio=Math.min(devicePixelRatio||1,2);renderer.setPixelRatio(lastRatio);environment=studioEnvironment();liquid=fluidSurface(environment);
 const g=createKnot(320,64);g.setAttribute('knotAO',new T.BufferAttribute(bakeKnotOcclusion(g),1));
 // Per-ring centerline gives the melt a genuinely rounded tube cross-section.
 const grid=g.attributes.position,centers=new Float32Array(grid.count*3),stride=65;
 for(let i=0;i<=320;i++){let x=0,y=0,z=0;for(let j=0;j<64;j++){const k=i*stride+j;x+=grid.getX(k);y+=grid.getY(k);z+=grid.getZ(k)}
 for(let j=0;j<stride;j++)centers.set([x/64,y/64,z/64],(i*stride+j)*3)}
 g.setAttribute('tubeCenter',new T.BufferAttribute(centers,3));
 // A single open ribbon: same vertex count/order as the knot, no extra seams.
 const uv=g.attributes.uv, pos=new Float32Array(uv.count*3), nor=new Float32Array(uv.count*3);
 for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i)*Math.PI*2,x=(u-.5)*5.3,y=.65*Math.sin(2*Math.PI*u),z=.32*Math.cos(2*Math.PI*u),slope=.65*2*Math.PI*Math.cos(2*Math.PI*u)/5.3,L=Math.hypot(1,slope),nx=-slope/L,ny=1/L;pos.set([x+nx*.36*Math.cos(v),y+ny*.36*Math.cos(v),z+.095*Math.sin(v)],i*3);const normal=new T.Vector3(nx*Math.cos(v)/.36,ny*Math.cos(v)/.36,Math.sin(v)/.095).normalize();nor.set(normal.toArray(),i*3)}
 g.setAttribute('ribbonPosition',new T.BufferAttribute(pos,3));g.setAttribute('ribbonNormal',new T.BufferAttribute(nor,3));
 material=new T.ShaderMaterial({uniforms:{phase:{value:0},direction:{value:1},kind:{value:0},glint:{value:0},melt:{value:0},unwrap:{value:0},energy:{value:0},meltClock:{value:0},environment:{value:environment},liquidMode:{value:0},collapse:{value:0}},vertexShader:`
 attribute float knotAO;attribute vec3 ribbonPosition,ribbonNormal,tubeCenter;uniform float melt,unwrap,meltClock,collapse;varying vec3 N,V,P;varying vec2 U;varying float AO;
 void main(){
 AO=mix(knotAO,1.,max(unwrap*.55,melt*.26));U=uv;
 vec3 p=mix(position,ribbonPosition,unwrap),n=normalize(mix(normal,ribbonNormal,unwrap));
 // Rounded cross-sections swell and relax along the closed tube. All
 // deformation comes from the centerline/radius, never screen-axis crushing.
 float a=U.x*6.2831853,time=meltClock*6.2831853;
 float wave=.10*sin(3.*a-time)+.055*sin(5.*a+time*.8)+.025*cos(2.*a-time);
 float radius=(1.+melt*wave)*inversesqrt(1.+melt*melt*.0068);
 vec3 centerOffset=melt*.055*vec3(sin(2.*a-time),cos(3.*a+time),sin(a+time*.7));
 p+=(position-tubeCenter)*(radius-1.)+centerOffset;
 // Subtle normal perturbation produces moving liquid reflections.
 n=normalize(n+melt*.065*vec3(cos(3.*a-time),sin(2.*a+time),sin(5.*a-time)));
 P=p;vec4 v=modelViewMatrix*vec4(p,1.);N=normalize(normalMatrix*n);
 // Gravity first stretches the soft metal, then the bottom loops drain
 // progressively into the common reservoir. Work in camera-facing space
 // so the pool and the actual knot agree at every viewport size.
 float height=clamp((v.y+2.1)/4.2,0.,1.);
 float drain=smoothstep(height*.24,height*.24+.76,collapse);
 float floorY=-1.94;
 float sag=sin(drain*3.14159)*(.36+.20*sin(a*2.+time));
 v.y=mix(v.y-sag,floorY+.12*sin(a*3.)*(1.-drain),drain);
 v.x=mix(v.x,v.x*.45+.16*sin(a*3.),drain);
 v.z=mix(v.z,-10.55,drain);
 N=normalize(mix(N,normalize(vec3(N.x*.65,N.y*.45,N.z+.55)),drain*.8));
 V=-v.xyz;gl_Position=projectionMatrix*v;}
 `,fragmentShader:`
 varying vec3 N,V,P;varying vec2 U;varying float AO;uniform float phase,direction,kind,glint,melt,unwrap,energy,liquidMode;uniform sampler2D environment;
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
 // A mirror-like liquid finish, with darker reflected surroundings and
 // wider, brighter studio softboxes. No painted cyan or emissive outline.
 vec3 chrome=vec3(.035,.055,.072)+.24*broad*vec3(.82,.9,1.)
    +.58*key*vec3(.93,.98,1.)+.46*strip*vec3(.9,.97,1.)
    +.18*fill*vec3(.65,.8,.92)+rim*vec3(.12,.18,.22);
 vec3 env=texture2D(environment,vec2(atan(r.z,r.x)/6.2831853+.5,asin(clamp(r.y,-1.,1.))/3.14159265+.5)).rgb;
 chrome=mix(chrome,env*.92+vec3(.075,.095,.115),liquidMode);
 c=mix(c,chrome,melt*.94);
 float pulse=exp(-pow((U.x-(phase*1.18-.09))*20.,2.))*sin(phase*3.14159);
 c+=energy*pulse*(vec3(.025,.48,.68)+rim*vec3(.08,.22,.25));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }`});
 scene=new T.Scene();camera=new T.PerspectiveCamera(32,1,.1,50);camera.position.z=10.55;mesh=new T.Mesh(g,material);scene.add(mesh);
 // Choose one actual surface point on the visible left flank at the rest pose.
 mesh.rotation.set(.33,-.25,-.32);mesh.updateMatrixWorld();camera.updateMatrixWorld();
 let best=Infinity;const v=new T.Vector3(),screen=new T.Vector3();
 for(let i=0;i<grid.count;i+=2){v.fromBufferAttribute(grid,i);screen.copy(v).applyMatrix4(mesh.matrixWorld).project(camera);
 if(Math.abs(screen.y)>.30)continue;
 const score=screen.x+Math.abs(screen.y)*.22+screen.z*.025;
 if(score<best){best=score;flowVertex=v.clone();flowUV=g.attributes.uv.getX(i);}}
 if(!flowVertex)flowVertex=new T.Vector3(-1.4,0,0);
 renderer.compile(scene,camera);renderer.compile(liquid.scene,liquid.camera);host.appendChild(canvas);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;ready=false;hide()});ready=true;return true;
 }catch(e){failed=true;renderer?.dispose();canvas?.remove();return false;}
}
function hide(){flowOrigin=null;if(canvas){canvas.style.display='none';if(host&&canvas.parentElement!==host)host.appendChild(canvas);canvas.style.cssText=''}if(img)img.style.visibility=''}
function draw({p,mode,dark,turn=0,zoom=0,melt=0,unwrap=0,energy=0,float=false,scale=1,opacity=1,clock=0}){
 if(!init())return false;
 try{
 const r=img.getBoundingClientRect(),w=Math.round(r.width);if(w<1)return false;
 renderer.autoClear=true;renderer.setScissorTest(false);const ratio=Math.min(devicePixelRatio||1,2);if(lastRatio!==ratio){renderer.setPixelRatio(ratio);lastRatio=ratio;lastW=0}if(fullSize){lastW=0;fullSize=''}
 const viewSize=Math.min(1000,Math.round(w*(mode==='portal'?2:1)));if(viewSize!==lastW){renderer.setSize(viewSize,viewSize,false);lastW=viewSize}
 if(float){const stage=document.getElementById('stage'),sr=stage.getBoundingClientRect();if(canvas.parentElement!==stage)stage.appendChild(canvas);canvas.style.cssText='position:absolute;inset:auto;left:'+(r.left-sr.left+r.width/2-w*scale/2)+'px;top:'+(r.top-sr.top+r.height/2-w*scale/2)+'px;margin:0;z-index:3;pointer-events:none;';}
 else if(canvas.parentElement!==host){host.appendChild(canvas);canvas.style.cssText=''}
 canvas.style.width=w*scale+'px';canvas.style.height=w*scale+'px';canvas.style.display='block';canvas.style.opacity=opacity;
 material.uniforms.phase.value=p;material.uniforms.direction.value=dark?1:-1;material.uniforms.kind.value=mode==='material'?0:1;material.uniforms.glint.value=Math.sin(Math.PI*p);material.uniforms.melt.value=melt;material.uniforms.unwrap.value=unwrap;material.uniforms.energy.value=energy;material.uniforms.meltClock.value=clock;material.uniforms.liquidMode.value=0;material.uniforms.collapse.value=0;
 mesh.rotation.set(.33+turn*.22,-.25+turn,-.32-turn*.11);camera.position.z=10.55;
 mesh.scale.setScalar(1+zoom);
 renderer.render(scene,camera);img.style.visibility='hidden';
 if(mode==='melt'&&flowVertex){const s=flowVertex.clone(),a=(flowUV||0)*Math.PI*2,time=clock*Math.PI*2;s.addScaledVector(new T.Vector3(Math.sin(2*a-time),Math.cos(3*a+time),Math.sin(a+time*.7)),melt*.055);s.applyMatrix4(mesh.matrixWorld).project(camera);const cr=canvas.getBoundingClientRect(),sr=document.getElementById('stage').getBoundingClientRect();flowOrigin={x:cr.left-sr.left+(s.x+1)*cr.width/2,y:cr.top-sr.top+(1-s.y)*cr.height/2};}
 return true;
 }catch{hide();return false}
}
// Render liquid and actual knot in one context with matched environment.
function drawLiquid({t,dark}){
 if(!init())return false;
 try{
 const stage=document.getElementById('stage'),sr=stage.getBoundingClientRect(),r=img.getBoundingClientRect(),w=Math.round(sr.width),h=Math.round(sr.height),kw=Math.round(r.width),kh=Math.round(r.height),kx=Math.round(r.left-sr.left),ky=Math.round(r.top-sr.top);if(w<1||h<1||kw<1)return false;
 const ratio=Math.max(1,Math.min(devicePixelRatio||1,1.65,Math.sqrt(900000/(w*h))));if(Math.abs(lastRatio-ratio)>.02){renderer.setPixelRatio(ratio);lastRatio=ratio;fullSize=''}
 const key=w+'x'+h;if(fullSize!==key){renderer.setSize(w,h,false);fullSize=key;lastW=0}
 if(canvas.parentElement!==stage)stage.appendChild(canvas);canvas.style.cssText='position:absolute;inset:0;margin:0;z-index:3;pointer-events:none;display:block;width:'+w+'px;height:'+h+'px;filter:none';
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const q=meltProgress(t),m=ease(q/.27),collapse=ease((q-.13)/.46),p=t>=.5?1:0;
 material.uniforms.phase.value=p;material.uniforms.direction.value=dark?1:-1;material.uniforms.kind.value=1;material.uniforms.glint.value=0;material.uniforms.melt.value=m;material.uniforms.unwrap.value=0;material.uniforms.energy.value=0;material.uniforms.meltClock.value=t;material.uniforms.liquidMode.value=1;material.uniforms.collapse.value=collapse;
 mesh.rotation.set(.33,-.25,-.32);mesh.scale.setScalar(1);mesh.updateMatrixWorld();camera.updateMatrixWorld();
 const bottom=new T.Vector3(0,-1.94,-10.55).applyMatrix4(camera.matrixWorld).project(camera);
 const ox=kx+kw*.5,oy=ky+(1-bottom.y)*kh*.5;
 const pool=liquid.update(t,w,h,ox,oy,kw);
 renderer.autoClear=false;renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.clear(true,true,true);
 // The rounded liquid front covers the collapsed mesh, not the reverse.
 // Once the mesh has drained completely, only the reservoir remains.
 if(q<.62){renderer.setViewport(kx,h-ky-kh,kw,kh);renderer.setScissor(kx,h-ky-kh,kw,kh);renderer.setScissorTest(true);renderer.render(scene,camera);renderer.setScissorTest(false)}
 renderer.setViewport(0,0,w,h);if(pool.pool>.001)renderer.render(liquid.scene,liquid.camera);
 renderer.autoClear=true;img.style.visibility='hidden';return true
 }catch(e){renderer.autoClear=true;renderer.setScissorTest(false);hide();return false}
}
window.themeKnot={draw,drawLiquid,hide,preload:init,getFlowOrigin:()=>flowOrigin};
const warm=()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&init())window.dispatchEvent(new Event('theme-knot-ready'))};
if('requestIdleCallback' in window)requestIdleCallback(warm,{timeout:1200});else setTimeout(warm,300)
