import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const clamp=v=>Math.max(0,Math.min(1,v))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const phase=(t,a,b)=>smooth((t-a)/(b-a))
export function workshopScene(world,id,webgl){
 const steel=0x92aabc,navy=0x27465e,cyan=0x18b8da,powder=0xddd9cb
 const add=(geometry,color,x=0,y=0,z=0,roughness=.38,metalness=.12)=>{
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness,metalness}))
  m.position.set(x,y,z);world.add(m);return m
 }
 const box=(x,y,z,w,h,d,c,r=.025)=>add(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/4,h/4,d/4)),c,x,y,z)
 const cyl=(x,y,z,r,h,c,r2=r)=>add(new T.CylinderGeometry(r,r2,h,48),c,x,y,z)
 const ring=(x,y,z,r,t,c)=>{const a=add(new T.TorusGeometry(r,t,24,80),c,x,y,z);a.rotation.x=-Math.PI/2;return a}
 const base=box(0,-.88,0,3.85,.18,2.5,navy,.055)
 box(0,-.775,0,3.62,.045,2.27,steel)
 for(const x of [-1.65,1.65])for(const z of [-1,1])cyl(x,-.731,z,.045,.027,navy)
 if(id===7){
  // Bottom-up vat photopolymerization: platform lifts the cured part from the resin.
  const tray=box(0,-.59,0,2.95,.25,1.72,navy)
  const liquid=box(0,-.443,0,2.67,.026,1.44,0x0a91b0)
  liquid.material.roughness=.16;liquid.material.transparent=true;liquid.material.opacity=.7
  for(const x of [-1.43,1.43])box(x,-.42,0,.11,.35,1.72,steel)
  for(const z of [-.8,.8])box(0,-.42,z,2.76,.35,.11,steel)
  const platform=box(0,.42,0,1.72,.11,1.1,steel)
  const rod=cyl(0,.94,0,.09,.92,steel)
  const part=add(new T.ExtrudeGeometry((()=>{const s=new T.Shape();s.moveTo(-.65,0);s.lineTo(-.65,.75);s.quadraticCurveTo(0,1.1,.65,.75);s.lineTo(.65,0);s.closePath();const h=new T.Path();h.absarc(0,.47,.23,0,Math.PI*2,true);s.holes.push(h);return s})(),{depth:.35,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:3,curveSegments:48}),cyan)
  part.geometry.translate(0,-.8,-.18);part.material.roughness=.2
  const clip=new T.Plane(new T.Vector3(0,1,0),.43)
  part.material.clippingPlanes=[clip]
  const glow=box(0,-.41,0,1.4,.012,.75,0x62dbff);glow.material.emissive.setHex(0x19a2ff)
  return t=>{let f=phase(t,.25,2.25),y=-.32+1.18*f;platform.position.y=y;rod.position.y=y+.55;part.position.y=y-.06;glow.visible=t<2.25;glow.material.emissiveIntensity=.5+.3*Math.sin(t*20);part.visible=f>.025||!webgl}
 }
 if(id===8||id===9){
  // Powder processing demonstration. SLS scans a nylon part; MJF passes an agent/heat carriage over a batch.
  const bed=box(0,-.58,0,3.15,.25,1.85,powder)
  for(const x of [-1.59,1.59])box(x,-.49,0,.1,.48,1.95,navy)
  for(const z of [-.93,.93])box(0,-.49,z,3.15,.48,.1,navy)
  const parts=[]
  for(const z of id===8?[0]:[-.44,.44])for(const x of id===8?[0]:[-.88,0,.88]){
   parts.push(ring(x,-.42,z,id===8?.59:.25,id===8?.14:.067,id===8?0xd8d4c1:0x344c60))
  }
  const carriage=box(0,.06,0,.31,.21,2.16,steel)
  const head=box(0,-.08,0,.24,.12,.26,navy)
  const beam=box(0,-.2,0,.018,.26,id===8?.035:1.7,cyan)
  beam.material.emissive.setHex(0x09b8ef);beam.material.transparent=true;beam.material.opacity=.6
  const scanner=box(0,.78,0,.49,.25,.45,navy)
  const powderCover=box(0,-.39,0,3.1,.045,1.81,powder)
  powderCover.material.transparent=true;powderCover.material.opacity=.95
  return t=>{let x=1.45*Math.cos(t*8.1),f=phase(t,1.66,2.7);carriage.position.x=x;head.position.set(x,-.09,.38*Math.sin(t*12));beam.position.x=x;beam.position.z=id===8?head.position.z:0;scanner.position.x=x;scanner.visible=id===8;carriage.visible=id===9;head.visible=id===9;beam.visible=t<1.9;powderCover.material.opacity=.96*(1-f);powderCover.visible=f<.98;parts.forEach(p=>p.position.y=-.42+.33*f)}
 }
 // Surface finishing: a tool travels across a printed component and reveals its smoother finish.
 const core=box(0,-.34,0,2.35,.75,1.23,0x6e8798,.15)
 const ribs=[]
 for(let i=0;i<32;i++){const r=box(0,-.68+i*.023,0,2.36,.012,1.24,0x536b7b,.12);ribs.push(r)}
 const tool=cyl(0,.8,0,.15,.52,steel)
 const pad=cyl(0,.48,0,.29,.14,navy)
 const disk=cyl(0,.39,0,.3,.05,0xbae4ef)
 return t=>{const f=phase(t,.35,2.45),x=-1.05+2.1*f;tool.position.x=pad.position.x=disk.position.x=x;tool.visible=pad.visible=disk.visible=t<2.65;core.material.color.setHex(0x6e8798).lerp(new T.Color(0xb8c7d0),f);core.material.roughness=.58-.31*f;ribs.forEach((r,i)=>r.visible=i>(f*34))}
}
