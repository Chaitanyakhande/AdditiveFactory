import React from 'react'
export default function About({d}){
 const steps=[['Share your idea','Drawing, sample part or a description'],['Agree the specification','Size, material, finish and estimate'],['Make and check','Manufacture, finish and inspect'],['Pack and ship','Delivery in India and abroad']]
 return <section id="about"><div className="aboutTop"><div><small>ABOUT US</small><h2>Additive Factory<em>.</em></h2><p>{d.about}</p><a className="explorerLink" href="/gallery/">See our work ↗</a></div><div className="aboutFact"><div className="aboutFactLine"/><strong>3,000<span> sq ft</span></strong><p>Workshop in Mumbai</p><span>{d.location}</span></div></div><div className="aboutWorkflow"><h3>From your first message to delivery</h3><p>{d.workflow}</p><div className="workflowGrid">{steps.map(([t,v],i)=><div key={t}><span className="workflowNum">{i+1}</span><strong>{t}</strong><span>{v}</span></div>)}</div></div></section>
}
