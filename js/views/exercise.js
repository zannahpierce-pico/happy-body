// Learn owns an independent playhead. Only the explicit Use button writes.
import { store } from '../store.js';
import { session } from '../session.js';
import { key as keyOf, repSeconds } from '../data/exercises.js';
import { loadLabel, repsLabel } from '../program.js';
import { pageKey, photoURL } from '../photos.js';
import { sheet, esc, on, $, $$, toast } from '../ui.js';
import { TempoTimer } from '../timer.js';
import { routes, peak, markers, sample, isTall, cue, labels } from '../motion/standing.js';
import { sync } from '../sync.js';
import { hasClips, clipSource } from '../motion/clips.js';
import { picture, sceneHTML, source, frameAt, hasStudio, showStill } from './learn.js';

// These are visual comparisons with figure 8.1, not instructions to imitate
// the generated studies. A photo cannot establish the intervening motion.
const differences={
  1:'The studio pose shows the stance before the toes curl up.',
  2:'The book shows the elbows farther from the ribs.',
  '3b':'The weights are farther apart in the studio image.',
  '3a':'For the stopping height, use 3a in the book. The studio image is higher.',
  3:'The studio image leaves out the toe curl.',
  4:'The studio image lifts the forefeet too high and barely shows the wrist tip.',
  5:'This is the finish. Watch the elbow path as you lower.',
};

function buttons(items,attr) {
  return items.map(([v,text])=>`<button data-${attr}="${v}" aria-pressed="false">${esc(text)}</button>`).join('');
}
function choose(root,attr,value) {
  for(const b of $$('[data-'+attr+']',root))b.setAttribute('aria-pressed',String(b.dataset[attr]===String(value)));
}
function genericMarkers(e) {
  let t=0;
  const m={};
  e.phases.forEach(([,seconds],i)=>{
    const steps=[e.stepOf[i]].flat();
    steps.forEach((index,j)=>{m[index+1]??=t+seconds*j/steps.length;});
    t+=seconds;
  });
  return m;
}

export function openExercise(e) {
  const k=keyOf(e), tall=isTall(e);
  const current=session.following && session.exercise===e;
  if(session.following || session.clock==='running')session.pauseClock();
  const paused=session.following;
  const s=session.settingsFor(e);
  const timer=new TempoTimer({phases:e.phases});
  let level=s.levels[k]||5;
  const initial=current?frameAt(e,level,session.mode==='paused'?session.tstate:null):null;
  let step=initial?.step || (tall?peak(level):'1');
  let angle=31,focus='body',page=false,time=0,playing=false,speed=.5,raf,last,model;
  const studio=hasStudio(e);
  const stillMode=studio?'studio':'book';
  const film=tall?document.createElement('video'):null;
  let side=false;
  // Only the self-contained studio build includes the experimental viewer.
  const modes=[['studio','Stills'],['motion','3D draft']];
  if(hasClips())modes.unshift(['film','Motion']);
  const preferFilm=()=>film&&hasClips()&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view=preferFilm()?'film':stillMode, fromStart=!current, loop=false;
  const path=()=>tall?routes[level]:e.steps.map((_,i)=>String(i+1));
  const partial=()=>tall&&level<5;
  const max=()=>partial()?1:repSeconds(e);
  const times=()=>tall?markers(level):genericMarkers(e);
  const prevFocus=document.activeElement;
  const sh=sheet(`
    <div class="sheet-head">
      <div><span class="eyebrow">Learn · Sequence ${e.seq} / Exercise ${e.n}</span>
        <h2>${esc(e.name)}</h2>
        <div class="muted small">${esc(loadLabel(e,s))} · ${esc(repsLabel(e,s))}${paused?' · Workout paused':''}</div>
      </div>
      <button class="close" data-close aria-label="Close">×</button>
    </div>
    <div class="study">
      <div class="visual">
        <div class="tools">
          ${studio?`<div class="choices" aria-label="Demonstration" role="group">${buttons(modes,'view')}</div>`:''}
          <button class="book-toggle" data-book aria-pressed="false" hidden>Book page</button>
        </div>
        <p class="small muted" data-no-media hidden></p>
        <div class="pair" data-focus="body">
          <div class="pane demonstration"><div class="frame-label"><b data-model-label></b><span data-model-step></span></div>
            ${studio?sceneHTML(e,true):'<div class="studio"></div>'}
          </div>
          <div class="pane reference" hidden>
            <div class="frame-label"><span data-source>Book</span><span data-book-step></span></div>
            <div class="book-window"><div class="crop"></div>
              <div class="book-page" tabindex="0" role="button" aria-label="Zoom book page" aria-pressed="false" hidden><img alt="Book page for ${esc(e.name)}"></div>
            </div>
          </div>
        </div>
        ${film?`<div class="choices film-angles" aria-label="Rendered camera angle" role="group">${buttons([['main','Three-quarter'],['side','Side']],'camera')}</div>`:''}
        ${tall?'<p class="comparison-note" data-comparison></p>':''}
        ${tall?`<div class="choices focus" aria-label="Compare the same area" role="group">${buttons([['body','Full body'],['upper','Upper body'],['feet','Feet']],'focus')}</div>`:''}
        ${studio?`<div class="choices angles" aria-label="Camera angle" role="group" hidden>${buttons([[0,'Front'],[31,'Angle'],[84,'Side']],'angle')}</div>`:''}
        <div class="scrub">
          <button data-play>Play</button>
          <input data-scrub type="range" min="0" step="any" aria-label="Preview position">
          <button data-speed aria-label="Change preview speed">0.5×</button>
        </div>
        <div class="play-status small muted"><span data-position></span>
          <button data-loop aria-pressed="false">Loop</button><button data-replay>From start</button></div>
      </div>
      <div class="study-info">
        <div class="row"><h3>Compare levels</h3><span class="small muted" data-saved></span></div>
        <div class="choices" role="group" aria-label="Preview level">${buttons([1,2,3,4,5].map(n=>[n,n]),'level')}</div>
        <div class="row"><h3>Steps</h3><span class="small muted" data-variation></span></div>
        <div class="choices steps-select" data-steps role="group" aria-label="Select step"></div>
        <div class="instruction" aria-live="polite">
          <h3 data-title></h3><p data-cue></p><p class="small muted" data-extra></p>
        </div>
        <button class="btn blue block" data-use></button>
        ${paused?'<button class="btn block" data-close>Back to paused workout</button>':''}
        <details class="reference-notes"><summary>Setup & full instructions</summary>
          <p>${esc(e.setup)}</p><ol>${e.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>
          <h3>Full tempo · ${repSeconds(e)} seconds</h3>
          <div class="tempo-chips">${e.phases.map(([name,d])=>`<span class="chip">${esc(name)} <b>${d}s</b></span>`).join('')}</div>
          <p>${esc(e.why)}</p></details>
      </div>
    </div>`,{onClose:()=>{
      stop();unsubscribe();model?.dispose();resize.disconnect();
      if(film){
        film.onerror=film.onloadedmetadata=null;
        film.removeAttribute('src');
        film.load();
      }
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('hashchange',sh.close);
      (prevFocus?.isConnected?prevFocus:$('.learn-link'))?.focus({preventScroll:true});
    }});
  const root=sh.el, get=sel=>$(sel,root);
  root.classList.add('learn');
  root.setAttribute('aria-label','Learn '+e.name);
  const pair=get('.pair'), book=get('.book-page'), crop=get('.crop'), toggle=get('[data-book]');
  const slider=get('[data-scrub]');
  const canvas=get('canvas');
  const stage=get('.studio');
  if(film&&!studio)get('.tools').prepend(get('.film-angles'));
  function showReference(loaded){
    get('.reference').hidden=!loaded&&!page;
    const hint=get('[data-no-media]');
    const missing=view==='book'&&!loaded&&!page;
    hint.hidden=!missing;
    if(missing)hint.textContent=sync.user
      ?'Book photos are unavailable. Check library sync in Settings.'
      :'Sign in from Settings to see the private exercise library.';
    for(const selector of ['.scrub','.play-status'])get(selector).hidden=missing;
  }
  // Media time drives both the scrubber and the matching reference. Never
  // advance the book while the browser is buffering or seeking a frame.
  function positionFilm(){
    if(view!=='film'||!film.readyState)return;
    const seconds=film.duration*time/max();
    film.currentTime=Math.min(seconds,film.duration-.001);
  }
  function unavailable(){
    if(!root.isConnected)return;
    if(studio)get('[data-view=film]').disabled=true;
    if(view!=='film')return;
    stop();view=stillMode;refresh();paint();
    toast('Video unavailable. You can still review each pose.');
  }
  if(film){
    film.muted=true;
    film.playsInline=true;
    film.preload='auto';
    film.setAttribute('aria-label','Standing Tall movement study');
    film.onloadedmetadata=positionFilm;
    film.onerror=unavailable;
    stage.append(film);
  }
  const hide=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('hashchange',sh.close);
  get('.close').focus({preventScroll:true});
  function updateSave(){
    const saved=store.settings.levels[k]||5;
    get('[data-saved]').textContent='Saved · '+saved;
    const b=get('[data-use]');
    b.disabled=level===saved;
    b.textContent=b.disabled?'Level '+level+' saved':'Use level '+level+(current?' next set':'');
  }
  function refresh(){
    get('[data-steps]').innerHTML=buttons(path().map(n=>[n,n]),'pose');
    choose(root,'level',level);
    if(view==='book')pair.dataset.focus=focus='body';
    choose(root,'focus',focus);
    choose(root,'angle',angle);
    choose(root,'view',view);
    get('.demonstration').hidden=view==='book';
    get('[data-model-label]').textContent=({film:'Motion',studio:'Studio',motion:'3D draft'})[view]||'';
    if(studio){
      get('.angles').hidden=view!=='motion';
      canvas.hidden=view!=='motion';
      get('.drawing').hidden=true;
    }
    if(tall){
      get('.focus').hidden=view==='book';
      get('[data-comparison]').hidden=view==='book';
      stage.classList.toggle('motion',view==='motion');
      stage.classList.toggle('film',view==='film');
      film.hidden=view!=='film';
      get('.film-angles').hidden=view!=='film';
      choose(root,'camera',side?'side':'main');
      const clip=level+(side?5:0);
      if(view==='film'&&film.dataset.clip!==String(clip)){
        film.dataset.clip=String(clip);
        film.src=clipSource(level,side);
        film.load();
      }
    }
    get('[data-variation]').textContent=partial()?'Untimed study':tall?'Full movement':'Level '+level;
    slider.max=max();
    updateSave();
  }
  let previous='';
  function paint(){
    const state=partial()?null:timer.compute(time*1000);
    if(view==='motion')model?.update(level,time,angle,focus);
    if(view==='film'&&!playing)positionFilm();
    slider.value=time;
    const pos=partial()?'Untimed · '+Math.round(time*100)+'%':
      (time>=max()?'Finish':state.label)+' · '+time.toFixed(1)+' / '+max()+' s';
    get('[data-position]').textContent=pos;
    slider.setAttribute('aria-valuetext',pos);
    const signature=view+'/'+level+'/'+step;
    if(previous===signature)return;
    previous=signature;
    const key=source(e,level,step);
    choose(root,'pose',step);
    pair.dataset.pose=step;
    showStill(stage,view==='studio'?step:null);
    get('[data-model-step]').textContent='Step '+step;
    get('[data-book-step]').textContent='Step '+step;
    // A failed video can switch to the same pose without reloading its image.
    if(crop.dataset.key===key)showReference(!!$('img',crop));
    picture(crop,key,()=>'',showReference);
    if(page&&book.classList.contains('zoom'))centerBook();
    const isVariant=!tall&&key.includes(':level:');
    get('[data-title]').textContent=tall?labels[step]:'Step '+step+' of '+path().length;
    get('[data-cue]').textContent=tall?cue(step,level):isVariant?e.levels[level-1]:e.steps[Number(step)-1];
    if(tall)get('[data-comparison]').textContent=view==='studio'?differences[step]:
      view==='film'?'Motion study. Use the book to check your form.':
      view==='motion'?'Approximate motion. Check the pose against the book.':'Use the book to check the pose.';
    get('[data-extra]').textContent=tall
      ? (partial()?'The book gives the steps without a separate tempo for this level. Follow the 11-second workout timer at your own pace during the lift and return.':'Figure 8.1 · 11 seconds per rep.')
      : isVariant?'Level '+level+' variation. Other steps show the full sequence.':e.levels[level-1];
  }
  function seek(t,explicit){
    time=Math.max(0,Math.min(max(),t));
    step=explicit||(tall?sample(level,time).step:frameAt(e,level,timer.compute(time*1000)).step);
    paint();
  }
  function stop(){
    cancelAnimationFrame(raf);playing=false;
    film?.pause();
    get('[data-play]').textContent='Play';
  }
  function tick(now){
    if(!playing)return;
    let next=time+Math.max(0,now-last)*speed/(partial()?5500:1000);
    if(view==='film'){
      next=film.ended?max():film.readyState && !film.seeking?max()*film.currentTime/film.duration:time;
    }
    last=now;seek(next);
    if(time>=max()){
      if(!loop)return stop();
      if(view==='film')return preview(true);
      seek(next%max());
    }
    raf=requestAnimationFrame(tick);
  }
  function preview(restart){
    if(page)setPage(false);else stop();
    if(restart||fromStart||time>=max())seek(0);
    fromStart=false;
    playing=true;last=performance.now();get('[data-play]').textContent='Pause';
    if(view==='film'){
      film.playbackRate=speed;
      film.play().catch(err=>{if(err.name!=='AbortError')unavailable();});
    }
    raf=requestAnimationFrame(tick);
  }
  function setPage(open){
    stop();page=open;
    toggle.setAttribute('aria-pressed',String(open));
    toggle.textContent=open?'Match step':'Book page';
    book.hidden=!open;crop.hidden=open;
    showReference(!!$('img',crop));
    get('[data-source]').textContent=open?'Page':'Book';
    book.classList.remove('zoom');book.setAttribute('aria-pressed','false');
    book.scrollTo(0,0);
  }
  function centerBook(x=.5,y=.5){
    const img=$('img',book);
    if(tall){
      x=({1:.083,2:.245,3:.416,4:.581,5:.75,'3a':.325,'3b':.511})[step];
      const bottom=step==='3a'||step==='3b';
      y=(bottom?{body:.70,upper:.624,feet:.85}:{body:.26,upper:.194,feet:.395})[focus];
      const scale=(bottom?1.68:2.03)*({body:1,upper:1.57,feet:2.8})[focus];
      book.style.setProperty('--zoom',Math.max(book.clientWidth*2,book.clientHeight*scale)+'px');
    }
    book.scrollTo(x*img.clientWidth-book.clientWidth/2,y*img.clientHeight-book.clientHeight/2);
  }
  const resize=new ResizeObserver(()=>{if(tall&&page&&book.classList.contains('zoom'))centerBook();});
  resize.observe(book);
  async function loadPage(){
    const url=await photoURL(pageKey(k));
    if(!url||!root.isConnected)return;
    const img=$('img',book);
    img.onload=()=>{toggle.hidden=false;};
    img.src=url;
  }
  loadPage().catch(()=>{});
  const unsubscribe=store.subscribe(what=>{
    if(what!=='videos'||studio)return;
    stop();
    setPage(false);
    toggle.hidden=true;
    $('img',book).removeAttribute('src');
    crop.removeAttribute('data-key');
    previous='';
    if(film){
      delete film.dataset.clip;
      film.removeAttribute('src');
      film.load();
    }
    view=preferFilm()?'film':stillMode;
    refresh();paint();
    loadPage().catch(()=>{});
  });
  toggle.onclick=()=>setPage(!page);
  let drag=null,moved=false;
  book.onpointerdown=ev=>{
    moved=false;
    if(ev.pointerType==='mouse'&&book.classList.contains('zoom')){
      drag=[ev.clientX,ev.clientY,book.scrollLeft,book.scrollTop];book.setPointerCapture(ev.pointerId);
    }
  };
  book.onpointermove=ev=>{
    if(!drag)return;
    const dx=drag[0]-ev.clientX,dy=drag[1]-ev.clientY;
    if(Math.abs(dx)+Math.abs(dy)>4)moved=true;
    if(moved)book.scrollTo(drag[2]+dx,drag[3]+dy);
  };
  book.onlostpointercapture=()=>{drag=null;};
  book.onclick=ev=>{
    if(moved){moved=false;return;}
    const r=$('img',book).getBoundingClientRect();
    const zoom=book.classList.toggle('zoom');
    book.setAttribute('aria-pressed',String(zoom));
    if(zoom)centerBook((ev.clientX-r.left)/r.width,(ev.clientY-r.top)/r.height);
    else book.scrollTo(0,0);
  };
  book.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();book.click();}};
  function revealPair(){
    if(pair.getBoundingClientRect().top<root.getBoundingClientRect().top)pair.scrollIntoView({block:'start'});
  }
  on(root,'click','[data-level]',(_,b)=>{
    stop();fromStart=true;level=Number(b.dataset.level);refresh();
    const next=tall?peak(level):String((e.levelSteps[0]??0)+1);
    seek(times()[next]??0,next);
    revealPair();
  });
  function selectPose(n){stop();fromStart=false;seek(times()[n]??0,n);revealPair();}
  on(root,'click','[data-pose]',(_,b)=>selectPose(b.dataset.pose));
  if(studio)on(root,'click','[data-view]',async (_,b)=>{
    if(view===b.dataset.view)return;
    stop();view=b.dataset.view;
    if(view==='motion'&&!model){
      const {player}=await import('../motion/render.js');
      if(!root.isConnected||view!=='motion')return;
      model=player(canvas,()=>{
        if(!root.isConnected)return;
        view=stillMode;stop();refresh();paint();
        get('[data-view="motion"]').disabled=true;
        toast('3D preview unavailable. You can still review each pose.');
      });
    }
    refresh();paint();
  });
  on(root,'click','[data-focus]',(_,b)=>{
    focus=b.dataset.focus;pair.dataset.focus=focus;choose(root,'focus',focus);paint();
    if(page&&book.classList.contains('zoom'))centerBook();
    revealPair();
  });
  on(root,'click','[data-angle]',(_,b)=>{angle=Number(b.dataset.angle);choose(root,'angle',angle);paint();});
  on(root,'click','[data-camera]',(_,b)=>{
    const next=b.dataset.camera==='side';
    if(next===side)return;
    stop();side=next;refresh();paint();
  });
  get('[data-use]').onclick=async()=>{
    const prev=store.settings.levels[k]||5;
    const chosen=level;
    get('[data-use]').disabled=true;
    try {await store.setSettings({levels:{[k]:chosen}},{type:'level',key:k,from:prev,to:chosen});}
    catch (err) {updateSave();toast('Could not save the level.',{error:true});return;}
    updateSave();
    toast('Level '+chosen+(current?' saved for the next set':' saved'));
  };
  get('[data-play]').onclick=()=>playing?stop():preview(false);
  get('[data-replay]').onclick=()=>preview(true);
  get('[data-loop]').onclick=ev=>{loop=!loop;ev.currentTarget.setAttribute('aria-pressed',String(loop));};
  get('[data-speed]').onclick=ev=>{
    speed=speed===1 ? .25 : speed*2;
    if(view==='film')film.playbackRate=speed;
    ev.currentTarget.textContent=speed+'×';
    ev.currentTarget.setAttribute('aria-label',`Preview speed ${speed} times. Change speed`);
  };
  slider.oninput=()=>{stop();fromStart=false;seek(Number(slider.value));};
  root.onkeydown=ev=>{
    if(ev.target===slider||book.contains(ev.target)||!['ArrowLeft','ArrowRight'].includes(ev.key))return;
    const next=path()[path().indexOf(step)+(ev.key==='ArrowLeft'?-1:1)];
    if(next){ev.preventDefault();selectPose(next);}
  };
  refresh();
  seek(initial?.time??(current&&session.mode==='paused'?session.tstate.repProgress*max():times()[step]??0),step);
  return sh;
}
