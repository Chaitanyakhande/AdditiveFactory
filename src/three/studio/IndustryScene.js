import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
export function industryScene(world,id){
 const slate=0x39566b,steel=0xb3c2c9,blue=0x08b9dc,black=0x152a39,white=0xe6e5de,glass=0x396e8b
 const mat=(color,roughness=.4,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const mesh=(geo,c,x=0,y=0,z=0,parent=world)=>{const m=new T.Mesh(geo,typeof c==='number'?mat(c):c);parent.add(m);m.position.set(x,y,z);return m}
 const box=(w,h,d,c,x=0,y=0,z=0,parent=world,r=.04)=>mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.2,h*.2,d*.2)),c,x,y,z,parent)
 const cyl=(r,h,c,x=0,y=0,z=0,parent=world)=>mesh(new T.CylinderGeometry(r,r,h,40),c,x,y,z,parent)
 const ring=(r,t,c,x=0,y=0,z=0,parent=world)=>mesh(new T.TorusGeometry(r,t,16,64),c,x,y,z,parent)
 const group=()=>{const g=new T.Group();world.add(g);return g}
 const frame=(width,height,corner,thickness,depth,c,parent=world)=>{
  const rounded=(p,w,h,r)=>{const a=-w/2,b=-h/2; p.moveTo(a+r,b);p.lineTo(-a-r,b);p.quadraticCurveTo(-a,b,-a,b+r);p.lineTo(-a,-b-r);p.quadraticCurveTo(-a,-b,-a-r,-b);p.lineTo(a+r,-b);p.quadraticCurveTo(a,-b,a,-b-r);p.lineTo(a,b+r);p.quadraticCurveTo(a,b,a+r,b);p.closePath()}
  const s=new T.Shape(),h=new T.Path();rounded(s,width,height,corner);rounded(h,width-2*thickness,height-2*thickness,Math.max(.04,corner-thickness/2));s.holes.push(h)
  return mesh(new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:3,curveSegments:20}),c,0,0,-depth/2,parent)
 }
 box(3.8,.15,2.55,black,0,-.91,0,world,.06)
 box(3.65,.035,2.4,slate,0,-.817,0)
 if(id===0){ // dashboard screen bezel
  const dash=box(3.0,1.35,.36,slate,0,-.01,0,world,.18)
  const screen=box(2.18,.82,.13,glass,0,.02,.23,world,.12)
  const rim=group();frame(2.46,1.10,.19,.125,.15,blue,rim);rim.position.set(0,.02,1.1)
  const line=box(.018,.94,.035,white,0,.02,.47)
  return t=>{rim.position.z=1.1-.68*ease(t,.72,1.9);line.position.x=-1.05+2.1*ease(t,2.0,2.85);line.visible=t>2}
 }
 if(id===1){ // curved cabin duct and mating sleeve
  const curve=new T.CatmullRomCurve3([new T.Vector3(-1.25,-.30,.15),new T.Vector3(-.65,-.30,.15),new T.Vector3(-.25,-.1,.15),new T.Vector3(.02,.45,.15),new T.Vector3(.6,.57,.15)])
  mesh(new T.TubeGeometry(curve,80,.27,36,false),white)
  const sleeve=group();const a=ring(.285,.075,steel,0,0,0,sleeve);a.rotation.y=Math.PI/2
  const b=ring(.285,.045,blue,.15,0,0,sleeve);b.rotation.y=Math.PI/2
  return t=>{sleeve.position.set(1.45-.82*ease(t,1.1,2.65),.57,.15)}
 }
 if(id===2){ // drone frame
  const body=box(1.17,.25,.86,slate,0,-.34,0,world,.12)
  for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,x=1.28*Math.cos(a),z=1.28*Math.sin(a)
   const arm=box(1.3,.14,.22,black,x*.55,-.36,z*.55);arm.rotation.y=-a
   cyl(.18,.25,steel,x,-.24,z)
   const prop=box(.8,.035,.105,white,x,-.055,z);prop.rotation.y=a
  }
  const cover=group();box(1.26,.30,.95,blue,0,0,0,cover,.15)
  for(const x of [-.44,.44])for(const z of [-.29,.29])cyl(.067,.035,black,x,.17,z,cover)
  return t=>{cover.position.y=.8-1.03*ease(t,.65,1.9);cover.rotation.y=.12*(1-ease(t,.6,1.9))}
 }
 if(id===3){ // handheld enclosure
  const body=box(1.25,1.8,.42,white,0,.15,0,world,.18)
  box(.91,.92,.04,black,0,.48,.23)
  const screen=box(.83,.78,.06,glass,0,.48,.29)
  for(let i=0;i<3;i++){const b=cyl(.11,.07,blue,(i-1)*.27,-.38,.26);b.rotation.x=Math.PI/2}
  return t=>{screen.position.z=.94-.65*ease(t,.75,1.95);screen.material.color.setHex(t>2?0x2894b2:glass)}
 }
 if(id===4){ // architectural room sample
  box(2.85,.1,1.85,white,0,-.69,0)
  box(2.85,.9,.07,white,0,-.20,-.89);box(.07,.9,1.85,white,-1.39,-.2,0)
  const sofa=group();box(1.22,.25,.55,glass,0,0,0,sofa);box(1.22,.48,.11,glass,0,.16,-.23,sofa)
  for(const x of [-.52,.52])box(.12,.39,.55,glass,x,.1,0,sofa)
  const table=group();box(.65,.08,.48,steel,0,.28,0,table);for(const x of [-.25,.25])for(const z of [-.17,.17])box(.05,.27,.05,black,x,.12,z,table)
  return t=>{sofa.position.set(-.45,-.52+.7*(1-ease(t,.7,1.5)),-.41);table.position.set(.44,-.63+.8*(1-ease(t,1.5,2.5)),.23)}
 }
 if(id===5){ // electronics enclosure
  const inner=box(2.42,.2,1.36,black,0,-.55,0)
  for(const x of [-1.17,1.17])box(.09,.45,1.38,slate,x,-.31,0)
  for(const z of [-.66,.66])box(2.4,.45,.09,slate,0,-.31,z)
  const board=group();box(1.95,.07,1.02,0x387963,0,0,0,board);for(let i=0;i<5;i++)box(.24,.12,.26,i%2?steel:black,(i-2)*.34,.09,.1,board)
  const lid=box(2.45,.17,1.42,blue,0,.9,0,world,.09)
  return t=>{board.position.y=.6-1.02*ease(t,.5,1.45);lid.position.y=.95-1.02*ease(t,1.65,2.75)}
 }
 if(id===6){ // exhibition booth
  box(2.6,.12,1.6,white,0,-.68,0)
  const posts=[-1,1].map(x=>box(.11,1.65,.11,steel,x,.2,-.42))
  const sign=group();box(2.3,.48,.15,blue,0,0,0,sign);box(1.7,.08,.025,white,0,.08,.09,sign);box(1.2,.05,.025,white,0,-.07,.09,sign)
  return t=>{posts.forEach(m=>m.scale.y=Math.max(.03,ease(t,.3,1.4)));sign.position.set(0,1.45-.56*ease(t,1.4,2.65),-.42)}
 }
 if(id===7){ // toy model
  const car=group();box(2.22,.43,1.0,blue,0,.08,0,car,.14);box(1.1,.46,.86,glass,.10,.47,0,car,.12)
  const wheels=[];for(const x of [-.7,.7])for(const z of [-.57,.57]){const a=cyl(.30,.17,black,x,-.17,z,car);a.rotation.x=Math.PI/2;wheels.push(a);const cover=cyl(.15,.19,steel,x,-.17,z,car);cover.rotation.x=Math.PI/2}
  return t=>{car.position.set(-.55+1.1*ease(t,2.0,2.9),-.35,0);wheels.forEach((w,i)=>w.position.z=(i%2?1:-1)*(.88-.31*ease(t,.65,1.8)))}
 }
 if(id===8){ // gripper fixture
  const arm=box(.5,.85,.50,steel,0,.42,0);const head=box(1.9,.25,.55,slate,0,.08,0)
  const jaws=[-1,1].map(x=>box(.22,.75,.5,steel,x*1.0,-.40,0))
  const part=box(.85,.48,.7,blue,0,-.55,0,world,.08)
  return t=>{const grip=ease(t,.75,1.8),lift=.65*ease(t,2.05,2.8);arm.position.y=.42+lift;head.position.y=.08+lift;jaws.forEach((m,i)=>{m.position.x=(i?1:-1)*(1-.46*grip);m.position.y=-.4+lift});part.position.y=-.55+lift}
 }
 // Dental arch, simplified educational model, not a clinical record
 const arch=group()
 for(let i=0;i<12;i++){const a=.13+i*Math.PI*.91/11,x=1.08*Math.cos(a),z=.82*Math.sin(a)-.34;const gum=box(.32,.24,.37,0xc98786,x,-.48,z,arch,.10);gum.rotation.y=-a;const tooth=box(.25,.43,.29,white,x,-.17,z,arch,.10);tooth.rotation.y=-a;tooth.rotation.z=Math.sin(a)*.08}
 arch.rotation.x=-.12
 return t=>{arch.position.y=.6-.65*ease(t,.3,2.65);arch.scale.setScalar(.85+.15*ease(t,.15,1.8))}
}
