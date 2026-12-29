// Spoken phrases recorded as audio clips (audio/say/<file>.mp3), keyed by the
// exact text the app passes to audio.say(). Anything not listed here falls back
// to the browser's speech synthesis.
//
// Recorded with ElevenLabs, voice Daniel (onwK4e9ZLuTAKqWW03F9), model eleven_v3,
// each phrase sent with '&' read as 'and' and a full stop at the end ("Lift.").
// To re-record after a wording change, generate the phrase with that voice, save
// it as audio/say/<file>.mp3, add it to sw.js ASSETS and bump the version.

export const CLIPS = {
  // Phase names (data/exercises.js phases[0]; '&' is spoken as 'and')
  'Inhale': 'inhale',
  'Exhale': 'exhale',
  'Lift': 'lift',
  'Raise': 'raise',
  'Extend': 'extend',
  'Lower': 'lower',
  'Pause': 'pause',
  'Stretch': 'stretch',
  'Hold': 'hold',
  'Bend': 'bend',
  'Twist': 'twist',
  'Return': 'return',
  'Squat': 'squat',
  'Press': 'press',
  'Stand': 'stand',
  'Squat & stand': 'squat-and-stand',
  'Curl & press': 'curl-and-press',
  'Roll up': 'roll-up',
  'Roll down': 'roll-down',
  // Sides, before the first Inhale of a rep (program.js repSide)
  'Left arm': 'left-arm',
  'Right arm': 'right-arm',
  'Left': 'left',
  'Right': 'right',
  // Fixed lines (session.js)
  'Done': 'done',
  'Sequence complete. Time to relax.': 'sequence-complete',
  'Lie still. Breathe slowly. Let everything go.': 'lie-still',
  // Get-ready announcement, one per exercise
  'Next, Standing Tall': 'next-1-1',
  'Next, Cresting Wave': 'next-1-2',
  'Next, Take Off': 'next-1-3',
  'Next, Tapping Hammer': 'next-1-4',
  'Next, Sitting Tower': 'next-1-5',
  'Next, Take a Bow': 'next-1-6',
  'Next, Opening Wide': 'next-2-1',
  'Next, Shifting Wave': 'next-2-2',
  'Next, Fly Up': 'next-2-3',
  'Next, Rocking Trunk': 'next-2-4',
  'Next, Rising Tower': 'next-2-5',
  'Next, Encore Bow': 'next-2-6',
  'Next, Lying Long': 'next-3-1',
  'Next, Rolling Wave': 'next-3-2',
  'Next, Lift Off': 'next-3-3',
  'Next, Working Hinges': 'next-3-4',
  'Next, Power Tower': 'next-3-5',
  'Next, Final Bow': 'next-3-6',
  // What to pick up, said after the get-ready line (program.js loadSpeech): the
  // load, then where it goes. Only the default weights are recorded; any other
  // load is spoken whole by speech synthesis. Sent capitalised ("In each hand.").
  'A 2 pound dumbbell': 'load-d-2',
  'A 3 pound dumbbell': 'load-d-3',
  'A 5 pound dumbbell': 'load-d-5',
  'A 1.25 pound plate': 'load-p-1-25',
  'A 2.5 pound plate': 'load-p-2-5',
  '1.25 and 1.25 pound plates': 'load-pp-1-25-1-25',
  '1.25 and 2.5 pound plates': 'load-pp-1-25-2-5',
  '2.5 and 2.5 pound plates': 'load-pp-2-5-2-5',
  'in each hand': 'how-each-hand',
  'in both hands': 'how-both-hands',
  'in one hand': 'how-one-hand',
  'at the chin': 'how-chin',
  'No weight': 'no-weight',
};

// Offsets from the trimmed start, in the quiet gap after "Next".
// The five-second countdown starts directly with the exercise name.
export const NAME_START = {
  'next-1-1': .99, 'next-1-2': .89, 'next-1-3': .84, 'next-1-4': 1.13, 'next-1-5': .79, 'next-1-6': .89,
  'next-2-1': .84, 'next-2-2': 1.04, 'next-2-3': .84, 'next-2-4': .94, 'next-2-5': 1.04, 'next-2-6': 1.04,
  'next-3-1': 1.14, 'next-3-2': .94, 'next-3-3': .89, 'next-3-4': .85, 'next-3-5': .79, 'next-3-6': .94,
};

// Shorter pauses and pitch-preserving edits of the paired plate recordings.
// All quantities, units and hand instructions are retained.
export const SHORT_LOAD = {
  'load-pp-1-25-1-25': 'short-pp-1-25-1-25',
  'load-pp-1-25-2-5': 'short-pp-1-25-2-5',
  'load-pp-2-5-2-5': 'short-pp-2-5-2-5',
};
