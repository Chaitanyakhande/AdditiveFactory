import {transfer} from './transfer'
import {Gallery,localMedia} from './Media'
import Service,{current} from './Services'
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
const logo=<a href="/"><img src="/logo.jpg" alt="Additive Factory"/></a>
function Model(){
const ref=useRef(),[mode,set]=state(0)
effect(()=>mount(ref.current,mode),[mode])
return <aside><canvas tabIndex="0" aria-label="3D knot. Drag or use arrow keys to rotate." ref={ref}/><div className="tools"><small>↔ DRAG TO ROTATE</small><button onClick={()=>set(1-mode)}>{mode?'Solid':'Wireframe'} ◇</button></div></aside>}
function Contact({d,material,select}){
const [model,setModel]=state(null)
const [msg,set]=state('')
return <form onSubmit={async e=>{e.preventDefault();let f=e.target;set('Sending…');try{await api('contact',await quoteData(f,model,false));f.reset();setModel(null);select('Help me choose');set('Thank you. Your enquiry has been received.')}catch(err){set(err.message)}}}>
<label>Service<select name="service" defaultValue={current>=0?d["service"+(current+1)]:"Help me choose"}><option>Help me choose</option>{[1,2,3,4,5].map(i=><option key={i}>{d['service'+i]}</option>)}<option>Post-processing & finishing</option><option>Multiple services</option></select></label><QuoteFields material={material} select={select} model={model} setModel={setModel} demo={false}/><label>Email<input type="email" required name="email" placeholder="you@company.com"/></label><label>Project details<textarea required name="message" maxLength="3000" placeholder="What are you making? Include dimensions, quantity and timing if known."/></label><button className="cta" disabled={model?.error||model?.loading||msg==='Sending…'}>Send enquiry ↗</button><p role="status">{msg}</p></form>}
function Site(){
const [material,select]=state('Help me choose')
const [d,set]=state(),[open,toggle]=state(false)
effect(()=>{api('site').then(set).catch(()=>set(false))},[])
effect(()=>{if(!d)return
 if(current>=0){document.title=d['service'+(current+1)]+' | Additive Factory';document.querySelector('meta[name="description"]')?.setAttribute('content',d['detail'+(current+1)])}
 const anchor=document.getElementById(location.hash.slice(1));if(anchor)requestAnimationFrame(()=>anchor.scrollIntoView({behavior:'instant'}))
 },[d])
if(!d)return d===false?'Unable to load website. Please reload.':logo
return <><header>{logo}<nav className={open?'open':''} onClick={()=>toggle(false)}><a href="/#infrastructure">Infrastructure</a><a href="/#services">Services</a><a href="/#materials">Materials</a><a href="/#industries">Industries</a><a href="/gallery/">Our work</a><a href="/#about">About us</a></nav><a className="cta" href="#contact">Get a quote ↗</a><button className="menu" aria-expanded={open} aria-label="Menu" onClick={()=>toggle(!open)}>{open?'×':'☰'}</button></header>
<main>{/^\/gallery\/?$/.test(location.pathname)?null:current>=0?<Service id={current} d={d}/>:<><div className="hero"><article><small>ADDITIVE MANUFACTURING</small><h1>{d.headline.replace(/\.$/,'')}<em>{d.headline.endsWith('.')?'.':''}</em></h1><p>{d.intro}</p><a className="cta" href="#services">Explore services ↓</a></article><Model/></div>
<Facility d={d}/><section id="services"><small>01 / SERVICES</small><h2>What we do</h2><Guide d={d}/></section>
<Materials select={select}/><section id="industries"><small>02 / INDUSTRIES</small><h2>Industries we serve</h2><Guide d={d} industry/></section>
<section id="about"><small>03 / ABOUT US</small><h2>Additive Factory</h2><p>{d.about}</p><h3>From CAD to delivery</h3><p>{d.workflow}</p></section>
</>}<Gallery site={d} api={api} page={current}/><section id="contact"><div><small>04 / CONTACT</small><h2>Get a quote</h2><p>{d.timing}</p><p>{d.location}</p><a href={'mailto:'+d.email}>{d.email}</a><a href={'tel:'+d.phone.replace(/[^+0-9]/g,'')}>{d.phone}</a><a href={'https://wa.me/'+d.phone.replace(/[^0-9]/g,'')}>WhatsApp ↗</a></div><Contact d={d} material={material} select={select}/></section></main><footer>{logo}<nav className="social"><a href="https://www.linkedin.com/company/additivefactory/">LinkedIn</a><a href="https://www.instagram.com/additivefactory.in">Instagram</a><a href="https://www.youtube.com/@additivefactory">YouTube</a></nav><a href="#">Back to top ↑</a></footer></>}
createRoot(document.querySelector('#root')).render(location.pathname.startsWith('/admin')?<Dashboard api={api} />:<Site/>)
