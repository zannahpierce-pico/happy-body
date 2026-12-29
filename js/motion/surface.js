// Parametric closed rings for the studio mesh. Write contiguous vertices
// into one reusable buffer. The same mesh is used for every camera.
import { X,Y,Z,add,mul,lerp,sub,mad,dot,unit,dir,perp,cross } from './body.js';

export const SKIN=0, FACE=1, HAIR=2, TOP=3, TIGHTS=4, NAIL=5,
  RUBBER=6, METAL=7, EDGE=8, WOOD=9, TRIM=10, EAR=11, ARM=12;
export const stride=11;
const circles=new Map();
function circle(n){
  if(!circles.has(n)){
    const values=[];
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n;
      values.push([Math.sin(a),Math.cos(a),a]);
    }
    circles.set(n,values);
  }
  return circles.get(n);
}

// Surface normals come from derivatives along and across the actual bent
// surface. No separate joint spheres or flat billboards at the elbows.
export class Surface {
  constructor(){
    this.vertices=new Float32Array(65535*stride);
    this.indices=new Uint16Array(65535*6);
    this.reset();
  }
  reset(){
    this.start=this.count=this.size=0;
    this.parts=[];
  }
  part(name){
    this.parts.push([name,this.count]);
  }
  begin(n,mat){
    this.n=n;
    this.start=this.count;
    this.mat=mat;
    this.circle=circle(n);
  }
  ring(p,x,z,rx,rz,shape=null,shade=1){
    const v=this.vertices;
    for(let j=0;j<this.n;j++){
      const [sn,cs,a]=this.circle[j];
      const dx=rx*sn, dz=rz*cs, i=this.count++*stride;
      v[i]=p[0]+x[0]*dx+z[0]*dz;
      v[i+1]=p[1]+x[1]*dx+z[1]*dz;
      v[i+2]=p[2]+x[2]*dx+z[2]*dz;
      v[i+6]=a;v[i+7]=0;v[i+8]=0;v[i+9]=this.mat;v[i+10]=shade;
      if(shape)shape(v,i,dx,dz,sn,cs,a);
    }
  }
  end(armholeStart=Infinity,armholeEnd=Infinity,opening=null){
    const {n,start,count,vertices:v,indices:f}=this;
    const row=n*stride;
    let k=this.size;
    for(let j=start;j<count;j+=n){
      for(let r=0;r<n;r++){
        const vert=j+r,i=vert*stride;
        const prev=r===0?i+row-stride:i-stride,next=r===n-1?i-row+stride:i+stride;
        const lo=j===start?i:i-row,hi=j+n===count?i:i+row;
        const ux=v[next]-v[prev],uy=v[next+1]-v[prev+1],uz=v[next+2]-v[prev+2];
        const vx=v[hi]-v[lo],vy=v[hi+1]-v[lo+1],vz=v[hi+2]-v[lo+2];
        const a=uy*vz-uz*vy,b=uz*vx-ux*vz,c=ux*vy-uy*vx;
        const inv=1/Math.sqrt(a*a+b*b+c*c+1e-24);
        v[i+3]=a*inv;v[i+4]=b*inv;v[i+5]=c*inv;
        const gap=(j>=armholeStart&&j<armholeEnd&&(r===n/4-1||r===n*3/4-1))||
          (opening&&j>=opening.start&&j<opening.end&&r>=opening.from&&r<opening.to);
        if(j+n<count&&!gap){
          const q=r+1===n?j:vert+1;
          f[k++]=vert;f[k++]=q;f[k++]=vert+n;
          f[k++]=q;f[k++]=q+n;f[k++]=vert+n;
        }
      }
    }
    this.size=k;
  }
  oval(p,w,h,d,mat,n=12,axes=null,shade=1){
    const {x,y,z}=axes||{x:X,y:Y,z:Z};
    this.begin(n,mat);
    const rows=n<16?6:n<26?9:15;
    for(let i=0;i<=rows;i++){
      const a=Math.PI*(i/rows-.5),c=Math.max(.003,Math.cos(a));
      this.ring(mad(p,y,h*Math.sin(a)),x,z,w*c,d*c,null,shade);
    }
    this.end();
  }
  // A smoothly tapered curved tube. Transport the local width direction
  // along the centre line, including through finger joints.
  tube(nodes,mat,n=10,width=X,shade=1){
    this.begin(n,mat);
    let x=width;
    for(let i=0;i<nodes.length;i++){
      const [p,w,d=w]=nodes[i];
      const t=unit(sub(nodes[Math.min(nodes.length-1,i+1)][0],nodes[Math.max(0,i-1)][0]),Y);
      x=perp(t,x);
      this.ring(p,x,cross(x,t),w,d,null,shade);
    }
    this.end();
  }
  // Soft tissue spreads slightly on contact. Keep soles, palms, the
  // occiput and the back at the floor even at intermediate joint angles.
  contact(first=0,height=0,seat=null){
    const v=this.vertices;
    for(let i=first*stride;i<this.count*stride;i+=stride){
      const d=v[i+1]-height;
      if(d<.35){
        if(seat&&(Math.abs(v[i]-seat.x)>seat.width*.5||Math.abs(v[i+2]-seat.z)>seat.depth*.5))continue;
        v[i+1]=height+Math.max(0,d);
        const a=Math.min(1,(.35-d)/.7);
        const x=v[i+3]*(1-a),y=v[i+4]*(1-a)-a,z=v[i+5]*(1-a);
        const q=1/Math.sqrt(x*x+y*y+z*z+1e-20);
        v[i+3]=x*q;v[i+4]=y*q;v[i+5]=z*q;
      }
    }
  }
}

// Cross section perpendicular to an arbitrary axis. Keeping this basis
// right handed makes all silhouettes and their shaded normals agree.
export function axisFrame(y,front=Z){
  const z=perp(y,front);
  return {x:cross(y,z),y,z};
}

export function blendFrame(a,b,t){
  const y=unit(lerp(a.y,b.y,t));
  const x=perp(y,lerp(a.x,b.x,t));
  return {x,y,z:cross(x,y),p:lerp(a.p,b.p,t)};
}
