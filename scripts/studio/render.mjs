// Run "node scripts/studio/render.mjs" from the project root, or pass level
// numbers. The studio portrait and resulting media stay in ignored folders.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pipeline } from 'node:stream/promises';
import { sample, skeleton } from '../../js/motion/standing.js';

const requested = process.argv.slice(2).map(Number);
const levels = requested.length ? [...new Set(requested)] : [5, 3, 2, 1, 4];
if (!levels.every(n => Number.isInteger(n) && n >= 1 && n <= 5)) throw Error('Expected levels 1 to 5');
const queue = levels.flatMap(level=>[27,72].map(angle=>({level,angle})));
const dir = mkdtempSync(join(tmpdir(), 'hb-studio-'));
const src = 'generated_images/exec-0b8ed827-e4a9-4972-8965-5935c2166ed7.png';
const tex = join(dir, 'studio.rgb');
const head=join(dir,'head.rgb'),arm=join(dir,'arm.rgb'),cloth=join(dir,'cloth.rgb');
const charts = [
  [src, tex, 1024,1536],
  ['generated_images/exec-3ca978b7-d426-4591-81d9-401580f69bf7.png',head,1536,1024],
  ['generated_images/exec-a447b75b-ec8f-4f3f-877b-659621054aba.png',arm,1536,1024],
  ['generated_images/exec-aa03c860-b5a4-4adc-ba9f-03f7caa113b5.png',cloth,1024,1536]
];
const renderer = join(dir, 'render');
const width = 720, height = 1280, fps = 60;
const probe = file => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=nb_frames,duration,width,height', '-of', 'json', file])).streams[0];

function line(level, t) {
  const p = sample(level, t);
  const b = skeleton(p, 1);
  const seconds=level===5?t:t*5.5;
  const blinkAt=at=>Math.max(0,Math.min(1,(seconds-at+.08)/.08,(at+.145-seconds)/.12));
  const blink=Math.max(blinkAt(level===5 ? .94 : .54),blinkAt(level===5?9.72:4.99));
  return [p.arm, p.stretch, p.breath, p.toes, blink, ...b.shoulder, ...b.elbow, ...b.hand, ...b.axis].join(' ') + '\n';
}
async function render({level,angle}) {
  const file = 'Standing-Tall-L' + level + (angle===72?'-side':'') + '.mp4';
  const dst = join(dir, file);
  const duration = level === 5 ? 11 : 5.5;
  const count = duration * fps;
  const frames = Array.from({length:count}, (_, i) => line(level, level === 5 ? i/fps : i/count));
  const job = spawn(renderer, [tex, width, height, 2, angle, 36,head,arm,cloth], {stdio:['pipe', 'pipe', 'inherit']});
  const encoder = spawn('ffmpeg', ['-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s', width+'x'+height,
    '-framerate',fps,'-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','fast','-crf','17',
    '-pix_fmt','yuv420p','-g','15','-bf','0','-movflags','+faststart',dst], {stdio:['pipe','ignore','inherit']});
  try {
    const [[a],[b]] = await Promise.all([once(job,'close'), once(encoder,'close'),
      pipeline(frames,job.stdin),pipeline(job.stdout,encoder.stdin)]);
    if (a || b) throw Error('Render failed for ' + file);
    const info = probe(dst);
    if (+info.nb_frames !== count || +info.duration !== duration || info.width !== width || info.height !== height)
      throw Error('Incomplete video for ' + file);
    renameSync(dst, join('reference',file));
    console.log(file, info);
  } finally {
    if(job.exitCode===null)job.kill();
    if(encoder.exitCode===null)encoder.kill();
  }
}
try {
  mkdirSync('reference',{recursive:true});
  for(const [image,target,w,h] of charts){
    const input=probe(image);
    if (input.width!==w || input.height!==h) throw Error('Wrong dimensions for '+image);
    execFileSync('ffmpeg',['-v','error','-i',image,'-f','rawvideo','-pix_fmt','rgb24',target]);
  }
  execFileSync(process.env.CXX || 'clang++',['-O3','-std=c++17','scripts/studio/render.cpp','-o',renderer]);
  const jobs = await Promise.allSettled(Array.from({length:4}, async () => {
    while(queue.length) await render(queue.shift());
  }));
  for(const job of jobs)if(job.status === 'rejected')throw job.reason;
} finally {
  rmSync(dir,{recursive:true,force:true});
}
