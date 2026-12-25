// The transparent areas reveal the real, already-mounted destination.
// Cache the embossed surface so only the deposition edge changes.
const clamp=x=>Math.min(1,Math.max(0,x))
function surface(w,h,d){
 const el=document.createElement('canvas')
 el.width=Math.round(w*d);el.height=Math.round(h*d)
 const c=el.getContext('2d')
 c.scale(d,d)
 return c
}
function grad(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v)
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
 return g
}
// A single impression of the live layout, measured once per navigation.
function bed(w,h,d,cast){
 const c=surface(w,h,d)
 c.fillStyle=grad(c,0,0,w,h,'#fafcfd','#e8eff3','#f6fafb')
 c.fillRect(0,0,w,h)
 const range=document.createRange()
 const ink=grad(c,0,0,w,h,'#c0d3df','#f9fcff','#dae6ea','#fff')
 for(const el of document.querySelectorAll('main h1,main h2,main .cta,main .serviceGoal')){
  const b=el.getBoundingClientRect()
  if(b.bottom<0||b.top>h||!b.width||!b.height)continue
  const shape=(x,y,color)=>{
   c.fillStyle=color
   if(el.matches('.cta')){
    c.beginPath();c.roundRect(b.left+x,b.top+y,b.width,b.height,parseFloat(getComputedStyle(el).borderRadius)||8);c.fill()
    return
   }
   const nodes=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
   while(nodes.nextNode()){
    const t=nodes.currentNode,s=getComputedStyle(t.parentElement)
    c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily
    c.letterSpacing=s.letterSpacing==='normal'?'0px':s.letterSpacing
    c.textBaseline='middle'
    for(const part of t.data.matchAll(/\S+/g)){
     range.setStart(t,part.index);range.setEnd(t,part.index+part[0].length)
     const r=range.getBoundingClientRect()
     if(r.width)c.fillText(part[0],r.left+x,r.top+r.height*.51+y,r.width)
    }
   }
  }
  shape(0,cast?1.5:-1.5,'#fff')
  shape(0,cast?-1.5:2,'#9eadb85e')
  shape(0,0,ink)
 }
 if(!cast){
  c.fillStyle='#5779900b'
  for(let y=0;y<h;y+=3)c.fillRect(0,y,w,.75)
 }
 return c.canvas
}
function print(c,w,h,d){
 // Deposited lines alternate direction and settle into the actual pixels.
 const pitch=3,depth=Math.min(135,h*.19),run=Math.min(w*.24,200)
 const skin=surface(w,depth+run+10,d)
 const g=grad(skin,0,0,0,depth,'#008eb000','#009ac516','#00b8e93b','#51d6f500')
 skin.fillStyle=g;skin.fillRect(0,0,w,depth)
 for(let i=0;i<depth;i+=pitch){
  skin.fillStyle='rgba(0,95,142,'+(.19*Math.sin(Math.PI*i/depth))+')';skin.fillRect(0,i,w,.8)
  skin.fillStyle='rgba(255,255,255,'+(.7*Math.sin(Math.PI*i/depth))+')';skin.fillRect(0,i+1,w,.8)
 }
 return t=>{
  const p=t*(1.1+t*(.6-.7*t))
  const y=h+depth-(h+depth*2+run+16)*p
  const edge=new Path2D()
  edge.moveTo(0,h);edge.lineTo(0,y)
  const end=Math.ceil(run/pitch)
  for(let i=1;i<=end;i++){
   const x=w*i/end
   edge.lineTo(x,y+(i-1)*pitch);edge.lineTo(x,y+i*pitch)
  }
  edge.lineTo(w,h);edge.closePath()
  c.save();c.clip(edge);c.clearRect(0,0,w,h)
  c.transform(1,run/w,0,1,0,y)
  c.drawImage(skin.canvas,0,0,w,depth+run+10)
  c.restore()
  // Thin uncured edges, with highlights travelling along each new strand.
  const line=grad(c,0,0,w,0,'#00aed811','#007eac','#58dfff','#00a4cf44')
  c.save();c.translate(0,y)
  for(let i=1;i<=end;i++){
   const x=i/end*w
   const a=Math.sin(i/end*Math.PI)
   c.globalAlpha=a*a
   c.fillStyle=line
   c.fillRect(x-run,i*pitch,run,1.3)
   c.fillStyle='#fff';c.fillRect(x-8,i*pitch,8,1.3)
  }
  c.restore()
 }
}
function mould(c,w,h){
 // A single inlet feeds a continuous curved meniscus. Its thickness is
 // measured in CSS pixels so the reflective rim stays fine on wide screens.
 const R=Math.hypot(w*.54,h),n=Math.ceil(w/5)
 const gloss=grad(c,0,0,w,0,'#17769a','#97edff','#efffff','#42c4e7','#117c9e','#c0fcff','#1286ad')
 return t=>{
  const r=(t*(.88+.12*t))*(R*1.1+75)
  const path=new Path2D()
  path.moveTo(-60,-h);path.lineTo(w+60,-h)
  for(let i=n+12;i>=-12;i--){
   const x=w*i/n,dx=x-w*.5
   const a=Math.atan2(dx,Math.max(1,r))
   const radius=r*(1+.042*Math.sin(a*9+t*3)+.014*Math.cos(a*16-t*4))
   const y=Math.sqrt(Math.max(0,radius*radius-dx*dx))
   path.lineTo(x,y)
  }
  path.closePath()
  c.save();c.clip(path);c.clearRect(0,0,w,h)
  c.lineJoin='round'
  for(const [size,color] of [[88,'#008eb009'],[50,'#008eb011'],[25,'#00acdc22'],[14,gloss],[9,'#ffffffcf'],[6,gloss],[2,'#0c567c88']]){
   c.strokeStyle=color;c.lineWidth=size;c.stroke(path)
  }
  c.restore()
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
  const t=(now-start)/(initial?1020:720)
  if(t>=1){stop();return}
  c.drawImage(plate,0,0,w,h)
  animate(t)
  if(t>.88)canvas.style.opacity=String(clamp((1-t)/.12))
  frame=requestAnimationFrame(draw)
 }
 stopActive=stop
 for(const event of events)window.addEventListener(event,stop,{passive:true})
 timeout=setTimeout(stop,2000)
 draw(performance.now())
}
