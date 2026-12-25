// One read-only view of the exercise data, shared by Learn and Today.
import { key as keyOf } from '../data/exercises.js';
import { stepImages, levelImages } from '../figure.js';
import { photoKey, photoURL } from '../photos.js';
import { isTall, peak, sample, poseKey, workoutPosition, fullCues } from '../motion/standing.js';
import { hasClips } from '../motion/clips.js';
import { followPlayer } from '../motion/follow.js';
import { esc } from '../ui.js';

export function stepAt(e,t) {
  const m=t && e.stepOf ? e.stepOf[t.phaseIdx] : 0;
  return Array.isArray(m) ? m[Math.min(m.length-1,Math.floor(t.phaseProgress*m.length))] : m??0;
}
export function frameAt(e,level,t) {
  if(!isTall(e))return {step:String(stepAt(e,t)+1)};
  const position=workoutPosition(level,t);
  return {...position,step:sample(level,position.time).step};
}

export function guide(e,level,t) {
  if(!t)return isTall(e)?'Feet under hips. Arms down, one weight in each hand.':e.setup;
  if(isTall(e)){
    if(level===5)return fullCues[t.phaseIdx];
    const height=['','to shoulder height','to eye level','above eye level with bent elbows','straight overhead'];
    if(t.phaseIdx===1)return `Lift ${height[level]}.`;
    if(t.phaseIdx>=2&&t.phaseIdx<=4)return e.levels[level-1];
    if(t.phaseIdx===5)return 'Lower without swinging the elbows back.';
    return fullCues[t.phaseIdx];
  }
  const i=stepAt(e,t);
  return level<5 && e.levelSteps.includes(i)?e.levels[level-1]:e.steps[i];
}

// Use the book's shoulder step for level 1 instead of the duplicated overhead
// image. Never rewrite a user's imported photos or sync state.
export function source(e,level,step) {
  if(isTall(e))return poseKey(step);
  const i=Number(step)-1;
  if(level<5 && e.levelSteps.includes(i))return photoKey(keyOf(e),'level',level-1);
  return photoKey(keyOf(e),'step',i);
}

export function diagram(e) {
  const steps=stepImages(e.images),levels=levelImages(e.images);
  return key=>{
    const [, ,type,index]=key.split(':');
    return (type==='level'?levels:steps)[Number(index)] || steps[0];
  };
}
export function picture(box, key, fallback, onLoad) {
  if(box.dataset.key===key)return;
  box.dataset.key=key;
  box.innerHTML=fallback(key);
  const current=()=>box.isConnected && key===box.dataset.key;
  const missing=()=>{if(current())onLoad?.(false);};
  photoURL(key).then(url=>{
    if(!current())return;
    if(!url)return missing();
    const img=new Image();
    img.alt='Exercise reference';
    img.onload=()=>{
      if(current()){box.replaceChildren(img);onLoad?.(true);}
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
    ${study&&isTall(e)?`<canvas aria-label="${esc(e.name)} in 3D" role="img" hidden></canvas>`:''}</div>`;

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
  const tag=box.querySelector('.scene-tag');
  let last='', showing=false, current, disposed=false;
  const player=isTall(e)&&hasClips()?followPlayer(box.querySelector('.studio'),show=>{
    showing=show;
    if(!disposed) paint();
  }):null;
  function paint() {
    const {level,t,mode,pose}=current;
    const still=!showing&&mode==='idle'&&hasStudio(e);
    // In stills mode the lower levels show the target throughout the
    // lift, so even a fast rep leaves time to see the stopping point.
    const step=!showing&&isTall(e)&&level<5&&t?.phaseIdx===1?peak(level):pose.step;
    const key=source(e,level,step);
    const stamp=showing?'video/'+level+'/'+(t?step:'setup'):still?'setup':key;
    if(last===stamp)return;
    last=stamp;
    showStill(box,still?'1':null);
    staticBox.hidden=still||showing;
    if(showing || still){
      tag.textContent=t?'Step '+step:'Starting position';
      staticBox.removeAttribute('data-key');
      return;
    }
    tag.textContent='Step '+step;
    picture(staticBox,key,fallback,loaded=>{
      if(last===stamp)tag.textContent=(loaded?'Book · ':'')+'Step '+step;
    });
  }
  return {
    update(level,t,mode) {
      const pose=frameAt(e,level,t);
      current={level,t,mode,pose};
      player?.update(level,pose,mode==='running' && !t?.done);
      paint();
    },
    dispose(){disposed=true;last='';player?.dispose();},
  };
}
