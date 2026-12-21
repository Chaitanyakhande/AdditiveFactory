import React,{useEffect,useRef} from 'react'
export default function About({d}){
 const blueprint=useRef()
 useEffect(()=>{const node=blueprint.current;if(!node)return;const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){node.classList.add('blueprintReady');io.disconnect()}},{threshold:.25});io.observe(node);return()=>io.disconnect()},[])
 const steps=[['Share your idea','Drawing, sample part or a description'],['Agree the specification','Size, material, finish and estimate'],['Make and check','Manufacture, finish and inspect'],['Pack and ship','Delivery in India and abroad']]
 return <section id="about"><div className="aboutTop"><div><small>ABOUT US</small><h2>Additive Factory<em>.</em></h2><p>{d.about}</p><a className="explorerLink" href="/gallery/">See our work ↗</a></div><div className="aboutFact"><div className="aboutFactLine"/><strong>3,000<span> sq ft</span></strong><p>Workshop in Mumbai</p><span>{d.location}</span></div></div><div className="aboutWorkflow"><h3>From your first message to delivery</h3><p>{d.workflow}</p><div ref={blueprint} className="workflowGrid blueprintFlow">{steps.map(([t,v],i)=><div key={t}><span className="workflowNum">{i+1}</span><strong>{t}</strong><span>{v}</span></div>)}</div></div></section>
}
