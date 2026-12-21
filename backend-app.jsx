import About from './About'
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
async function api(path,data,key){
if(path==='media'&&data)data=await transfer(data,(op,v)=>api(op,v,key),true)
let r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(data)}:{})
if(!r.ok)throw Error(r.status===403?'Incorrect password':r.status===429?'Try again in a minute.':'Check your entries and retry.')
return r.json()}
const logo=<a href="/"><img src="/logo.jpg" width="531" height="181" style={{height:"auto"}} alt="Additive Factory" decoding="async"/></a>
function Model(){
const ref=useRef(),[mode,set]=state(2),[available,setAvailable]=state(true)
const instance=useRef(),modeRef=useRef(mode)
modeRef.current=mode
effect(()=>{
 let visible=false,disposed=false,job=0,idleJob=0,warmAllowed=false
 const printing=()=>document.documentElement.classList.contains('af-printing')
 const start=()=>{
  if(disposed||!visible||printing())return
  if(instance.current){instance.current.start();return}
  cancelAnimationFrame(job);job=requestAnimationFrame(()=>{if(!disposed&&visible&&!instance.current)instance.current=mount(ref.current,modeRef.current,setAvailable)})
 }
 const warm=()=>{
  warmAllowed=true
  // Only prewarm an onscreen knot on devices with a spare idle window.
  // It renders its first frame behind the overlay, then pauses until reveal.
  if(disposed||!visible||!printing()||instance.current||idleJob||!window.requestIdleCallback)return
  idleJob=requestIdleCallback(deadline=>{idleJob=0;if(!disposed&&visible&&printing()&&!instance.current){
   if(deadline.timeRemaining()>=12)instance.current=mount(ref.current,modeRef.current,setAvailable,{paused:true})
   else warm()
  }})
 }
 const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible&&warmAllowed)warm();start()},{rootMargin:'0px'})
 io.observe(ref.current);window.addEventListener('afintrowarm',warm);window.addEventListener('afprintend',start)
 return()=>{disposed=true;cancelAnimationFrame(job);if(idleJob)window.cancelIdleCallback?.(idleJob);io.disconnect();window.removeEventListener('afintrowarm',warm);window.removeEventListener('afprintend',start);instance.current?.dispose()}
},[])
effect(()=>instance.current?.setMode(mode),[mode])
return <aside className="knotHero"><canvas tabIndex={available?0:-1} aria-label="3D knot forming from two curved tubes. Drag or use arrow keys to rotate, pinch or use plus and minus to zoom, Home to reset." className="heroModel" ref={ref}/>{available&&<div className="knotTools"><div className="knotModes" role="group" aria-label="Knot viewing mode">{['CAD','Layers','Finished'].map((label,i)=><button key={label} aria-pressed={mode===i} onClick={()=>set(i)}>{label}</button>)}</div><div className="knotActions"><small className="knotHint"><span className="desktopOrbitHint">Drag to rotate · Ctrl + scroll to zoom</span><span className="mobileOrbitHint">Drag to rotate · Pinch to zoom</span></small><div className="knotViewActions"><button className="knotReset" onClick={()=>instance.current?.resetView()} aria-label="Reset view of knot">Reset view</button><button className="knotReplay" aria-label="Replay knot formation" onClick={()=>{set(2);instance.current?.replay()}}>↻ Replay</button></div></div></div>}</aside>}
function Site(){
const [material,select]=state('Help me choose')
const [d,set]=state(),[open,toggle]=state(false)
effect(()=>{api('site').then(set).catch(()=>set(false))},[])
const {path,current}=useRoute(d)
if(!d)return d===false?'Unable to load website. Please reload.':logo
return <><header>{logo}<nav className={open?'open':''} onClick={()=>toggle(false)}><a href="/#infrastructure">Workshop</a><a href="/#services">Services</a><a href="/#materials">Materials</a><a href="/#industries">Industries</a><a href="/gallery/">Our work</a><a href="/#about">About us</a></nav><a className="cta" href="#contact">Get a quote ↗</a><button className="menu" aria-expanded={open} aria-label="Menu" onClick={()=>toggle(!open)}>{open?'×':'☰'}</button></header>
<main key={path} tabIndex={-1}>{/^\/gallery\/?$/.test(location.pathname)?null:current>=0?<Service id={current} d={d}/>:<><div className="hero"><article><small>3D PRINTING & CUSTOM PARTS · MUMBAI</small><h1>{d.headline.replace(/\.$/,'')}<em>{d.headline.endsWith('.')?'.':''}</em></h1><p>{d.intro}</p><a className="cta" href="#services">Find the right service ↓</a></article><Model/></div>
<section id="services"><small>SERVICES</small><h2>What do you need?</h2><p>Choose the closest example to see how it works. If you’re unsure, <a className="helpLink" href="#contact">describe your idea</a> and we’ll help you choose.</p><Guide d={d}/></section>
<Facility d={d}/><Materials select={select}/><section id="industries"><small>INDUSTRIES</small><h2>What people make</h2><p>Choose an industry to see an example, from a toy car with moving wheels to a model of a room.</p><Guide d={d} industry/></section>
<About d={d}/>
</>}<Gallery site={d} api={api} page={current}/><QuoteSection current={current} d={d} material={material} select={select} demo={false} submit={data=>api('contact',data)}/></main><footer>{logo}<nav className="social"><a href="https://www.linkedin.com/company/additivefactory/">LinkedIn</a><a href="https://www.instagram.com/additivefactory.in">Instagram</a><a href="https://www.youtube.com/@additivefactory">YouTube</a></nav><a href="#">Back to top ↑</a></footer></>}
createRoot(document.querySelector('#root')).render(location.pathname.startsWith('/admin')?<Dashboard api={api} />:<Site/>)

