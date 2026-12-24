// Small offline 3D rasterizer. Orthographic cameras keep side-by-side landmark
// comparisons stable. No external libraries, GPU support or network required.
import { poseMeshes } from './mesh.js';
import { sample } from './standing.js';

function draws(mesh, origin, x=[1,0,0],y=[0,1,0],z=[0,0,1]) {
  const {width:w,height:h,depth,rgba,tex,scale,center,sin,cos,buf}=this;
  const {v,indices,color}=mesh, map=tex[mesh.tex];
  const reflection=mesh.color[0]===163 ? 1 : 0;
  const ox=origin[0],oy=origin[1],oz=origin[2];
  for(let i=0;i<v.length;i+=9){
    const vx=v[i],vy=v[i+1],vz=v[i+2];
    const xx=ox+x[0]*vx+y[0]*vy+z[0]*vz;
    const yy=oy+x[1]*vx+y[1]*vy+z[1]*vz;
    const zz=oz+x[2]*vx+y[2]*vy+z[2]*vz;
    const d=zz*cos-xx*sin;
    buf[i]=w*.5+scale*(xx*cos+zz*sin)-.5;
    buf[i+1]=h*.5-scale*(yy-center-d*.046)-.5;
    buf[i+2]=d+.046*yy;
    const a=v[i+3],b=v[i+4],c=v[i+5];
    const nx=x[0]*a+y[0]*b+z[0]*c,ny=x[1]*a+y[1]*b+z[1]*c,nz=x[2]*a+y[2]*b+z[2]*c;
    const key=Math.max(0,-.57*nx+.69*ny+.44*nz),rim=Math.max(0,.83*nx+.48*ny-.28*nz);
    const occlusion=.72+.28*Math.min(1,Math.max(0,yy/5));
    const light=(.755+.395*key+.15*rim+.042*ny)*occlusion;
    buf[i+3]=light;
    buf[i+4]=Math.pow(Math.max(0,-.29*nx+.48*ny+.82*nz),18)*(reflection?110:12)+20*rim**5;
    buf[i+5]=v[i+6]; buf[i+6]=v[i+7]; buf[i+7]=map?v[i+8]:0;
  }
  // Edge functions with incremental barycentric coordinates and a depth test.
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*9,b=indices[i+1]*9,c=indices[i+2]*9;
    const ax=buf[a],ay=buf[a+1],bx=buf[b],by=buf[b+1],cx=buf[c],cy=buf[c+1];
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
    if(x1<x0||y1<y0)continue;
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(det)<.00001)continue;
    const ux=(cy-ay)/det,uy=(ax-cx)/det,vx=(ay-by)/det,vy=(bx-ax)/det;
    for(let j=y0;j<=y1;j++){
      let u=ux*(x0-ax)+uy*(j-ay),v=vx*(x0-ax)+vy*(j-ay);
      for(let px=x0;px<=x1;px++,u+=ux,v+=vx){
        const q=1-u-v;
        if(u<-.00001||v<-.00001||q<-.00001)continue;
        const p=j*w+px;
        const d=buf[a+2]*q+buf[b+2]*u+buf[c+2]*v;
        if(depth[p]>d)continue;
        depth[p]=d;
        let l=buf[a+3]*q+buf[b+3]*u+buf[c+3]*v;
        const spec=buf[a+4]*q+buf[b+4]*u+buf[c+4]*v;
        const mix=buf[a+7]*q+buf[b+7]*u+buf[c+7]*v;
        let r=color[0],g=color[1],bl=color[2];
        if(mix>0){
          const tx=(buf[a+5]*q+buf[b+5]*u+buf[c+5]*v)*map.width|0;
          const ty=(buf[a+6]*q+buf[b+6]*u+buf[c+6]*v)*map.height|0;
          const id=4*(tx+ty*map.width);
          r+=(map.data[id]-r)*mix;g+=(map.data[id+1]-g)*mix;bl+=(map.data[id+2]-bl)*mix;
          l+=(1-l)*mix*.45;
        }
        const p4=p*4;
        rgba[p4]=r*l+spec; rgba[p4+1]=g*l+spec; rgba[p4+2]=bl*l+spec; rgba[p4+3]=255;
      }
    }
  }
}
export function renderer(width,height,rgba,tex) {
  const scene={width,height,rgba,tex,depth:new Float32Array(width*height),buf:new Float32Array(12000)};
  const emit=draws.bind(scene);
  return (state,yaw=31,focus='body')=>{
    const angle=yaw*Math.PI/180;
    scene.cos=Math.cos(angle);scene.sin=Math.sin(angle);
    scene.center=focus==='feet'?22:focus==='upper'?154:105;
    const span=focus==='feet'?52:focus==='upper'?126:225;
    const frameWidth=focus==='feet'?54:yaw>75?103:113;
    scene.scale=Math.min(height/span,width/frameWidth);
    scene.depth.fill(-Infinity); rgba.fill(0);
    poseMeshes(state,emit);
    return scene.scale;
  };
}

let textures;
function loadTextures() {
  return textures ||= Promise.all([null,...['face','kit'].map(async name=>{
    const img=new Image();
    img.src=new URL('./'+name+'.jpg',import.meta.url).href;
    await img.decode();
    const c=document.createElement('canvas');
    c.width=img.width;c.height=img.height;
    const context=c.getContext('2d');
    context.drawImage(img,0,0);
    return context.getImageData(0,0,c.width,c.height);
  })]);
}

// A mounted player takes time directly from TempoTimer or a separate study
// slider. Static holds, pauses and reduced-motion poses cost no extra frames.
export function player(canvas,onError) {
  const ctx=canvas.getContext('2d');
  let frame,paint,tex,prev='',args,disposed=false;
  function update(level, position, angle=31, focus='body'){
    args=[level,position,angle,focus];
    if(!tex||disposed)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(4,Math.max(3,window.devicePixelRatio*1.5),1440/Math.max(w,h));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    const state=sample(level,position);
    const key=[level,angle,focus,width,height,...[state.arm,state.stretch,state.breath,state.toes].map(x=>x.toFixed(4))].join('/');
    if(prev===key)return;
    prev=key;
    if(!frame||width!==canvas.width||height!==canvas.height){
      canvas.width=width;canvas.height=height;
      frame=ctx.createImageData(width,height);
      paint=renderer(width,height,frame.data,tex);
    }
    const scale=paint(state,angle,focus);
    const ground=(focus==='feet'?22:focus==='upper'?154:105)*scale;
    canvas.parentElement.style.setProperty('--floor',(50+100*ground/height)+'%');
    canvas.parentElement.style.setProperty('--footprint',Math.round(scale*44/ratio)+'px');
    ctx.putImageData(frame,0,0);
    canvas.parentElement.classList.add('rendered');
  }
  const observer=new ResizeObserver(()=>{if(args)update(...args);});
  observer.observe(canvas);
  loadTextures().then(t=>{
    if(!ctx)throw new Error('Canvas unavailable');
    tex=t;if(args)update(...args);
  }).catch(()=>{textures=null;if(!disposed)onError?.();});
  return {update,dispose(){disposed=true;observer.disconnect();frame=null;paint=null;}};
}
