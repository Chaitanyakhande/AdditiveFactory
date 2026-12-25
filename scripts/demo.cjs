const fs=require('node:fs')
require('node:http').createServer((req,res)=>{
 let path=req.url.split('?')[0]
const route=require('../content/routes.json').find(slug=>path==='/services/'+slug||path==='/services/'+slug+'/')
if(route){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync('dist/services/'+route+'/index.html'))}
 if(['/admin','/admin/'].includes(path)){res.setHeader('Content-Type','text/html');return res.end(fs.readFileSync('dist/admin/index.html'))}
 const file=['/admin','/admin/','/gallery','/gallery/','/'].includes(path)?'index.html':path.slice(1)
 const mime={js:'text/javascript',html:'text/html',css:'text/css',jpg:'image/jpeg',woff:'font/woff',woff2:'font/woff2'}[file.split('.').pop()]
 if(!mime||!/^[-\w]+\.\w+$/.test(file)||!fs.existsSync('dist/'+file)){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime});fs.createReadStream('dist/'+file).pipe(res)
}).listen(3001,'127.0.0.1',()=>console.log('Open http://127.0.0.1:3001/'))
