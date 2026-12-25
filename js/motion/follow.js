// TempoTimer owns the workout. The muted video follows its position and
// cannot complete a rep, log a set, or play over the app's spoken cues.
import { clipSource } from './clips.js';

export function followPlayer(studio, onDisplay) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let video, target, level, visible=false, failed=false, starting=false, buffering;
  function display(show) {
    if (show===visible) return;
    visible=show;
    studio.classList.toggle('film',show);
    if (video) video.hidden=!show;
    onDisplay(show);
  }
  function release() {
    clearTimeout(buffering);
    buffering=null;
    display(false);
    if (!video) return;
    const old=video;
    video=null;
    starting=false;
    old.pause();
    old.remove();
    old.removeAttribute('src');
    old.load();
  }
  function fail() {
    failed=true;
    release();
  }
  function align() {
    const v=video;
    if (!v || !target) return;
    const active=target.play && target.speed>0 && !document.hidden;
    if (!active && !v.paused) v.pause();
    if (v.readyState>=1 && Number.isFinite(v.duration)) {
      const at=Math.min(target.fraction*v.duration,Math.max(0,v.duration-1/60));
      const rate=target.speed*v.duration;
      if (rate>0 && Math.abs(v.playbackRate-rate)>.001) v.playbackRate=rate;
      // Let the decoder run normally between seeks. Also catch a rewind
      // on a paused rep, background jumps and late starts after buffering.
      if (Math.abs(v.currentTime-at)>(active ? .075 : .017) && (!v.seeking || !active)) v.currentTime=at;
      if (v.readyState>=2 && !v.seeking && !buffering) display(true);
      if (v.ended && target.fraction>.97) return;
    }
    if (!active || !v.paused || starting) return;
    starting=true;
    v.play().catch(err=>{
      if (video===v && err.name!=='AbortError') fail();
    }).finally(()=>{if(video===v)starting=false;});
  }
  function refresh() {
    if (motion.matches || failed || !level) return release();
    if (!video) {
      const url=clipSource(level);
      if (!url) return;
      const v=video=document.createElement('video');
      v.hidden=true;
      v.muted=true;
      v.playsInline=true;
      v.preload='auto';
      v.setAttribute('aria-hidden','true');
      v.dataset.clip=String(level);
      const ready=()=>{
        if (video!==v) return;
        clearTimeout(buffering);
        buffering=null;
        align();
      };
      v.onloadedmetadata=v.onloadeddata=v.oncanplay=v.onplaying=v.onseeked=ready;
      v.onwaiting=v.onstalled=()=>{
        if (video!==v || buffering || v.readyState>=3) return;
        buffering=setTimeout(()=>{if(video===v && v.readyState<3)display(false);},300);
      };
      v.onerror=()=>{if(video===v)fail();};
      studio.append(v);
      v.src=url;
      v.load();
    }
    align();
  }
  document.addEventListener('visibilitychange',align);
  motion.addEventListener('change',refresh);
  return {
    update(next,position,play) {
      target={...position,play};
      if (level!==next) {
        release();
        level=next;
        failed=false;
        refresh();
      } else align();
    },
    dispose() {
      document.removeEventListener('visibilitychange',align);
      motion.removeEventListener('change',refresh);
      release();
    },
  };
}
