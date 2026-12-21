// Keep visual progress monotonic and bounded after a stalled frame.
export function advanceFabricationTime(time,deltaMs){
 return Math.min(2.84,time+Math.max(0,Math.min(.06,deltaMs/1150)))
}
