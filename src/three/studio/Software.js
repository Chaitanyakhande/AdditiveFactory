import * as T from 'three'
// Depth-buffered smooth rasterization. Shared by the worker and the last-resort
// Canvas path. No per-triangle Canvas paths, allocation, sorting or strokes.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
const gamma=v=>Math.round(255*clamp(v)**.455)
export function software(canvas){
 const ctx=canvas.getContext('2d',{alpha:true})
 if(!ctx)throw Error('Canvas unavailable')
 let w=0,h=0,ratio=1,image,depth
 const projections=new WeakMap(),mv=new T.Matrix4(),mp=new T.Matrix4(),normal=new T.Matrix3()
 const stride=11,wp=new T.Vector3()
 function setSize(width,height){
  width=Math.max(1,Math.round(width*ratio));height=Math.max(1,Math.round(height*ratio))
  if(width===w&&height===h)return
  canvas.width=w=width;canvas.height=h=height;image=ctx.createImageData(w,h);depth=new Float32Array(w*h)
 }
 function render(scene,cam){
  if(!image)return
  scene.updateMatrixWorld();cam.updateMatrixWorld()
  const pixels=image.data;pixels.fill(0);depth.fill(Infinity)
  const items=[]
  scene.traverseVisible(o=>{if(o.isMesh||o.isLine||o.isPoints)items.push(o)})
  // Draw opaque geometry first. Then render translucent shells from farther
  // to nearer, preserving the solid object's z-buffer.
  items.sort((a,b)=>Number(!!a.material.transparent)-Number(!!b.material.transparent))
  for(const mesh of items){
   const g=mesh.geometry,mat=mesh.material,p=g.attributes.position?.array,n=g.attributes.normal?.array,idx=g.index?.array
   if(!p||Array.isArray(mat)||!mat||mat.visible===false)continue
   const color=mat.color||new T.Color(0xb8e5f4),opacity=mat.transparent?mat.opacity:1
   if(opacity<.005)continue
   const count=p.length/3,rough=mat.roughness??.65,metal=mat.metalness??0,style=mat.userData?.materialStyle??-1
   const planes=mat.clippingPlanes||[],plane=planes[0],plane2=planes[1]
   let v=projections.get(g)
   if(!v||v.length!==count*stride){v=new Float32Array(count*stride);projections.set(g,v)}
   mv.multiplyMatrices(cam.matrixWorldInverse,mesh.matrixWorld)
   mp.multiplyMatrices(cam.projectionMatrix,mv);normal.getNormalMatrix(mv)
   const m=mp.elements,N=normal.elements,M=mv.elements,W=mesh.matrixWorld.elements
   for(let i=0,j=0,k=0;i<count;i++,j+=3,k+=stride){
    const x=p[j],y=p[j+1],z=p[j+2],cw=m[3]*x+m[7]*y+m[11]*z+m[15],inv=cw>0?1/cw:0
    v[k]=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*inv)*w*.5
    v[k+1]=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)*h*.5
    v[k+2]=(m[2]*x+m[6]*y+m[10]*z+m[14])*inv
    v[k+3]=cw>0?1:0
    let nx=n?N[0]*n[j]+N[3]*n[j+1]+N[6]*n[j+2]:0,ny=n?N[1]*n[j]+N[4]*n[j+1]+N[7]*n[j+2]:0,nz=n?N[2]*n[j]+N[5]*n[j+1]+N[8]*n[j+2]:1
    const r=1/(Math.hypot(nx,ny,nz)||1);nx*=r;ny*=r;nz*=r
    const key=clamp(-.38*nx+.72*ny+.58*nz),fill=clamp(.78*nx+.26*ny+.57*nz)
    const rim=clamp(.28+.66*ny-.69*nz)
    const spec=clamp(-.20*nx+.32*ny+.926*nz)**(8+38*(1-rough))
    const light=mat.isMeshBasicMaterial||!n?.length?1:.26+.57*key+.23*fill+.20*rim
    const shine=spec*(.10+.32*(1-rough)+.15*metal)
    v[k+4]=gamma(color.r*light+shine+(mat.emissive?.r||0)*.5)
    v[k+5]=gamma(color.g*light+shine+(mat.emissive?.g||0)*.5)
    v[k+6]=gamma(color.b*light+shine+(mat.emissive?.b||0)*.5)
    const wx=W[0]*x+W[4]*y+W[8]*z+W[12],wy=W[1]*x+W[5]*y+W[9]*z+W[13],wz=W[2]*x+W[6]*y+W[10]*z+W[14]
    v[k+7]=plane?plane.normal.x*wx+plane.normal.y*wy+plane.normal.z*wz+plane.constant:1
    v[k+8]=plane2?plane2.normal.x*wx+plane2.normal.y*wy+plane2.normal.z*wz+plane2.constant:1
    v[k+9]=wy;v[k+10]=Math.abs(ny)
   }
   const blend=(pixel,z,r,g,b,alpha=opacity,write=true)=>{
    if(pixel<0||pixel>=depth.length||z>depth[pixel]+.000001)return
    if(write&&alpha>.96)depth[pixel]=z
    const k=pixel*4
    if(alpha>=.999||pixels[k+3]===0){pixels[k]=r;pixels[k+1]=g;pixels[k+2]=b;pixels[k+3]=alpha*255}
    else{const a=pixels[k+3]/255,aa=alpha+a*(1-alpha);pixels[k]=(r*alpha+pixels[k]*a*(1-alpha))/aa;pixels[k+1]=(g*alpha+pixels[k+1]*a*(1-alpha))/aa;pixels[k+2]=(b*alpha+pixels[k+2]*a*(1-alpha))/aa;pixels[k+3]=255*aa}
   }
   const limit=idx?idx.length:count
   if(!mesh.isMesh){
    const point=(x,y,z,r,g,b)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<w&&y>=0&&y<h)blend(y*w+x,z,r,g,b,opacity,false)}
    if(mesh.isPoints){for(let i=0;i<limit;i++){const a=(idx?idx[i]:i)*stride;if(v[a+3]&&v[a+7]>=0&&v[a+8]>=0)point(v[a],v[a+1],v[a+2],v[a+4],v[a+5],v[a+6])}}
    else for(let i=0;i+1<limit;i+=mesh.isLineSegments?2:1){const a=(idx?idx[i]:i)*stride,b=(idx?idx[i+1]:i+1)*stride,dx=v[b]-v[a],dy=v[b+1]-v[a+1],steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));if(!v[a+3]||!v[b+3])continue;for(let j=0;j<=steps;j++){const t=j/steps;point(v[a]+dx*t,v[a+1]+dy*t,v[a+2]+(v[b+2]-v[a+2])*t,v[a+4],v[a+5],v[a+6])}}
    continue
   }
   // Never skip individual triangles: this creates holes in otherwise valid solids.
   for(let i=0;i+2<limit;i+=3){
    const a=(idx?idx[i]:i)*stride,b=(idx?idx[i+1]:i+1)*stride,c=(idx?idx[i+2]:i+2)*stride
    if(!v[a+3]||!v[b+3]||!v[c+3]||v[a+7]<0&&v[b+7]<0&&v[c+7]<0||v[a+8]<0&&v[b+8]<0&&v[c+8]<0)continue
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1]
    const dx1=bx-ax,dy1=by-ay,dx2=cx-ax,dy2=cy-ay,area=dx1*dy2-dx2*dy1
    if(Math.abs(area)<.0001||area>0&&mat.side===T.FrontSide||area<0&&mat.side===T.BackSide)continue
    const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),maxX=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5))
    const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),maxY=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5))
    if(minX>maxX||minY>maxY)continue
    const inv=1/area,wx1=dy2*inv,wy1=-dx2*inv,wx2=-dy1*inv,wy2=dx1*inv,za=v[a+2],zb=v[b+2]-za,zc=v[c+2]-za
    const fade=style===2?1-smooth(.3,1.8,Math.abs((v[b+9]-v[a+9])*wx1+(v[c+9]-v[a+9])*wx2)*205+Math.abs((v[b+9]-v[a+9])*wy1+(v[c+9]-v[a+9])*wy2)*205):0
    const ga=mat.wireframe?Math.hypot(wx1+wx2,wy1+wy2):0,gb=mat.wireframe?Math.hypot(wx1,wy1):0,gc=mat.wireframe?Math.hypot(wx2,wy2):0
    const wireFade=mat.wireframe?1-.78*smooth(.18,1.1,Math.max(ga,gb,gc)):0
    for(let y=minY;y<=maxY;y++){
     let u=(minX+.5-ax)*wx1+(y+.5-ay)*wy1,t=(minX+.5-ax)*wx2+(y+.5-ay)*wy2,pixel=y*w+minX
     for(let x=minX;x<=maxX;x++,pixel++,u+=wx1,t+=wx2){
      const s=1-u-t;if(s<0||u<0||t<0)continue
      const z=za+u*zb+t*zc;if(z>=depth[pixel])continue
      if(plane&&s*v[a+7]+u*v[b+7]+t*v[c+7]<0||plane2&&s*v[a+8]+u*v[b+8]+t*v[c+8]<0)continue
      if(mat.wireframe){
       const dist=Math.min(s/Math.max(ga,1e-8),u/Math.max(gb,1e-8),t/Math.max(gc,1e-8))
       const line=(1-smooth(.12,1.12,dist))*wireFade
       const shade=(s*v[a+5]+u*v[b+5]+t*v[c+5])/255
       blend(pixel,z,10+shade*28+line*78,24+shade*62+line*144,38+shade*80+line*153,opacity);continue
      }
      let texture=1
      if(style===0)texture=.976+((x*17+y*31)%13)*.0035
      if(style===2&&fade>0)texture=1-.055*fade*(.5+.5*Math.cos((s*v[a+9]+u*v[b+9]+t*v[c+9])*205))
      blend(pixel,z,(s*v[a+4]+u*v[b+4]+t*v[c+4])*texture,(s*v[a+5]+u*v[b+5]+t*v[c+5])*texture,(s*v[a+6]+u*v[b+6]+t*v[c+6])*texture,opacity)
     }
    }
   }
  }
  // Silhouette antialiasing without outlining overlapping triangles.
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=y*w+x,k=i*4
   const a=depth[i-1]!==Infinity,b=depth[i+1]!==Infinity,c=depth[i-w]!==Infinity,d=depth[i+w]!==Infinity,hits=a+b+c+d
   if(depth[i]!==Infinity&&pixels[k+3]===255&&hits<4)pixels[k+3]=255-(4-hits)*27
   else if(depth[i]===Infinity&&pixels[k+3]===0&&hits){const j=(a?i-1:b?i+1:c?i-w:i+w)*4;pixels[k]=pixels[j];pixels[k+1]=pixels[j+1];pixels[k+2]=pixels[j+2];pixels[k+3]=hits*27}
  }
  ctx.putImageData(image,0,0)
 }
 return {render,setPixelRatio(v){ratio=v},setSize,dispose(){image=null;depth=null},pixels(){return image?.data}}
}
