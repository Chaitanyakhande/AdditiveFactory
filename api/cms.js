const siteCopy=require('../server/siteCopy.cjs')
const mesh=require('../server/preview.cjs')
const {get,put,del}=require('@vercel/blob')
const {createHash,timingSafeEqual}=require('node:crypto')
const seed=require('../content/catalogue.json')
const hash=s=>createHash('sha256').update(s).digest()
const options={access:'private',useCache:false}
const {validate,visible,assets,prefix,key:validKey}=require('../server/projects.cjs')
const partPath=id=>'models/'+id+'.bin'
const imagePath=id=>'photos/'+id+'.webp'
async function read(name,fallback){
 const entry=await get('cms/'+name+'.json',options)
 return entry?new Response(entry.stream).json():fallback
}
async function write(name,value){
 await put('cms/'+name+'.json',JSON.stringify(value),{access:'private',allowOverwrite:true,contentType:'application/json'})
}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 const fail=n=>res.status(n).json({error:n})
 const {op,id}=req.query
 const secret=process.env.CMS_ADMIN_PASSWORD
 if(!secret||!process.env.BLOB_READ_WRITE_TOKEN)return fail(503)
 try{
  if(req.method==='GET'){
   if(op==='site')return res.json(siteCopy(await read('site',{})))
   if(!['media','image','part','preview'].includes(op))return fail(404)
   const list=visible(await read('media',[]))
   if(op==='media')return res.json(list.map(mesh.describe))
   if(!validKey(id))return fail(404)
   if(op==='preview'){
    const project=list.find(p=>mesh.describe(p).previewId===id)
    if(!project)return fail(404)
    const path='previews/'+id+'.gz'
    const bytes=async name=>{
     const entry=await get(name,options)
     return entry?Buffer.from(await new Response(entry.stream).arrayBuffer()):null
    }
    let data=await bytes(path)
    const cached=!!data
    if(!data){
     data=await mesh.preview(project,k=>bytes(partPath(k)))
     await put(path,data,{access:'private',allowOverwrite:true,contentType:'application/octet-stream'}).catch(()=>{})
    }
    res.setHeader('Content-Type','application/octet-stream')
    if(req.query.info==='1')return res.json({cached,bytes:data.length})
    res.setHeader('Content-Encoding','gzip')
    res.setHeader('X-Preview-Bytes',String(data.length))
    return res.end(data)
   }
   if(op==='part'){
    if(!list.some(x=>x.parts?.includes(id)))return fail(404)
    const chunk=await get(partPath(id),options)
    if(!chunk)return fail(404)
    res.setHeader('Content-Type','application/octet-stream')
    return res.end(Buffer.from(await new Response(chunk.stream).arrayBuffer()))
   }
   if(op!=='image'||!/^\w{64}$/.test(id)||!list.some(x=>x.src===prefix+id||x.angles?.includes(prefix+id)))return fail(404)
   const image=await get(imagePath(id),{access:'private'})
   if(!image)return fail(404)
   res.setHeader('Content-Type','image/webp')
   return res.end(Buffer.from(await new Response(image.stream).arrayBuffer()))
  }
  if(req.method!=='POST')return fail(405)
  if(!timingSafeEqual(hash(req.headers.authorization||''),hash('Bearer '+secret)))return fail(403)
  if(!req.headers['content-type']?.startsWith('application/json'))return fail(400)
  const b=req.body
  if(op==='admin')return res.json(siteCopy(await read('site',{})))
  if(op==='save'){
   const site={}
   for(const k of Object.keys(seed)){
    if(typeof b?.[k]!=='string'||!b[k].trim()||b[k].length>(k==='headline'?50:800))return fail(400)
    site[k]=b[k]
   }
   await write('site',site)
   return res.json(site)
  }
  if(op==='manage')return res.json(await read('media',[]))
  if(op==='thumbnail'){
   if(!validKey(b.id))return fail(400)
   const image=await get(imagePath(b.id),options)
   if(!image)return fail(404)
   return res.json({src:'data:image/webp;base64,'+Buffer.from(await new Response(image.stream).arrayBuffer()).toString('base64')})
  }
  if(op==='chunk'){
   if(typeof b?.part!=='string'||b.part.length>2800000)return fail(400)
   const data=Buffer.from(b.part.split(',')[1]||'','base64')
   if(!data.length||data.length>2097152)return fail(400)
   const id=hash(data).toString('hex')
   await put(partPath(id),data,{access:'private',allowOverwrite:true,contentType:'application/octet-stream'})
   return res.json({id})
  }
  if(op==='upload'){
   if(typeof b?.src!=='string'||b.src.length>1800000||!b.src.startsWith('data:image/webp;base64,'))return fail(400)
   const data=Buffer.from(b.src.split(',')[1],'base64')
   if(data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WEBP')return fail(400)
   const key=hash(data).toString('hex')
   await put(imagePath(key),data,{access:'private',allowOverwrite:true,contentType:'image/webp'})
   return res.json({src:prefix+key})
  }
  if(op==='media'){
   let photos
   try{photos=validate(b)}catch{return fail(400)}
   const old=await read('media',[])
   await write('media',photos)
   const used=new Set(photos.map(x=>mesh.describe(x).previewId))
   const stale=old.map(x=>mesh.describe(x).previewId).filter(k=>k&&!used.has(k))
   if(stale.length)await del(stale.map(k=>'previews/'+k+'.gz')).catch(()=>{})
   const keep=assets(photos),removed=[...assets(old)].filter(id=>!keep.has(id))
   if(removed.length)await del(removed.map(id=>old.some(x=>x.parts?.includes(id))?partPath(id):imagePath(id))).catch(()=>{})
   return res.json(photos)
  }
  return fail(404)
 }catch(e){console.error('CMS failure',op,e.name);return fail(500)}
}
