import {transfer} from './transfer'
import {Gallery,localMedia} from './Media'
import {useRoute} from './Motion'
import Service from './Services'
import Dashboard from './Dashboard'
import {Materials,QuoteFields,quoteData} from './Studio'
import Facility from './Facility'
import Guide from './Guide'
import React,{useState as state,useEffect as effect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {mount} from './model'
import '@fontsource/montserrat/latin-400.css'
import '@fontsource/montserrat/latin-700.css'
import '@fontsource/roboto-mono/latin-400.css'
import './style.css'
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
 let visible=false,disposed=false,job=0
 const start=()=>{if(disposed||!visible||instance.current||document.documentElement.classList.contains('af-printing'))return;cancelAnimationFrame(job);job=requestAnimationFrame(()=>{if(!disposed&&visible&&!instance.current)instance.current=mount(ref.current,modeRef.current,setAvailable)})}
 const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()},{rootMargin:'0px'})
 io.observe(ref.current);window.addEventListener('afprintend',start)
 return()=>{disposed=true;cancelAnimationFrame(job);io.disconnect();window.removeEventListener('afprintend',start);instance.current?.dispose()}
},[])
effect(()=>instance.current?.setMode(mode),[mode])
return <aside className="knotHero"><canvas tabIndex={available?0:-1} aria-label="3D knot forming from two curved tubes. Drag or use arrow keys to rotate, pinch or use plus and minus to zoom, Home to reset." className="heroModel" ref={ref}/>{available&&<div className="knotTools"><div className="knotModes" role="group" aria-label="Knot viewing mode">{['CAD','Layers','Finished'].map((label,i)=><button key={label} aria-pressed={mode===i} onClick={()=>set(i)}>{label}</button>)}</div><div className="knotActions"><small className="knotHint"><span className="desktopOrbitHint">Drag to rotate · Ctrl + scroll to zoom</span><span className="mobileOrbitHint">Drag to rotate · Pinch to zoom</span></small><div className="knotViewActions"><button className="knotReset" onClick={()=>instance.current?.resetView()} aria-label="Reset knot view">Reset view</button><button className="knotReplay" aria-label="Replay knot formation" onClick={()=>{set(2);instance.current?.replay()}}>↻ Replay</button></div></div></div>}</aside>}
function Contact({d,material,select,current}){
const [model,setModel]=state(null)
const [msg,set]=state('')
return <form onSubmit={async e=>{e.preventDefault();let f=e.target;set('Sending…');try{await api('contact',await quoteData(f,model,false));f.reset();setModel(null);select('Help me choose');set('Thank you. Your enquiry has been received.')}catch(err){set(err.message)}}}>
<label>Which service do you need?<select name="service" defaultValue={current>=0?d["service"+(current+1)]:"Help me choose"}><option>Help me choose</option>{[1,2,3,4,5].map(i=><option key={i} value={d['service'+i]}>{d['service'+i]} — {d['need'+i]}</option>)}<option>Smoothing, colouring or assembly</option><option>Multiple services</option></select></label><QuoteFields material={material} select={select} model={model} setModel={setModel} demo={false}/><label>Email<input type="email" required name="email" placeholder="you@company.com"/></label><label>What would you like to make?<textarea required name="message" maxLength="3000" placeholder="For example, I need 15 tree ornaments about 7 cm tall by 20 December. They should be light enough to hang on a branch."/></label><button className="cta" disabled={model?.error||model?.loading||msg==='Sending…'}>Send enquiry ↗</button><p role="status">{msg}</p></form>}
function Site(){
const [material,select]=state('Help me choose')
const [d,set]=state(),[open,toggle]=state(false)
effect(()=>{api('site').then(set).catch(()=>set(false))},[])
const {path,current}=useRoute(d)
if(!d)return d===false?'Unable to load website. Please reload.':logo
return <><header>{logo}<nav className={open?'open':''} onClick={()=>toggle(false)}><a href="/#infrastructure">Workshop</a><a href="/#services">Services</a><a href="/#materials">Materials</a><a href="/#industries">Industries</a><a href="/gallery/">Our work</a><a href="/#about">About us</a></nav><a className="cta" href="#contact">Get a quote ↗</a><button className="menu" aria-expanded={open} aria-label="Menu" onClick={()=>toggle(!open)}>{open?'×':'☰'}</button></header>
<main key={path} tabIndex={-1}>{/^\/gallery\/?$/.test(location.pathname)?null:current>=0?<Service id={current} d={d}/>:<><div className="hero"><article><small>3D PRINTING & CUSTOM PARTS · MUMBAI</small><h1>{d.headline.replace(/\.$/,'')}<em>{d.headline.endsWith('.')?'.':''}</em></h1><p>{d.intro}</p><a className="cta" href="#services">Find the right service ↓</a></article><Model/></div>
<section id="services"><small>01 / SERVICES</small><h2>What do you need?</h2><p>Choose the closest example to see how it works. If you’re unsure, <a className="helpLink" href="#contact">describe your idea</a> and we’ll help you choose.</p><Guide d={d}/></section>
<Facility d={d}/><Materials select={select}/><section id="industries"><small>02 / INDUSTRIES</small><h2>What people make</h2><p>Choose an industry to see an example, from a toy car with moving wheels to a model of a room.</p><Guide d={d} industry/></section>
<section id="about"><small>03 / ABOUT US</small><h2>Additive Factory</h2><p>{d.about}</p><h3>From your first message to delivery</h3><p>{d.workflow}</p></section>
</>}<Gallery site={d} api={api} page={current}/><section id="contact"><div><small>04 / CONTACT</small><h2>Get a quote</h2><p>Tell us what you want to make, how big it should be and how many you need. A rough description is enough to start. You can leave the service and material set to “Help me choose”.</p><p>{d.timing}</p><p>{d.location}</p><a href={'mailto:'+d.email}>{d.email}</a><a href={'tel:'+d.phone.replace(/[^+0-9]/g,'')}>{d.phone}</a><a href={'https://wa.me/'+d.phone.replace(/[^0-9]/g,'')}>WhatsApp ↗</a></div><Contact current={current} d={d} material={material} select={select}/></section></main><footer>{logo}<nav className="social"><a href="https://www.linkedin.com/company/additivefactory/">LinkedIn</a><a href="https://www.instagram.com/additivefactory.in">Instagram</a><a href="https://www.youtube.com/@additivefactory">YouTube</a></nav><a href="#">Back to top ↑</a></footer></>}
createRoot(document.querySelector('#root')).render(location.pathname.startsWith('/admin')?<Dashboard api={api} />:<Site/>)

