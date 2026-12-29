// One read-only view of the exercise data, shared by Learn and Today.
import { key as keyOf, repSeconds } from '../data/exercises.js';
import { stepImages, levelImages } from '../figure.js';
import { photoKey, photoURL } from '../photos.js';
import { isTall, peak, sample, poseKey, workoutPosition, fullCues } from '../motion/standing.js';
import { hasClips } from '../motion/clips.js';
import { followPlayer } from '../motion/follow.js';
import { hasModel, modelPlayer } from '../motion/display.js';
import { studyStep } from '../motion/pose.js';
import { esc } from '../ui.js';

export function stepAt(e,t) {
  const m=t && e.stepOf ? e.stepOf[t.posePhaseIdx??t.phaseIdx] : 0;
  return Array.isArray(m) ? m[Math.min(m.length-1,Math.floor(t.phaseProgress*m.length))] : m??0;
}
export function frameAt(e,level,t) {
  if(!isTall(e))return {step:String(stepAt(e,t)+1)};
  const position=workoutPosition(level,t);
  return {...position,step:sample(level,position.time).step};
}

function levelPose(e,level,i) {
  if(level>=5)return false;
  if(keyOf(e)==='2:4' && level===4)return i===1;
  if(['1:2','2:2','1:3','1:4'].includes(keyOf(e))&&level===1)return true;
  if(keyOf(e)==='2:1' && level<=2)return true;
  return e.levelSteps.includes(i);
}

const pressSteps={
  '1a':'Lie on your back. Stand the weights on end beside your hips. Inhale, brace, rotate your ankles and curl your toes toward you.',
  '1b':'Bend both elbows to 90° with the elbows on the floor.',
  '1c':'Lift the weights straight up to shoulder width. Straighten your elbows.',
  '1d':'Reach a little higher toward the ceiling.',
  '1e':'Settle your shoulders, keeping your arms straight above your chest.',
  '1f':'Bend your elbows and lower them to the floor.',
  '1g':'Return the weights to your hips. Exhale, relax your ankles and toes, and release.',
};
export function levelGoal(e,level,hands=1){
  if(keyOf(e)==='3:1'&&hands===2&&level===1)
    return 'Bend your elbows so the weights start just beyond your head. Straighten your arms as you lift.';
  return e.levels[level-1];
}
export function stepCue(e,level,i,hands=1) {
  const id=keyOf(e);
  if(id==='2:1'&&level<=2&&pressSteps[i])return pressSteps[i];
  if(id==='1:2'&&level===1){
    if(i===0)return 'Lie on your back, hands behind your head. Bend your knees and cross your ankles in the air. Inhale.';
    return i===3?'Lower your head and shoulders. Exhale and release.':'Lift your head and shoulders. Keep your ankles crossed.';
  }
  if(id==='1:3'&&level===1){
    if(i===0)return 'Lie on your belly. Turn your head to one side and bend your elbows to 90°. Inhale and brace.';
    return i===3?'Turn to the opposite side as you lower. Exhale and release.':'Use your arms to lift your nose a few inches from the floor.';
  }
  if(id==='1:4'){
    if(level===1)return [
      'Lie on your back and hold the weight horizontally. Inhale, brace, rotate your ankles and curl your toes toward you.',
      'Straighten both arms toward the ceiling.', 'Reach a little higher toward the ceiling.',
      'Bend your elbows to lower the weight. Exhale, relax your feet and release.',
    ][i];
    if(i===0)return 'Stand with the dumbbell '+(level%2?'vertical':'horizontal')+' behind your head. Lift your chest, inhale, curl your toes and brace.';
    return e.steps[i];
  }
  if(id==='1:5'&&hands===2&&i===0)return 'Hold a weight at each shoulder. Feet shoulder-width apart, toes out. Lift your chest, inhale and brace.';
  if(id==='2:1'&&level<=2)return [
    'Lie on your back. Stand the weights on end beside your hips. Inhale, brace, rotate your ankles and curl your toes toward you.',
    'Bend both elbows to 90°. Lift the weights straight up to shoulder width and straighten your elbows.',
    'Reach a little higher toward the ceiling.',
    'Lower your elbows to the floor, then bring the weights back to your hips. Exhale and release.',
  ][i];
  if(id==='2:1'&&level===3&&i===1)return 'Lift both weights over your chest, shoulder-width apart. Keep your elbows slightly bent.';
  if(id==='2:2' && level===1){
    if(i===0)return 'Lie on your back, legs crossed and hands behind your head. Inhale.';
    if(i===3)return 'Lower your head and shoulder. Exhale and switch sides.';
  }
  if(id==='2:4' && level<4){
    if(i===0)return e.levels[level-1]+' Inhale, tighten your abs and curl your toes.';
    if(i===3)return level===1?'Return the dumbbell to its support. Exhale and release.':'Return the dumbbell to the floor. Exhale and release.';
  }
  if(id==='3:1' && level<5){
    if(i===0)return 'Lie face up with '+(hands===2?'two weights overhead, palms up. ':'one dumbbell overhead. ')+levelGoal(e,level,hands)+' Inhale and brace.';
    if(i===3)return 'Lower to the starting position overhead. Exhale and release.';
  }
  if(id==='3:1'&&hands===2&&i===0)return 'Lie on your back with a weight in each hand overhead, palms up. Inhale and brace.';
  if(id==='3:2' && level===1 && i===4)return 'Lower your shoulders and head, arms overhead. Exhale and release.';
  if(id==='2:5' && i===4)return 'Press the weights overhead before you squat.';
  if(id==='3:5' && i===4)return (level<5?e.levels[level-1]:e.steps[i])+' Keep the weights at shoulder height.';
  if(id==='3:5' && i===5 && level<5)return 'Press overhead while staying at your selected squat depth.';
  return levelPose(e,level,i)?e.levels[level-1]:e.steps[i];
}

// A book step often combines lowering and breathing out. In the timed
// demonstration, show each part when its own interval starts.
function returnCue(e,level){
  if(e.n===3)return 'Lower your chest and turn your head to the other side.';
  if(e.n===6)return 'Lower your shoulders and heels together.';
  if(e.n===5)return 'Lower the weights to your sides.';
  switch(keyOf(e)){
    case '1:2':case '2:2':return level===1?'Lower your head and shoulders. Keep your hands behind your head.':
      'Lower your head and bring both arms back overhead.';
    case '1:4':return level<=3?'Bend your elbows and lower the weight behind your head.':
      'Settle your feet and lower the weight behind your head.';
    case '2:1':return level<=2?'Lower your elbows to the floor, then bring the weights back to your hips.':
      'Open your arms and lower the weights to the floor.';
    case '2:4':return level===1?'Return the dumbbell to its support.':'Return the dumbbell to the floor between your feet.';
    case '3:1':return 'Lower your arms back to the starting position overhead.';
    case '3:2':return level===1?'Lower your head and shoulders and bring your arms overhead.':
      'Round your back and roll down one vertebra at a time.';
    case '3:4':return 'Lower both weights to your sides.';
  }
}
function releaseCue(e,level){
  if(e.n===3)return 'Exhale and relax your abdominals, glutes and hamstrings.';
  if(e.n===2&&level===1&&e.seq<3)return 'Exhale and relax your abdominals.';
  if(e.n===1||e.seq===1&&e.n===4&&level===1||e.seq===3&&e.n===2)
    return 'Exhale, relax your ankles and toes, and release the tension.';
  return 'Exhale, uncurl your toes and release the tension.';
}

// Some movements have only one photograph for several variations.
// Identify what the book actually shows alongside the animated pose.
export function comparison(e,level,step,hands=1){
  const id=keyOf(e);
  if(id==='1:4'&&(level===2||level===4)){
    if(step==='1'||step==='4')return ['Vertical grip','The photo shows the standard grip. Level '+level+' keeps the dumbbell horizontal behind the head.'];
    if(step==='3')return ['Horizontal grip','The book shows one overhead photo for this grip. Level 4 adds the reach and heel balance.'];
  }
  if(id==='2:4'&&level<=3&&(step==='2'||step==='3'))
    return ['Hand on knee','The photo shows a hand on the knee. Level '+level+' uses a '+(level===1?'knee-height':'mid-calf')+' support instead.'];
  if(id==='3:5'&&step==='6'&&level<5)
    return ['Rising Tower','Rising Tower shows this overhead position at the same depth. In Power Tower the press starts from the squat.'];
  if((id==='1:5'||id==='3:1')&&hands===2)
    return ['One weight','Your selected load uses two weights. The book shows the single-weight option.'];
  if(id==='1:3'&&level===1&&step==='4')
    return ['Starting pose','The photo shows the setup. The return finishes with the other cheek down.'];
  return null;
}
// The idle illustration is the starting position. Save the breath and
// lifting instructions for the timed phases that go with them.
function startingCue(e,level,hands){
  const id=keyOf(e);
  if(e.n===2&&e.seq<3)return level===1?
    'Lie on your back, hands behind your head and ankles crossed in the air.':
    'Lie on your back with your legs straight up and your arms resting overhead on the floor.';
  if(e.n===3){
    const arms=id==='2:3'?'Rest your hands on the floor just above your head.':
      id==='1:3'&&level===1?'Bend your elbows to 90° and rest your hands beside your head.':
      'Rest your arms at your sides, palms up.';
    return 'Lie on your belly with your head turned to one side. '+arms;
  }
  if(e.n===6){
    const stance=['','Feet wide, toes turned out 45°.','Feet under your hips.','Feet together.'][e.seq];
    return stance+(e.seq===1?' Hold the weights in front, arms hanging straight down.':' Hold a weight at each side.');
  }
  switch(id){
    case '1:1':case '3:4':return 'Feet under hips. Arms down, one weight in each hand.';
    case '1:4':return level===1?'Lie on your back and hold the weight horizontally behind your head.':
      'Stand with the weight '+(level%2?'vertical':'horizontal')+' behind your head, elbows pointing up.';
    case '1:5':return 'Feet shoulder-width apart, toes out. '+(hands===2?'Hold a weight at each shoulder.':'Rest the weight under your chin.')+' Point your elbows forward.';
    case '2:1':return level<=2?'Lie on your back with the weights standing on end beside your hips.':
      'Lie on your back, arms out at shoulder height, one weight in each hand.';
    case '2:4':return level<4?'Bend forward with one hand on the support and the other on the weight.':
      'Bend forward, back parallel to the floor. Brace one hand on that knee and reach down to the weight with the other.';
    case '2:5':case '3:5':return 'Feet shoulder-width apart, toes out. Hold one weight at each side.';
    case '3:1':return 'Lie on your back with '+(hands===2?'a weight in each hand above your head, palms up.':'the weight on the floor above your head, one end in each hand.');
    case '3:2':return 'Lie flat on your back with legs extended and arms resting overhead on the floor.';
    default:return e.setup;
  }
}
export function guide(e,level,t,hands) {
  if(!t)return startingCue(e,level,hands);
  if(isTall(e)){
    const i=t.posePhaseIdx??t.phaseIdx;
    if(level===5)return fullCues[i];
    const height=['','to shoulder height','to eye level','above eye level with bent elbows','straight overhead'];
    if(i===1)return `Lift ${height[level]}.`;
    if(i>=2&&i<=4)return e.levels[level-1];
    if(i===5)return 'Lower without swinging the elbows back.';
    return fullCues[i];
  }
  if(e.prepSteps&&t.phaseIdx===0&&t.phaseProgress>=.5)return 'Curl to chin height and rotate your arms as you finish the inhale.';
  if(e.perArm&&t.kind==='out'&&t.rep===t.reps/2)
    return 'Exhale, uncurl your toes and relax. Switch to your right arm.';
  if(t.kind==='out')return releaseCue(e,level);
  const i=stepAt(e,t);
  if(keyOf(e)==='1:5'&&i===2)return 'Stand up immediately. Keep your chest lifted and elbows forward.';
  if(t.kind==='lower'&&i===e.steps.length-1)return returnCue(e,level);
  return stepCue(e,level,i,hands);
}

// Use the book's shoulder step for level 1 instead of the duplicated overhead
// image. Never rewrite a user's imported photos or sync state.
export function source(e,level,step) {
  if(isTall(e))return poseKey(step);
  const i=Number(step)-1;
  // These starts and finishes appear on the full page but are absent
  // from the single-variation thumbnails in the original private pack.
  const k=keyOf(e);
  if(level===1&&['1:2','2:2','1:3'].includes(k)&&(i===0||i===3))return k+':page:0@1a';
  if(k==='1:4'&&level===1)return k+':page:0@1'+'abcd'[i];
  if(k==='2:1'&&level<=2)return k+':page:0@'+(pressSteps[step]?step:'1'+'acdg'[i]);
  if(k==='1:4'&&i===1&&level===3)return photoKey(k,'step',1);
  if(k==='1:4'&&level===4&&i===2)return photoKey(k,'level',3);
  if(k==='2:1'&&level===3&&i===1)return k+':page:0@soft';
  // Rising Tower's squat shows the same overhead position at each depth.
  if(keyOf(e)==='3:5' && level<5 && i===5)return photoKey('2:5','level',level-1);
  if(levelPose(e,level,i))return photoKey(keyOf(e),'level',level-1);
  return photoKey(keyOf(e),'step',i);
}

export function diagram(e) {
  const steps=stepImages(e.images),levels=levelImages(e.images);
  const overhead=keyOf(e)==='3:5'?levelImages({kind:'risingTower'}):null;
  return key=>{
    const [, ,type,index]=key.split(':');
    if(type==='page')return key.endsWith('@1a')||key.endsWith('@1d')&&key.startsWith('1:4')||key.endsWith('@1g')?steps[0]:levels[0];
    if(overhead && key.startsWith('2:5:level:'))return overhead[Number(index)];
    return (type==='level'?levels:steps)[Number(index)] || steps[0];
  };
}

// Normalized viewports measured on the original private page scans.
// Only change the visible window. Never duplicate or edit a source photo.
const details={
  '1:2':{'1a':[.023,.682,.222,.181]},
  '2:2':{'1a':[.044,.641,.2,.176]},
  '1:3':{'1a':[.626,.226,.267,.067]},
  '1:4':{'1a':[.442,.509,.311,.081],'1b':[.442,.62,.318,.09],
    '1c':[.447,.737,.321,.092],'1d':[.45,.86,.32,.092]},
  '2:1':{'1a':[.302,.471,.309,.078],'1b':[.302,.58,.316,.084],
    '1c':[.303,.699,.318,.084],'1d':[.307,.814,.32,.089],
    '1e':[.635,.47,.311,.086],'1f':[.637,.579,.315,.081],'1g':[.646,.695,.318,.083],soft:[.047,.47,.233,.085]},
};
function detailImage(img,ref,detail){
  const [x,y,w,h]=details[ref.slice(0,3)][detail];
  const outer=document.createElement('div');
  outer.className='photo-detail';
  const ratio=img.naturalWidth*w/(img.naturalHeight*h);
  const frame=document.createElement('div');
  frame.style.cssText=`width:min(100%,${ratio*100}cqh);aspect-ratio:${ratio}`;
  img.style.cssText=`width:${100/w}%;height:auto;max-width:none;left:${-100*x/w}%;top:${-100*y/h}%`;
  frame.append(img);outer.append(frame);
  return outer;
}
export function picture(box, key, fallback, onLoad) {
  if(box.dataset.key===key)return;
  box.dataset.key=key;
  box.innerHTML=fallback(key);
  const current=()=>box.isConnected && key===box.dataset.key;
  const missing=()=>{if(current())onLoad?.(false);};
  const [ref,detail]=key.split('@');
  photoURL(ref).then(url=>{
    if(!current())return;
    if(!url)return missing();
    const img=new Image();
    img.alt='Exercise reference';
    img.onload=()=>{
      if(current()){box.replaceChildren(detail?detailImage(img,ref,detail):img);onLoad?.(true);}
    };
    img.onerror=missing;
    img.src=url;
  }).catch(missing);
}

// Only the disconnected build has the original concept sheets.
const columns = {'1':[0,0], '2':[0,1], '3':[0,2], '3b':[1,0], '3a':[1,1], '4':[1,2], '5':[0,0]};
export const hasStudio = e => isTall(e) && !!document.getElementById('studio-poses');
export const sceneHTML = (e,study=false) =>
  `<div class="studio"><div class="drawing"></div>${hasStudio(e)?'<div class="still" hidden><div class="strip" role="img"></div></div>':''}
    ${(study&&isTall(e))||(!isTall(e)&&hasModel())?`<canvas aria-label="${esc(e.name)} in 3D" role="img" hidden></canvas>`:''}</div>`;

export function showStill(box, step) {
  const still=box.querySelector('.still');
  if(!still)return;
  still.hidden=!step;
  if(!step||still.dataset.step===step)return;
  const strip=still.firstElementChild;
  if(!strip.children.length)strip.append(document.getElementById('studio-poses').content.cloneNode(true));
  const [sheet,col]=columns[step];
  for(const img of strip.children)img.hidden=img!==strip.children[sheet];
  strip.style.setProperty('--column',col);
  strip.setAttribute('aria-label','Standing Tall studio study, step '+step);
  still.dataset.step=step;
}

export function mountStage(box,e) {
  const fallback=diagram(e);
  const staticBox=box.querySelector('.drawing');
  const tag=box.parentElement.querySelector('.scene-tag');
  let last='', showing=false, current, disposed=false, model, failed=false,ready=false;
  const canvas=box.querySelector('canvas');
  const reduced=canvas&&matchMedia('(prefers-reduced-motion: reduce)');
  const player=isTall(e)&&hasClips()?followPlayer(box.querySelector('.studio'),show=>{
    showing=show;
    if(!disposed) paint();
  }):null;
  function paint() {
    const {level,t,mode,pose,seconds}=current;
    const still=!showing&&mode==='idle'&&hasStudio(e);
    // In stills mode the lower levels show the target throughout the
    // lift, so even a fast rep leaves time to see the stopping point.
    const step=showing&&canvas?studyStep(e,level,seconds,pose.step):
      !showing&&isTall(e)&&level<5&&t?.phaseIdx===1?peak(level):pose.step;
    const key=source(e,level,step);
    const stamp=showing?'video/'+level+'/'+(t?step:'setup'):still?'setup':key;
    if(last===stamp)return;
    last=stamp;
    showStill(box,still?'1':null);
    staticBox.hidden=still||showing;
    if(showing || still){
      tag.textContent=t?'Step '+step:'';
      staticBox.removeAttribute('data-key');
      return;
    }
    const caption='Step '+step;
    tag.textContent=caption;
    picture(staticBox,key,fallback,loaded=>{
      if(last===stamp)tag.textContent=(loaded?'Book · ':'')+caption;
    });
  }
  function switchModel(){
    if(disposed||!canvas||!current)return;
    if(!reduced.matches&&!failed){
      model??=modelPlayer(canvas,ok=>{
        ready=ok;failed=!ok;
        switchModel();
      });
      const {level,t,seconds,hands}=current;
      model.update(e,level,seconds,{rep:t?.rep,reps:t?.reps,hands});
    }
    showing=ready&&!reduced.matches;
    canvas.hidden=!showing;
    paint();
  }
  reduced?.addEventListener('change',switchModel);
  return {
    get hands(){return current?.hands;},
    update(level,t,mode,hands=current?.hands) {
      const pose=frameAt(e,level,t);
      const seconds=repSeconds(e)*(t?.repProgress||0);
      current={level,t,mode,pose,seconds,hands};
      player?.update(level,pose,mode==='running' && !t?.done);
      if(canvas)switchModel();else paint();
    },
    dispose(){disposed=true;last='';reduced?.removeEventListener('change',switchModel);player?.dispose();model?.dispose();},
  };
}
