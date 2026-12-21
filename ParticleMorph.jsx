import React,{useEffect,useRef} from 'react'
import * as T from 'three'
import {createKnot} from './KnotGeometry'
import './particle-morph.css'

const clamp=n=>Math.min(1,Math.max(0,n))
const smooth=n=>{n=clamp(n);return n*n*(3-2*n)}
const mix=(a,b,t)=>a+(b-a)*t
const hash=i=>{let n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n)}
const pageBox=el=>{const r=el.getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,w:r.width,h:r.height}}

// Sample the rendered glyphs, including wrapping and original letter spacing.
function textPoints(el,step){
 const box=pageBox(el),canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.ceil(box.w));canvas.height=Math.max(1,Math.ceil(box.h))
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),style=getComputedStyle(el)
 if(!ctx)return []
 ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
 ctx.fillStyle='#fff';ctx.textBaseline='alphabetic'
 const metrics=ctx.measureText('Mg'),a=metrics.fontBoundingBoxAscent||parseFloat(style.fontSize)*.8,b=metrics.fontBoundingBoxDescent||parseFloat(style.fontSize)*.2
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange()
 while(walker.nextNode()){
  const node=walker.currentNode
  for(let i=0;i<node.length;i++){
   range.setStart(node,i);range.setEnd(node,i+1)
   const r=range.getBoundingClientRect(),x=r.left+scrollX-box.x,y=r.top+scrollY-box.y+(r.height-a-b)/2+a
   ctx.fillText(node.data[i],x,y)
  }
 }
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,result=[]
 for(let y=1;y<canvas.height;y+=step)for(let x=1;x<canvas.width;x+=step)if(pixels[(y*canvas.width+x)*4+3]>105)result.push([x+box.x,y+box.y])
 return result
}
function outlines(elements,step){
 const result=[]
 for(const el of elements){
  const {x,y,w,h}=pageBox(el),r=8
  for(let a=r;a<w-r;a+=step){result.push([x+a,y],[x+a,y+h])}
  for(let a=r;a<h-r;a+=step){result.push([x,y+a],[x+w,y+a])}
  for(let corner=0;corner<4;corner++)for(let j=0;j<=4;j++){
   const ang=corner*Math.PI/2+j*Math.PI/8,cx=corner===0||corner===3?x+w-r:x+r,cy=corner<2?y+h-r:y+r
   result.push([cx+Math.cos(ang)*r,cy+Math.sin(ang)*r])
  }
 }
 return result
}
const vertex=`
 attribute vec2 target;attribute float along,seed,kind;attribute vec3 surfaceNormal;
 uniform mat4 knotMatrix;uniform vec4 knotBox;uniform vec2 resolution;
 uniform float scrollY,release,headProgress,uiProgress,headWindow,uiWindow,time,dpr,headFade,uiFade;
 varying vec3 vColor;varying float vAlpha;
 void main(){
  vec4 clip=knotMatrix*vec4(position,1.);
  vec2 from=knotBox.xy+(clip.xy/clip.w*vec2(.5,-.5)+.5)*knotBox.zw;
  float clock=mix(headProgress,uiProgress,kind),travelWindow=mix(headWindow,uiWindow,kind);
  float delay=along*travelWindow*.86;
  float p=clamp((clock-delay)/max(.08,.89-delay),0.,1.);
  float t=p*p*(3.-2.*p),wave=sin(t*3.14159265);
  vec2 center=knotBox.xy+knotBox.zw*.5;
  vec2 c1=vec2(mix(from.x,center.x,.79)+sin(seed*6.28)*32.,from.y+max(60.,(target.y-from.y)*.30));
  vec2 c2=vec2(target.x+min(resolution.x*.17,150.)*(.3+seed),target.y-max(50.,(target.y-from.y)*.22));
  float s=1.-t;
  vec2 pos=s*s*s*from+3.*s*s*t*c1+3.*s*t*t*c2+t*t*t*target;
  pos+=wave*vec2(sin(t*8.+seed*13.+time*.65)*22.,cos(t*6.+seed*17.+time*.6)*15.);
  pos.y-=scrollY;
  gl_Position=vec4(pos.x/resolution.x*2.-1.,1.-pos.y/resolution.y*2.,0.,1.);
  float shade=.45+.55*abs(dot(normalize(surfaceNormal),normalize(vec3(-.5,.7,1.))));
  vec3 metal=mix(vec3(.16,.26,.33),vec3(.55,.70,.76),shade);
  vec3 cyan=mix(vec3(.025,.38,.54),vec3(.02,.69,.88),seed);
  vColor=mix(mix(metal,cyan,smoothstep(.02,.42,p)),vec3(.055,.16,.24),smoothstep(.72,1.,p)*(1.-kind*.82));
  float arrived=mix(headFade,uiFade,kind);
  vAlpha=smoothstep(along-.07,along+.035,release)*(1.-arrived);
  gl_PointSize=dpr*mix(1.65+seed*1.65,2.1, smoothstep(.65,1.,p));
 }`
const fragment=`
 varying vec3 vColor;varying float vAlpha;
 void main(){float d=length(gl_PointCoord-.5);float alpha=(1.-smoothstep(.32,.5,d))*vAlpha;if(alpha<.012)discard;gl_FragColor=vec4(vColor,alpha);}
`

export default function ParticleMorph(){
 const host=useRef()
 useEffect(()=>{
  const main=host.current?.closest('main'),knot=main?.querySelector('.heroModel'),hero=main?.querySelector('.hero'),services=main?.querySelector('#services'),heading=services?.querySelector('h2'),choices=services?.querySelector('.explorerChoices')
  if(!knot||!hero||!services||!heading||!choices)return
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let frame=0,layout=null,last=0,disposed=false,renderer,ctx,canvas,scene,cam,points,geometry,material,count=0,source,target,along,seeds,kinds,normals,ready=false
  let focusOverride=false,forceCPU=false
  const matrix=new T.Matrix4(),fallbackCam=new T.PerspectiveCamera(32,1,.1,50),fallbackGroup=new T.Object3D(),pv=new T.Vector3()
  function createCanvas(){const c=document.createElement('canvas');c.className='particleSurface';c.setAttribute('aria-hidden','true');host.current.appendChild(c);return c}
  function releaseResources(){
   canvas?.removeEventListener('webglcontextlost',contextLost);geometry?.dispose();material?.dispose();renderer?.dispose();renderer?.forceContextLoss();canvas?.remove()
   geometry=material=renderer=canvas=ctx=null;ready=false
  }
  function init(){
   if(ready||disposed||reduced.matches)return
   canvas=createCanvas()
   try{
    if(forceCPU)throw Error('fallback');
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true})
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    if(ext&&/swiftshader|llvmpipe|software renderer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)))throw Error('software GPU')
   }catch{renderer?.dispose();renderer?.forceContextLoss();renderer=null;canvas.remove();canvas=createCanvas();ctx=canvas.getContext('2d')}
   if(!renderer&&!ctx){canvas.remove();return}
   canvas.addEventListener('webglcontextlost',contextLost,{once:true})
   // A bounded two-dimensional fallback uses the same projected path.
   count=renderer?(innerWidth<700?4200:9000):(innerWidth<700?1100:1800)
   geometry=new T.BufferGeometry()
   source=new Float32Array(count*3);normals=new Float32Array(count*3);target=new Float32Array(count*2)
   along=new Float32Array(count);seeds=new Float32Array(count);kinds=new Float32Array(count)
   const g=createKnot(180,48),pos=g.attributes.position,nor=g.attributes.normal,uv=g.attributes.uv
   for(let i=0;i<count;i++){
    const j=Math.floor(hash(i+1)*pos.count)
    source.set([pos.getX(j),pos.getY(j),pos.getZ(j)],i*3);normals.set([nor.getX(j),nor.getY(j),nor.getZ(j)],i*3)
    along[i]=uv.getX(j);seeds[i]=hash(i+count);kinds[i]=i%5===0?1:0
   }
   g.dispose()
   if(renderer){
    geometry.setAttribute('position',new T.BufferAttribute(source,3));geometry.setAttribute('surfaceNormal',new T.BufferAttribute(normals,3))
    for(const [key,arr,size] of [['target',target,2],['along',along,1],['seed',seeds,1],['kind',kinds,1]])geometry.setAttribute(key,new T.BufferAttribute(arr,size))
    material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:false,depthWrite:false,uniforms:{
     knotMatrix:{value:matrix},knotBox:{value:new T.Vector4()},resolution:{value:new T.Vector2()},scrollY:{value:0},release:{value:0},headProgress:{value:0},uiProgress:{value:0},headWindow:{value:0},uiWindow:{value:0},time:{value:0},dpr:{value:1},headFade:{value:0},uiFade:{value:0}
    }})
    scene=new T.Scene();cam=new T.Camera();points=new T.Points(geometry,material);points.frustumCulled=false;scene.add(points)
   }
   ready=true
   if(layout)assignTargets()
  }
  function assignTargets(){
   if(!ready||!layout)return
   const glyphs=layout.glyphs,borders=layout.borders
   for(let i=0;i<count;i++){
    const collection=kinds[i]&&borders.length?borders:glyphs
    const pt=collection[Math.floor(hash(i*3+42)*collection.length)]||[layout.title.x,layout.title.y]
    target[i*2]=pt[0];target[i*2+1]=pt[1]
   }
   if(renderer)geometry.attributes.target.needsUpdate=true
   const dpr=Math.min(devicePixelRatio||1,renderer?1.65:1.25,Math.sqrt(2200000/(layout.w*layout.h)))
   layout.dpr=dpr
   if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(layout.w,layout.h,false);material.uniforms.resolution.value.set(layout.w,layout.h);material.uniforms.dpr.value=dpr}
   else{canvas.width=Math.ceil(layout.w*dpr);canvas.height=Math.ceil(layout.h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  }
  function measure(){
   if(disposed)return
   const w=innerWidth,h=innerHeight,k=pageBox(knot),title=pageBox(heading),ui=pageBox(choices)
   if(!k.w||!h||!title.w)return
   const start=Math.max(25,k.y+k.h*.48-h*.70)
   const headEnd=Math.max(start+180,title.y-h*.33)
   const releaseEnd=Math.min(start+(headEnd-start)*.70,Math.max(start+110,k.y+k.h-h*.13))
   const uiEnd=Math.max(headEnd+80,ui.y-h*.28)
   layout={w,h,k,title,start,releaseEnd,headEnd,uiEnd,glyphs:textPoints(heading,w<700?2:3),borders:outlines([...choices.querySelectorAll('button')].slice(0,w<700?2:3),5),dpr:1}
   fallbackCam.aspect=k.w/k.h;fallbackCam.position.z=k.w<=480?10.25:11.2;fallbackCam.updateProjectionMatrix();fallbackCam.updateMatrixWorld(true)
   fallbackGroup.rotation.set(.33,-.25,-.32);fallbackGroup.updateMatrixWorld(true)
   if(ready)assignTargets()
   schedule()
  }
  function restore(){
   knot.removeAttribute('data-particle-release');hero.style.removeProperty('--particle-knot-opacity');hero.style.removeProperty('--particle-mesh-opacity')
   services.style.removeProperty('--particle-heading-opacity');services.style.removeProperty('--particle-ui-opacity')
   if(canvas)canvas.style.visibility='hidden'
  }
  function contextLost(e){e.preventDefault();forceCPU=true;restore();releaseResources();schedule()}
  function fallbackDraw(now,rel,hp,up,hf,uf,hw,uw){
   const {w,h,k}=layout
   ctx.clearRect(0,0,w,h)
   for(let i=0;i<count;i++){
    const seed=seeds[i],kind=kinds[i],alpha=smooth((rel-along[i]+.07)/.105)*(1-(kind?uf:hf));if(alpha<.012)continue
    pv.fromArray(source,i*3).applyMatrix4(matrix)
    const ax=k.x+(pv.x*.5+.5)*k.w,ay=k.y+(-pv.y*.5+.5)*k.h,bx=target[i*2],by=target[i*2+1]
    const delay=along[i]*(kind?uw:hw)*.86,p=clamp(((kind?up:hp)-delay)/Math.max(.08,.89-delay)),t=smooth(p),s=1-t,wave=Math.sin(t*Math.PI)
    const c1x=mix(ax,k.x+k.w*.5,.79)+Math.sin(seed*6.28)*32,c1y=ay+Math.max(60,(by-ay)*.30),c2x=bx+Math.min(w*.17,150)*(.3+seed),c2y=by-Math.max(50,(by-ay)*.22)
    const x=s*s*s*ax+3*s*s*t*c1x+3*s*t*t*c2x+t*t*t*bx+wave*Math.sin(t*8+seed*13+now*.00065)*22
    const y=s*s*s*ay+3*s*s*t*c1y+3*s*t*t*c2y+t*t*t*by+wave*Math.cos(t*6+seed*17+now*.0006)*15-scrollY
    if(x<0||x>w||y<0||y>h)continue
    ctx.globalAlpha=alpha;ctx.fillStyle=p>.76&&!kind?'#18384b':p>.12?(seed>.55?'#0baed9':'#197c9c'):'#7896a5'
    const size=1.5+seed*1.2;ctx.fillRect(x-size*.5,y-size*.5,size,size)
   }
   ctx.globalAlpha=1
  }
  function draw(now){
   frame=0
   if(disposed||!layout||document.hidden||reduced.matches||document.documentElement.classList.contains('af-printing')){restore();return}
   const {start,releaseEnd,headEnd,uiEnd,k,w,h}=layout,y=scrollY
   if(focusOverride&&y<start)focusOverride=false
   if(y<=start||y>=uiEnd||focusOverride){restore();if(ready&&y>uiEnd+h)releaseResources();return}
   if(!ready)init()
   if(!ready){restore();return}
   if(!renderer&&last&&now-last<27){schedule();return}last=now
   const release=clamp((y-start)/(releaseEnd-start)),hp=clamp((y-start)/(headEnd-start)),up=clamp((y-start)/(uiEnd-start))
   const hf=smooth((hp-.89)/.11),uf=smooth((up-.89)/.11),hw=(releaseEnd-start)/(headEnd-start),uw=(releaseEnd-start)/(uiEnd-start)
   const pose=knot.afKnotPose
   const precise=!!(pose?.settled&&pose.mode!==1&&knot.dataset.renderer==='webgl')
   if(pose?.matrix)matrix.copy(pose.matrix)
   else matrix.multiplyMatrices(fallbackCam.projectionMatrix,fallbackCam.matrixWorldInverse).multiply(fallbackGroup.matrixWorld)
   knot.dataset.particleRelease=precise?String(release):'0'
   hero.style.setProperty('--particle-knot-opacity',String(1-smooth(release)))
   hero.style.setProperty('--particle-mesh-opacity',precise?'1':String(1-smooth(release)))
   // Never replace the DOM text or block its pointer/focus handling.
   services.style.setProperty('--particle-heading-opacity',String(.04+.96*hf))
   services.style.setProperty('--particle-ui-opacity',String(.16+.84*uf))
   canvas.style.visibility='visible'
   if(renderer){
    const u=material.uniforms;u.knotBox.value.set(k.x,k.y,k.w,k.h);u.scrollY.value=y;u.release.value=release;u.headProgress.value=hp;u.uiProgress.value=up;u.headWindow.value=hw;u.uiWindow.value=uw;u.time.value=now*.001;u.headFade.value=hf;u.uiFade.value=uf
    renderer.render(scene,cam)
   }else fallbackDraw(now,release,hp,up,hf,uf,hw,uw)
   schedule()
  }
  function schedule(){if(!frame&&!disposed&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(now=>{try{draw(now)}catch{frame=0;restore();releaseResources();forceCPU=true}})}
  function onFocus(){focusOverride=true;restore()}
  function onMotion(){if(reduced.matches){restore();releaseResources();cancelAnimationFrame(frame);frame=0}else measure()}
  function onVisibility(){if(document.hidden){cancelAnimationFrame(frame);frame=0;restore()}else schedule()}
  const resize=new ResizeObserver(measure);resize.observe(hero);resize.observe(heading);resize.observe(choices)
  window.addEventListener('resize',measure,{passive:true});window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('afprintend',measure)
  services.addEventListener('focusin',onFocus);document.addEventListener('visibilitychange',onVisibility);reduced.addEventListener('change',onMotion)
  document.fonts?.ready.then(()=>{if(!disposed)measure()})
  measure()
  return()=>{disposed=true;cancelAnimationFrame(frame);restore();hero.style.removeProperty('--particle-mesh-opacity');resize.disconnect();releaseResources();window.removeEventListener('resize',measure);window.removeEventListener('scroll',schedule);window.removeEventListener('afprintend',measure);services.removeEventListener('focusin',onFocus);document.removeEventListener('visibilitychange',onVisibility);reduced.removeEventListener('change',onMotion)}
 },[])
 return <div ref={host} className="particleMorphHost" aria-hidden="true"/>
}
