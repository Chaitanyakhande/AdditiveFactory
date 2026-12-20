import React,{useLayoutEffect,useEffect,useState} from 'react'
import slugs from './routes.json'
import './motion.css'

const clean=p=>p.replace(/\/$/,'')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const services=slugs.map(s=>'/services/'+s)
function finishEntrance(){
 const el=document.getElementById('fabrication')
 if(!el||el.dataset.active)return
 if(el.style.display==='none'||motion.matches||location.hash)return el.remove()
 el.dataset.active='1'
 const mark=el.querySelector('svg'),logo=document.querySelector('header img')
 const elapsed=el.getAnimations()[0]?.currentTime||0
 if(logo&&mark&&elapsed<1100&&logo.clientHeight){
  const b=logo.getBoundingClientRect(),m=mark.getBoundingClientRect()
  mark.animate([{transform:'none'},{transform:'translate('+(b.left+b.height/2-innerWidth/2)+'px,'+(b.top+b.height/2-innerHeight/2)+'px) scale('+b.height/m.width+')'}],{delay:1100-elapsed,duration:420,fill:'forwards',easing:'cubic-bezier(.65,0,.2,1)'})
 }
 const events=['pointerdown','wheel','keydown']
 function dismiss(){el.remove();events.forEach(k=>window.removeEventListener(k,dismiss))}
 events.forEach(k=>window.addEventListener(k,dismiss,{passive:true}))
 setTimeout(dismiss,Math.max(0,1640-elapsed))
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
 useLayoutEffect(()=>{
  if(!d)return
  document.title=(current>=0?d['service'+(current+1)]+' | ':path==='/gallery'?'Our work | ':'')+'Additive Factory'
  let meta=document.querySelector('meta[name=description]')
  if(!meta){meta=document.createElement('meta');meta.name='description';document.head.append(meta)}
  meta.content=current>=0?d['detail'+(current+1)]:d.intro
  if(pending.current){
   position(pending.current.hash)
   document.querySelector('main')?.focus({preventScroll:true})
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
   if(url.origin!==location.origin||url.search||next===clean(location.pathname)||!['','/gallery',...services].includes(next))return
   e.preventDefault()
   document.getElementById('fabrication')?.remove()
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
