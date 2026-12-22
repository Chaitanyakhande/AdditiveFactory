// A single GPU surface: connected streams expand and merge into a
// reflective liquid sheet, then recede through the same source. No DOM masks.
import * as T from 'three'
const N=24
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
// A generated equirectangular studio environment. Shared by solid liquid and knot.
export function studioEnvironment(){
 const W=256,H=128,p=new Uint8Array(W*H*4),lights=[
 {dir:new T.Vector3(-.55,.65,.55).normalize(),color:[1,.98,.94],sharp:18,power:1.05},
 {dir:new T.Vector3(.75,.38,.54).normalize(),color:[.66,.85,1],sharp:27,power:.82},
 {dir:new T.Vector3(-.05,-.82,.55).normalize(),color:[.6,.75,.85],sharp:12,power:.29}]
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=((x+.5)/W-.5)*Math.PI*2,b=((y+.5)/H-.5)*Math.PI,v=new T.Vector3(Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a));let c=[.065+.12*Math.max(v.y,0),.085+.15*Math.max(v.y,0),.105+.18*Math.max(v.y,0)]
 for(const l of lights){const q=Math.pow(Math.max(0,v.dot(l.dir)),l.sharp)*l.power;for(let k=0;k<3;k++)c[k]+=q*l.color[k]}
 // Long rectangular softbox reflected in the metal.
 const strip=Math.exp(-Math.pow((v.x+.28)*7,2))*Math.pow(Math.max(0,v.y*.75+v.z*.66),3)*.72;
 for(let k=0;k<3;k++)p[(y*W+x)*4+k]=Math.round(Math.min(1,c[k]+strip)*255);p[(y*W+x)*4+3]=255
 }
 const tex=new T.DataTexture(p,W,H,T.RGBAFormat);tex.needsUpdate=true;tex.wrapS=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;return tex
}
export function fluidSurface(env){
 const segments=Array.from({length:N},()=>new T.Vector4()),radii=Array.from({length:N},()=>new T.Vector2(-2,-2))
 const uniforms={segments:{value:segments},radii:{value:radii},size:{value:new T.Vector2(1,1)},time:{value:0},environment:{value:env},amount:{value:0},origin:{value:new T.Vector2(.5,.5)}}
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthTest:false,depthWrite:false,vertexShader:`
 varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,fragmentShader:`
 precision highp float;
 varying vec2 uv0;uniform vec4 segments[24];uniform vec2 radii[24];uniform vec2 size,origin;uniform float time,amount;uniform sampler2D environment;
 const float PI=3.14159265;
 float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
 vec3 studio(vec3 r){return texture2D(environment,vec2(atan(r.z,r.x)/(2.*PI)+.5,asin(clamp(r.y,-1.,1.))/PI+.5)).rgb;}
 void main(){
 vec2 p=vec2(uv0.x,1.-uv0.y)*size;
 float d=10.;
 for(int i=0;i<24;i++){vec4 s=segments[i];vec2 q=s.zw-s.xy;float t=clamp(dot(p-s.xy,q)/max(dot(q,q),.000001),0.,1.);float sd=length(p-s.xy-q*t)-mix(radii[i].x,radii[i].y,t);d=sm(d,sd,.037);}
 float aa=max(fwidth(d),.0015);float coverage=1.-smoothstep(-aa,aa,d);
 if(amount<.001||coverage<.002)discard;
 // Rounded volume from the signed field, plus a moving shallow fluid surface.
 float depth=max(0.,-d),relief=.12*(1.-exp(-depth*15.));
 float flow=length(p-origin),wave=sin(flow*15.-time*18.+sin(p.y*8.+time*4.))*.012+sin(p.x*9.+p.y*11.+time*6.)*.009;
 float z=relief+wave*smoothstep(0.,.07,depth);
 vec3 n=normalize(vec3(-dFdx(z)/max(.000001,fwidth(uv0.x)*size.x),dFdy(z)/max(.000001,fwidth(uv0.y)*size.y),1.));
 // Keep reflections smooth at the boundary and deep within the same sheet.
 vec3 ray=normalize(vec3((uv0.x-.5)*.34,(uv0.y-.5)*.34,-1.));vec3 r=reflect(ray,n);
 vec3 col=studio(r)*.82+vec3(.13,.16,.19);
 float fresnel=pow(1.-max(0.,n.z),3.);col=mix(col,studio(normalize(vec3(n.xy,.35)))*.82+vec3(.13,.16,.19),fresnel*.42);
 col+=vec3(.024,.028,.03)*smoothstep(.03,.12,depth);
 gl_FragColor=vec4(clamp(col,0.,1.),coverage*smoothstep(0.,.035,amount));
 }`})
 const scene=new T.Scene(),camera=new T.Camera();scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 function update(t,w,h,x,y){
 const min=Math.min(w,h),sx=w/min,sy=h/min,ox=x/min,oy=y/min;
 uniforms.size.value.set(sx,sy);uniforms.origin.value.set(ox,oy);uniforms.time.value=t;
 const grow=ease((t-.10)/.38),retract=ease((t-.52)/.40),a=grow*(1-retract);uniforms.amount.value=a;
 // At the midpoint the merged body covers the entire preview, allowing
 // the DOM underneath to switch atomically at full contrast.
 const wide=ease((a-.85)/.15),span=Math.hypot(sx,sy);
 // Two elongated, wide flows share the same neck. As they broaden
 // they form a single sheet rather than an expanding radial window.
 const neckX=ox-.12*Math.min(sx,1),neckY=oy-.045;
 const mobile=sy>sx,ends=mobile?[[sx*.24,-.18],[sx*.73,sy*1.18]]:[[-.18,sy*.33],[sx*1.18,sy*.73]];
 const delays=[0,.13];let k=0;
 for(let b=0;b<2;b++){
  const end=ends[b],local=clamp((a-delays[b])/(1-delays[b])),length=ease(local),dx=end[0]-neckX,dy=end[1]-neckY;
  const curve=(b===0?1:-1)*.19;
  const point=u=>{const v=u*length;if(v<.17){const f=v/.17;return [ox+(neckX-ox)*f,oy+(neckY-oy)*f-.018*Math.sin(f*Math.PI)]}
  const q=(v-.17)/.83,bend=Math.sin(q*Math.PI)*curve*(1+.16*Math.sin(t*10+b));return [neckX+dx*q-dy*bend,neckY+dy*q+dx*bend]}
  for(let i=0;i<12;i++){
   const v0=i/12,v1=(i+1)/12,p0=point(v0),p1=point(v1);
   const width=v=>local<.001?-2:(.037+.24*local)*(.58+.42*Math.sin(Math.PI*clamp(v*1.1)))*(.42+.58*ease(local/.25))+wide*span*.64;
   segments[k].set(...p0,...p1);radii[k].set(width(v0),width(v1));k++;
  }
 }
 return a
 }
 return {scene,camera,update}
}
