import slugs from './routes.json'
import {Viewer} from './Studio'
import React,{useState,useEffect,useRef} from 'react'
import seed from './catalogue.json'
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
function Diagram({id,t}){
const k=Math.min(1,t/1.65),a=Math.max(0,Math.min(1,(t-.45)/1.05)),b=Math.max(0,Math.min(1,(t-1.45)/.95)),wave=Math.sin(t*14),blue='#09b8f7',light='#bceeff',metal='#87a4b9',navy='#142f46'
const r=(x,y,w,h,c=metal,d=5)=><rect x={x} y={y} width={w} height={h} rx={d} fill={c}/>
const o=(x,y,z,c=blue)=><circle cx={x} cy={y} r={z} fill={c}/>
const line=(x,y,X,Y,c=blue)=><path d={'M'+x+' '+y+'L'+X+' '+Y} stroke={c} strokeWidth="2"/>
const many=(n,f)=>Array.from({length:n},(_,i)=><g key={i}>{f(i)}</g>)
const part=(c,y=0)=><g transform={'translate(0 '+y+')'}><path d="M124 151V69H168L186 117H236V151Z" fill={c}/>{o(146,90,10,navy)}{o(211,134,7,navy)}</g>
const scenes=[
()=> <>{part('none')}<svg x="0" y={151-83*k} width="360" height={1+83*k} viewBox={'0 '+(151-83*k)+' 360 '+(1+83*k)}>{part(blue)}{many(14,i=>line(124,151-i*6,i<6?236:168+(82-i*6)*.375,151-i*6,light))}</svg><g transform={'translate('+(146+(1-k)*29+wave*(15+29*(1-k)))+' '+(148-83*k-b*14)+')'}>{r(-23,-32,46,23)}<path d="M-10 -9H10L0 0Z" fill={light}/></g>{r(84,153,192,9)}</>,
()=> <>{r(90-b*60,53,90,111,metal)}{r(180+b*60,53,90,111,metal)}{part(navy)}<g opacity={a}>{part(blue,-b*17)}</g>{!b&&a>0&&line(180,19,180,119,blue)}{r(155,15,50,14,light)}</>,
()=> <>{part(metal)}<g opacity={a}>{part(blue)}{many(8,i=>line(127+i*5,72,127+i*5,149,light))}</g>{line(110+144*k,40,110+144*k,172)}{b>0&&<g opacity={b}>{line(124,166,236,166)}{line(124,160,124,172)}{line(236,160,236,172)}</g>}</>,
()=> {
 const smooth=(x)=>{const v=Math.max(0,Math.min(1,x));return v*v*(3-2*v)}
 const floor=(i)=>{const y=158-i*21;return <><path d={`M106 ${y-18}H230L254 ${y-29}H130Z`} fill="#82bccb"/><path d={`M230 ${y-18}L254 ${y-29}V${y-9}L230 ${y+2}Z`} fill="#27556c"/><rect x="106" y={y-18} width="124" height="19" fill="#397e98"/>{many(7,j=><path stroke="#b9d8e0" strokeWidth=".7" d={`M${107+j*17.5} ${y-18}V${y+1}`}/>)}<path d={`M102 ${y}H234L258 ${y-11}V${y-7}L234 ${y+4}H102Z`} fill="#d4e7ed"/></>}
 return <><path d="M78 166H262L287 149H103Z" fill="#5d8298"/><path d="M78 166H262L287 149V156L262 173H78Z" fill="#385a72"/>{t<1?<g transform={`translate(180 160) scale(${1.16-.16*smooth(t/.82)}) translate(-180 -160)`} opacity={1-smooth((t-.87)/.13)} fill="none" stroke="#63d9f6" strokeWidth=".9">{many(5,i=><path d={`M106 ${160-i*21}V${139-i*21}H230L254 ${128-i*21}V${149-i*21}L230 ${160-i*21}H106M230 ${139-i*21}V${160-i*21}`}/>)}</g>:many(5,i=>{const start=1+i*.19;return t>=start?<g transform={`translate(0 ${-24*(1-smooth((t-start)/.18))})`}>{floor(i)}</g>:null})}{t>=2&&<g transform={`translate(0 ${-28*(1-smooth((t-2.02)/.64))})`}><path d="M102 55H234L258 44H126Z" fill="#d4e7ed"/><path d="M102 55H234L258 44V49L234 60H102Z" fill="#9ab5c5"/><path d="M182 43H209L221 37H194Z" fill="#d4e7ed"/><path d="M182 43H209L221 37V46L209 52H182Z" fill="#587181"/></g>}</>
 },
()=> <>{r(65,154,230,12)}{r(128,110-42*(1-a),104,44,blue)}{[82,244].map((x,i)=><g key={x}>{r(x,89,34,66)}{r(x-(i?30:0),47+a*46,64,16,light)}{o(x+17,55+a*46,6,navy)}</g>)}{b>0&&line(180,42,180,170)}</>,
()=> <>{r(43,70,274,92)}{r(96,82,168,67,navy)}{r(99,15+70*a,162,61,blue)}{r(110,24+70*a,140,43,navy)}{b>0&&line(97+166*b,65,97+166*b,158,light)}</>,
()=> <><path d="M65 150V99Q65 65 119 65H238" stroke={metal} strokeWidth="38" fill="none" strokeDasharray="240" strokeDashoffset={220*(1-k)}/>{r(297-b*55,43,56,44,blue)}{r(228,36,11,58,light)}{line(35,65,327,65)}</>,
()=> <>{many(4,i=><g transform={'rotate('+(45+i*90)+' 180 118)'}>{r(172,41,16,77)}{o(180,41,27,'none')}{o(180,41,7,metal)}</g>)}{r(129,86,102,64)}{r(135,12+79*a,90,54,blue,17)}{many(4,i=>o(146+i%2*68,104+Math.floor(i/2)*28,4,b?light:navy))}</>,
()=> <>{r(128,40,104,135,metal,22)}{r(139,53,82,56,navy)}{r(28+116*a,58,72,46,blue)}{o(180,141,16,navy)}{o(180,141,7+5*b,blue)}</>,
()=> <>{r(66,25,228,151,navy)}{r(79,37,202,126,'#254964')}{r(89,47,76,34,metal)}{r(190+29*a,60,51,88,light)}{r(90,110,48,40,metal)}<path d="M174 180L174 99L201 99V42" stroke={blue} strokeWidth="5" fill="none" strokeDasharray="170" strokeDashoffset={170*(1-b)}/></>,
()=> <>{r(101,114,158,51,metal,12)}{r(116,47+62*a,128,19,blue)}{many(4,i=>o(134+i*29,56+62*a,5,navy))}{r(101,16+b*74,158,24,light,10)}</>,
()=> <>{r(56,155,248,13)}{[99,247].map(x=><g key={x}>{r(x,153-a*90,14,3+a*90,blue)}</g>)}{r(80,5+b*29,200,48,light)}<text x="180" y={37+b*29} textAnchor="middle" stroke="none" fill={navy} fontSize="23" fontWeight="bold">EXPO</text></>,
()=> <g transform={'translate('+(-45+b*83)+' 0)'}><path d="M88 128V100L132 91L158 58H209L238 92L264 100V128Z" fill={blue}/>{r(163,66,40,24,navy)}{[127,223].map(x=><g key={x}>{o(x,164-35*a,24,metal)}{o(x,164-35*a,13,navy)}{line(x,164-35*a,x+12*Math.cos(b*5),164-35*a+12*Math.sin(b*5))}</g>)}</g>,
()=> <g transform={'translate(0 '+(-44*b)+')'}>{r(86,60,188,20)}{r(78+45*a,77,22,89,light)}{r(260-45*a,77,22,89,light)}{r(145,109,70,60,blue)}</g>,
()=> <>{many(11,i=>{let x=180+103*Math.cos(i*Math.PI/10),y=64+79*Math.sin(i*Math.PI/10);return <>{o(x,y,17,navy)}{r(x-14,y-5-32*k,28,16+32*k,b?light:blue,11)}</>})}{!b&&line(45,153-123*k,315,153-123*k)}</>
]
return <svg viewBox="0 0 360 200" aria-hidden="true"><g stroke="#416077" strokeWidth=".55" opacity=".45">{many(19,i=>line(i*20,0,i*20,200,'#234058'))}{many(11,i=>line(0,i*20,360,i*20,'#234058'))}</g><g stroke="#0b263c" strokeWidth="1.4">{scenes[id]()}</g></svg>
}
export function Player({id}){
const driver=useRef(),time=useRef(0),[ready,prepare]=useState(false)
const [play,setPlay]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches),[t,setT]=useState(0),ref=useRef(),[visible,show]=useState(false)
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
   if(driver.current)driver.current(time.current)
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
return <div ref={ref} className="player">{id<5?ready?<Viewer driver={driver} id={id} value={time.current} fallback={<Diagram id={id} t={t}/>}/>:<div className="stageReserve"/>:<Diagram id={id} t={t}/>}<div className="controls"><button onClick={togglePlay}>{play?'Ⅱ Pause':complete?'↻ Replay':'▷ Play'}</button>{[0,1,2].map(i=><button key={i} aria-label={'Step '+(i+1)} aria-pressed={step===i} onClick={()=>{setPlay(false);time.current=id===3?[.85,1.97,2.98][i]:i+.78;driver.current?.(time.current);setT(time.current)}}>{i+1}</button>)}</div><div className="caption">{guides[id][step+1]}</div></div>
}
export default function Guide({d,industry=false}){
const [open,set]=useState(-1)
const names=seed.industries.split('\n')
const list=industry?d.industries.split('\n').filter(Boolean):[1,2,3,4,5].map(i=>d['service'+i])
return <div className={industry?'sectors':''}>{list.map((title,i)=>{
let id=industry?names.findIndex(n=>n.toLowerCase()===title.trim().toLowerCase())+5:i
if(industry&&id===4)id=0
const active=open===i,key=(industry?'industry':'service')+i
return <div key={key} className={'entry '+(active?'expanded':'')}><div className="serviceRow"><button className="row" aria-expanded={active} aria-controls={key} onClick={e=>{let target=e.currentTarget;set(active?-1:i);if(!active)requestAnimationFrame(()=>{if(target.getBoundingClientRect().top<0)target.scrollIntoView({block:'start',behavior:'instant'})})}}>{industry?title:<span className="serviceGoal">{d['need'+(i+1)]}<span>{title}</span></span>}<span aria-hidden="true">{active?'−':'+'}</span></button>{!industry&&<a href={'/services/'+slugs[i]+'/'} aria-label={'Explore '+title}>Details ↗</a>}</div>
<div hidden={!active} id={key}>{active&&<div className="explain"><div><small>{industry?'EXAMPLE':'HOW IT WORKS'}</small><h3>{guides[id][0]}</h3>{!industry&&<p>{d['detail'+(i+1)]}</p>}<ol>{guides[id].slice(1).map(s=><li key={s}>{s}</li>)}</ol></div><Player id={id}/></div>}</div></div>
})}</div>}

