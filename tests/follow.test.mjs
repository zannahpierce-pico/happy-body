import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followPlayer } from '../js/motion/follow.js';
import { clipSource, installedSize, saveClips } from '../js/motion/clips.js';

// Run the media event handling without needing any of the private renders.
test('Follow pauses offscreen, catches up, and releases its player on exit or playback failure',async t=>{
  const doc=new EventTarget(), motion=new EventTarget();
  const changes=[];
  let video;
  const studio={classList:{toggle(){}},append:v=>{video=v;}};
  doc.getElementById=()=>null;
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

test('a missing video or failed save leaves the previous device pack intact',async t=>{
  globalThis.document={getElementById:()=>null};
  t.after(()=>{delete globalThis.document;});
  let abort=false,writes=0;
  const store={db:{transaction(){
    const tx={objectStore:()=>({put(){writes++;},delete(){}}),error:Error('no space')};
    queueMicrotask(()=>abort?tx.onabort():tx.oncomplete());
    return tx;
  }}};
  const clips=Array.from({length:10},(_,i)=>'data:video/mp4;base64,'+btoa('0000ftyp'+i));
  const pack=clips=>new Blob([JSON.stringify({format:'local-standing-tall-v1',clips})]);
  await saveClips(store,pack(clips));
  const first=clipSource(2);
  assert.equal(installedSize(),90);
  assert.notEqual(first,clipSource(2,true));
  await assert.rejects(saveClips(store,pack(clips.slice(1))));
  await assert.rejects(saveClips(store,pack([...clips.slice(0,9),'bad'])));
  assert.equal(writes,1);
  abort=true;
  await assert.rejects(saveClips(store,pack(clips)),/no space/);
  assert.equal(clipSource(2),first);
  abort=false;
  await saveClips(store,null);
  assert.equal(installedSize(),0);
});
