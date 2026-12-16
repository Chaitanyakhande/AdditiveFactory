const fs = require('node:fs')
const slugs = require('./routes.json')
const d = require('./catalogue.json')
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const fallback = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Additive Factory | Additive Manufacturing</title><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script></html>'
const base = fs.existsSync('public/index.html') ? fs.readFileSync('public/index.html','utf8') : fallback
const template = process.env.CMS_ADMIN_PASSWORD && process.env.BLOB_READ_WRITE_TOKEN
 ? base.replace('<script src="/app.js">','<script>window.sharedCMS=true</script><script src="/app.js">') : base
for (const dir of ['dist','public']) {
  fs.mkdirSync(dir+'/admin',{recursive:true})
  fs.mkdirSync(dir+'/gallery',{recursive:true})
  fs.writeFileSync(dir+'/gallery/index.html',template.replace(/<title>.*?<\/title>/,'<title>Our work | Additive Factory</title>'))
  if (dir==='dist' || !fs.existsSync('public/index.html')) fs.writeFileSync(dir+'/index.html',template)
  fs.writeFileSync(dir+'/admin/index.html',template)
  slugs.forEach((slug,i)=>{
    const folder=dir+'/services/'+slug
    fs.mkdirSync(folder,{recursive:true})
    const metadata='<title>'+escape(d['service'+(i+1)])+' | Additive Factory</title><meta name="description" content="'+escape(d['detail'+(i+1)])+'">'
    fs.writeFileSync(folder+'/index.html',template.replace(/<title>.*?<\/title>/,()=>metadata))
  })
}
for(const name of ['logo.jpg','poster.jpg']){
  if(fs.existsSync('public/'+name)) fs.copyFileSync('public/'+name,'dist/'+name)
  else console.warn('Missing public/'+name)
}
