const prefix='/api/cms?op=image&id='
const key=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)
function validate(list,inline=false){
 if(!Array.isArray(list)||list.length>24)throw Error('Invalid collection')
 return list.map(x=>{
  const {src,page,alt,angles=[],parts=[],format='',published=true,featured=page===-1}=x
  if(!Number.isInteger(page)||page< -1||page>4||!Array.isArray(angles)||angles.length>5||!Array.isArray(parts)||parts.length>25||typeof featured!=='boolean'||typeof published!=='boolean')throw Error()
  const photo=s=>typeof s==='string'&&(inline?s.length<=1800000&&/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(s):s.startsWith(prefix)&&key(s.slice(prefix.length)))
  if(![src,...angles].every(photo)||!parts.every(key)||(parts.length&&!['stl','obj'].includes(format)))throw Error()
  const out={src,page,angles,parts,format:parts.length?format:'',published,featured}
  for(const field of ['alt','title','description','industry','material','technology','finish']){
   const value=x[field]??''
   if(typeof value!=='string'||value.length>(field==='description'?1200:140))throw Error()
   out[field]=value.trim()
  }
  if(!out.alt)throw Error()
  for(const axis of ['x','y'])out[axis]=Number.isFinite(x[axis])?Math.min(100,Math.max(0,x[axis])):50
  return out
 })
}
const visible=items=>items.filter(x=>x.published!==false)
const assets=items=>new Set(items.flatMap(x=>[...[x.src,...(x.angles||[])].map(s=>s.slice(prefix.length)),...(x.parts||[])]))
module.exports={validate,visible,assets,prefix,key}
