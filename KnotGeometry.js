import * as T from 'three'
export const SEGMENTS=192,RADIAL=32
export const smooth=(a,b,t)=>{const v=T.MathUtils.clamp((t-a)/(b-a),0,1);return v*v*(3-2*v)}
export function createKnot(){const g=new T.TorusKnotGeometry(1.26,.56,SEGMENTS,RADIAL,2,3);g.center();return g}
// Two disjoint, complementary arcs of the exact final torus knot. Each starts
// at an exterior point; both move into place before extending along the curve.
export const arcRanges=[{start:-.375,seed:0,end:.125,side:1},{start:.125,seed:.25,end:.625,side:-1}]
const wrap=u=>((u%1)+1)%1
export function formationState(t,arc){
 const entry=smooth(0,1.15,t)
 const growth=smooth(.85,3.25,t)
 const mini=.045
 return {start:T.MathUtils.lerp(arc.seed-mini,arc.start,growth),end:T.MathUtils.lerp(arc.seed+mini,arc.end,growth),offset:arc.side*2.6*(1-entry),entry,growth}
}
export function createRope(source,arc){
 const count=SEGMENTS/2,stride=RADIAL+1,sideCount=(count+1)*stride
 const pos=new Float32Array((sideCount+2*(stride+1))*3),nor=new Float32Array(pos.length),uv=new Float32Array(pos.length/3*2),idx=[]
 const g=new T.BufferGeometry()
 for(let i=0;i<count;i++)for(let j=0;j<RADIAL;j++){const a=i*stride+j,b=a+stride;idx.push(a,b,a+1,b,b+1,a+1)}
 for(let k=0;k<2;k++){const c=sideCount+k*(stride+1);for(let j=0;j<RADIAL;j++)if(k===0)idx.push(c,c+j+1,c+j+2);else idx.push(c,c+j+2,c+j+1)}
 g.setIndex(idx);for(const [name,arr,item] of [['position',pos,3],['normal',nor,3],['uv',uv,2]])g.setAttribute(name,new T.BufferAttribute(arr,item).setUsage(T.DynamicDrawUsage))
 const p=source.attributes.position.array,n=source.attributes.normal.array
 function update(t){
  const {start,end,offset}=formationState(t,arc)
  for(let i=0;i<=count;i++){
   const u=start+(end-start)*i/count,f=wrap(u)*SEGMENTS,a=Math.floor(f),w=f-a
   for(let j=0;j<=RADIAL;j++){
    const v=i*stride+j,s=(a*stride+j)*3,q=s+stride*3,r=v*3
    pos[r]=p[s]+(p[q]-p[s])*w+offset;pos[r+1]=p[s+1]+(p[q+1]-p[s+1])*w;pos[r+2]=p[s+2]+(p[q+2]-p[s+2])*w
    nor[r]=n[s]+(n[q]-n[s])*w;nor[r+1]=n[s+1]+(n[q+1]-n[s+1])*w;nor[r+2]=n[s+2]+(n[q+2]-n[s+2])*w
    uv[v*2]=u;uv[v*2+1]=j/RADIAL
   }
  }
  for(let k=0;k<2;k++){
   const c=sideCount+k*(stride+1),ring=(k?count:0)*stride,near=(k?count-1:1)*stride
   let cx=0,cy=0,cz=0,dx=0,dy=0,dz=0
   for(let j=0;j<RADIAL;j++){const a=(ring+j)*3,b=(near+j)*3;cx+=pos[a];cy+=pos[a+1];cz+=pos[a+2];dx+=pos[a]-pos[b];dy+=pos[a+1]-pos[b+1];dz+=pos[a+2]-pos[b+2]}
   const len=Math.hypot(dx,dy,dz)||1;dx/=len;dy/=len;dz/=len
   for(let j=0;j<=stride;j++){
    const v=c+j,r=v*3,a=(ring+Math.max(0,j-1))*3
    pos[r]=j?pos[a]:cx/RADIAL;pos[r+1]=j?pos[a+1]:cy/RADIAL;pos[r+2]=j?pos[a+2]:cz/RADIAL
    nor[r]=dx;nor[r+1]=dy;nor[r+2]=dz;uv[v*2]=k?end:start;uv[v*2+1]=j===0?.5:(j-1)/RADIAL
   }
  }
  for(const a of Object.values(g.attributes))a.needsUpdate=true
 }
 update(0);return {geometry:g,update}
}
// Clip original triangle surfaces to horizontal slabs, preserving the source
// normals/UVs; close cut contours with triangulated faces for solid layers.
export function createSlices(source,count=10){
 source.computeBoundingBox();const min=source.boundingBox.min.y,max=source.boundingBox.max.y,step=(max-min)/count
 const pos=source.attributes.position,nor=source.attributes.normal,uv=source.attributes.uv,index=source.index
 const vertex=i=>({p:new T.Vector3().fromBufferAttribute(pos,i),n:new T.Vector3().fromBufferAttribute(nor,i),u:new T.Vector2().fromBufferAttribute(uv,i)})
 const lerp=(a,b,y)=>{const t=(y-a.p.y)/(b.p.y-a.p.y);return {p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),u:a.u.clone().lerp(b.u,t)}}
 const clip=(poly,y,above)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a.p.y>=y:a.p.y<=y,ib=above?b.p.y>=y:b.p.y<=y;if(ia)out.push(a);if(ia!==ib)out.push(lerp(a,b,y))}return out}
 const slabs=Array.from({length:count},()=>({p:[],n:[],u:[],edges:[[],[]]}))
 const add=(s,v)=>{s.p.push(v.p.x,v.p.y,v.p.z);s.n.push(v.n.x,v.n.y,v.n.z);s.u.push(v.u.x,v.u.y)}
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
    for(const p of vs)add(s,{p,n:new T.Vector3(0,sign,0),u:new T.Vector2(p.x*.2+.5,p.z*.2+.5)})
   }
  }
 }
 return slabs.map((s,i)=>{
  cap(s,s.edges[0],-1);cap(s,s.edges[1],1)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(s.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(s.u,2));g.computeBoundingSphere();return {geometry:g,offset:(i-(count-1)/2)*.075}
 })
}
