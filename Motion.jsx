import React,{useLayoutEffect,useEffect,useState} from 'react'
import {flushSync} from 'react-dom'
import slugs from './routes.json'
import './motion.css'

const clean=p=>p.replace(/\/$/,'')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const services=slugs.map(s=>'/services/'+s)
const titles=['print','cast','scan','print','cast']
function finishEntrance(){
 const curtain=document.getElementById('fabrication')
 if(!curtain)return
 const dismiss=()=>curtain.remove()
 window.addEventListener('pointerdown',dismiss,{once:true,passive:true})
 window.addEventListener('keydown',dismiss,{once:true})
 const reveal=()=>{
  if(!curtain.isConnected)return
  if(motion.matches||performance.now()>2850)return curtain.remove()
  curtain.classList.add('done')
  setTimeout(()=>curtain.remove(),470)
 }
 const build=curtain.querySelector('.gantry').getAnimations?.()[0]
 if(build&&build.playState!=='finished')build.finished.then(reveal,()=>curtain.remove())
 else reveal()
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
  const onBack=()=>{running?.skipTransition();flushSync(()=>change(clean(location.pathname)))}
  let running
  function navigate(e){
   const a=e.target.closest?.('a[href]')
   if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return
   const url=new URL(a.href)
   const next=clean(url.pathname)
   if(url.origin!==location.origin||url.search||next===clean(location.pathname)||!['','/gallery',...services].includes(next))return
   e.preventDefault()
   document.getElementById('fabrication')?.remove()
   running?.skipTransition()
   const type=titles[services.indexOf(next)]||(next==='/gallery'?'scan':'print')
   document.documentElement.dataset.process=type
   const commit=()=>{
    history.pushState(null,'',url)
    flushSync(()=>change(next))
    position(url.hash)
    const main=document.querySelector('main')
    main?.focus({preventScroll:true})
    if(!motion.matches&&!document.startViewTransition){
     const pass=document.createElement('div')
     pass.className='processPass '+type
     pass.setAttribute('aria-hidden','true')
     document.body.append(pass)
     setTimeout(()=>pass.remove(),550)
    }
   }
   if(!motion.matches&&document.startViewTransition){
    running=document.startViewTransition(commit)
    running.ready.catch(()=>{})
   }else commit()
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
