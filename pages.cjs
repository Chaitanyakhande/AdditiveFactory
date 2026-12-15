const fs=require('node:fs'),slugs=require('./routes.json'),d=require('./catalogue.json')
for(const dir of ['dist','public']){
 const template=fs.readFileSync(dir+'/index.html','utf8')
 slugs.forEach((slug,i)=>{
 const folder=dir+'/services/'+slug
 fs.mkdirSync(folder,{recursive:true})
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
 fs.writeFileSync(folder+'/index.html',template.replace(/<title>.*?<\/title>/,'<title>'+escape(d['service'+(i+1)])+' | Additive Factory</title><meta name="description" content="'+escape(d['detail'+(i+1)])+'">'))
 })
}
