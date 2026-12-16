// Demo-only storage. No model bytes are sent to the public gallery or CMS API.
export function demoFile(id,file){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('af-enquiry-files',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('models')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   const db=request.result
   const tx=db.transaction('models',file===undefined?'readonly':'readwrite')
   const models=tx.objectStore('models')
   const op=file===undefined?models.get(id):file===null?models.delete(id):models.put(file,id)
   tx.oncomplete=()=>{db.close();resolve(op.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
