// Meshes in local centimetre coordinates. Each ring is
// [height, half-width, half-depth, forward offset, lateral offset].
// Face and fabric use UV coordinates in the two original studio textures.
import { add, skeleton } from './standing.js';
const { sin,cos,PI,sqrt,abs,exp } = Math;
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const scale=(v,k)=>[v[0]*k,v[1]*k,v[2]*k];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>scale(a,1/(Math.hypot(...a)||1));
const skin=[215,159,125], hair=[44,32,27], pants=[52,51,57], blue=[41,67,151];
const rubber=[49,54,63], metal=[163,172,181];

function surface(rows, color, segments=20, map=null, deform=null) {
  const points=[], data=[], faces=[];
  for(let r=0;r<rows.length;r++){
    const [y,rx,rz=rx,z0=0,x0=0]=rows[r];
    for(let j=0;j<segments;j++){
      const a=j*2*PI/segments;
      const p=[x0+sin(a)*rx,y,z0+cos(a)*rz];
      if(deform)deform(p,a,r);
      points.push(p);
    }
  }
  for(let i=0;i<points.length;i++){
    const r=Math.floor(i/segments), j=i%segments;
    const next=i+(j===segments-1?1-segments:1), prev=i+(j===0?segments-1:-1);
    const above=r===rows.length-1?i:i+segments,below=r===0?i:i-segments;
    const n=unit(cross(sub(points[next],points[prev]),sub(points[above],points[below])));
    const uv=map?.(points[i],j*2*PI/segments,r) || [0,0,0];
    data.push(...points[i],...n,...uv);
    if(above!==i)faces.push(i,next,above,above,next,next+segments);
  }
  return {v:new Float32Array(data),indices:new Uint16Array(faces),color,tex:map?.tex??0};
}
function ball(rx,ry,rz,color,n=14){
  return surface(Array.from({length:11},(_,i)=>{
    const a=PI*(i/10-.5)*.998;
    return [ry*sin(a),rx*cos(a),rz*cos(a)];
  }),color,n);
}
const front=(a,max=1)=>Math.max(0,Math.min(max,(cos(a)+.05)*2));
const faceUV=Object.assign(([x,y],a)=>[.495+x/22.3,.974-y/23.5,front(a)],{tex:1});
const head=surface([
 [0,.35,1,6.25],[.5,2.5,3.6,4.6],[1.7,4.45,5.2,3],[3.65,5.85,7.1,1.1],
 [5.1,6.1,7.9,.1],[6.8,6.5,8.35,-.5],[7.45,6.77,8.5,-.6],[8.4,7.05,8.85,-.7],
 [9.6,7.32,9.1,-.8],[10.6,7.37,9.2,-.95],[11.35,7.37,9.1,-1.05],[12.3,7.42,9.32,-1],
 [13.4,7.5,9.5,-1],[15.5,7.62,9.58,-1.17],[17.5,7.57,9.45,-1.3],
 [19.25,7.01,8.88,-1.5],[20.7,5.6,7.55,-1.6],[21.85,3.7,5.5,-1.7],[22.6,.2,.3,-1.8],
],skin,56,faceUV,faceShape);
function faceShape(p){
  const [x,y,z]=p;
  if(z<2)return;
  const bump=(cx,cy,w,h)=>exp(-(((abs(x)-cx)/w)**2+((y-cy)/h)**2));
  p[2]+=2.35*bump(0,7.75,1.18,1.1)+1.24*bump(0,9.3,1,2.55)-.56*bump(3,11.25,1.65,1.15)
    +.5*bump(0,4.45,2.45,1.18)+.38*bump(4.1,8.97,1.9,1.4);
}
const hairCap=surface([[7,5.6,4,-6],[11,7.6,6,-5.3],[15,8.05,7.6,-3.7],[18,7.83,9.55,-1.6],
 [20,6.92,8.9,-1.6],[22,4.6,6.8,-1.6],[23.2,1.4,2.3,-1.8],[23.35,.1,.1,-2]],
 hair,42,null,(p,a,r)=>{p[1]+=Math.max(0,cos(a))*[6,4,3,1.9,.4,0,0,0][r];});
const bun=ball(4.85,4.85,4.6,hair,24), ear=ball(1.05,2.55,1.38,skin);
const neck=surface([[-9,9.7,7],[-6,7.9,6],[-3,5.4,5.3],[1,4.8,5.1],[6,5.15,5.8]],skin,24,
 Object.assign(([x,y],a)=>[(502+8*x)/1024,(211-7*y)/1536,front(a,.82)],{tex:2}));
const torsoRows=[
 [79,18.95,12.75,0,0,717],[81,19.05,12.6,0,0,702],[86,17.55,11.85,0,0,660],
 [91,15.4,10.8,0,0,615],[96,14.05,10.2,0,0,576],[99,13.75,9.8,0,0,551],
 [103,13.35,9.45,0,0,521],[108,13.45,9.65,0,0,485],[113,14.25,10.3,.3,0,454],
 [118,15.15,11.25,.65,0,425],[122,15.45,11.9,.95,0,396],[126,15.15,11.45,.7,0,367],
 [130,15.6,10.55,.4,0,340],[134,16.8,9.6,0,0,317],[137,18.1,8.45,0,0,300],
 [140,17.8,7.45,0,0,288],[142.2,14.7,6.55,0,0,279],[144.3,9.5,5.55,0,0,262],
 [146,5.45,5.15,0,0,246],
];
const torsoMap=Object.assign(([x,y],a,r)=>{
 const widths=[128,147,141,127,115,111,109,112,120,125,125,125,129,134,132,109,87,62,42];
 const w=widths[r];
 return [(502+w*sin(a))/1024,torsoRows[r][5]/1536,front(a)];
},{tex:2});
const shirt=surface(torsoRows,blue,44,torsoMap,(p,a,r)=>{
 if(p[2]>0)p[2]+=1.65*exp(-(((abs(p[0])-6.8)/6.8)**2+((p[1]-122)/5.6)**2));
 if(r<9)p[2]+=.13*sin(3*a+r*2.3);
 if(r<2)p[1]+=1.35*sin(a)**2;
});
const hips=surface([[70,2,3,1],[74,10,9,0],[78,17.4,11.35,-.45],[82,17.5,11.6,-.4],[86,16.7,11.25,0]],pants,32,
 Object.assign(([x,y],a)=>[(502+7.9*x)/1024,(732+7.7*(82-y))/1536,front(a,.9)],{tex:2}));
const legs=[-1,1].map(s=>{
 const rows=[[11,3.25,3.55,0,11.6,1374],[13,3.15,3.65,0,11.65,1360],[19,3.68,4.45,-.4,11.5,1310],
  [27,4.85,5.85,-1.3,11.45,1240],[33,5.64,6.32,-1.45,11.3,1180],[38,5.51,5.95,-.35,11.1,1135],
  [43,4.83,4.98,1.05,10.85,1106],[47,5.33,5.76,1.65,10.45,1060],[50,5.72,6.15,1.4,10.2,1028],
  [55,6.27,7.45,1.25,10,993],[61,7.47,8.65,1.45,9.65,941],[67,8.48,9.93,1.7,9.35,880],
  [73,9.4,10.92,.75,9.22,805],[78,9.38,10.28,.15,9.19,753],[83,8.4,8.1,-.15,9,732],[85,6.6,6,0,8.9,730]];
 return surface(rows.map(([y,w,d,z,x])=>[y,w,d,z,x*s]),pants,28,Object.assign((p,a,r)=>{
   const [,w,,,x,v]=rows[r];return [(502+s*x*8.94+sin(a)*w*7.25)/1024,v/1536,front(a,.87)];
 },{tex:2}));
});
const ankle=surface([[2,2.85,4],[6,3.31,4.2],[8.5,3.35,3.55],[11.2,3,3.35],[13,3.1,3.4]],skin);
const foot=surface([[-6,.4,.6,3],[-5,2.8,2.35,2.95],[-2,3.35,3.3,3.4],[2,3.85,3.85,4],
 [6,4.03,3.3,3.95],[10,4.6,2.1,2.48],[13.25,4.75,1.99,2],[15.5,4.3,1.25,1.45],[16,.5,.2,1.26]],skin,24);
const toes=Array.from({length:5},(_,i)=>ball(1.15-i*.092,1.23-i*.113,2.85-i*.345,skin,12));
const nail=ball(.64,.13,.72,[222,173,149],10);
// Coordinates along the arms on the studio texture. Wrap the skin around
// the limb cylinders so the elbow crease follows the joint in every view.
function armSurface(rows,side){
  const uv=Object.assign((p,a,i)=>{
    const [,,,x,y,w]=rows[i], across=side*sin(a)*w*.72+(x>105&&x<156?5:0);
    return [(376+side*(x+.82*across))/768,(y-.57*across)/1152,.82];
  },{tex:2});
  return surface(rows.map(r=>r.slice(0,3)),skin,28,uv);
}
// Approximate the studio contours at the same distances along each bone.
// End caps overlap where the articulated mesh would share an elbow ring.
const upper=[-1,1].map(s=>armSurface([
 [-5.25,.1,.1,84,227,1],[-4.5,2.83,2.94,87,232,13],[-3,4.12,4.49,91,238,20],
 [0,4.79,5.17,98,246,25],[3,4.67,5.04,107,259,27],[6,4.36,4.85,114,273,28],
 [10,3.9,4.27,123,294,28],[14,3.85,4.18,135,314,26],[18,3.75,4.09,147,334,25],
 [22,3.46,3.6,161,352,23],[26,3.02,3.05,175,368,21],[29,3.08,2.97,186,381,18],
 [30.8,3.06,2.96,192,387,17],[32.3,2.19,2.12,195,391,14],[33.1,.2,.2,198,394,2],
],s));
const lower=[-1,1].map(s=>armSurface([
 [-3.05,.1,.1,178,374,1],[-2,2.24,2.19,183,379,13],[0,3.13,2.98,189,385,18],
 [2.5,3.12,3.07,198,395,19],[5,3.22,3.39,208,406,20],[9,3.09,3.29,223,423,19],
 [14,2.71,2.74,241,444,17],[18,2.31,2.42,255,460,16],[22,2.01,2.3,270,477,13],
 [25,1.89,2.41,281,489,12],[27.5,2.18,2.59,287,499,12],[31,2.1,1.95,295,507,9],
],s));
const palm=ball(2.95,4,4.1,skin,18), finger=ball(1.12,1.67,1.04,skin,12),thumb=ball(1.26,1.75,2.45,skin,14);
const handle=surface([[-6.1,1.45],[6.1,1.45]],metal,16);
const plate=surface([[-2.6,.01],[-2.6,3.35],[-2.46,3.84],[-2.1,4.1],[2.1,4.1],[2.46,3.84],[2.6,3.35],[2.6,.01]],rubber,20);
const button=surface([[-.15,1.3],[.05,1.47],[.17,1.28],[.18,.01]],metal,18);

export function poseMeshes(state, emit) {
 const {shift,chest}=skeleton(state,1);
 const body=[0,0,shift];
 const chin=[0,147.6+chest,shift+1];
 emit(hips,body);
 emit(shirt,body,X,[0,1+chest/140,0],Z);
 emit(neck,chin);
 emit(head,chin);emit(hairCap,chin);emit(bun,add(chin,[0,20,-9.5]));
 for(const s of [-1,1]){
   emit(ear,add(chin,[s*7.26,9.65,-.35]));
   emit(legs[s===1?1:0],[0,0,-shift*.14],X,[0,1,shift/78],Z);
   const origin=[s*11.6,0,0];
   emit(ankle,origin);
   // Rotation around the ball of the foot, separate from toe extension.
   const angle=state.stretch*.045, f=[0,sin(angle),cos(angle)], up=[0,cos(angle),-sin(angle)];
   emit(foot,add(origin,[0,angle*4,0]),X,f,up);
   const bend=angle+.41*state.toes;
   for(let i=0;i<5;i++){
     const l=2.85-i*.345;
     const base=add(origin,[s*(-3.33+i*1.78),1.26-i*.09+19*angle,14.45-i*.35]);
     const axis=[0,sin(bend),cos(bend)], normal=[0,cos(bend),-sin(bend)];
     const center=add(base,scale(axis,l*.68));
     emit(toes[i],center,X,normal,axis);
     emit(nail,add(add(center,scale(axis,l*.55)),scale(normal,1.03-i*.102)),scale(X,1-i*.125),normal,scale(axis,1-i*.105));
   }
   const {shoulder,elbow,hand,axis,tilt}=skeleton(state,s);
   const limb=(mesh,a,b)=>{
     const y=unit(sub(b,a)), z=unit(cross(X,y));
     emit(mesh,a,cross(y,z),y,z);
   };
   const i=s===1?1:0;
   limb(upper[i],shoulder,elbow);limb(lower[i],elbow,hand);
   const normal=[0,cos(tilt),-sin(tilt)];
   emit(palm,add(hand,scale(X,s*.72)),X,normal,axis);
   emit(handle,hand,X,axis,normal);
   for(let j=0;j<4;j++)emit(finger,add(add(hand,scale(axis,(j-1.5)*1.86)),scale(X,-2.05*s)),X,normal,axis);
   emit(thumb,add(add(hand,scale(axis,2.1)),scale(normal,2.25)),X,normal,axis);
   for(const end of [-1,1]){
     emit(plate,add(hand,scale(axis,end*7.94)),X,axis,normal);
     emit(button,add(hand,scale(axis,end*10.55)),X,scale(axis,end),normal);
   }
 }
}
