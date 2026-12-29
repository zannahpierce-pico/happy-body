import { skeleton, sample } from './standing.js';
import {
  X, Y, Z, sides, sin, cos, mix, clamp, ramp, arc, smooth, add, sub, mul, mad, lerp,
  dir, unit, dot, perp, cross, aim, frame, at, solve, torso, shoulder, socket, leg, bell, block,
  arm, reach, hold, upper, fore, palm, grip, thigh, shin, hipWidth, ankleHeight,
  bellRadius,seatHeight,
} from './body.js';

// Rotate around the ball of the foot for a calf raise, and the back of
// the foot for a heel balance. The stance is never scaled during a rep.
function foot(s,width,turn,pitch){
  const up=frame(0,s*turn),c=cos(pitch),v=sin(pitch);
  const pivot=pitch>=0?13.4:-3;
  const p=mad([s*width,ankleHeight*c+pivot*v,0],up.z,pivot*(1-c)+ankleHeight*v);
  const f={x:up.x,y:mad(mul(Y,c),up.z,v),z:mad(mul(up.z,c),Y,-v)};
  return {p,f};
}
// Relative lumbar and thoracic angles for the forward bends. The chest
// turns up slightly at the end of the hinge instead of bending the whole
// trunk as a rigid beam or putting the entire curve in the neck.
const backCurve=[2.5,4.5,5,1,-7,-17];
function stand(b,width,turn,{pitch=0,shift=0,hinge=0,curve=0,shrug=0}={}){
  const {p}=foot(1,width,turn,pitch);
  const z=p[2]+shift;
  const height=p[1]+Math.sqrt((thigh+shin)**2-(p[0]-hipWidth)**2-shift**2);
  const base=[0,height,z];
  const forward=hinge*.13;
  const extension=hinge+backCurve.at(-1)*curve-forward-61;
  // Ease out of looking forward as the chest descends. A sharp angle
  // limit would jerk the head twice in the middle of each deep bow.
  const follow=extension<=-10?0:extension>=10?extension:(extension+10)**2/40;
  torso(b,base,backCurve.map(a=>hinge+a*curve),{
    neck:hinge*.52,look:forward+follow,
    lift:b.inhale*.82,headLift:shrug*.18,
  });
  for(const s of sides){
    const {p,f}=foot(s,width,turn,pitch);
    leg(b,s,lerp(socket(b,s),p,thigh/(thigh+shin)),p,f,f.z,b.toes*(1-clamp(pitch/16)));
  }
}

export function tall(b){
  const {level,time:t}=b;
  const study=t<2?.15*t/2:t<3?mix(.15,.5,t-2):t<7?.5:t<9?mix(.5,.88,(t-7)/2):mix(.88,1,(t-9)/2);
  const state=sample(level,level===5?t:study);
  b.toes=state.toes;
  stand(b,11.6,0,{pitch:-6*state.stretch,shift:-3*state.stretch});
  for(const s of sides){
    const a=skeleton(state,s);
    const offset=sub(b.chest.p,[0,138.6+a.chest,a.shift]);
    const root=add(a.shoulder,offset);
    hold(b,s,root,add(a.elbow,offset),add(a.hand,offset),a.axis,-.122*state.stretch);
  }
}

function bow(b){
  const {seq,time:t,level}=b;
  const wide=seq===1;
  const rise=arc(t,4,5,7,8), bend=arc(t,2,3,3,4);
  const width=wide?28:seq===2?11.6:5.3;
  // Roll the body over the ball of the foot as the heel leaves the
  // ground. With the toes turned out the pivot is closer to the ankles
  // in the sagittal plane, and the weights already hang farther forward.
  const shift=(wide?5.65:9.16)*rise-[0,11,15.7,17.5,17.8,18.2][level]*bend;
  const turn=wide?45:0;
  const {p}=foot(1,width,turn,30*rise);
  const height=p[1]+Math.sqrt((thigh+shin)**2-(p[0]-hipWidth)**2-shift**2);
  const kneeHeight=mix(height,ankleHeight,thigh/(thigh+shin));
  const target=[0,mix(height,kneeHeight,.5),kneeHeight,(kneeHeight+ankleHeight)/2,ankleHeight,bellRadius][level];
  const spread=wide?-4.3:7.25;
  const back=wide?[0,0,2,4,4.5,4.5][level]:[0,1,5,7.6,10,10][level];
  // The shoulder girdle settles as the arms hang. Include the drop
  // in the reach calculation so the forearms stay the same length.
  const drop=2.75;
  const reachY=Math.sqrt((upper+grip)**2-spread**2-back**2)+drop;
  // Solve the required hip hinge from the actual weight radius and the
  // fixed arm length, so both bells just meet the floor at level 5.
  const curve=bend*[0,.3,.6,.85,1,1][level];
  let dy=0,dz=0;
  for(const [i,h] of [9,9,12,12,8.45].entries()){
    const a=curve*(backCurve[i]+backCurve[i+1])*.5;
    dy+=h*cos(a);dz+=h*sin(a);
  }
  const span=Math.hypot(dy,dz)*(1+.82*b.inhale/50.45);
  const pitch=(Math.acos(clamp((target+reachY-height)/span,-1,1))-Math.atan2(dz,dy))*180/Math.PI;
  stand(b,width,turn,{pitch:30*rise,shift,hinge:pitch*bend+(wide?3.6:5.7)*rise,curve,shrug:4.4*rise});
  // Final Bow retracts the shoulders as they rise. Trace the arc
  // relative to the chest so the hands travel behind the hips too.
  const roll=seq===3?rise*90:0;
  for(const s of sides){
    const root=mad(shoulder(b,s,4.4*rise-.6*sin(2*roll),-2.65*sin(roll)),Y,-drop*bend);
    const inFront=mix(wide?17.4:1.7,-back,bend);
    const d=unit([s*spread,-Math.sqrt((upper+grip)**2-spread**2-inFront**2),inFront]);
    const axis=wide?mul(X,-s):Z;
    const tilt=dot(d,axis);
    hold(b,s,root,mad(root,d,upper),mad(root,d,upper+grip),axis,tilt/Math.sqrt(1-tilt*tilt));
  }
}

function hinges(b){
  const {time:t,level}=b;
  const bend=arc(t,2,2.67,8.33,9),turn=arc(t,2.67,3.33,7.67,8.33);
  const side=arc(t,3.33,4,7,7.67);
  const reach=level===5?arc(t,5,6,7,7.55):0;
  stand(b,11.6,0,{pitch:-6*reach,shift:-3*reach});
  for(const s of sides){
    const root=shoulder(b,s);
    const elbow=mad(root,aim(mix(14,5,bend),s*mix(81,64,bend)),upper);
    const a=s*([0,12,30,60,90,90][level]*side+8*reach);
    const d=aim(90*bend,a);
    const thumb=unit([s*sin(90*turn)*cos(a),sin(90*bend)*cos(90*turn),
      cos(90*bend)*cos(90*turn)-s*sin(90*turn)*sin(a)]);
    hold(b,s,root,elbow,mad(elbow,d,grip),thumb);
  }
}

// The curl, rotation and press form a continuous motion through the
// pictured landmarks. Hermite interpolation carries velocity through
// the right-angle and chin positions, and eases at direction changes.
function through(q,a,b,c,d,e){
  const v=[a,b,c,d,e], i=Math.min(3,Math.floor(q)), t=q-i;
  const slope=k=>{
    if(k===0||k===4)return 0;
    const l=v[k]-v[k-1],r=v[k+1]-v[k];
    return l*r>0?2*l*r/(l+r):0;
  };
  return mix(v[i],v[i+1],smooth(t))+t*(1-t)*((1-t)*slope(i)-t*slope(i+1));
}

function press(b,s,q){
  const curve=(...v)=>through(q,...v);
  const root=shoulder(b,s,curve(0,0,.1,.4,1.5),curve(0,.4,1.5,0,0),curve(16.55,16.5,16,16.5,16));
  const a=curve(9.5,10,37,41,173.6), rot=s*curve(82,70,29,72,90);
  const elbow=mad(root,aim(a,rot),upper);
  const pitch=curve(0,90,174,171,180);
  // Leave room for the inside plate and thumb alongside the thigh
  // in the wider stance, including the last part of the return.
  // A slight outward angle at the top matches the space between
  // the two weights. Continue on the upper-arm axis at full reach.
  const x=s*curve(26.1,22.6,21,28,16+(upper+grip)*sin(6.4));
  const dx=x-elbow[0], r=Math.sqrt(grip*grip-dx*dx);
  const center=add(elbow,[dx,-r*cos(pitch),r*sin(pitch)]);
  const roll=90*ramp(q,2,3);
  const thumb=[-s*sin(roll),sin(pitch)*cos(roll),cos(pitch)*cos(roll)];
  // Rotate the forearm while the weights remain at chin height.
  // The wrists adjust as the elbows open to keep both bells level.
  const tilt=dot(thumb,dir(elbow,center));
  hold(b,s,root,elbow,center,thumb,tilt/Math.sqrt(1-tilt*tilt));
}

function tower(b){
  const {time:t,seq,level}=b;
  const sitting=seq===1,rising=seq===2;
  const phase=sitting?arc(t,2,3,3,4):rising?arc(t,3,4,4,5):arc(t,2,3,4,5);
  // Knee travel starts with the square root of the hip drop from a
  // straight leg. Ease that drop twice to let the knee start at rest.
  const squat=phase*(1-(1-phase)**4);
  const seat=[0,0,51,36,23,0][level];
  const angles=[19,17,10,3,-1,0];
  // The back of the thigh takes more of the load on the high bench.
  const h=level===5?24.35:level===1?74:seat+seatHeight(angles[0])-(level===2?.14:.25);
  const width=17.55;
  const base=ankleHeight+Math.sqrt((thigh+shin)**2-(width-hipWidth)**2);
  // Distribute the change through the ankles, knees and lumbar curve.
  // Keep the rib cage upright and the overhead load over the foot.
  const z=[0,-6,-9.75,-10.5,-10.7,-10.3][level];
  const sitBack=(base-h)*.47*squat**3*(1-squat);
  // The arms stay raised when the hips descend. The press in Power
  // Tower starts only after reaching the bottom, before standing.
  torso(b,[0,mix(base,h,squat),z*squat-sitBack],angles.map(v=>v*squat),
    {neck:0,look:0,lift:.65*b.inhale});
  // The front edge clears the back of the calf when the legs are
  // straight. Leave it in the same place at all three bench heights.
  if(seat)block(b,0,-24.2,46,32,seat);
  for(const s of sides){
    const {p,f}=foot(s,width,30,0);
    const [knee]=solve(socket(b,s),p,[s*.55,0,.87],thigh,shin);
    leg(b,s,knee,p,f,f.z);
  }
  if(sitting && b.hands===1){
    // Cup both ends under the chin. Keep the wrists below the bar and
    // project the elbows forward of the shoulders throughout the squat.
    const center=at(b.chest,0,5.89,8.84);
    const w=bell(b,center,X);
    const out=1.68,below=3.12,ahead=Math.sqrt(palm*palm-out*out-below*below);
    for(const s of sides){
      const root=shoulder(b,s,.53,-.37);
      const gripPoint=mad(center,X,s*11.62);
      const target=add(gripPoint,[out*s,-below,ahead]);
      const [elbow,wrist]=solve(root,target,[s*.7,-.295,1],upper,fore);
      const d=dir(wrist,gripPoint);
      const a=arm(b,s,root,elbow,wrist,mul(X,s),'cup',d);
      a.weight=w;
    }
  }else{
    // The nine-second breakdown gives the press and the descent a
    // second each. Prepare at chin height during the end of the inhale.
    const curl=3*clamp(t-1),turn=clamp(curl-2);
    const ready=curl+turn*turn*(1-turn);
    const q=sitting?2:t>=5?4*clamp((7-t)/2):ready+(rising?ramp(t,2,3):ramp(t,3,4));
    for(const s of sides)press(b,s,q);
  }
}

function hammer(b){
  const {time:t,level}=b;
  const lift=arc(t,2,3,7,9),extra=level>=4?arc(t,4,5,7,7.7):0;
  const vertical=level===3||level===5;
  stand(b,11.6,0,{pitch:-6*extra,shift:-3*extra});
  const height=1.3*lift+2.8*extra;
  const half=vertical?5.1:11.62;
  const span=mix(16.55,15.85,lift);
  const high=Math.sqrt((upper+grip)**2-(span-half)**2);
  // The load travels in an arc behind the skull before passing over it.
  const path=lift*90;
  const center=at(b.chest,0,height+mix(vertical?17.9:9,high,sin(path)),
    -19*cos(path)-9*sin(2*path));
  const w=bell(b,mad(center,Y,vertical?-7.65:0),vertical?Y:X);
  for(const s of sides){
    const target=mad(center,X,s*half);
    const root=shoulder(b,s,height,0,span);
    const a=reach(b,s,root,target,[s*.29,1,.42],vertical?Y:mul(X,-s),
      vertical?'collar':'cup',6.68);
    a.weight=w;
  }
}

function row(b){
  const {time:t,side:s,level}=b;
  const lift=arc(t,2,3,5.28,7),extra=level%2?arc(t,4,5,5,5.7):0;
  const bench=level<=3,high=level===1;
  const twist=s*(mix(high?-19:-32,17,lift)+14*extra);
  const y=high?83:78.8;
  const pitch=high?13:0;
  torso(b,[0,y,high?-24:-33],[88,92,95,96,94,85].map(a=>a-pitch),{
    twist,neck:56-pitch,look:28-4*lift,yaw:-twist*.82+s*(5*lift+36*extra),
  });
  let knee;
  for(const sign of sides){
    const {p,f}=foot(sign,17.5,8,0);
    const [k]=solve(socket(b,sign),p,[sign*.1,0,1],thigh,shin);
    leg(b,sign,k,p,f,Z);
    if(sign!==s)knee=k;
  }
  const top=high?45:27;
  const restZ=high?49:33.8,restX=high?27:24;
  if(bench)block(b,-s*restX,restZ+7,23,27,top);
  if(high)block(b,0,13,25,26,22);
  // Place the palm on the sloping front of the support knee or flat
  // on the block. The wrist and elbow follow that fixed contact.
  const brace=shoulder(b,-s,0,bench&&!high?6:3.6);
  const normal=bench?Y:unit([s*.05,.47,.881]);
  const along=bench?Z:perp(normal,[s*.83,-.32,.49]);
  const surface=bench?[-s*restX,top+2.15,restZ+palm]:
    mad(mad(mad(knee,dir(knee,socket(b,-s)),1.5),normal,8.44),X,s*.2);
  const [joint,wrist]=solve(brace,mad(surface,along,-palm),bench?[-.65*s,-.5,-1.4]:[-s,.2,-.9],upper,fore);
  const resting=arm(b,-s,brace,joint,wrist,mul(cross(normal,along),s),'open',along);
  resting.cupKnee=!bench;

  const shoulderPos=shoulder(b,s,0,mix(high?2.75:3.42,-1.2,lift));
  const pickup=[0,bellRadius+(high?22:0),13];
  // After the row, rotate the entire arm and weight with the rib cage.
  const target=at(b.chest,22.5*s,-28.2,15.6);
  const hand=lerp(pickup,target,lift);
  hand[0]+=s*9.2*sin(180*lift);
  hand[2]+=15.9*sin(180*lift);
  const pole=unit(lerp([s,.08,-.07],atVector(b,s),lift));
  const [elbow,end]=solve(shoulderPos,hand,pole,upper,grip);
  const d=dir(elbow,end);
  const axis=unit(lerp(Z,perp(d,b.chest.y),ramp(lift,0,.36)));
  const tilt=dot(axis,d);
  hold(b,s,shoulderPos,elbow,end,axis,tilt/Math.sqrt(1-tilt*tilt));
}
function atVector(b,s){
  return add(mad(mul(b.chest.x,s*.24),b.chest.y,-.99),mul(b.chest.z,-.8));
}

export function upright(b){
  if(b.id==='1:1')tall(b);
  else if(b.id==='1:4')hammer(b);
  else if(b.id==='2:4')row(b);
  else if(b.id==='3:4')hinges(b);
  else if(b.id.endsWith(':5'))tower(b);
  else bow(b);
}
