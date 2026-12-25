/* Regression: dense unindexed STL, original units, worker round-trip, and
   both display modes at desktop/mobile aspect ratios. Run with esbuild Node. */
import * as T from 'three'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {parseModel,prepareNormals,packModel,unpackModel,fittedDistance,interactionGeometry} from '../src/three/model/ModelGeometry'
import {software} from '../src/three/studio/Software'
import {assemble} from '../src/three/studio/StudioScene'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
// 838,800 faces, same count as the reported 40 MB ornament upload.
const original=new T.Mesh(new T.TorusKnotGeometry(25,6,1398,300,2,3))
original.geometry.translate(221,-145,87)
const stl=new STLExporter().parse(original,{binary:true})
const result=parseModel(stl.buffer,'dense-ornament.stl')
assert.equal(result.triangles,838800)
const originalPositions=result.obj.children[0].geometry.attributes.position.array.slice()
let start=performance.now();await prepareNormals(result.obj);console.log('prepare',Math.round(performance.now()-start),'ms')
const payload=packModel(result.obj),shape=unpackModel(structuredClone(payload))
const src=result.obj.children[0].geometry,dst=shape.children[0].geometry
assert.equal(src.index.count,838800*3)
for(let i=0;i<src.index.count;i++){const j=src.index.array[i]*3;for(let k=0;k<3;k++)assert.equal(src.attributes.position.array[j+k],originalPositions[i*3+k],'Welding changed a triangle corner')}
start=performance.now();const lod=await interactionGeometry(src);console.log('interaction mesh',lod?.index.count/3,'triangles, build',Math.round(performance.now()-start),'ms');assert.ok(lod?.index.count<src.index.count)

assert.deepEqual(src.index.array,dst.index.array)
assert.deepEqual(src.attributes.position.array,dst.attributes.position.array)
const box=new T.Box3().setFromObject(shape),sphere=box.getBoundingSphere(new T.Sphere())
assert.ok(box.getCenter(new T.Vector3()).length()<.001)
assert.ok(Math.abs(Math.max(...box.getSize(new T.Vector3()).toArray())-2.8)<.001)
const canvas={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})}
const renderer=software(canvas),scene=new T.Scene(),world=new T.Group();scene.add(world);assemble(world,6,shape,false)
for(const [w,h] of [[1000,625],[390,320]]){
 const cam=new T.PerspectiveCamera(34,w/h,.05,100)
 cam.position.set(3.5,2.45,6.7).setLength(fittedDistance(sphere.radius,w/h));cam.lookAt(0,0,0)
 renderer.setSize(w,h)
 for(const wire of [false,true]){
  world.traverse(m=>{if(m.isMesh)m.material.wireframe=wire})
  start=performance.now();renderer.render(scene,cam)
  const buf=renderer.pixels()
  let opaque=0,border=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=buf[(y*w+x)*4+3];if(a>200)opaque++;if((x<3||x>=w-3||y<3||y>=h-3)&&a>0)border++}
  assert.ok(opaque>w*h*.08,'Missing surface');assert.equal(border,0,'Model clipped')
  console.log(w,h,wire?'wire':'solid','render',Math.round(performance.now()-start),'ms',opaque,'opaque pixels',border,'border pixels')
  const raw=Buffer.alloc(w*h*3)
  for(let i=0,j=0;i<buf.length;i+=4,j+=3){const a=buf[i+3]/255;raw[j]=buf[i]*a+16*(1-a);raw[j+1]=buf[i+1]*a+40*(1-a);raw[j+2]=buf[i+2]*a+62*(1-a)}
  writeFileSync('/tmp/mesh-'+w+'-'+wire+'.ppm',Buffer.concat([Buffer.from('P6\n'+w+' '+h+'\n255\n'),raw]))
 }
}
