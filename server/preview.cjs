// Derived, display-only geometry. Keep original model chunks unchanged.
const {createHash}=require('node:crypto')
const {gzipSync}=require('node:zlib')
const key=p=>createHash('sha256').update('v2:'+p.parts.join(':')).digest('hex')
const pending=new Map()
async function build(p,read){
 const {MeshoptSimplifier:m}=await import('meshoptimizer')
 await m.ready
 const chunks=[]
 let cursor=0
 async function next(){
  while(cursor<p.parts.length){
   const i=cursor++
   chunks[i]=await read(p.parts[i])
  }
 }
 await Promise.all(Array.from({length:5},next))
 const buf=Buffer.concat(chunks)
 const count=buf.length>=84?buf.readUInt32LE(80):0
 if(!count||count>1050000||count*50+84!==buf.length)throw Error('Expected binary STL')
 const xyz=new Float32Array(count*9),min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
 for(let i=0,n=0;i<count;i++)for(let j=0;j<9;j++){
  const v=buf.readFloatLE(96+i*50+j*4),a=j%3
  if(!Number.isFinite(v))throw Error('Invalid vertex')
  min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);xyz[n++]=v
 }
 const scale=2.8/Math.max(...max.map((v,i)=>v-min[i]))
 if(!Number.isFinite(scale))throw Error('Empty model')
 const center=min.map((v,i)=>(v+max[i])/2)
 let faces=m.generatePositionRemap(xyz,3)
 // Remove unused triangle-soup duplicates before simplification. Otherwise
 // the simplifier classifies coincident vertices as locked seams.
 const [remap,unique]=m.compactMesh(faces)
 const positions=new Float32Array(unique*3)
 for(let i=0;i<remap.length;i++)if(remap[i]<unique){
  for(let a=0;a<3;a++)positions[remap[i]*3+a]=xyz[i*3+a]
 }
 function reduce(input,target){
  if(input.length<=target*3)return input
  let [out]=m.simplify(input,positions,3,target*3,.006,['RegularizeLight'])
  if(out.length>Math.min(315000,target*6)){
   const [rough]=m.simplifySloppy(input,positions,3,null,target*3,.04)
   if(rough.length)out=rough
  }
  return out.length?out:input
 }
 faces=reduce(faces,88000)
 const wire=reduce(faces,10000)
 const combined=new Uint32Array(faces.length+wire.length)
 combined.set(faces);combined.set(wire,faces.length)
 const [map,size]=m.compactMesh(combined)
 if(size>250000)throw Error('Complex mesh')
 const vertices=new Int16Array(size*3)
 for(let i=0;i<map.length;i++)if(map[i]<size)for(let a=0;a<3;a++)
  vertices[map[i]*3+a]=Math.round((positions[i*3+a]-center[a])*scale*20000)
 return gzipSync(Buffer.concat([Buffer.from(new Uint32Array([size,faces.length,wire.length]).buffer),Buffer.from(vertices.buffer),Buffer.from(size>65535?combined.buffer:new Uint16Array(combined).buffer)]))
}
function preview(p,read){
 const id=key(p)
 if(!pending.has(id))pending.set(id,build(p,read).finally(()=>pending.delete(id)))
 return pending.get(id)
}
module.exports={key,preview}
module.exports.describe=p=>p.format==='stl'&&p.parts?.length?{...p,previewId:key(p)}:p
