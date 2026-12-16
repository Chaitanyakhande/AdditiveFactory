import React,{useState,useEffect} from 'react'

export function localMedia(items){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('af-media',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('photos')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result, tx=db.transaction('photos',items?'readwrite':'readonly'),s=tx.objectStore('photos')
   const req=items?s.put(items,'gallery'):s.get('gallery')
   tx.oncomplete=()=>{db.close();resolve(items||req.result||[])}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function resize(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760)throw Error('Choose a JPG, PNG or WebP up to 10 MB.')
 const image=await createImageBitmap(file)
 const scale=Math.min(1,1440/Math.max(image.width,image.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(image.width*scale))
 canvas.height=Math.max(1,Math.round(image.height*scale))
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
 image.close()
 const src=canvas.toDataURL('image/webp',.83)
 if(src.length>1800000)throw Error('Please try a smaller photo.')
 return src
}
export function Images({api,auth,site,demo}){
 const [items,set]=useState(null),[busy,lock]=useState(false),[msg,say]=useState('')
 useEffect(()=>{api('media').then(set).catch(()=>say('Could not read images. Reload to retry.'))},[])
 async function upload(e,i){
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  lock(true);say('')
  try{
   const copy=items.slice()
   copy[i]={page:-1,alt:'',...copy[i],src:await resize(file)}
   set(copy)
  }catch(err){say(err.message)}finally{lock(false)}
 }
 function edit(i,changes){set(items.map((v,j)=>j===i?{...v,...changes}:v));say('')}
 async function save(e){
  e.preventDefault();lock(true)
  try{
   if(JSON.stringify(items).length>11000000)throw Error('Gallery too large. Remove a photo or use smaller files.')
   await api('media',items,auth);say(demo?'Saved in this browser.':'Images published.')
  }catch(err){say('Save failed. '+err.message)}finally{lock(false)}
 }
 return <form className="panel photos" onSubmit={save}>
 <h2>Project gallery</h2><p>Choose where each photo appears above the quote form. Up to 12 images, 10 MB each. {demo?'Changes stay in this browser.':''}</p>
 {items&&<fieldset disabled={busy}>
 {items.length<12&&<label>Add image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e,items.length)}/></label>}
 {items.map(({src,alt,page},i)=><div key={i}>
 <img src={src} alt={alt}/><article>
 <label>Show on<select value={page} onChange={e=>edit(i,{page:Number(e.target.value)})}>{[-1,0,1,2,3,4].map(n=><option key={n} value={n}>{n<0?'Homepage':site['service'+(n+1)]}</option>)}</select></label>
 <label>Caption and alt text<input required pattern=".*\S.*" maxLength={140} value={alt} onChange={e=>edit(i,{alt:e.target.value})}/></label>
 <label>Replace<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e,i)}/></label>
 <button type="button" onClick={()=>{set(items.filter((_,j)=>j!==i));say('Save to confirm removal.')}}>Remove</button></article></div>)}
 <button className="primary">Save images</button></fieldset>}
 <p role="status">{busy?'Processing…':msg}</p></form>
}
export function Gallery({api,page}){
 const [items,set]=useState([])
 useEffect(()=>{api('media').then(list=>set(list.filter(v=>v.page===page))).catch(()=>{})},[page])
 return items.length?<section className="projects"><small>PROJECT GALLERY</small><div>{items.map(({src,alt},i)=><figure key={i}><img loading="lazy" src={src} alt={alt}/><figcaption>{alt}</figcaption></figure>)}</div></section>:null
}
