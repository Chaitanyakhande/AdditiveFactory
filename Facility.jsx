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
function Drawing({n}){
const cyan='#09b8f7',white='#b4eafa',dark='#13263b'
return <svg className="blueprint" viewBox="0 0 320 170" aria-hidden="true">
<defs><pattern id="dotsAF" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#537589"/></pattern></defs>
<rect width="320" height="170" fill="url(#dotsAF)"/>
<g transform="translate(160 108) scale(1 .47) rotate(45)" stroke={white} strokeWidth="1.3" fill="#1c415d"><rect x="-78" y="-78" width="156" height="156" rx="6"/></g>
{n===0&&<><path fill="#09b8f750" stroke={cyan} d="M52 97L160 50L268 97L160 145Z"/><g className="afLift"><path d="M113 34H207V44H113Z" fill={white}/><path d="M129 44H191V109H172V74H148V109H129Z" fill={cyan}/></g><path className="afBlink" d="M160 161L185 99H128" fill="none" stroke={white} strokeWidth="2"/></>}
{n===1&&<>{Array.from({length:13},(_,j)=><ellipse key={j} cx="160" cy={105-j*4} rx="49" ry="18" fill={dark} stroke={cyan} strokeWidth="3"/>)}<g className="afSweep"><path d="M141 14H179V40L160 56L141 40Z" fill={white}/><path d="M160 56V68" stroke={cyan} strokeWidth="3"/></g></>}
{(n===2||n===3)&&<><path fill="#7599b6" d="M55 108L160 58L265 108L160 158Z"/>{n===2?<><ellipse cx="160" cy="105" rx="43" ry="19" stroke={cyan} strokeWidth="15" fill="none"/><path className="afBeam" d="M160 34L119 105" stroke="white" strokeWidth="3"/><rect x="136" y="15" width="48" height="22" rx="5" fill={white}/></>:<>{[112,144,176,208].map(x=><ellipse key={x} cx={x} cy="107" rx="14" ry="10" fill={dark} stroke={cyan} strokeWidth="5"/>)}<g className="afSweep"><rect x="144" y="36" width="32" height="80" rx="6" fill={white}/><path d="M160 116V133" stroke={cyan} strokeDasharray="3 2" strokeWidth="5"/></g></>}</>}
{n===4&&<><path className="afMould" d="M72 50H151V69H117V111H151V128H72Z" fill={white}/><path d="M248 50H169V69H203V111H169V128H248Z" fill={white}/><path className="afBlink" fill={cyan} d="M155 22H165V74H198V106H122V74H155Z"/></>}
{n===5&&<><defs><linearGradient id="afFinishSteel" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d9eef4"/><stop offset=".42" stopColor="#7699ad"/><stop offset="1" stopColor="#324f62"/></linearGradient><clipPath id="afFinishMask"><rect x="87" y="81" width="146" height="45" rx="11"/></clipPath><clipPath id="afFinishReveal"><rect className="afFinishReveal" x="87" y="81" width="146" height="45"/></clipPath></defs><rect x="87" y="87" width="146" height="45" rx="11" fill="#10263d"/><rect x="87" y="81" width="146" height="45" rx="11" fill="#688a9c"/><g clipPath="url(#afFinishMask)" stroke="#b5d8e6" opacity=".55">{Array.from({length:12},(_,i)=><path key={i} d={'M78 '+(82+i*4)+'H240'} strokeWidth=".7"/>)}</g><rect x="87" y="81" width="146" height="45" rx="11" fill="url(#afFinishSteel)" clipPath="url(#afFinishReveal)"/><g className="afFinishTool"><rect x="79" y="25" width="18" height="45" rx="4" fill="#b7d3df"/><rect x="72" y="66" width="32" height="15" rx="4" fill="#536f80"/><ellipse cx="88" cy="81" rx="15" ry="4" fill="#d7eef6"/><path d="M74 84L64 90M88 85L84 93M102 84L111 90" stroke="#b6efff" opacity=".65"/></g></>}
</svg>}
function ProcessPreview({i}){
 const ref=React.useRef(),driver=React.useRef(),time=React.useRef(matchMedia('(prefers-reduced-motion: reduce)').matches?2.98:0)
 const visible=useVisible(ref,'0px'),[play,setPlay]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches),[loaded,setLoaded]=useState(false)
 React.useEffect(()=>{if(visible)setLoaded(true)},[visible])
 React.useEffect(()=>{
 if(!visible||!play)return
 let frame,last=0,hold=0
 const tick=now=>{
  if(document.hidden){last=0;frame=requestAnimationFrame(tick);return}
  if(!last)last=now
  if(now-last>=30){const delta=Math.min(70,now-last);last=now;if(time.current>=2.98){hold+=delta;if(hold>1400){hold=0;time.current=0}}else time.current=Math.min(2.98,time.current+delta/2200)
   if(driver.current)driver.current(time.current)
  }
  frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)
 },[visible,play])
 const id=[7,0,8,9,1,10][i]
 return <div className="processStage" ref={ref}><div className="stageLabel"><span>{['SLA','FDM','SLS','MJF','Vacuum casting','Surface finishing'][i]}</span><span>Process illustration</span></div>{loaded?<Viewer id={id} driver={driver} value={time.current} fallback={<Drawing n={i}/>}/>:<div className="stageReserve"/>}<div className="processActions"><button type="button" onClick={()=>setPlay(v=>!v)}>{play?'Ⅱ Pause':'▷ Play'}</button><button type="button" onClick={()=>{time.current=0;driver.current?.(0);setPlay(true)}}>↻ Replay</button></div></div>
}
export default function Facility({d}){
const [i,set]=useState(0)
const el=React.useRef(),visible=useVisible(el,'0px')
return <section ref={el} className={visible?'inView':''} id="infrastructure">
<div className="afIntro"><div><small>INSIDE ADDITIVE FACTORY</small><h2>From print to finish<em>.</em></h2></div><p>{d.facility}</p></div>
<div className="afBench"><div className="afChoices" role="group" aria-label="Manufacturing process">{paths.map((path,j)=><button key={j} aria-pressed={j===i} onClick={()=>set(j)}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={path}/></svg>{d['equipment'+(j+1)]}</button>)}</div>
<div className="afExample"><ProcessPreview key={i} i={i}/><div className="processCopy" aria-live="polite"><small>{d['spec'+(i+1)]}</small><h3>{useCases[i][0]}</h3><p>{useCases[i][1]}</p><a className="explorerLink" href="#contact">Discuss your project ↗</a></div></div></div></section>}
