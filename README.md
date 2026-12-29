# Happy Body

A daily runner for the exercise program in *The Happy Body* (Aniela and Jerzy Gregorek). Installable progressive web app: plain HTML, CSS and JavaScript modules, no build step, no server of its own. Optional accounts sync each person's data across their own devices through a hosted backend (Supabase); without an account it works entirely on the device. Not affiliated with the authors.

## What it does

- **Today.** Start workout begins the session clock and the configured countdown. During each set, follow the current step, phase, seconds and rep count. Review pauses both timers. Resume explicitly when ready. More options includes manual logging and a clock-only start. With automatic advance enabled, finishing a set starts the next exercise. A relaxation step closes the day.
- **Program.** Phase (week 1 / week 2 / week 3 onward), program start date, base weight for 1:1 with every other weight computed from Tables 8.2 and 8.3 and rounded to the half pound, 6 or 3 reps on lifts, a level (1–5) per exercise, the "sore or stiff this week" flow from the week-2 rule, and a history of changes.
- **Progress.** Three sub-tabs:
  - *Streak*: 28-day grid, current and best streak, per-day details, clear today.
  - *Standards*: the six Happy Body Standards (flexibility, strength, speed, leanness, ideal body weight, posture) with a met/not-yet badge each. Speed fills in from your last complete session and Ideal body weight from daily weigh-ins; the others take check-ins. Strength and Leanness targets come from the book's rule (58% or 45% of body weight across both hands; 10% or 13% body fat) unless you type one. Every test description and target is editable. The test texts follow the book's chapter 2, except that the book does not say which grade of the five flexibility tests counts as the standard. Daily weigh-in with a 90-day trend chart, target line and weekly change.
  - *Photos*: dated progress photos tagged front / side / back, a first-vs-latest side-by-side compare with date pickers, and a gallery. Photos are downscaled to 1280 px, stored on the device, and included in backups.
- **Settings.** Cues, get-ready countdown, auto-start, relax length, keep-awake, theme, account (sign in, last synced, sync now, sign out), backup export/import, erase.
- **Exercise detail.** Preview any exercise from Program. Select a level or a step to compare it with private book photos. **Book page** opens beside the demonstration. Tap the page to zoom. Only **Use level** saves a previewed level, and a set already underway keeps its original level.

## Exploring the movements in 3D

Open **Program → All 18 exercises**, choose an exercise and select **3D**. This works in the [private offline copy](reference/Happy-Body.html) and with the member library installed on a WebGL 2 device. The model covers all five levels of each exercise. Standing Tall opens in **Motion**, which uses the original videos. The other exercises open in **3D**. Reduced motion starts with still images.

Choose a level and a step to see the corresponding book image. Use **Play**, the speed button (¼×, ½× or 1×), the position slider and **Loop** to examine a transition. Select one of four camera angles, or tap the model for a larger view. Drag to rotate and pinch or scroll to zoom. After zooming, switch the drag control to move the view. Tap the magnification to reset. With the model focused, the arrow keys rotate, Shift and arrows pan, + and − zoom, and Home resets the camera. Shifting Wave and Rocking Trunk also offer left and right arm views.

The figure uses the proportions and appearance of the Standing Tall artwork. A linked skeleton and joint constraints keep the limbs consistent as the person moves. The photos establish positions, with estimates for depth, joint paths between poses and the height of supports. Check the book beside the model, especially where a single image serves several variations.

**Today** follows the workout clock and saved level. **Review** pauses the session. Changes to angle, playback speed or preview position do not change the workout. Close the review and choose **Resume** to continue. A level that omits an action keeps the same rep length and breathing intervals. The previous pause fills the omitted time, and the omitted action has no spoken cue. If live 3D cannot run, the remaining cues and timer continue with still images.

## Standing Tall videos

With the videos installed, **Today → Start workout** plays the selected level from a fixed three-quarter angle. The workout timer controls each rep. All five levels keep the 11-second rep. Levels 1–4 show the top frame from Pause until Lower and omit the Stretch cue. Level 5 uses all seven cues and shows the full reach and heel shift. Tap **Review** to pause at the current frame and switch angles or study an individual step. Close the review and tap **Resume** to continue.

## Deploy the private library

Each member signs in with their own account. **Settings → Private exercise library** shows when photos and videos are ready offline. Use **Account → Sync now** to check immediately. Signing out clears the library cache. Personal progress photos, logs and settings remain per account.

From the project folder on the publishing Mac, use Node 22 or newer. Commit reviewed code changes first. Media-only updates need no commit.

```sh
npm run deploy -- --check
npm run deploy
```

The optional first command validates the complete local set offline. The second pushes committed main to the public Pages repository, then prints a one-time local link. Open it within 15 minutes in the browser signed in to Happy Body as the publisher. Choose **Continue to Happy Body**, then **Publish to both accounts**. Keep both tabs open until confirmation. A plain Git push updates only code.

The command reads only the exercise slots in `reference/happy-body-book-photos.json` and `reference/Standing-Tall-L1.mp4` through `L5.mp4` with their `-side.mp4` counterparts. Keep these and all backups outside Git. The temporary server listens only on the publishing computer. Authentication stays in the Happy Body tab. The page uploads changed files to the private Supabase bucket, then updates the release in one database write. If interrupted, rerun the command. The previous release remains available. Older files remain in private storage and count toward usage.

## Private local preview

With the original files in `reference/` and `generated_images/` and esbuild available to Node, run `node scripts/private-build.cjs`. With all ten local MP4s present, the build embeds the videos in `reference/Happy-Body.html` and creates `reference/Standing-Tall-Motion.json` as a local archive. The JSON contains only the videos. Keep both files private. Open the HTML directly for a self-contained app with the book photos, separate settings and log, and sync disabled. The built-in media stay outside exports.

The build also includes the live 3D model, recorded cues and, when available, the original studio's detailed face, profile and clothing textures. The installed app uses the smaller textures in `js/motion/`. The [chaptered video](reference/Happy-Body-3D.mp4) and [movement review](reference/Movement-review.md) are private companion files. They stay outside the web release and the self-contained HTML.

To regenerate the silent 1080p comparison after changing a movement, run `node scripts/studio/review-all.cjs` from the project root with Playwright, WebGL 2, FFmpeg and FFprobe available. The script renders all levels from the same rep clock, sets a chapter marker for each exercise, and checks the full video before replacing the local copy. It uses the model and local artwork only.

Run `node --test tests/*.test.mjs` for the logic and movement checks. With Playwright and Chromium installed, run `node tests/e2e-movement.cjs` and `node tests/e2e-studio.cjs` after rebuilding the private copy. These tests use isolated browser storage. The studio test needs WebGL 2 and includes playback directly from the local file with networking disabled.

## Hosting and installing on an iPhone

The service worker needs HTTPS. GitHub Pages serves the committed files on main. Never deploy the working directory directly because it can contain private references and personal backups.

Then on the iPhone, open the URL in Safari, tap **Share → Add to Home Screen**. Launch it from the icon: it runs full screen, works offline, keeps the screen awake while a timer runs, and plays cues.

For local testing on a computer:

```
cd happy-body
python3 -m http.server 8080 --bind 127.0.0.1
# open http://localhost:8080
```

## Releasing a change

Bump `VERSION` in `sw.js` for app code changes. Installed copies update automatically when idle or show an **Update** banner during a workout. A media-only update needs no service worker change.

## Book photos

A single private library contains 18 page views, 94 step entries and 90 level entries. The public app uses drawings until a member signs in and syncs. The library stays outside personal backups. Old privately imported book files are left in place and no longer used by the installed app.

## Accounts and sync

Each person (Zannah, Dan) signs in with their own email from **Settings → Account** and their settings, workout log, program history, today's session, progress (standards, check-ins, weigh-ins, photo metadata) and photos follow them between their iPhone and computer. The timer and workout log still work without an account.

### Why Supabase

The app has to stay a static site on GitHub Pages, so the backend must be callable straight from the browser with a public key, with email sign-in, a document-style store and file storage for photos.

- **Supabase** (chosen): email + password and emailed sign-in links, Postgres with row-level security so each signed-in person can only read and write their own rows, and a private Storage bucket for photos with the same per-person rule. The free plan (500 MB database, 1 GB files, 50,000 monthly users) is far more than two people need: a year of daily workouts is a few MB of rows, and photos are downscaled before storing. Everything is plain HTTPS, so the app talks to it with `fetch` and ships no SDK.
- **Firebase** was the alternative. Firestore and Auth would do, but new Cloud Storage buckets now require the pay-as-you-go Blaze plan, so photo sync would mean putting a card on file.

Supabase may pause a free project after a week with too little database activity. If that happens, workouts still work offline. Resume the project in the Supabase dashboard, then use **Sync now**.

### One-time backend setup

1. Create a free project at [supabase.com](https://supabase.com) (any region near you; save the database password somewhere, the app never needs it).
2. **SQL Editor → New query**, paste [`supabase/setup.sql`](supabase/setup.sql), **Run**. It creates the `hb_records` table, the private `hb-photos` bucket, and the row-level security policies. It is safe to run again.
3. **Project Settings → API Keys**: copy the project URL and the **publishable** key (`sb_publishable_…`, or the legacy `anon` key). Put them in [`js/config.js`](js/config.js). Both are meant to be public; the policies from step 2 are what keep each person to their own data. Never use the `secret` / `service_role` key: the app refuses to run with one.
4. **Authentication → URL Configuration**: set **Site URL** to `https://zannahpierce-pico.github.io/happy-body/` so links in emails open the app.
5. In **Authentication → Users**, create the two accounts and disable public registration under **Sign In / Providers**.
6. Run [library.sql](supabase/library.sql) once. Use the commented example separately in the SQL editor with the two verified Auth user IDs. Give only the publisher the true flag. Keep identifiers out of Git.
7. Check the Pages target in `scripts/deploy.mjs` and run the deployment above.

The free plan's built-in email sender is rate limited (a few emails an hour), which is fine for two people. If confirmation emails are a nuisance, create the users in the dashboard with Auto Confirm (step 5).

**Email me a sign-in link** (in the sign-in sheet) is the way back in after a forgotten password: open the link on the device you want signed in. On an iPhone the link opens in Safari, which keeps its storage apart from the home-screen app, so the home-screen app needs the password. Supabase's built-in sender uses its default email text; editing it (for example to send a typed code instead) needs your own SMTP service under **Authentication → Emails**.

### How sync works

- IndexedDB stays the source of truth. Every change is stamped locally ([`js/merge.js`](js/merge.js)) as one small record: each settings value, each log entry, weigh-in, check-in, photo, history entry, the six standards and today's session.
- [`js/sync.js`](js/sync.js) syncs a couple of seconds after a change, when the app comes back online or to the foreground, every five minutes while open, and on **Sync now**. Each cycle pulls rows changed since the last sync, merges them, then pushes what changed here. Progress photos use the personal folder in `hb-photos`. The separate `hb-library` bucket uses immutable file names. Each member downloads changed files, checks their hashes, then replaces the offline library in a single IndexedDB transaction.
- Conflicts: last write wins per record, by the time of the edit on the device that made it. The server applies the same rule (a trigger in `setup.sql`), so a device that comes online late cannot overwrite a newer edit. Deletes are kept as tombstones so they reach every device. Different fields edited on two devices both survive.
- First sign-in on a device merges what is already there into the account: log entries and progress are unioned, and a fresh device's default settings never override the account's real ones.
- Signing out clears the shared library and keeps personal data on the device (or erases it, if you choose). Signing in to a different account on a device that holds someone else's data asks whether to erase it first. **Erase all data** erases this device only and signs out; the account keeps its copy.
- Settings shows the account, the last synced time, and how many changes are waiting.
- Device clocks decide ties, so keep automatic time on (the default on phones and computers).

### Sync warnings and daily database check

After 24 hours without a successful sync, the app shows a warning above the main screen. It also flags an offline device, an expired sign-in or a sync failure. Tap **Account** for the last successful sync and pending count. Warnings stay out of the way during a timed exercise. The timestamp advances only after the downloads and uploads finish successfully.

[Supabase daily health](https://github.com/zannahpierce-pico/happy-body/actions/workflows/supabase-health.yml) runs once a day at 13:17 UTC and on manual dispatch. It checks the Data API using the app's publishable key. The [database function](supabase/health.sql) returns only the number 1 and uses no tables. It does not change the app's sync time. For a new project, run that SQL once and set the project URL and publishable key in the workflow. Never supply an administrator key.

A failure appears in GitHub Actions. Notifications follow your GitHub preferences. [Supabase can still pause lightly used free projects](https://supabase.com/docs/guides/platform/free-project-pausing). [GitHub disables scheduled workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) after 60 days without public repository activity.

## Where the data lives

- Primary store: IndexedDB (`happybody`): settings, the workout log, history, today's session, progress (standards, check-ins, weigh-ins, photo metadata), photos.
- Mirror: localStorage keeps a copy of settings, log and history. On every launch both copies are compared and the stale one is repaired, so the log survives either store being cleared.
- Every write is awaited to transaction completion and the Settings tab shows the last save time or an error.
- The app asks the browser for persistent storage so iOS does not evict it. Still: export a backup from Settings now and then, and before reinstalling. The file includes personal progress photos.
- Signed in, the same data also lives in your Supabase account (see Accounts and sync).

## Program rules encoded

- Week 1: Sequence 1 × 6 rounds. Week 2: Sequence 1 × 4 then Sequence 2 × 4. Week 3 onward: all three sequences × 3 rounds.
- Weights: Seq 1 = 100 / 150 / 200 / 150 %, Seq 2 = 50 / 200 / 100 / 150 %, Seq 3 = 150 / 50 / 100 / 150 % of the base, for exercises 1 / 4 / 5 / 6.
- The rep setting applies to lifts (exercises 1, 4, 5 and 6) except Rocking Trunk. Exercises 2 and 3 always use six reps. Shifting Wave alternates sides. Rocking Trunk uses three left and three right at either setting, following the exercise page. At nine seconds per rep the full set takes 54 seconds. The timer announces each change of side.
- For two weights, Sitting Tower splits the single weight equally between hands. Lying Long follows the book’s example for switching to two weights. One 20 lb dumbbell becomes two 5 lb dumbbells, one quarter of the single weight per hand. The equipment list, spoken load and animation follow the chosen setup.
- Soreness, judged after a week: each sore exercise drops a level; at level 1 the base drops 1 lb instead, repeatable until it stops.
- Raising weight: once nothing is sore, the dumbbells feel comfortable and a session takes about 30 minutes, men add 2 lb and women 1 lb to the base, and keep doing so until all six Standards are met. Then maintain.
- Streak day = every slot of the day's plan logged (skips count so the round still completes).

## Tests

```
node --test tests/*.test.mjs         # all unit and model checks
node --test tests/program.test.mjs   # program logic and timer math
node --test tests/merge.test.mjs     # sync records and last-write-wins merge
node --test tests/motion-rig.test.mjs # 3D poses, contact, timing and cameras
node --test tests/motion-contact.test.mjs # rendered skin, mat, grips and supports
node --test tests/level-cues.test.mjs # level-specific voice and visual cues
node tests/e2e-movement.cjs          # private media, preview and workout controls
node tests/e2e-studio.cjs            # all levels, book comparisons and offline playback
node tests/e2e-workout.cjs           # optional full workout, real time, about 65 minutes
node tests/e2e.cjs                   # browser pass (Playwright): screenshots into tests/shots, persistence checks
node tests/e2e-progress.cjs          # Progress tab: weigh-ins, check-ins, photos, export/import
node tests/e2e-sync.cjs              # accounts and sync: two people, two devices, offline, photos (fake Supabase in tests/fake-supabase.cjs)
```

The studio and full workout tests require Playwright and a fresh private build. The full workout runs locally in an isolated browser, captures only that page’s audio and writes its results to a temporary directory. Set `REPS=3 LEVEL=3 READY=5 REST=3` for the shorter plan. The default uses level 5, six reps, ten seconds to prepare and five minutes of relaxation.

## Layout

```
index.html            shell
manifest.webmanifest  PWA manifest
sw.js                 service worker (precache, offline, update banner)
css/app.css           styles, light and warm-brown dark theme
js/app.js             boot, routing, top bar, service worker registration
js/store.js           IndexedDB + localStorage mirror, export/import, change tracking for sync
js/merge.js           sync records and last-write-wins merge (pure functions)
js/sync.js            sign-in and background sync with Supabase over fetch
js/motion/library.js  private exercise library, upload and download
js/motion/pose.js     timed 3D poses and step selection, using body.js, floor.js and upright.js
js/motion/studio.js   WebGL 2 renderer, using anatomy.js, surface.js, hands.js, camera.js and light.js
js/motion/display.js  model loading, rendering fallback and cleanup
js/motion/inspect.js  touch, mouse and keyboard camera controls
scripts/private-build.cjs  self-contained offline app with local media
scripts/deploy.mjs    validate private files, push code and launch publication
publish.html          signed-in publisher confirmation
js/config.js          Supabase project URL and publishable key (empty = no accounts)
js/program.js         weights, plans, positions, streaks (pure functions)
js/session.js         workout controller: start/pause/done/skip/undo/relax
js/timer.js           wall-clock tempo timer
js/audio.js           cues, speech, iOS keep-awake audio
js/wakelock.js        Screen Wake Lock
js/figure.js          generated line-drawing figures
js/photos.js          replace a drawing with your photo
js/data/exercises.js  the 18 exercises
js/views/*.js         Today, Program, Progress (Streak, Standards, Photos), Settings, exercise sheet
fonts/, icons/        Hanken Grotesk and Big Shoulders Display fonts, app icons
supabase/setup.sql    one-time backend setup: table, photo bucket, row-level security
```

## Open items from the brief

- Which grade of the five flexibility tests counts as meeting the standard, and whether Strength is set from current or ideal body weight (the app uses current).
- Table 2.1's row values were read from a skewed photo and fitted to the 3 lb and 5 lb per inch rule; worth a second look (`book-notes.md` has the findings).

Checked against the book: the week structure (sequences in blocks, 6 then 4 then 3 rounds), the reps rule, the weight percentages in Tables 8.2 and 8.3, the soreness rule, the weight-increase rule, the 30-minute Speed standard, and rest (chapter 5: rest is the exhale at the end of every rep, with no interval between rounds or sequences; every exercise here ends with a 2-second exhale, and the get-ready countdown is the app's own).
