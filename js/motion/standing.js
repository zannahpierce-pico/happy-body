// Standing Tall, figure 8.1. The photographs name *poses*, not elapsed times.
// All lengths in cm. +Y up, +Z forward. The right and left limbs mirror in X.
export const routes = [[], ['1','2','5'], ['1','2','3b','5'], ['1','2','3a','5'],
  ['1','2','3','5'], ['1','2','3','4','5']];
export const peak = level => routes[level].at(-2);
export const labels = {
  1: 'Set up', 2: 'Shoulder height', '3b': 'Eye level', '3a': 'Higher partial lift',
  3: 'Overhead', 4: 'Reach and balance', 5: 'Return and release',
};
export const isTall = e => e?.images.kind === 'standingTall';
export const poseKey = step => '1:1:' + ({'3a':'level:2', '3b':'level:1'}[step] || 'step:' + (Number(step) - 1));

// Preserve the existing rep window for shorter versions. Never give the
// pause/stretch/hold instructions when the level omits step 4.
export function workoutPhases(e, level) {
  if (!isTall(e) || level === 5) return e.phases;
  const middle = e.phases.slice(1,-1).reduce((sum,p) => sum+p[1],0);
  return [e.phases[0], ['Lift and return', middle, 'move'], e.phases.at(-1)];
}

// Levels 1–4 are filmed as one continuous lift and return. The movement
// occupies 15%–88% of the clip. Fit that interval to the middle phase of
// the existing 11-second rep, keeping its inhale and exhale in place.
const liftStart=.15, liftEnd=.88;
const partialBounds=[0,liftStart,liftEnd,1];
export function workoutPosition(level,t) {
  const bounds=level===5 ? null : partialBounds;
  const i=t?.phaseIdx??0;
  const start=bounds?bounds[i]:0;
  const length=bounds?bounds[i+1]-start:1;
  const fraction=!t?0:bounds?start+length*t.phaseProgress:t.repProgress;
  const seconds=bounds?(t?.phaseSeconds??2):11;
  return {fraction,speed:length/seconds,time:level===5?fraction*11:fraction};
}

export function cue(step, level) {
  return ({
    1: 'Feet under hips. Lift the chest, inhale, then curl the toes up and brace the abdominals and glutes.',
    2: 'Hold the breath. Bring the hands to shoulder height without moving the elbows back. ' +
      (level === 1 ? 'Lower from here.' : 'Continue without a pause.'),
    '3b': 'Stop at eye level with the elbows bent. Lower from here.',
    '3a': 'Lift a little higher than eye level. Keep the elbows bent as in 3a, then lower.',
    3: 'Straighten the elbows overhead. Keep hands shoulder-width apart and weights parallel. ' +
      (level === 5 ? 'Pause for one second.' : 'Lower from here.'),
    4: 'Shift onto the heels, reach higher and tip the wrists back slightly, all together. Front ends higher. Hold for two seconds.',
    5: (level === 5 ? 'Release the reach and settle the feet. ' : '') +
       'Lower without swinging the elbows back. Exhale, uncurl the toes and release the abdominals and glutes.',
  })[step];
}

export const fullCues = [
  'Lift the chest, curl the toes up and brace.',
  'Pass the shoulders without stopping. Keep the elbows forward.',
  'Straight elbows, hands shoulder-width apart, weights parallel.',
  'Shift onto the heels and reach up. Tip the wrists back slightly.',
  'Balance on the heels. Front ends of the weights slightly higher.',
  'Release the reach and settle the feet. Keep elbows from swinging back.',
  'Uncurl the toes. Release the abdominals and glutes.',
];
export const clamp = v => Math.max(0, Math.min(1, v));
function smooth(t) { const a = clamp(t); return a*a*(3-2*a); }

// The level 5 slider is in seconds. In 1–4 it is a fraction of the path for
// slow study only. Shoulder passage within the one-second lift is interpolated.
export function markers(level) {
  return level === 5 ? {1:0, 2:2.5, 3:3, 4:5, 5:11}
    : {1:0, 2:level === 1 ? 0.5 : 0.325, [peak(level)]:0.5, 5:1};
}
export function sample(level, at) {
  const full = level === 5;
  const t = Math.min(full ? 11 : 1, Math.max(0,at));
  const stretch = full ? smooth(t-4)*(1-smooth((t-7)/0.65)) : 0;
  const breath = full ? smooth(t/2)*(1-smooth((t-9)/2)) : smooth(t/.15)*(1-smooth((t-.88)/.12));
  const toes = full ? smooth((t-1.42)/.58)*(1-smooth((t-9)/1.2)) : smooth((t-.08)/.08)*(1-smooth((t-.87)/.13));
  // The joint curves already ease both ends. Easing twice bunches most of
  // the curl and press into the middle of the one-second ascent.
  const lift = full ? clamp(t-2)*(1-clamp((t-7)/2)) : clamp((t-liftStart)/(.5-liftStart))*(1-clamp((t-.5)/(liftEnd-.5)));
  const arm = level === 1 ? .5*smooth(lift) : lift;
  const step = full ? t<2?'1':t<2.76?'2':t<4?'3':t<7?'4':'5'
    : t<.15?'1':t>.5?'5':(t<.42 && level>1)?'2':peak(level);
  return {arm, stretch, breath, toes, step, level};
}

const rad = Math.PI/180;
const lerp = (a,b,t) => a+(b-a)*t;
// Two cubic segments with a common derivative at the shoulder crossing.
// A straight blend of two rotations would snap the wrists at this point.
function through(t, start, mid, end, slope) {
  const u=t<.5?2*t:2*t-1;
  const v=1-u;
  return t<.5 ? lerp(start,mid,smooth(u))-slope*u*u*v
    : lerp(mid,end,smooth(u))+slope*u*v*v;
}
const vec = (length, pitch, spread, side) => {
  const angle = pitch*rad, yaw = spread*rad;
  return [side*length*Math.sin(angle)*Math.sin(yaw), -length*Math.cos(angle), length*Math.sin(angle)*Math.cos(yaw)];
};
export const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export function skeleton(state, side) {
  const { arm, stretch, breath, level } = state;
  const curl = Math.min(1,arm*2);
  const press = Math.max(0,arm*2-1);
  const partial = level===2 || level===3;
  const endPitch = level===2 ? 67 : level===3 ? 98 : 180;
  const shift = -3.7*stretch;
  const chest = .9*breath;
  // Let the shoulder roll forward in the curl and turn up during the
  // press. Travel around the face in the plane of the shoulder blade.
  const span = through(arm,16.55,15.85,partial?15.9:15.45,0);
  const shoulder = [side*span, 138.6+chest+1.1*smooth(press)+2.4*stretch,
    shift+.7*breath+through(arm,0,1.45,partial?1.05:0,0)];
  const pitch = through(arm,9.15,26,endPitch,partial?34:55);
  const bearing = through(arm,83,48,partial?51:54,0);
  const elbow = add(shoulder,vec(30,pitch,bearing,side));
  const gripPitch = through(arm,2,164,partial?168:180,partial?12:46);
  // Keep the dumbbells beside the body on the way up. Move out around
  // the head and finish parallel, above the shoulders, on the full press.
  const arc = level===2 ? 0 : level===3 ? 4.7 : 11.85;
  const handX = through(arm,23.75,25.75,partial?(level===2?33.25:31.5):15.45,4)
    + arc*Math.sin(press*Math.PI)**2;
  const dx = side*handX-elbow[0];
  const r = Math.sqrt(32.4**2-dx*dx);
  const hand = add(elbow,[dx,-r*Math.cos(gripPitch*rad),r*Math.sin(gripPitch*rad)]);
  // The handles rotate with the hands during the curl. The overhead tilt
  // raises the front end in world coordinates and is only present in step 4.
  const tilt = (180*smooth(curl)+7*stretch)*rad;
  return {shoulder,elbow,hand,shift,chest,tilt,axis:[0,Math.sin(tilt),Math.cos(tilt)]};
}
