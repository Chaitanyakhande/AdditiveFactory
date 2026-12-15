import slugs from './routes.json'
import {Viewer} from './Studio'
import React,{useState,useEffect,useRef} from 'react'
import seed from './catalogue.json'
export const guides=[
['Layer by layer','Slice the CAD model into thin cross-sections.','An FFF nozzle traces each layer in molten plastic.','The layers form a bracket ready for finishing.'],
['From master to copies','A master pattern gives the silicone mould its shape.','Polyurethane fills the cavity under vacuum.','After curing, the mould opens to release the copy.'],
['Part to CAD','Start with an existing part and identify its key features.','A scanner records points across the surface.','Rebuild the surfaces in CAD and check them against the original.'],
['A building in miniature','Reduce the building drawings to a common scale.','Stack printed floors on the model base.','Fit the roof to review the complete form.'],
['Repeatable positioning','Locate the part against the fixture stops.','Close the clamps to hold it in position.','Check alignment before repeating the operation.'],
['Dashboard fit check','Print a sample bezel around the display opening.','Seat it in a dashboard mock-up.','Review edge gaps before making a batch.'],
['Cabin airflow mock-up','Model a curved air duct for a cabin interior.','Print a sample to check the routing.','Check opening alignment with the neighbouring duct.'],
['Drone enclosure','Start with a lightweight frame mock-up.','Lower a printed cover over the centre.','Check the mounting points and arm clearance.'],
['Handheld device mock-up','Print a non-clinical housing prototype.','Fit a sample display into its recess.','Review button reach and screen placement.'],
['Room layout study','Create a floor plan at model scale.','Place miniature furniture inside the plan.','Review the walking space between pieces.'],
['Enclosure prototype','Start with a printed lower shell.','Check the internal space with a sample insert.','Fit the lid to inspect the seam.'],
['Exhibition display','Plan a portable display base.','Assemble the printed uprights.','Add the sign and review the silhouette.'],
['Rolling toy prototype','Print the body of a toy car.','Align the wheels with the axle positions.','Roll the sample to check wheel clearance.'],
['Gripper fit test','Position a sample part between printed jaws.','Bring the jaws together to test contact.','Lift the mock-up to review the grip.'],
['Dental study model','Start with the digital arch from a scan.','Print the model in resin, building up each tooth.','Review the finished arch as a physical reference.']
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
()=> <>{r(66,161,228,9)}{many(4,i=><g transform={'translate(0 '+(-65*(1-Math.min(1,k*4/(i+1))))+')'} opacity={Math.min(1,k*4/(i+1))}>{r(112,135-i*26,136,26,metal,1)}{many(5,j=>r(121+j*25,140-i*26,17,15,navy,1))}</g>)}{r(103,18+30*b,154,9,blue)}</>,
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
const [play,setPlay]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches),[t,setT]=useState(0),ref=useRef(),[visible,show]=useState(false)
useEffect(()=>{let o=new IntersectionObserver(([e])=>show(e.isIntersecting));o.observe(ref.current);return()=>o.disconnect()},[])
useEffect(()=>{if(!play||!visible)return;let timer=setInterval(()=>setT(v=>(v+.0125)%3),40);return()=>clearInterval(timer)},[play,visible])
let step=Math.floor(t)
return <div ref={ref} className="player">{id<5?<Viewer id={id} value={t} fallback={<Diagram id={id} t={t}/>}/>:<Diagram id={id} t={t}/>}<div className="controls"><button onClick={()=>setPlay(!play)}>{play?'Ⅱ Pause':'▷ Play'}</button>{[0,1,2].map(i=><button key={i} aria-label={'Step '+(i+1)} aria-pressed={step===i} onClick={()=>{setPlay(false);setT(i+.78)}}>{i+1}</button>)}</div><div className="caption">{guides[id][step+1]}</div></div>
}
export default function Guide({d,industry=false}){
const [open,set]=useState(-1)
const names=seed.industries.split('\n')
const list=industry?d.industries.split('\n').filter(Boolean):[1,2,3,4,5].map(i=>d['service'+i])
return <div className={industry?'sectors':''}>{list.map((title,i)=>{
let id=industry?names.findIndex(n=>n.toLowerCase()===title.trim().toLowerCase())+5:i
if(industry&&id===4)id=0
const active=open===i,key=(industry?'industry':'service')+i
return <div key={key} className={'entry '+(active?'expanded':'')}><div className="serviceRow"><button className="row" aria-expanded={active} aria-controls={key} onClick={e=>{let target=e.currentTarget;set(active?-1:i);if(!active)requestAnimationFrame(()=>{if(target.getBoundingClientRect().top<0)target.scrollIntoView({block:'start',behavior:'instant'})})}}>{title}<span aria-hidden="true">{active?'−':'+'}</span></button>{!industry&&<a href={'/services/'+slugs[i]+'/'} aria-label={'Explore '+title}>Explore ↗</a>}</div>
<div hidden={!active} id={key}>{active&&<div className="explain"><div><small>{industry?'APPLICATION EXAMPLE':'PROCESS EXAMPLE'}</small><h3>{guides[id][0]}</h3>{!industry&&<p>{d['detail'+(i+1)]}</p>}<ol>{guides[id].slice(1).map(s=><li key={s}>{s}</li>)}</ol></div><Player id={id}/></div>}</div></div>
})}</div>}
