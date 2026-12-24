import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byKey } from '../js/data/exercises.js';
import { repsLabel, repSide } from '../js/program.js';
import { TempoTimer } from '../js/timer.js';
import { routes, markers, sample, skeleton, poseKey, peak, workoutPhases, workoutPosition } from '../js/motion/standing.js';
import { renderer } from '../js/motion/render.js';

const tall=byKey['1:1'];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, `${a} vs ${b}`);
const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('Follow aligns the clip with every phase, restarts each rep and ends at rest',()=>{
  for(let level=1;level<=5;level++){
    const phases=workoutPhases(tall,level);
    const timer=new TempoTimer({phases,reps:6});
    const frame=ms=>workoutPosition(level,timer.compute(ms));
    const boundaries=level===5?[0,2,3,4,5,7,9,11].map(s=>s/11):[0,.15,.88,1];
    close(workoutPosition(level,null).fraction,0);
    for(let rep=0;rep<6;rep++){
      let ms=11000*rep;
      for(const [i,[,duration]] of phases.entries()){
        const start=frame(ms);
        close(start.fraction,boundaries[i]);
        close(start.fraction+duration*start.speed,boundaries[i+1]);
        close(frame(ms+duration*500).fraction,(boundaries[i]+boundaries[i+1])/2);
        ms+=duration*1000;
      }
      const highest=level===5?5500:2000+7000*.35/.73;
      const pose=sample(level,frame(rep*11000+highest).time);
      close(pose.arm,level===1?.5:1);
      close(pose.stretch,level===5?1:0);
    }
    close(frame(timer.totalMs).fraction,1);
    close(sample(level,frame(timer.totalMs).time).arm,0);
  }
});

test('each level stops at the corresponding book landmark',()=>{
  const targets=['2','3b','3a','3','4'];
  const photos=['step:1','level:1','level:2','step:2','step:3'];
  for(let lv=1;lv<=5;lv++){
    assert.equal(peak(lv),targets[lv-1]);
    assert.equal(poseKey(peak(lv)),'1:1:'+photos[lv-1]);
    for(const step of routes[lv])assert.equal(sample(lv,markers(lv)[step]).step,step);
    assert.equal(routes[lv].includes('4'),lv===5);
  }
  const peaks=targets.map((pose,i)=>skeleton(sample(i+1,markers(i+1)[pose]),1));
  assert.ok(Math.abs(peaks[0].hand[1]-peaks[0].shoulder[1])<5);
  assert.ok(Math.abs(peaks[1].hand[1]-160)<2);
  for(let i=1;i<5;i++)assert.ok(peaks[i].hand[1]>peaks[i-1].hand[1]);
});

test('only the full lift cues a pause, stretch or hold',()=>{
  for(let lv=1;lv<=5;lv++){
    const phases=workoutPhases(tall,lv);
    if(lv===5)assert.equal(phases,tall.phases);
    else assert.deepEqual(phases.map(p=>p[2]),['in','move','out']);
    for(const reps of [3,6]){
      const timer=new TempoTimer({phases,reps});
      assert.equal(timer.totalMs,reps*11000);
      for(let i=0;i<reps;i++){
        const state=timer.compute(i*11000);
        assert.equal(state.rep,i+1);assert.equal(state.label,'Inhale');
      }
      assert.equal(timer.compute(timer.totalMs).done,true);
    }
  }
  assert.equal(workoutPhases(byKey['1:2'],2),byKey['1:2'].phases);
});

test('arm lengths, elbow path, symmetric grips and balanced return across all levels',()=>{
  for(let lv=1;lv<=5;lv++){
    const duration=lv===5?11:1;
    for(let i=0;i<=660;i++){
      const state=sample(lv,duration*i/660);
      if(lv<5)assert.equal(state.stretch,0);
      const a=skeleton(state,1), b=skeleton(state,-1);
      close(length(a.shoulder,a.elbow),30);
      close(length(a.elbow,a.hand),32.4);
      assert.ok(a.elbow[2]>=a.shoulder[2]-1e-7);
      close(a.hand[0],-b.hand[0]);close(a.hand[1],b.hand[1]);close(a.hand[2],b.hand[2]);
      assert.deepEqual(a.axis,b.axis);
    }
    assert.deepEqual(skeleton(sample(lv,0),1),skeleton(sample(lv,duration),1));
  }
});

test('the heel shift and wrist tip start after the overhead pause, then hold still',()=>{
  const at=t=>skeleton(sample(5,t),1);
  const overhead=at(3);
  assert.deepEqual(overhead,at(4));
  close(overhead.hand[0],overhead.shoulder[0]);
  close(overhead.axis[1],0);
  assert.equal(sample(5,2).toes,1);
  assert.equal(sample(5,4).stretch,0);
  const hold=at(5);
  assert.ok(hold.hand[1]>overhead.hand[1] && hold.shift<0);
  assert.ok(hold.axis[1]*hold.axis[2]>0,'front end is higher');
  assert.deepEqual(hold,at(6.5));assert.deepEqual(hold,at(7));
  assert.equal(sample(5,9).arm,0);assert.equal(sample(5,9).toes,1);
});

test('the elbows travel forward while the weights pass the face',()=>{
  for(let level=2;level<=5;level++){
    for(let i=0;i<=80;i++){
      const p=sample(level,level===5?2.5+i/160:.325+.175*i/80);
      const {shoulder,elbow,hand}=skeleton(p,-1);
      if(hand[1]>=150&&hand[1]<=168){
        assert.ok(elbow[2]-shoulder[2]>10);
        assert.ok(Math.abs(elbow[0])<41);
      }
    }
  }
});

test('all three cameras keep the full body and dumbbells inside narrow portrait frames',()=>{
  const w=150,h=310, pixels=new Uint8ClampedArray(4*w*h);
  const draw=renderer(w,h,pixels,[]);
  for(const level of [1,2,3,4,5]){
    for(const angle of [0,31,84]){
      for(const time of [...Object.values(markers(level)),...(level===5?[2.26,2.34,2.7,2.77]:[])]){
        draw(sample(level,time),angle);
        let count=0;
        for(let i=3;i<pixels.length;i+=4){
          if(!pixels[i])continue;
          const p=(i-3)/4;
          if(p<w||p>=w*(h-1)||p%w===0||p%w===w-1)assert.fail(`edge at ${level}, ${angle}, ${time}`);
          count++;
        }
        assert.ok(count>1000);
      }
    }
  }
});

test('three-rep arm label follows the same whole reps as speech',()=>{
  const e=byKey['2:4'];
  const seq=[1,2,3].map(i=>repSide(e,i,3).replace(' arm',''));
  assert.equal(repsLabel(e,{reps:3}),'3 reps · '+seq.join(' / '));
  assert.equal(repsLabel(e,{reps:6}),'6 reps · 3 per arm');
});
