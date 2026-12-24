import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followPlayer } from '../js/motion/follow.js';

// Run the media event handling without needing any of the private renders.
test('Follow pauses offscreen, catches up, and releases its player on exit or playback failure',async t=>{
  const doc=new EventTarget(), motion=new EventTarget();
  const changes=[];
  let video;
  const studio={classList:{toggle(){}},append:v=>{video=v;}};
  doc.getElementById=()=>({content:{children:Array.from({length:10},()=>({getAttribute:()=> 'example.mp4'}))}});
  doc.createElement=()=>({
    paused:true,readyState:4,duration:11,dataset:{},currentTime:0,playbackRate:1,
    pause(){this.paused=true;},
    async play(){this.paused=false;},
    remove(){this.removed=true;},
    setAttribute(){},removeAttribute(){},load(){},
  });
  Object.assign(globalThis,{document:doc,matchMedia:()=>motion,location:{hostname:'localhost'}});
  t.after(()=>{delete globalThis.document;delete globalThis.matchMedia;delete globalThis.location;});
  const follow=followPlayer(studio,state=>changes.push(state));
  const show=(ms,running=true)=>follow.update(5,{fraction:ms/11000,speed:1/11},running);
  show(0);
  assert.ok(!video.paused && video.muted && video.playsInline);
  await Promise.resolve();await Promise.resolve();
  doc.hidden=true;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.ok(video.paused);
  show(5500);
  doc.hidden=false;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.ok(!video.paused);
  assert.equal(video.currentTime,5.5);
  show(0,false);
  assert.ok(video.paused);
  assert.equal(video.currentTime,0);
  const old=video;
  motion.matches=true;
  motion.dispatchEvent(new Event('change'));
  assert.ok(old.removed);
  motion.matches=false;
  motion.dispatchEvent(new Event('change'));
  old.onerror();
  assert.ok(!video.removed);
  video.play=async()=>{throw new Error('playback blocked');};
  show(2700);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(video.removed);
  assert.deepEqual(changes,[true,false,true,false]);
  follow.dispose();
  motion.dispatchEvent(new Event('change'));
  assert.equal(changes.length,4);
});
