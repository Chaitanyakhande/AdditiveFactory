import {parseModel,prepareNormals,unpackModel} from './ModelGeometry'

// Keep the source bytes available so a blocked or missing worker cannot
// turn a valid file into a misleading "invalid mesh" error.
export function modelErrorMessage(err){
 if(err instanceof RangeError)return err.message
 if(err.modelInput)return 'No readable mesh found. Re-export the model as a binary STL or OBJ with faces.'
 return 'The preview could not be prepared. Your original file is unchanged. Please try again.'
}
function inputError(message,range=false){
 const err=range?new RangeError(message):new Error(message);err.modelInput=true;return err
}
export async function parseModelAsync(buffer,name){
 if(typeof Worker==='function'){
  try{
   return await new Promise((resolve,reject)=>{
    const worker=new Worker('/model-parse-worker.js?v=3')
    const done=()=>{clearTimeout(timer);worker.terminate()}
    const fail=err=>{done();reject(err)}
    const timer=setTimeout(()=>fail(Error('Model worker timed out')),45000)
    worker.onmessage=({data:d})=>{
     if(d.error)return fail(d.invalid?inputError(d.error,d.range):Error(d.error))
     try{const result={obj:unpackModel(d.meshes),triangles:d.triangles,dimensions:d.dimensions};done();resolve(result)}
     catch(err){fail(err)}
    }
    worker.onerror=()=>fail(Error('Model worker unavailable'))
    worker.onmessageerror=()=>fail(Error('Model worker response could not be read'))
    try{worker.postMessage({buffer,name})}catch(err){fail(err)}
   })
  }catch(err){if(err.modelInput)throw err;console.warn('Using local model parser',err)}
 }
 let result
 try{result=parseModel(buffer,name)}catch(err){throw inputError(err.message,err instanceof RangeError)}
 try{await prepareNormals(result.obj)}catch(err){console.warn('Normal preparation skipped',err)}
 return result
}
export async function readModel(file,name=file.name){
 const binary=/\.stl$/i.test(name)&&file.size>=84&&(new DataView(await file.slice(0,84).arrayBuffer()).getUint32(80,true)*50+84===file.size)
 const limit=binary?50:8
 if(file.size>limit*1048576)throw new RangeError('File size is '+(file.size/1048576).toFixed(1)+' MB. Export a binary STL up to 50 MB or an ASCII STL or OBJ up to 8 MB.')
 if(!/\.(obj|stl)$/i.test(name))throw new RangeError('Export your model as STL or OBJ first.')
 return parseModelAsync(await file.arrayBuffer(),name)
}
