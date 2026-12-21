import assert from 'node:assert/strict'
import {advanceFabricationTime} from './FabricationClock.js'
let t=0
for(const dt of [16,17,15,1000,-80,0,16]){
 const next=advanceFabricationTime(t,dt)
 assert.ok(next>=t && next-t<=.060000001,'Timeline must not rewind or jump')
 t=next
}
const stages=[]
for(let i=0;i<400;i++){
 const prev=t;t=advanceFabricationTime(t,16.667)
 for(const [point,label] of [[1.55,'prewarm'],[2.42,'wordmark'],[2.65,'face'],[2.84,'flight']])if(prev<point&&t>=point)stages.push(label)
}
assert.deepEqual(stages,['prewarm','wordmark','face','flight'])
assert.equal(t,2.84)
console.log('Intro timeline: monotonic progress, bounded stalled frames and ordered logo reveal')
