const fs = require('node:fs')
const slugs = require('./routes.json')
const d = require('./catalogue.json')
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const fallback = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Additive Factory | Additive Manufacturing</title><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script></html>'
const base = fs.existsSync('public/index.html') ? fs.readFileSync('public/index.html','utf8') : fallback
const intro=fs.readFileSync('entrance.html','utf8')
const fonts=fs.readdirSync('dist').filter(f=>/^montserrat-latin-(400|700)-.*\.woff2$/.test(f)).map(f=>'<link rel="preload" href="/'+f+'" as="font" type="font/woff2" crossorigin>').join('')
const markup=(shared,admin=false)=>base.replace('<title>',fonts+'<title>')
 .replace('<title>',shared&&!admin?'<link rel="preload" href="/api/cms?op=site" as="fetch" crossorigin><title>':'<title>')
 .replace('<link rel="stylesheet"','<link rel="preload" href="/app.js" as="script"><link rel="stylesheet"')
 .replace('<div id="root">',(admin?'':intro)+'<div id="root">')
 .replace('<script src="/app.js">',(shared?'<script>window.sharedCMS=true</script>':'')+'<script defer src="/app.js">')
for (const dir of ['dist','public']) {
  const shared=!!(dir==='dist'&&process.env.CMS_ADMIN_PASSWORD&&process.env.BLOB_READ_WRITE_TOKEN)
  const template=markup(shared)
  fs.writeFileSync(dir+(dir==='dist'?'/index.html':'/home.html'),template)
  fs.mkdirSync(dir+'/admin',{recursive:true})
  fs.mkdirSync(dir+'/gallery',{recursive:true})
  fs.writeFileSync(dir+'/gallery/index.html',template.replace(/<title>.*?<\/title>/,'<title>Our work | Additive Factory</title>'))
  fs.writeFileSync(dir+'/admin/index.html',markup(shared,true))
  slugs.forEach((slug,i)=>{
    const folder=dir+'/services/'+slug
    fs.mkdirSync(folder,{recursive:true})
    const metadata='<title>'+escape(d['service'+(i+1)])+' | Additive Factory</title><meta name="description" content="'+escape(d['detail'+(i+1)])+'">'
    fs.writeFileSync(folder+'/index.html',template.replace(/<title>.*?<\/title>/,()=>metadata))
  })
}
for(const name of ['logo.jpg','poster.jpg','knot-worker.js','studio-worker.js','knot-render-worker.js','model-parse-worker.js']){
  if(fs.existsSync('public/'+name)) fs.copyFileSync('public/'+name,'dist/'+name)
  else if(name.endsWith('-worker.js')) throw new Error('Missing required worker: public/'+name)
  else console.warn('Missing public/'+name)
}


if(fs.existsSync('public/studio'))fs.cpSync('public/studio','dist/studio',{recursive:true})

// Isolated theme-motion preview. No route or runtime changes to the website.
for (const dir of ['dist','public']) {
 fs.mkdirSync(dir+'/theme-lab',{recursive:true})
 fs.copyFileSync('theme-lab.html',dir+'/theme-lab/index.html')
}

// Bundle the optional WebGL knot only for the isolated theme lab.
require('esbuild').buildSync({entryPoints:['ThemeKnot.js'],bundle:true,minify:true,format:'iife',outfile:'dist/theme-lab/knot.js'})
fs.copyFileSync('dist/theme-lab/knot.js','public/theme-lab/knot.js')
