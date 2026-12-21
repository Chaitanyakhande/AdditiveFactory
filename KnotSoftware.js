import * as T from 'three'

// Lightweight depth-buffered CPU rasterizer for the knot when WebGL2 is
// unavailable. It keeps the same mesh, timeline, camera and viewing controls.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const fract=x=>x-Math.floor(x)
const TAU=2*Math.PI
export function knotSoftware(canvas){
 const ctx=canvas.getContext('2d',{alpha:true})
 if(!ctx)throw Error('Canvas 2D unavailable')
 let image=null,depth=null,w=0,h=0
 const projected=new WeakMap(),occlusion=new WeakMap(),mv=new T.Matrix4(),mp=new T.Matrix4(),normal=new T.Matrix3()
 const stride=13
 // Bake proximity shadowing between the interwoven strands, not against
 // the background. The full mesh is static in object space.
 function ambient(g,p,n,uv){
  if(occlusion.has(g))return occlusion.get(g)
  const count=p.length/3
  const segments=g.parameters?.tubularSegments,radial=g.parameters?.radialSegments
  if(!segments||!radial||count!==(segments+1)*(radial+1)||!g.index)return null
  const centers=new Float32Array(segments*3)
  for(let i=0;i<segments;i++)for(let j=0;j<radial;j++)for(let k=0;k<3;k++)centers[i*3+k]+=p[(i*(radial+1)+j)*3+k]/radial
  const values=new Float32Array(count)
  for(let i=0;i<count;i++){
   const j=i*3,u=uv[i*2],x=p[j],y=p[j+1],z=p[j+2]
   let shadow=0
   for(let k=0;k<segments;k+=Math.max(2,Math.round(segments/96))){
    const d=Math.abs(k/segments-u);if(Math.min(d,1-d)<.095)continue
    const a=centers[k*3]-x,b=centers[k*3+1]-y,c=centers[k*3+2]-z,ds=a*a+b*b+c*c
    if(ds>1.65)continue
    const dist=Math.sqrt(ds),facing=Math.max(0,(a*n[j]+b*n[j+1]+c*n[j+2])/Math.max(.01,dist))
    shadow=Math.max(shadow,facing*(1-smooth(.48,1.28,dist)))
   }
   values[i]=1-.45*shadow
  }
  occlusion.set(g,values);return values
 }
 function setSize(width,height){
  w=canvas.width=Math.max(1,Math.round(width));h=canvas.height=Math.max(1,Math.round(height))
  image=ctx.createImageData(w,h);depth=new Float32Array(w*h)
 }
 function render(scene,cam){
  if(!image||!w||!h)return
  scene.updateMatrixWorld();cam.updateMatrixWorld()
  const pixels=image.data;pixels.fill(0);depth.fill(Infinity)
  scene.traverseVisible(mesh=>{
   if(!mesh.isMesh)return
   const g=mesh.geometry,p=g.attributes.position?.array,n=g.attributes.normal?.array,uv=g.attributes.uv?.array,cut=g.attributes.cutFace?.array
   if(!p||!n||!uv)return
   const uniforms=mesh.material.uniforms
   const scan=uniforms.scan.value,glow=uniforms.edgeGlow.value,layer=uniforms.layer.value,flow=uniforms.flowPhase.value,flowAmount=uniforms.flowAmount.value,cadScan=uniforms.cadScan.value
   const fullMetal=scan>=1.014,fullCad=scan<=-.014
   const metal=!fullCad,blue=!fullMetal
   const count=p.length/3,ao=ambient(g,p,n,uv)
   let v=projected.get(g)
   if(!v||v.length!==count*stride){v=new Float32Array(count*stride);projected.set(g,v)}
   mv.multiplyMatrices(cam.matrixWorldInverse,mesh.matrixWorld);mp.multiplyMatrices(cam.projectionMatrix,mv);normal.getNormalMatrix(mv)
   const m=mp.elements,N=normal.elements,M=mv.elements
   // Cache projection, interpolated light and material colour at every vertex.
   for(let i=0,j=0,k=0,l=0;i<count;i++,j+=3,k+=2,l+=stride){
    const x=p[j],y=p[j+1],z=p[j+2],u=uv[k],vv=uv[k+1]
    const cw=m[3]*x+m[7]*y+m[11]*z+m[15],inv=cw>0?1/cw:0
    v[l]=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*inv)*w*.5
    v[l+1]=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)*h*.5
    v[l+2]=(m[2]*x+m[6]*y+m[10]*z+m[14])*inv
    v[l+3]=u;v[l+4]=vv;v[l+5]=y;v[l+12]=cw>0?1:0
    const nx0=n[j],ny0=n[j+1],nz0=n[j+2]
    let nx=N[0]*nx0+N[3]*ny0+N[6]*nz0,ny=N[1]*nx0+N[4]*ny0+N[7]*nz0,nz=N[2]*nx0+N[5]*ny0+N[8]*nz0
    const wave=TAU*(u-flow)
    if(flowAmount>.001){nx+=.035*Math.cos(wave+.55*Math.sin(vv*TAU))*flowAmount;ny+=.022*Math.sin(wave)*flowAmount}
    const el=1/(Math.hypot(nx,ny,nz)||1);nx*=el;ny*=el;nz*=el
    const a=nx*-.447+ny*.727+nz*.522,b=nx*.835-ny*.193+nz*.514
    const vx=-(M[0]*x+M[4]*y+M[8]*z+M[12]),vy=-(M[1]*x+M[5]*y+M[9]*z+M[13]),vz=-(M[2]*x+M[6]*y+M[10]*z+M[14])
    const invV=1/Math.hypot(vx,vy,vz),facing=clamp((nx*vx+ny*vy+nz*vz)*invV),rim=(1-facing)**2
    const occ=ao?.[i]??1
    const broad=clamp(.18+.57*smooth(-.62,.9,a)+.24*smooth(-.3,.9,b))
    if(metal){
     // Studio softboxes reflected in the surface, with a narrow,
     // elongated key highlight and a broad contrasting fill.
     const rx=2*facing*nx-vx*invV,ry=2*facing*ny-vy*invV,rz=2*facing*nz-vz*invV
     const key=smooth(.15,.83,-.47*rx+.72*ry+.51*rz)*Math.exp(-4.4*(rx+.43)**2)
     const strip=Math.max(0,-.36*rx+.78*ry+.51*rz)**12
     const fill=smooth(.25,.95,.82*rx-.18*ry+.54*rz)
     const bounce=smooth(.2,.95,-ry)*.12
     const silver=(.055+.37*broad+.38*key+.31*strip+.22*fill+bounce+.12*rim)*occ
     let mr=silver*.93,mg=silver*.98+.014,mb=silver*1.02+.028
     if(flowAmount>.001){const ribbon=(.5+.5*Math.cos(wave+.24*Math.sin(vv*TAU)))**7,sweep=ribbon*(.4+.6*Math.max(0,nz)),fill=(.5-.5*Math.cos(wave))**4,dim=1-flowAmount*.075*(1-ribbon)*(1-fill);mr=(mr+flowAmount*(.105*sweep+.016*fill*rim))*dim;mg=(mg+flowAmount*(.13*sweep+.062*fill*rim))*dim;mb=(mb+flowAmount*(.15*sweep+.08*fill*rim))*dim}
     if(cut?.[i]){const blend=layer*.66;mr=mr*(1-blend)+(.05+.11*broad)*blend;mg=mg*(1-blend)+(.135+.185*broad)*blend;mb=mb*(1-blend)+(.17+.2*broad)*blend}
     v[l+6]=mr;v[l+7]=mg;v[l+8]=mb
    }
    if(blue){
     const pulse=cadScan>.001?cadScan*Math.exp(-24*Math.abs(fract(u-flow+.5)-.5)):0
     v[l+9]=.018+.037*broad+.015*rim+.015*pulse
     v[l+10]=.065+.185*broad+.085*rim+.084*pulse
     v[l+11]=.092+.248*broad+.11*rim+.108*pulse
    }
   }
   const idx=g.index?.array,limit=idx?idx.length:count
   for(let i=0;i+2<limit;i+=3){
    const ai=(idx?idx[i]:i)*stride,bi=(idx?idx[i+1]:i+1)*stride,ci=(idx?idx[i+2]:i+2)*stride
    if(!v[ai+12]||!v[bi+12]||!v[ci+12])continue
    const ax=v[ai],ay=v[ai+1],bx=v[bi],by=v[bi+1],cx=v[ci],cy=v[ci+1]
    const dx1=bx-ax,dy1=by-ay,dx2=cx-ax,dy2=cy-ay,area=dx1*dy2-dx2*dy1
    if(area>=-.0001)continue
    const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),maxX=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5))
    const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),maxY=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5))
    if(minX>maxX||minY>maxY)continue
    const inv=1/area,wx1=dy2*inv,wy1=-dx2*inv,wx2=-dy1*inv,wy2=dx1*inv
    const du1=v[bi+3]-v[ai+3],du2=v[ci+3]-v[ai+3],dv1=v[bi+4]-v[ai+4],dv2=v[ci+4]-v[ai+4]
    const uh=(Math.abs(du1*wx1+du2*wx2)+Math.abs(du1*wy1+du2*wy2))*72
    const vh=(Math.abs(dv1*wx1+dv2*wx2)+Math.abs(dv1*wy1+dv2*wy2))*14
    const uWidth=Math.max(.001,uh),vWidth=Math.max(.001,vh)
    const uFade=1-smooth(.48,1.05,uh),vFade=1-smooth(.48,1.05,vh)
    const hp1=v[bi+5]-v[ai+5],hp2=v[ci+5]-v[ai+5]
    const textureWidth=(Math.abs(hp1*wx1+hp2*wx2)+Math.abs(hp1*wy1+hp2*wy2))*34
    const textureFade=1-smooth(.22,.67,textureWidth)
    const za=v[ai+2],zb=v[bi+2]-za,zc=v[ci+2]-za
    for(let yy=minY;yy<=maxY;yy++){
     let wb=(minX+.5-ax)*wx1+(yy+.5-ay)*wy1,wc=(minX+.5-ax)*wx2+(yy+.5-ay)*wy2
     let pixel=yy*w+minX
     for(let xx=minX;xx<=maxX;xx++,pixel++,wb+=wx1,wc+=wx2){
      const wa=1-wb-wc
      if(wb<0||wc<0||wa<0)continue
      const z=za+wb*zb+wc*zc;if(z>=depth[pixel])continue
      depth[pixel]=z
      const u=v[ai+3]+wb*du1+wc*du2
      let amount=fullMetal?1:fullCad?0:0,distance=2
      if(!fullMetal&&!fullCad||glow>.001){distance=clamp(u)-scan;amount=1-smooth(-.009,.009,distance)}
      let r=0,gg=0,b=0
      if(amount<.999){
       const vv=v[ai+4]+wb*dv1+wc*dv2
       const ug=(1-smooth(.06,.85,Math.abs(fract(u*72+.5)-.5)/uWidth))*uFade
       const vg=(1-smooth(.06,.85,Math.abs(fract(vv*14+.5)-.5)/vWidth))*vFade
       const grid=Math.max(ug,vg),q=1-amount
       r=(wa*v[ai+9]+wb*v[bi+9]+wc*v[ci+9]+grid*.16)*q
       gg=(wa*v[ai+10]+wb*v[bi+10]+wc*v[ci+10]+grid*.52)*q
       b=(wa*v[ai+11]+wb*v[bi+11]+wc*v[ci+11]+grid*.66)*q
      }
      if(amount>.001){
       const hVal=(v[ai+5]+wb*hp1+wc*hp2)*34
       const groove=1-2*Math.abs(fract(hVal)-.5)
       const texture=groove*groove*(3-2*groove)*textureFade*(.039+.027*layer)
       const ridge=0
       r+=(wa*v[ai+6]+wb*v[bi+6]+wc*v[ci+6]-texture+ridge)*amount
       gg+=(wa*v[ai+7]+wb*v[bi+7]+wc*v[ci+7]-texture+ridge)*amount
       b+=(wa*v[ai+8]+wb*v[bi+8]+wc*v[ci+8]-texture+ridge)*amount
      }
      if(glow>.001){const edge=glow*(1-smooth(.004,.014,Math.abs(distance))),halo=glow*Math.exp(-48*Math.abs(distance));r=(r+.025*halo)*(1-edge)+.72*edge;gg=(gg+.43*halo)*(1-edge)+edge;b=(b+.60*halo)*(1-edge)+edge}
      const out=pixel*4;pixels[out]=r*255;pixels[out+1]=gg*255;pixels[out+2]=b*255;pixels[out+3]=255
     }
    }
   }
  })
  // Edge-only coverage filtering; never blur the grid or surface texture.
  for(let yy=1;yy<h-1;yy++)for(let xx=1;xx<w-1;xx++){
   const i=yy*w+xx
   const a=depth[i-1]!==Infinity,b=depth[i+1]!==Infinity,c=depth[i-w]!==Infinity,d=depth[i+w]!==Infinity
   const hits=a+b+c+d
   if(depth[i]!==Infinity){if(hits<4)pixels[i*4+3]=255-(4-hits)*29}
   else if(hits){
    const j=(a?i-1:b?i+1:c?i-w:i+w)*4,k=i*4
    pixels[k]=pixels[j];pixels[k+1]=pixels[j+1];pixels[k+2]=pixels[j+2];pixels[k+3]=hits*29
   }
  }
  ctx.putImageData(image,0,0)
 }
 return {render,setSize,dispose(){image=null;depth=null}}
}
