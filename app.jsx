import About from './About'
import {demoFile} from './demoFiles'
import {transfer} from './transfer'
import {Gallery,localMedia} from './Media'
import {useRoute} from './Motion'
import Service from './Services'
import Dashboard from './Dashboard'
import {Materials} from './Studio'
import QuoteSection from './Quote'
import Facility from './Facility'
import Guide from './Guide'
import React,{useState as state,useEffect as effect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {mount} from './model'
import '@fontsource/montserrat/latin-400.css'
import '@fontsource/montserrat/latin-700.css'
import '@fontsource/roboto-mono/latin-400.css'
import './style.css'
import './refinement.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import './design-v2.css'
import seed from './catalogue.json'
import siteCopy from './siteCopy.cjs'
const shared=!!window.sharedCMS
async function remote(path,data,key){
 const r=await fetch('/api/cms?op='+path,data?{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(data)}:{})
 if(!r.ok)throw Error(r.status===403?'Incorrect password':r.status===400?'Check your entries.':'CMS unavailable. Please try again.')
 return r.json()
}
async function api(path,data,key){
 if(shared){
  if(path==='site')return remote(path).catch(()=>seed)
  if(path==='manage'||path==='thumbnail')return remote(path,data,key)
  if(path==='media'){
   if(!data)return remote(path)
   return remote(path,await transfer(data,(op,v)=>remote(op,v,key)),key)
  }
  if(path==='admin'||path==='save'){
   const site=await remote(path,data,key)
   return {site,messages:JSON.parse(localStorage.getItem('af-demo')||'{}').messages||[]}
  }
 }
if(path==='manage')return localMedia()
if(path==='media')return localMedia(data)
const saved=JSON.parse(localStorage.getItem('af-demo')||'null')||{site:seed,messages:[]}
saved.site=siteCopy(saved.site)
if(path==='lead'){
 const lead=saved.messages.find(m=>m.id===data.id)
 if(!lead)throw Error('Refresh the inbox and try again.')
 Object.assign(lead,data)
}
if(path==='clearSamples')saved.messages=saved.messages.filter(m=>!m.sample)
if(path==='samples'&&!saved.messages.some(m=>m.sample)){
 const day=i=>new Date(Date.now()+86400000*i).toISOString()
 ;['New','Reviewing','Quoted','Won','Reviewing'].forEach((stage,i)=>saved.messages.push({sample:true,id:901+i,email:['design','parts','studio','ops','projects'][i]+'@example.com',stage,created:day(-i).slice(0,19),message:[seed.service1,seed.service2,seed.service4,seed.service5,seed.service3][i]+' — '+['12 nylon brackets','30 enclosures','Display model at 1:50 scale','Two inspection fixtures','Replacement housing'][i],amount:[null,null,18500,24000,null][i],due:i===1||i===2?day(i-1).slice(0,10):''}))
}
if(path==='site')return saved.site
if(path==='resetText')saved.site=seed
if(path==='save')saved.site=data
if(path==='contact'){
 const id=Date.now(),file=data.localFile
 const entry={id,created:new Date().toISOString().slice(0,19),email:data.email,message:data.service+' — '+data.message}
 if(file){
  try{await demoFile(id,file)}catch{throw Error('Could not save the model. Check available browser storage and retry.')}
  entry.localAttachment=true
  entry.filename=file.name
 }
 saved.messages.unshift(entry)
 try{localStorage.setItem('af-demo',JSON.stringify(saved))}
 catch{if(file)await demoFile(id,null);throw Error('Browser storage full. Enquiry was not saved.')}
 return
}
localStorage.setItem('af-demo',JSON.stringify(saved))
return shared?{...saved,site:await remote("site")}:saved
}
const logo=<a href="/"><img src="/logo.jpg" width="531" height="181" style={{height:"auto"}} alt="Additive Factory" decoding="async"/></a>
function Model(){
const ref=useRef(),input=useRef(),[mode,set]=state(2),[available,setAvailable]=state(true)
const instance=useRef(),modeRef=useRef(mode)
modeRef.current=mode
effect(()=>{
 let visible=false,disposed=false,job=0
 const start=()=>{if(disposed||!visible||instance.current||document.documentElement.classList.contains('af-printing'))return;cancelAnimationFrame(job);job=requestAnimationFrame(()=>{if(!disposed&&visible&&!instance.current)instance.current=mount(ref.current,modeRef.current,setAvailable,input.current,document.querySelector(".journeyTarget"))})}
 const seen=new Map(),io=new IntersectionObserver(entries=>{for(const entry of entries)seen.set(entry.target,entry.isIntersecting);visible=[...seen.values()].some(Boolean);start()},{rootMargin:'0px'})
 io.observe(ref.current);const target=document.querySelector('.journeyTarget');if(target)io.observe(target);window.addEventListener('afprintend',start)
 return()=>{disposed=true;cancelAnimationFrame(job);io.disconnect();window.removeEventListener('afprintend',start);instance.current?.dispose()}
},[])
effect(()=>instance.current?.setMode(mode),[mode])
return <aside className="knotHero"><div className="knotStage" aria-hidden="true"><canvas className="heroModel" ref={ref}/></div><div className="knotInteraction" ref={input} tabIndex={available?0:-1} role="group" aria-label="Interactive 3D knot. Drag or use arrow keys to rotate, pinch or use plus and minus to zoom, Home to reset."/>{available&&<div className="knotTools"><div className="knotModes" role="group" aria-label="Knot viewing mode">{['CAD','Layers','Finished'].map((label,i)=><button key={label} aria-pressed={mode===i} onClick={()=>set(i)}>{label}</button>)}</div><div className="knotActions"><small className="knotHint"><span className="desktopOrbitHint">Drag to rotate · Ctrl + scroll to zoom</span><span className="mobileOrbitHint">Drag to rotate · Pinch to zoom</span></small><div className="knotViewActions"><button className="knotReset" onClick={()=>instance.current?.resetView()} aria-label="Reset view of knot">Reset view</button><button className="knotReplay" aria-label="Replay knot formation" onClick={()=>{set(2);instance.current?.replay()}}>↻ Replay</button></div></div></div>}</aside>}
function Site(){
const [material,select]=state('Help me choose')
const [d,set]=state(()=>siteCopy(seed)),[open,toggle]=state(false)
effect(()=>{api('site').then(set).catch(()=>{})},[])
const {path,current}=useRoute(d)
if(!d)return d===false?'Unable to load website. Please reload.':logo
return <><header>{logo}<nav className={open?'open':''} onClick={()=>toggle(false)}><a href="/#infrastructure">Workshop</a><a href="/#services">Services</a><a href="/#materials">Materials</a><a href="/#industries">Industries</a><a href="/gallery/">Our work</a><a href="/#about">About us</a></nav><a className="cta" href="#contact">Get a quote ↗</a><button className="menu" aria-expanded={open} aria-label="Menu" onClick={()=>toggle(!open)}>{open?'×':'☰'}</button></header>
<main key={path} tabIndex={-1}>{/^\/gallery\/?$/.test(location.pathname)?null:current>=0?<Service id={current} d={d}/>:<><div className="hero"><article><small>3D PRINTING & CUSTOM PARTS · MUMBAI</small><h1>{d.headline.replace(/\.$/,'')}<em>{d.headline.endsWith('.')?'.':''}</em></h1><p>{d.intro}</p><div className="heroLinks"><a className="cta" href="#services">Find the right service ↓</a><a className="heroWork" href="/gallery/">Explore our work ↗</a></div></article><Model/></div>
<section id="services"><div className="journeyIntro"><div className="journeyCopy"><small>SERVICES</small><h2>What do you need?</h2><p>Choose the closest example to see how it works. If you’re unsure, <a className="helpLink" href="#contact">describe your idea</a> and we’ll help you choose.</p><a className="journeyLink" href="#service-options">Explore manufacturing services ↓</a></div><div className="journeyVisual"><div className="journeyTarget" aria-hidden="true"/><div className="journeySteps" aria-label="From digital model to finished part"><span data-step="cad">Digital model</span><span data-step="layers">Sliced layers</span><span data-step="finished">Finished part</span></div></div></div><div className="journeyServices" id="service-options"><Guide d={d}/></div></section>
<Facility d={d}/><Materials select={select}/><section id="industries"><small>INDUSTRIES</small><h2>What people make</h2><p>Choose an industry to see an example, from a toy car with moving wheels to a model of a room.</p><Guide d={d} industry/></section>
<About d={d}/>
</>}<Gallery site={d} api={api} page={current}/><QuoteSection current={current} d={d} material={material} select={select} demo={true} submit={data=>api('contact',data)}/></main><footer>{logo}<a href="/admin/">{shared?"CMS":"Demo CMS"}</a><nav className="social"><a href="https://www.linkedin.com/company/additivefactory/">LinkedIn</a><a href="https://www.instagram.com/additivefactory.in">Instagram</a><a href="https://www.youtube.com/@additivefactory">YouTube</a></nav><a href="#">Back to top ↑</a></footer></>}
createRoot(document.querySelector('#root')).render(location.pathname.startsWith('/admin')?<Dashboard api={api} demo={!shared} shared={shared}/>:<Site/>)


