// Transfer only selected showcase assets. Customer quote files never enter this flow.
export async function transfer(items,send,inline=false){
 const result=[]
 for(const item of items){
  const photo=async src=>!inline&&src.startsWith('data:')?(await send('upload',{src})).src:src
  const src=await photo(item.src),angles=[],parts=[]
  for(const url of item.angles||[])angles.push(await photo(url))
  for(const part of item.parts||[])parts.push(part.startsWith('data:')?(await send('chunk',{part})).id:part)
  result.push({...item,src,angles,parts})
 }
 return result
}
