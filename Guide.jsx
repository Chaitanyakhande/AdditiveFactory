import slugs from './routes.json'
import {Viewer} from './Studio'
import React,{useState,useEffect,useRef} from 'react'
import seed from './catalogue.json'
import './experimental-motion.css'
export const guides=[
["Printing a bracket", "Software divides the design into thin layers.", "The printer follows each layer, laying down melted plastic.", "The layers join to form a bracket we can smooth or paint."],
["Making matching copies", "We make a soft silicone mould around the first piece.", "We fill the mould with liquid plastic and remove trapped air.", "When the plastic sets, we open the mould and lift out the copy."],
["Recreating a part", "We look at the original and mark the features that matter.", "A scanner measures points across the surface.", "We build a digital model and compare it with the original."],
["A building in miniature", "We scale the digital building uniformly, keeping every proportion.", "We assemble the printed floors one at a time, aligning each module.", "The roof locks into place, completing the miniature building."],
["Holding a part steady", "Slide the piece against the guides.", "Close the clamps so the piece stays still.", "Check the position before repeating the task."],
["A dashboard screen frame", "Print a sample frame for the screen.", "Fit it into a model of the dashboard.", "Check for gaps around the edges before making more."],
["An air pipe for an aircraft cabin", "Design a curved pipe to carry air through the cabin.", "Print a sample to see if it fits the available space.", "Check that the ends line up with the next pipe."],
["A drone cover", "Start with a sample drone frame.", "Lower the cover over the middle.", "Check the screw holes and make sure the arms can move."],
["A handheld device case", "Print a test case for a design review, outside patient care.", "Fit a sample screen into the opening.", "Check whether the buttons are easy to reach."],
["A room layout", "Start with a miniature floor plan.", "Place small pieces of furniture in the room.", "Check that people have space to walk between them."],
["A case for electronics", "Print the bottom half of the case.", "Place a sample inside to check the space.", "Close the lid and check for gaps."],
["An exhibition stand", "Make a base that’s easy to carry.", "Add the posts that hold the sign.", "Attach the sign and check how it looks from the front."],
["A toy car", "Print the body of the car.", "Fit the wheels onto the rods that join them.", "Roll the car to see if the wheels rub against the body."],
["A robot that picks up parts", "Place a sample between the two sides of the grip.", "Close the grip and check where it touches the part.", "Lift the sample to see whether it slips."],
["A model of teeth", "Start with a digital scan of the teeth.", "Print the teeth in resin, layer by layer.", "Use the finished model to explain the shape of the teeth."],
]
export function Player({id}){
const driver=useRef(),time=useRef(matchMedia('(prefers-reduced-motion: reduce)').matches?2.98:0),[ready,prepare]=useState(false)
const [play,setPlay]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches),[t,setT]=useState(time.current),ref=useRef(),[visible,show]=useState(false)
useEffect(()=>{let o=new IntersectionObserver(([e])=>{show(e.isIntersecting);if(e.isIntersecting)prepare(true)});o.observe(ref.current);return()=>o.disconnect()},[])
useEffect(()=>{if(!play||!visible)return;let frame,last,hold=0
 const interval=1000/30
 function tick(now){
  if(document.hidden){last=undefined;return}
  if(last&&now-last>=interval-1){
   const elapsed=Math.min(65,now-last)
   const old=time.current
   if(id===3&&old>=2.97){time.current=2.98;driver.current?.(2.98);setT(2.98);setPlay(false);return}
   if(old>=2.97){hold+=elapsed;if(hold>=1100){time.current=0;hold=0}}else time.current=Math.min(2.98,old+elapsed/2600)
   if(driver.current&&old!==time.current)driver.current(time.current)
   if(!driver.current||Math.floor(old)!==Math.floor(time.current))setT(time.current)
   last=now
  }else if(!last)last=now
  frame=requestAnimationFrame(tick)
 }
 const resume=()=>{cancelAnimationFrame(frame);last=undefined;if(!document.hidden)frame=requestAnimationFrame(tick)}
 document.addEventListener('visibilitychange',resume);resume()
 return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',resume)}},[play,visible])
let step=Math.min(2,Math.floor(t)),complete=id===3&&t>=2.97
const togglePlay=()=>{if(!play&&complete){time.current=0;driver.current?.(0);setT(0)}setPlay(!play)}
return <div ref={ref} className="player">{ready?<Viewer driver={driver} playing={play} id={id<5?id:id+6} value={time.current}/>:<div className="stageReserve"/>}<div className="controls"><button onClick={togglePlay}>{play?'Ⅱ Pause':complete?'↻ Replay':'▷ Play'}</button>{[0,1,2].map(i=><button key={i} aria-label={'Step '+(i+1)} aria-pressed={step===i} onClick={()=>{setPlay(false);time.current=id===3?[.85,1.97,2.98][i]:i+.78;driver.current?.(time.current);setT(time.current)}}>{i+1}</button>)}</div><div className="caption">{guides[id][step+1]}</div></div>
}
export default function Guide({d,industry=false}){
const [open,set]=useState(0),panel=useRef(null)
const names=seed.industries.split('\n')
const list=industry?d.industries.split('\n').filter(Boolean):[1,2,3,4,5].map(i=>d['service'+i])
const selected=Math.min(open,list.length-1)
const id=industry?names.findIndex(n=>n.toLowerCase()===list[selected]?.trim().toLowerCase())+5:selected
const guide=id>=5||!industry?guides[id]:null
const choose=(i)=>{
 set(i)
 if(matchMedia('(max-width: 760px)').matches)requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}))
}
const recommended=[0,2,0,0,3,0,3,0,4,0]
return <div className={industry?'industryExplorer':'serviceExplorer'}>
 <div className="explorerChoices visualChoices" role="group" aria-label={industry?'Choose an industry':'Choose a service'}>{list.map((title,i)=>{
 const scene=industry?names.findIndex(n=>n.toLowerCase()===title.trim().toLowerCase())+11:i
 return <button key={i} aria-pressed={selected===i} onClick={()=>choose(i)}>
 {(!industry||scene>=11)&&<img className="choicePreview" src={'/studio/process-'+scene+'.webp'} alt="" loading="lazy" decoding="async"/>}
 <span className="choiceMeta"><strong>{title}</strong>{!industry&&<span>{d['need'+(i+1)]}</span>}</span><span className="explorerArrow" aria-hidden="true">↗</span></button>})}</div>
 <div ref={panel} className="explorerPanel" aria-label={list[selected]}>
 {guide?<><div className="explorerCopy"><div className="explorerEyebrow">{industry?'Application example':list[selected]}</div><h3>{guide[0]}</h3>{!industry&&<p>{d['detail'+(selected+1)]}</p>}
 <a className="explorerLink" href={'/services/'+slugs[industry?recommended[id-5]||0:selected]+'/'}>{industry?'Explore '+d['service'+((recommended[id-5]||0)+1)]:'Explore service'} ↗</a></div><Player key={id} id={id}/></>:<div className="explorerCopy"><h3>{list[selected]}</h3><p>Tell us what you need to make and we’ll help you find a suitable process.</p><a className="explorerLink" href="#contact">Discuss your project ↗</a></div>}
 </div>
</div>
}
