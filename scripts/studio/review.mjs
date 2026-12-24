// Keep the shared review and detail frame tied to the very same encoded
// motion as the app. Neither file is embedded in the private build.
import { execFileSync } from 'node:child_process';
import { renameSync, rmSync } from 'node:fs';

const run=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{stdio:'inherit'});
const main='reference/Standing-Tall-L5.mp4';
const side='reference/Standing-Tall-L5-side.mp4';
const tmp='reference/.standing-tall-review-'+process.pid;
const review='reference/Standing-Tall-Review.mp4';
const detail='reference/Standing-Tall-Detail.png';
try {
  run('-i',main,'-i',side,'-filter_complex',
      '[0:v]crop=620:1280:50:0[a];[1:v]crop=620:1280:74:0[b];[a][b]hstack=inputs=2:shortest=1',
      '-an','-c:v','libx264','-threads','3','-preset','fast','-crf','15',
      '-pix_fmt','yuv420p','-movflags','+faststart',tmp+'.mp4');
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',tmp+'.mp4']));
  const [stream]=probe.streams;
  if(stream.nb_frames!=='660'||+stream.duration!==11||stream.width!==1240||stream.height!==1280)
    throw Error('Both angles need a complete 11-second rep');
  // Setup, full reach and side view of the same reach. Keep the floor,
  // camera scale and full figure visible across all three panels.
  run('-i',main,'-ss','5','-i',main,'-ss','5','-i',side,'-filter_complex',
      '[0:v]crop=420:1280:150:0[a];[1:v]crop=420:1280:150:0[b];'+
      '[2:v]crop=420:1280:150:0[c];[a][b][c]hstack=inputs=3',
      '-frames:v','1',tmp+'.png');
  renameSync(tmp+'.mp4',review);
  renameSync(tmp+'.png',detail);
} finally {
  for(const ext of ['.mp4','.png'])rmSync(tmp+ext,{force:true});
}
