// Today keeps the model mounted between ready, running, paused and review.
import { store } from '../store.js';
import { session } from '../session.js';
import { byKey, sequence, key as keyOf } from '../data/exercises.js';
import { phaseById, loadLabel, loadFor, repsFor, repsLabel, repSide, kitFor, fmtW } from '../program.js';
import { heroImage } from '../figure.js';
import { mountStage, sceneHTML, guide, levelGoal } from './learn.js';
import { photoKey, photoURL } from '../photos.js';
import { esc, on, $, $$, fmtTime, confirmSheet, toast, ICONS } from '../ui.js';
import { openExercise } from './exercise.js';

const RING_R = 128;
const RING_C = Math.round(2 * Math.PI * RING_R * 100) / 100;
const CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

// Which sequence sections the person has opened or closed by hand this visit.
const toggled = new Map();

// Keep the scene connected while replacing the rest of the card. Detaching
// an inline video even briefly can pause playback when the clock redraws.
function patchAround(node,next) {
  const parent=node.parentElement;
  const source=next.parentElement;
  parent.className=source.className;
  while(node.previousSibling)node.previousSibling.remove();
  while(node.nextSibling)node.nextSibling.remove();
  while(next.previousSibling)node.before(source.firstChild);
  while(next.nextSibling)node.after(source.lastChild);
}

export function render(main) {
  let unsubs = [];
  let stage, lastMode;
  const draw = () => {
    const e=session.exercise;
    const mode=session.mode;
    const box=main.querySelector('[data-scene]');
    const key=box?.dataset.scene;
    const focused=session.following;
    const reuse=box && e && key===keyOf(e) && stage;
    const next=document.createElement('template');
    next.innerHTML=view();
    const target=next.content.querySelector('[data-scene]');
    if(target && reuse) {
      // Keep the live step label attached to the same player.
      target.parentElement.querySelector('.scene-tag').replaceWith(box.parentElement.querySelector('.scene-tag'));
      patchAround(box,target);
      patchAround(box.parentElement,target.parentElement);
    } else {
      stage?.dispose();
      main.replaceChildren(next.content);
      stage=target?mountStage(target,e):null;
    }
    if(stage){
      const settings=session.settingsFor(e);
      const level=settings.levels[keyOf(e)]||5;
      const hands=loadFor(e,settings)?.hands;
      stage.update(level,['running','paused'].includes(mode)?session.tstate:null,mode,hands);
    }
    if(focused && lastMode==='idle')window.scrollTo(0,0);
    lastMode=mode;
    afterDraw(main);
  };
  draw();
  // A private pack can arrive after this screen has mounted.
  unsubs.push(store.subscribe(what => {
    if (what === 'videos') { stage?.dispose(); stage = null; draw(); }
  }));
  unsubs.push(session.subscribe((what, data) => { if (what === 'state') draw(); else if (what === 'tick') tick(main, data, stage); }));
  on(main, 'click', '[data-act]', (ev, btn) => act(btn.dataset.act, btn));
  on(main, 'click', '[data-ex]', (ev, el) => { if (ev.target.closest('[data-act]')) return; openExercise(byKey[el.dataset.ex]); });
  on(main, 'click', '[data-seq]', (ev, btn) => {
    const seq = Number(btn.dataset.seq);
    toggled.set(seq, !isOpen(seq));
    draw();
  });
  return () => { stage?.dispose(); for (const u of unsubs) u(); };
}

async function act(a) {
  try {
    switch (a) {
      case 'start': return session.start();
      case 'clock-only': return session.startClock();
      case 'end': {
        session.pause();
        if(await confirmSheet({title:'End this workout?',body:'Keep logged exercises and stop this timer. You can continue later.',okLabel:'End workout'}))await session.finishClock();
        return;
      }
      case 'pause': return session.pause();
      case 'resume': return session.resume();
      case 'reset': return session.reset();
      case 'restart-rep': return session.restartRep();
      case 'skip-ready': return session.skipReady();
      case 'done': return session.done();
      case 'skip': {
        session.pause();
        if (await confirmSheet({ title: 'Skip this exercise?', body: 'It is logged as skipped so the round still counts. You can undo it.', okLabel: 'Skip' })) await session.skip();
        return;
      }
      case 'undo': {
        if (await confirmSheet({ title: 'Undo last exercise?', body: 'Removes the most recent entry for today.', okLabel: 'Undo' })) { await session.undo(); toast('Undone'); }
        return;
      }
      case 'relax': return session.startRelax();
      case 'relax-done': return session.finishRelax();
      case 'relax-skip': return session.finishRelax();
      default: return null;
    }
  } catch (e) { toast(e.message || 'Something went wrong', { error: true }); }
}

function isOpen(seq) {
  if (toggled.has(seq)) return toggled.get(seq);
  const cur = session.position.current;
  return !!cur && cur.seq === seq;
}

function view() {
  const pos = session.position;
  const mode = session.mode;
  const parts = [];

  if (mode === 'complete') {
    parts.push(completeCard(), dayRecap());
  } else if (mode === 'relaxWait' || mode === 'relax') {
    parts.push(relaxCard(mode));
  } else {
    parts.push(timerPanel(pos, mode));
    if (mode === 'idle') {
      parts.push(kitLine(),sequences(pos));
    }
  }

  if (session.entries.length && mode !== 'complete' && !session.following) {
    parts.push(`<div class="btn-row quiet"><button class="btn ghost sm" data-act="undo">Undo last</button></div>`);
  }
  return `<div class="stack today-stack">${parts.join('')}</div>`;
}

// Before the day starts: the dumbbells (and bench) the whole day needs.
function kitLine() {
  const s = store.settings;
  const kit = kitFor(s.phase, s);
  const parts = kit.items.map((d) => `<span><b>${d.n} × ${fmtW(d.lb)} lb${d.plate ? ' plate' : ''}</b>${d.or ? ` or two of the ${fmtW(d.or)} lb` : ''}</span>`);
  const missing=phaseById(s.phase).plan.flatMap(([seq])=>sequence(seq)).filter(e=>loadFor(e,s)?.lb===null);
  if(missing.length)parts.push(`<span class="missing">No matching weight for ${missing.map(e=>esc(e.name)).join(', ')}.</span>`);
  if (kit.bench) parts.push('<span><b>a bench or chair</b> for the squats</span>');
  if (!parts.length) return '';
  return `<details class="kit-list" ${session.entries.length?'':'open'}><summary>Equipment for today</summary><div class="kit">${parts.join('')}</div></details>`;
}

function doneThisRound(pos) {
  const cur = pos.current;
  const entries = session.entries;
  const map = new Map();
  for (let i = 0; i < pos.index; i++) {
    const sl = pos.slots[i];
    if (sl.seq === cur.seq && sl.round === cur.round) map.set(sl.key, entries[i]);
  }
  return map;
}

function timerPanel(pos, mode) {
  const e=byKey[pos.current.key], k=keyOf(e);
  const s=session.settingsFor(e), level=s.levels[k]||5;
  const reps=repsFor(e,s);
  const ready=mode==='ready'||mode==='ready-paused';
  const active=ready||mode==='running'||mode==='paused';
  const paused=mode==='ready-paused'||mode==='paused';
  const t=active ? session.tstate : null;
  const phases=session.timer?.phases || e.phases;
  const next=pos.slots[pos.index+1];
  const follow=next?byKey[next.key]:null;
  const meta=esc(loadLabel(e,s));
  const hands=loadFor(e,s)?.hands;
  const preview=`<button class="learn-link" data-ex="${k}">${active?'Review':'Preview movement'} ↗</button>`;
  const visual=sceneHTML(e);
  const act=(a,text,extra='')=>`<button class="btn ${extra}" data-act="${a}">${text}</button>`;
  const primary=active?(paused?act('resume','Resume','brass big'):act('pause','Pause','primary big')):
    act('start',session.entries.length||session.clock==='running'||session.clock==='paused'?'Continue workout':'Start workout','primary big');
  const more=active?
    `${paused&&!ready?act('restart-rep','Restart rep'):''}${ready?'':act('done','Mark done')}${act('skip','Skip')}${paused?act('end','End workout'):''}`:
    `<details><summary>More options</summary><div class="manual">${act('done','Done without timer')}${act('skip','Skip')}${session.clock==='off'?act('clock-only','Clock only'):''}</div></details>`;
  return `<section class="timer movement ${active?'compact':''}" data-timer="${k}">
    <div class="head"><div>
      <div class="eyebrow">Exercise ${e.n} of 6 · Level ${level}</div>
      <h1 class="ex-name">${esc(e.name)}</h1>
    </div>${preview}</div>
    <div class="ex-meta"><span>${meta}${active?'':` · ${esc(repsLabel(e,s))}`}</span><span class="scene-tag"></span></div>
    <button class="scene" data-scene="${k}" data-ex="${k}" aria-label="Review ${esc(e.name)}">
      ${visual}
    </button>
    ${active?`<div class="live" data-phase-display>
      <div><div class="live-meta" data-rep>${ready?esc(repsLabel(e,s)):repLine(e,t,reps)}</div>
      <h2 data-phase aria-live="polite">${ready?'Get ready':esc(t?.label)}</h2></div>
      <div class="display"><span data-count>${t?.remaining??0}</span><small>s</small></div>
    </div>
    <div class="live-track" data-track>${(ready?[['Ready',1]]:phases).map(([,sec],i)=>`<i style="flex:${sec};--p:${!t||i>t.phaseIdx?0:i<t.phaseIdx?100:100*t.phaseProgress}%"></i>`).join('')}</div>
    <div class="live-note" data-cue>${esc(guide(e,level,ready?null:t,hands))}</div>`:
    `<div class="brief"><b>Start</b> ${esc(guide(e,level,null,hands))}</div>
     <div class="brief"><b>Level ${level} goal</b> ${esc(levelGoal(e,level,hands))}</div>`}
    <div class="actions-main">${primary}${ready?act('skip-ready','Start now','big'):''}</div>
    <div class="more">${more}</div>
    ${active && follow?`<div class="up-next" data-next ${!ready&&t?.rep===reps?'':'hidden'}>Next · <b>${esc(follow.name)}</b> · ${esc(loadLabel(follow,store.settings))}</div>`:''}
  </section>`;
}

function ring(kind, inner, progress, seconds = 2) {
  const off = Math.round(RING_C * (1 - progress) * 100) / 100;
  return `<div class="ring ${kind}" data-ring style="--dur:${seconds}s">
    <svg class="arc" viewBox="0 0 272 272" aria-hidden="true">
      <circle class="track" cx="136" cy="136" r="${RING_R}"/>
      <circle class="prog" cx="136" cy="136" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="${off}" transform="rotate(-90 136 136)" data-arc/>
    </svg>
    <div class="breath"></div>
    <div class="phase-display ${kind}" data-phase-display>${inner}</div>
  </div>`;
}

function repLine(e,t,reps) {
  if(!t)return '';
  const side=repSide(e,t.rep,reps);
  return `Rep ${t.rep} of ${reps}${side?' · '+side:''}`;
}

function tick(main,t,stage) {
  const live=$('[data-phase-display]',main);
  if(!live)return;
  const count=$('[data-count]',live);
  if(session.mode==='relax'){
    if(count)count.textContent=fmtTime(Math.max(0,(1-t.phaseProgress)*t.phaseSeconds*1000));
    const arc=$('[data-arc]',main);
    if(arc)arc.setAttribute('stroke-dashoffset',RING_C*(1-t.repProgress));
    return;
  }
  const e=session.exercise;
  if(!e||!session.following||!live.classList.contains('live'))return;
  const write=(node,value)=>{if(node&&node.textContent!==String(value))node.textContent=value;};
  write(count,t.remaining);
  const track=$('[data-track]',main);
  for(let i=0;i<track.children.length;i++){
    const p=i<t.phaseIdx?100:i===t.phaseIdx?Math.round(100*t.phaseProgress):0;
    track.children[i].style.setProperty('--p',p+'%');
  }
  if(session.mode.startsWith('ready'))return;
  const level=session.settingsFor(e).levels[keyOf(e)]||5;
  stage?.update(level,t,session.mode);
  write($('[data-phase]',live),t.label);
  write($('[data-rep]',live),repLine(e,t,t.reps));
  write($('[data-cue]',main),guide(e,level,t,stage?.hands));
  const next=$('[data-next]',main);
  if(next)next.hidden=t.rep!==t.reps;
}

// The day's plan as sections: one per sequence, the current one open.
function sequences(pos) {
  const cur = pos.current;
  const s = store.settings;
  const plan = phaseById(s.phase).plan;
  const done = doneThisRound(pos);
  const parts = [];
  for (const [seq, rounds] of plan) {
    const open = isOpen(seq);
    const finished = seq < cur.seq;
    const current = seq === cur.seq;
    const sub = current ? `round ${cur.round} of ${rounds}` : finished ? 'done' : `${rounds === 1 ? 'one round' : rounds === 3 ? 'three rounds' : `${rounds} rounds`}`;
    parts.push(`<button class="seq-head ${open ? 'open' : ''}" data-seq="${seq}" aria-expanded="${open}">
      <span class="t">${finished ? `<span class="ok">${ICONS.check}</span>` : ''}<b>Sequence ${seq}</b><span>${sub}</span></span>${CHEV}
    </button>`);
    const rows = sequence(seq).map((e) => {
      const k = keyOf(e);
      const d = current ? done.get(k) : null;
      const isCur = current && k === cur.key;
      const cls = finished || (d && !d.skipped) ? 'done' : d && d.skipped ? 'skipped' : isCur ? 'cur' : '';
      const fig = (finished || d)
        ? `<span class="mark">${d && d.skipped ? '–' : ICONS.check}</span>`
        : heroImage(e.images);
      return `<button class="ex-row ${cls}" data-ex="${k}" data-thumb="${(finished || d) ? '' : photoKey(k, 'step', 1)}">
        <span class="fig">${fig}</span>
        <span class="n">${esc(e.name)}</span>
        <span class="m">${esc(shortWeight(e, s))}</span>
      </button>`;
    }).join('');
    parts.push(`<div class="ex-list">${rows}</div>`);
  }
  return `<section class="seqs">${parts.join('')}</section>`;
}

function shortWeight(e, s) {
  const w = loadLabel(e, s);
  return w === 'No weight' ? 'no weight' : w.replace(', or two at', ' or two at');
}

function relaxCard(mode) {
  const s = store.settings;
  const t = session.tstate;
  if (mode === 'relax') {
    return `<section class="timer">
      <div class="head"><div><div class="ex-key">Last step</div><h1 class="ex-name">Relax</h1><div class="ex-meta">Lie still, breathe slowly, let the body settle.</div></div></div>
      ${ring('k-count', `
        <div class="phase" data-phase>Lie still</div>
        <div class="count time" data-count>${t ? fmtTime((t.phaseSeconds - (t.phaseSeconds * t.phaseProgress)) * 1000) : fmtTime(s.timer.relaxMinutes * 60000)}</div>
        <div class="rep"></div>`, t ? t.phaseProgress : 0, 1)}
      <div class="acts"><button class="btn primary big block" data-act="relax-done">Finish</button></div>
    </section>`;
  }
  return `<section class="timer">
    <div class="head"><div><div class="ex-key">All rounds done</div><h1 class="ex-name">Now relax</h1><div class="ex-meta">${s.timer.relaxMinutes} minutes lying still, then the day is done.</div></div></div>
    <div class="acts">
      <button class="btn primary big block" data-act="relax">Start the relax</button>
      <div class="btn-row quiet"><button class="btn ghost sm" data-act="relax-skip">Skip and finish</button></div>
    </div>
  </section>`;
}

function completeCard() {
  const m = session.meta;
  const ms = session.elapsedMs();
  return `<section class="card complete-card">
    <div class="ex-key" style="color:var(--accent);font-weight:600;font-size:13px">Today</div>
    <div class="big">Done.</div>
    <p class="muted">${m?.startedAt ? `Session time <b class="tnum">${fmtTime(ms)}</b>` : 'Same time tomorrow.'}</p>
  </section>`;
}

function dayRecap() {
  const entries = session.entries;
  const timed = entries.filter((e) => e.timed).length;
  const skipped = entries.filter((e) => e.skipped).length;
  return `<section class="card flat">
    <div class="row"><span class="label">Sets completed</span><b class="tnum">${entries.length-skipped}</b></div>
    <div class="row"><span class="label">With the timer</span><b class="tnum">${timed}</b></div>
    ${skipped ? `<div class="row"><span class="label">Skipped</span><b class="tnum">${skipped}</b></div>` : ''}
  </section>`;
}

// After each draw, swap generated drawings for stored photos where they exist.
async function afterDraw(main) {
  for (const el of $$('[data-thumb],[data-hero],[data-step]', main)) {
    const key = el.dataset.thumb || el.dataset.hero || el.dataset.step;
    if (!key) continue;
    const url = await photoURL(key);
    if (!url || !el.isConnected) continue;
    const box = el.dataset.thumb ? $('.fig', el) : el;
    const img = document.createElement('img'); img.src = url; img.alt = '';
    box.replaceChildren(img);
  }
}
