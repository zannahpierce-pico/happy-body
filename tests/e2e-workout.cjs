// Opt-in real-time test, about 65 minutes with the default plan. Run
// node scripts/private-build.cjs first. No clock changes or real accounts.
// OUT must be a new scratch directory outside the repository. It receives
// only this test page's Web Audio mix and diagnostic data, never a mic.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=process.env.OUT||fs.mkdtempSync(path.join(os.tmpdir(),'hb-session-'));
if(process.env.OUT)fs.mkdirSync(out,{mode:0o700});
const setting={reps:Number(process.env.REPS||6),level:Number(process.env.LEVEL||5),
  ready:Number(process.env.READY||10),rest:Number(process.env.REST||5)};
const write=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2),{mode:0o600});

async function test(){
  const {byKey,phasesFor,repSeconds}=await import('../js/data/exercises.js');
  const {DEFAULT_SETTINGS,slotsFor,repsFor,repSide,loadSpeech}=await import('../js/program.js');
  const {CLIPS,SHORT_LOAD}=await import('../js/data/clips.js');
  const plan=slotsFor('w3');
  const settings={...DEFAULT_SETTINGS,reps:setting.reps};
  const expected=[],order=[];
  for(const [i,slot] of plan.entries()){
    const e=byKey[slot.key],reps=repsFor(e,settings);
    const phases=phasesFor(e,setting.level);
    if(setting.ready)order.push('Next, '+e.name,...loadSpeech(e,settings));
    for(let rep=1;rep<=reps;rep++){
      const side=repSide(e,rep,reps);
      if(side)order.push(side);
      order.push(...phases.map(p=>p[0]));
    }
    if(setting.ready>=10||i===plan.length-1)order.push('Done');
    expected.push({key:slot.key,reps,secs:repSeconds(e)*reps,phases:phases.length*reps});
  }
  order.push('Sequence complete. Time to relax.','Lie still. Breathe slowly. Let everything go.');
  const expectedClips=order.map(s=>setting.ready===5 ? SHORT_LOAD[CLIPS[s]]??CLIPS[s] : CLIPS[s]);
  write('plan.json',{setting,expected,expectedClips});
  const errors=[];
  const browser=await chromium.launch({headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:390,height:844},
     deviceScaleFactor:1.5,isMobile:true,hasTouch:true,timezoneId:'UTC'});
  const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected external request');});
  page.on('console',m=>{if(m.type()==='error'||/voice clip failed|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,120));});
  page.setDefaultTimeout(20000);
  await page.exposeFunction('saveMix',bytes=>{
    fs.appendFileSync(path.join(out,'mix.webm'),Buffer.from(bytes,'base64'),{mode:0o600});
  });
  await page.exposeFunction('progress',v=>{
    fs.appendFileSync(path.join(out,'progress.jsonl'),JSON.stringify(v)+'\n',{mode:0o600});
    console.log(new Date().toISOString(),v.key,v.set,v.mode,v.frames,'frames,',v.clips,'clips,',v.cuts,'early stops');
  });
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'../reference/Happy-Body.html')).href);
    await page.waitForSelector('[data-act=start]');
    await page.evaluate(async({level,reps,ready,rest})=>{
      const levels=Object.fromEntries(Object.keys(hb.store.settings.levels).map(k=>[k,level]));
      await hb.store.setSettings({phase:'w3',reps,levels,
        timer:{getReady:ready,voice:true,sound:true,keepAwake:false,relaxMinutes:rest,autoStart:true}});
      const files=new WeakMap(),names=new Map(Object.entries(privateAudio).map(([k,v])=>[v,k]));
      const stats=window.testStats={clips:[],cuts:[],events:[],sets:[],spoken:[],errors:[]};
      const read=Response.prototype.arrayBuffer;
      Response.prototype.arrayBuffer=async function(){
        const arr=await read.call(this);
        if(names.has(this.url))files.set(arr,names.get(this.url));
        return arr;
      };
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(arr){
        const clip=await decode.call(this,arr);
        files.set(clip,files.get(arr));
        return clip;
      };
      speechSynthesis.speak=u=>stats.spoken.push(u.text);
      let context,recorder,dest,pending=Promise.resolve();
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(target,...args){
        if(target===this.context.destination){
          if(!dest){
            context=this.context;dest=context.createMediaStreamDestination();
            recorder=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:96000});
            recorder.ondataavailable=ev=>{
              pending=pending.then(async()=>{
                const part=new Uint8Array(await ev.data.arrayBuffer());
                let str='';
                for(let j=0;j<part.length;j+=16384)str+=String.fromCharCode(...part.subarray(j,j+16384));
                await saveMix(btoa(str));
              });
            };
            recorder.start(2000);
            stats.origin=Date.now();
            stats.rate=context.sampleRate;
          }
          connect.call(this,dest,...args);
        }
        return connect.call(this,target,...args);
      };
      window.finishMix=async()=>{
        if(recorder?.state==='recording')await new Promise(r=>{recorder.onstop=r;recorder.stop();});
        await pending;
      };
      const scheduled=new WeakMap();
      const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start=function(at,offset,duration){
        const name=files.get(this.buffer);
        const entry={name,at,offset,duration,set:hb.store.log.length,now:this.context.currentTime,wall:Date.now()};
        if(!name)stats.errors.push('Unknown audio source');
        scheduled.set(this,entry);
        stats.clips.push(entry);
        return start.apply(this,arguments);
      };
      AudioBufferSourceNode.prototype.stop=function(){
        const event=scheduled.get(this);
        if(event&&event.at+event.duration-this.context.currentTime>.02)
          stats.cuts.push({...event,lost:event.at+event.duration-this.context.currentTime});
        return stop.apply(this,arguments);
      };
      const draw=WebGL2RenderingContext.prototype.drawElements;
      let set,prev='',mode='';
      WebGL2RenderingContext.prototype.drawElements=function(){
        if(this.canvas.closest('.scene')&&set&&hb.session.mode==='running'){
          const now=performance.now();
          set.frames++;
          if(set.last)set.gap=Math.max(set.gap,now-set.last);
          set.last=now;
        }
        return draw.apply(this,arguments);
      };
      hb.session.subscribe((what,s)=>{
        const session=hb.session,key=session.active?.key;
        if(session.active&&set?.index!==session.active.index){
          set={key,index:session.active.index,frames:0,gap:0,phases:0,videos:0,maxSlip:0};
          stats.sets.push(set);
        }
        if(mode!==session.mode){
          mode=session.mode;
          progress({key,set:hb.store.log.length,mode,frames:set?.frames,clips:stats.clips.length,cuts:stats.cuts.length});
        }
        if(what!=='tick'||mode!=='running')return;
        const which=[key,set.index,s.rep,s.phaseIdx].join('/');
        const scene=document.querySelector('.scene');
        const vid=scene?.querySelector('video:not([hidden])');
        if(vid&&vid.readyState>=2&&!vid.paused)set.videos++;
        if(s.elapsedMs>400&&!s.done&&!(vid||scene?.querySelector('canvas:not([hidden])'))){
          if(!set.missing)stats.errors.push('Missing animation in set '+set.index);
          set.missing=true;
        }
        if(prev===which)return;
        prev=which;
        const slip=s.elapsedMs-(s.rep-1)*session.timer.repMs-session.timer.cum[s.phaseIdx];
        set.maxSlip=Math.max(set.maxSlip,slip);
        set.phases++;
        stats.events.push({key,set:set.index,rep:s.rep,label:s.label,elapsed:s.elapsedMs,slip,
           audio:context?.currentTime,wall:Date.now(),frames:set.frames,
           line:document.querySelector('[data-rep]')?.textContent,cue:document.querySelector('[data-cue]')?.textContent});
      });
    },setting);
    console.log('Full session',out,setting);
    await page.click('[data-act=start]');
    const deadline=Date.now()+85*60000;
    let lastSave=0;
    for(;;){
      await page.waitForTimeout(4000);
      const state=await page.evaluate(()=>({mode:hb.session.mode,count:hb.store.log.length,clips:testStats.clips.length,time:Date.now()}));
      if(state.time-lastSave>=20000||state.mode==='relaxWait'){
        write('capture.json',await page.evaluate(()=>testStats));
        lastSave=state.time;
      }
      if(state.mode==='relaxWait'){
        await page.waitForTimeout(3200);
        await page.click('[data-act=relax]');
      }
      if(state.mode==='complete')break;
      if(Date.now()>deadline)throw Error('Timeout '+JSON.stringify(state));
    }
    await page.waitForTimeout(1500);
    const stats=await page.evaluate(async()=>{
      await finishMix();
      return {...testStats,log:hb.store.log.map(({key,reps,timed,secs,lv})=>({key,reps,timed,secs,lv})),elapsed:hb.session.elapsedMs()};
    });
    write('capture.json',{...stats,browserErrors:errors});
    console.log({sets:stats.sets.length,phases:stats.events.length,clips:stats.clips.length,expected:expectedClips.length,
      seconds:stats.elapsed/1000,cuts:stats.cuts.length,errors,issues:stats.errors,spoken:stats.spoken});
    assert.deepEqual(errors,[]);
    assert.deepEqual(stats.errors,[]);
    assert.equal(stats.log.length,expected.length);
    assert.deepEqual(stats.spoken.filter(x=>x!=='ok'),[]);
    for(const [i,v] of expected.entries()){
      const actual=stats.sets[i],row=stats.log[i];
      assert.equal(actual.key,v.key);
      assert.equal(actual.phases,v.phases,'phases '+v.key);
      assert.deepEqual(row,{key:v.key,reps:v.reps,timed:true,secs:v.secs,lv:setting.level});
      assert.ok((v.key==='1:1'?actual.videos:actual.frames)>v.secs*3,'animation '+v.key);
      assert.ok(actual.maxSlip<400,'phase delay '+v.key);
    }
    assert.equal(stats.clips.length,expectedClips.length);
    expectedClips.forEach((v,i)=>assert.equal(stats.clips[i].name,v,'recording '+i));
    assert.deepEqual(stats.cuts,[]);
  }finally{await browser.close();}
}
test().catch(err=>{console.error(err);process.exitCode=1});
