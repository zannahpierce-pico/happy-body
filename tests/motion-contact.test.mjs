import test from 'node:test';
import assert from 'node:assert/strict';
import {EXERCISES,byKey,repSeconds} from '../js/data/exercises.js';
import {poseAt,onFloor,landmarks} from '../js/motion/pose.js';
import {add,angle,cross,dir,dot,sub,unit} from '../js/motion/body.js';
import {matFor} from '../js/motion/camera.js';
import {Surface,stride} from '../js/motion/surface.js';
import {buildBody} from '../js/motion/anatomy.js';

// Measure the actual drawn surface. A joint can be in the right place
// even when the head, cheek or back appears to float above the mat.
const mesh=new Surface();
const levels=[1,2,3,4,5];
const sides=[-1,1];
function draw(b){
  buildBody(b,mesh);
  const spans=Object.fromEntries(mesh.parts.map(([name,start],i)=>
    [name,[start,mesh.parts[i+1]?.[1]??mesh.count]]));
  const v=mesh.vertices;
  function minimum(part,from=0,to=Infinity,accept=null){
    const [start,end]=spans[part];
    const stop=Math.min(end,start+to)*stride;
    let low=Infinity;
    for(let i=(start+from)*stride;i<stop;i+=stride){
      if(!accept||accept([v[i],v[i+1],v[i+2]]))low=Math.min(low,v[i+1]);
    }
    return low;
  }
  function rests(part,from,to,tolerance=.12,accept=null){
    const low=minimum(part,from,to,accept);
    assert.ok(low>=-.001&&low<=tolerance,
      b.id+' L'+b.level+' t='+b.time+' '+part+' ['+from+', '+to+') has '+low+' cm clearance');
  }
  return {spans,minimum,rests};
}

test('supine setups and returns load the pelvis, shoulder blades and head, with a shallow waist curve',()=>{
  for(const e of EXERCISES)for(const level of levels){
    if(!onFloor(e,level)||e.n===3)continue;
    const end=repSeconds(e);
    for(const time of [0,1.5,2,end-2,end]){
      const b=poseAt(e,level,time),{rests}=draw(b);
      rests('pelvis');
      rests('shirt',14*76,21*76);
      for(let row=5;row<=13;row++)rests('shirt',row*76,(row+1)*76,1.7);
      // Only the first-level crossed-leg Waves support the head with
      // the hands. Measure the skull itself, excluding the bun.
      const supported=level===1&&e.n===2&&e.seq<3;
      rests('head',0,29*76,supported ? .8 : .1);
      if(e.n===2)for(const s of sides){
        rests('arm'+s,21*40,31*40);
        rests('arm'+s,44*40);
      }
    }
  }
});

test('both prone turns rest the cheek, chest, elbows, hands and feet on the mat',()=>{
  for(const id of ['1:3','2:3','3:3'])for(const level of levels)for(const side of sides){
    for(const time of [0,2,6,8]){
      const b=poseAt(byKey[id],level,time,{side}),{rests}=draw(b);
      // Exclude the scalp, ear, and back of the head from this test.
      rests('head',7*76,16*76,.1,p=>dot(sub(p,b.head.p),b.head.z)>1.2);
      rests('shirt',15*76,21*76);
      for(const s of sides){
        rests('arm'+s,21*40,31*40);
        rests('arm'+s,44*40);
        rests('leg'+s,63*28);
      }
    }
  }
});

test('the free hand in Shifting Wave passes above the mat and finishes thumb up on both sides',()=>{
  for(const side of sides)for(const l of [2,3,4,5])for(const time of [2.5,3,5,6,6.5]){
    const b=poseAt(byKey['2:2'],l,time,{side});
    const a=b.arms.find(h=>h.s!==side);
    assert.ok(draw(b).minimum('arm'+a.s,44*40)>3);
    if(time>=3&&time<=6){
      assert.ok(a.t[1]>.95);
      assert.ok(a.normal[0]*a.s<-.95);
    }
  }
});

test('the fixed mat covers the complete footprint, including arm sweeps between stills',()=>{
  for(const e of EXERCISES)for(const l of levels)if(onFloor(e,l)){
    const base=matFor(poseAt(e,l,0)),[w,d,z]=base;
    const times=new Set([...Object.values(landmarks(e,l)),2.125,2.5,2.8,4,5.3,6.2,6.65,6.875]);
    for(const t of times){
      const b=poseAt(e,l,t);
      assert.deepEqual(matFor(b),base);
      buildBody(b,mesh);
      const v=mesh.vertices;
      let margin=Infinity;
      for(let i=0;i<mesh.count*stride;i+=stride)if(v[i+1]<.68){
        margin=Math.min(margin,w-Math.abs(v[i]),d-Math.abs(v[i+2]-z));
      }
      assert.ok(margin>=2.5,b.id+' L'+l+' t='+t+' mat margin '+margin);
    }
  }
});

test('calves and forearms fold against the other side of the joint without crossing it',()=>{
  let knees=0,elbows=0;
  for(const e of EXERCISES)for(const level of levels)for(const time of new Set(Object.values(landmarks(e,level)))){
    const b=poseAt(e,level,time);
    let spans;
    function check(part,before,p,after,mid,n,from,to){
      const u=dir(before,p),w=dir(p,after);
      if(angle(u,w)<115)return;
      if(part.startsWith('arm'))elbows++;else knees++;
      spans??=draw(b).spans;
      const axis=unit(add(u,w)),v=mesh.vertices;
      const start=spans[part][0];
      let gap=Infinity;
      for(let row=from;row<=to;row++){
        if(row===mid)continue;
        const sign=Math.sign(row-mid);
        for(let j=0;j<n;j++){
          const i=(start+row*n+j)*stride;
          const d=axis[0]*(v[i]-p[0])+axis[1]*(v[i+1]-p[1])+axis[2]*(v[i+2]-p[2]);
          gap=Math.min(gap,sign*d);
        }
      }
      assert.ok(gap>=-.02,b.id+' L'+level+' t='+time+' '+part+' folded past plane '+gap);
    }
    for(const a of b.arms)check('arm'+a.s,a.shoulder,a.elbow,a.wrist,26,40,15,38);
    for(const l of b.legs)check('leg'+l.s,l.ankle,l.knee,l.hip,17,28,7,33);
  }
  assert.ok(knees>0&&elbows>0);
});

test('the head closes at the crown and joins the neck during flexion, extension and both cheek turns',()=>{
  const n=76,v=mesh.vertices;
  for(const id of ['1:2','1:3','2:2','2:3','2:4','3:2','3:3','3:6']){
    const e=byKey[id];
    for(const l of levels)for(const t of [0,2.48,3,5,5.6,repSeconds(e)]){
      const {spans}=draw(poseAt(e,l,t));
      const first=spans.head[0]*stride,top=first+28*n*stride;
      for(let j=0;j<n;j++){
        const base=first+j*stride;
        // Same position and normal on either side of the UV boundary.
        for(let k=0;k<6;k++)assert.equal(v[base+k],v[base-n*stride+k],id+' jaw');
        for(let k=0;k<3;k++)assert.equal(v[top+k],v[top+j*stride+k],id+' crown');
      }
    }
  }
});

test('the forearm surface continues through all four hand positions without folding at the wrist',()=>{
  const v=mesh.vertices,n=40,styles=new Set();
  const p=i=>[v[i],v[i+1],v[i+2]];
  for(const id of ['1:2','1:4','1:5','2:1','2:4','2:5','3:1','3:4']){
    for(const l of levels)for(const time of [0,2.25,2.5,2.75,3,4.75,7.5]){
      const b=poseAt(byKey[id],l,time),{spans}=draw(b);
      for(const arm of b.arms){
        styles.add(arm.style);
        const first=spans['arm'+arm.s][0];
        for(let row=39;row<=44;row++){
          const start=(first+n*row)*stride;
          for(let j=0;j<n;j++){
            const i=start+j*stride,prev=i-n*stride,next=start+((j+1)%n)*stride;
            // At floor contact soft tissue is allowed to flatten.
            if(Math.min(v[i+1],v[prev+1],v[next+1])<.5)continue;
            const normal=cross(sub(p(next),p(i)),sub(p(i),p(prev)));
            assert.ok(dot(normal,p(i+3))>.001,id+' L'+l+' wrist at '+time);
          }
        }
      }
    }
  }
  assert.deepEqual(styles,new Set(['open','grip','cup','collar']));
});
