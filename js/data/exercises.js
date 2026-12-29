// The Happy Body — 18 exercises (chapter 8), captured as data.
// Phases: [label, seconds, kind]. kind drives the audio cue and colour:
//   in = inhale, move = positive movement, pause, stretch, hold, lower = negative, out = exhale
// stepOf: one entry per phase, the step (0-based) the timer shows during it. An array
// spreads several steps evenly over that phase's seconds (a 1 s lift that is two steps).
// levelSteps: the steps whose end position a level below 5 changes; the timer shows the
// level's picture there instead of the full movement's.

const P = {
  in: ['Inhale', 2, 'in'],
  out: ['Exhale', 2, 'out'],
  pause: ['Pause', 1, 'pause'],
  stretch: ['Stretch', 1, 'stretch'],
};
const hold = (s) => ['Hold', s, 'hold'];
const move = (label, s) => [label, s, 'move'];
const lower = (label, s) => [label, s, 'lower'];

// Shared text
const BOW_STEPS = [
  'Start position: dumbbell in each hand, arms hanging in front. Lift chest, breathe in, curl toes, lock knees, tighten abs.',
  'Holding your breath, knees locked, bend forward until the dumbbells touch the floor.',
  'Stand up without pausing, squeezing your glutes at the top.',
  'Rise onto your toes, pull shoulders up to your ears, hold for 2 seconds.',
  'In one continuous motion: release, lower, exhale, uncurl toes.',
];
const BOW_LEVELS = [
  'Bend only to mid-thigh.',
  'Bend to the knees.',
  'Bend to mid-shin.',
  'Bend to the ankles.',
  'Full bend: dumbbells touch the floor.',
];
const BOW_WHY = 'Hamstrings, lower back, calves; balance on the toes.';
const TOWER_LEVELS = [
  'Slight squat only.',
  'Squat down to a high bench or chair.',
  'Squat to a lower bench.',
  'Squat to a low bench, just above full depth.',
  'Full squat, no bench.',
];

export const EXERCISES = [
  // ───────────── Sequence 1 ─────────────
  {
    seq: 1, n: 1, name: 'Standing Tall', lift: true, pct: 100, hands: 'each hand',
    setup: 'Dumbbell in each hand, feet directly under hips, arms at your sides. Lift your chest, take a deep breath, curl your toes up, tighten abs and glutes.',
    steps: [
      'Start position: dumbbell in each hand, feet directly under hips, arms at your sides. Lift your chest, take a deep breath, curl your toes up, tighten abs and glutes.',
      'Holding your breath, bring hands to shoulder level without letting elbows go back.',
      'Continue without a pause. Extend overhead with straight elbows, hands shoulder-width apart and weights parallel.',
      'Pause overhead, then shift onto both heels, reach higher and gently tip both wrists back together. Front ends of the weights slightly higher. Hold for two seconds.',
      'Release the reach and settle the feet. Lower without drawing the elbows back. Exhale, uncurl toes and release the abdominals and glutes.',
    ],
    levels: [
      'Lift to shoulder height, then lower.',
      'Lift to eye level with bent elbows (3b), then lower.',
      'Lift slightly higher than eye level with elbows still bent (3a), then lower.',
      'Straighten the arms overhead, then lower without the extra reach or heel shift.',
      'Pause overhead, then add the heel shift, reach, wrist tip and two-second balance.',
    ],
    phases: [P.in, move('Lift', 1), P.pause, P.stretch, hold(2), lower('Lower', 2), P.out],
    stepOf: [0, [1, 2], 2, 3, 3, 4, 4],
    levelSteps: [2, 3],
    why: 'Shoulders and thoracic posture; balance on the heels.',
    images: { kind: 'standingTall' },
  },
  {
    seq: 1, n: 2, name: 'Cresting Wave', lift: false,
    setup: 'On your back, arms overhead on the floor, legs straight up. Deep breath, curl toes toward your face, tighten abs.',
    steps: [
      'Start position: on your back, arms overhead on the floor, legs straight up. Deep breath, curl toes toward your face, tighten abs.',
      'Raise arms and head to touch your toes, then pause.',
      'Reach one more inch, tightening the lower abs.',
      'In one continuous motion: lower, exhale, release.',
    ],
    levels: [
      'Keep your ankles crossed and lift only your head and shoulders.',
      'Look up, reach fingers to the ceiling.',
      'Look at your toes and touch the middle of each calf with your thumbs.',
      'Touch the toes, but skip the extra inch.',
      'Touch your toes, pause, then reach an inch past them.',
    ],
    phases: [P.in, move('Raise', 1), P.pause, P.stretch, hold(1), lower('Lower', 1), P.out],
    stepOf: [0, 1, 1, 2, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Abdominals; back flexibility.',
    images: { kind: 'crestingWave' },
  },
  {
    seq: 1, n: 3, name: 'Take Off', lift: false,
    setup: 'On your belly, arms at your sides with palms up, head turned to one side. Inhale, tighten abs, glutes and hamstrings.',
    steps: [
      'Start position: on your belly, arms at your sides with palms up, head turned to one side. Inhale, tighten abs, glutes and hamstrings.',
      'Arms relaxed, hands and feet on the floor, raise your upper body while turning your face down. Pause for 1 second.',
      'Rise another inch or two, from the waist.',
      'In one continuous motion: lower, turn your head to the other side, exhale.',
    ],
    levels: [
      'Use your arms to lift your nose a few inches off the floor.',
      'Turn your face down and lift a quarter of the way, arms relaxed.',
      'Turn your face down and lift your upper body halfway.',
      'Turn your face down and lift fully without the extra rise.',
      'Turn your face down as you lift. Pause, then rise another inch or two.',
    ],
    phases: [P.in, move('Raise', 1), P.pause, move('Extend', 1), lower('Lower', 1), P.out],
    stepOf: [0, 1, 1, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Lumbar spine; back flexibility and neck range.',
    images: { kind: 'takeOff' },
  },
  {
    seq: 1, n: 4, name: 'Tapping Hammer', lift: true, pct: 150, hands: 'one dumbbell, both hands',
    setup: 'One dumbbell held between your thumbs, raised over and behind your head so the lower end is at shoulder height. Lift chest, breathe in, curl toes, tighten abs and glutes.',
    steps: [
      'Start position: one dumbbell between your thumbs, raised over and behind your head so the lower end is at shoulder height. Lift chest, breathe in, curl toes, tighten abs and glutes.',
      'Holding your breath, press straight up and lock the elbows. Pause.',
      'Shift onto your heels, stretch to the ceiling, hold for 2 seconds.',
      'In one continuous motion: lower, exhale, release.',
    ],
    levels: [
      'Lift the horizontal weight above your chest, then reach higher.',
      'Press the horizontal weight overhead without shifting onto your heels.',
      'Press the vertical weight overhead without shifting onto your heels.',
      'Press the horizontal weight overhead. Balance on your heels for two seconds.',
      'Press the vertical weight overhead. Balance on your heels for two seconds.',
    ],
    phases: [P.in, move('Lift', 1), P.pause, P.stretch, hold(2), lower('Lower', 2), P.out],
    stepOf: [0, 1, 1, 2, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Triceps, shoulder blades and wrists; balance on the heels.',
    images: { kind: 'tappingHammer' },
  },
  {
    seq: 1, n: 5, name: 'Sitting Tower', lift: true, pct: 200, hands: 'one dumbbell at the chin',
    setup: 'Feet shoulder-width, toes turned out. One dumbbell held under the chin, resting on the shoulders, elbows forward. Lift chest, breathe in, flex abs, curl toes. Two dumbbells are allowed.',
    steps: [
      'Start position: feet shoulder-width, toes turned out, dumbbell under the chin resting on the shoulders, elbows forward. Lift chest, breathe in, flex abs, curl toes.',
      'Holding your breath, squat all the way down without leaning forward, dropping the elbows or lifting the heels.',
      'Stand up immediately. Exhale and release.',
    ],
    levels: TOWER_LEVELS,
    phases: [P.in, move('Squat & stand', 2), P.out],
    stepOf: [0, [1, 2], 2],
    levelSteps: [1],
    why: 'Thighs, glutes and lower back; joint flexibility.',
    images: { kind: 'sittingTower' },
  },
  {
    seq: 1, n: 6, name: 'Take a Bow', lift: true, pct: 150, hands: 'each hand',
    setup: 'Dumbbell in each hand, feet wide with toes out 45°, arms hanging in front. Lift chest, breathe in, curl toes, lock knees, tighten abs.',
    steps: BOW_STEPS,
    levels: BOW_LEVELS,
    phases: [P.in, move('Bend', 1), move('Lift', 1), P.stretch, hold(2), lower('Lower', 1), P.out],
    stepOf: [0, 1, 2, 3, 3, 4, 4],
    levelSteps: [1],
    why: BOW_WHY,
    images: { kind: 'bow', stance: 'wide' },
  },

  // ───────────── Sequence 2 ─────────────
  {
    seq: 2, n: 1, name: 'Opening Wide', lift: true, pct: 50, hands: 'each hand',
    setup: 'Two dumbbells on the floor, parallel, an arm\'s length apart. Lie between them at shoulder level with one in each hand. Inhale, tighten abs and glutes, rotate ankles, curl toes toward your face.',
    steps: [
      'Start position: lying between the dumbbells at shoulder level, one in each hand. Inhale, tighten abs and glutes, rotate ankles, curl toes toward your face.',
      'Holding your breath, lock the elbows and lift the dumbbells straight up until they are shoulder-width apart. Pause.',
      'Stretch further toward the ceiling.',
      'In one continuous motion: return to the floor, uncurl toes, exhale.',
    ],
    levels: [
      'Bend your elbows to 90°, press straight up, then lower your elbows.',
      'Bend your elbows to 90°, press straight up and reach higher.',
      'Lift the weights to shoulder width with your elbows slightly bent.',
      'Lift with straight arms to shoulder width. Skip the extra reach.',
      'Lift with straight arms to shoulder width, then reach higher.',
    ],
    phases: [P.in, move('Lift', 1), P.pause, P.stretch, hold(1), lower('Lower', 2), P.out],
    stepOf: [0, 1, 1, 2, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Front deltoids and chest; flexibility of deltoids, chest and biceps.',
    images: { kind: 'openingWide' },
  },
  {
    seq: 2, n: 2, name: 'Shifting Wave', lift: false, alternate: true,
    setup: 'On your back, arms overhead, legs straight up. Rotate ankles, curl toes, look at your toes, take a deep breath.',
    steps: [
      'Start position: on your back, arms overhead, legs straight up. Rotate ankles, curl toes, look at your toes, take a deep breath.',
      'Extend one arm alongside your body, palm open. Raise your head and the other arm to touch the toes of the opposite foot. Pause.',
      'Tighten abs and stretch both arms an inch or two.',
      'Release, lower, exhale. Alternate sides each rep.',
    ],
    levels: [
      'Hands behind head, legs crossed. Raise your head and one shoulder, elbow up.',
      'Point one arm straight up and extend the other by your side.',
      'Touch your palm to the outside of the opposite calf.',
      'Reach for the opposite toes without the extra stretch.',
      'Touch the opposite toes and stretch both arms another inch or two.',
    ],
    phases: [P.in, move('Raise', 1), P.pause, P.stretch, hold(1), lower('Lower', 1), P.out],
    stepOf: [0, 1, 1, 2, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Obliques; back flexibility.',
    images: { kind: 'shiftingWave' },
  },
  {
    seq: 2, n: 3, name: 'Fly Up', lift: false,
    setup: 'On your belly, head to one side, hands on the floor just above your head. Inhale.',
    steps: [
      'Start position: on your belly, head to one side, hands on the floor just above your head. Inhale.',
      'Elbows on the floor, raise your upper body until you look straight ahead. Pause for 1 second.',
      'Looking up, raise your head another inch or two.',
      'Lower, turning your face the other way, and exhale.',
    ],
    levels: [
      'Raise while looking down at the floor.',
      'Raise while looking at your fingertips.',
      'Raise while looking just in front of your fingertips.',
      'Raise until you look straight ahead, without the extra rise.',
      'Lift until you look straight ahead, then look up and lift a little higher.',
    ],
    phases: [P.in, move('Raise', 1), P.pause, move('Extend', 1), lower('Lower', 1), P.out],
    stepOf: [0, 1, 1, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Upper back and rib cage; neck range.',
    images: { kind: 'flyUp' },
  },
  {
    seq: 2, n: 4, name: 'Rocking Trunk', lift: true, pct: 200, hands: 'one dumbbell, one arm', perArm: true,
    setup: 'Feet shoulder-width with the dumbbell on the floor between them. Bend until your back is parallel to the floor, one hand on the same-side knee, twist so the other hand reaches the dumbbell. Inhale, flex abs, curl toes.',
    steps: [
      'Start position: bent until your back is parallel to the floor, one hand on the same-side knee, twisted so the other hand reaches the dumbbell. Inhale, flex abs, curl toes.',
      'Holding your breath, lift the dumbbell by raising the arm and untwisting until its back end is level with the upper thigh. Pause.',
      'Keeping the arm fixed to the torso, twist up another 2–3 inches.',
      'In one continuous motion: return to the floor, exhale, release. Reps are split evenly between arms.',
    ],
    levels: [
      'Support your hand at knee height and the dumbbell at mid-calf height.',
      'Support your hand at mid-calf height. Skip the extra twist.',
      'Support your hand at mid-calf height. Include the extra twist.',
      'Lift to upper thigh height without the extra twist.',
      'Lift to upper thigh height, pause, then twist up another 2–3 inches.',
    ],
    phases: [P.in, move('Lift', 1), P.pause, move('Twist', 1), lower('Return', 2), P.out],
    stepOf: [0, 1, 1, 2, 3, 3],
    levelSteps: [0, 3],
    why: 'Deltoids and lats; rib cage flexibility.',
    images: { kind: 'rockingTrunk' },
  },
  {
    seq: 2, n: 5, name: 'Rising Tower', lift: true, pct: 100, hands: 'each hand',
    setup: 'Dumbbells at your sides, feet shoulder-width, toes out. Lift chest, inhale, flex abs, curl toes.',
    steps: [
      'Start position: dumbbells at your sides, feet shoulder-width, toes out. Lift chest, inhale, flex abs, curl toes.',
      'Without the elbows going back, curl the dumbbells up, parallel, until the arms are at a right angle.',
      'Continue curling up to chin level.',
      'Rotate the arms backward until the dumbbells are directly above the shoulders.',
      'Press overhead to lockout.',
      'Squat without bending forward or lifting the heels.',
      'Stand up immediately, without leaning forward or lifting the heels.',
      'Lower to chin level.',
      'Rotate the arms forward.',
      'Lower in front until the arms are at a right angle.',
      'Lower to the start without the elbows going back. Exhale, release.',
    ],
    levels: TOWER_LEVELS,
    phases: [P.in, move('Press', 1), move('Squat', 1), move('Stand', 1), lower('Lower', 2), P.out],
    prepSteps: [1, 2, 3], // Selectable in Learn before the first timed target.
    stepOf: [0, 4, 5, 6, [7, 8, 9, 10], 10],
    levelSteps: [5],
    why: 'Thighs, glutes, lower back and deltoids; ankle, knee, hip, shoulder and wrist flexibility.',
    images: { kind: 'risingTower' },
  },
  {
    seq: 2, n: 6, name: 'Encore Bow', lift: true, pct: 150, hands: 'each hand',
    setup: 'Feet under your hips, a dumbbell at each side. Lift chest, inhale, curl toes, lock knees and tighten abs.',
    steps: ['Feet under your hips, a dumbbell at each side. Lift chest, inhale, curl toes, lock knees and tighten abs.', ...BOW_STEPS.slice(1)],
    levels: BOW_LEVELS,
    phases: [P.in, move('Bend', 1), move('Lift', 1), P.stretch, hold(2), lower('Lower', 1), P.out],
    stepOf: [0, 1, 2, 3, 3, 4, 4],
    levelSteps: [1],
    why: BOW_WHY,
    images: { kind: 'bow', stance: 'hip' },
  },

  // ───────────── Sequence 3 ─────────────
  {
    seq: 3, n: 1, name: 'Lying Long', lift: true, pct: 150, hands: 'one dumbbell, both hands',
    setup: 'One dumbbell on the floor. Lie face up with it above your head, one end in each hand. Inhale, tighten abs and glutes, rotate ankles, curl toes toward your face. If using two dumbbells, start with a quarter of the original weight in each hand, palms up on the floor.',
    steps: [
      'Start position: face up, dumbbell on the floor above your head, one end in each hand. Inhale, tighten abs and glutes, rotate ankles, curl toes toward your face.',
      'Holding your breath, lock the elbows and lift the arms straight up over the chest. Pause.',
      'Stretch to the ceiling, and hold.',
      'In one continuous motion: return to the floor above your head, exhale, release.',
    ],
    levels: [
      'Begin with bent elbows and the weight at your crown. Straighten your arms as you lift.',
      'Start with bent elbows and straighten your arms as you lift.',
      'Start with slightly bent elbows and straighten your arms as you lift.',
      'Start with unlocked elbows and straighten your arms as you lift.',
      'Lift with straight arms, pause and reach toward the ceiling.',
    ],
    phases: [P.in, move('Lift', 1), P.pause, P.stretch, hold(1), lower('Lower', 2), P.out],
    stepOf: [0, 1, 1, 2, 2, 3, 3],
    levelSteps: [0, 3],
    why: 'Chest and lats; chest, rib cage and shoulder flexibility.',
    images: { kind: 'lyingLong' },
  },
  {
    seq: 3, n: 2, name: 'Rolling Wave', lift: false,
    setup: 'Flat on your back, legs on the floor, arms overhead on the floor. Inhale, tighten abs, rotate ankles, curl toes.',
    steps: [
      'Start position: flat on your back, legs on the floor, arms overhead on the floor. Inhale, tighten abs, rotate ankles, curl toes.',
      'In one continuous motion, raise arms and head, round the back, and roll up one vertebra at a time.',
      'Touch your toes, arching the back.',
      'Stretch an inch or two past the toes, arching slightly more.',
      'Continuously release: round the back, roll down one vertebra at a time, exhale, release.',
    ],
    levels: [
      'Shoulders off the floor, fingers to the ceiling.',
      'Touch the knees.',
      'Touch the shins.',
      'Touch the toes, but skip the extra stretch.',
      'Roll up, touch your toes and stretch an inch or two farther.',
    ],
    phases: [P.in, move('Roll up', 2), P.pause, P.stretch, hold(1), lower('Roll down', 1), P.out],
    stepOf: [0, 1, 2, 3, 3, 4, 4],
    levelSteps: [2, 3],
    why: 'Abdominals; hip and back flexibility.',
    images: { kind: 'rollingWave' },
  },
  {
    seq: 3, n: 3, name: 'Lift Off', lift: false,
    setup: 'Same as Take Off: on your belly, palms up, head to one side. Inhale, tighten abs, glutes and hamstrings.',
    steps: [
      'Start position: on your belly, palms up, head to one side. Inhale, tighten abs, glutes and hamstrings.',
      'Arms relaxed, hands and feet on the floor, raise your upper body and lift your face until you can see the ceiling. Pause for 1 second.',
      'Rise another inch or two, from the waist.',
      'Lower, turning your head the other way, and exhale.',
    ],
    levels: [
      'Raise just enough to look down at the floor.',
      'Raise until you look several feet ahead.',
      'Raise until you look further ahead.',
      'Lift until you can see the ceiling, without the extra rise.',
      'Look up toward the ceiling, then lift another inch or two.',
    ],
    phases: [P.in, move('Raise', 1), P.pause, move('Extend', 1), lower('Lower', 1), P.out],
    stepOf: [0, 1, 1, 2, 3, 3],
    levelSteps: [1, 2],
    why: 'Lumbar, thoracic and cervical spine; neck and rib cage flexibility.',
    images: { kind: 'liftOff' },
  },
  {
    seq: 3, n: 4, name: 'Working Hinges', lift: true, pct: 50, hands: 'each hand',
    setup: 'Dumbbell in each hand, feet under hips, arms at your sides. Lift chest, breathe in, curl toes, tighten abs and glutes.',
    steps: [
      'Start position: dumbbell in each hand, feet under hips, arms at your sides. Lift chest, breathe in, curl toes, tighten abs and glutes.',
      'Holding your breath, lift the hands 90° in front so the forearms are parallel to the floor, without the elbows going back.',
      'Rotate the wrists palms up.',
      'Elbows pressed to the ribs, swing the hands outward 90° to the 3 o\'clock position. Pause.',
      'Shift onto your heels, take the hands slightly further back, hold for 1 second.',
      'Keep your toes curled as you bring your hands back to the front.',
      'Rotate the palms to face each other.',
      'Lower to the sides, exhale, release.',
    ],
    levels: [
      'Open the hands only slightly.',
      'Open to 1 o\'clock.',
      'Open to 2 o\'clock.',
      'Open fully, but no heel balance.',
      'Open to 3 o\'clock. Shift onto your heels and move your hands a little farther back.',
    ],
    phases: [P.in, move('Lift', 2), P.pause, P.stretch, hold(1), lower('Lower', 2), P.out],
    stepOf: [0, [1, 2, 3], 3, 4, 4, [5, 6, 7], 7],
    levelSteps: [3, 4],
    why: 'Rear deltoids; rotator cuff flexibility and balance on the heels.',
    images: { kind: 'workingHinges' },
  },
  {
    seq: 3, n: 5, name: 'Power Tower', lift: true, pct: 100, hands: 'each hand',
    setup: 'Same as Rising Tower: dumbbells at your sides, feet shoulder-width, toes out. Lift chest, inhale, flex abs, curl toes.',
    steps: [
      'Start position: dumbbells at your sides, feet shoulder-width, toes out. Lift chest, inhale, flex abs, curl toes.',
      'Without the elbows going back, curl the dumbbells up, parallel, until the arms are at a right angle.',
      'Continue curling up to chin level.',
      'Rotate the arms backward until the dumbbells are directly above the shoulders.',
      'Squat without bending forward or lifting the heels.',
      'At the bottom of the squat, press overhead to lockout.',
      'Stand straight up immediately.',
      'Lower to chin level.',
      'Rotate the arms forward.',
      'Lower in front until the arms are at a right angle.',
      'Lower to the start. Exhale, release.',
    ],
    levels: TOWER_LEVELS,
    phases: [P.in, move('Squat', 1), move('Press', 1), move('Stand', 1), lower('Lower', 2), P.out],
    prepSteps: [1, 2, 3], // Selectable in Learn before the first timed target.
    stepOf: [0, 4, 5, 6, [7, 8, 9, 10], 10],
    levelSteps: [4],
    why: 'Thighs, glutes, lower back and deltoids; joint flexibility. Unlike Rising Tower, the press happens at the bottom of the squat.',
    images: { kind: 'powerTower' },
  },
  {
    seq: 3, n: 6, name: 'Final Bow', lift: true, pct: 150, hands: 'each hand',
    setup: 'Feet together, a dumbbell at each side. Lift chest, inhale, curl toes, lock knees and tighten abs.',
    steps: [
      'Feet together, a dumbbell at each side. Lift chest, inhale, curl toes, lock knees and tighten abs.',
      BOW_STEPS[1], BOW_STEPS[2],
      'Rise onto your toes as you roll your shoulders back and up. Hold for 2 seconds.',
      BOW_STEPS[4],
    ],
    levels: BOW_LEVELS,
    phases: [P.in, move('Bend', 1), move('Lift', 1), P.stretch, hold(2), lower('Lower', 1), P.out],
    stepOf: [0, 1, 2, 3, 3, 4, 4],
    levelSteps: [1],
    why: BOW_WHY,
    images: { kind: 'bow', stance: 'together' },
  },
];

export const key = (e) => `${e.seq}:${e.n}`;
// Only omit a separate action where the level rules exclude it. A smaller
// range alone does not say whether to skip the action after the pause.
const omittedActions = {
  '1:1': ['Stretch', [1, 2, 3, 4]],
  '1:2': ['Stretch', [1, 2, 3, 4]],
  '1:3': ['Extend', [1, 2, 3, 4]],
  '1:4': ['Stretch', [2, 3]], // The lying variation includes its own reach.
  '2:1': ['Stretch', [1, 3, 4]],
  '2:2': ['Stretch', [1, 2, 3, 4]],
  '2:3': ['Extend', [1, 2, 3, 4]],
  '2:4': ['Twist', [2, 4]],
  '3:2': ['Stretch', [1, 2, 3, 4]],
  '3:3': ['Extend', [1, 2, 3, 4]],
  '3:4': ['Stretch', [1, 2, 3, 4]],
};

export function phasesFor(e, level) {
  const id = key(e);
  const rule = omittedActions[id];
  if (!rule || !rule[1].includes(level)) return e.phases;
  const omit = e.phases.findIndex(([label]) => label === rule[0]);
  const pause = omit - 1;
  // Continue the existing pause silently. Preserve all subsequent cue times
  // and the original pose indices, holding the pre-action pose through Hold.
  const phases = e.phases.slice(0, pause);
  // Rolling Wave 3c is a shoulder raise, without the seated roll-up.
  if (id === '3:2' && level === 1) phases[1] = [...move('Raise', e.phases[1][1]), pause];
  phases.push(['Pause', e.phases[pause][1] + e.phases[omit][1], 'pause']);
  for (let i = omit + 1; i < e.phases.length; i++) {
    const phase = e.phases[i];
    // The balance hold belongs to the omitted heel shift.
    if ((id === '3:4' || id === '1:4') && phase[2] === 'hold') {
      phases[pause][1] += phase[1];
      continue;
    }
    if (id === '3:2' && level === 1 && phase[2] === 'lower') {
      phases.push([...lower('Lower', phase[1]), i]);
      continue;
    }
    phases.push([...phase, phase[2] === 'hold' ? pause : i]);
  }
  return phases;
}

export const byKey = Object.fromEntries(EXERCISES.map((e) => [key(e), e]));
export const sequence = (s) => EXERCISES.filter((e) => e.seq === s);
export const repSeconds = (e) => e.phases.reduce((t, p) => t + p[1], 0);
