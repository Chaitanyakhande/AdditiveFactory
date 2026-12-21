import React,{useLayoutEffect,useEffect,useState} from 'react'
import slugs from './routes.json'
import './motion.css'
import {startFabrication} from './Fabrication'

const clean=p=>p.replace(/\/$/,'')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const services=slugs.map(s=>'/services/'+s)
function finishEntrance(){
 const el=document.getElementById('fabrication'),root=document.documentElement
 if(!el||el.dataset.active)return
 const logo=document.querySelector('header>a:first-child img'),badge=el.querySelector('.af-badge'),mold=el.querySelector('.af-mold')
 let timers=[],flight,closed=false,rendering
 const events=['pointerdown','keydown','wheel','resize','pagehide']
 const skip=(event)=>{if(event.type==='keydown'&&event.key!=='Escape'&&event.key!=='Tab')return;dismiss()}
 function dismiss(){
  if(closed)return;closed=true
  timers.forEach(clearTimeout);flight?.cancel();clearTimeout(window.afPrintTimeout);rendering?.dispose()
  for(const name of events)window.removeEventListener(name,skip)
  root.classList.remove('af-printing','af-word-ready');el.remove()
  window.dispatchEvent(new Event('afprintend'))
 }
 if(!root.classList.contains('af-printing')||motion.matches||location.hash)return dismiss()
 if(!logo||!badge||!mold)return
 el.dataset.active='1'
 el.afDismiss=dismiss
 for(const name of events)window.addEventListener(name,skip,{once:true,passive:true})
 async function begin(){
  try{await logo.decode()}catch{return dismiss()}
  if(closed||!el.isConnected)return
  const b=logo.getBoundingClientRect(),h=logo.closest('header').getBoundingClientRect()
  if(!b.width||!b.height)return dismiss()
  el.style.setProperty('--af-header',Math.max(0,h.bottom)+'px')
  el.querySelector('.af-skip')?.addEventListener('click',dismiss,{once:true})
  // Match the exact source image crop: emblem = first 181px; wordmark = right 338px.
  Object.assign(mold.style,{left:b.left+b.width*193/531+'px',top:b.top+'px',width:b.width*338/531+'px',height:b.height+'px'})
  clearTimeout(window.afPrintTimeout)
  // Only one timeline controls the WebGL print and wordmark. The CSS-only
  // version has its own matching sequence, used solely if WebGL is unavailable.
  let flown=false,wordReady=false,warmed=false
  const revealWord=()=>{if(closed||wordReady)return;wordReady=true;root.classList.add('af-word-ready');mold.style.visibility='hidden'}
  const fly=()=>{
   if(closed||!el.isConnected||flown)return
   flown=true;revealWord()
   const target=logo.getBoundingClientRect(),m=badge.getBoundingClientRect()
   if(!target.width||!m.width)return dismiss()
   const final=badge.querySelector('.af-final-face')
   final.style.animation='none';final.style.opacity='1'
   if(rendering){rendering.dispose();rendering=null}
   el.querySelector('.af-render').style.visibility='hidden'
   badge.querySelector('.af-print-svg').style.visibility='hidden'
   const dx=target.left+target.width*181/531/2-m.left-m.width/2,dy=target.top+target.height/2-m.top-m.height/2
   for(const selector of ['.af-bed','.af-back'])el.querySelector(selector)?.animate([{opacity:1},{opacity:0}],{duration:800,fill:'forwards',easing:'ease-out'})
   flight=badge.animate([{transform:'translate3d(0,0,0) scale(1)'},{transform:'translate3d('+dx+'px,'+dy+'px,0) scale('+target.width*181/531/m.width+')'}],{duration:800,easing:'cubic-bezier(.45,.05,.18,1)',fill:'forwards'})
   flight.finished.then(dismiss,dismiss)
  }
  window.afPrintTimeout=setTimeout(dismiss,10000)
  const final=badge.querySelector('.af-final-face')
  rendering=startFabrication(el,logo,{
   onProgress(t){
    if(t>=1.55&&!warmed){warmed=true;window.dispatchEvent(new Event("afintrowarm"))}
    if(t>=2.42)revealWord()
    if(t>=2.65)final.style.opacity=String(Math.min(1,(t-2.65)/.18))
   },
   onComplete:fly,
   onFailure:fly
  })
  el.classList.add('af-running')
  if(!rendering){
   timers.push(setTimeout(()=>window.dispatchEvent(new Event("afintrowarm")),1700))
   timers.push(setTimeout(revealWord,2820))
   timers.push(setTimeout(fly,3100))
  }
 }
 begin()
}
function position(hash){
 const anchor=document.getElementById(hash.slice(1))
 if(anchor)anchor.scrollIntoView({behavior:'instant'})
 else window.scrollTo({top:0,behavior:'instant'})
}
export function useRoute(d){
 const [path,change]=useState(()=>clean(location.pathname))
 const pending=React.useRef(null)
 const current=services.indexOf(path)
 const lastPath=React.useRef(null)
 useLayoutEffect(()=>{
  if(!d)return
  document.title=(current>=0?d['service'+(current+1)]+' | ':path==='/gallery'?'Our work | ':'')+'Additive Factory'
  let meta=document.querySelector('meta[name=description]')
  if(!meta){meta=document.createElement('meta');meta.name='description';document.head.append(meta)}
  meta.content=current>=0?d['detail'+(current+1)]:d.intro
  if(lastPath.current===path){finishEntrance();return}
  lastPath.current=path
  if(pending.current){
   position(pending.current.hash)
   document.querySelector('main')?.focus({preventScroll:true})
   const target=pending.current.hash?document.getElementById(pending.current.hash.slice(1)):document.querySelector('main>section,main>.hero')
   if(!motion.matches)target?.animate([{opacity:.65,transform:'translate3d(0,5px,0)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.75,.25,1)'})
   pending.current=null
  }else if(location.hash)position(location.hash)
  finishEntrance()
 },[d,path])
 useEffect(()=>{
  if(!d)return
  const onBack=()=>{pending.current=new URL(location.href);const next=clean(location.pathname);if(next===lastPath.current){position(location.hash);pending.current=null;}else change(next)}
  function navigate(e){
   const a=e.target.closest?.('a[href]')
   if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return
   const url=new URL(a.href)
   const next=clean(url.pathname)
   if(url.origin!==location.origin||url.search||!['','/gallery',...services].includes(next))return
   if(next===clean(location.pathname)){
    if(!url.hash&&a.getAttribute('href')!=='#')return
    e.preventDefault();history.pushState(null,'',url);const target=document.getElementById(url.hash.slice(1));const top=target?target.getBoundingClientRect().top+scrollY:0;window.scrollTo({top,behavior:!motion.matches&&Math.abs(top-scrollY)<innerHeight*1.4?'smooth':'instant'});return
   }
   e.preventDefault()
   const intro=document.getElementById('fabrication');if(intro?.afDismiss)intro.afDismiss();else{document.documentElement.classList.remove('af-printing','af-word-ready');intro?.remove();window.dispatchEvent(new Event('afprintend'))}
   pending.current=url
   history.pushState(null,'',url)
   change(next)

  }
  window.addEventListener('popstate',onBack)
  document.addEventListener('click',navigate)
  return()=>{window.removeEventListener('popstate',onBack);document.removeEventListener('click',navigate)}
 },[!!d])
 return {path,current}
}
export function useVisible(ref,margin='0px'){
 const [visible,set]=useState(false)
 useEffect(()=>{
  const el=ref.current
  if(!el)return
  if(!('IntersectionObserver' in window)){set(true);return}
  const observer=new IntersectionObserver(([entry])=>set(entry.isIntersecting),{rootMargin:margin})
  observer.observe(el)
  return()=>observer.disconnect()
 },[margin])
 return visible
}
export {finishEntrance}

