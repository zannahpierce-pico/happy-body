import test from 'node:test';
import assert from 'node:assert/strict';
import {EXERCISES,byKey,key,repSeconds,phasesFor} from '../js/data/exercises.js';
import {TempoTimer} from '../js/timer.js';
import {frameAt,source,stepCue,comparison} from '../js/views/learn.js';
import {poseAt,landmarks,studyStep,subjectSide} from '../js/motion/pose.js';
import {X,Y,Z,dir,len,dot,at,angle,sub,add,lerp,mad,upper,fore,shin,thigh,bellHalf,bellRadius} from '../js/motion/body.js';
import {buildBody} from '../js/motion/anatomy.js';
import {Surface,stride} from '../js/motion/surface.js';
import {cameraFor,framing} from '../js/motion/camera.js';

const levels=[1,2,3,4,5];
const pose=(id,level,t,options)=>poseAt(byKey[id],level,t,options);
const distance=(a,b)=>len(sub(a,b));
const elbow=a=>angle(dir(a.shoulder,a.elbow),dir(a.elbow,a.wrist));
const knee=l=>angle(dir(l.hip,l.knee),dir(l.knee,l.ankle));
function near(actual,want,tolerance=.00001,where=''){
  assert.ok(Math.abs(actual-want)<=tolerance,`${where} expected ${want} ± ${tolerance}, got ${actual}`);
}
function variants(e){
  if(['1:5','3:1'].includes(key(e)))return [{hands:1},{hands:2}];
  if(e.alternate||e.perArm||e.n===3)return [{side:1},{side:-1}];
  return [{}];
}
const points=b=>[
  b.hip,b.chest.p,b.head.p,...b.legs.flatMap(l=>[l.knee,l.ankle]),
  ...b.arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist,a.tip]),...b.bells.map(w=>w.p),
];
const directions=b=>[b.head.z,...b.legs.map(l=>l.foot.y),
  ...b.arms.flatMap(a=>[a.d,a.t,dir(a.elbow,a.wrist)]),...b.bells.map(w=>w.axis)];

test('all levels, both sides and alternate loads keep rigid limbs and smooth orientations at 60 Hz',()=>{
  for(const e of EXERCISES)for(const l of levels)for(const options of variants(e)){
    const n=repSeconds(e)*60;
    let prev,axes;
    for(let i=0;i<=n;i++){
      const b=poseAt(e,l,i/60,options),atFrame=b.id+' L'+l+' frame '+i;
      assert.equal(b.arms.length,2);
      assert.equal(b.legs.length,2);
      assert.equal(b.bells.length,e.lift?b.hands:0,atFrame);
      // Regression bounds for this rig, not an individual's clinical
      // limits. Separate head tilt from turning and wrist bend from roll.
      assert.ok(angle(b.head.y,b.chest.y)<64,atFrame+' head tilt');
      const turn=Math.atan2(dot(b.head.z,b.chest.x),dot(b.head.x,b.chest.x));
      assert.ok(Math.abs(turn)*180/Math.PI<68,atFrame+' neck turn');
      for(const a of b.arms){
        near(distance(a.shoulder,a.elbow),upper,1e-5,atFrame);
        near(distance(a.elbow,a.wrist),fore,1e-5,atFrame);
        assert.ok(elbow(a)<=150,atFrame);
        const forearm=dir(a.elbow,a.wrist);
        const radial=angle(forearm,a.t)-90;
        assert.ok(radial<=20&&radial>=-40,atFrame+' wrist deviation');
        assert.ok(angle(a.d,forearm)<=60,atFrame+' wrist bend');
        near(dot(a.d,a.t),0,1e-5,atFrame);
        if(a.weight){
          assert.ok(b.bells.includes(a.weight));
          if(a.style==='grip')near(distance(a.weight.p,a.center),0);
        }
      }
      for(const g of b.legs){
        near(distance(g.hip,g.knee),thigh);
        near(distance(g.knee,g.ankle),shin);
        assert.ok(knee(g)<151,atFrame);
        assert.ok(angle(dir(g.knee,g.hip),b.spine[0].y)<129,atFrame+' hip');
        const ankle=90-angle(dir(g.ankle,g.knee),g.foot.z);
        assert.ok(ankle<=44&&ankle>=-56,atFrame+' ankle');
      }
      for(const w of b.bells){
        const y=Math.abs(w.axis[1]);
        const height=w.p[1]-y*bellHalf-bellRadius*Math.sqrt(Math.max(0,1-y*y));
        assert.ok(height>=-.001,atFrame+' weight below the floor');
      }
      const p=points(b),v=directions(b);
      for(let j=0;j<v.length;j++){
        near(len(v[j]),1,1e-5,atFrame);
        if(axes)assert.ok(angle(v[j],axes[j])<10,atFrame+' flipped axis');
      }
      if(prev)for(let j=0;j<p.length;j++)assert.ok(distance(p[j],prev[j])<11,atFrame+' joint jump');
      prev=p;axes=v;
    }
  }
});

test('squats, pullovers, rolling arms and deep bows ease through the transition to each hold',()=>{
  // A continuous fingertip path alone misses an abrupt change in joint
  // velocity when solving a straight knee, elbow, or a reach to the mat.
  for(const id of ['1:5','2:5','3:5','1:4','3:1','3:2','1:6','2:6','3:6']){
    const e=byKey[id];
    for(const l of levels)for(const opt of variants(e)){
      let prev,prior;
      for(let frame=0;frame<=repSeconds(e)*120;frame++){
        const b=pose(id,l,frame/120,opt);
        const axes=[b.head.z,...b.legs.map(g=>dir(g.ankle,g.knee))];
        if(e.n!==5)for(const a of b.arms)axes.push(dir(a.shoulder,a.elbow),dir(a.elbow,a.wrist));
        if(prev){
          const speed=axes.map((v,i)=>angle(v,prev[i])*120);
          if(prior)for(const [i,v] of speed.entries())
            assert.ok(Math.abs(v-prior[i])<38,id+' L'+l+' at '+frame/120+' axis '+i);
          prior=speed;
        }
        prev=axes;
      }
    }
  }
});

test('the 435 study stops, reference keys and timed poses agree, including the lettered presses',()=>{
  let count=0;
  for(const e of EXERCISES)for(const level of levels){
    const timer=new TempoTimer({phases:phasesFor(e,level)});
    const stops=landmarks(e,level);
    assert.equal(timer.repMs,1000*repSeconds(e));
    for(const [step,time] of Object.entries(stops)){
      const t=timer.compute(1000*time);
      const frame=frameAt(e,level,t);
      const actual=studyStep(e,level,time,frame.step);
      assert.equal(actual,step,key(e)+' level '+level+' time '+time);
      assert.match(source(e,level,step),/^\d:\d:(step|level|page):\d+(@\w+)?$/);
      if(key(e)!=='1:1')assert.ok(stepCue(e,level,isNaN(+step)?step:+step-1));
      count++;
    }
    for(let i=0;i<=repSeconds(e)*30;i++){
      const step=studyStep(e,level,i/30,frameAt(e,level,timer.compute(i/30*1000)).step);
      assert.ok(Object.hasOwn(stops,step),key(e)+' level '+level+' unexpected '+step);
    }
  }
  assert.equal(count,435);
});

test('shared book stills identify the grip, support or depth actually illustrated',()=>{
  const label=(id,level,step,hands)=>comparison(byKey[id],level,String(step),hands)?.[0];
  for(const l of [2,4])for(const s of [1,4])assert.equal(label('1:4',l,s),'Vertical grip');
  assert.equal(label('1:4',4,3),'Horizontal grip');
  assert.equal(label('1:3',1,4),'Starting pose');
  for(const id of ['1:5','3:1']){
    assert.equal(label(id,5,1,2),'One weight');
    assert.equal(label(id,5,1,1),undefined);
  }
  for(const l of levels){
    assert.equal(label('2:4',l,2),l<4?'Hand on knee':undefined);
    assert.equal(label('3:5',l,6),l<5?'Rising Tower':undefined);
  }
});

test('rep boundaries preserve the start pose and alternate the working side as cued',()=>{
  for(const e of EXERCISES)for(const level of levels){
    const a=poseAt(e,level,repSeconds(e),{rep:1}),b=poseAt(e,level,0,{rep:2});
    const p=points(a),q=points(b);
    p.forEach((point,i)=>near(distance(point,q[i]),0,1e-4,key(e)+' L'+level));
    directions(a).forEach((v,i)=>near(angle(v,directions(b)[i]),0,1e-4,key(e)+' L'+level));
    near(angle(a.head.z,b.head.z),0);
  }
  const sides=(id,reps)=>Array.from({length:reps},(_,i)=>subjectSide(byKey[id],i+1,reps));
  assert.deepEqual(sides('2:2',6),[1,-1,1,-1,1,-1]);
  assert.deepEqual(sides('2:4',6),[1,1,1,-1,-1,-1]);
  assert.deepEqual(sides('2:4',4),[1,1,-1,-1]);
  for(const side of [-1,1]){
    const working=pose('2:4',5,3,{side}).arms.find(a=>a.weight);
    assert.equal(working.s,side);
  }
});

test('the raised-leg Wave photos distinguish flexed feet after the inhale from relaxed feet after release',()=>{
  for(const id of ['1:2','2:2'])for(const level of [2,3,4,5]){
    const stops=landmarks(byKey[id],level);
    const start=pose(id,level,0),flex=pose(id,level,stops[1]),rest=pose(id,level,stops[4]);
    assert.equal(stops[1],2);
    for(let i=0;i<2;i++){
      assert.ok(flex.legs[i].foot.z[1]<0);
      assert.ok(rest.legs[i].foot.z[1]>0);
      near(distance(flex.legs[i].ankle,rest.legs[i].ankle),0);
      near(angle(start.legs[i].foot.z,rest.legs[i].foot.z),0);
    }
  }
});

test('the raised-leg Waves reach the correct foot, then add one inch at level five',()=>{
  for(const id of ['1:2','2:2'])for(const side of [-1,1]){
    const setup=pose(id,1,0,{side});
    assert.ok(setup.legs.every(l=>l.s*l.ankle[0]<0));
    for(const a of setup.arms){
      const local=sub(a.tip,setup.head.p);
      near(dot(local,setup.head.x),a.s*.61,.1);
      near(dot(local,setup.head.z),-12.34,.05);
    }
    const moving=(b)=>b.arms.find(a=>a.s===side);
    near(angle(moving(pose(id,2,3,{side})).d,Y),0);
    for(const level of [4,5]){
      const b=pose(id,level,3,{side});
      const g=b.legs.find(l=>l.s===(id==='2:2'?-side:side));
      near(distance(moving(b).tip,at(g.foot,0,-4.25,20.52)),0,.5);
      const reach=pose(id,level,5,{side});
      near(distance(moving(b).tip,moving(reach).tip),level===4?0:2.54,.45);
      if(id==='2:2'&&level===5){
        const other=x=>x.arms.find(a=>a.s!==side);
        assert.ok(other(reach).tip[2]-other(b).tip[2]>2.5);
      }
    }
  }
});

test('the Waves and prone lifts orient the face toward the pictured target',()=>{
  // Use the line from the midpoint between the eyes, not the trunk
  // angle. Shifting Wave reaches across the body on either side.
  const eyes=b=>at(b.head,0,.93,6.7);
  for(const id of ['1:2','2:2'])for(const side of [-1,1]){
    for(const l of [2,3,4,5])for(const t of [3,4,4.5,5,6]){
      const b=pose(id,l,t,{side});
      const toe=s=>at(b.legs.find(a=>a.s===s).foot,0,-4.25,20.39);
      const target=id==='2:2'?toe(-side):lerp(toe(-1),toe(1),.5);
      const look=id==='1:2'&&l===2?Y:dir(eyes(b),target);
      assert.ok(angle(look,b.head.z)<1,id+' level '+l+' at '+t);
    }
  }
  const forward=b=>-eyes(b)[1]*b.head.z[2]/b.head.z[1];
  const landing=b=>eyes(b)[2]+forward(b);
  const fly=pose('2:3',2,3);
  near(landing(fly),fly.arms[0].tip[2],2);
  assert.ok(landing(pose('2:3',3,3))>fly.arms[0].tip[2]);
  const nearFloor=forward(pose('3:3',2,3));
  assert.ok(nearFloor>70&&forward(pose('3:3',3,3))>nearFloor);
  for(const id of ['2:3','3:3']){
    const before=pose(id,5,3),after=pose(id,5,5);
    assert.ok(after.head.z[1]>before.head.z[1]);
    assert.ok(angle(after.head.y,after.chest.y)<64);
    const height=after.head.p[1]-before.head.p[1];
    assert.ok(height>2.5&&height<5.1);
  }
});

test('Rolling Wave progresses from a shoulder raise to knees, shins and toes without bending the legs',()=>{
  for(const l of levels){
    const b=pose('3:2',l,4);
    const arm=b.arms[0],leg=b.legs[0];
    near(knee(leg),0);
    if(l===1){near(angle(arm.d,Y),0);continue;}
    const mark=l===2?add(leg.knee,[0,7.24,0]):l===3?add(lerp(leg.knee,leg.ankle,.54),[0,5.03,0]):at(leg.foot,0,-4.25,19.85);
    near(distance(arm.tip,mark),0,.6,'L'+l);
    const mid=pose('3:2',l,3.16);
    assert.ok(mid.arms[0].tip[2]>0&&mid.arms[0].tip[1]<mid.head.p[1]);
    const extra=pose('3:2',l,6).arms[0].tip[2]-arm.tip[2];
    if(l===5)assert.ok(extra>2.54&&extra<5.08);else near(extra,0);
  }
});

test('the prone series changes support, gaze and extension and turns to the other cheek',()=>{
  for(const id of ['1:3','2:3','3:3'])for(const l of levels){
    const start=pose(id,l,0),raised=pose(id,l,3),extra=pose(id,l,5),end=pose(id,l,8);
    assert.ok(start.head.z[0]*end.head.z[0]<-.9);
    near(raised.head.z[0],0);
    for(const a of raised.arms){
      near(a.wrist[1],2.1,.1);
      if(id==='2:3'||(id==='1:3'&&l===1))near(a.elbow[1],3.04);
      else near(elbow(a),0);
    }
    if(id==='1:3'&&l===1)near(elbow(start.arms[0]),90,.25);
    if(id==='1:3'||l===1)assert.ok(raised.head.z[1]<-.99);
    if(id==='2:3'&&l===4)near(raised.head.z[1],0);
    const delta=extra.chest.p[1]-raised.chest.p[1];
    if(l===5)assert.ok(delta>2&&delta<5.1);else near(delta,0);
  }
});

test('Standing Tall stops at the shoulder, eye, partial and full heights before adding balance',()=>{
  const top=levels.map(l=>pose('1:1',l,3));
  near(top[0].bells[0].p[1],top[0].chest.p[1],5);
  near(top[1].bells[0].p[1],top[1].head.p[1]+1.4,1);
  assert.ok(top[2].bells[0].p[1]>top[2].head.p[1]&&elbow(top[2].arms[0])>50);
  for(const l of levels){
    const b=pose('1:1',l,5);
    if(l>=4)near(elbow(b.arms[0]),0);
    assert.equal(b.legs[0].foot.z[1]>.05,l===5);
    const {axis}=b.bells[0];
    assert.equal(axis[1]*axis[2]>.05,l===5);
    assert.equal(angle(axis,top[l-1].bells[0].axis)>5,l===5);
    assert.equal(b.bells[0].p[1]-top[l-1].bells[0].p[1]>1,l===5);
  }
});

test('the Tapping Hammer grip, lying option, elbow extension and heel shift are level specific',()=>{
  for(const l of levels){
    const start=pose('1:4',l,0),raised=pose('1:4',l,3),extra=pose('1:4',l,5);
    const w=start.bells[0];
    near(dot(w.axis,l===3||l===5?Y:X),1);
    if(l===1)near(w.p[1],bellRadius);
    else assert.ok(w.p[2]<start.head.p[2]-12);
    for(const a of raised.arms)near(elbow(a),0);
    assert.equal(extra.bells[0].p[1]>raised.bells[0].p[1]+1,l===1||l>=4);
    if(l>1)assert.equal(extra.legs[0].foot.z[1]>0,l>=4);
  }
});

test('Opening Wide bends at 1b and 1f, uses soft elbows at L3 and reaches at L2 and L5',()=>{
  for(const l of levels){
    const start=pose('2:1',l,0),raised=pose('2:1',l,3),reach=pose('2:1',l,5);
    for(const a of raised.arms)near(elbow(a),l===3?16:0);
    if(l<=2){
      near(start.bells[0].p[1],bellHalf);
      for(const label of ['1b','1f']){
        const t=landmarks(byKey['2:1'],l)[label];
        for(const a of pose('2:1',l,t).arms){
          near(a.elbow[1],3.35);
          near(elbow(a),90);
        }
      }
    }else{
      near(start.bells[0].p[1],bellRadius);
      assert.ok(Math.abs(start.bells[0].p[0])>76);
    }
    assert.equal(reach.bells[0].p[1]>raised.bells[0].p[1]+2,l===2||l===5);
  }
});

test('Lying Long progresses from bent to straight elbows and raises one or two weights',()=>{
  for(const hands of [1,2]){
    let prev=180;
    for(const l of levels){
      const p=t=>pose('3:1',l,t,{hands}),start=p(0),top=p(3),reach=p(5);
      const flex=elbow(start.arms[0]);
      assert.ok(flex<prev);
      if(l===5)near(flex,0);
      prev=flex;
      assert.equal(start.bells.length,hands);
      for(const w of start.bells)near(w.p[1],bellRadius);
      for(const a of top.arms)near(elbow(a),0);
      assert.ok(reach.bells[0].p[1]>top.bells[0].p[1]+2);
    }
  }
});

test('Working Hinges goes from parallel to palms up, then opens to the clock positions',()=>{
  for(const l of levels){
    const b=t=>pose('3:4',l,t),a=t=>b(t).arms[1];
    near(angle(a(2.67).d,Z),0);
    near(angle(a(2.67).normal,X),180);
    near(angle(a(3.33).normal,Y),0);
    near(angle(a(4).d,Z),[0,12,30,60,90,90][l]);
    const relative=t=>sub(a(t).elbow,b(t).chest.p);
    near(distance(relative(3.33),relative(6)),0);
    assert.equal(a(6).d[2]<-.05,l===5);
    assert.equal(b(6).legs[0].foot.z[1]>.05,l===5);
  }
});

test('Rocking Trunk plants its support, clears the riser and adds 2–3 inches only on the twist levels',()=>{
  for(const side of [-1,1])for(const l of levels){
    const b=t=>pose('2:4',l,t,{side}),start=b(0),raised=b(3),end=b(5);
    const support=p=>p.arms.find(a=>a.s!==side);
    near(start.bells[0].p[0],0);
    near(start.bells[0].p[1],bellRadius+(l===1?22:0));
    assert.ok(knee(start.legs[0])<30,'Rocking Trunk is a hinge, with soft knees');
    assert.ok(elbow(start.arms.find(a=>a.weight))<14,'the lifting arm hangs down');
    assert.ok(start.head.z[2]>.85&&raised.head.z[2]>.85);
    assert.ok(Math.abs(raised.head.z[0])<.2,'turn the face during the additional twist');
    if(l%2)assert.ok(end.head.z[0]*side>.5);
    assert.equal(start.blocks.length,l===1?2:l<4?1:0);
    for(const t of [2,2.5,3,4.5,5,5.5,6.5,7])near(distance(support(b(t)).wrist,support(start).wrist),0,.1);
    const extra=end.bells[0].p[1]-raised.bells[0].p[1];
    if(l%2)assert.ok(extra>5.08&&extra<7.62);else near(extra,0);
  }
});

test('the three Towers share squat depths and grounded heels, with distinct press timing',()=>{
  let previous=Infinity;
  for(const level of levels){
    const sit=t=>pose('1:5',level,t),rise=t=>pose('2:5',level,t),power=t=>pose('3:5',level,t);
    const low=sit(3).hip[1];
    assert.ok(low<previous);previous=low;
    near(sit(4).hip[1],sit(0).hip[1]);
    near(rise(3).hip[1],rise(0).hip[1]);
    near(rise(4).hip[1],low);
    near(power(3).hip[1],low);
    near(power(4).hip[1],low);
    near(power(5).hip[1],power(0).hip[1]);
    for(const t of [3,3.5,4,4.5,5])near(elbow(rise(t).arms[0]),0);
    assert.ok(elbow(power(3).arms[0])>90);
    for(const t of [4,4.5,5])near(elbow(power(t).arms[0]),0);
    for(const tower of [rise,power]){
      const front=tower(5/3),open=tower(2),pressed=tower(5);
      near(open.bells[1].p[1],front.bells[1].p[1],1.25,'turn at chin height');
      near(angle(open.bells[1].axis,X),180);
      assert.ok(pressed.bells[1].p[0]>pressed.arms[1].shoulder[0]+5);
      near(pressed.bells[1].p[2],pressed.arms[1].shoulder[2]);
    }
    for(const p of [sit(3),rise(4),power(3),power(4)]){
      for(const leg of p.legs)near(angle(leg.foot.y,Y),0);
      near(angle(p.chest.y,Y),0);
      assert.equal(p.blocks.length,level>1&&level<5?1:0);
    }
    assert.equal(pose('1:5',level,3,{hands:2}).bells.length,2);
  }
});

test('Bow variations preserve stance and straight knees, meet each height and rise on the toes',()=>{
  for(const id of ['1:6','2:6','3:6'])for(const l of levels){
    const b=pose(id,l,3),g=b.legs[1],w=b.bells[1];
    const y=[0,(g.hip[1]+g.knee[1])/2,g.knee[1],(g.knee[1]+g.ankle[1])/2,g.ankle[1],bellRadius];
    near(w.p[1],y[l]);
    near(knee(g),0);
    near(angle(g.foot.z,Z),id==='1:6'?45:0);
    const top=pose(id,l,5);
    assert.ok(top.legs[0].ankle[1]>g.ankle[1]+4);
    assert.ok(top.arms[0].shoulder[1]>top.chest.p[1]+4);
    const back=dot(sub(top.arms[0].shoulder,top.chest.p),top.chest.z);
    if(id==='3:6'){
      assert.ok(back<-2);
      assert.match(stepCue(byKey[id],l,3),/shoulders back and up/);
    }else near(back,0);
    near(angle(pose(id,l,8).legs[0].foot.y,Y),0);
  }
});

// Sample the actual deformed surface as well as the joint centres.
// Measure the unconstrained tissue depth before the mat contact pass.
class MeasuredSurface extends Surface {
  contact(first=0,height=0,seat=null){
    if(seat){
      // Test the raw calf, thigh and pelvis. A bench must never pull
      // points from the back of the calf up through the seat.
      this.seatGap=Infinity;
      for(let i=first*stride;i<this.count*stride;i+=stride){
        const x=this.vertices[i],y=this.vertices[i+1],z=this.vertices[i+2];
        if(Math.abs(x-seat.x)<seat.width/2&&Math.abs(z-seat.z)<seat.depth/2)
          this.seatGap=Math.min(this.seatGap,y-height);
      }
    }else{
      let low=Infinity;
      for(let i=first*stride+1;i<this.count*stride;i+=stride)low=Math.min(low,this.vertices[i]);
      this.floorMin=low;
    }
    super.contact(first,height,seat);
  }
}

// A rough static balance check for this figure, independent of the solver.
// Segment weights are illustrative. Check both unloaded and with an equal
// small mass per bell, without assuming a person's actual weight.
function massProjection(b,weight){
  let total=0,moment=0;
  const add=(point,mass)=>{total+=mass;moment+=point[2]*mass;};
  add(lerp(b.chest.p,b.hip,.54),43);
  add(b.head.p,8);
  for(const g of b.legs){
    add(lerp(g.hip,g.knee,.43),13.5);
    add(lerp(g.knee,g.ankle,.41),5.1);
    add(at(g.foot,0,-4,4),1.4);
  }
  for(const a of b.arms){
    add(lerp(a.shoulder,a.elbow,.45),2.7);
    add(lerp(a.elbow,a.wrist,.42),1.5);
    add(a.center,.6);
  }
  for(const bell of b.bells)add(bell.p,weight);
  return moment/total;
}

test('the holds stay over the supporting part of each foot and the squat clears the bench',()=>{
  const mesh=new MeasuredSurface();
  for(const e of EXERCISES.filter(e=>e.n>=5||['1:1','1:4','3:4'].includes(key(e)))){
    for(const l of levels)for(const variant of variants(e)){
      if(e.n===4&&e.seq===1&&l===1)continue;
      const t=e.n===5?(e.seq===2?4:3):6;
      const b=poseAt(e,l,t,variant);
      buildBody(b,mesh);
      let back=Infinity,front=-Infinity;
      const v=mesh.vertices;
      for(const [index,[part,first]] of mesh.parts.entries()){
        if(!part.startsWith('leg'))continue;
        const last=mesh.parts[index+1][1];
        for(let i=first*stride;i<last*stride;i+=stride)if(v[i+1]<.31){
          back=Math.min(back,v[i+2]);
          front=Math.max(front,v[i+2]);
        }
      }
      for(const allowance of [0,5]){
        const z=massProjection(b,allowance);
        assert.ok(back<=z&&z<=front,b.id+' L'+l+' projection '+z+' outside '+[back,front]);
      }
      if(b.blocks.length){
        assert.ok(mesh.seatGap<=0&&mesh.seatGap>=-2);
        for(let i=0;i<24;i++){
          buildBody(poseAt(e,l,i*t/24,variant),mesh);
          assert.ok(mesh.seatGap>=-2,b.id+' L'+l+' bench collision at '+i*t/24);
        }
      }
    }
  }
});

function checkFrustum(mesh,camera,where){
  const {x,y,width,height}=camera;
  const [cx,cy,halfWidth,halfHeight]=framing(camera,width,height);
  const v=mesh.vertices;
  let clearance=Infinity;
  for(let i=0;i<mesh.count*stride;i+=stride){
    const u=v[i]*x[0]+v[i+1]*x[1]+v[i+2]*x[2]-cx;
    const t=v[i]*y[0]+v[i+1]*y[1]+v[i+2]*y[2]-cy;
    clearance=Math.min(clearance,halfWidth-Math.abs(u),halfHeight-Math.abs(t));
  }
  assert.ok(clearance>1,where+' margin '+clearance);
}

function checkProps(mesh,b,where){
  const v=mesh.vertices;
  for(const [idx,[name,first]] of mesh.parts.entries()){
    if(name==='platform'||name==='dumbbell')continue;
    const end=mesh.parts[idx+1]?.[1]??mesh.count;
    const hand=b.arms.find(h=>'arm'+h.s===name);
    for(const w of b.bells){
      if(hand?.weight===w)continue;
      const {p,axis}=w;
      for(let i=first*stride;i<end*stride;i+=stride){
        const x=v[i]-p[0],y=v[i+1]-p[1],z=v[i+2]-p[2];
        const squared=x*x+y*y+z*z;
        if(squared>125)continue;
        const axial=Math.abs(x*axis[0]+y*axis[1]+z*axis[2]);
        const radial2=squared-axial*axial;
        // Test the swept plate and shaft cylinders, including their ends.
        if(axial<=bellHalf&&radial2<(axial<5.9?1.25**2:bellRadius**2))
          assert.fail(where+' weight crosses '+name);
      }
    }
  }
}

test('the rendered body, props and supports fit every study lens and meet the floor',()=>{
  const mesh=new MeasuredSurface();
  for(const e of EXERCISES)for(const level of levels)for(const options of variants(e)){
    const cameras=[0,1,2,3].map(angle=>cameraFor(e,level,{...options,angle}));
    const times=new Set([...Object.values(landmarks(e,level)),0,1.5,2.25,2.5,2.75,3.5,4.5,5.5,repSeconds(e)-2.5]);
    for(const t of times){
      const b=poseAt(e,level,t,options);
      const where=b.id+' L'+level+' t='+t+' '+JSON.stringify(options);
      buildBody(b,mesh);
      assert.ok(mesh.floorMin>-.95&&mesh.floorMin<.5,where+' floor contact '+mesh.floorMin);
      assert.ok(mesh.count*stride<=mesh.vertices.length&&mesh.size<=mesh.indices.length,where);
      const v=mesh.vertices;
      let finite=true,low=Infinity;
      for(let i=0;i<mesh.count*stride;i+=stride){
        low=Math.min(low,v[i+1]);
        if(!Number.isFinite(v[i+3]+v[i+4]+v[i+5]+v[i+6]+v[i+7]+v[i+8]+v[i+9]+v[i+10]))finite=false;
      }
      assert.ok(finite&&low>=-.001,where+' shading or below floor '+low);
      for(const camera of cameras)checkFrustum(mesh,camera,where);
      checkProps(mesh,b,where);
    }
  }
});
