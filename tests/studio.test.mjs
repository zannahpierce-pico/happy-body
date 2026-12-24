// Optional private checks. No studio media or book files in the test data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sample, skeleton } from '../js/motion/standing.js';

test('the one-second lift moves through shoulder height and slows into the hold', () => {
  const y=t=>skeleton(sample(5,t),1).hand[1];
  assert.ok(y(2.12)>y(2)+1);
  assert.ok(y(2.46)<y(2.5)-1 && y(2.54)>y(2.5)+1);
  assert.ok(y(2.87)<y(3)-1);
  for (let i=0;i<=60;i++){
    const t=i/60;
    const up=sample(5,2+t), down=sample(5,9-2*t);
    assert.ok(Math.abs(up.arm-down.arm)<1e-6);
  }
});

const names=['','-side'].flatMap(suffix=>[1,2,3,4,5].map(n=>'reference/Standing-Tall-L'+n+suffix+'.mp4'));
const local=names.some(file=>existsSync(file));
const cxx=process.env.CXX||'clang++';
test('the studio figure keeps its proportions, heel contact, armhole and wrist joins across levels',
  {skip:spawnSync(cxx,['--version']).status!==0}, t=>{
  const dir=mkdtempSync(join(tmpdir(),'hb-geometry-'));
  try {
    const bin=join(dir,'check');
    execFileSync(cxx,['-O3','-std=c++17','tests/studio-geometry.cpp','-o',bin]);
    const poses=[];
    for(let level=1;level<=5;level++){
      for(let frame=0;frame<=120;frame++){
        const p=sample(level,frame*(level===5?11:1)/120);
        const b=skeleton(p,1);
        poses.push([p.arm,p.stretch,p.breath,p.toes,0,...b.shoulder,...b.elbow,...b.hand,...b.axis].join(' '));
      }
    }
    t.diagnostic(execFileSync(bin,[],{encoding:'utf8',input:poses.join('\n')}).trim());
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});

test('private clips have two synchronized angles and stay in frame', {skip:!local}, () => {
  const w=108,h=192, area=w*h;
  for(const [i,file] of names.entries()){
    const full=i%5===4, frames=full?660:330;
    const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]));
    assert.equal(info.streams.length,1);
    const v=info.streams[0];
    assert.deepEqual([v.codec_name,v.width,v.height,v.avg_frame_rate,+v.duration,+v.nb_frames],
      ['h264',720,1280,'60/1',frames/60,frames],file);
    const buf=execFileSync('ffmpeg',['-v','error','-i',file,'-vf','scale='+w+':'+h,'-pix_fmt','gray',
      '-f','rawvideo','pipe:1'],{maxBuffer:area*(frames+1)});
    assert.equal(buf.length,frames*area);
    for(let k=0;k<frames;k++){
      const row=k*area;
      for(let y=0;y<h;y++){
        const x=row+y*w;
        if(buf[x]<120 || buf[x+w-1]<120)assert.fail(file+' hits edge at '+k);
      }
      if(buf.subarray(row,row+w).some(value=>value<110))assert.fail(file+' cropped top at '+k);
    }
    function difference(a,b){
      let amount=0;
      for(let j=0;j<area;j++)amount+=Math.abs(buf[a*area+j]-buf[b*area+j]);
      return amount/area;
    }
    assert.ok(difference(0,full?320:165)>1,file+' lacks motion');
    assert.ok(difference(0,frames-1)<1,file+' does not settle back to setup');
    if(full){
      assert.ok(difference(188,232)<.3,file+' moved during overhead pause');
      assert.ok(difference(312,415)<.3,file+' moved during hold');
      assert.ok(difference(185,310)>.55,file+' missing reach');
    }
  }
});

test('the private copy and the installable video pack match each level and camera', {skip:!local},()=>{
  const html=readFileSync('reference/Happy-Body.html','utf8');
  const pack=JSON.parse(readFileSync('reference/Standing-Tall-Motion.json','utf8'));
  assert.equal(pack.format,'local-standing-tall-v1');
  assert.equal(pack.clips.length,names.length);
  const embedded=html.split('<template id="studio-motion">')[1].split('</template>')[0];
  const clips=[...embedded.matchAll(/src="data:video\/mp4;base64,([^"]+)"/g)];
  assert.equal(clips.length,names.length);
  for(const [i,file] of names.entries()){
    assert.ok(pack.clips[i]==='data:video/mp4;base64,'+clips[i][1],file);
    assert.ok(Buffer.from(clips[i][1],'base64').equals(readFileSync(file)),file);
  }
});
