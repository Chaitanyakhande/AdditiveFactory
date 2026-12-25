// Shared object-space contact shading for both the WebGL and software paths.
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const occlusion=new WeakMap()
 // Bake proximity shadowing between the interwoven strands, not against
 // the background. The full mesh is static in object space.
export function bakeKnotOcclusion(g){
  const p=g.attributes.position.array,n=g.attributes.normal.array,uv=g.attributes.uv.array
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
