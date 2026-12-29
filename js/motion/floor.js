import {
  X,Y,Z,sides,sin,cos,rad,mix,clamp,ramp,arc,add,sub,mul,mad,lerp,dir,unit,len,axial,
  frame,at,solve,torso,shoulder,socket,leg,straightLeg,bell,arm,reach,seatHeight,cross,
  hold,upper,fore,grip,thigh,shin,hipWidth,bellHalf,bellRadius,heelRows,
} from './body.js';

const supine=[0,11.65,0];
const seated=a=>[0,cos(a),sin(a)];
const floorAngle=(y,height,length)=>-Math.acos(clamp((height-y)/length,-1,1))/rad;
const angleTo=(from,to)=>Math.atan2(to[2]-from[2],to[1]-from[1])/rad;

// The standing contour cannot simply be laid on its back. Let the
// sacrum roll under, the lumbar curve settle, and the shoulder blades
// bear weight. Unload each of these as the torso curls off the mat.
const restingCurve=[-5,-7,-1,6,-6,-13];
function onBack(b,hip,pitches,load,options){
  b.backLoad=load;
  const curve=pitches.map((a,i)=>a+restingCurve[i]*load);
  torso(b,hip,curve,{...options,neck:options.neck+8.5*load});
}

// While the arms rest overhead, their weight is also carried by the
// elbows. Allow a small bend instead of bridging shoulder to wrist.
function settledArm(root,d,offset){
  if(!offset)return [mad(root,d,upper),mad(root,d,upper+fore)];
  const a=Math.asin(clamp(d[1]-offset/upper,-1,1))/rad;
  const c=Math.asin(clamp(d[1]+offset/fore,-1,1))/rad;
  const toward=unit([d[0],0,d[2]],Z);
  const point=(p,r,t)=>mad(mad(p,toward,r*cos(t)),Y,r*sin(t));
  const elbow=point(root,upper,a);
  return [elbow,point(elbow,fore,c)];
}
function overhead(b,root,d){
  return settledArm(root,d,1.02*ramp(b.backLoad,.61,1));
}
// The pivot changes as the ankles flex. Keep the lowest point of the
// heel tangent to the mat instead of rotating it through the floor.
function heelHeight(f){
  return Math.max(...heelRows.map(([z,h,w,d])=>
    (7.15-h)*f.y[1]-z*f.z[1]+Math.hypot(w*f.x[1],d*f.y[1])));
}

function restingLegs(b,prone=false){
  for(const s of sides){
    const x=(6.7-hipWidth)*s;
    const f=prone?frame(142.4,-s*4):frame(-62-33*b.toes,s*(12-9*b.toes));
    const y=(prone?7.7:heelHeight(f))-b.hip[1];
    const d=unit([x,y,(prone?-1:1)*Math.sqrt((thigh+shin)**2-y*y-x*x)]);
    straightLeg(b,s,d,f,prone?mul(Y,-1):Y,prone?0:b.toes);
  }
}

// The three extensions share the prone setup and alternate which cheek
// comes down on the mat. Their arm supports and gaze paths are different.
export function prone(b){
  const {time:t,seq,level,side}=b;
  const up=arc(t,2,3,5,6), extra=level===5?arc(t,4,5,5,6):0;
  const fly=seq===2, high=seq===3, assist=seq===1&&level===1;
  const strength=[null,[0,.26,.25,.5,1,1],[0,.36,.58,.78,1,1],[0,.28,.54,.78,1,1]][seq][level];
  const amp=strength*up+extra*.17;
  const head=[null,[0,90,90,90,87,87],[0,90,54,31,0,0],[0,90,21,12,-18,-18]][seq][level];
  const gaze=mix(85,head,up)-(fly?20:high?8.5:0)*extra;
  const turn=side*(1-ramp(t,2.05,2.86)-ramp(t,5.14,5.95));
  // Lead the higher line of sight with the upper back and the neck.
  // Lift Off looks farther ahead in 2a than in 2b, then up at full
  // height. Keep the extra rise at the waist distinct from the nod.
  const neck=high?[0,67,47,36,24,24][level]:fly&&level>=4?31:
    seq===1?75-12*strength:75-27*strength;
  const arch=high?amp*strength:0;
  const upperBack=fly?6.5*extra:high?3.7*arch:0;
  const rest=1-up;
  b.frontLoad=rest;
  // Let the ribs share the turn. The lower cheek and temple settle
  // together, then the head lifts clear before it rolls through centre.
  torso(b,[0,11.94,0],[90,90-5*amp-2*rest,90-17*amp-2*rest-2*arch,
    90-25*amp-3*rest-4*arch,90-31*amp+7.3*rest-6*arch,90-35*amp+16.2*rest-8*arch-upperBack],
    {neck:mix(106.63,neck,up)-extra*(seq===1?0:6)-7.3*sin(180*up),look:gaze,
     twist:8*turn,yaw:66*turn});
  restingLegs(b,true);
  for(const s of sides){
    const root=shoulder(b,s,.83*rest,fly?1:0);
    if(fly||assist){
      // Both forearms remain grounded in Fly Up. The supported variation
      // of Take Off places the elbows farther out to the sides.
      const elbowY=3.04,drop=elbowY-2.05;
      const projected=Math.sqrt(Math.max(0,upper**2-(root[1]-elbowY)**2));
      const target=[s*(assist?44.5:21.9),elbowY,assist?76.1:75];
      if(assist){
        // With the elbows level and the forearms on the floor, the
        // right angle changes the wrist spacing as the chest turns.
        const dx=(root[1]-elbowY)*drop/projected;
        const z=Math.sqrt(fore*fore-drop*drop-dx*dx);
        target[0]=root[0]+s*(projected-dx);
        target[2]=root[2]+z;
      }
      const [elbow,end]=solve([root[0],elbowY,root[2]],target,[s,0,0],projected,
        Math.sqrt(fore*fore-drop*drop));
      const wrist=mad(end,Y,-drop);
      arm(b,s,root,elbow,wrist,mul(X,-s),'open',unit([-(assist?.09:.59)*s,-.04,1]));
    }else{
      const x=s*6.7, y=2.1-root[1];
      const d=unit([x,y,-Math.sqrt((upper+fore)**2-y*y-x*x)]);
      // As the ribs settle on one side, let both elbows come down
      // beside the waist. Extend each arm again as the chest rises.
      const settle=(root[1]+upper*d[1]-3.11)*ramp(rest,.67,1);
      arm(b,s,root,...settledArm(root,d,settle),mul(X,-s),'open',unit([0,-.04,-1]));
    }
  }
}

function raisedLegs(b,crossed){
  for(const s of sides){
    if(crossed){
      const knee=mad(socket(b,s),unit([s*.074,1,-.32]),thigh);
      // Rest one shin on the other. Once crossed, each foot continues
      // out on its new side of the midline so the heels stay separate.
      const ankle=mad(knee,unit([-s*.41,.05+s*.155,1]),shin);
      leg(b,s,knee,ankle,frame(-71,-s*6),Y,0);
    }else{
      const d=unit([-s*.047,1,-.205]);
      straightLeg(b,s,d,frame(195-20*b.toes,s*(6-5*b.toes)),mul(Z,-1));
    }
  }
}
function supportedHead(b,s,lift,turn){
  const root=shoulder(b,s);
  // The supporting palms sit under the occiput. For Shifting Wave one
  // hand slides up the head as the corresponding elbow points skyward.
  const up=turn&&s===b.side?lift:0;
  const fy=5-14*up,fz=-6.5+1.8*up;
  const fx=Math.sqrt(18*18-fy*fy-fz*fz);
  const wrist=at(b.head,s*(fx+.61),-3.7+7.1*up,-5.84-1.72*up);
  const pole=[s*(1-.75*up),-.13+lift*(turn?.14:.27)+.96*up,.14-.2*up];
  const [elbow,end]=solve(root,wrist,pole,upper,fore);
  const tip=at(b.head,s*.61,1.3-6.9*up,-12.34+.08*up);
  const direction=dir(end,tip);
  arm(b,s,root,elbow,end,mul(cross(b.head.z,direction),s),'open',direction);
}

function wave(b){
  const {time:t,seq,side,level}=b;
  const twist=seq===2, crossed=level===1;
  const lift=arc(t,2,3,6,7),extra=level===5?arc(t,4,5,6,6.6):0;
  const height=(twist?[0,.29,.35,.32,.31,.31]:[0,.44,.52,.29,.49,.49])[level]*lift+.11*extra;
  const turn=twist?-side*(crossed?27:level===3?31:19)*lift:0;
  // Angle the face toward the toes rather than the lower legs. The
  // opposite foot is a small lateral offset even at maximum trunk twist.
  const look=crossed?-35:level===2&&!twist?-90:-65;
  const yaw=crossed?turn*.52:twist?-4.5*side*lift:0;
  onBack(b,supine,[0,0,5,24,46,55].map(v=>-90+v*height),1-lift*(twist&&crossed?.65:1),{
    neck:-97.45+height*47.45+12*lift,look:mix(-90,look,lift),twist:turn,
    yaw:yaw-turn,headLift:crossed?1.16:0,
  });
  raisedLegs(b,crossed);
  for(const s of sides){
    if(crossed){supportedHead(b,s,lift,twist);continue;}
    if(twist&&s!==side){
      // Sweep outside the body, ending parallel to the mat beside the
      // hip. The free hand is edge-on with the thumb up in figure 8.8.
      const root=shoulder(b,s,-3.55*extra,.1*lift,16.55+lift*4.2);
      // Keep the returning forearm just outside the hip when the
      // opposite shoulder travels across for the calf contact.
      const clearance=Math.asin((22-s*root[0])/(upper+fore))/rad;
      const az=(180-clearance)*lift;
      const handY=mix(2,root[1]+.7,lift)+5.45*sin(az)**2;
      const y=(handY-root[1])/(upper+fore),r=Math.sqrt(1-y*y);
      const d=[s*r*sin(az),y,-r*cos(az)];
      const palm=unit([s*sin(az),mix(-.035,.012,lift),-cos(az)]);
      // Turn the palm while clear of the floor. Both arms return palms
      // up so the next rep can change sides without a wrist flip.
      const thumb=axial([-s*cos(az),0,-sin(az)],palm,s*az*.5);
      arm(b,s,root,...overhead(b,root,d),thumb,'open',palm);
      continue;
    }
    const reachLift=level<4?1.7:twist?mix(1.76,1.66,extra):mix(1.51,1.31,extra);
    const root=shoulder(b,s,0,reachLift*lift+extra*.93);
    const leg=b.legs.find(a=>a.s===(twist?-s:s));
    // Allow for the pads of the fingers at the toe and the thickness
    // of the thumb at the mid-calf contact.
    const toe=at(leg.foot,0,-4.25,20.39+.13*extra);
    const target=level===3?add(lerp(leg.knee,leg.ankle,.5),[leg.s*(twist?8.16:11.43),0,-1.1]):toe;
    const start=floorAngle(root[1],2,upper+fore);
    const end=level===2?0:angleTo(root,target);
    const pitch=mix(start,end,lift);
    const dx=level===2?0:(target[0]-root[0])*lift/Math.max(1,len(sub(target,root)));
    const d=mul(seated(pitch),Math.sqrt(1-dx*dx));
    d[0]=dx;
    const fingerDir=unit(lerp([0,-.035,-1],d,lift));
    const thumb=unit(lerp(mul(X,-s),[0,-sin(pitch),cos(pitch)],twist&&level===3?lift:0));
    arm(b,s,root,...overhead(b,root,d),thumb,'open',fingerDir);
  }
}

// Interpolate through the rounded position in figure 8.14 without
// stopping there. Only the final portion differs for knees, shins, toes.
function rollAngle(t,start,mid,end){
  const interval=.58-start;
  const left=(mid+90)/interval, right=(end-mid)/.42;
  const slope=right>0?2*left*right/(left+right):0;
  if(t<.58){
    const a=clamp((t-start)/interval);
    return mix(-90,mid,ramp(t,start,.58))-slope*interval*a*a*(1-a);
  }
  const a=clamp((t-.58)/.42);
  return mix(mid,end,ramp(t,.58,1))+slope*.42*a*(1-a)*(1-a);
}

function roll(b){
  const {time:t,level}=b;
  const partial=level===1;
  const lift=clamp((t-2)/2)*clamp(8-t);
  const extra=level===5?arc(t,5,6,7,7.38):0;
  const end=[0,-77,-23.6,6.2,17.89,17.89][level]+extra*3;
  const bend=[0,4,9,18,27,31];
  // Thorax curls first, then the lumbar spine leaves the mat. The
  // lumbar curve straightens as the hips finish the movement.
  const pitch=bend.map((v,i)=>{
    if(partial)return -90+v*ramp(lift,.05,1);
    return rollAngle(lift,.275-i*.055,[-66,-60,-47,-30,-18,-9][i],
      end+[4,5,3,0,-4,-5][i]);
  });
  const head=ramp(lift,0,.59);
  const hip=[0,seatHeight(pitch[0])-.25,0];
  onBack(b,hip,pitch,1-ramp(lift,0,partial?1:.58),{
    neck:(partial?-90+37*head:pitch[5]+9*head)-7.45*(1-head),
    look:partial?-90+25*head:pitch[5]+head*(34-ramp(lift,.58,1)*[0,0,0,14,30,30][level]),
  });
  restingLegs(b);
  for(const s of sides){
    const root=shoulder(b,s,0,1.7*ramp(lift,.65,1)+extra*1.2);
    const leg=b.legs.find(l=>l.s===s);
    const target=level===2?add(leg.knee,[0,7.24,0]):level===3?add(lerp(leg.knee,leg.ankle,.54),[0,5.03,0])
      :at(leg.foot,0,-4.25,19.85);
    // Hands travel over the thighs as the spine unrolls, then skim the
    // legs to the selected landmark. The short return starts the sweep
    // sooner, leaving time to settle the arms back onto the floor.
    // Once clear of the mat, stop solving for a floor contact. Keeping
    // that constraint as the shoulders rose caused a sudden arm swing.
    const a=floorAngle(mix(root[1],7,ramp(lift,0,.38)),2,upper+fore);
    const sweep=ramp(lift,0,partial?1:t>7?.91:.58);
    const reach=partial?0:ramp(lift,.25,.58);
    const plane=lerp(add(leg.knee,[0,9.35,0]),target,ramp(lift,.58,1));
    const dx=reach*(plane[0]-root[0])/(upper+fore+18);
    const vertical=(plane[1]-root[1])/((upper+fore+18)*Math.sqrt(1-dx*dx));
    const pitch=mix(a,partial?0:Math.acos(clamp(vertical,-1,1))/rad,sweep);
    const d=mul(seated(pitch),Math.sqrt(1-dx*dx));
    d[0]=dx;
    const hand=unit(lerp([0,-.025,-1],d,ramp(lift,0,.32)));
    arm(b,s,root,...overhead(b,root,d),mul(X,-s),'open',hand);
  }
}

function opening(b){
  const {time:t,level}=b;
  const lift=arc(t,2,3,6,8),extra=level===2||level===5?arc(t,4,5,6,level===2?6.35:6.7):0;
  for(const s of sides){
    const root=shoulder(b,s,0,3.35*extra+lift*.65);
    if(level<=2){
      // Stand the bells on end by the hips, bend the elbows, then
      // straighten over the chest. Reverse this path on the return.
      const bend=arc(t,2,2.43,7.15,8);
      const press=arc(t,2.43,3,6.35,7.15);
      const dx=7.42*s;
      const start=Math.asin((3.35-root[1])/Math.sqrt(upper*upper-dx*dx))/rad;
      const theta=mix(start,90,press);
      const span=dx/upper*(1-press);
      const run=Math.sqrt(1-span*span);
      const d=[span,run*sin(theta),run*cos(theta)];
      const elbow=mad(root,d,upper);
      const offset=Math.asin((bellHalf-3.35)/fore)/rad;
      // At 1b and 1f the elbow is lower than the shoulder. Bend 90°
      // relative to the upper arm, then straighten as the weight rises.
      const a=mix(offset,90+start*(1-press),bend);
      const wrist=add(elbow,[0,fore*sin(a),fore*cos(a)]);
      const h=arm(b,s,root,elbow,wrist,[0,cos(90*bend),-sin(90*bend)],
        'grip',[0,sin(90*bend),cos(90*bend)]);
      h.weight=bell(b,h.center,h.t);
    }else{
      // Slight flexion throughout the unlocked variation.
      // At floor height the forearm and the end plate both need
      // clearance. Keep the elbow unlocked as the arc starts.
      const flex=level===3?mix(7.2,16,ramp(lift,0,.24)):0;
      const len=Math.sqrt(upper**2+grip**2+2*upper*grip*cos(flex));
      const alpha=Math.asin(grip*sin(flex)/len)/rad;
      const a=mix(Math.asin((bellRadius-root[1])/len)/rad,90,lift);
      const direction=angle=>[s*cos(angle),sin(angle),0];
      const elbow=mad(root,direction(a-alpha),upper);
      hold(b,s,root,elbow,mad(elbow,direction(a-alpha+flex),grip),mul(Z,-1));
    }
  }
}

function pullover(b){
  const {time:t,level,hands}=b;
  const hammer=b.id==='1:4';
  const lower=hammer?7:6;
  const lift=arc(t,2,3,lower,lower+2),extra=arc(t,4,5,lower,lower+.72);
  const one=hands===1;
  const half=one?11.62:16.55;
  const top=3.2*extra+.7*lift;
  const offset=(half-16.55);
  const distance=Math.sqrt((upper+grip)**2-offset**2);
  const base=shoulder(b,0,0,top);
  const height=base[1];
  const start=bellRadius+(one?1.55:0);
  const initial=hammer?37.2:[0,36.95,44,54,59.85,Math.sqrt(distance**2-(height-start)**2)][level];
  // Let elbow flexion ease to zero as both arms reach full length.
  const extension=lift+lift**4*(1-lift);
  const r=mix(Math.hypot(initial,height-start),distance,extension);
  const pitch=mix(Math.atan2(-initial,start-height)/rad,0,lift);
  const center=add(base,[0,r*cos(pitch),r*sin(pitch)]);
  // The palms wrap the end plates slightly above their centres while the
  // weight is on the mat. As it clears, rotate into a centred hold.
  const w=one?bell(b,mad(center,Y,-1.55*(1-ramp(lift,0,.14))),X):null;
  for(const s of sides){
    const root=shoulder(b,s,0,top);
    const end=mad(center,X,s*half);
    const pole=[one?s*.16:0,cos(90*lift),sin(90*lift)];
    const hand=reach(b,s,root,end,pole,mul(X,-s),one?'cup':'grip',6.68);
    hand.weight=w||bell(b,hand.center,hand.t);
  }
}

export function floor(b){
  // Keep the head support and hairstyle consistent even when Rolling
  // Wave moves through a fully seated posture.
  b.supine=true;
  if(b.id==='1:2'||b.id==='2:2')wave(b);
  else if(b.id==='3:2')roll(b);
  else {
    onBack(b,supine,Array(6).fill(-90),1,{neck:-97.45,look:-90});
    restingLegs(b);
    if(b.id==='2:1')opening(b);
    else pullover(b);
  }
}
