// The transparent areas reveal the real, already-mounted destination.
// Cache the machined surface and the tool so only the deposition edge changes.
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)}
function surface(w,h,d){
 const el=document.createElement('canvas')
 el.width=Math.round(w*d);el.height=Math.round(h*d)
 const c=el.getContext('2d')
 c.scale(d,d)
 return c
}
function rect(c,x,y,w,h,r,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function grad(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v)
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
 return g
}
function bolt(c,x,y,r){
 for(const [factor,color] of [[1,'#5c7990'],[.93,'#04121f'],[.68,'#466079'],[.48,'#27394c']]){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r*factor,0,7);c.fill()
 }
 c.fillStyle='#071823';c.beginPath()
 for(let i=0;i<6;i++)c.lineTo(x+Math.cos(i*Math.PI/3)*r*.36,y+Math.sin(i*Math.PI/3)*r*.36)
 c.fill()
}
function bed(w,h,d,cast){
 const c=surface(w,h,d)
 c.fillStyle=grad(c,0,0,w,h,'#20394b','#0c2131','#071724');c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=4){c.fillStyle='#82c6f609';c.fillRect(0,y,w,1)}
 c.fillStyle='#75c4e535'
 for(let x=20;x<w;x+=32)for(let y=20;y<h;y+=32)c.fillRect(x,y,1.5,1.5)
 // Trace the actual type and component boundaries at their final positions.
 const range=document.createRange()
 for(const el of document.querySelectorAll('header,main h1,main h2,main p,main .cta,main .viewport,main .tile,main aside,main .serviceGoal,main small')){
  const b=el.getBoundingClientRect()
  if(b.bottom<0||b.top>h||!b.width||!b.height)continue
  if(el.matches('h1,h2,.serviceGoal,p,small')){
   const nodes=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
   while(nodes.nextNode()){
    const t=nodes.currentNode,s=getComputedStyle(t.parentElement)
    c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily
    c.letterSpacing=s.letterSpacing==='normal'?'0px':s.letterSpacing
    c.textBaseline='middle'
    c.strokeStyle=el.matches('h1,h2')?'#69caef88':'#81bbd94d';c.lineWidth=.8
    for(const part of t.data.matchAll(/\S+/g)){
     range.setStart(t,part.index);range.setEnd(t,part.index+part[0].length)
     const r=range.getBoundingClientRect()
     if(r.width)c.strokeText(part[0],r.left,r.top+r.height*.51,r.width)
    }
   }
  }else{
   c.strokeStyle='#5391ac83';c.beginPath();c.roundRect(b.x+1,b.y+1,b.width-2,b.height-2,10);c.stroke()
  }
 }
 if(cast){
  c.lineWidth=6;c.strokeStyle='#5e8097';c.strokeRect(10,10,w-20,h-20)
  c.lineWidth=4;c.strokeStyle='#071521';c.strokeRect(10,10,w-20,h-20)
  for(const x of [26,w-26])for(const y of [26,h*.5,h-26])bolt(c,x,y,9)
 }
 return c.canvas
}
function tool(d){
 const c=surface(118,130,d)
 const metal=(x,w)=>grad(c,x,0,x+w,0,'#1d394b','#add1de','#597784','#122839')
 rect(c,51,0,16,26,3,metal(51,16))
 rect(c,20,17,78,46,6,'#020f19')
 rect(c,22,18,74,42,6,grad(c,0,18,0,60,'#688090','#253d50','#102332'))
 for(const x of [30,88])bolt(c,x,29,4)
 for(let i=0;i<4;i++)rect(c,39,25+i*6,40,3,1,'#071b26')
 rect(c,26,53,66,2,1,'#4fe6ff')
 rect(c,44,60,30,24,0,metal(44,30))
 for(let i=0;i<4;i++)rect(c,37,62+5*i,44,3,1,metal(37,44))
 rect(c,40,82,38,15,2,metal(40,38))
 c.fillStyle=grad(c,45,0,73,0,'#b87932','#ffe5a6','#945924')
 c.beginPath();c.moveTo(45,97);c.lineTo(73,97);c.lineTo(62,110);c.lineTo(56,110);c.fill()
 const g=c.createRadialGradient(59,111,0,59,111,18)
 g.addColorStop(0,'#fff');g.addColorStop(.24,'#16edff');g.addColorStop(1,'#00caff00')
 c.fillStyle=g;c.fillRect(40,92,38,38)
 return c.canvas
}
function print(c,w,h,d){
 const head=tool(d),cols=Math.max(1,Math.round(w/405)),width=w/cols
 const rows=6,step=h/rows,scale=Math.min(1.1,width/340,h/700)
 const edge=grad(c,0,0,0,step,'#34ddffba','#00aef54a','#2cc9ff00')
 return t=>{
  const progress=clamp(t*1.06)*rows,row=Math.min(rows-1,Math.floor(progress))
  const f=smooth(progress-row),y=h-(row+1)*step
  const x=(row%2?1-f:f)*width
  c.clearRect(0,y+step,w,h)
  c.fillStyle=grad(c,0,y+step,0,y+step*1.4,'#02c2f024','#00aeff00')
  c.fillRect(0,y+step,w,.4*step)
  for(let j=0;j<cols;j++){
   const left=j*width,cut=left+(row%2?x:0),span=width*f
   c.clearRect(cut,y,span+.1,step+1)
   c.save();c.translate(cut,y);c.fillStyle=edge;c.fillRect(0,0,span,step)
   c.fillStyle='#007ba452'
   for(let k=2;k<step;k+=4)c.fillRect(0,k,span,1)
   c.fillStyle='#86f9ff';c.fillRect(0,0,span,2)
   c.restore()
  }
  // The carriage steps up at the end of each pass, never across the page.
  const tip=y+step*(1-smooth((progress-row)*7))
  const rail=tip-73*scale
  c.fillStyle=grad(c,0,rail-9,0,rail+10,'#8198a4','#142837','#000c14','#365260')
  c.fillRect(0,rail-9,w,19)
  c.fillStyle='#9bb6c8';c.fillRect(0,rail-6,w,1)
  for(let j=0;j<cols;j++){
   const px=j*width+x
   c.fillStyle='#60faff';c.fillRect(px-1,y,2,tip-y)
   c.drawImage(head,px-59*scale,tip-111*scale,118*scale,130*scale)
  }
 }
}
// A sprue branches into four gates. The irregular fronts follow each gate
// into its cavity. Draw all bands in a batch so adjoining fronts merge.
function mould(c,w,h){
 const roots=[[.28,.29],[.72,.29],[.28,.71],[.72,.71]]
 const runner=new Path2D()
 runner.moveTo(w*.5,0);runner.lineTo(w*.5,h*.71)
 for(const y of [.29,.71]){
  runner.moveTo(w*.28,h*y);runner.lineTo(w*.72,h*y)
 }
 const fluid=grad(c,0,0,w*.87,h*.31,'#00283a','#0183b0','#4ac7de','#085171','#052c4d','#0793ba','#56e5ed','#0078a0','#062942')
 const reflection=grad(c,0,h*.12,w,h*.86,'#93ffffb0','#003d6540','#e4ffff88','#06254851','#008ee650')
 function front(k){
  const path=new Path2D()
  if(k<=0)return path
  roots.forEach(([x,y],j)=>{
   const radius=.51*k
   for(let i=0;i<=112;i++){
    const a=i*Math.PI/56
    const r=radius*(1+.081*Math.sin(5*a+j+k*1.6)+.046*Math.sin(9*a+j-k*2)+.02*Math.cos(14*a-k))
    const X=w*(x+r*Math.cos(a)),Y=h*(y+r*Math.sin(a))
    if(i)path.lineTo(X,Y);else path.moveTo(X,Y)
   }
   path.closePath()
  })
  return path
 }
 return t=>{
  c.lineCap='round';c.lineJoin='round'
  for(const [size,color] of [[19,'#536d7f'],[16,'#06121b'],[10,'#142b3b']]){
   c.lineWidth=size;c.strokeStyle=color;c.stroke(runner)
  }
  c.save();c.beginPath();c.rect(0,0,w,h*smooth(t*3));c.clip()
  c.strokeStyle='#00c7ff';c.lineWidth=10;c.stroke(runner)
  c.strokeStyle='#91ffff';c.lineWidth=2;c.stroke(runner);c.restore()
  for(const [x,y] of roots)bolt(c,x*w,y*h,15)
  const u=clamp((t-.2)/.57)
  c.save();c.beginPath();c.roundRect(16,16,w-32,h-32,18);c.clip()
  const core=clamp((t-.31)/.5)
  c.fillStyle='#001c2c';c.fill(front(u))
  c.fillStyle='#57ceef';c.fill(front(u-.008))
  c.fillStyle='#e8ffff';c.fill(front(u-.014))
  c.fillStyle=fluid;c.fill(front(u-.021))
  c.fillStyle=reflection;c.fill(front(u-.039))
  if(core>0){
   c.fillStyle='#004366';c.fill(front(core+.014))
   c.fillStyle='#87f7ff';c.fill(front(core+.006))
   c.globalCompositeOperation='destination-out'
   c.fillStyle='#000';c.fill(front(core))
  }
  c.restore()
  // Release the retaining plates once the fill reaches the outer edges.
  const release=smooth((t-.81)/.19)*18
  if(release){
   c.clearRect(0,0,w,h)
   c.fillStyle='#385366'
   c.fillRect(0,-release,w,17);c.fillRect(0,h-17+release,w,17)
   for(const dir of [-1,1]){
    const x=dir<0?-release:w-17+release
    rect(c,x,0,17,h,2,grad(c,x,0,x+17,0,'#637e8e','#1e3a4c','#0b1b2a'))
    for(const y of [26,h*.5,h-26])bolt(c,x+9,y,6)
   }
  }
 }
}
let stopActive
export function stopBuild(){stopActive?.()}
export function manufacture(cast,initial=false){
 if(!window.CanvasRenderingContext2D?.prototype.roundRect)return
 stopBuild()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden)return
 const w=innerWidth,h=innerHeight
 if(w<150||h<180)return
 const d=Math.min(devicePixelRatio,1.5,Math.sqrt(1800000/(w*h)))
 const c=surface(w,h,d),canvas=c.canvas
 const plate=bed(w,h,d,cast)
 const animate=cast?mould(c,w,h):print(c,w,h,d)
 canvas.setAttribute('aria-hidden','true')
 canvas.className='manufacture'
 document.body.append(canvas)
 const events=['pointerdown','keydown','wheel','pagehide','orientationchange']
 let start,frame,timeout
 function stop(){
  clearTimeout(timeout);cancelAnimationFrame(frame)
  canvas.remove()
  for(const event of events)window.removeEventListener(event,stop)
  if(stopActive===stop)stopActive=null
 }
 function draw(now){
  start??=now
  const t=(now-start)/(initial?1460:1040)
  if(t>=1){stop();return}
  c.drawImage(plate,0,0,w,h)
  animate(t)
  frame=requestAnimationFrame(draw)
 }
 stopActive=stop
 for(const event of events)window.addEventListener(event,stop,{passive:true})
 timeout=setTimeout(stop,2000)
 draw(performance.now())
}
