const {get,put,del}=require('@vercel/blob')
const {createHash,timingSafeEqual}=require('node:crypto')
const seed=require('../catalogue.json')
const hash=s=>createHash('sha256').update(s).digest()
const options={access:'private',useCache:false}
const prefix='/api/cms?op=image&id='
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
   if(op==='site')return res.json({...seed,...await read('site',{})})
   if(op==='media')return res.json(await read('media',[]))
   if(op!=='image'||!/^\w{64}$/.test(id)||!(await read('media',[])).some(x=>x.src===prefix+id))return fail(404)
   const image=await get(imagePath(id),{access:'private'})
   if(!image)return fail(404)
   res.setHeader('Content-Type','image/webp')
   return res.end(Buffer.from(await new Response(image.stream).arrayBuffer()))
  }
  if(req.method!=='POST')return fail(405)
  if(!timingSafeEqual(hash(req.headers.authorization||''),hash('Bearer '+secret)))return fail(403)
  if(!req.headers['content-type']?.startsWith('application/json'))return fail(400)
  const b=req.body
  if(op==='admin')return res.json({...seed,...await read('site',{})})
  if(op==='save'){
   const site={}
   for(const k of Object.keys(seed)){
    if(typeof b?.[k]!=='string'||!b[k].trim()||b[k].length>(k==='headline'?50:800))return fail(400)
    site[k]=b[k]
   }
   await write('site',site)
   return res.json(site)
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
   if(!Array.isArray(b)||b.length>12||b.some(x=>typeof x?.src!=='string'||!x.src.startsWith(prefix)||!/^[a-f0-9]{64}$/.test(x.src.slice(prefix.length))||typeof x.alt!=='string'||!x.alt.trim()||x.alt.length>140||!Number.isInteger(x.page)||x.page< -1||x.page>4))return fail(400)
   const photos=b.map(({src,alt,page})=>({src,alt,page}))
   const old=await read('media',[])
   await write('media',photos)
   const removed=old.filter(x=>!photos.some(y=>y.src===x.src))
   if(removed.length)await del(removed.map(x=>imagePath(x.src.slice(prefix.length)))).catch(()=>{})
   return res.json(photos)
  }
  return fail(404)
 }catch(e){console.error('CMS failure',op,e.name);return fail(500)}
}
