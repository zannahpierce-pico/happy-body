// Build reference/Happy-Body.html first. Intercept every request in a fresh
// context so the private book and test log never leave this browser.
async function checkMovement(browser, file, capture=false) {
  const ctx = await browser.newContext({viewport:{width:390,height:844}, isMobile:true, hasTouch:true,
    deviceScaleFactor:2, serviceWorkers:'block'});
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const url = 'http://localhost:47622/study';
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await ctx.route('**/*', r=>{
    if (r.request().url()===url) return r.fulfill({path:file,contentType:'text/html'});
    errors.push('Unexpected network request');return r.abort();
  });
  const check = (ok,msg)=>{if(!ok)throw Error(msg);};
  const click = selector=>p.locator(selector).click();
  const value = selector=>p.locator(selector).inputValue();
  const visible = selector=>p.locator(selector).waitFor({state:'visible'});
  const level = n=>click('[data-level="'+n+'"]');
  const stats = [];
  const clips=[];
  const snapshot = ()=>p.evaluate(()=>[hb.session.mode,hb.session.tstate?.elapsedMs,hb.session.elapsedMs(),hb.store.log.length]);
  try {
    await p.goto(url);
    const workoutFrame=async (level,running=false)=>{
      await p.waitForFunction(([level,running])=>{
        const v=document.querySelector('.scene video'), s=hb.session.tstate;
        if(v?.dataset.clip!==String(level)||v.hidden||v.seeking||v.readyState<2||v.paused===running||!v.muted||!v.playsInline)return false;
        const moving=['running','paused'].includes(hb.session.mode);
        const at=!moving?0:level===5?s.repProgress*11:
          ([0,.15,.88][s.phaseIdx]+s.phaseProgress*[.15,.73,.12][s.phaseIdx])*5.5;
        return Math.abs(v.currentTime-at)<.1;
      },[level,running]);
    };
    const jump=ms=>p.evaluate(ms=>{
      const timer=hb.session.timer;
      timer.startedAt=Date.now()+timer.offset-ms;
      timer.tick();
    },ms);
    await workoutFrame(3);
    check(await p.evaluate(()=>!hb.sync.configured && hb.store.db.name==='happybody-private'),'storage isolation');
    await p.evaluate(()=>hb.store.setSettings({timer:{voice:false,sound:false,keepAwake:false}}));
    await click('.learn-link');
    await visible('.crop img');
    const waitFilm=async (id,seconds)=>{
      await p.waitForFunction(([id,seconds])=>{
        const v=document.querySelector('.learn video');
        return v?.dataset.clip===String(id)&&!v.hidden&&v.paused&&!v.seeking&&v.readyState>=2
          && v.videoWidth===720&&v.videoHeight===1280&&Math.abs(v.currentTime-seconds)<.032;
      },[id,seconds]);
    };
    await waitFilm(3,2.75);
    if(capture)await p.screenshot({path:'tests/shots/film-initial.png',scale:'css'});
    for(const [width,height] of [[320,568],[1280,840],[390,844]]){
      await p.setViewportSize({width,height});
      const fits=await p.evaluate(()=>{
        const root=document.querySelector('.learn');
        const v=root.querySelector('video').getBoundingClientRect();
        return root.scrollWidth<=root.clientWidth+1&&v.left>=0&&v.right<=root.querySelector('.book-window').getBoundingClientRect().left+1;
      });
      check(fits,'film layout at '+width);
      if(capture&&width!==390)await p.screenshot({path:'tests/shots/film-'+width+'.png',scale:'css'});
    }
    for(let i=1;i<=5;i++){
      await level(i);
      const t=i===5?5:2.75;
      await waitFilm(i,t);
      await click('[data-camera=side]');
      await waitFilm(5+i,t);
      if(capture&&i===5)await p.screenshot({path:'tests/shots/film-side.png',scale:'css'});
      await click('[data-camera=main]');
      await waitFilm(i,t);
      clips.push(i,5+i);
    }
    await click('[data-play]');
    await p.waitForFunction(()=>document.querySelector('.learn video').currentTime>.10);
    await click('[data-play]');
    const positionAfterPause=Number(await value('[data-scrub]'));
    check(positionAfterPause>0&&positionAfterPause<1,'video did not start from setup');
    await p.waitForTimeout(100);
    check(await p.evaluate(t=>{const v=document.querySelector('.learn video');return v.paused&&Math.abs(v.currentTime-t)<.1;},positionAfterPause),'pause drift');
    await click('button[data-pose="2"]');
    await waitFilm(5,2.5);
    await click('[data-camera=side]');
    await waitFilm(10,2.5);
    await click('button[data-focus=feet]');
    if(capture)await p.screenshot({path:'tests/shots/film-feet.png',scale:'css'});
    await click('button[data-focus=body]');
    await click('[data-camera=main]');
    await waitFilm(5,2.5);
    await click('[data-loop]');
    await p.locator('[data-scrub]').evaluate(el=>{el.value=10.95;el.dispatchEvent(new Event('input'));});
    await waitFilm(5,10.95);
    await click('[data-play]');
    await p.waitForFunction(()=>document.querySelector('.learn video').currentTime<.8&&!document.querySelector('.learn video').paused);
    await click('[data-loop]');
    await click('[data-book]');
    check(await p.locator('.learn video').evaluate(v=>v.paused),'film kept playing behind the page');
    await click('[data-book]');
    await p.locator('.learn video').evaluate(v=>v.dispatchEvent(new Event('error')));
    await visible('.learn .still');
    check(await p.locator('[data-view=film]').isDisabled(),'failed clip stayed active');
    const targets=['step:1','level:1','level:2','step:2','step:3'];
    for(let i=0;i<5;i++){
      await level(i+1);
      await visible('.crop img');
      const pair=await p.evaluate(()=>[document.querySelector('.crop').dataset.key,document.querySelector('.pair').dataset.pose,
        document.querySelector('.learn .still').dataset.step,document.querySelector('.learn [data-pose][aria-pressed=true]').dataset.pose]);
      check(pair[0]==='1:1:'+targets[i] && new Set(pair.slice(1)).size===1,'wrong pose '+pair);
    }
    await click('[data-play]');
    check(Number(await value('[data-scrub]'))<2,'first play must start at setup');
    await click('[data-book]');
    check((await p.locator('[data-play]').textContent())==='Play','opening page pauses study');
    await click('.book-page');
    for (const [width,height] of [[320,568],[375,667],[390,844],[1280,840]]) {
      await p.setViewportSize({width,height});
      await p.emulateMedia({colorScheme:width===375?'dark':'light'});
      await level(3);
      for (const focus of ['upper','feet','body']) {
        await click('button[data-focus="'+focus+'"]');
        const layout=await p.evaluate(()=>{
          const root=document.querySelector('.learn');
          const book=root.querySelector('.book-page'),a=root.querySelector('.studio').getBoundingClientRect(),b=book.getBoundingClientRect();
          return [root.scrollWidth<=root.clientWidth+1,a.width>100 && a.right<b.left && b.right<=innerWidth+1,
            book.classList.contains('zoom') && book.scrollWidth>book.clientWidth && book.scrollTop>0,
            root.querySelector('.still').dataset.step==='3a'];
        });
        check(layout.every(Boolean),'page comparison '+[width,focus,layout]);
      }
      stats.push(width);
    }
    await click('[data-book]');
    await click('[data-view=motion]');
    await visible('.learn .rendered canvas');
    const position=await value('[data-scrub]');
    for(const angle of [0,84,31])await click('[data-angle="'+angle+'"]');
    check(await value('[data-scrub]')===position,'camera moved pose');
    await click('[data-speed]');await click('[data-replay]');await p.waitForTimeout(250);
    await click('[data-play]');
    check(Number(await value('[data-scrub]'))<.2,'untimed path did not restart');
    await click('.learn .close');
    check((await snapshot())[0]==='idle' && await p.evaluate(()=>!hb.session.meta && !hb.store.log.length && hb.store.settings.levels['1:1']===3),'preview wrote state');
    await p.setViewportSize({width:375,height:667});
    const original=await p.locator('.scene video').elementHandle();
    await click('[data-act=start]');
    await workoutFrame(3);
    await click('.learn-link');
    const ready=await snapshot();
    check(ready[0]==='ready-paused','ready not paused');
    await click('[data-play]');await p.waitForTimeout(160);
    check(String(ready)===String(await snapshot()),'review advanced countdown');
    await click('.learn .close');
    await click('[data-act=resume]');
    await click('[data-act=skip-ready]');
    await workoutFrame(3,true);
    await jump(4800);
    await workoutFrame(3,true);
    await click('.learn-link');
    const paused=await snapshot();
    await workoutFrame(3);
    await waitFilm(3,(.15+.73*(paused[1]-2000)/7000)*5.5);
    check(paused[0]==='paused' && await p.locator('.crop').getAttribute('data-key')==='1:1:level:2','wrong paused step');
    await level(5);await click('[data-use]');await click('[data-view=motion]');await click('[data-replay]');
    await p.waitForTimeout(180);
    check(String(paused)===String(await snapshot()),'review advanced timer');
    await click('.learn .close');
    check(await p.evaluate(()=>hb.store.settings.levels['1:1']===5 && hb.session.active.settings.levels['1:1']===3),'active set changed');
    await click('[data-act=restart-rep]');
    check((await snapshot())[1]===0,'restart did not rewind');
    await workoutFrame(3);
    check(await original.evaluate(v=>v.isConnected && v.currentTime<.02),'video detached or failed to rewind');
    await click('[data-act=resume]');
    await workoutFrame(3,true);
    await p.evaluate(()=>Promise.all([hb.session.done(),hb.session.done()]));
    await visible('[data-act=skip-ready]');
    check(!await p.locator('.scene video').count(),'video carried over to another exercise');
    check(await p.evaluate(()=>hb.store.log.length===1 && hb.store.log[0].lv===3 && hb.session.exercise.name==='Cresting Wave'),'double log or wrong level');
    // Exercise the normal timer completion path at each remaining set boundary.
    for(let i=1;i<6;i++){
      await p.evaluate(()=>{const timer=hb.session.timer;timer.startedAt-=timer.totalMs;timer.tick();});
      await p.waitForFunction(()=>hb.session.mode==='running');
      await p.evaluate(()=>{const timer=hb.session.timer;timer.startedAt-=timer.totalMs;timer.tick();});
      await p.waitForFunction(n=>hb.session.mode==='ready' && hb.store.log.length===n,i+1);
    }
    check(await p.evaluate(()=>hb.session.active.settings.levels['1:1']===5 && hb.session.position.current.round===2),'new level not picked up');
    await workoutFrame(5);
    await p.reload();await visible('[data-act=start]');
    check(await p.evaluate(()=>hb.session.mode==='idle' && hb.store.log.length===6 && hb.session.position.current.key==='1:1'),'reload skipped a set');
    await click('[data-act=start]');
    await click('[data-act=skip-ready]');
    check(await p.evaluate(()=>hb.session.timer.reps===6),'expected six reps');
    for(let i=0;i<6;i++){
      await jump(11000*i);
      await workoutFrame(5,true);
      await jump(11000*i+[2050,3050,4050,5050,7050,9050][i]);
      await workoutFrame(5,true);
      check(await p.evaluate(i=>hb.session.tstate.rep===i+1,i),'wrong repetition');
      if(capture&&i===3)await p.screenshot({path:'tests/shots/film-workout.png',scale:'css'});
    }
    await p.emulateMedia({reducedMotion:'reduce'});
    await visible('.scene .drawing img');
    check(!await p.locator('.scene video').count(),'reduced motion kept the video');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await workoutFrame(5,true);
    await p.locator('.scene video').evaluate(v=>v.dispatchEvent(new Event('error')));
    await visible('.scene .drawing img');
    check((await snapshot())[0]==='running','fallback interrupted workout');
    await jump(66000);
    await visible('[data-act=skip-ready]');
    check(await p.evaluate(()=>hb.store.log.length===7&&hb.session.exercise.name==='Cresting Wave'),'automatic completion failed');
    await p.reload();await visible('[data-act=start]');
    await click('[data-tab=program]');await click('.library summary');
    check(await p.locator('.library button').count()===18,'missing exercises');
    for(let i=0;i<18;i++){
      await p.locator('.library button').nth(i).click();await visible('.crop img');
      await click('[data-book]');await visible('.book-page img');
      await click('.learn .close');
    }
    check(await p.evaluate(async()=>!Object.keys((await hb.store.exportData()).photos).length),'private photos leaked to backup');
    check(!errors.length,errors.join('; '));
    return {widths:stats,levels:5,clips,exercises:18,round:1,errors};
  } catch(err) {
    const details=await p.evaluate(()=>{
      const v=document.querySelector('.learn video')||document.querySelector('.scene video');
      return {mode:window.hb?.session.mode,ms:window.hb?.session.tstate?.elapsedMs,level:document.querySelector('[data-level][aria-pressed=true]')?.dataset.level,
        clip:v?.dataset.clip,ready:v?.readyState,at:v?.currentTime,error:v?.error?.message,
        hidden:v?.hidden,paused:v?.paused,step:document.querySelector('.pair')?.dataset.pose};
    }).catch(()=>null);
    throw Error(err.message+' '+JSON.stringify({details,errors}));
  } finally {await ctx.close();}
}
// Exercise the ordinary app as a non-local origin. No book or movement
// assets are served to it. All motion must come from the file picker.
async function checkImport(browser,root,capture=false) {
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const base='https://happybody.test/';
  await ctx.route('**/*',r=>{
    const url=r.request().url();
    if(!url.startsWith(base)) {errors.push('Unexpected external request');return r.abort();}
    const name=url.slice(base.length).split('?')[0]||'index.html';
    if(name==='js/config.js')return r.fulfill({contentType:'text/javascript',body:'export const SYNC_CONFIG = {}'});
    if(!/^(index\.html$|manifest\.webmanifest$|(js|css|icons|audio|fonts)\/)/.test(name)||name.includes('..')){
      errors.push('Unexpected asset '+name);
      return r.abort();
    }
    return r.fulfill({path:root+'/'+name});
  });
  const click=selector=>p.locator(selector).click();
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  try {
    await p.goto(base);
    await p.waitForSelector('.scene .drawing svg');
    check(!await p.locator('.scene video').count(),'unexpected video on clean install');
    await click('[data-tab=settings]');
    await p.locator('[data-video-file]').setInputFiles(root+'/reference/Standing-Tall-Motion.json');
    await p.waitForSelector('[data-remove-videos]');
    const clean=await p.evaluate(async()=>{
      const data=await hb.store.exportData();
      await hb.store.importData(data,'replace');
      return JSON.stringify(data).length<100000 && !Object.keys(data.photos).length;
    });
    check(clean,'video leaked into backup');
    await p.reload();
    await p.waitForSelector('[data-remove-videos]');
    await click('[data-tab=today]');
    await p.waitForFunction(()=>{
      const v=document.querySelector('.scene video');
      return v?.src.startsWith('blob:') && v.readyState>=2 && v.paused && !v.hidden;
    });
    await click('.learn-link');
    await click('[data-camera=side]');
    await p.waitForFunction(()=>{
      const v=document.querySelector('.learn video');
      return v?.src.startsWith('blob:') && v.dataset.clip==='8' && v.readyState>=2 && !v.seeking;
    });
    await click('.learn .close');
    await p.evaluate(()=>hb.store.setSettings({timer:{voice:false,sound:false,keepAwake:false}}));
    await click('[data-act=start]');
    await click('[data-act=skip-ready]');
    await p.waitForFunction(()=>document.querySelector('.scene video')?.currentTime>.05);
    await p.evaluate(()=>{const t=hb.session.timer;t.startedAt-=4800;t.tick();});
    await p.waitForFunction(()=>document.querySelector('.scene video')?.currentTime>2.4);
    await click('[data-act=pause]');
    if(capture)await p.screenshot({path:'tests/shots/installed-workout.png',scale:'css'});
    check(await p.locator('.scene video').evaluate(v=>v.paused && !v.hidden),'imported video did not pause');
    await p.reload();
    await click('[data-tab=settings]');
    await click('[data-remove-videos]');
    await click('[data-ok]');
    await p.waitForSelector('[data-remove-videos]',{state:'detached'});
    await p.reload();
    await click('[data-tab=today]');
    await p.waitForSelector('.scene .drawing svg');
    check(!await p.locator('.scene video').count(),'video survived removal');
    check(!errors.length,errors.join('; '));
    return {installed:true,reloaded:true,removed:true,errors};
  } finally {await ctx.close();}
}
if (require.main===module) (async()=>{
  const b=await require('playwright').chromium.launch();
  const root=require('node:path').resolve(__dirname,'..');
  try {
    console.log(await checkMovement(b,root+'/reference/Happy-Body.html'));
    console.log(await checkImport(b,root));
  }
  finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
