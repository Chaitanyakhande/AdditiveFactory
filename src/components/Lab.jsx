import {useVisible} from '../motion/Motion'
import React,{useState,useRef,useEffect} from 'react'
const labels=['Layer height','Copies per pour','Scan position','Scale','Choose a step']
const ticks=[['0.1 mm','0.2 mm','0.3 mm'],['1 copy','2 copies'],[],['1:50','1:100','1:200'],['Place the part','Line it up','Hold it still']]
const parts=s=>{let [a,...b]=s.split('|');return [a,b.join('|')]}
const many=(n,fn)=>Array.from({length:n},(_,j)=><g key={j}>{fn(j)}</g>)
const aqua='#43d8ff',dark='#0e2439',sil='#b1cddd'
function Scene({id,k,q,playing}){
 const count=[120,60,40][k]||60,scale=[1,.5,.25][k]||1,x=44+3.52*k
 const line='M44 190L105 190L105 135Q179 35 246 100L289 146H396'
 return <svg className={playing?"labArt running":"labArt"} viewBox="0 0 440 260" aria-hidden="true">
 <defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".85" fill="#477087"/></pattern>
 <linearGradient id="titanium" x2="1" y2="1"><stop stopColor="#f2fdff"/><stop offset="1" stopColor="#5084a2"/></linearGradient>
 <clipPath id="cut"><rect x="0" y="0" width={x} height="260"/></clipPath>
 <clipPath id="build"><rect className="growing" x="0" y="0" width="440" height="260"/></clipPath></defs>
 <rect width="440" height="260" fill="url(#dots)"/>
 {id===0&&<><rect x="43" y="218" width="354" height="10" rx="4" fill={sil}/><g clipPath="url(#build)">{many(count,j=>{let w=268-145*Math.pow(j/count,2);return <rect x={220-w/2} y={218-(j+1)*180/count} width={w} height={180/count-.58} rx=".7" fill={j%2?aqua:'#0db3ee'}/>})}</g><path d="M64 38H42V218H64M42 128H55" fill="none" stroke={sil}/><text x="31" y="128" fill="white" transform="rotate(-90 31 128)" textAnchor="middle">12 mm</text></>}
 {id===1&&<>{many(k+1,j=><g transform={'translate('+(220-k*94+188*j)+' 0)'}><rect x="-86" y="74" width="172" height="141" rx="14" fill="url(#titanium)"/><path fill={dark} d="M-10 74H10V108H56V184H-56V108H-10Z"/><rect className="pour" x="-52" y="111" width="104" height="69" rx="5" fill={aqua}/><rect x="-5" y="48" width="10" height="66" fill={aqua}/><path d="M-28 19H28L10 51H-10Z" fill={sil}/><circle cy="146" r="17" fill={dark}/></g>)}</>}
 {id===2&&<><path d={line} fill="none" stroke={sil} strokeOpacity=".45" strokeDasharray="5 6" strokeWidth="2"/>{many(79,j=>{let u=j/78,a=105+184*u;let y=u<.766?135-200*(u/.766)+165*(u/.766)**2:100+(a-246)*46/43;return <circle cx={a} cy={y+Math.sin(j*3)*3+20*Math.exp(-((a-170)**2)/290)} r="2.1" fill="#ffc379"/>})}<path d={line} fill="none" stroke={aqua} strokeWidth="4" clipPath="url(#cut)"/><path d={'M'+x+' 30V225'} stroke={aqua} strokeWidth="2"/><rect x={x-5} y="26" width="10" height="10" fill="white"/><text x="48" y="240" fill="#ffc379">● Measured points</text><text x="245" y="240" fill={aqua}>━ Proposed shape</text></>}
 {id===3&&<><path d="M35 228H405" stroke={sil}/><g className="building" style={{transform:'translate(220px,228px) scale('+scale+')'}}><path d="M-115 0V-162H47V0Z" fill="url(#titanium)"/><path d="M47 0L115 -35V-197L47 -162Z" fill="#36789b"/><path d="M-115 -162L-47 -197H115L47 -162Z" fill={aqua}/>{many(8,j=><><rect x="-107" y={-154+19*j} width="146" height="11" fill={dark}/><path d={'M50 '+(-154+19*j)+'l60 -31'} stroke="#102e4c" strokeWidth="9"/></>)}</g></>}
 {id===4&&<><path d="M38 184L120 118H400L318 184Z" fill="#527899"/><path d="M38 184H318V201H38Z" fill={sil}/>{[[101,171],[263,171],[230,139]].map(([a,b])=><ellipse key={a} cx={a} cy={b} rx="16" ry="8" fill={aqua}/>)}{[158,304].map(a=><rect key={a} x={a} y="79" width="16" height="52" rx="4" fill={aqua}/>)}<g className="moving" style={{transform:k?'translate(0,0)':'translate(26px,-70px)'}}><path d="M87 126L143 87H337L281 126Z" fill="url(#titanium)"/><path d="M87 126H281V162H87Z" fill="#719bb4"/><path d="M281 126L337 87V123L281 162Z" fill="#426f8a"/><ellipse cx="209" cy="106" rx="37" ry="12" fill={dark}/></g><rect x="69" y="123" width="18" height="51" rx="4" fill={aqua}/><path className="moving" style={{transform:k===2?'translateX(0)':'translateX(53px)'}} d="M285 127H325V166H285Z" fill="#ffbf79"/><text x="220" y="235" textAnchor="middle" fill={sil}>{['Align over supports','Seat against stops','Clamp against references'][k]}</text></>}
 </svg>
}
function Lab({id,d}){
 const n=id+1,[k,set]=useState([1,0,56,1,0][id]),[qty,Q]=useState(24),[playing,play]=useState(false),[option,O]=useState(0)
 const [title,copy]=parts(d['experiment'+n]),opts=['A','B','C'].map(c=>parts(d['option'+c+n]))
 const el=useRef(),visible=useVisible(el)
 useEffect(()=>{
  if(!playing||!visible||id<2)return
  if(id>2){const timer=setInterval(()=>set(x=>(x+1)%3),2100);return()=>clearInterval(timer)}
  let last,frame
  function tick(now){
   if(last){const dt=Math.min(65,now-last);set(x=>(x+dt/55)%100)}
   last=now;frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)
 },[playing,id,visible])
 const valid=Number.isInteger(+qty)&&qty>=10&&qty<=200
 const value=[([120,60,40][k]+' layers'),valid?Math.ceil(qty/(k+1))+' pours':'Enter 10–200 parts',Math.round(k)+'% scanned',['600 × 360 × 480 mm','300 × 180 × 240 mm','150 × 90 × 120 mm'][k],['3 supports','2 side contacts + 1 stop','Position held'][k]][id]
 return <><section ref={el} className="lab" id="lab"><div><small>TRY IT / 0{n}</small><h2>{title}</h2><p>{copy}</p>
 {id===1&&<label>Order quantity<input type="number" min="10" max="200" value={qty} onChange={e=>Q(e.target.value)}/></label>}
 <b>{labels[id]}</b>
 {id===2?<input aria-label="Scan position" type="range" min="0" max="100" value={k} onChange={e=>{play(false);set(+e.target.value)}}/>:<div className="labPills">{ticks[id].map((name,j)=><button key={name} aria-pressed={j===k} onClick={()=>{play(false);set(j)}}>{name}</button>)}</div>}
 <p className="labNote">This is an example. We’ll check the details of your own project with you.</p></div>
 <div className="stage"><Scene id={id} k={k} q={qty} playing={playing&&visible}/><div><strong>{value}</strong><button onClick={()=>play(!playing)}>{playing?'Ⅱ Pause':'▷ Play'}</button></div></div></section>
 <section className="decisions"><small>CHOOSE AN EXAMPLE</small><h2>{d['focus'+n]}</h2><div className="labPills">{opts.map(([name],i)=><button key={i} aria-pressed={i===option} onClick={()=>O(i)}>{name}</button>)}</div><p key={option} aria-live="polite">{opts[option][1]}</p></section></>
}
export default function DeepDive({id,d}){
 const ref=useRef()
 useEffect(()=>{let o=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('arrived')}),{threshold:.1});for(let x of ref.current.children)o.observe(x);return()=>o.disconnect()},[])
 return <><Lab id={id} d={d}/><section className="routeSteps"><small>STEP BY STEP</small><h2>How we make it</h2><div ref={ref}>{['A','B','C','D'].map((c,i)=>{let [title,text]=parts(d['phase'+c+(id+1)]);return <div key={c} style={{animationDelay:i*.13+'s'}}><strong>0{i+1}</strong><h3>{title}</h3><p>{text}</p></div>})}</div></section></>
}
