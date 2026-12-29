import { sin,cos,mad,mul,add,dot,cross,lerp,at } from './body.js';
import { onFloor,poseAt } from './pose.js';
import { key,repSeconds } from '../data/exercises.js';

// Orthographic lenses keep distances unchanged across the frame. The
// default favours the plane of movement. The second angle reveals depth,
// support, or rotation hidden by the book's single projection.
export function lenses(e,level,side=1){
  const k=key(e);
  if(onFloor(e,level)){
    const prone=e.n===3;
    const sign=prone?1:-1;
    // Look across the resting arm in Shifting Wave. Keep this view
    // fixed when sides switch, and offer the opposite side on demand.
    // For pullovers, look slightly past the head to expose both grips.
    const first=k==='2:1'?[-63,34]:k==='2:2'?[72,23]:
      k==='3:1'||k==='1:4'?[-111,21]:[sign*82,prone?7:6];
    return [
      ['Oblique',...first],['Side',sign*90,3],
      ['Above',sign*90,80],['End',prone?15:158,24],
    ];
  }
  const angle=k==='2:4'?-63*side:k==='3:4'?34:k==='1:4'?59:e.n===6?57:e.n===5?41:28;
  return [
    ['Oblique',angle,k==='2:4'||k==='3:4'?13:5],['Side',angle<0?-90:90,3.8],
    ['Front',0,5],['Back',162,7],
  ];
}

// Half width, half length and centre along Z. A fixed, level mat is
// shared by the whole repetition, including both alternating sides.
export function matFor(b){
  if(b.seq&&b.id.endsWith(':3'))return [b.seq===2||b.level===1&&b.seq===1?51:38,105,-1];
  if(!b.supine)return [0,0,0];
  if(b.id==='2:1')return [90,94,0];
  if(b.id==='1:2'||b.id==='2:2')return [b.level===1?48:38,82,-51];
  return [38,117,-16];
}
export function axes(yaw,tilt){
  const x=[cos(yaw),0,sin(yaw)],z=[-sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)];
  return {x,y:cross(z,x),z};
}

// Bounding volumes sampled over the full cycle, never just the current
// pose. Only small landmark data are sampled, not a second animated mesh.
function bounds(b,include,focus){
  const all=focus==='body', arms=all||focus==='upper', legs=all||focus==='feet';
  if(arms){
    include(b.head.p,12.6);
    include(at(b.head,0,11,-8),5.25);
    include(b.chest.p,12);
    for(const a of b.arms){
      include(a.shoulder,5.5);include(a.elbow,3.4);include(a.wrist,3.5);
      include(a.style==='open'?a.tip:a.center,4.7);
    }
    for(const w of b.bells)for(const s of [-1,1])include(mad(w.p,w.axis,s*8.65),4.3);
  }
  if(legs){
    for(const l of b.legs){
      if(all){include(l.hip,12.2); include(l.knee,7);}
      else include(lerp(l.ankle,l.knee,.68),6);
      include(l.ankle,8.4);include(at(l.foot,0,-5,18),3.7);
    }
  }
  if(all)for(const p of b.blocks)for(const i of [-1,1])for(const j of [-1,1]){
    include([p.x+p.width*i*.5,0,p.z+p.depth*j*.5],.7);
    include([p.x+p.width*i*.5,p.height,p.z+p.depth*j*.5],.7);
  }
}
export function cameraFor(e,level,options={}){
  const {side=1,angle=0,focus='body'}=options;
  const [,a,t]=lenses(e,level,side)[angle];
  const basis=axes(options.yaw??a,options.tilt??t);
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  const include=(p,r)=>{
    const u=dot(basis.x,p),v=dot(basis.y,p);
    left=Math.min(left,u-r);right=Math.max(right,u+r);
    bottom=Math.min(bottom,v-r);top=Math.max(top,v+r);
  };
  // Include fast tower rotations, the switching cheek and the outside
  // arm sweep. The view remains stable across repeats.
  const alternate=e.n===3||key(e)==='2:2';
  const duration=repSeconds(e);
  for(let i=0;i<=duration*6;i++){
    const t=i/6;
    if(t>0&&t<1.5||t>duration-1.5&&t<duration)continue;
    bounds(poseAt(e,level,t,options),include,focus);
    if(alternate)bounds(poseAt(e,level,t,{...options,side:-side}),include,focus);
  }
  const pad=focus==='body'?4.8:2.1;
  return {...basis,cx:(left+right)/2,cy:(bottom+top)/2,width:right-left+2*pad,height:top-bottom+2*pad};
}
export function framing(camera,w,h){
  const unit=Math.max(camera.width/w,camera.height/h);
  return [camera.cx,camera.cy,w*unit/2,h*unit/2];
}

// Occlusion volumes move with the bones. They give soft shadows at
// contacts in every view, including the floor between the two feet.
export const shadowCount=40;
export function shadows(b,buffer){
  let n=0;
  const point=(p,r)=>{
    if(n>=shadowCount*4)return;
    buffer[n++]=p[0];buffer[n++]=p[1];buffer[n++]=p[2];buffer[n++]=r;
  };
  point(b.head.p,8.93);
  point(b.hip,12.6);
  for(const i of [2,3,4])point(b.spine[i].p,11.4);
  for(const l of b.legs){
    point(lerp(l.hip,l.knee,.27),9.75);
    point(lerp(l.hip,l.knee,.65),7.8);
    point(l.knee,5.8);point(lerp(l.knee,l.ankle,.36),5.6);
    point(lerp(l.knee,l.ankle,.68),4.45);point(at(l.foot,0,-2.8,-1),3.95);
    point(at(l.foot,0,-4.3,7),3.25);point(at(l.foot,0,-5.35,14),2.6);
  }
  for(const a of b.arms){
    point(a.shoulder,5.34);point(lerp(a.shoulder,a.elbow,.48),4.42);
    point(a.elbow,3.67);point(lerp(a.elbow,a.wrist,.45),3.03);
    point(a.wrist,2.2);point(a.center,3.25);
  }
  for(const w of b.bells)for(const s of [-1,1])point(mad(w.p,w.axis,8.48*s),3.86);
  for(const p of b.blocks)point([p.x,6,p.z],Math.min(p.width,p.depth)*.52);
  buffer.fill(0,n);
}
