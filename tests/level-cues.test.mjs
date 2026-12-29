import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, key, phasesFor, byKey } from '../js/data/exercises.js';
import { TempoTimer } from '../js/timer.js';
import { frameAt, guide, source, stepCue, levelGoal } from '../js/views/learn.js';
import { CLIPS } from '../js/data/clips.js';

// Explicit cases, including the intervening levels that DO use the action.
const before5=label=>({1:label,2:label,3:label,4:label});
const skips = {
  '1:1': {1:'Stretch',2:'Stretch',3:'Stretch',4:'Stretch'},
  '1:2': before5('Stretch'), '1:3': before5('Extend'),
  '1:4': {2:'Stretch',3:'Stretch'},
  '2:1': {1:'Stretch',3:'Stretch',4:'Stretch'}, '2:2': before5('Stretch'),
  '2:3': before5('Extend'), '2:4': {2:'Twist',4:'Twist'},
  '3:4': before5('Stretch'),
  '3:2': before5('Stretch'), '3:3': before5('Extend'),
};

test('all 90 variations omit only the specified spoken action with no replacement beep or repeated cue',()=>{
  for(const e of EXERCISES)for(let level=1;level<=5;level++){
    const omitted=skips[key(e)]?.[level];
    const balance=['1:4','3:4'].includes(key(e)) && omitted;
    const shoulders=key(e)==='3:2'&&level===1;
    const phases=phasesFor(e,level);
    const expected=[],heard=[];
    const full=new TempoTimer({phases:e.phases,reps:6});
    const timer=new TempoTimer({phases,reps:6,onPhase:s=>heard.push([s.elapsedMs,s.label,s.kind])});
    assert.equal(timer.repMs,full.repMs);
    if(!omitted) assert.deepEqual(phases,e.phases);
    else assert.ok(e.phases.some(([name])=>name===omitted));
    timer.running=true;
    for(let rep=0;rep<6;rep++)for(const start of full.cum){
      const time=rep*full.repMs+start;
      timer.elapsed=()=>time;
      timer.tick();
      const s=full.compute(time);
      const label=shoulders?({'Roll up':'Raise','Roll down':'Lower'}[s.label]??s.label):s.label;
      if(s.label!==omitted && !(balance&&s.label==='Hold'))expected.push([time,label,s.kind]);
      else {
        assert.equal(timer.state.label,'Pause');
        const remaining=balance ? (s.label==='Stretch'?1:0)+e.phases.find(p=>p[2]==='hold')[1] : 1;
        assert.equal(timer.state.remaining,remaining);
        assert.equal(timer.compute(time-1000).remaining,remaining+1);
      }
      assert.ok(CLIPS[timer.state.label]);
      assert.ok(guide(e,level,timer.state));
      const pose=frameAt(e,level,timer.state);
      if(shoulders && s.label==='Roll up')assert.equal(pose.step,'3');
      else if(omitted && (s.label===omitted || s.label==='Hold')){
        const pause=full.compute(rep*full.repMs+full.cum[s.label===omitted?s.phaseIdx-1:s.phaseIdx-2]);
        assert.equal(pose.step,frameAt(e,level,pause).step);
      }else assert.equal(pose.step,frameAt(e,level,s).step);
    }
    assert.deepEqual(heard,expected,e.name+' level '+level);
  }
});

test('Rocking Trunk retains twists on levels 1, 3 and 5 when switching levels',()=>{
  const e=byKey['2:4'];
  for(const level of [2,3,4,1,5]){
    const t=new TempoTimer({phases:phasesFor(e,level)});
    const skip=level===2||level===4;
    assert.equal(t.compute(4100).label,skip?'Pause':'Twist');
    assert.equal(frameAt(e,level,t.compute(4100)).step,skip?'2':'3');
    assert.equal(t.compute(5000).label,'Return');
    assert.equal(t.compute(7000).label,'Exhale');
  }
});

test('Rocking Trunk signals the one change of arm during the third release',()=>{
  const e=byKey['2:4'];
  for(let l=1;l<=5;l++){
    const timer=new TempoTimer({phases:phasesFor(e,l),reps:6});
    for(let i=0;i<6;i++)for(const ms of timer.cum){
      const t=timer.compute(i*timer.repMs+ms);
      const caption=guide(e,l,t);
      assert.equal(/Switch to your right arm/.test(caption),i===2&&t.kind==='out');
      if(t.kind==='out')assert.match(caption,/Exhale/);
    }
  }
});

test('tower cues and targets follow the nine-second clock at every depth',()=>{
  for(const level of [1,2,3,4,5])for(const id of ['2:5','3:5']){
    const e=byKey[id],rising=id==='2:5';
    const timer=new TempoTimer({phases:phasesFor(e,level)});
    assert.equal(timer.repMs,9000);
    assert.deepEqual([0,2,3,4,5,7].map(s=>timer.compute(s*1000).label),
      ['Inhale',rising?'Press':'Squat',rising?'Squat':'Press','Stand','Lower','Exhale']);
    assert.equal(frameAt(e,level,timer.compute(2000)).step,'5');
    assert.match(guide(e,level,timer.compute(1500)),/Curl/);
    assert.match(guide(e,level,timer.compute(2000)),rising?/Press/:/squat/i);
    assert.doesNotMatch(guide(e,level,timer.compute(2000)),/Curl/);
    assert.equal(frameAt(e,level,timer.compute(3000)).step,'6');
    if(level<5)assert.equal(source(e,level,'6'),'2:5:level:'+(level-1));
  }
});

test('setup captions match the resting model and selected number of weights',()=>{
  const wave=byKey['1:2'], prone=byKey['1:3'],lying=byKey['3:1'];
  assert.match(guide(wave,3,null),/legs straight up.*arms resting overhead/);
  assert.match(levelGoal(wave,3),/calf|calves/);
  assert.match(guide(prone,3,null),/head turned to one side.*palms up/);
  assert.match(guide(lying,1,null,2),/each hand.*palms up/);
  assert.match(stepCue(lying,1,0,1),/crown/);
  assert.doesNotMatch(stepCue(lying,1,0,2),/crown/);
  assert.match(levelGoal(lying,1,2),/weights/);
  for(const e of EXERCISES)for(let l=1;l<=5;l++){
    assert.ok(guide(e,l,null)&&levelGoal(e,l));
  }
});

test('Lying Long keeps the reach and hold, with the elbow variation only at the ends',()=>{
  const e=byKey['3:1'];
  for(const level of [1,2,3,4]){
    assert.deepEqual(phasesFor(e,level).map(p=>p[0]),['Inhale','Lift','Pause','Stretch','Hold','Lower','Exhale']);
    assert.equal(source(e,level,'1'),source(e,level,'4'));
    assert.equal(source(e,level,'2'),source(e,5,'2'));
    assert.equal(source(e,level,'3'),source(e,5,'3'));
  }
});

test('live captions leave exhalation until the audible final two seconds',()=>{
  for(const e of EXERCISES)for(let level=1;level<=5;level++){
    const timer=new TempoTimer({phases:phasesFor(e,level)});
    for(let ms=0;ms<timer.repMs;ms+=50){
      const state=timer.compute(ms),text=guide(e,level,state);
      const where=e.name+' L'+level+' at '+ms+' ms';
      assert.ok(text,where);
      if(ms<timer.repMs-2000)assert.doesNotMatch(text,/exhale|breathe out/i,where);
      else{
        assert.equal(state.label,'Exhale',where);
        assert.doesNotMatch(text,/lower|curl to chin|stand up|roll down/i,where);
      }
    }
  }
});
