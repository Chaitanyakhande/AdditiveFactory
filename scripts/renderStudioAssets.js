/* Reproducible GPU-independent 3D fallback assets. Build with esbuild for Node.
   Usage: node <bundle> <scene-id>, or <material-id> for the four samples. */
import * as T from 'three'
import {assemble} from '../src/three/studio/StudioScene'
import {software} from '../src/three/studio/Software'
import {spawnSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
const arg=process.argv[2],material=arg.startsWith('m'),id=material?5:Number(arg),idx=material?Number(arg.slice(1)):0
const w=640,h=360,fps=15,count=material?1:Math.ceil(2.98*2.6*fps)+1
const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}
const canvas={getContext:()=>ctx,width:0,height:0},r=software(canvas),scene=new T.Scene(),world=new T.Group();scene.add(world)
const animate=assemble(world,id,null,false)
const cam=new T.PerspectiveCamera(34,w/h,.05,100)
cam.position.set(...(id===5?[2.5,2.5,3.9]:id===3?[3.4,2.6,6.6]:id>=11?[3.0,2.0,6.3]:[3.5,2.75,6.2]));cam.lookAt(0,0,0)
r.setSize(w,h)
const background=new Uint8Array(w*h*3)
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const f=Math.max(0,1-Math.hypot((x-w*.5)/(w*.75),(y-h*.55)/(h*.78))),k=(y*w+x)*3;background[k]=16+25*f;background[k+1]=40+38*f;background[k+2]=62+37*f}
const frames=Buffer.allocUnsafe(w*h*3*count)
let max=0,sum=0
for(let i=0;i<count;i++){
 const t=material?idx:Math.min(2.98,i/fps/2.6);animate(t)
 const start=performance.now();r.render(scene,cam);const time=performance.now()-start;max=Math.max(max,time);sum+=time
 const buf=r.pixels(),offset=i*w*h*3
 for(let j=0,k=0;j<buf.length;j+=4,k+=3){const a=buf[j+3]/255,inv=1-a;frames[offset+k]=buf[j]*a+background[k]*inv;frames[offset+k+1]=buf[j+1]*a+background[k+1]*inv;frames[offset+k+2]=buf[j+2]*a+background[k+2]*inv}
}
mkdirSync('public/studio',{recursive:true})
const file=material?'public/studio/material-'+idx+'.webp':'public/studio/process-'+id+'.mp4'
const opts=['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',w+'x'+h,'-framerate',String(fps),'-i','pipe:0',...(material?['-frames:v','1','-quality','84']:['-c:v','libx264','-preset','fast','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','-threads','2']),file]
const out=spawnSync('ffmpeg',opts,{input:frames,maxBuffer:1024*1024});if(out.status)throw Error(out.stderr.toString())
console.log(file,'mean render',Math.round(sum/count)+'ms, max',Math.round(max)+'ms')
