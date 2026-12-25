# Happy Body UX plan

**Make it easy to learn a movement from the book, then follow it with your hands full.** Keep the iPhone app, spoken cues, personal weights, history and offline use. Give each exercise two views. **Learn** lets you study one rep. **Follow** shows the same movement at workout speed.

## Private pilot · December 20

[Open the working app](reference/Happy-Body.html) and choose **Start workout** on Standing Tall. The copy includes the book pages and videos, runs locally, and keeps its own workout log. Keep this file private.

- **Today** shows the selected level from the three-quarter angle. The timer drives playback, including pause, restart and the return to setup between reps. Review opens at the paused position. Changes to the saved level apply to the next set. Reduced motion or a playback error switches the workout to photos or diagrams.
- Run `npm run deploy` to release the private book photos and videos. Both library members receive changed files through sync. Only the publisher can release new versions.

- **Motion** opens a rendered Standing Tall study beside the matching book photograph. Select a level to see its highest position. Press **Play** for the complete movement at half speed. **Three-quarter** and **Side** pause at the same point so you can compare the elbow path and wrist tilt. Use **Feet** in the side view to distinguish the toe curl from the later heel shift.
- **Stills** shows the original concept images. It opens first with reduced motion enabled. At level 3, the concept image shows the weights too high. Use 3a in the book for the stopping height.
- The private local build keeps **3D draft** for checking angles. The live preview shows the video and book photo together when a clip is available, or the photo on its own.
- **Book page** changes only the right panel and pauses the preview. Tap the page to zoom. On Standing Tall the zoom centers on the selected step. Use **Match step** to return.
- The level 5 rep follows the seven phases. The shorter variations use an illustrative path in Learn. In the workout, the existing 11-second slot allows two seconds for the inhale, seven for a single lift and return, and two for the exhale. That allocation is an app choice. The book gives no separate tempo for those levels.

The [side-by-side review](reference/Standing-Tall-Review.mp4) shows one complete Level 5 movement. The [full-body comparison](reference/Standing-Tall-Detail.png) shows the starting stance and two angles of the reach at five seconds. The three panels use the same scale. Both exports use the files embedded in **Motion**.

The standing reference sets the proportions for this particular figure. At rest the top of the hair is 170.6 cm above the floor, the front of the tank ends at 87.9 cm and the inseam begins at 80.25 cm. The side contours are estimates from a second studio image. The heel, instep and ankle form one surface, and the two upper thighs join to form the pelvis.

The renderer builds the head from the two portrait silhouettes and assigns a separate facial texture to each camera. The arm shares its shoulder edge with the torso. The armhole rises as the elbow lifts and the shoulder moves forward during the curl. The forearm tapers into a closed grip. The [arm comparison](reference/Standing-Tall-Arms.png) shows the previous and current contours at setup, midway through the press and at full reach. Both angles sample the same joint curves and render at 720 × 1280 and 60 fps. These are two fixed views of Standing Tall. The path between book poses is estimated. The elbows travel forward and the hands arc outward to keep the weights clear of the face in the three-quarter view. The geometry test checks the projected gap from that camera. The side view can show a forearm passing in front of the face.

To regenerate locally, run `node scripts/studio/render.mjs` with a C++17 compiler, FFmpeg, ffprobe and the four source images listed in the script. Run `node scripts/studio/review.mjs` to export the two-angle video and full-body comparison. Run `node scripts/private-build.cjs` with esbuild on the Node module path to embed all ten clips and private references. Run `node --test tests/*.test.mjs` to check the meshes and media. The browser checks in `tests/e2e-movement.cjs` use a separate, temporary workout history. Keep the generated files in the ignored reference folder.

## Earlier concept study

[Open the private Standing Tall study](reference/Standing-Tall.html) on this computer. **Compare** starts with the model on the left and the matching book photograph on the right. Choose a level to see its highest position, then use **Book steps** to walk through the sequence. **Upper body** and **Feet** enlarge the same area in both panels. **Page 119** replaces only the right panel. Tap the page to zoom to the selected step, then drag to look around. Select **Page 119** again to return to the paired pose.

**Timed rep** shows the minimum 11-second cadence for level 5. **Compare** and **Page 119** pause playback. Return to the timer and explicitly resume. The six concept stills illustrate seven poses, with one resting stance used for setup and return. Read the differences below the figures, especially for elbow position, toe curl and wrist tilt. This earlier study is limited to stills. It runs locally, uses the photos from your private import, has no audio and saves nothing.

## What changes first

| Where | What happens now | Proposed experience |
| --- | --- | --- |
| Today | **Start workout** starts only the clock. **Start timer** starts the exercise too. | One **Start workout** begins the configured countdown and the session clock. Show **Continue workout** after a break. Keep manual logging and a clock-only option under **More**. |
| During a rep | At 390 px wide, the timer ring takes 200 px and the picture gets 138 px. Long instructions are cut off. | Give the movement the full content width. Put a large phase name and seconds below it, one short cue, a thin timeline, and a labeled rep count. Keep time elapsed available in the header. |
| Choosing a level | Tapping a level saves it immediately. Some captions still describe the full movement. | Start at the saved level. Let me compare levels at the same point in the rep. **Use level 3** is an explicit save. Closing a preview changes nothing. |
| Checking the book | The workout continues behind the exercise sheet. The first study also covered the model with the book page. | Pause the clock, countdown, cues and motion together. Keep the current pose and its reference side by side, including on phones. Opening a full page must leave the model visible at the same zoom. Keep **Resume** clear of bottom navigation and the safe area. |

The measurements are from local Chromium phone layouts with imported book photos. Confirm the final layout, sound and playback on the installed iPhone app.

## The daily flow

1. **Prepare.** Show the next unfinished exercise, level, reps, actual equipment and time left. Separate exercise time from the closing relaxation. With the app defaults, this reads “About 39 min + 5 min to relax.” Keep the equipment list visible before the first start and one tap away thereafter. Alert me to any missing load.
2. **Learn.** Put **Preview movement** beside the start action. Add **All 18 exercises** to Program, grouped by sequence and available regardless of the current week. Play once, repeat a tricky section, scrub, step through the book poses or switch between ¼×, ½× and 1×. In **Compare**, match the model and book image to the same level and step. Link close-ups across the two panels. Keep page zoom and pan inside the book panel. Switching cameras preserves the pose. Rehearsal never starts the workout clock or changes a log.
3. **Follow.** During Get ready, show the setup pose, weight and grip. Keep the existing spoken announcement. Once moving, use one stable angle and one cue at a time. Show the next exercise and equipment change during the final rep. Keep the existing automatic advance setting and avoid adding extra taps between exercises.
4. **Pause or finish.** Hide the tab bar while following. Make Pause and Resume occupy the same reachable spot. Keep Skip, Mark done, Undo and End session distinct. Paused review has its own playhead. Apply a level change to the next set, or explicitly restart this set. Never change the logged level halfway through a set. On reopening after a reload, offer the first unlogged set without silently marking it complete.
5. **Review.** Keep the relaxation step. Show completed and skipped sets separately and let me flag a movement to revisit. Surface flagged exercises before the next workout. At weekly review, link to the existing soreness and weight flows and preview their effects before saving. Preserve existing streak rules.

Keep Hanken Grotesk for instructions, Big Shoulders Display for the count, and cobalt for the active cue. Use the existing dark theme. Give the main action at least 52 px of height and other controls at least 44 px. Allow zoom and wrapping. For floor exercises, offer a wide landscape view and spoken side cues so following along does not require watching the screen.

## Photorealistic 3D production

**Technique is the first acceptance test.** For each level, use the written instructions to determine the movement, sequence, breathing and exceptions. Match the illustrated poses to that text. Treat app summaries, timer settings and the generated style study as secondary references. If they disagree, record the conflict and keep the affected demo out of Follow until resolved. A realistic render can make a wrong detail look authoritative.

**Build one original, fully rigged adult demonstrator in Blender. Render the motion in advance as short, silent clips.** This prioritizes lifelike detail and predictable offline playback. The tradeoff is a choice of fixed angles. Free rotation can wait until a specific movement makes a case for it.

- **Appearance.** Use a natural build, fitted blue top, dark leggings, realistic skin, fabric and hair, soft studio light, a neutral floor and believable shadows. Keep hands, feet, bench and both ends of the weights in frame. Avoid camera movement during reps.
- **Motion.** Use a model with articulated feet, fingers, shoulders and spine. Pose each book landmark, then animate the transitions in 3D. Constrain grips and planted contacts, check balance and weight paths, and inspect the return as closely as the lift. Render both angles from the same timeline. Use a second angle only when it reveals something the first conceals.
- **Fidelity.** The private import contains 18 illustrated pages, 94 step entries and 90 level entries. Some entries reuse the same image. Stills cannot establish every transition or exact timing. Keep the photos available alongside the finished demo.
- **Level and equipment.** A level may change the entire setup. Tapping Hammer level 1 starts lying down (p. 125). Sitting Tower can use two weights with the default kit even though the main book photo shows one (p. 127). Check each variation from setup through return. Where a matching demonstration is missing, show the verified setup and cues, with the book reference clearly labeled. Never silently play a different level or grip.

### Standing Tall · verified movement sequence

Checked against the supplied Chapter 8 instructions for Sequence 1, Exercise 1 and the facing photographs in figure 8.1, p. 119. The book gives a minimum of **11 seconds per full rep and 66 seconds for six**. The app's seven phase durations match. These are animation directions for the full movement. Only the source mapping has been checked so far.

| Time at minimum tempo | Book pose | Animation and cue | What to check |
| --- | --- | --- | --- |
| 0–2 s · Inhale | 1 | Start upright, feet beneath hips, arms at the sides with one dumbbell per hand. Lift the chest and inhale, then curl the toes upward and engage the abdominals and glutes. | Show the toes moving independently of the foot. The shift onto the heels happens later. Cue the muscle tension without exaggerating the torso movement. |
| 2–3 s · Lift | 2 → 3 | In the full lift, the hands pass the shoulders without a stop. The breath is held during the lift. Keep the elbows from traveling backward. Extend overhead with the hands shoulder-width apart and the weights parallel. | One continuous second covers both poses. Check elbow paths in profile and spacing from the front. The book gives no exact timestamp for crossing shoulder height. |
| 3–4 s · Pause | 3, start of 4 | Finish straightening the elbows and pause overhead before shifting balance. | Keep the overhead pose distinct from the next reach. The step 4 instruction begins with this pause. |
| 4–5 s · Stretch | 4 | Shift the weight fully onto the heels, reach higher and tip the wrists back slightly, all together. | The heels stay down. The front end of each weight should sit a little higher than the rear, judged relative to the demonstrator. Check with a fixed side camera. |
| 5–7 s · Hold | 4 | Sustain the reach and balance for two seconds. | No extra lift, wrist rotation or foot slide during the hold. The camera and floor stay fixed. |
| 7–9 s · Lower | 5, return | Release the stretch, restore the usual stance and lower the arms to the sides. | Watch the elbows on the descent too. They must stay out of a backward swing. Avoid a stop between the end of the reach and the return. |
| 9–11 s · Exhale | 5, finish | Exhale while uncurling the toes and releasing abdominal and glute tension. | Keep this connected to the lowering action. The separate two-second exhale cue adds no rest between reps. |

### Standing Tall · exact level references

| Level | Steps in the written instructions | Highest position to show |
| --- | --- | --- |
| 1 | 1 → 2 → 5 | Hands at shoulders. Use the **step 2** photo. |
| 2 | 1 → 2 → 3b → 5 | Hands at eye level, as in **3b**, the lower of the two partial lifts. |
| 3 | 1 → 2 → 3a → 5 | **3a**, higher than 3b with elbows still bent. Match the photo instead of the app's “slightly above the shoulders” shortcut. |
| 4 | 1 → 2 → 3 → 5 | Complete the overhead lift, then return. Omit step 4. |
| 5 | 1 → 2 → 3 → 4 → 5 | After the overhead pause, add the simultaneous heel shift, reach and wrist tip, then hold and return. |

**Corrections to carry into the app.** For 1:1 level 1, use the existing step 2 image (`1:1:step:1`) in place of the duplicated overhead level image. Correct the fallback drawing and remove the extra pause from the level 1 wording. Apply this in both Today and the detail sheet without overwriting a personal photo or changing the backup. For levels 2 and 3, bind the actual 3b and 3a poses, in that order. Only level 5 includes step 4.

**Timing boundary.** The page gives one timing breakdown and separate lists of steps for each level. It does not explain how to allocate time when step 4 is omitted. Keep levels 1–4 available as untimed pose sequences in the study. Do not infer a shorter rep, add a hold or repeat the level 5 balance cue for those levels. Resolve the timing policy before offering a timed adaptation. Preserve the separate program-wide rep setting.

### Checks for the remaining movements

Use these differences from the app’s notes to guide the review against each written page. Record any adjustments before rendering.

| Movement | Detail to preserve |
| --- | --- |
| Cresting Wave, Shifting Wave, Rolling Wave | Distinguish the two-hand reach, the alternating opposite-side reach and the successive roll through the spine. Show the actual start of each level, including changed leg and arm positions. |
| Take Off, Fly Up, Lift Off | Check hand and elbow contact, head turn on the return and the different gaze endpoints. Verify the change of facing direction between reps. |
| Tapping Hammer | Match lying versus standing and horizontal versus vertical grip. Levels 2 and 4 reuse a photo despite a difference in heel balance. |
| Sitting Tower, Rising Tower, Power Tower | Verify bench height, foot contact, grip, press order and immediate change of direction where specified. |
| Take a Bow, Encore Bow, Final Bow | Preserve the three stances, individual bend depths and the rise onto the toes. This balance direction is the reverse of Standing Tall. |
| Opening Wide, Lying Long | Show the different starting locations of the weights, arm paths, elbow angles and floor contact. |
| Rocking Trunk | Verify support heights, active arm and twist. Levels 2 and 3 reuse a still even though one omits the twist. |
| Working Hinges | Show palm rotation before the outward swing, elbows at the ribs and the reverse order during the return. |

### Review before rendering

1. Record the book page, step, level, side and equipment for each pose. Mark how each transition is known and which details are inferred. Treat equal spacing of stills within a phase as a placeholder.
2. Compare a rough 3D pass with the book, step by step. At 320 × 568, 375 × 667, 390 × 844 and desktop size, confirm that opening and zooming the page keeps the model visible beside it. Check that both panels show the correct step after a level change and that the paused rep retains its position. Watch at quarter speed for contact, grip, joint paths and unintended pauses. Check the full-speed loop twice, including a side change when applicable.
3. At phone size, watch once muted. The key differences between levels should be visible. Then listen without looking. Verify that each cue describes the right side, action and timing, especially when a level omits a phase. If details are hidden, add a fixed close-up in Learn.
4. Mark a variation ready for Follow only after the source, motion and cue checks pass. Recheck it if the instructions, timing or equipment mapping changes.

### Pilot and rollout

| Order | Exercise | What the first render must demonstrate |
| --- | --- | --- |
| 1 | Standing Tall, figure 8.1 | Render level 5 first. Compare levels 1 and 4 for the stopping height, 2 and 3 for the bent-arm poses, then 4 and 5 for the balance and reach. Check the wrist tilt in profile. |
| 2 | Sitting Tower, p. 127 | Show the bench, foot contact, hand position and change of direction from the side. Match the selected load configuration. |
| 3 | Shifting Wave, p. 137 | Use an elevated diagonal view for the opposite hand and foot. Show both sides and check that speech names the demonstrator’s active side consistently. |

Then finish Sequence 1, followed by Sequences 2 and 3, prioritizing the levels in use. Reuse the rig and movement patterns across the Bows, Waves and Towers. Review every variation individually. In Learn, show Rising Tower (figure 8.11) beside Power Tower (figure 8.17). Rising Tower presses before the squat. Power Tower presses at the bottom.

**Resolve before animating Rocking Trunk.** With three lift reps, the current label says “1.5 per arm” while the cues allocate one left and two right. Check the written instruction for 2:4 against the owned book before choosing the rule. Until resolved, show the existing whole-rep side sequence explicitly and defer that three-rep demo. Keep six-rep behavior unchanged.

## Timing and engineering

1. **Define each variation.** Extend the exercise data with setup, short cues, active side, props and reviewed pose timestamps within each phase. The current `stepOf` mapping can show four steps in one second. Preserve those landmarks in Learn and show one readable cue in Follow. Resolve audio, captions, pictures and clip choice together, including omitted moves at lower levels.
2. **Keep one workout clock for playback.** In `js/session.js`, drive Follow from `TempoTimer` in `js/timer.js`. Use time within the rep, including the side from `js/program.js`. A muted inline video plays normally. Check drift at phase boundaries and realign on pause, restart, resume or foreground return. Never advance a set from a video event. Let the existing audio system own all sound.
3. **Keep the player mounted.** In `js/views/today.js`, avoid rebuilding the video element on every state redraw. Preload the next required clip. In `js/views/exercise.js`, isolate preview state from the session. Consolidate the clock controls in `js/app.js` and adjust `css/app.css` and `index.html` for small screens, safe areas and zoom.
4. **Keep media optional and local.** Start with a 30 fps H.264 MP4 test, then compare 60 fps for the fastest transitions. Import versioned clips by sequence into a separate on-device store. Offer offline availability, file size and removal per sequence. Keep clips outside the service worker’s required install files, photo sync and normal backups. One angle at one level across 18 exercises totals 168 seconds. At 3 Mb/s that is roughly 63 MB, before extra sides, levels or views. Measure the pilot before rendering the rest.
5. **Preserve access.** If a clip stalls, is missing or is disabled, keep the timer, cues, captions and matching stills working. Offer stills by default with reduced motion. Test with audio off, keyboard controls and larger text. Announce phase changes to screen readers without reading out every tick.

## Order of work and checks

- [ ] **First pass with existing photos.** Fix the start, pause and review flow. Check that the current cue, level and primary action fit at 375 × 667 and 390 × 844, in light and dark themes. Start in one tap and finish a round without touching the phone when automatic advance is on.
- [x] **Standing Tall in the workout.** Browser tests sampled all six reps at level 5, checked that playback realigned to within 100 ms after timer jumps, and confirmed a single log entry for the set. They covered review, pause, restart, reduced motion, a failed clip and local video import. Timing tests covered every phase at all five levels.
- [ ] **Playback on a physical phone.** Check sustained frame timing through a full set, backgrounding, return from a locked screen and low-power mode.
- [ ] **Two more pilots.** Validate bench contact and alternating sides. Try one full offline workout on the actual phone, including an exercise without a clip. Confirm that changing a preview angle or speed never changes the live clock, program or session history.
- [ ] **Expand only after the pilots pass.** Cover the active levels first, then adjacent levels as needed. Add tests for three and six reps, sides, equipment, skipped phases, offline fallback and preview isolation alongside the existing program, merge and browser tests. After the workout flow is stable, split the five flexibility ratings in Progress as recorded in the owner’s book notes.

## Private use

The GitHub repository and Pages site are public. Account media use private Supabase storage. Keep the book, render sources and media out of published assets. For a fully private app, restrict access to the site itself as well as the data. Test from a signed-out browser. If the site address changes, export and verify a backup first, then check the restored log and imported photos before retiring the old installation. Keep existing sync optional.

Technical references include [GitHub Pages visibility](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Blender rigging](https://docs.blender.org/manual/en/latest/animation/introduction.html) and [video frame timing](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback).
