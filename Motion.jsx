import {manufacture,stopBuild} from './Manufacture'
import React,{useLayoutEffect,useEffect,useState} from 'react'
import {flushSync} from 'react-dom'
import slugs from './routes.json'
import './motion.css'

const clean=p=>p.replace(/\/$/,'')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const services=slugs.map(s=>'/services/'+s)
function isMould(path){return path===services[1]}
function finishEntrance(){
 const curtain=document.getElementById('fabrication')
 if(!curtain)return
 if(curtain.dataset.pending)return
 curtain.dataset.pending='1'
 function begin(){
  if(!curtain.isConnected)return
  curtain.remove()
  if(!motion.matches&&!location.hash&&performance.now()<3900)manufacture(isMould(clean(location.pathname)),true)
 }
 if(motion.matches||location.hash)return begin()
 const dismiss=()=>curtain.remove()
 window.addEventListener('pointerdown',dismiss,{once:true,passive:true})
 window.addEventListener('keydown',dismiss,{once:true})
 const timer=setTimeout(begin,150)
 document.fonts.ready.then(()=>{clearTimeout(timer);begin()})
}
function position(hash){
 const anchor=document.getElementById(hash.slice(1))
 if(anchor)anchor.scrollIntoView({behavior:'instant'})
 else window.scrollTo({top:0,behavior:'instant'})
}
export function useRoute(d){
 const [path,change]=useState(()=>clean(location.pathname))
 const current=services.indexOf(path)
 useLayoutEffect(()=>{
  if(!d)return
  document.title=(current>=0?d['service'+(current+1)]+' | ':path==='/gallery'?'Our work | ':'')+'Additive Factory'
  let meta=document.querySelector('meta[name=description]')
  if(!meta){meta=document.createElement('meta');meta.name='description';document.head.append(meta)}
  meta.content=current>=0?d['detail'+(current+1)]:d.intro
  if(location.hash)position(location.hash)
  if(path==='/gallery'&&!document.querySelector('.portfolio'))return
  finishEntrance()
 },[d,path])
 useEffect(()=>{
  if(!d)return
  const onBack=()=>{stopBuild();flushSync(()=>change(clean(location.pathname)))}
  function navigate(e){
   const a=e.target.closest?.('a[href]')
   if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return
   const url=new URL(a.href)
   const next=clean(url.pathname)
   if(url.origin!==location.origin||url.search||next===clean(location.pathname)||!['','/gallery',...services].includes(next))return
   e.preventDefault()
   document.getElementById('fabrication')?.remove()
   stopBuild()
   history.pushState(null,'',url)
   flushSync(()=>change(next))
   position(url.hash)
   document.querySelector('main')?.focus({preventScroll:true})
   if(!motion.matches)manufacture(isMould(next))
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
