// Browser pass: serves the folder, screenshots tabs, runs a workout flow, checks persistence.
const { chromium, devices } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || path.join(ROOT, 'tests', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: 'light' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(base);
  await page.waitForSelector('.timer');
  await page.screenshot({ path: `${OUT}/01-today.png`, fullPage: true });

  // Settings: get-ready off so the flow is fast; sound off for headless.
  await page.goto(base + '#settings'); await page.waitForSelector('[data-set="timer.getReady|0"]');
  await page.click('[data-set="timer.getReady|0"]');
  await page.click('[data-toggle="timer.sound"]');
  await page.click('[data-toggle="timer.voice"]');
  await page.click('[data-toggle="timer.autoStart"]');
  await page.screenshot({ path: `${OUT}/04-settings.png`, fullPage: true });
  await page.goto(base + '#program'); await page.waitForSelector('.wl');
  await page.screenshot({ path: `${OUT}/02-program.png`, fullPage: true });
  await page.goto(base + '#progress'); await page.waitForSelector('.grid28');
  await page.screenshot({ path: `${OUT}/03-streak.png`, fullPage: true });

  // Flow: start the timer, let it run 3.5 s, screenshot, then Done.
  await page.goto(base + '#today'); await page.waitForSelector('[data-act="start"]');
  await page.click('[data-act="start"]');
  await page.waitForTimeout(3400);
  const phase = await page.textContent('[data-phase]');
  console.log('phase after 3.4s:', phase);
  await page.screenshot({ path: `${OUT}/05-running.png`, fullPage: false });
  await page.click('[data-act="done"]');
  await page.waitForTimeout(300);
  await page.click('.more summary');
  await page.click('[data-act="done"]'); // 1:2 done without timer
  await page.waitForTimeout(300);
  let entries = await page.evaluate(() => window.hb.store.log.length);
  console.log('entries after 2 done:', entries);
  const nowName = await page.textContent('.timer .ex-name');
  console.log('current exercise:', nowName);

  // Persistence: reload and check both stores.
  await page.reload(); await page.waitForSelector('.timer');
  entries = await page.evaluate(() => window.hb.store.log.length);
  const lsCount = await page.evaluate(() => JSON.parse(localStorage.getItem('hb.log')).items.length);
  const idbCount = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('happybody'); r.onsuccess = () => { const db = r.result; const t = db.transaction('log').objectStore('log').count(); t.onsuccess = () => res(t.result); }; }));
  const settingsOk = await page.evaluate(() => window.hb.store.settings.timer.getReady === 0 && window.hb.store.settings.timer.sound === false);
  console.log('after reload: memory', entries, 'localStorage', lsCount, 'idb', idbCount, 'settings persisted', settingsOk);
  const nowName2 = await page.textContent('.timer .ex-name');
  console.log('current exercise after reload:', nowName2);

  // Wipe localStorage only; IDB should restore and re-mirror.
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForSelector('.timer');
  const afterLsWipe = await page.evaluate(() => [window.hb.store.log.length, JSON.parse(localStorage.getItem('hb.log') || '{"items":[]}').items.length]);
  console.log('after localStorage wipe (idb restores, mirror rebuilt):', afterLsWipe);

  // Wipe IDB only; localStorage should restore and IDB be repaired.
  await page.evaluate(() => new Promise((res) => { window.hb.store.db.close(); const r = indexedDB.deleteDatabase('happybody'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
  await page.reload(); await page.waitForSelector('.timer');
  const afterIdbWipe = await page.evaluate(async () => { const n = window.hb.store.log.length; const c = await new Promise((res) => { const r = indexedDB.open('happybody'); r.onsuccess = () => { const t = r.result.transaction('log').objectStore('log').count(); t.onsuccess = () => res(t.result); }; }); return [n, c]; });
  console.log('after idb wipe (ls restores, idb repaired):', afterIdbWipe);

  // Export shape
  const exp = await page.evaluate(async () => { const d = await window.hb.store.exportData(); return { app: d.app, log: d.log.length, hasSettings: !!d.settings }; });
  console.log('export:', JSON.stringify(exp));

  // Exercise sheet
  await page.click('.ex-row');
  await page.waitForSelector('.sheet'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/06-exercise.png`, fullPage: false });
  await page.click('[data-level="2"]');
  assert.equal(await page.evaluate(() => window.hb.store.settings.levels['1:1']),3);
  await page.click('[data-use]');
  const lv = await page.evaluate(() => window.hb.store.settings.levels['1:1']);
  assert.equal(lv,2);
  await page.click('.sheet .close');

  // Complete the day quickly via store, check relax + complete states and streak
  await page.evaluate(async () => { const s = window.hb.session; while (!s.position.complete) await s.done(); });
  await page.waitForSelector('[data-act="relax"]');
  await page.screenshot({ path: `${OUT}/07-relax.png`, fullPage: false });
  await page.click('[data-act="relax-skip"]');
  await page.waitForSelector('.complete-card');
  await page.screenshot({ path: `${OUT}/08-complete.png`, fullPage: true });
  await page.goto(base + '#progress'); await page.waitForSelector('.grid28');
  const streak = await page.textContent('.streak-hero .num');
  console.log('streak:', streak);
  await page.screenshot({ path: `${OUT}/09-streak-done.png`, fullPage: true });

  // Dark mode shots
  const dctx = await b.newContext({ ...devices['iPhone 13'], colorScheme: 'dark' });
  const dp = await dctx.newPage();
  await dp.goto(base); await dp.waitForSelector('.timer, .complete-card');
  await dp.screenshot({ path: `${OUT}/10-dark-today.png`, fullPage: true });
  await dp.goto(base + '#program'); await dp.waitForSelector('.wl');
  await dp.screenshot({ path: `${OUT}/11-dark-program.png`, fullPage: true });

  // A real level 4 rep should use the original MP3s without a synthetic cue.
  const audioPage = await b.newPage();
  await audioPage.goto(base);
  await audioPage.waitForSelector('[data-act=start]');
  await audioPage.evaluate(async () => {
    await hb.store.setSettings({levels:{'1:1':4},timer:{getReady:0,voice:true,sound:false,keepAwake:false}});
    window.played = [];
    window.schedule = [];
    window.spoken = [];
    speechSynthesis.speak = u => window.spoken.push(u.text);
    const files = new WeakMap();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function(){
      const bytes = await read.call(this);
      files.set(bytes,new URL(this.url).pathname.split('/').at(-1));
      return bytes;
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function(bytes){
      const buffer = await decode.call(this,bytes);
      files.set(buffer,files.get(bytes));
      return buffer;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args){
      if(files.has(this.buffer)){
        window.played.push(files.get(this.buffer));
        window.schedule.push({file:files.get(this.buffer),at:args[0],duration:args[2]});
      }
      return start.apply(this,args);
    };
  });
  await audioPage.click('[data-act=start]');
  await audioPage.waitForFunction(()=>hb.session.tstate?.elapsedMs>=9400,null,{timeout:15000});
  const cues = await audioPage.evaluate(()=>({played,spoken:spoken.filter(s=>s!=='ok')}));
  console.log('Level 4 audio:',cues);
  assert.deepEqual(cues.played,['inhale','lift','pause','hold','lower','exhale'].map(c=>c+'.mp3'));
  assert.deepEqual(cues.spoken,[]);
  // Check the actual decoded clips and the Web Audio queue, including the
  // non-interrupting Inhale that shares the arm announcement's two seconds.
  const clips=await audioPage.evaluate(async()=>{
    const {say}=await import('./js/audio.js');
    const {repSide}=await import('./js/program.js');
    const {byKey}=await import('./js/data/exercises.js');
    const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
    window.schedule=[];
    for(const rep of [1,4]){
      say(repSide(byKey['2:4'],rep,6));
      say('Inhale',{interrupt:false});
      await flush();
    }
    for(const [label] of byKey['2:5'].phases.slice(1,4)){
      say(label);
      await flush();
    }
    return window.schedule;
  });
  assert.deepEqual(clips.map(c=>c.file),['left-arm','inhale','right-arm','inhale','press','squat','stand'].map(c=>c+'.mp3'));
  for(const i of [0,2]){
    const arm=clips[i],breath=clips[i+1];
    assert.ok(breath.at>=arm.at+arm.duration && breath.at+breath.duration-arm.at<2);
  }
  for(const c of clips.slice(4))assert.ok(c.duration<=1,c.file+' exceeds its cue');
  // Check the decoded setup announcements for every exercise and every
  // recorded load, including the longest paired plate combinations.
  const setups=await audioPage.evaluate(async()=>{
    const {say,sayAll}=await import('./js/audio.js');
    const {EXERCISES}=await import('./js/data/exercises.js');
    const {CLIPS,SHORT_LOAD}=await import('./js/data/clips.js');
    const result=[];
    const loads=Object.keys(CLIPS).filter(k=>CLIPS[k].startsWith('load-'));
    for(const e of EXERCISES){
      const name='Next, '+e.name;
      const hands=e.hands==='each hand'?['in each hand']:e.hands==='one dumbbell, one arm'?['in one hand']:
        e.name==='Sitting Tower'?['at the chin','in each hand']:e.name==='Lying Long'?['in both hands','in each hand']:['in both hands'];
      const plans=e.pct==null?[['No weight']]:hands.flatMap(h=>loads.map(k=>[k,h]));
      for(const parts of plans){
        window.schedule=[];
        say(name,{short:true});
        sayAll(parts,{short:true});
        await new Promise(resolve=>setTimeout(resolve,0));
        const files=[name,...parts].map(p=>(SHORT_LOAD[CLIPS[p]]??CLIPS[p])+'.mp3');
        const {at,duration}=schedule.at(-1);
        result.push({files,played:schedule.map(c=>c.file),seconds:at+duration-schedule[0].at});
      }
    }
    return result;
  });
  assert.ok(setups.length>=100);
  for(const {files,played,seconds} of setups){
    assert.deepEqual(played,files);
    assert.ok(seconds<4.94,files.join(' ')+' ran for '+seconds+' seconds');
  }
  console.log('Five-second setup checks',setups.length,'longest',Math.max(...setups.map(s=>s.seconds)));
  await audioPage.close();

  // service worker registered?
  const swState = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? (r.active ? 'active' : 'registered') : 'none'; });
  console.log('service worker:', swState);

  console.log('errors:', errors.length ? errors : 'none');
  await b.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
