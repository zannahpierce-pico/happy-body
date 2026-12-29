import {key,repSeconds} from '../data/exercises.js';
import {repSide} from '../program.js';
import {body,clamp} from './body.js';
import {floor,prone} from './floor.js';
import {upright} from './upright.js';

export function onFloor(e,level){
  return e.n===2||e.n===3||(e.n===1&&e.seq>1)||(e.seq===1&&e.n===4&&level===1);
}

export function subjectSide(e,rep=1,reps=6){
  if(e.n===3)return rep%2?-1:1;
  return repSide(e,rep,reps)?.startsWith('Right')?-1:1;
}

export function poseAt(e,level,time,{rep=1,reps=6,side=subjectSide(e,rep,reps),
  hands=e.hands==='each hand'?2:1}={}){
  const duration=repSeconds(e);
  const b=body(e,level,clamp(time,0,duration),side,hands,duration);
  if(e.n===3)prone(b);
  else if(onFloor(e,level))floor(b);
  else upright(b);
  return b;
}

// Study controls select the pictured position, including brief intermediate
// landmarks within one timed movement. These times do not schedule audio.
export function landmarks(e,level){
  const k=key(e);
  const end=repSeconds(e);
  switch(k){
    case '1:1':return {1:0,2:level===1?3:2.5,...(level===5?{3:3,4:5}:level===1?{}:{[level===2?'3b':level===3?'3a':'3']:3}),5:end};
    // In both raised-leg photos step 1 ends with the feet flexed.
    // Step 4 shows the same pose after the feet have relaxed. The
    // workout and full preview still begin before the two-second inhale.
    case '1:2':case '2:2':return {1:level===1?0:2,2:3,...(level===5?{3:5}:{}),4:end};
    case '1:5':return {1:0,2:3,3:4};
    case '2:5':case '3:5':return {1:0,2:4/3,3:5/3,4:2,5:3,6:4,7:5,8:5.5,9:6,10:6.5,11:7};
    case '3:4':return {1:0,2:2.67,3:3.33,4:4,...(level===5?{5:6}:{}),6:7.67,7:8.33,8:9};
    case '2:1':if(level<=2)return {'1a':0,'1b':2.43,'1c':3,...(level===2?{'1d':5}:{}),'1e':6.35,'1f':7.15,'1g':end};
      return {1:0,2:3,...(level===5?{3:5}:{}),4:end};
    case '2:4':return {1:0,2:3,...(level%2?{3:5}:{}),4:end};
    case '3:2':return {1:0,...(level>1?{2:3.16}:{}),3:4,...(level===5?{4:6}:{}),5:end};
    case '1:6':case '2:6':case '3:6':return {1:0,2:3,3:4,4:5,5:end};
    default:{
      const extra=k==='3:1'||(k==='1:4'&&(level===1||level===4))||level===5;
      return {1:0,2:3,...(extra?{3:5}:{}),4:end};
    }
  }
}

// Keep the brief preparatory steps individually accessible during study.
// The workout's spoken label remains a single, readable movement cue.
export function studyStep(e,level,time,step){
  const k=key(e);
  if(k==='2:1'&&level<=2){
    if(time<2)return '1a';
    if(time<2.71)return '1b';
    if(time<6)return level===2&&time>=4?'1d':'1c';
    return time<6.75?'1e':time<7.62?'1f':'1g';
  }
  if(e.prepSteps&&time>=1.14&&time<=7){
    const m=landmarks(e,level);
    const order=Object.keys(m).slice(1);
    return order.find((s,i)=>i===order.length-1||time<(m[s]+m[order[i+1]])*.5);
  }
  if(k==='3:4'){
    if(time>=2&&time<=4)return time<=2.75?'2':time<=3.52?'3':'4';
    if(time>=7&&time<=9)return time<=7.8?'6':time<=8.56?'7':'8';
  }
  if(k==='3:2'&&level>1&&time>=3.65&&time<=4)return '3';
  // The timer announces the *next action* at each boundary. Keep the
  // matching photograph at the turning point until the pose has moved.
  if((k==='1:2'||k==='2:2')&&level>1&&time===2)return '1';
  if(k==='1:5'&&time>=3&&time<3.5)return '2';
  if(e.n===6){
    if(time>=3&&time<3.5)return '2';
    if(time>=4&&time<4.5)return '3';
  }
  if((e.n===3&&level===5||k==='2:4'&&level%2)&&time>=5&&time<5.32)return '3';
  return step;
}
