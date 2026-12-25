// The split timeline is reversible: each gap completes before the next
// starts, working down from the top of the knot.
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
export const LAYER_DURATION=2.85
export function layerPoses(count,progress,phase=0,reduced=false){
 const gaps=count-1
 const t=clamp(progress)*gaps
 const openings=Array.from({length:gaps},(_,i)=>smooth(t-(gaps-1-i)))
 const offsets=[0]
 for(let i=0;i<gaps;i++)offsets.push(offsets[i]+.19*openings[i])
 const center=offsets[gaps]*.5
 const float=reduced?0:smooth((progress-.98)/.02)
 return offsets.map((offset,i)=>{
  // Each slice moves laterally only as its own lower seam opens.
  // The bottom slice remains the stable reference for the stack.
  const open=i===0?0:openings[i-1]
  const side=i%2===0?-1:1
  const spread=.17+.035*Math.sin(i*1.7)
  const drift=phase*2.1+i*.7
  return {
   x:side*spread*open+.018*Math.sin(drift)*float,
   y:offset-center+.012*Math.sin(drift+.9)*float,
   z:side*.065*open+.013*Math.cos(drift)*float,
   yaw:side*(.07+.025*Math.sin(i*1.3))*open+.009*Math.sin(drift+.4)*float
  }
 })
}
