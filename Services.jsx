import DeepDive from './Lab'
import React from 'react'
import {Player} from './Guide'
import slugs from './routes.json'
export default function Service({d,id}){
 const n=id+1
 return <>
 <section className="serviceHero">
 <div><a className="crumb" href="/#services">← All services</a><small>MANUFACTURING SERVICES</small>
 <h1>{d['service'+n]}<em>.</em></h1><p>{d['detail'+n]}</p>
 <a href="#contact" className="cta">Request a quote ↘</a><a className="tryLab" href="#lab">Try an example ↓</a></div>
 <div className="serviceVisual"><div className="serviceVisualLabel"><span>Process demonstration</span><span aria-hidden="true">01 — 03</span></div><Player id={id}/></div></section>
 <DeepDive id={id} d={d}/>
 <section className="brief"><div><small>WHEN TO CHOOSE THIS</small><h2>Is this right for me?</h2><p>{d['fit'+n]}</p></div>
 <div><h3>What to tell us</h3><ul>{d['brief'+n].split('\n').filter(Boolean).map((v,j)=><li key={j}>{v}</li>)}</ul></div></section>
 <section className="answers"><small>COMMON QUESTIONS</small><h2>Before you start</h2>
 {[1,2].map(q=><details key={q}><summary>{d['question'+n+'_'+q]}</summary><p>{d['answer'+n+'_'+q]}</p></details>)}</section>
 <div className="related"><b>Explore other services</b>{slugs.map((slug,j)=>j===id?null:<a key={slug} href={'/services/'+slug+'/'}>{d['service'+(j+1)]} ↗</a>)}</div>
 </>
}
