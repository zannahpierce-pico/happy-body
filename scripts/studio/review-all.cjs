// Generate the private five-level comparison from the same live renderer as
// the workout. Run at the project root with Playwright, ffmpeg and ffprobe.
const assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const {chromium}=require('playwright');
const materials=require('./materials.cjs');

const fps=30, destination='reference/Happy-Body-3D.mp4';

async function prepare(page){
  // No app launch, book photos, user storage, network or local server.
  const root='http://localhost:47622';
  await page.route('**/*',route=>{
    const {origin,pathname}=new URL(route.request().url());
    if(origin!==root)return route.abort();
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:materials()});
    if(!/^\/js\/(?:[\w-]+\/)*[\w-]+\.(js|jpg)$/.test(pathname))return route.abort();
    return route.fulfill({path:'.'+pathname});
  });
  await page.goto(root+'/');
  const font='data:font/woff2;base64,'+fs.readFileSync('fonts/HankenGrotesk-var.woff2').toString('base64');
  return page.evaluate(async font=>{
    const {createStudio}=await import('/js/motion/studio.js');
    const {EXERCISES,phasesFor,key,repSeconds}=await import('/js/data/exercises.js');
    const {TempoTimer}=await import('/js/timer.js');
    const {cameraFor}=await import('/js/motion/camera.js');
    const {onFloor}=await import('/js/motion/pose.js');
    const face=new FontFace('Hanken','url('+font+')',{weight:'300 800'});
    document.fonts.add(await face.load());
    const main=document.createElement('canvas');main.width=1920;main.height=1080;
    const ctx=main.getContext('2d',{alpha:false});
    const renderers=[];
    for(let i=0;i<6;i++){
      const c=document.createElement('canvas'),v=createStudio(c,{lost:()=>{window.lost=true;}});
      await v.ready;
      renderers.push({c,v});
    }
    const ink='#10131a',muted='#535965',accent='#1f3bcc',line='#d5d8e0',paper='#fff';
    const bow=['Mid-thigh','Knees','Mid-shin','Ankles','Floor'];
    const squat=['Slight squat','High bench','Middle bench','Low bench','Full squat'];
    const notes={
      '1:1':['Shoulder height','Eye level','Above eye level','Arms straight','Reach on heels'],
      '1:2':['Legs crossed','Reach up','Mid-calves','Toes','Past the toes'],
      '1:3':['Arm support','Quarter lift','Half lift','Full lift','Extra lift'],
      '1:4':['Lying down','Horizontal grip','Vertical grip','Horizontal + reach','Vertical + reach'],
      '1:5':squat,'1:6':bow,
      '2:1':['Bent-arm press','Press and reach','Soft elbows','Straight elbows','Lift and reach'],
      '2:2':['Elbow up','Reach up','Opposite calf','Opposite toes','Left arm'],
      '2:3':['Gaze down','Fingertips','Past fingertips','Look ahead','Extra lift'],
      '2:4':['Raised weight','Low support','Low support + twist','Hand on knee','Knee support + twist'],
      '2:5':squat,'2:6':bow,
      '3:1':['Close to head','Elbows bent','Slight bend','Elbows unlocked','Arms straight'],
      '3:2':['Shoulders up','Knees','Shins','Toes','Past the toes'],
      '3:3':['Gaze down','Look forward','Look farther ahead','Full lift','Extra lift'],
      '3:4':['Slight opening','1 o’clock','2 o’clock','Fully open','Open on heels'],
      '3:5':squat,'3:6':bow,
    };
    const focus={
      '1:1':'Only level 5 adds the reach and the shift onto the heels.',
      '1:2':'Level 1 supports the head. The legs stay raised at every level.',
      '1:3':'The face turns toward the floor on the way up and to the opposite side on the way down.',
      '1:4':'The weight stays horizontal at levels 1, 2 and 4. Levels 4 and 5 add heel balance.',
      '1:5':'The elbows stay forward and the heels stay down as the squat gets deeper.',
      '1:6':'The feet are wide with toes turned out. The heels and shoulders rise together.',
      '2:1':'The first two levels start at the hips. The other three start with the arms open.',
      '2:2':'At level 5, both arms reach farther. The working side alternates each rep.',
      '2:3':'The forearms stay on the floor as the chest lifts and the gaze moves forward.',
      '2:4':'The support hand stays planted. Levels 1, 3 and 5 add the final twist.',
      '2:5':'The press comes first. The arms stay overhead during the squat.',
      '2:6':'The feet are parallel and hip-width apart. The weights travel outside the legs.',
      '3:1':'The elbow bend changes at the start. Every level adds a reach toward the ceiling.',
      '3:2':'The shoulders lead the roll. Level 5 adds the reach beyond the toes.',
      '3:3':'The hands and feet stay down. The face turns to the other side on the return.',
      '3:4':'The palms turn up before the forearms open. Only level 5 adds heel balance.',
      '3:5':'The press comes at the bottom of the squat, just before standing.',
      '3:6':'The feet are together. The heels and shoulders rise after the return to standing.',
    };
    function write(text,x,y,size,weight=600,color=ink,align='left',font='Hanken',tracking=0,max=0){
      ctx.font=weight+' '+size+'px '+font;ctx.letterSpacing=tracking+'px';
      ctx.textAlign=align;ctx.fillStyle=color;
      if(max&&ctx.measureText(text).width>max){
        const fit=Math.floor(size*max/ctx.measureText(text).width);
        ctx.font=weight+' '+fit+'px '+font;
      }
      ctx.fillText(text,x,y);
    }
    function bar(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
    function numeric(n){return String(n).padStart(2,'0')}
    const detail={
      '1:2':['End view',{yaw:150,tilt:19}],
      '1:3':['Above',{angle:2}],
      '2:1':['Above',{angle:2}],
      '2:2':['Right arm',{side:-1,yaw:-72,tilt:23}],
      '2:3':['Above',{angle:2}],
      '3:1':['Two weights',{angle:2,hands:2}],
      '3:2':['Above',{angle:2}],
      '3:3':['Above',{angle:2}],
    };
    let panels,active,exercise,duration,chosen;
    window.setup=idx=>{
      const e=EXERCISES[idx],k=key(e);
      const horizontal=onFloor(e,5),cols=horizontal?3:5;
      exercise=e;active=k;duration=repSeconds(e);chosen=idx;
      const W=1920,H=1080,pad=48,space=16;
      const width=Math.floor((W-2*pad-(cols-1)*space)/cols);
      const offset=(W-width*cols-space*(cols-1))*.5;
      const height=horizontal?326:696;
      const common=[1,2,3,4,5].filter(l=>onFloor(e,l)===horizontal).map(l=>cameraFor(e,l));
      const widest=Math.max(...common.map(a=>a.width)),bottom=Math.min(...common.map(a=>a.cy-a.height/2));
      const mainHeight=Math.max(...common.map(a=>a.cy+a.height/2))-bottom;
      const scale=Math.max(widest/width,mainHeight/height);
      const cy=bottom+mainHeight/2;
      panels=[];
      for(let i=0;i<(horizontal?6:5);i++){
        const l=Math.min(i+1,5),x=offset+i%cols*(width+space),y=horizontal?208+Math.floor(i/cols)*406:244;
        const note=i===5?detail[k][0]:notes[k][i];
        const options=i===5?detail[k][1]:{};
        if(i<5&&horizontal===onFloor(e,l)){
          const camera=cameraFor(e,l),cx=camera.cx;
          options.bounds=[cx,cy,scale*width/2,scale*height/2];
        }
        const timer=new TempoTimer({phases:phasesFor(e,l)});
        const {v,c}=renderers[i];
        c.width=Math.round(width*1.25);c.height=Math.round((k==='1:4'&&i===0?height*.46:height)*1.25);
        panels.push({l,x,y,width,height,note,options,timer,v,c});
      }
      return duration;
    };
    window.drawReview=t=>{
      if(window.lost)throw Error('WebGL context lost during export');
      const e=exercise;const idx=chosen;
      bar(0,0,1920,1080,paper);
      write('SEQUENCE  '+e.seq+'     /     EXERCISE  '+e.n,48,45,24,800,accent,'left','Hanken',2);
      write(e.name,46,121,68,750);
      write('Happy Body',1873,49,32,760,ink,'right');
      const start=1444;
      for(let i=0;i<18;i++){
        const ox=start+i*23+Math.floor(i/6)*9;
        bar(ox,76,18,7,i<idx?ink:i===idx?accent:line);
      }
      write('Movement study     '+numeric(idx+1)+' / 18',1873,120,25,600,muted,'right');
      for(const item of panels){
        const {l,x,y,width:w,height:h,note,options,timer,v,c}=item;
        const horizontal=h<500;
        const ty=horizontal?y-18:y-54;
        write('Level '+l,x,ty,30,780,accent);
        write(note,horizontal?x+119:x,y-18,26,540,muted,'left','Hanken',0,horizontal?w-300:w);
        v.draw(e,l,t,options);
        if(active==='1:4'&&l===1){
          ctx.drawImage(c,x,y,w,h*.46);
          write('Grip detail',x,y+h*.54-18,25,570,muted);
          const alt=renderers[5];
          if(alt.c.width!==c.width||alt.c.height!==c.height){alt.c.width=c.width;alt.c.height=c.height;}
          alt.v.draw(e,l,t,{focus:'upper',yaw:-147,tilt:26});
          ctx.drawImage(alt.c,x,y+h*.54,w,h*.46);
        }else ctx.drawImage(c,x,y,w,h);
        const cue=timer.compute(t*1000);
        const text=cue.label;
        const clr=cue.kind==='in'||cue.kind==='out'?accent:ink;
        write(text,x+w-6,ty,26,720,clr,'right','Hanken',0,horizontal?162:184);
        if(x>50)bar(x-9,ty-23,2,horizontal?27:63,line);
      }
      const ratio=Math.min(1,t/duration);
      bar(48,968,1824,6,line);
      bar(48,968,1824*ratio,6,accent);
      for(let i=1;i<duration;i++)bar(47+1824*(i/duration),967,3,9,paper);
      write(focus[active],48,1033,32,550,ink,'left','Hanken',0,1534);
      write(t.toFixed(1)+' / '+duration+' s',1872,1033,32,700,ink,'right');
      return main.toDataURL('image/jpeg',.969).split(',')[1];
    };
    return EXERCISES.map(e=>({key:key(e),name:e.name,seconds:repSeconds(e),seq:e.seq,n:e.n}));
  },font);
}

async function render(page,dir){
  const chapters=await prepare(page);
  const meta=dir+'/chapters.txt', movie=dir+'/comparison.mp4';
  const marks=[];
  let seconds=0;
  let data=';FFMETADATA1\ntitle=Happy Body • Movement study\n';
  for(const e of chapters){
    marks.push(seconds);
    const start=seconds;
    seconds+=e.seconds;
    data+='[CHAPTER]\nTIMEBASE=1/1000\nSTART='+start*1000+'\nEND='+seconds*1000+
      '\ntitle='+e.seq+'.'+e.n+' '+e.name+'\n';
  }
  fs.writeFileSync(meta,data);

  // Render at exact samples of the workout clock, independently of
  // wall time. Batches limit the memory used by each trip to the encoder.
  const child=spawn('ffmpeg',[
    '-nostdin','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-i','-','-i',meta,
    '-map','0:v:0','-map_metadata','1','-map_chapters','1','-an',
    '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','medium','-crf','16','-threads','4','-g',String(2*fps),
    '-force_key_frames',marks.join(','),'-color_primaries','bt709','-color_trc','bt709',
    '-colorspace','bt709','-movflags','+faststart',movie,
  ],{stdio:['pipe','ignore','inherit']});
  const done=once(child,'close');
  child.stdin.on('error',()=>child.kill());
  try{
    await page.exposeFunction('saveFrames',async frames=>{
      for(const jpg of frames){
        if(!child.stdin.writable)throw Error('Encoder closed while receiving frames');
        if(!child.stdin.write(Buffer.from(jpg,'base64')))await once(child.stdin,'drain');
      }
    });
    for(const [i,e] of chapters.entries()){
      await page.evaluate(async({i,fps})=>{
        const count=window.setup(i)*fps;
        for(let frame=0;frame<count;){
          const batch=[];
          for(let j=0;j<6&&frame<count;j++,frame++)batch.push(window.drawReview(frame/fps));
          await window.saveFrames(batch);
        }
      },{i,fps});
      console.log(e.key,e.name,e.seconds*fps,'frames');
    }
    child.stdin.end();
    assert.equal((await done)[0],0,'Encoder failed');
  }finally{
    if(child.exitCode===null)child.kill();
    await done;
  }

  // Keep any previous movie until the new file passes a full decode.
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',
    '-show_chapters','-show_format',movie]));
  assert.equal(info.chapters.length,chapters.length);
  for(const [i,entry] of info.chapters.entries()){
    assert.equal(+entry.start_time,marks[i]);
    assert.equal(+entry.end_time,marks[i]+chapters[i].seconds);
  }
  const video=info.streams.find(s=>s.codec_type==='video');
  assert.ok(!info.streams.some(s=>s.codec_type==='audio'));
  assert.deepEqual([video.width,video.height,video.avg_frame_rate],[1920,1080,fps+'/1']);
  assert.equal(+video.nb_frames,seconds*fps);
  assert.equal(+info.format.duration,seconds);
  execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',movie,'-map','0:v:0','-f','null','-']);
  fs.chmodSync(movie,0o600);
  fs.renameSync(movie,destination);
  console.log('Verified',destination,info.chapters.length,'chapters,',video.nb_frames,'frames');
}

(async()=>{
  for(const command of ['ffmpeg','ffprobe'])execFileSync(command,['-version']);
  fs.mkdirSync('reference',{recursive:true,mode:0o700});
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({serviceWorkers:'block'});
    const temp=fs.mkdtempSync('reference/.movie-');
    try{await render(page,temp);}finally{fs.rmSync(temp,{recursive:true,force:true});}
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
