// A continuous rounded molten pool: gravity-fed, then spreading and contracting.
import * as T from 'three'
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
// Shared timing is symmetric around the fully covered theme exchange.
export const meltProgress=t=>clamp(t<=.5?t/.5:(1-t)/.5);
export function poolState(t,w,h,x,y,knotSize){
 const q=meltProgress(t),min=Math.min(w,h),sx=w/min,sy=h/min,ox=x/min,oy=y/min,k=knotSize/min;
 const pool=ease((q-.12)/.43),spread=ease((q-.48)/.48);
 // The initial reservoir forms underneath the still-melting knot.
 // The irregular front grows beyond the furthest corner before the palette swaps.
 const far=Math.hypot(Math.max(ox,sx-ox),Math.max(oy,sy-oy))+ .18;
 const rx=(.004+.52*pool)*k*(1-spread)+far*1.28*spread,
 ry=(.003+.19*pool)*k*(1-spread)+far*1.28*spread;
 return {q,sx,sy,ox,oy,rx,ry,pool,spread}
}
export function fluidSurface(env){
 const uniforms={size:{value:new T.Vector2(1,1)},origin:{value:new T.Vector2(.5,.5)},radius:{value:new T.Vector2(.01,.01)},time:{value:0},amount:{value:0},spread:{value:0},environment:{value:env}};
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthTest:false,depthWrite:false,vertexShader:`
 varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,fragmentShader:`
 precision highp float;
 varying vec2 uv0; uniform vec2 size,origin,radius;uniform float time,amount,spread;uniform sampler2D environment;
 const float PI=3.14159265;
 vec3 studio(vec3 r){return texture2D(environment,vec2(atan(r.z,r.x)/(2.*PI)+.5,asin(clamp(r.y,-1.,1.))/PI+.5)).rgb;}
 void main(){
 vec2 p=vec2(uv0.x,1.-uv0.y)*size,delta=p-origin;
 vec2 e=delta/max(radius,vec2(.001));float a=atan(e.y,e.x);
 // Large, unequal lobes; no growth from separate points, no circular wipe.
 float uneven=1.+.12*sin(3.*a+.8+time*.8)+.07*cos(5.*a-1.1-time*1.2)+.035*sin(7.*a+time*1.7);
 float d=(length(e)-uneven)*min(radius.x,radius.y);
 float aa=max(fwidth(d),.001);float coverage=1.-smoothstep(-aa,aa,d);
 if(amount<.001||coverage<.002)discard;
 float inside=max(0.,-d);
 // Curved meniscus and thick rounded pool, followed by broad liquid waves.
 float rimHeight=.10*(1.-exp(-inside*19.));
 float dome=.082*exp(-dot(e,e)*1.8)*(1.-spread);
 float r=length(delta),waves=(.027*sin(r*15.-time*13.+1.2*sin(a*3.))+.019*sin(delta.x*10.+delta.y*8.+time*7.)+.013*cos(delta.y*18.-delta.x*6.-time*9.))*smoothstep(0.,.09,inside);
 float z=rimHeight+dome+waves*(.4+.6*spread);
 vec3 n=normalize(vec3(-dFdx(z)/max(.000001,fwidth(uv0.x)*size.x),-dFdy(z)/max(.000001,fwidth(uv0.y)*size.y),1.));
 vec3 v=normalize(vec3((.5-uv0.x)*.30,(.5-uv0.y)*.30,1.)),rdir=reflect(-v,n);
 vec3 col=studio(rdir)*.92+vec3(.075,.095,.115);
 float fresnel=pow(1.-max(0.,dot(n,v)),3.);col+=fresnel*vec3(.10,.13,.16);
 gl_FragColor=vec4(clamp(col,0.,1.),coverage*smoothstep(0.,.10,amount));
 }`});
 const scene=new T.Scene(),camera=new T.Camera();scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
 function update(t,w,h,x,y,knotSize){
  const p=poolState(t,w,h,x,y,knotSize);
  uniforms.size.value.set(p.sx,p.sy);uniforms.origin.value.set(p.ox,p.oy);uniforms.radius.value.set(p.rx,p.ry);
  uniforms.time.value=t*2.6;uniforms.amount.value=p.pool;uniforms.spread.value=p.spread;
  return p;
 }
 return {scene,camera,update};
}
