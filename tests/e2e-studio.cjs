// Run node scripts/private-build.cjs first. The app, photos and test log
// are contained inside one disposable context with all requests intercepted.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

async function walkthrough(browser){
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1.5,
    isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const file=path.resolve(__dirname,'../reference/Happy-Body.html');
  const url='http://localhost:47622/studio';
  const errors=[];
  await ctx.route('**/*',r=>{
    if(r.request().url()===url)return r.fulfill({path:file,contentType:'text/html'});
    errors.push('Unexpected network request');
    return r.abort();
  });
  const p=await ctx.newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const click=s=>p.locator(s).first().click();
  const visible=s=>p.locator(s).first().waitFor({state:'visible'});
  const attr=(s,k)=>p.locator(s).first().getAttribute(k);
  const selected=s=>p.locator(s+'[aria-pressed=true]').count();
  const slider=()=>p.locator('[data-scrub]').inputValue();
  const canvas='.learn .rendered canvas';
  const close=async()=>{
    await click('.learn .close');
    await p.locator('.learn').waitFor({state:'detached'});
  };
  const learn=async id=>{
    await click('[data-open="'+id+'"]');
    if(id==='1:1')await click('[data-view=motion]');
    await visible(canvas);
    await visible('.crop img');
  };
  const library=async()=>{
    await click('[data-tab=program]');
    if(!await p.locator('.library').evaluate(d=>d.open))await click('.library summary');
  };
  const {byKey}=await import('../js/data/exercises.js');
  const {landmarks}=await import('../js/motion/pose.js');
  const {source}=await import('../js/views/learn.js');
  let count=0;
  try{
    await p.goto(url);
    await visible('[data-act=start]');
    await p.evaluate(()=>hb.store.setSettings({timer:{voice:false,sound:false,keepAwake:false}}));
    const saved=await p.evaluate(()=>hb.store.settings.levels);
    await library();
    assert.match(await p.locator('.library summary').textContent(),/3D/);
    for(const [id,e] of Object.entries(byKey)){
      await learn(id);
      const targets=[1,2,3,4,5].map(level=>Object.keys(landmarks(e,level)).map(step=>[step,source(e,level,step)]));
      count+=await p.evaluate(async({targets,id})=>{
        const root=document.querySelector('.learn');
        const find=s=>root.querySelector(s);
        const tick=()=>new Promise(requestAnimationFrame);
        const verify=(v,n)=>{if(!v)throw Error(id+' '+n);};
        const c=find('.studio canvas'),gl=c.getContext('webgl2');
        let poses=0;
        for(const [i,stops] of targets.entries()){
          const level=i+1;
          find('[data-level="'+level+'"]').click();
          const steps=[...root.querySelectorAll('button[data-pose]')];
          verify(steps.length===stops.length,'L'+level+' markers');
          verify(find('button[data-pose][aria-pressed=true]'),'L'+level+' first selection');
          for(const [step,key] of stops){
            const button=steps.find(b=>b.dataset.pose===step);
            verify(button,'missing '+step);
            button.click();
            const msg='L'+level+' pose '+step;
            const loaded=()=>find('.crop img')?.naturalWidth;
            const started=performance.now();
            while(!loaded()&&performance.now()-started<3500)await tick();
            verify(loaded()&&find('.crop').dataset.key===key,msg+' reference '+find('.crop').dataset.key+' vs '+key);
            verify(find('.pair').dataset.pose===step&&button.getAttribute('aria-pressed')==='true',msg+' step');
            verify(find('[data-inspect-step]').textContent===step,msg+' enlarged step');
            verify(find('[data-cue]').textContent&&!/undefined|NaN/.test(find('[data-cue]').textContent),msg+' cue');
            verify(c.clientWidth>0&&c.clientHeight>0&&!gl.isContextLost()&&!gl.getError(),msg+' renderer');
            poses++;
          }
          const time=find('[data-scrub]').value;
          const angles=[...root.querySelectorAll('.angles button')];
          verify(angles.length===4,'camera choices');
          for(const button of angles){
            button.click();
            verify(button.getAttribute('aria-pressed')==='true','select camera '+button.textContent);
          }
          for(const button of root.querySelectorAll('.sides button')){
            button.click();
            verify(button.getAttribute('aria-pressed')==='true','select arm');
          }
          verify(time===find('[data-scrub]').value,'changing view moved the clock');
          verify(root.scrollWidth<=root.clientWidth+2,'horizontal overflow');
        }
        return poses;
      },{targets,id});
      await close();
    }
    assert.equal(count,435);
    assert.deepEqual(await p.evaluate(()=>hb.store.settings.levels),saved);
    assert.equal(await p.evaluate(()=>hb.store.log.length),0);

    await learn('2:1');
    await click('[data-level="2"]');
    await click('button[data-pose="1b"]');
    await click('[data-expand]');
    await visible('.learn.expanded [data-return]');
    await click('[data-next-step]');
    assert.equal(await attr('.pair','data-pose'),'1c');
    await click('[data-prev-step]');
    const frozen=await slider();
    await click('[data-plus]');
    assert.equal(await p.locator('[data-reset]').textContent(),'1.5×');
    await p.locator(canvas).focus();
    await p.keyboard.press('ArrowLeft');
    await p.waitForFunction(()=>!document.querySelector('.angles [aria-pressed=true]'));
    await p.keyboard.press('Home');
    await p.waitForFunction(()=>document.querySelector('.angles [aria-pressed=true]'));
    const {x,y,width,height}=await p.locator(canvas).boundingBox();
    await p.mouse.move(x+width/2,y+height/2);
    await p.mouse.down();
    await p.mouse.move(x+.72*width,y+.57*height,{steps:5});
    await p.mouse.up();
    await p.waitForFunction(()=>!document.querySelector('.angles [aria-pressed=true]'));
    await click('[data-plus]');await click('[data-drag]');
    assert.equal(await selected('[data-drag]'),1);
    await p.setViewportSize({width:844,height:390});
    await visible(canvas);
    await p.keyboard.press('Escape');
    await visible('[data-expand]');
    assert.equal(await slider(),frozen);
    assert.equal(await attr('.pair','data-pose'),'1b');
    await click(canvas);
    await visible('.learn.expanded [data-return]');
    await click('[data-return]');
    assert.equal(await slider(),frozen);
    await click('[data-view=book]');
    await visible('.crop img');
    assert.equal(await p.locator(canvas).isVisible(),false);
    await click('[data-view=motion]');
    await visible(canvas);
    await click('[data-play]');
    await p.waitForFunction(v=>document.querySelector('[data-scrub]').value!==v,frozen);
    await click('[data-play]');
    await close();
    await p.setViewportSize({width:390,height:844});
    await learn('2:2');
    await click('[data-level="5"]');
    await click('[data-side="1"]');
    await click('[data-loop]');
    await p.locator('[data-scrub]').evaluate(el=>{el.value='8.95';el.dispatchEvent(new Event('input'));});
    await click('[data-play]');
    await visible('[data-side="-1"][aria-pressed=true]');
    await click('[data-play]');
    await close();

    await click('[data-tab=today]');
    await visible('[data-act=start]');
    await click('[data-act=start]');
    await click('[data-act=skip-ready]');
    await p.evaluate(()=>hb.session.done());
    await visible('.scene canvas');
    await click('[data-act=skip-ready]');
    await p.evaluate(()=>{
      const t=hb.session.timer;
      t.startedAt=Date.now()+t.offset-2470;
      t.tick();
      document.querySelector('.learn-link').click();
    });
    await visible(canvas);
    const state=()=>p.evaluate(()=>[hb.session.mode,hb.session.tstate.elapsedMs,hb.store.log.length]);
    const paused=await state();
    assert.equal(paused[0],'paused');
    assert.ok(Math.abs(Number(await slider())-paused[1]/1000)<.001,'review opened at a different time');
    await click('[data-expand]');await click('[data-next-step]');await click('[data-return]');
    await click('[data-play]');
    await p.waitForFunction(()=>document.querySelector('[data-play]').textContent==='Pause');
    await close();
    assert.deepEqual(await state(),paused);
    await p.emulateMedia({reducedMotion:'reduce'});
    await visible('.scene .drawing img');
    assert.equal(await p.locator('.scene canvas').isVisible(),false);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await visible('.scene canvas');
    await click('[data-act=resume]');
    await p.waitForFunction(ms=>hb.session.tstate.elapsedMs>ms+80,paused[1]);
    const lose=c=>c.dispatchEvent(new Event('webglcontextlost'));
    await p.locator('.scene canvas').evaluate(lose);
    await visible('.scene .drawing img');
    const running=await state();
    assert.equal(running[0],'running');
    await p.waitForFunction(ms=>hb.session.tstate.elapsedMs>ms+80,running[1]);
    await click('.learn-link');await visible(canvas);
    await click('[data-expand]');
    await p.locator(canvas).evaluate(lose);
    await visible('.learn .crop img');
    assert.ok(await p.locator('[data-view=motion]').isDisabled());
    assert.equal(await selected('[data-view=book]'),1);
    await close();

    await p.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name==='webgl2'?null:get.call(this,name,...args);
      };
    });
    await p.reload();await visible('.scene .drawing img');
    await click('.learn-link');
    await visible('.learn .crop img');
    await visible('[data-view=motion]:disabled');
    assert.equal(await selected('[data-view=book]'),1);
    assert.deepEqual(errors,[]);
    console.log({levels:90,poses:count,angles:4,workoutReview:true,reducedMotion:true,fallback:true,errors});
  }catch(e){
    const info=await p.evaluate(()=>({
      exercise:document.querySelector('.learn h2')?.textContent,
      mode:window.hb?.session.mode,step:document.querySelector('.pair')?.dataset.pose,
      view:document.querySelector('[data-view][aria-pressed=true]')?.dataset.view,
    })).catch(()=>null);
    console.error({count,info,errors});
    throw e;
  }finally{await ctx.close();}
}
// Start the actual local file with networking disabled. Let a full rep
// run in real time and observe the original recordings while rendering.
async function offlineRep(browser){
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1280,height:814}});
  const file=path.resolve(__dirname,'../reference/Happy-Body.html');
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(16000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected online request');});
  try{
    await p.goto(require('node:url').pathToFileURL(file).href);
    await p.waitForSelector('[data-act=start]');
    await p.evaluate(async()=>{
      await hb.store.setSettings({levels:{'1:2':5},timer:{voice:true,getReady:0,sound:false,keepAwake:false}});
      await hb.session.skip();
      const names=new Map(Object.entries(privateAudio).map(([name,url])=>[url,name]));
      const files=new WeakMap();
      const read=Response.prototype.arrayBuffer;
      Response.prototype.arrayBuffer=async function(){
        const bytes=await read.call(this);
        files.set(bytes,names.get(this.url));
        return bytes;
      };
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(bytes){
        const buffer=await decode.call(this,bytes);
        files.set(buffer,files.get(bytes));
        return buffer;
      };
      window.played=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        const name=files.get(this.buffer);
        if(name)played.push(name);
        return start.apply(this,args);
      };
      window.framesDrawn=0;
      const draw=WebGL2RenderingContext.prototype.drawElements;
      WebGL2RenderingContext.prototype.drawElements=function(...args){
        if(this.canvas.closest('.scene'))framesDrawn++;
        return draw.apply(this,args);
      };
    });
    await p.waitForSelector('.scene canvas');
    await p.click('[data-act=start]');
    await p.waitForFunction(()=>hb.session.tstate?.rep===2);
    const result=await p.evaluate(()=>({
      offline:!navigator.onLine&&location.protocol==='file:',
      exercise:hb.session.exercise.name,framesDrawn,played:played.slice(0,7),
    }));
    assert.ok(result.offline);
    assert.equal(result.exercise,'Cresting Wave');
    assert.ok(result.framesDrawn>15);
    assert.deepEqual(result.played,['inhale','raise','pause','stretch','hold','lower','exhale']);
    assert.deepEqual(errors,[]);
    console.log(result);
  }finally{await ctx.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{await offlineRep(browser);await walkthrough(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
