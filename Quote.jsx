import React,{useEffect,useRef,useState} from 'react'
import {Viewer,readModel,quoteData,quoteMaterials} from './Studio'
import './quote.css'

const HELP='Help me choose'
const stages=['Configure','Design file','Contact']
const finishes=['Help me choose','As manufactured','Smoothing','Colouring','Assembly','Other / multiple finishes']
const iconNames=['help','print','cast','scan','building','fixture','finish','multiple']
const formatBytes=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB'
const release=obj=>obj?.traverse(m=>{if(m.isMesh)m.geometry?.dispose()})
const dateLabel=value=>value?new Date(value+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Flexible'
function localDate(){const n=new Date();return [n.getFullYear(),String(n.getMonth()+1).padStart(2,'0'),String(n.getDate()).padStart(2,'0')].join('-')}
function Summary({service,material,quantity,finish,model,units,deadline,compact=false}){
 const rows=[['Service',service],['Material',material],['Quantity',quantity?quantity+' pcs':'Not set'],['Finish',finish],['Design file',model?.file?model.file.name:model?.loading?'Reading file…':'Not attached'],...(model?.file?[['Dimensions',model.dimensions+' '+units]]:[]),['Deadline',dateLabel(deadline)]]
 return <div className={'quoteSummary'+(compact?' quoteSummaryCompact':'')}><h3>Project summary</h3><dl>{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>
}
export default function QuoteSection({d,material,select,current,demo,submit}){
 const initial=current>=0?d['service'+(current+1)]||HELP:HELP
 const [step,setStep]=useState(0),[service,setService]=useState(initial),[quantity,setQuantity]=useState('1'),[finish,setFinish]=useState(HELP)
 const [model,setModel]=useState(null),[units,setUnits]=useState('mm'),[deadline,setDeadline]=useState(''),[email,setEmail]=useState(''),[message,setMessage]=useState('')
 const [dragging,setDragging]=useState(false),[sending,setSending]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false)
 const [wire,setWire]=useState(false),[fileError,setFileError]=useState('')
 const input=useRef(null),seq=useRef(0),heading=useRef(null),form=useRef(null),quantityInput=useRef(null),first=useRef(true),busy=useRef(false),dragDepth=useRef(0)
 const modelRef=useRef(model);modelRef.current=model
 useEffect(()=>{return()=>{seq.current++;release(modelRef.current?.obj)}},[])
 useEffect(()=>{
  if(first.current){first.current=false;return}
  const el=heading.current;if(!el)return
  el.focus({preventScroll:true})
  const r=el.getBoundingClientRect()
  if(r.top<12||r.top>window.innerHeight*.60)el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 },[step,saved])
 const options=[{name:HELP,desc:'Tell us what you need'},...[1,2,3,4,5].map(i=>({name:d['service'+i],desc:d['need'+i]})),{name:'Smoothing, colouring or assembly',desc:'Finish an existing part'},{name:'Multiple services',desc:'Combine manufacturing processes'}].filter(o=>o.name)
 const summary={service,material,quantity,finish,model,units,deadline}
 function clearModel(){
  seq.current++;release(modelRef.current?.obj);setModel(null);setWire(false);setFileError('');if(input.current)input.current.value=''
 }
 async function load(file){
  if(!file)return
  const token=++seq.current
  release(modelRef.current?.obj);setWire(false);setFileError('');setModel({loading:true,name:file.name,size:file.size})
  try{
   if(file.name.length>255)throw new RangeError('Rename the design file to fewer than 256 characters.')
   const result=await readModel(file)
   if(token===seq.current){setModel({...result,file});setUnits('mm')}
   else release(result.obj)
  }catch(err){if(token===seq.current)setModel({error:true,name:file.name,reason:err instanceof RangeError?err.message:'No readable mesh found. Re-export the model as a binary STL or OBJ with faces.'})}
 }
 function drop(e){
  e.preventDefault();dragDepth.current=0;setDragging(false)
  if(sending)return
  if(e.dataTransfer.files.length!==1){setFileError('Please choose one STL or OBJ file at a time.');return}
  load(e.dataTransfer.files[0])
 }
 function advance(){
  if(step===0){if(!quantityInput.current?.reportValidity())return}
  if(step===1&&(model?.loading||model?.error))return
  setError('');setStep(s=>Math.min(2,s+1))
 }
 function back(){setError('');setStep(s=>Math.max(0,s-1))}
 function reset(){
  clearModel();setService(initial);select(HELP);setQuantity('1');setFinish(HELP);setUnits('mm');setDeadline('');setEmail('');setMessage('');setError('');setStep(0);setSaved(false)
 }
 async function onSubmit(e){
  e.preventDefault()
  if(step<2){advance();return}
  if(busy.current||saved||model?.loading||model?.error)return
  if(!message.trim()){setError('Please describe what you would like to make.');return}
  busy.current=true;setSending(true);setError('')
  try{await submit(await quoteData(e.currentTarget,model,demo));setSaved(true)}
  catch(err){setError(err.message||'Unable to save the enquiry. Please try again.')}
  finally{busy.current=false;setSending(false)}
 }
 const phone=d.phone.replace(/[^+0-9]/g,''),whatsapp=d.phone.replace(/[^0-9]/g,'')
 return <section id="contact" className="quoteSection">
  <div className="quoteIntro">
   <small>04 / CONTACT</small><h2>Get a quote<em>.</em></h2>
   <p>Let's make your idea real. Choose a service, share your design if you have one, and tell us what you need.</p>
   {demo&&<div className="quoteDemo"><strong>Demo workspace</strong><span>Use test details and files only. Enquiries stay in this browser; they are not sent to Additive Factory. <a href="#quote-direct">Contact the team directly</a> for a real quote.</span></div>}
  </div>
  <form className="quoteWorkspace" ref={form} onSubmit={onSubmit} aria-label="Project quotation">
   <div className="quoteProgress" aria-label="Quotation progress">
    {stages.map((label,i)=><div key={label} className={'quoteProgressItem'+(step===i&&!saved?' active':'')+(i<step||saved?' complete':'')} aria-current={step===i&&!saved?'step':undefined}><span className="quoteStepDot">{i<step||saved?'✓':i+1}</span><span>{label}</span></div>)}
   </div>
   {['service','material','quantity','finish','units','deadline'].map(key=><input key={key} type="hidden" name={key} value={{service,material,quantity,finish,units,deadline}[key]}/>)}
   {saved?<div className="quoteSuccess quotePanel">
    <span className="quoteSuccessMark" aria-hidden="true">✓</span><h3 tabIndex={-1} ref={heading}>{demo?'Demo enquiry saved':'Enquiry received'}</h3>
    <p>{demo?'Your test enquiry is saved in this browser. Nothing has been sent to the team.':'Thank you. Your enquiry has been received.'}</p>
    <button type="button" className="quotePrimary" onClick={reset}>Start another enquiry</button>
   </div>:<div className="quotePanel" key={step}>
    {step===0&&<>
     <h3 ref={heading} tabIndex={-1}>Configure your project</h3><p className="quoteLead">Select the closest service. You don't need to know the exact process.</p>
     <fieldset className="quoteServices"><legend>Service</legend><div className="quoteServiceGrid">{options.map((option,i)=><label className="quoteOption" key={option.name}><input type="radio" name="quoteChoice" value={option.name} checked={service===option.name} onChange={()=>setService(option.name)}/><span className={'quoteServiceIcon '+iconNames[i]} aria-hidden="true"><i/></span><span className="quoteOptionCopy"><strong>{option.name}</strong><span>{option.desc}</span></span><span className="quoteRadio" aria-hidden="true"/></label>)}</div></fieldset>
     <div className="quoteFieldsRow"><label>Material<select value={material} onChange={e=>select(e.target.value)}>{[HELP,...quoteMaterials].map(m=><option key={m}>{m}</option>)}</select></label><label>Quantity <span className="quoteFieldNote">pieces</span><input ref={quantityInput} type="number" inputMode="numeric" min="1" max="999999" step="1" required value={quantity} onChange={e=>setQuantity(e.target.value)}/></label></div>
     <label>Surface finish <span className="quoteFieldNote">optional</span><select value={finish} onChange={e=>setFinish(e.target.value)}>{finishes.map(f=><option key={f}>{f}</option>)}</select></label>
    </>}
    {step===1&&<>
     <h3 ref={heading} tabIndex={-1}>Upload your design</h3><p className="quoteLead">Have a 3D model? Attach it for a closer look. You can continue without one.</p>
     <input ref={input} className="quoteNativeFile" type="file" accept=".stl,.obj" tabIndex={-1} aria-label="Choose a design file" onChange={e=>{const f=e.target.files[0];if(f)load(f);e.target.value=''}}/>
     <div className={'quoteDrop'+(dragging?' dragging':'')+(model?.loading?' processing':'')} onDragEnter={e=>{e.preventDefault();dragDepth.current++;setDragging(true)}} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}} onDragLeave={e=>{e.preventDefault();if(--dragDepth.current<=0){dragDepth.current=0;setDragging(false)}}} onDrop={drop}>
     <span className="quoteUploadGlyph" aria-hidden="true">↑</span><strong>{dragging?'Drop your design here':model?.file?'Replace your design file':'Drag and drop your design file'}</strong><span>STL or OBJ · One file</span><button type="button" className="quoteChoose" onClick={()=>input.current?.click()}>{model?.file?'Choose another file':'Browse files'}</button>
     </div>
     {fileError&&<p className="quoteError" role="alert">{fileError}</p>}
     {model?.loading&&<div className="quoteFileInfo" role="status"><span className="quoteSpinner"/><div><strong>Reading model…</strong><span>{model.name}</span></div><button type="button" onClick={clearModel}>Cancel</button></div>}
     {model?.error&&<div className="quoteError" role="alert"><strong>{model.name}</strong><p>{model.reason}</p><button type="button" onClick={clearModel}>Remove file and continue</button></div>}
     {model?.file&&<div className="quotePreview">
      <div className="quoteFileInfo"><div><strong>{model.file.name}</strong><span>{formatBytes(model.file.size)} · {model.triangles.toLocaleString('en-IN')} triangles</span></div><button type="button" onClick={clearModel}>Remove</button></div>
      <div className="quotePreviewModes" role="group" aria-label="Model viewing mode"><button type="button" aria-pressed={!wire} onClick={()=>setWire(false)}>Solid</button><button type="button" aria-pressed={wire} onClick={()=>setWire(true)}>Wireframe</button></div>
      <Viewer key={model.file.name+model.file.lastModified} id={6} shape={model.obj} value={0} wire={wire}/>
      <div className="quoteDimensions"><div><span>Overall dimensions</span><strong>{model.dimensions} {units}</strong></div><label>Design unit<select value={units} onChange={e=>setUnits(e.target.value)}>{['mm','cm','in','m'].map(u=><option key={u}>{u}</option>)}</select></label></div>
     </div>}
     <details className="quoteFileHelp"><summary>Supported files and limits</summary><p>Binary STL: up to 50 MB. ASCII STL or OBJ: up to 8 MB. Preview supports up to 1,050,000 triangles. {demo?'Use test files only; the file stays in this browser.':'Your file is sent with the enquiry when you submit.'}</p></details>
    </>}
    {step===2&&<>
     <h3 ref={heading} tabIndex={-1}>Request your quote</h3><p className="quoteLead">Tell us where to reply and add any details that will help us understand your project.</p>
     <label>Email address<input type="email" name="email" required maxLength={254} placeholder={demo?'test@example.com':'you@company.com'} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
     <label>Preferred deadline <span className="quoteFieldNote">optional</span><input type="date" min={localDate()} value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
     <label>What would you like to make?<textarea name="message" required maxLength={3000} placeholder="Describe the part, its dimensions, use and any special requirements…" value={message} onChange={e=>setMessage(e.target.value)}/></label>
     <Summary {...summary} compact/>
     {demo&&<p className="quoteNotice">This saves a test enquiry locally. No email or file is sent to the team.</p>}
    </>}
    {error&&<p className="quoteError" role="alert">{error}</p>}
    <div className="quoteActions">{step>0?<button type="button" className="quoteBack" onClick={back} disabled={sending}>← Back</button>:<span className="quoteActionHint">Step 1 of 3</span>}<button type="submit" className="quotePrimary" disabled={sending||(step===1&&(model?.loading||model?.error))}>{sending?'Saving…':step===2?(demo?'Save demo enquiry':'Send enquiry ↗'):step===1&&!model?.file?'Continue without file →':'Continue →'}</button></div>
   </div>}
  </form>
  <div className="quoteSidebar">
   <Summary {...summary}/>
   <div className="quoteDirect" id="quote-direct"><h3>Prefer to speak with us?</h3><p>{d.timing}</p><p className="quoteLocation">{d.location}</p><div className="quoteContactLinks"><a href={'mailto:'+d.email}><span>Email</span><strong>{d.email}</strong><span aria-hidden="true">↗</span></a><a href={'tel:'+phone}><span>Phone</span><strong>{d.phone}</strong><span aria-hidden="true">↗</span></a><a href={'https://wa.me/'+whatsapp}><span>WhatsApp</span><strong>Chat with our team</strong><span aria-hidden="true">↗</span></a></div></div>
  </div>
 </section>
}
