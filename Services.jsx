import DeepDive from './Lab'
import React from 'react'
import {Player} from './Guide'
import slugs from './routes.json'
export const current=slugs.findIndex(s=>location.pathname.replace(/\/$/,'')==='/services/'+s)
export default function Service({d,id}){
 const n=id+1
 return <>
 <section className="serviceHero">
 <div><a className="crumb" href="/#services">← All services</a><small>SERVICE 0{n} / 05</small>
 <h1>{d['service'+n]}<em>.</em></h1><p>{d['detail'+n]}</p>
 <a href="#contact" className="cta">Request a quote ↘</a><a className="tryLab" href="#lab">Try the interactive study ↓</a></div>
 <Player id={id}/></section>
 <DeepDive id={id} d={d}/>
 <section className="brief"><div><small>PROJECT PLANNING</small><h2>Is this a good fit?</h2><p>{d['fit'+n]}</p></div>
 <div><h3>What to include in your enquiry</h3><ul>{d['brief'+n].split('\n').filter(Boolean).map((v,j)=><li key={j}>{v}</li>)}</ul></div></section>
 <section className="answers"><small>COMMON QUESTIONS</small><h2>Before you start</h2>
 {[1,2].map(q=><details key={q}><summary>{d['question'+n+'_'+q]}</summary><p>{d['answer'+n+'_'+q]}</p></details>)}</section>
 <div className="related"><b>Explore other services</b>{slugs.map((slug,j)=>j===id?null:<a key={slug} href={'/services/'+slug+'/'}>{d['service'+(j+1)]} ↗</a>)}</div>
 </>
}
