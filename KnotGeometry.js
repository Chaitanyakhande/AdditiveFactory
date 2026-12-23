import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
export const SEGMENTS=384,RADIAL=64
export const smooth=(a,b,t)=>{const v=T.MathUtils.clamp((t-a)/(b-a),0,1);return v*v*(3-2*v)}
export function createKnot(segments=SEGMENTS,radial=RADIAL){const g=new T.TorusKnotGeometry(1.26,.56,segments,radial,2,3);g.center();return g}
// Two open strands feed in from opposite edges along spatial guides, then
// advance through complementary portions of the original torus knot.
export const FORM_END=4.8
export function rangesFor(source){
 const segments=source.parameters.tubularSegments
 const a=Math.round(segments*3/192),b=Math.round(segments*72/192)
 return [{start:b,end:segments+a,side:-1,otherCount:b-a},{start:a,end:b,side:1,otherCount:segments+a-b}]
}
// Cubic with prescribed endpoint velocities; unlike smoothstep, it need not stop.
const pace=(u,a,b)=>{u=T.MathUtils.clamp(u,0,1);return u*u*(3-2*u)+a*u*(1-u)*(1-u)+b*u*u*(u-1)}
export function createRope(source,arc){
 const {tubularSegments:SEGMENTS,radialSegments:RADIAL}=source.parameters
 const wrap=i=>((i%SEGMENTS)+SEGMENTS)%SEGMENTS
 const count=arc.end-arc.start,stride=RADIAL+1,sideCount=(count+1)*stride
 const pos=new Float32Array((sideCount+2*(stride+1))*3),nor=new Float32Array(pos.length),uv=new Float32Array(pos.length/3*2),idx=[]
 const g=new T.BufferGeometry()
 for(let i=0;i<count;i++)for(let j=0;j<RADIAL;j++){const a=i*stride+j,b=a+stride;idx.push(a,b,a+1,b,b+1,a+1)}
 for(let k=0;k<2;k++){const c=sideCount+k*(stride+1);for(let j=0;j<RADIAL;j++)if(k===0)idx.push(c,c+j+1,c+j+2);else idx.push(c,c+j+2,c+j+1)}
 g.setIndex(idx);for(const [name,arr,item] of [['position',pos,3],['normal',nor,3],['uv',uv,2]])g.setAttribute(name,new T.BufferAttribute(arr,item).setUsage(T.DynamicDrawUsage))
 const p=source.attributes.position.array,n=source.attributes.normal.array
 const centers=[],positions=[],normals=[],dist=[0],chain=[]
 const centerAt=i=>{const c=new T.Vector3(),a=wrap(i);for(let j=0;j<RADIAL;j++)c.add(new T.Vector3().fromArray(p,(a*stride+j)*3));return c.multiplyScalar(1/RADIAL)}
 for(let i=0;i<=count;i++){
  const a=wrap(arc.start+i),c=centerAt(a);centers.push(c);chain.push(new T.Vector3())
  positions.push(Array.from({length:stride},(_,j)=>new T.Vector3().fromArray(p,(a*stride+j)*3).sub(c)))
  normals.push(Array.from({length:stride},(_,j)=>new T.Vector3().fromArray(n,(a*stride+j)*3)))
  if(i)dist.push(dist[i-1]+c.distanceTo(centers[i-1]))
 }
 const end=centers[0],tangent0=centerAt(arc.start+1).sub(centerAt(arc.start-1)).normalize()
 const start=new T.Vector3(),length=dist[count]
 let points,guideLength,entrySlope,entryTime
 function setEntry(x,y,z,time=1.14){
  start.set(x,y,z);entryTime=time
  const reach=Math.max(1.7,Math.abs(x-end.x)*.29)
  const guide=new T.CubicBezierCurve3(start,start.clone().add(new T.Vector3(-arc.side*reach,0,0)),end.clone().addScaledVector(tangent0,-2),end.clone())
  points=guide.getSpacedPoints(160);guideLength=guide.getLength()
  entrySlope=Math.min(2.5,(length/(FORM_END-entryTime))*entryTime/guideLength)
 }
 setEntry(arc.side*6,end.y,end.z)
 // Calculate the other strand's length too, for a coordinated final approach.
 let otherLength=0
 for(let j=0;j<arc.otherCount;j++)otherLength+=centerAt(arc.end+j).distanceTo(centerAt(arc.end+j+1))
 const span=Math.min(length,otherLength*.90)
 const outward=new T.Vector3(arc.side,0,0)
 const v=new T.Vector3(),normal=new T.Vector3(),tangent=new T.Vector3(),ref=new T.Vector3(),frame=new T.Quaternion(),tmp=new T.Vector3()
 const sample=(s,out)=>{
  if(s<=-guideLength)return out.copy(start).addScaledVector(outward,-s-guideLength)
  if(s<0){const f=(s/guideLength+1)*160,i=Math.min(159,Math.floor(f));return out.copy(points[i]).lerp(points[i+1],f-i)}
  if(s>=length)return out.copy(centers[count])
  let lo=0,hi=count;while(hi-lo>1){const m=(lo+hi)>>1;if(dist[m]<=s)lo=m;else hi=m}
  return out.copy(centers[lo]).lerp(centers[lo+1],(s-dist[lo])/(dist[lo+1]-dist[lo]))
 }
 function update(t,centersOnly=false){
  const entry=pace(t/entryTime,0,entrySlope),travel=pace((t-entryTime)/(FORM_END-entryTime),1,.78)
  const head=t<entryTime?-guideLength*(1-entry):length*travel
  // Keep the visible incoming tails substantial, then leave a small clearance
  // for both moving tips as they approach their final shared seams.
  const tail=span*(1-travel)
  const low=t<entryTime?head-tail:-tail
  for(let i=0;i<=count;i++){
   const f=dist[i]/length,s=T.MathUtils.lerp(low,head,f)
   if(t>=FORM_END)chain[i].copy(centers[i]);else sample(s,chain[i])
  }
  if(centersOnly)return
  for(let i=0;i<=count;i++){
   const f=dist[i]/length,s=T.MathUtils.lerp(low,head,f)
   let a=0,b=0,fraction=0
   if(s>0){let hi=count;while(hi-a>1){const m=(a+hi)>>1;if(dist[m]<=s)a=m;else hi=m}b=a+1;fraction=T.MathUtils.clamp((s-dist[a])/(dist[b]-dist[a]),0,1)}
   tangent.subVectors(chain[Math.min(count,i+1)],chain[Math.max(0,i-1)]).normalize()
   if(s<=0)ref.copy(tangent0)
   else ref.copy(centers[Math.min(count,a+1)]).sub(centers[Math.max(0,a-1)]).normalize().lerp(tmp.copy(centers[Math.min(count,b+1)]).sub(centers[Math.max(0,b-1)]).normalize(),fraction).normalize()
   if(t>=FORM_END){a=b=i;fraction=0;frame.identity()}else frame.setFromUnitVectors(ref,tangent)
   const u=s<=0?arc.start/SEGMENTS+s/(length/count*SEGMENTS):(arc.start+a+fraction)/SEGMENTS
   for(let j=0;j<=RADIAL;j++){
    const r=(i*stride+j)*3
    v.copy(positions[a][j]).lerp(positions[b][j],fraction).applyQuaternion(frame).add(chain[i])
    normal.copy(normals[a][j]).lerp(normals[b][j],fraction).normalize().applyQuaternion(frame)
    v.toArray(pos,r);normal.toArray(nor,r)
    uv[(i*stride+j)*2]=u;uv[(i*stride+j)*2+1]=j/RADIAL
   }
  }
  for(let k=0;k<2;k++){
   const c=sideCount+k*(stride+1),ring=(k?count:0)*stride,point=chain[k?count:0]
   tangent.subVectors(point,chain[k?count-1:1]).normalize()
   for(let j=0;j<=stride;j++){
    const r=(c+j)*3,a=(ring+Math.max(0,j-1))*3
    if(j){pos[r]=pos[a];pos[r+1]=pos[a+1];pos[r+2]=pos[a+2]}else point.toArray(pos,r)
    tangent.toArray(nor,r);uv[(c+j)*2]=uv[ring*2];uv[(c+j)*2+1]=j===0?.5:(j-1)/RADIAL
   }
  }
  for(const name of ['position','normal','uv'])g.attributes[name].needsUpdate=true
 }
 update(0);return {geometry:g,update,chain,setEntry,side:arc.side}
}
// Clip original triangle surfaces to horizontal slabs, preserving the source
// normals/UVs; close cut contours with triangulated faces for solid layers.
export function createSlices(source,count=10){
 source.computeBoundingBox();const min=source.boundingBox.min.y,max=source.boundingBox.max.y,step=(max-min)/count
 const pos=source.attributes.position,nor=source.attributes.normal,uv=source.attributes.uv,index=source.index
 const vertex=i=>({p:new T.Vector3().fromBufferAttribute(pos,i),n:new T.Vector3().fromBufferAttribute(nor,i),u:new T.Vector2().fromBufferAttribute(uv,i)})
 const lerp=(a,b,y)=>{const t=(y-a.p.y)/(b.p.y-a.p.y);return {p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),u:a.u.clone().lerp(b.u,t)}}
 const clip=(poly,y,above)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a.p.y>=y:a.p.y<=y,ib=above?b.p.y>=y:b.p.y<=y;if(ia)out.push(a);if(ia!==ib)out.push(lerp(a,b,y))}return out}
 const slabs=Array.from({length:count},()=>({p:[],n:[],u:[],cut:[],edges:[[],[]]}))
 const add=(s,v)=>{s.p.push(v.p.x,v.p.y,v.p.z);s.n.push(v.n.x,v.n.y,v.n.z);s.u.push(v.u.x,v.u.y);s.cut.push(v.cut?1:0)}
 const eps=1e-5
 for(let i=0;i<index.count;i+=3){
  const tri=[vertex(index.getX(i)),vertex(index.getX(i+1)),vertex(index.getX(i+2))]
  const ys=tri.map(v=>v.p.y),first=T.MathUtils.clamp(Math.floor((Math.min(...ys)-min)/step),0,count-1),last=T.MathUtils.clamp(Math.floor((Math.max(...ys)-min)/step),0,count-1)
  for(let k=first;k<=last;k++){
   const lo=min+k*step,hi=lo+step,s=slabs[k],poly=clip(clip(tri,lo,true),hi,false)
   for(let j=1;j<poly.length-1;j++){add(s,poly[0]);add(s,poly[j]);add(s,poly[j+1])}
   for(let j=0;j<poly.length;j++){const a=poly[j].p,b=poly[(j+1)%poly.length].p;if(a.distanceToSquared(b)<eps*eps)continue;if(k>0&&Math.abs(a.y-lo)<eps&&Math.abs(b.y-lo)<eps)s.edges[0].push([a,b]);if(k<count-1&&Math.abs(a.y-hi)<eps&&Math.abs(b.y-hi)<eps)s.edges[1].push([a,b])}
  }
 }
 const key=p=>[Math.round(p.x*10000),Math.round(p.z*10000)].join(',')
 function cap(s,edges,sign){
  const links=new Map(),points=new Map(),used=new Set()
  function link(a,b){const ak=key(a),bk=key(b);if(ak===bk)return;points.set(ak,a);points.set(bk,b);if(!links.has(ak))links.set(ak,new Set());links.get(ak).add(bk)}
  for(const [a,b] of edges){link(a,b);link(b,a)}
  for(const start of links.keys()){
   if(used.has(start))continue
   let current=start,prev=null,loop=[],closed=false
   for(let i=0;i<links.size+1;i++){if(i&&current===start){closed=true;break}if(used.has(current))break;used.add(current);loop.push(points.get(current));const next=[...links.get(current)].find(k=>k!==prev&&!used.has(k))||([...links.get(current)].includes(start)&&start!==prev?start:null);if(!next)break;prev=current;current=next}
   if(!closed||loop.length<3)continue
   const flat=loop.map(p=>new T.Vector2(p.x,p.z))
   for(const tr of T.ShapeUtils.triangulateShape(flat,[])){
    const vs=tr.map(i=>loop[i]);const cross=new T.Vector3().subVectors(vs[1],vs[0]).cross(new T.Vector3().subVectors(vs[2],vs[0]));if(cross.y*sign<0)[vs[1],vs[2]]=[vs[2],vs[1]]
    for(const p of vs)add(s,{p,n:new T.Vector3(0,sign,0),u:new T.Vector2(p.x*.2+.5,p.z*.2+.5),cut:true})
   }
  }
 }
 return slabs.map((s,i)=>{
  cap(s,s.edges[0],-1);cap(s,s.edges[1],1)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(s.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(s.u,2));g.setAttribute('cutFace',new T.Float32BufferAttribute(s.cut,1));const indexed=mergeVertices(g,1e-5);g.dispose();indexed.computeBoundingSphere();return {geometry:indexed,offset:(i-(count-1)/2)*.105}
 })
}
