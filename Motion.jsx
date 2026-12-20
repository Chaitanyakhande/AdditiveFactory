import React,{useLayoutEffect,useEffect,useState} from 'react'
import slugs from './routes.json'
import './motion.css'

const clean=p=>p.replace(/\/$/,'')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const services=slugs.map(s=>'/services/'+s)
function finishEntrance(){
 const el=document.getElementById('fabrication'),root=document.documentElement
 if(!el||el.dataset.active)return
 let timer;const skip=()=>{clearTimeout(timer);dismiss()}
 const logo=document.querySelector('header>a:first-child img'),printed=el.querySelector('.af-logo')
 function dismiss(){
  for(const name of ['pointerdown','keydown','wheel'])window.removeEventListener(name,skip)
  clearTimeout(window.afPrintTimeout)
  root.classList.remove('af-printing');el.remove()
  window.dispatchEvent(new Event('afprintend'))
 }
 if(!root.classList.contains('af-printing')||motion.matches||location.hash)return dismiss()
 if(!logo||!printed)return
 el.dataset.active='1'
 const wait=Math.max(0,1320-(performance.now()-window.afPrintStart))
 timer=setTimeout(async()=>{
  if(!el.isConnected)return
  try{await Promise.all([logo.decode(),printed.decode()])}catch{return dismiss()}
  if(!el.isConnected)return
  const b=logo.getBoundingClientRect(),m=printed.getBoundingClientRect()
  if(!b.width||!m.width)return dismiss()
  printed.style.animation='none';printed.style.clipPath='none'
  for(const selector of ['.af-bed','.af-tool','.af-hint','.af-back'])el.querySelector(selector)?.animate([{opacity:1},{opacity:0}],{duration:360,fill:'forwards',easing:'ease-out'})
  const dx=b.left+b.width/2-m.left-m.width/2,dy=b.top+b.height/2-m.top-m.height/2
  const flight=el.querySelector('.af-cell').animate([{transform:'translate3d(0,0,0) scale(1)'},{transform:'translate3d('+dx+'px,'+dy+'px,0) scale('+b.width/m.width+','+b.height/m.height+')'}],{duration:520,easing:'cubic-bezier(.22,.82,.25,1)',fill:'forwards'})
  flight.finished.then(dismiss,dismiss)
 },wait)
 for(const name of ['pointerdown','keydown','wheel'])window.addEventListener(name,skip,{once:true,passive:true})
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
  if(path==='/gallery'&&!document.querySelector('.portfolio'))return
  finishEntrance()
 },[d,path])
 useEffect(()=>{
  if(!d)return
  const onBack=()=>{pending.current=null;change(clean(location.pathname))}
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
   document.documentElement.classList.remove('af-printing')
   document.getElementById('fabrication')?.remove()
   window.dispatchEvent(new Event('afprintend'))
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
  const observer=new IntersectionObserver(([entry])=>set(entry.isIntersecting),{rootMargin:margin})
  observer.observe(el)
  return()=>observer.disconnect()
 },[margin])
 return visible
}
export {finishEntrance}

