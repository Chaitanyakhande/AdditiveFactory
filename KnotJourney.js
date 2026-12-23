// The live mesh follows a continuous, reversible route; scroll never creates
// another WebGL context or reloads the knot geometry.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ease=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const mix=(a,b,t)=>a+(b-a)*t
export function journeyPose(hero,anchor,target,viewport,enabled=true){
 const p=enabled?clamp((-hero.top-hero.height*.06)/Math.max(1,hero.height*.91)):0
 const t=ease(0,.94,p)
 const mobile=hero.width<801
 const ax=anchor.left+anchor.width/2,ay=anchor.top+anchor.height/2
 const bx=target.left+target.width/2,by=target.top+target.height/2
 const passing=mobile?Math.sin(Math.PI*t):0
 const cx=mix(ax,bx,t)+passing*(hero.left+hero.width*.82-mix(ax,bx,t))
 const cy=mix(ay,by,t)
 const height=mix(anchor.height,target.height,t)*(1-.43*passing)
 return {progress:p,offset:cy-ay,x:2*(cx-hero.left)/hero.width-1,y:1-2*(ay-hero.top)/hero.height,scale:hero.height/Math.max(1,height),visible:cy+height*.7>0&&cy-height*.7<viewport}
}
export function journeyProcess(p,baseScan,baseSplit){
 const blend=ease(0,.12,p)
 const scan=mix(baseScan,mix(1.025,-.025,ease(.07,.27,p))+(1.05*ease(.29,.48,p)),blend)
 const split=mix(baseSplit,ease(.49,.67,p)*(1-ease(.71,.94,p)),blend)
 return {scan,split,stage:p<.31?'cad':p<.88?'layers':'finished'}
}
