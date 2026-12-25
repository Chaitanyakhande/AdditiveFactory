import {Viewer,readModel} from '../studio/Studio'
import {demoFile} from '../../utils/demoFiles'
import {Images} from '../gallery/Media'
import React,{useState as state,useEffect,useRef} from 'react'
import '../../styles/dashboard.css'
const stages=['New','Reviewing','Quoted','Won','Closed']
const labels=['Overview','Enquiries','Quotations','Site content','Products']
const icons=['M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z','M3 5H21V19H3ZM3 6L12 13L21 6','M5 3H15L19 7V21H5ZM9 11H15M9 15H14','M4 4H20V20H4ZM4 9H20M10 9V20','M3 4H21V20H3ZM3 17L10 9L15 15L18 12L21 16']
const sections={Homepage:/^(headline|intro)/,Infrastructure:/^(facility|equipment|spec)/,...Object.fromEntries(['3D printing','Casting','Reverse engineering','Scale models','Jigs & fixtures'].map((name,i)=>[name,new RegExp('^(service|need|detail|fit|brief|question|answer|focus|experiment|option[A-C]|phase[A-D])'+(i+1)+'(_|$)')])),Industries:/^industries/,About:/^(about|workflow)/,Contact:/^(timing|phone|email|location)/}
const money=x=>Number(x).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2})
const status=m=>m.stage||'New'
const stamp=m=>new Date(m.created.replace(' ','T')+'Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
const ref=m=>'AF-'+String(m.id).padStart(4,'0')
const split=m=>{let [title,...body]=m.message.split(' — ');return body.length?[title,body.join(' — ')]:['General enquiry',title]}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function csv(rows){
 const cell=x=>'"'+String(x??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"'
 download(new Blob(['\ufeff'+[['Reference','Created UTC','Customer','Request','Details','Status','Quote INR','Follow-up'],...rows.map(m=>[ref(m),m.created,m.email,...split(m),status(m),m.amount,m.due])].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv'}),'AdditiveFactory-enquiries.csv')
}
function EnquiryModel({item,auth}){
 const [model,set]=state(null),[loading,busy]=state(false),[error,warn]=state('')
 const source=useRef(null),request=useRef()
 useEffect(()=>()=>request.current?.abort(),[])
 async function open(action,local){
  busy(true);warn('')
  const controller=new AbortController()
  request.current=controller
  try{
   let file=local||source.current
   if(!file&&item.localAttachment)file=await demoFile(item.id)
   else if(!file&&item.filename){
    const response=await fetch('/api/file',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},body:JSON.stringify({id:item.id})})
    if(!response.ok)throw Error()
    file=await response.blob()
   }
   if(controller.signal.aborted)return
   if(!file)return warn('The saved file is unavailable in this browser.')
   if(!local)source.current=file
   if(action==='download')return download(file,item.filename)
   const name=local?.name||item.filename
   const parsed=await readModel(file,name)
   if(!controller.signal.aborted)set({...parsed,name})
  }catch(e){
   if(!controller.signal.aborted)warn(e instanceof RangeError?e.message:'Could not open the file. Check the attachment and try again.')
  }finally{busy(false)}
 }
 return <div className="enquiryModel">
 {item.filename?<><div className="fileActions">
 {!model&&<button type="button" className="primary" disabled={loading} onClick={()=>open('preview')}>Preview 3D</button>}
 <button type="button" disabled={loading} onClick={()=>open('download')}>↓ Download {item.filename}</button></div>
 {item.localAttachment&&<p>Saved in this browser only.</p>}</>:!model&&<label>This earlier enquiry saved only the filename and dimensions. Select the original file for a temporary preview. It stays on this device.
 <input aria-label="Choose local model" type="file" accept=".stl,.obj" disabled={loading} onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)open('preview',file)}}/></label>}
 {loading&&<p role="status">Opening file…</p>}
 {error&&<p role="alert">{error}</p>}
 {model&&<><button type="button" onClick={()=>set(null)}>Close preview ×</button>
 <Viewer id={6} shape={model.obj} value={0}/>
 <p>{!item.filename&&'Local preview · '}{model.name}<br/>{model.triangles.toLocaleString('en-US')} triangles · {model.dimensions} (file units)</p></>}
 </div>
}
function Record({item,close,save,auth,site}){
 const [draft,edit]=state({id:item.id,stage:status(item),amount:item.amount??'',notes:item.notes||'',due:item.due||'',terms:item.terms||''}),[error,err]=state(''),[busy,setBusy]=state(false)
 const dialog=useRef()
 useEffect(()=>{dialog.current.showModal()},[])
 function field(k){return {value:draft[k],onChange:e=>edit({...draft,[k]:e.target.value})}}
 const [title,body]=split(item)
 async function submit(e){
 e.preventDefault()
 const print=e.nativeEvent.submitter?.value==='print'
 if((print||['Quoted','Won'].includes(draft.stage))&&!(Number(draft.amount)>0))return err('Enter a positive quote total first.')
 setBusy(true)
 try{await save({...draft,amount:draft.amount===''?null:Number(draft.amount)});if(print)window.print();else close()}catch(ex){err(ex.message)}finally{setBusy(false)}}
 return <dialog ref={dialog} onCancel={close}><form onSubmit={submit}>
 <div className="bar"><small>{ref(item)} · {stamp(item)}</small><button type="button" onClick={close} aria-label="Close enquiry">✕</button></div>
 <h2>{item.email}</h2><b>{title}</b><p>{body}</p>
 {(item.filename||/\.(stl|obj)\s*·/i.test(title))&&<EnquiryModel key={item.id} item={item} auth={auth}/>}
 <div className="pair"><label>Status<select {...field('stage')}>{stages.map(x=><option key={x}>{x}</option>)}</select></label><label>Follow-up date<input type="date" {...field('due')}/></label></div>
 <label>Quote total (INR)<input type="number" min=".01" max="999999999" step=".01" placeholder="Enter agreed total" {...field('amount')}/></label>
 <label>Scope, delivery and tax terms · visible on quote<textarea maxLength={1800} {...field('terms')}/></label>
 <label>Internal notes<textarea maxLength={1800} {...field('notes')}/></label>
 <div role="alert">{error}</div>
 <div className="bar"><button disabled={busy} value="print">Save & print PDF</button><button className="primary" disabled={busy}>Save changes</button></div>
 </form><div className="paper"><img src="/logo.jpg" alt="Additive Factory"/><h2>Quotation · {ref(item)}</h2><p>{new Date().toLocaleDateString('en-IN')} · Prepared for {item.email}</p><h3>{title}</h3><p>{draft.terms}</p><h2>{money(draft.amount)}</h2><p>{site.email} · {site.phone}<br/>{site.location}</p></div></dialog>
}
function Editor({site,publish}){
 const [group,pick]=state('Homepage'),[draft,edit]=state(site),[msg,set]=state(''),[busy,lock]=state(false)
 const changed=Object.keys(site).filter(k=>site[k]!==draft[k])
 useEffect(()=>{if(!changed.length)return;const guard=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard)},[changed.length])
 return <div className="panel"><div className="filters">{Object.keys(sections).map(x=><button key={x} aria-pressed={x===group} onClick={()=>pick(x)}>{x}</button>)}</div>
 <form onSubmit={async e=>{e.preventDefault();const empty=Object.keys(draft).find(k=>!draft[k].trim());const invalid=Object.keys(draft).find(k=>/^(experiment|phase|option)/.test(k)&&(!draft[k].includes('|')||draft[k].split('|').some(t=>!t.trim())));if(invalid)return set('Use title | description for '+invalid);if(empty)return set('Complete the '+empty+' field before saving.');lock(true);try{await publish(draft);set('Changes saved. Refresh the website to see them.')}catch(ex){set(ex.message)}finally{lock(false)}}}>
 {Object.keys(draft).filter(k=>sections[group].test(k)).map(k=><label key={k}>{/^(experiment|phase|option)/.test(k)?k.replace(/[0-9]/g,'').replace(/([A-Z])/,' $1')+' (title | description)':k.startsWith('need')?'Customer goal on the homepage':k.startsWith('focus')?'Application guide heading':k==='industries'?'Industries (one per line)':k.startsWith('brief')?'Enquiry checklist (one item per line)':k.startsWith('fit')?'When to use this service':k.includes('_')?(k.startsWith('question')?'Question ':'Answer ')+k.slice(-1):k.replace(/(\d)/,' $1').replace(/^./,x=>x.toUpperCase())}<textarea required maxLength={k==='headline'?50:800} rows={k==='industries'?11:3} value={draft[k]} onChange={e=>{edit({...draft,[k]:e.target.value});set('')}}/></label>)}
 <div className="bar"><button type="button" onClick={()=>{edit(site);set('')}} disabled={!changed.length}>Discard edits</button><button className="primary" disabled={busy||!changed.length}>Save all changes</button></div><p role="status">{msg||changed.length+' unsaved fields'}</p></form></div>
}
export default function Dashboard({api,demo=false,shared=false}){
 const [data,D]=state(),[key,K]=state(''),[page,P]=state(0),[query,Q]=state(''),[filter,F]=state('All'),[item,I]=state(null),[error,E]=state('')
 async function load(path='admin'){
 try{D(await api(path,{},key));E('')}catch(e){E(e.message)}}
 useEffect(()=>{document.title='Dashboard | Additive Factory';if(demo)load()},[])
 const logo=<a href="/"><img src="/logo.jpg" alt="Additive Factory"/></a>
 if(!data)return <div className="desk gate"><form className="panel" onSubmit={e=>{e.preventDefault();load()}}>{logo}<h1>Admin sign in</h1>{!demo&&<label>Password<input type="password" autoComplete="current-password" required value={key} onChange={e=>K(e.target.value)}/></label>}<button className="primary">{demo?'Open preview':'Sign in'}</button><p role="alert">{error}</p></form></div>
 const all=data.messages,quotes=all.filter(m=>m.amount>0),counts=stages.map(s=>all.filter(m=>status(m)===s).length)
 const rows=(page===2?quotes:all).filter(m=>(filter==='All'||status(m)===filter)&&[m.email,m.message,m.notes,ref(m)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const go=(p,f='All')=>{P(p);Q('');F(f);E('')}
 const today=new Date().toLocaleDateString('sv-SE'),due=all.filter(m=>m.due&&!['Won','Closed'].includes(status(m))).sort((a,b)=>a.due.localeCompare(b.due))
 return <div className="desk"><div className="rail">{logo}<div className="railnav">{labels.map((l,i)=><button key={l} aria-pressed={page===i} onClick={()=>go(i)}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d={icons[i]}/></svg>{l}</button>)}</div><a href="/" target="_blank" rel="noreferrer">View website →</a>{!demo&&<button onClick={()=>location.reload()}>Sign out</button>}</div>
 <div className="work"><div className="bar"><div><small>{demo?'BROWSER DEMO · LOCAL ONLY':'ADDITIVE FACTORY / ADMIN'}</small><h1>{labels[page]}</h1></div><div className="filters">{page<3&&<button onClick={()=>load()}>↻ Refresh</button>}{page<3&&<button className="primary" disabled={!rows.length} onClick={()=>csv(rows)}>Export CSV ↓</button>}</div></div>
 {error&&<p role="alert">{error}</p>}
 {shared&&page<3&&<p>Enquiries and quotes are local demos. Site content and published projects are visible to all visitors.</p>}
 {(demo||shared)&&page<3&&<div className="bar demoInfo"><span>Test data stays in this browser. Sample leads use fictional addresses.</span><button onClick={()=>{if(!all.some(m=>m.sample))load("samples");else if(confirm("Remove the sample leads and their edits? Your own enquiries will stay."))load("clearSamples")}}>{all.some(m=>m.sample)?'Remove samples':'Load sample leads'}</button></div>}
 {page===0&&<><div className="stats">{[['Enquiries',all.length,1],['New leads',counts[0],1,'New'],['Quotes',quotes.length,2],['Won value',money(all.filter(m=>status(m)==='Won').reduce((sum,m)=>sum+Number(m.amount||0),0)),1,'Won']].map(([title,value,p,f])=><button key={title} onClick={()=>go(p,f)}>{title}<strong>{value}</strong></button>)}</div>
 <div className="twins"><div className="panel"><h2>Lead pipeline</h2>{stages.map((s,i)=><button className="meter" key={s} onClick={()=>go(1,s)}><span>{s}</span><i><b style={{width:100*counts[i]/Math.max(1,all.length)+'%'}}/></i>{counts[i]}</button>)}</div>
 <div className="panel"><h2>Follow-ups</h2>{due.length===0&&<p>No follow-ups scheduled. Open an enquiry to set a date.</p>}{due.slice(0,5).map(m=><button className="follow" key={m.id} onClick={()=>I(m)}><span>{m.email}</span><b className={m.due<=today?'urgent':''}>{m.due}</b></button>)}</div></div></>}
 {page===4&&<Images api={api} site={data.site} auth={key} demo={demo}/>}
 <div hidden={page!==3}>{demo&&<div className="bar demoInfo"><span>Changes apply to this browser only.</span><button onClick={async()=>{if(confirm("Reset the website text and discard unsaved edits? Enquiries will stay.")){await api("resetText",{});location.reload()}}}>Reset demo text</button></div>}<Editor site={data.site} publish={async v=>D(await api('save',v,key))}/></div>
 {page<3&&<div className="panel"><div className="bar"><h2>{page===0?'Recent enquiries':rows.length+' results'}</h2>{!page?<button onClick={()=>go(1)}>View all →</button>:<div className="filters"><input type="search" aria-label="Search enquiries" placeholder="Search email, part or ID" value={query} onChange={e=>Q(e.target.value)}/><select aria-label="Filter by status" value={filter} onChange={e=>F(e.target.value)}>{['All',...stages].map(s=><option key={s}>{s}</option>)}</select></div>}</div>
 {rows.slice(0,page?undefined:6).map(m=><button className="lead" key={m.id} onClick={()=>I(m)}><span><b>{m.email}</b><br/>{m.sample?'Sample · ':''}{stamp(m)}</span><span>{split(m)[0]}</span><span className={'badge st'+stages.indexOf(status(m))}>{status(m)}</span><b>{m.amount?money(m.amount):'—'} ›</b></button>)}
 {!rows.length&&<p>{page===2?'Save a total in an enquiry to create a quotation.':all.length?'No matching enquiries.':'No enquiries yet. New requests from the website will appear here.'}</p>}</div>}
 </div>{item&&<Record item={item} site={data.site} auth={key} close={()=>I(null)} save={async v=>D(await api('lead',v,key))}/>}</div>
}
