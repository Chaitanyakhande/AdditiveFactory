/* Regression: exercise the actual built worker, retained input on fallback,
   dense STL import and invalid-file error. Run after npm run build, through esbuild. */
import * as T from 'three'
import {STLExporter} from 'three/addons/exporters/STLExporter.js'
import {Worker as NodeWorker} from 'node:worker_threads'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {parseModelAsync} from '../src/three/model/ModelImport'
const workerPath=resolve('dist/model-parse-worker.js')
class LocalWorker{
 constructor(){
  this.worker=new NodeWorker('const {parentPort}=require("node:worker_threads");global.self=global;self.postMessage=(data,transfer)=>parentPort.postMessage(data,transfer);require('+JSON.stringify(workerPath)+');parentPort.on("message",data=>self.onmessage({data}));',{eval:true})
  this.worker.on('message',data=>this.onmessage?.({data}))
  this.worker.on('error',err=>this.onerror?.(err))
 }
 postMessage(data,transfer){this.worker.postMessage(data,transfer)}
 terminate(){this.worker.terminate()}
}
const stl=new STLExporter().parse(new T.Mesh(new T.TorusKnotGeometry(25,6,1398,300,2,3)),{binary:true}).buffer
globalThis.Worker=LocalWorker
const result=await parseModelAsync(stl,'dense.stl')
assert.equal(result.triangles,838800)
assert.equal(result.obj.children[0].geometry.index.count,838800*3)
assert.equal(stl.byteLength,41940084)
console.log('Built worker: 838,800 triangles, source intact')
await assert.rejects(parseModelAsync(new ArrayBuffer(8),'bad.stl'),err=>err.modelInput===true)
globalThis.Worker=class{postMessage(){setTimeout(()=>this.onerror?.(),0)}terminate(){}}
const fallback=await parseModelAsync(stl,'dense.stl')
assert.equal(fallback.triangles,result.triangles)
assert.equal(fallback.dimensions,result.dimensions)
assert.equal(stl.byteLength,41940084)
console.log('Worker failure fallback: full dense mesh retained')
