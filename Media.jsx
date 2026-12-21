import {finishEntrance} from './Motion'
import React,{useState,useEffect} from 'react'

export function localMedia(items){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('af-media',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('photos')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result, tx=db.transaction('photos',items?'readwrite':'readonly'),s=tx.objectStore('photos')
   const req=items?s.put(items,'gallery'):s.get('gallery')
   tx.oncomplete=()=>{db.close();resolve(items||req.result||[])}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function resize(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760)throw Error('Choose a JPG, PNG or WebP up to 10 MB.')
 const image=await createImageBitmap(file)
 const scale=Math.min(1,1440/Math.max(image.width,image.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(image.width*scale))
 canvas.height=Math.max(1,Math.round(image.height*scale))
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
 image.close()
 const src=canvas.toDataURL('image/webp',.83)
 if(src.length>1800000)throw Error('Please try a smaller photo.')
 return src
}
import {useRef} from 'react'
import {decodePreview,parseModel,parseModelAsync,Viewer} from './Studio'
import './gallery.css'
const focal=p=>({objectPosition:(p.x??50)+'% '+(p.y??50)+'%'})
const category=(p,site)=>p.page>=0?site['service'+(p.page+1)]:''
const name=p=>p.title||p.alt
const published=x=>x.published!==false
const featured=x=>x.featured??(x.page===-1)
const encode=blob=>new Promise((ok,bad)=>{
 const reader=new FileReader()
 reader.onload=()=>ok(reader.result)
 reader.onerror=bad
 reader.readAsDataURL(blob)
})
async function prepare(file){
 const format=file.name.split('.').pop().toLowerCase()
 if(!['stl','obj'].includes(format)||file.size>(format==='obj'?8:50)*1048576)throw Error('Choose a binary STL up to 50 MB or OBJ up to 8 MB.')
 const buffer=await file.arrayBuffer()
 if(file.size>8388608&&new DataView(buffer).getUint32(80,true)*50+84!==file.size)throw Error('Large STL files must be binary.')
 parseModel(buffer,file.name)
 const parts=[]
 for(let pos=0;pos<file.size;pos+=2097152)parts.push(await encode(file.slice(pos,pos+2097152)))
 return {parts,format}
}
export function Images({api,auth,site,demo}){
 const [items,set]=useState(null),[busy,lock]=useState(false),[msg,say]=useState(''),[index,pick]=useState(0)
 const drag=useRef()
 useEffect(()=>{api('manage',{},auth).then(async list=>{
  for(const x of list)if(!published(x)&&x.src.startsWith('/api/cms')){
   const read=async s=>(await api('thumbnail',{id:s.split('id=')[1]},auth)).src
   x.src=await read(x.src);x.angles=await Promise.all((x.angles||[]).map(read))
  }
  set(list)
 }).catch(()=>say('Could not load projects. Please sign in again.'))},[])
 const p=items?.[index]
 function change(list){set(list);say('Unsaved changes')}
 function edit(fields){change(items.map((v,i)=>i===index?{...v,...fields}:v))}
 function move(i,j){
  if(i==null||j<0||j>=items.length)return
  const list=items.slice()
  list.splice(j,0,...list.splice(i,1));change(list);pick(j)
 }
 async function upload(e,kind){
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  lock(true)
  try{
   if(kind==='model')edit(await prepare(file))
   else{
    const src=await resize(file)
    if(kind==='new'){pick(items.length);change([...items,{src,page:-1,alt:'',featured:true,published:false}])}
    if(kind==='cover')edit({src})
    if(kind==='angle')edit({angles:[...(p.angles||[]),src]})
   }
  }catch(err){say(err.message||'Unable to read this file.')}finally{lock(false)}
 }
 async function save(e){
  e.preventDefault()
  const missing=items.findIndex(x=>!x.alt.trim())
  if(missing>=0){pick(missing);say('Add alt text for this cover.');return}
  lock(true)
  try{
   if(!window.sharedCMS&&!demo&&JSON.stringify(items.map(({parts,...x})=>x)).length>11000000)throw Error('Photos exceed the local server limit of 11 MB.')
   const saved=await api('media',items,auth)
   set(items.map((x,i)=>({...x,parts:saved[i].parts})))
   say(demo?'Saved in this browser.':'Projects saved.')
  }catch(err){say('Save failed. '+err.message)}finally{lock(false)}
 }
 const photo=(label,kind)=><label>{label}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e,kind)}/></label>
 return <form className="panel collection" onSubmit={save}>
 <h2>Project gallery</h2><p>Drag to reorder or use the arrows. The first six featured projects appear on the homepage. New entries start as drafts.</p>
 {items&&<fieldset disabled={busy}>
 {items.length<24&&photo('New project · choose a cover','new')}
 <div className="catalog">{items.map((v,i)=><button key={i} type="button" draggable onDragStart={()=>drag.current=i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(drag.current,i);drag.current=null}} onDragEnd={()=>drag.current=null} aria-pressed={i===index} onClick={()=>pick(i)}><img draggable={false} src={v.src} alt=""/>{name(v)||'Untitled'}{!published(v)&&' · Draft'}</button>)}</div>
 {p&&<div className="productEdit"><div>
 <img className="crop" src={p.src} style={focal(p)} alt={p.alt}/>
 {['x','y'].map(k=><label key={k}>{k==='x'?'Horizontal':'Vertical'} focus<input type="range" min="0" max="100" value={p[k]??50} onChange={e=>edit({[k]:+e.target.value})}/></label>)}
 {photo('Replace cover','cover')}
 <div className="catalog">{p.angles?.map((url,i)=><button key={i} type="button" onClick={()=>edit({angles:p.angles.filter((_,j)=>i!==j)})}><img src={url} alt=""/>Remove angle {i+1}</button>)}</div>
 {!(p.angles?.length>=5)&&photo('Add another angle','angle')}
 <label>Public 3D preview · STL or OBJ<input type="file" accept=".stl,.obj" onChange={e=>upload(e,'model')}/></label>
 {!!p.parts?.length&&<button type="button" onClick={()=>edit({parts:[],format:''})}>Remove {p.format.toUpperCase()} model ×</button>}
 <p>Anyone can download a published model. Only use files cleared for public display.</p>
 </div><div>
 <label>Service<select value={p.page} onChange={e=>edit({page:+e.target.value,featured:featured(p)})}>{[-1,0,1,2,3,4].map(i=><option key={i} value={i}>{i<0?'General':site['service'+(i+1)]}</option>)}</select></label>
 {Object.entries({title:'Product name',alt:'Cover alt text (required)',description:'Description',technology:'Technology',material:'Material',finish:'Finish',industry:'Industry'}).map(([k,l])=>{const Field=k==='description'?'textarea':'input';return <label key={k}>{l}<Field maxLength={k==='description'?1200:140} value={p[k]||''} onChange={e=>edit({[k]:e.target.value})}/></label>})}
 <label><input type="checkbox" checked={featured(p)} onChange={e=>edit({featured:e.target.checked})}/> Feature on homepage</label>
 <label><input type="checkbox" checked={published(p)} onChange={e=>edit({published:e.target.checked})}/> Published</label>
 <button type="button" disabled={!index} onClick={()=>move(index,index-1)}>← Earlier</button>
 <button type="button" disabled={index===items.length-1} onClick={()=>move(index,index+1)}>Later →</button>
 <button type="button" onClick={()=>{if(confirm('Remove this project when you save?')){change(items.filter((_,i)=>i!==index));pick(0)}}}>Delete project</button>
 </div></div>}
 <button className="primary">Save projects</button></fieldset>}
 <p role="status">{busy?'Processing…':msg}</p></form>
}
const previews=new Map()
function ModelView({project}){
 const [webgl,renderer]=useState(false),[model,set]=useState(),[wire,toggle]=useState(false),[progress,update]=useState('Preparing 3D preview…')
 useEffect(()=>{
  const controller=new AbortController(),signal=controller.signal
  async function load(){
   const key=project.previewId
   if(key){
    if(previews.has(key))return set(previews.get(key))
    try{
     const response=await fetch('/api/cms?op=preview&id='+key,{signal})
     if(response.ok){
      const result=decodePreview(await response.arrayBuffer())
      if(signal.aborted)return
      if(previews.size>=3)previews.delete(previews.keys().next().value)
      previews.set(key,result)
      return set(result)
     }
    }catch{if(signal.aborted)return}
   }
   const chunks=[]
   let next=0,done=0
   async function download(){
    while(next<project.parts.length){
     const i=next++,id=project.parts[i]
     const r=await fetch(id.startsWith('data:')?id:'/api/cms?op=part&id='+id,{signal})
     if(!r.ok)throw Error()
     chunks[i]=await r.arrayBuffer()
     update('Loading model · '+Math.round(++done*100/project.parts.length)+'%')
    }
   }
   await Promise.all(Array.from({length:4},download))
   const data=await new Blob(chunks).arrayBuffer()
   if(!signal.aborted)set(await parseModelAsync(data,'preview.'+project.format))
  }
  load().catch(()=>{if(!signal.aborted)set(false)})
  return()=>controller.abort()
 },[project])
 if(!model)return <p role="status">{model===false?'Preview unavailable. Select a photo below.':progress}</p>
 const modes=webgl&&model.obj.children.some(m=>m.userData.lineView)?[[false,'Solid'],['grid','Grid'],[true,'Mesh']]:[[false,'Solid'],[true,'Mesh']]
 return <div className="scanModel"><Viewer id={6} value={0} shape={model.obj} wire={wire} onRenderer={renderer} scan/>
 <div className="viewModes" role="group" aria-label="Model display">{modes.map(([mode,label])=><button key={label} aria-pressed={wire===mode} onClick={()=>toggle(mode)}>{label}</button>)}</div><span className="modeHint">{wire===false?'Solid shows the outside of the part.':wire==='grid'?'Grid lines help you follow the curves.':'Mesh shows the triangles that form the preview.'}</span></div>
}
function Details({p,site,close}){
 const ref=useRef(),start=useRef(),[index,show]=useState(0)
 const photos=[p.src,...(p.angles||[])]
 const step=n=>show(i=>(i+n+photos.length)%photos.length)
 useEffect(()=>{
  const dialog=ref.current
  dialog.showModal()
  return()=>dialog.close()
 },[])
 function quote(){
  const form=document.querySelector('#contact form')
  const service=form?.elements.namedItem('service'),message=form?.elements.namedItem('message')
  if(service&&category(p,site))service.value=category(p,site)
  if(message&&!message.value)message.value='I would like a quote for a project similar to '+name(p)+'. '
  close();document.getElementById('contact')?.scrollIntoView()
 }
 return <dialog className="workDetail" ref={ref} aria-label={name(p)} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}} onKeyDown={e=>{if(index>=0&&e.key==='ArrowRight')step(1);if(index>=0&&e.key==='ArrowLeft')step(-1)}}>
 <div className="detailGrid"><button className="dismiss" aria-label="Close project" onClick={close}>×</button>
 <div className="projectStage">
 {index<0?(p.illustrative?<Viewer id={p.scene} value={p.value}/>:<ModelView project={p}/>):<img key={index} src={photos[index]} alt={index?name(p)+' · view '+(index+1):p.alt} onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>45)step(dx<0?1:-1)}}/>}
 <div className="angles">{photos.map((src,i)=><button key={i} aria-label={'Photo '+(i+1)} aria-pressed={index===i} onClick={()=>show(i)}><img src={src} alt=""/></button>)}{(p.illustrative||!!p.parts?.length)&&<button aria-pressed={index===-1} onClick={()=>show(-1)}>3D view</button>}</div>
 </div>
 <div className="specs"><small>{p.illustrative?'ILLUSTRATIVE PROJECT · '+category(p,site):category(p,site)||'PROJECT GALLERY'}</small><h2>{name(p)}</h2><p>{p.description}</p>
 <dl>{['technology','material','finish','industry'].map(k=>p[k]&&<div key={k}><dt>{k}</dt><dd>{p[k]}</dd></div>)}</dl>
 <button className="cta" onClick={quote}>Request a similar project ↗</button></div></div>
 </dialog>
}
// Preview-only fixtures. These are illustrative renders, not customer projects.
// They are never written to CMS or browser project storage.
const sampleProjects=[
 {title:'Nylon mounting flange',alt:'Illustrative nylon flange with bolt holes and reinforcing ribs',src:'/studio/material-0.webp',page:0,scene:5,value:0,technology:'SLS 3D printing',material:'Nylon',finish:'As printed',industry:'Industrial applications',description:'Example of a functional mounting flange with a reinforced hub and bolt pattern. Explore the geometry in the interactive viewer.'},
 {title:'Moulded polyurethane component',alt:'Illustrative orange polyurethane flange',src:'/studio/material-3.webp',page:1,scene:5,value:3,technology:'Vacuum casting',material:'Polyurethane',finish:'Moulded',description:'Example of a matching component suitable for discussing short-run moulded copies.'},
 {title:'Reverse-engineered bracket',alt:'Illustrative bracket undergoing a digital scanning pass',src:'/studio/process-2.webp',page:2,scene:2,value:2.98,technology:'Reverse engineering',description:'Example of reproducing an existing bracket by measuring its surface and creating a CAD model.'},
 {title:'Architectural scale model',alt:'Illustrative interior room model with miniature furniture',src:'/studio/process-15.webp',page:3,scene:15,value:2.98,technology:'Scale modelling',industry:'Architecture & interiors',description:'Example of a scaled room layout for reviewing space, proportions and furniture placement.'},
 {title:'Positioning and inspection fixture',alt:'Illustrative blue bracket between positioning fixtures',src:'/studio/process-4.webp',page:4,scene:4,value:2.98,technology:'Jigs & fixtures',industry:'Factory automation',description:'Example of a fixture designed to locate a component repeatedly during inspection or assembly.'},
 {title:'Drone housing prototype',alt:'Illustrative drone housing with separated cover and frame',src:'/studio/process-13.webp',page:0,scene:13,value:2.98,technology:'3D printing',industry:'Drones & robots',description:'Example of a housing prototype for checking component clearances and assembly fit.'}
].map(p=>({...p,illustrative:true,featured:true,published:true}))
let recent,expires=0
export function Gallery({api,page,site}){
 const full=/^\/gallery\/?$/.test(location.pathname)
 const [items,set]=useState(()=>Date.now()<expires?recent:undefined),[filter,select]=useState(null),[active,open]=useState()
 const root=useRef()
 const [orbit,setOrbit]=useState(false),[position,setPosition]=useState(0)
 const swipe=useRef(null)
 useEffect(()=>{
  if(items)return
  let active=true
  api('media').then(list=>{recent=[...(Array.isArray(list)?list.filter(published):[]),...sampleProjects];expires=Date.now()+30000;if(active)set(recent)}).catch(()=>{if(active)set(sampleProjects)})
  return()=>{active=false}
 },[])
 useEffect(()=>{if(full&&items!==undefined)finishEntrance()},[full,items])
 useEffect(()=>{
  if(!root.current)return
  const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('arrived')}))
  io.observe(root.current);return()=>io.disconnect()
 },[items])
 if(!items?.length)return full?<section><h1>Our work</h1><p>{items===false?'Gallery unavailable. Please reload.':items?'New projects coming soon.':'Loading projects…'}</p></section>:null
 const pool=full?items:page<0?items.filter(featured):items.filter(x=>x.page===page)
 if(!pool.length)return null
 const list=pool.filter(p=>filter===null||p.page===filter).slice(0,full?24:6)
 const Title=full?'h1':'h2'
 return <section ref={root} className="portfolio" id="gallery">
 <small>PROJECT GALLERY</small><div className="workTitle"><Title>{full?'Our work':'Built at Additive Factory'}<em>.</em></Title>
 {!full&&<a href="/gallery/">View all projects ↗</a>}</div>
 {page<0&&pool.some(p=>p.page>=0)&&<div className="workFilters">{[null,...new Set(pool.map(p=>p.page))].map(i=><button key={String(i)} aria-pressed={filter===i} onClick={()=>{select(i);setPosition(0)}}>{i===null?'All':i===-1?'General':site['service'+(i+1)]}</button>)}</div>}
 <p>Open a project to view its details and available 3D models. Entries marked Example are illustrative renders for this preview, not completed client projects.</p>
 {list.length>1&&<div className="galleryViewSwitch" role="group" aria-label="Gallery layout"><button aria-pressed={!orbit} onClick={()=>setOrbit(false)}>Grid</button><button aria-pressed={orbit} onClick={()=>{setPosition(0);setOrbit(true)}}>3D gallery</button></div>}
 {orbit&&list.length>1?<div className="orbitGallery" onPointerDown={e=>{swipe.current=e.clientX}} onPointerUp={e=>{if(swipe.current!==null&&Math.abs(e.clientX-swipe.current)>45){setPosition(v=>(v+(e.clientX<swipe.current?1:-1)+list.length)%list.length)}swipe.current=null}} onPointerCancel={()=>swipe.current=null}>
 <div className="orbitStage">{list.map((p,i)=>{let delta=(i-position%list.length+list.length)%list.length;if(delta>list.length/2)delta-=list.length;return <button key={i} className="orbitCard tile" style={{'--offset':delta,'--distance':Math.abs(delta),zIndex:10-Math.abs(delta)}} hidden={Math.abs(delta)>2} tabIndex={delta===0?0:-1} aria-label={delta===0?'Open '+name(p):'Focus '+name(p)} onClick={()=>delta===0?open(p):setPosition(i)}><img src={p.src} alt={p.alt} style={focal(p)} loading="lazy"/><span className="tileText"><span>{p.illustrative?'Example · ':''}{p.technology||category(p,site)}</span><strong>{name(p)}</strong></span></button>})}</div>
 <div className="orbitControls"><button aria-label="Previous project" onClick={()=>setPosition(v=>(v-1+list.length)%list.length)}>←</button><span aria-live="polite">{position%list.length+1} / {list.length}</span><button aria-label="Next project" onClick={()=>setPosition(v=>(v+1)%list.length)}>→</button><button onClick={()=>open(list[position%list.length])}>View project ↗</button></div></div>:<div className="mosaic" key={String(filter)}>{list.map((p,i)=><button key={i} className="tile" style={{'--delay':(i%6)*60+'ms'}} onClick={()=>open(p)}>
 <img src={p.src} alt={p.alt} style={focal(p)} loading="lazy"/>
 <span className="tileIndex">{String(i+1).padStart(2,'0')}{p.illustrative?' / SAMPLE':p.parts?.length?' / 3D':''}</span>
 <span className="tileText"><span>{p.illustrative?'Example · ':''}{p.technology||category(p,site)}</span><strong>{name(p)}</strong></span><span className="launch" aria-hidden="true">↗</span>
 </button>)}</div>}
 {active&&<Details p={active} site={site} close={()=>open(null)}/>}</section>
}

