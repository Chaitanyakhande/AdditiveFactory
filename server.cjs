const {DatabaseSync}=require('node:sqlite'),http=require('http'),fs=require('fs'),crypto=require('crypto')
const db=new DatabaseSync('factory.db'),password=process.env.ADMIN_PASSWORD
if(!password||password.length<14)throw Error('Set ADMIN_PASSWORD to at least 14 characters')
db.exec('CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY,data TEXT);CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY, email TEXT,message TEXT,created DEFAULT CURRENT_TIMESTAMP)')
db.exec("CREATE TABLE IF NOT EXISTS models(id INTEGER PRIMARY KEY, filename TEXT, body BLOB)")
db.exec("CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY,stage TEXT,amount REAL,due TEXT,notes TEXT,terms TEXT)")
const seed=require('./catalogue.json')
const hits=new Map()
setInterval(()=>hits.clear(),60000).unref()
http.createServer(async(q,r)=>{
function send(x,status=200,type='application/json'){r.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});r.end(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x))}
try{
let path=q.url.split('?')[0]
const route=require('./routes.json').find(slug=>path==='/services/'+slug||path==='/services/'+slug+'/')
if(route){r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return r.end(fs.readFileSync('public/services/'+route+'/index.html'))}
const post=q.method==='POST'
if(!path.startsWith('/api/')){
let name=['/','/admin','/admin/'].includes(path)?'index.html':path.slice(1)
let mime={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',woff2:'font/woff2',woff:'font/woff'}[name.split('.').pop()]
if(!mime||!/^[-\w]+\.\w+$/.test(name)||!fs.existsSync('public/'+name))return send({},404)
return send(fs.readFileSync('public/'+name),200,mime)}
const read=()=>({...seed,...JSON.parse(db.prepare('SELECT data FROM content WHERE id=1').get()?.data||JSON.stringify(seed))})
if(path==='/api/site'&&!post)return send(read())
if(path==='/api/media'&&!post)return send(db.prepare('SELECT data FROM content WHERE id=2').get()?.data||'[]')
let ip=q.socket.remoteAddress
hits.set(ip,(hits.get(ip)||0)+1)
if(hits.get(ip)>30)return send({},429)
if(!post||q.headers['content-type']!=='application/json')return send({},400)
let chunks=[],n=0
for await(const c of q){if((n+=c.length)>(path==='/api/contact'?70000000:path==='/api/media'?12000000:240000))return send({},413);chunks.push(c)}
const b=JSON.parse(Buffer.concat(chunks))
if(path==='/api/contact'){
if(typeof b.email!=='string'||b.email.length>254||!/^\S+@\S+\.\S+$/.test(b.email)||typeof b.message!=='string'||!b.message.trim()||b.message.length>3000)return send({},400)
let file
if(b.payload!==undefined){
 if(typeof b.filename!=='string'||b.filename.length>255||!/^.+\.(obj|stl)$/i.test(b.filename)||typeof b.payload!=='string')return send({},400)
 file=Buffer.from(b.payload,'base64')
 if(!file.length||file.length>52428800||(file.length>8388608&&(!/\.stl$/i.test(b.filename)||file.readUInt32LE(80)*50+84!==file.length)))return send({},413)
}
if(typeof b.service!=='string'||b.service.length>1500)return send({},400)
db.exec('BEGIN')
try{const insert=db.prepare('INSERT INTO inbox(email,message) VALUES(?,?)').run(b.email,[b.service,b.message].filter(v=>typeof v==="string").join(" — "))
if(file)db.prepare('INSERT INTO models VALUES(?,?,?)').run(insert.lastInsertRowid,b.filename,file)
db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
return send({ok:true})}
const hash=x=>crypto.createHash('sha256').update(x).digest()
if(!crypto.timingSafeEqual(hash(q.headers.authorization||''),hash('Bearer '+password)))return send({},403)
if(path==='/api/media'){
 if(!Array.isArray(b)||b.length>12||b.some(v=>!v||!Number.isInteger(v.page)||v.page< -1||v.page>4||typeof v.alt!=='string'||!v.alt.trim()||v.alt.length>140||typeof v.src!=='string'||v.src.length>1800000||!/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(v.src)))return send({},400)
 db.prepare('INSERT OR REPLACE INTO content VALUES(2,?)').run(JSON.stringify(b.map(({src,page,alt})=>({src,page,alt}))))
 return send({ok:true})
}
if(path==='/api/lead'){
 if(!Number.isSafeInteger(b.id)||!db.prepare('SELECT id FROM inbox WHERE id=?').get(b.id))return send({},404)
 if(!['New','Reviewing','Quoted','Won','Closed'].includes(b.stage)||![b.notes,b.terms,b.due].every(s=>typeof s==='string'&&s.length<=1800))return send({},400)
 if(b.due&&!/^\d{4}-\d{2}-\d{2}$/.test(b.due))return send({},400)
 if(b.amount===null?['Quoted','Won'].includes(b.stage):(!Number.isFinite(b.amount)||b.amount<=0||b.amount>999999999))return send({},400)
 db.prepare('INSERT OR REPLACE INTO leads VALUES(?,?,?,?,?,?)').run(b.id,b.stage,b.amount,b.due,b.notes,b.terms)
}
if(path==='/api/file'){
const row=db.prepare('SELECT body FROM models WHERE id=?').get(b.id)
if(!row)return send({},404)
r.setHeader('Content-Disposition','attachment')
return send(Buffer.from(row.body),200,'application/octet-stream')}
if(path==='/api/save'){
let data={}
for(const k in seed){let v=b[k];if(typeof v!=='string'||!v.trim()||v.length> (k==='headline'?50:800))return send({},400);data[k]=v}
db.prepare('INSERT OR REPLACE INTO content VALUES(1,?)').run(JSON.stringify(data))}
send({site:read(),messages:db.prepare('SELECT inbox.*,leads.stage,leads.amount,leads.due,leads.notes,leads.terms,models.filename FROM inbox LEFT JOIN leads ON leads.id=inbox.id LEFT JOIN models ON models.id=inbox.id ORDER BY inbox.id DESC').all()})
}catch{send({},400)}
}).listen(process.env.PORT||3000,process.env.HOST||'127.0.0.1')
