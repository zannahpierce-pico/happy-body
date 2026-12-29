// Grip and prop geometry. Thumb direction is tied to forearm rotation,
// the four fingers wrap the shaft and the thumb crosses on the far side.
import {X,Y,Z,mul,add,mad,lerp,perp,dir,unit,cross,sub,sides,at,ramp,bellRadius,bellHalf} from './body.js';
import {SKIN,NAIL,RUBBER,METAL,EDGE,WOOD,TRIM,axisFrame,stride} from './surface.js';

export function dumbbell(mesh,{p,axis}){
  const barrel=(sign,mat,rows,n)=>{
    const a=mul(axis,sign),{x,z}=axisFrame(a);
    mesh.begin(n,mat);
    for(const [h,w] of rows)mesh.ring(mad(p,a,h),x,z,w,w);
    mesh.end();
  };
  barrel(1,METAL,[[-5.4,1.52],[-4.95,1.42],[-4.8,1.22],[0,1.25],[4.8,1.22],[4.95,1.42],[5.4,1.52]],20);
  for(const s of sides){
    barrel(s,RUBBER,[[5.2,.02],[5.32,1.65],[5.56,2.71],[5.9,3.3],[6.31,3.61],[6.69,3.72],
      [9.07,3.72],[9.57,3.58],[9.99,3.23],[10.23,2.98],[10.25,2.8],[10.18,2.58],[10.17,.02]],36);
    barrel(s,EDGE,[[10.16,1.25],[10.21,1.33],[10.25,1.2],[10.25,.02]],24);
  }
}
function nail(m,p,up,length,width=.56,size=.67){
  const {x,y,z}=axisFrame(length,up);
  m.oval(p,width,size,.103,NAIL,10,{x,y,z});
}

function closedHand(m,h,palmRing){
  const {center:c,normal:n,d,t,s}=h;
  const across=mul(n,-1),x=mul(t,s);
  const point=(side,a,z)=>mad(mad(mad(c,across,side),d,-a),t,z);
  for(const [y,r,w,k,u] of [
    [4.9,2.1,3.03,.72,.1],
    [3.47,2.16,3.57,1.04,.08],[2.12,1.86,3.93,1.42,.1],[.71,1.49,4,2,.08],
    [-.53,1.4,3.96,2.13,.1],[-1.57,1.48,3.9,1.93,.15],[-2.28,1.26,3.42,1.74,.23],
    [-2.8,.57,2.87,1.47,.46],[-2.98,.08,2.65,1.5,.6],
  ]){
    const p=point(k,y,u);
    palmRing(p,x,across,w,r);
  }
  m.end();
  for(let j=0;j<4;j++){
    const u=(j-1.5)*1.87+.06,r=[.84,.91,.97,.95][j],short=[.61,.19,0,.08][j];
    const curve=[[1.96,-.83,.88],[1.91,-1.75,1.02],[1.48,-2.26,1],[.25,-2.48,.95],
      [-1.14,-2.2,1.05],[-1.85,-1.6,1],[-2.16,-.6,.91],[-2.15,.19,.93],
      [-2.03,.98,.86],[-1.86,1.55,.7],[-1.68,1.93,.31],[-1.64,2,.06]];
    m.tube(curve.map(([v,y,w])=>[point(v,y-(y>0?short:0),u+short*.28),r*w]),SKIN,10,t);
    nail(m,point(-2.8+short*.34,.93-short,u+short*.28),n,mul(d,-1),.56*r,.61);
  }
  const thumb=[[4.1,-.43,1.56,.39],[3.57,-1.23,2.02,1.29],[2.77,-1.72,2.49,1.42],
    [1.68,-2.17,2.89,1.29],[.6,-2.56,3.05,1.17],[-.36,-2.98,2.84,1.1],
    [-1.11,-3.15,2.34,1.03],[-1.68,-3.03,1.97,.81],[-2.05,-2.84,1.81,.47],[-2.19,-2.7,1.76,.1]];
  m.tube(thumb.map(([a,v,z,r])=>[point(v,a,z),r]),SKIN,12,t);
  nail(m,point(-4.09,-1.05,2.47),n,unit(mad(d,t,-.35)));
}

function fingers(m,h,palmRing){
  const {s,wrist}=h;
  const collar=h.style==='collar', cup=h.style==='cup', wrap=cup||collar;
  // For a two-handed hold, the palms cup the ends of a single weight.
  // With the vertical weight they enclose the top plate.
  const normal=cup||collar?mul(X,-s):h.normal;
  const d=cup||collar?perp(normal,h.d):h.d;
  const t=cup||collar?mul(cross(normal,d),s):h.t;
  const back=mul(normal,-1);
  const c=h.center;
  // At floor level the palms sit slightly above the axis of the weight.
  // The fingers curl behind the rim, with the thumb on its near side.
  // Clear the rim even as the elbows bend to different starting angles.
  const shift=cup?Math.max(0,c[1]-h.weight.p[1]):0;
  const knuckles=collar?4*Math.max(0,d[1])**2*d[2]**2:0;
  const point=(a,u,y,thumb=false)=>{
    const p=mad(mad(mad(c,d,a),t,u),normal,y);
    if(knuckles&&!thumb){
      // In the vertical grip the fingers roll around the back corner
      // of the upper plate before coming to rest on its top face.
      const reach=knuckles*ramp(y,.45,3.85);
      p[1]+=.85*reach;p[2]-=.86*reach;
    }
    if(shift>.001){
      const weight=h.weight.p;
      const v=p[1]-weight[1],side=thumb?1:-1;
      const r=bellRadius+.85;
      const reach=Math.sqrt(Math.max(0,r*r-v*v));
      const dz=reach-side*(p[2]-weight[2]);
      if(dz>0)p[2]+=side*dz*ramp(y,.12,2.38)*ramp(shift,0,1.25);
    }
    return p;
  };
  const across=mul(t,s);
  for(const [a,width,rise,offset] of [[-4.6,3.02,2.02,.1],
    [-2.25,3.75,1.86,.24],[0,4,1.47,.15],[1.75,3.96,1.24,.12],[2.82,3.6,.9,.13],[3.4,2.5,.15,.1]]){
    const v=Math.max(0,Math.min(1,(a+6.68)/6.68));
    const p=lerp(mad(wrist,h.d,a+6.68),point(a,0,offset),v);
    const x=unit(lerp(mul(h.t,s),across,v),across);
    palmRing(p,x,unit(lerp(mul(h.normal,-1),back,v),back),width,rise);
  }
  m.end();
  for(let j=0;j<4;j++){
    const x=(j-1.5)*1.89, l=[6.1,7.7,8.52,7.97][j],r=[.77,.87,.91,.88][j];
    const path=wrap?
      [[1.15,0,1.16],[2.8,.25,1.08],[4.05,1.14,1],[4.28,2.76,.93],[4.13,4.33,.88],
        [3.7,5.7,.77],[3.25,6.42,.52],[3.09,6.67,.1]]:
      [[1.38,0,1.2],[2.65,.04,1.06],[2.75+l*.32,.09,.98],[2.75+l*.56,.17,.93],
        [2.75+l*.8,.27,.84],[2.75+l*.91,.37,.79],[2.75+l*.98,.48,.5],[2.75+l,.53,.1]];
    const nodes=path.map(([a,y,k],i)=>{
      // Round the grip around the plate so the index and little fingers
      // follow the shorter arc on either side of the middle fingers.
      const reach=collar?.74:1;
      const flex=h.cupKnee?Math.max(0,a-2):0;
      const p=wrap?point(a*(1-.019*x*x),x*(1-.014*i),y*reach):
        point(a-.019*flex*flex,x*(1+.012*i),y+.046*flex*flex);
      return [p,r*k];
    });
    m.tube(nodes,SKIN,10,t);
    const end=nodes[5][0], direction=dir(nodes[4][0],nodes[6][0]);
    const surface=wrap?d:back;
    nail(m,mad(end,surface,r*.76),surface,direction,r*.62,r*.88);
  }
  const thumb=wrap?
    [[-4,1.15,.32,.8],[-2.95,2.44,.65,1.44],[-1.78,3.96,1.1,1.24],
      [-.95,4.43,2.11,1.1],[-.11,4.6,3.4,1],[.68,4.54,4.5,.87],[1.08,4.43,4.87,.08]]:
    [[-4.6,1.28,.05,1],[-3.15,2.55,.23,1.49],[-1.8,3.73,.39,1.28],
      [-.2,4.61,.53,1.15],[1.8,5.35,.77,1.03],[3.65,5.82,.84,.87],[4.3,5.87,.83,.47],[4.5,5.84,.81,.1]];
  m.tube(thumb.map(([a,x,y,w])=>[point(a,x,y,true),w]),SKIN,12,t);
  nail(m,wrap?point(-.11,5.5,3.4,true):point(3.38,6.54,.74),t,wrap?normal:d);
}

// Finger pads flatten against the metal grip and the rounded outer
// plates. Work along the actual weight axis even while the wrist turns.
function contactGrip(m,start,{p,axis}){
  const v=m.vertices;
  for(let i=start*stride;i<m.count*stride;i+=stride){
    const a=v[i]-p[0],b=v[i+1]-p[1],c=v[i+2]-p[2];
    const along=a*axis[0]+b*axis[1]+c*axis[2],u=Math.abs(along);
    const x=a-along*axis[0],y=b-along*axis[1],z=c-along*axis[2];
    const r=Math.sqrt(x*x+y*y+z*z);
    if(r<.001||r>bellRadius||u>bellHalf)continue;
    let dr=0,dh=0;
    if(u<5.25)dr=Math.max(0,1.25-r);
    else{
      const front=u>7.7,corner=front?1.02:1.65;
      const arc=Math.max(0,r-bellRadius+corner);
      const end=Math.max(0,corner-(front?bellHalf-u:u-5.25));
      const q=Math.sqrt(arc*arc+end*end);
      if(q<=.001||q>=corner)continue;
      const d=(corner-q)/q;
      dr=arc*d;
      dh=(front?1:-1)*Math.sign(along)*end*d;
    }
    v[i]+=dr*x/r+dh*axis[0];
    v[i+1]+=dr*y/r+dh*axis[1];
    v[i+2]+=dr*z/r+dh*axis[2];
  }
}
export function hand(m,h,palmRing){
  const start=m.count;
  if(h.style==='grip')closedHand(m,h,palmRing);
  else fingers(m,h,palmRing);
  if(h.weight)contactGrip(m,start,h.weight);
}

export function platform(m,{x,z,width,depth,height}){
  // Rounded plywood risers, with a non-slip top and visible layer seams.
  const layers=Math.max(1,Math.round(height/7.5)), thickness=(height-.85)/layers;
  const box=(y,h,w,d,mat)=>{
    const r=1.3;
    m.begin(48,mat);
    for(const [dy,inset] of [[0,.99],[0,.19],[.18,0],[h-.18,0],[h,.19],[h,.99]]){
      m.ring([x,y+dy,z],X,Z,1,1,(v,i,dx,dz,sn,cs)=>{
        const f=1-inset;
        const ux=Math.min(.99999,Math.max(-.99999,sn*2.8)), uz=Math.min(.99999,Math.max(-.99999,cs*2.8));
        v[i]=x+f*((w*.5-r)*ux+sn*r);
        v[i+2]=z+f*((d*.5-r)*uz+cs*r);
      });
    }
    m.end();
  };
  for(let i=0;i<layers;i++)box(i*thickness,thickness-.06,width,depth,WOOD);
  box(height-.85,.85,width+.18,depth+.18,TRIM);
}
