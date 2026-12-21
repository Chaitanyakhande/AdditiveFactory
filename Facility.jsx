import {Viewer} from './Studio'
import {useVisible} from './Motion'
import React,{useState} from 'react'
const paths=['M3 6H21V17H17M7 17H3V6M7 6V2H17V6M7 13H17V22H7ZM10 16H14M10 19H14','M3 3V21H21ZM7 13V17H11ZM3 8H5M3 12H5M3 16H5','M3 7L12 2L21 7V17L12 22L3 17ZM3 7L12 12L21 7M12 12V22M8 5L17 10','M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17','M12 2C9 8 5 11 5 15A7 7 0 0 0 19 15C19 11 15 8 12 2ZM9 15Q9 18 12 18','M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3ZM19 2V8M16 5H22M19 16V22M16 19H22']
const useCases=[
["See tiny lettering", "A laser turns liquid resin into solid layers. This lets you check small details such as the raised letters on a button."],
["Check whether a large part fits", "A printer draws each layer with melted plastic. A full-size sample can show whether the screw holes on a cover line up."],
["Test a clip or hinge", "A laser joins grains of nylon powder to build a part. Try opening and closing a printed clip to check how it bends."],
["Print several pieces together", "The printer marks areas of plastic powder with a liquid. Heat joins the marked grains. We can build several pieces side by side in one print."],
["Copy a finished piece", "We make a flexible mould around the original. Each time we fill it with liquid plastic and let it set, we get another copy."],
["See the finished product", "We can smooth rough edges, paint or dye the pieces and put them together so you can check the colour and fit."],
]
function ProcessPreview({i}){
 const ref=React.useRef(),driver=React.useRef(),time=React.useRef(matchMedia('(prefers-reduced-motion: reduce)').matches?2.98:0)
 const scrub=React.useRef(),[playhead,setPlayhead]=useState(0)
 const visible=useVisible(ref,'0px'),[play,setPlay]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches),[loaded,setLoaded]=useState(false)
 React.useEffect(()=>{if(visible)setLoaded(true)},[visible])
 React.useEffect(()=>{
 if(!visible||!play)return
 let frame,last=0,hold=0
 const tick=now=>{
  if(document.hidden){last=0;frame=requestAnimationFrame(tick);return}
  if(!last)last=now
  if(now-last>=30){const old=time.current;const delta=Math.min(70,now-last);last=now;if(time.current>=2.98){hold+=delta;if(hold>1400){hold=0;time.current=0}}else time.current=Math.min(2.98,time.current+delta/2200)
   if(driver.current&&old!==time.current)driver.current(time.current)
   if(scrub.current)scrub.current.value=time.current; if(Math.floor(old)!==Math.floor(time.current))setPlayhead(Math.min(2,Math.floor(time.current)))
  }
  frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)
 },[visible,play])
 const id=[7,0,8,9,1,10][i]
 return <div className="processStage" ref={ref}><div className="stageLabel"><span>{['SLA','FDM','SLS','MJF','Vacuum casting','Surface finishing'][i]}</span><span>Process illustration</span></div>{loaded?<Viewer id={id} driver={driver} playing={play} timeScale={2.2} value={time.current}/>:<div className="stageReserve"/>}<div className="processTimeline"><div className="timelineLabels"><span>Process timeline</span><span>{['Start','Manufacture','Finish'][playhead]}</span></div><input ref={scrub} type="range" min="0" max="2.98" step=".01" defaultValue={time.current} aria-label="Scrub manufacturing process" onChange={e=>{setPlay(false);time.current=+e.target.value;setPlayhead(Math.min(2,Math.floor(time.current)));driver.current?.(time.current)}}/><div className="timelineTicks"><span>Start</span><span>Process</span><span>Complete</span></div></div><div className="processActions"><button type="button" onClick={()=>setPlay(v=>!v)}>{play?'Ⅱ Pause':'▷ Play'}</button><button type="button" onClick={()=>{time.current=0;setPlayhead(0);if(scrub.current)scrub.current.value=0;driver.current?.(0);setPlay(true)}}>↻ Replay</button></div></div>
}
export default function Facility({d}){
const [i,set]=useState(0)
const el=React.useRef(),visible=useVisible(el,'0px')
return <section ref={el} className={visible?'inView':''} id="infrastructure">
<div className="afIntro"><div><small>INSIDE ADDITIVE FACTORY</small><h2>From print to finish<em>.</em></h2></div><p>{d.facility}</p></div>
<div className="afBench"><div className="afChoices" role="group" aria-label="Manufacturing process">{paths.map((path,j)=><button key={j} aria-pressed={j===i} onClick={()=>set(j)}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={path}/></svg>{d['equipment'+(j+1)]}</button>)}</div>
<div className="afExample"><ProcessPreview key={i} i={i}/><div className="processCopy" aria-live="polite"><small>{d['spec'+(i+1)]}</small><h3>{useCases[i][0]}</h3><p>{useCases[i][1]}</p><a className="explorerLink" href="#contact">Discuss your project ↗</a></div></div></div></section>}
