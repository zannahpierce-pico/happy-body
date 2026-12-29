// Shared, centimetre-scale rig. +X is the subject's left, +Z is forward
// when standing. All angles used by the movement descriptions are in degrees.
export const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], sides=[-1,1];
export const rad=Math.PI/180;
export const sin=a=>Math.sin(a*rad), cos=a=>Math.cos(a*rad);
export const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export const ramp=(t,a,b)=>smooth((t-a)/(b-a));
export const arc=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const mad=(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
export const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.sqrt(dot(a,a));
export const unit=(a,alt=X)=>{const d=len(a);return d>1e-7?mul(a,1/d):alt;};
export const dir=(a,b)=>unit(sub(b,a));
export const perp=(d,v,alt=Math.abs(d[0])<.9?X:Y)=>{
  const p=mad(v,d,-dot(v,d));
  return unit(p,unit(mad(alt,d,-dot(alt,d))));
};
export const axial=(v,d,a)=>add(mad(mul(v,cos(a)),cross(d,v),sin(a)),mul(d,dot(d,v)*(1-cos(a))));
export const angle=(a,b)=>Math.acos(clamp(dot(unit(a),unit(b)),-1,1))/rad;
export const aim=(pitch,yaw=0)=>[sin(pitch)*sin(yaw),-cos(pitch),sin(pitch)*cos(yaw)];
export const down=mul(Y,-1);
export function frame(pitch=0,twist=0) {
  const y=[0,cos(pitch),sin(pitch)], z=[0,-y[2],y[1]];
  return {x:mad(mul(X,cos(twist)),z,-sin(twist)),y,z:mad(mul(z,cos(twist)),X,sin(twist))};
}
export const local=(basis,x=0,y=0,z=0)=>add(mad(mul(basis.x,x),basis.y,y),mul(basis.z,z));
export const at=(basis,...v)=>add(basis.p,local(basis,...v));

// Measured from the existing Standing Tall model. Grips and fingertip
// targets have different offsets from the wrist. Never scale a bone to
// compensate for an unreachable target.
export const upper=30, fore=25.72, palm=6.68, grip=fore+palm, finger=18,
  thigh=41, shin=40, hipWidth=9.25, shoulderWidth=16.55, ankleHeight=7.15;
export const bellRadius=3.72, bellHalf=10.25;
export const heelRows=[
  [-6.1,3.65,.36,.72],[-5.6,3.35,2.01,2.13],[-4.7,3.39,2.79,3.09],
  [-3.21,3.61,3.21,3.59],[-.32,3.97,3.46,4.01],
];
// Pelvic cross-sections (height, half-width, depth radius, centre).
// Use the same silhouette for sitting contact and the rendered surface.
export const pelvisRows=[
  [-10.6,.23,.28,-.58],[-9.8,8,6.4,-1.28],[-8.4,13.6,9.3,-1.23],
  [-6.53,16.52,10.82,-.9],[-4,17.47,11.5,-.35],[-1.5,17.91,11.81,-.09],
  [1.9,16.97,11.47,.17],[4.52,15.92,10.33,.51],[7.3,14.17,9.42,1],[9.11,10,7.5,1],
];
export function seatHeight(pitch){
  const c=cos(pitch),s=sin(pitch);
  return Math.max(...pelvisRows.map(([y,,r,z])=>-c*y+s*z+Math.abs(s)*r));
}
export function solve(root,target,pole,a,b){
  const r=sub(target,root),u=unit(r),d=clamp(len(r),Math.abs(a-b)+.001,a+b);
  const x=(d*d+a*a-b*b)/(2*d), y=Math.sqrt(Math.max(0,a*a-x*x));
  return [mad(mad(root,u,x),perp(u,pole),y),mad(root,u,d)];
}

export function body(e,level,time,side,hands,seconds){
  return {id:e.seq+':'+e.n,seq:e.seq,level,time,side,hands,
    inhale:arc(time,0,2,seconds-2,seconds), toes:arc(time,1.35,2,seconds-2,seconds-.6),
    legs:[],arms:[],bells:[],blocks:[],spine:[]};
}

// Integrate the spine along its length. Individually pitched lumbar and
// thoracic sections allow a spinal roll, a hip hinge and a prone back
// extension to have distinct silhouettes. Twist builds up through the ribs.
export function torso(b,base,pitches,{twist=0,neck,look,yaw=0,lift=0,headLift=0}={}){
  b.hip=base;
  const a=typeof pitches==='number'?Array(6).fill(pitches):pitches;
  const marks=[0,9,18,30,42,50.45];
  let p=base;
  for(let i=0;i<a.length;i++){
    if(i) p=mad(p,frame((a[i-1]+a[i])*.5).y,(marks[i]-marks[i-1])*(1+lift/50.45));
    b.spine.push({...frame(a[i],twist*[0,.05,.23,.52,.88,1][i]),p,h:marks[i]});
  }
  b.chest=b.spine.at(-1);
  const n=neck??a.at(-1);
  const f=frame(look??n,twist+yaw);
  // The neck ends at the base of the skull. Nodding pivots there rather
  // than translating the head in a circle about the shoulders.
  const baseSkull=mad(p,frame(n).y,12.9);
  const center=add(mad(mad(baseSkull,f.y,6.55),f.z,1.55),[0,headLift,0]);
  b.head={...f,p:center};
  b.neck=baseSkull;
}
export const shoulder=(b,s,shrug=0,forward=0,width=shoulderWidth)=>
  at(b.chest,s*width,shrug,forward-2.64*(b.backLoad||0));
export const socket=(b,s)=>mad(b.hip,X,hipWidth*s);
export function leg(b,s,knee,ankle,foot,forward=Z,curl=b.toes){
  b.legs.push({s,hip:socket(b,s),knee,ankle,foot:{...foot,p:ankle},forward,curl});
}
export function straightLeg(b,s,axis,foot,forward,curl){
  const knee=mad(socket(b,s),axis,thigh);
  leg(b,s,knee,mad(knee,axis,shin),foot,forward,curl);
}
export function bell(b,p,axis){
  const weight={p,axis:unit(axis)};
  b.bells.push(weight);
  return weight;
}
export function block(b,x,z,width,depth,height){
  b.blocks.push({x,z,width,depth,height});
}

// A hand has a wrist, a longitudinal axis, a thumb side and an oriented
// palm. Forearm rotation and wrist tilt are separate from elbow flexion.
export function arm(b,s,root,elbow,wrist,thumb,style='open',handDir=null) {
  const forearm=dir(elbow,wrist);
  const d=handDir??forearm;
  // When cupping the ends with both hands the palms face each other.
  // Carry this rotation through the wrist, including during the lift.
  const t=style==='cup'||style==='collar'?unit(cross(d,X)):perp(d,thumb);
  const hand={s,shoulder:root,elbow,wrist,d,t,normal:mul(cross(d,t),s),style,
    center:mad(wrist,d,palm),tip:mad(wrist,d,finger)};
  b.arms.push(hand);
  return hand;
}
export function reach(b,s,root,target,pole,thumb,style='open',rest=0){
  const [elbow,end]=solve(root,target,pole,upper,fore+rest);
  return arm(b,s,root,elbow,mad(end,dir(end,elbow),rest),thumb,style);
}
export function hold(b,s,root,elbow,center,axis,tilt=0){
  const t=unit(axis);
  const f=dir(elbow,center);
  const a=arm(b,s,root,elbow,mad(elbow,f,fore),t,'grip');
  const aligned=tilt?unit(mad(a.t,f,tilt)):a.t;
  if(tilt){a.t=aligned;a.d=perp(aligned,f);a.normal=mul(cross(a.d,a.t),s);}
  a.weight=bell(b,a.center,aligned);
  return a;
}
export function heldIK(b,s,root,target,pole,axis){
  const [elbow,end]=solve(root,target,pole,upper,grip);
  return hold(b,s,root,elbow,end,axis);
}
export function straightArm(b,s,root,d,thumb,style='open'){
  const elbow=mad(root,d,upper);
  return arm(b,s,root,elbow,mad(elbow,d,fore),thumb,style);
}
