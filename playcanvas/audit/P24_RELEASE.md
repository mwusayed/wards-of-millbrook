# P24 — Release candidate, full regression and launch

Evidence: `/home/claude/evidence/p24/` (logs, traces, shots, cost JSON, the frozen bundle). Run script: `evidence/p24/run-matrix.sh`.

## 1. The frozen candidate

| Item | Value |
|---|---|
| Source commit (bundle) | `64740bd120141ec0fe40b01355bc6278b8fc0e1a` (branch `playcanvas-port`) |
| Test-only commits after it | P24 fixture scoping (`town-life.cjs`, `town-week.cjs`, `region-perf.cjs`, `region-shots.cjs`); the bundle is unchanged |
| `game.js` | 1,318,211 B, sha256 `720aa11de6531a2139e2d38c4354592fee5cbd2a03b2b4d45d608a90fcec6852` |
| `game.js.gz` (the uploaded asset) | 430,165 B, sha256 `0c3bcc1befebe2a61c49d16ac6e24c64606a2ac34e66c03ff8fd832c5f01537e` |
| Loader (bridge) in the repo | `playcanvas/wardsgame.js`, sha256 `c91a920baf878838ab71ebb305c1be7b415e33e14b29c4a8aba6a330eded0b4e` (the P20 hardened loader) |
| Engine and tools | three 0.170.0; playcanvas 2.24.3; esbuild 0.23.1; typescript 5.6.3; tsx 4.19.2; vite 6.0.7; Node 22.23.5 |
| Feature switches (`src/sim/balance.ts`) | `PACK_CALLS = true`, `COVER_ENABLED = true`, `FEAR_ENABLED = true`, `PACK_ROLES = false` (owner decision) |
| PlayCanvas | project 1671175, scene 2680350; bundle asset `game.js.gz` id 319178817 (folder `world`, 319064754); loader script asset `wardsgame.js` id 319090645 |

## 2. Gate results

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | pass |
| Rules | `npm run test:sim` | pass |
| Routines, reservations, nav, rig, weeks | `npm run test:routine` | pass (42 planner tests among them) |
| Enemies, saves | `npm run test:enemies` | pass (includes `tests/saves.test.ts`: key, shape, round trip, refusal of bad saves) |
| QoL | `npm run test:qol` | pass |
| Regional homes | `npm run test:regions` | pass |
| Millbrook homes | `npx tsx tests/homes.test.ts` | 23/23 |
| Fair play | `node playcanvas/tests/legal-audit.cjs` | writes into game objects 0, forbidden calls 0: **AUDIT PASSED** |
| Loader | `loader.cjs` | 5/5 |
| Life | `life.cjs` 11/11, `life-anim.cjs` 19/19 | pass |
| Millbrook life | `town-life.cjs` | first run 8/11, after scoping 11/11 (see 3.1) |
| Millbrook week fixtures | `town-week.cjs` | first run 7/9, after scoping 9/9 (see 3.1) |
| Enemies | `enemy-nav` all, `enemy-sense` 8/8, `enemy-ai` 5/5 | pass |
| QoL in the browser | `qol.cjs` | 5/5 |
| Saves, browser | `fixtures.cjs` 5/5 (includes a save written by the original three.js build loading here) | pass |
| Controls | `control.cjs` | 11/11 |
| Stage A modes and goals | `modes.cjs` 7/7, `planners.cjs` 9/9 | pass |
| Baseline browser suites | `run-suites.cjs` | 184/185 in the matrix run; the one failure is chance (see 3.2); `smoke7` re-run twice: 48/48 both times |
| Real-time boot | `realtime.cjs` | pass; no page or console errors |
| Story, four fresh campaigns | `RESEED=1 trace.cjs 101 102 103 104` | 4/4 true endings, 0 page errors (3.4) |
| Seven-day observations | `week.cjs` Millbrook seed 61; east, west, south seed 62 (and seed 61 in P21–P23) | see 3.3 |
| Visuals | `region-shots.cjs`, before and after | see 4 |
| Cost | `region-perf.cjs`, candidate vs the build before P21 | see 4 |

### 3.1 Two Millbrook fixture files assumed only Millbrook had residents

`town-life.cjs` and `town-week.cjs` were written when Millbrook's 10 were the only residents with a home. With the regions' 19 running too, five checks failed on counts and floors, not on behaviour:

- **Beds at 02:00.** The check expected exactly 10 residents, all drawn. The regions' residents are in bed but not drawn, because nobody is drawn beyond 75 m of the player.
- **Door anchors.** The check routed every home on Millbrook's floor and expected 9 homes.
- **Full day.** The check counted one wash in a fixed 04:00–04:00 window. Bree wakes before 04:00, so she washes twice in that window.
- **Far count.** The check expected 10 residents not drawn.
- **Crowd check.** The check counted every moment event. It was also tripped by a moment of Cael's own: the game seed now draws differently (3.3), and his moment overlapped the window.

The fixes keep Millbrook's checks exactly as they were and make the rest per floor. The regions' residents are checked in bed and on their own floors. Their day counts are left to the region weeks, which count per resident's own day. The crowd check counts bench moments only. Re-runs: 11/11 and 9/9.

### 3.2 The one suite failure

`smoke7 [4]` checks that pistoleers keep their distance, aim, fire and reload. It needs at least one of about three shots to hurt the player. In the matrix run all three missed (`hurt 0`, 3 wind-ups, distance 13.8 m). The suites run with unfixed random draws, and each shot has a random spread. Two re-runs of `smoke7` passed 48/48. This is chance, not a regression; nothing in this release touches gunners. Follow-up: give that test fixed draws.

### 3.3 Seven-day observations

The new regional homes create more objects while the world is built, and each takes a random id. That moves the page's fixed random sequence, so this build's game seed differs from the earlier builds'. Weather and timing jitter therefore differ too. Comparisons with older runs are made only where neither matters.

- **Millbrook**, seed 61:
  - all 29 residents with a home: 3,782 activities, 0 missed;
  - coverage report: 0 failures (COVERAGE OK).
- **East, west and south**, seed 62:
  - the 19 regional residents: 0 failures;
  - east week: 0 of 3,808 activities missed;
  - walkers on source schedules: 151, 299 and 194 failures, the same lines as the pre-P21 baseline (0 new). That is follow-up F5.
- **Seed 61** for all three regions: the same results (`P21_EAST.md`, `P22_WEST.md`, `P23_SOUTH.md`, section 5).

### 3.4 Story

The four campaigns used the same seeds as P14 and the QoL build, each played start to finish by the autoplay bot (`evidence/p24/full/trace-10x.json`):

| Seed | Game seed | Ending | Collapses | Page errors |
|---|---|---|---|---|
| 101 | 184447 | true ending, day 48 | 8 | 0 |
| 102 | 183994 | true ending, day 10 | 4 | 0 |
| 103 | 495177 | true ending, day 48 | 10 | 0 |
| 104 | 905053 | true ending, day 49 | 16 | 0 |

The ending days differ from the QoL build's (25, 7, 53, 39) because the game seeds differ (3.3). They are different campaigns, not slower ones.

## 4. Visuals and cost

**Visuals** (`evidence/p24/regions-before-after.jpg`, from `shots/` and `shots-base/`). Each regional home was shot inside and from the street on the candidate. The same camera poses were then replayed on the build before P21 (`POSES=`). From the street the kept houses look the same in both builds. Inside, the rooms were bare before, with residents standing about. Now they are furnished, and the residents are at their seats. The street poses for the Quill cottage and the Brasks' house face a wall, so those two shots show nothing useful. That is a weakness of the fixture's 6 m rule, not of the build.

**Cost.** This is the per-frame CPU update in milliseconds (simulation, all life drivers and walkers, no rendering). It was measured on this 2-core VM without a GPU, so it is relative only. Each cell is the average before → after; the last column is the 99th percentile.

| Place | First 30 frames | 08:00 | 13:00 | 21:00 | p99, first frames |
|---|---|---|---|---|---|
| Millbrook | 5.55 → 5.50 | 1.48 → 1.80 | 1.08 → 1.25 | 1.12 → 1.15 | 46.8 → 49.8 |
| Ashford | 1.92 → 3.46 | 0.96 → 1.17 | 0.76 → 1.35 | 1.02 → 1.41 | 6.1 → 15.4 |
| Fernhollow | 0.91 → 1.70 | 0.58 → 1.13 | 0.60 → 0.73 | 0.66 → 0.97 | 6.5 → 10.7 |
| Gullhaven | 0.90 → 1.23 | 0.64 → 0.85 | 0.65 → 0.79 | 0.83 → 0.93 | 5.3 → 8.5 |

The 19 new residents add up to about 0.6 ms a frame in their own region and almost nothing elsewhere. The largest change is in the first frames after arriving in Ashford.

**Blocked:** frame rate on real hardware (P19). This machine has no GPU. The numbers above are not a budget.

## 5. Requirement matrix

| Prompt | Status | Notes |
|---|---|---|
| P13 enemy navigation | pass | enemy-nav fixtures |
| P14 senses | pass | enemy-sense 8/8 |
| P15 pack behaviour | pass, `PACK_ROLES` off | roles are an owner decision |
| P16 cover and fear | pass, both on | enemy-ai 5/5; matched Story campaigns |
| P17 habits | partial | pure rules and tests only; presentation not wired (`P16_P20_STATUS.md`) |
| P18 lights | partial | pure rules only; renderer wiring not done |
| P19 budgets | **blocked** | needs a real GPU |
| P20 loader and saves | pass in the repo | loader 5/5, saves tests. On PlayCanvas the loader script is updated by hand: see 6 |
| QoL batch 1, 2, 3, 6, 9 | pass | qol 14 headless + 5 browser. Items 4 and 5 are owner decisions |
| P21 east, P22 west, P23 south | pass | 19 residents in 13 kept houses; weeks clean on two seeds |
| P24 | pass | launch updated 13 Dec 2026: see 6 |
| P25 | `P25_MANUAL_PLAY.md` | the real five-player study has not been run |

**Owner decisions still open, none switched on quietly:**
- D21-1 to D21-5, D22-1 to D22-4 and D23-1 to D23-2: who lives where and relationships (`P21_EAST.md`, `P22_WEST.md`, `P23_SOUTH.md`).
- `PACK_ROLES`.
- QoL items 4 (urgent needs) and 5 (the first morning).
- Follow-ups F1–F7 in `P25_MANUAL_PLAY.md`.

## 6. Launch and rollback

**Deployed to the launch on 13 Dec 2026.** Asset 319178817's file was replaced in place, keeping its id, folder and `preload: false`.
- The file now served is 430,165 B, and its sha256 matches the candidate (`0c3bcc1b…`). This was checked by fetching the asset's URL.
- `launch.playcanvas.com/2680350` boots to the title. It shows the owner's existing save under Continue (Day 3, 15:00), so that save is still readable.
- The running game has 29 residents with a home and 22 homes. The console had no errors.
- The loader script `wardsgame.js` was left as it was (925 B, the original). Step 2 below is still optional.
- The public build was not republished.

The steps used, kept for the next deploy:

1. **Bundle.** Open project 1671175, folder `world`, and replace the file of asset `game.js.gz` (id 319178817) with `game.js.gz` from the candidate: 430,165 B, sha256 `0c3bcc1b…f01537e`. Do not create a new asset; keep the id, so the loader still finds it. In the Editor console:

   ```js
   editor.call('assets:uploadFile', { asset: editor.call('assets:get', 319178817), file, name: 'game.js.gz', type: 'binary', parent: editor.call('assets:get', 319064754), preload: false }, console.log)
   ```

   Here `file` is the candidate's `game.js.gz`. Check that the asset's file now hashes to `0c3bcc1b…`.
2. **Loader (optional, P20).** Replace the text of script asset `wardsgame.js` (id 319090645) with `playcanvas/wardsgame.js` at the candidate commit (sha256 `c91a920b…`). First save the current text: it is the rollback for this step.
3. **Check.** Launch the scene. It must boot to the title, start a game in first person, and move and fire, with sound after the first click. The console must show no errors.
4. **Do not republish** the public build (https://playcanv.as/p/C17x3tGW/). That needs a separate instruction from the owner.

**Rollback.** Put back the previous bundle bytes:
- file `evidence/p15/on/game.js.gz`;
- 422,978 B;
- sha256 `56c8e31bbc044c5bb830cd95c770e7045c22292f206e85cf361ab704a942b962`;
- the play-test build from commit `3ea5ad8`.

Upload them into the same asset (id 319178817) the same way. They can be rebuilt from `3ea5ad8` with `node playcanvas/build.mjs`, but the build stamp differs, so the bytes will too. If the loader was replaced, restore its saved text. Sources for every build are on `playcanvas-port`; `main` is untouched.

## 7. Second candidate: F5 (13 Dec 2026)

This candidate is the first one plus the F5 walker fix and test-only changes (`P25_MANUAL_PLAY.md`, F5 status). It is live on the launch.

| Item | Value |
|---|---|
| Source commit | `a88c346` |
| `game.js.gz` | 430,261 B, sha256 `24ed7b139602dcef564a3f35bfa89f690fc805582570b638f180e77c9a0aa5ac` (`evidence/rc2/`) |
| Deployed | asset 319178817, replaced in place on 13 Dec 2026. The served bytes were checked against the hash. The launch boots with 29 residents in 22 homes and no console errors. |

**Re-run on this build** (`evidence/f5b/`):
- `test:routine` (walker 14/14) passes.
- Browser suites: 185/185. They now run with seeded random draws (`SUITE_SEED`), and `smoke7` passed 48/48 twice.
- `fixtures`, `control`, `modes`, `town-life`, `town-week`, `life`, `qol`: all pass.
- Region shots: the street poses now find a clear view, so the Quill and Brask shots are fixed.
- Story 101–104: four true endings, on the same days as the first candidate, with 0 page errors.
- Weeks, seed 61:
  - Millbrook: 0 failures;
  - source walkers: east 46, west 82, coast 15 (they were 151, 299 and 194);
  - residents with a home: 0 missed.

**Rollback to the first candidate:** `evidence/p24/candidate/game.js.gz` (sha256 `0c3bcc1b…`). For the play-test build, see section 6.

## 8. Third candidate: P18 window glow, and the public build (13 Dec 2026)

- **Source:** commit `9b235f4` (P18 wiring).
- **Bundle:** `game.js.gz`, 430,554 B, sha256 `49dae185ac32f254fd31610744a591d9b3c01c412d7c16f4bcffe47b3793db4a` (`evidence/rc3/`).
- **Checks on this build:**
  - `lights.cjs`: at 20:30, 10 of the homes with windows glow, and each glows exactly when one of its residents is home and awake. At 02:30 only the watch barracks glows, because its night watch is awake.
  - `test:regions` 15/15, `envlife` 4/4, `test:routine` passed, browser suites 185/185.
- **Launch:** asset 319178817 was replaced in place. The served bytes were checked against the hash.
- **Public build, republished on the owner's instruction:**
  - builds 802535 (0.9.6, candidate 2) and 802536 (0.9.7, this one) were published;
  - 802536 is the project's primary build, the one https://playcanv.as/p/C17x3tGW/ serves;
  - the earlier primary, 799017 (2 Dec), is kept, and making it primary again rolls back;
  - neither this machine nor the owner's Chrome (certificate warning) could open playcanv.as, so the public page itself was not loaded.
- **Not wired:** P17 habits (enemy day/night poses: dens, campfires, patrols). Wiring it changes where and how enemies spend their time, and the Stage A mode goals would need to be re-run. It is the next prompt to take.

## 9. Fourth candidate: P17 habits (13 Dec 2026)

**What changed** (`src/render/enemies.ts`, the `hour` hook in `main.ts`):
- Habits come from `habits.habitFor`. Hounds and wolves rest in their den by day (07–17) and roam at night. Raiders and bandits keep to their fire at night (20–05) and patrol by day.
- A resting enemy stays at home and lies low (the model is lowered by 20% of its height).
- Habits change presentation only: no stat changes, no spawns and no rewards. The wander draws are still made, so the gameplay random stream is unchanged.
- An alert, a hit or a chase ends the rest on the same tick.
- Dawn and nightfall changes are covered by `habits.cjs`. It checks hound by day (rests), hound by night (roams), raider by night (rests) and raider by day (patrols), and that a hit ends each rest. All four pass.

**Checks on this build** (`evidence/p17/`):
- `test:enemies` and browser suites 185/185.
- `enemy-sense`, `enemy-nav`, `modes`, `planners`, `fixtures`, `control`, `qol`, `lights` and `habits` all pass.
- `enemy-ai` 5/5 once its page starts from a reseeded stream, as the Story runs already do.
- Story 101–104: four true endings (days 22, 24, 10, 14), 0 page errors. The days differ from earlier builds because enemies now spend their days differently.

**Finding (follow-up F8).**
- `coverBandit` decides on a ring of 8 points 3 m around the bandit. Whether one of them is both reachable and hidden depends on where its random wander has taken it when it decides to fire.
- Without a reseeded stream, the P18 build (`9b235f4`, the one live before this) failed the check: its world building made different random draws and shifted that wander.
- With the reseeded stream, the F5 and P18 builds fail and this one passes. The cover code has not changed since P16.
- Suggested fix: a wider ring or more points, or a short search along the nearest wall.

**Deployed (13 Dec 2026, evening).**
- **Bundle:** `game.js.gz` (430,822 B, sha256 `300a40bc…5d560`, `evidence/rc4/`).
- **Launch:** replaced the file of asset 319178817 in place; the served bytes were checked against the hash. The launch boots to the title with 29 residents in 22 homes and no console errors.
- **Public build:** published as build 802542 (0.9.8) and made the project's primary build, which https://playcanv.as/p/C17x3tGW/ serves.
- **Rollback:** make 802536 (0.9.7, P18) or an earlier build primary again.

## 10. Owner decisions taken (13 Dec 2026, "do all of them")

| Item | Decision | What was built |
|---|---|---|
| Who lives where (D21–D23) | Keep the placement as built; write no relationships between housemates | Nothing changed. Housemates share a house and take turns at the privy and basin; no family ties are invented |
| Pack roles | **On** (`PACK_ROLES = true`) | Hounds and wolves get one pressure member and up to two flankers. New check `enemy-ai.cjs packRoles`: exactly 1 presses, at most 2 flank, each flanker has its own point, and the pack still bites |
| QoL 4: urgent needs | Severity and a pointer | Each urgent need shows `!` (urgent) or `!!` (nearly an accident or collapse), worst first. The worst also points to the nearest privy, well, bed or basin with distance and compass, e.g. "!! You need the privy (privy 6 m NE)". Code: `src/sim/urgency.ts`, HUD; tests `tests/urgency.test.ts`, `urgency.cjs`. No numbers change |
| QoL 5: the first morning | A gentler collapse wake-up | After a collapse, bladder and bowel are at most half their urge and thirst and hunger are lifted clear of their warnings. The fee, stress and trauma roll are unchanged (`state.collapse`, tested) |
| F8: cover | Wider search as a fallback | P16's own ring of 8 at 3 m is tried first. Only if it finds nothing are 12 bearings at 2 m and at 4.5 m tried. Using all three rings at once changed the barrow suite's fights (smoke5 failed), so the fallback keeps every choice P16 already made |
| Late walkers on source timetables | Keep the source's timetables | Faithfulness: the remaining lateness (east 46, west 82, coast 15 a week) is the source schedule, not the port |
| P19 frame rate, the five-player study | Blocked | They need a GPU and real players |

**Test fix found on the way.** `life.cjs reload` failed from the P18 build on: the game seed moved, and Bram was stepping into the privy at 23:59 when the save was made. A save made during the half-second step into a spot loads at the spot itself, up to 0.6 m away. The check now allows that; every other case keeps 0.15 m.

**Fifth candidate** (commit `a81465b`, `game.js.gz` 431,566 B, sha256 `3714c6b9012578eb2f725b3c91742512f282c0d76fbcccef34518d48679a0d29`, `evidence/rc5/`). Checks:
- `test:sim`, `test:routine`, `test:enemies`, `test:qol` and `test:regions` pass, plus `urgency` 4/4 and `cover` 7/7.
- Browser suites 185/185.
- `enemy-ai` 6/6 (with `packRoles`); `enemy-sense`, `enemy-nav`, `modes`, `planners`, `fixtures`, `control`, `qol`, `lights`, `habits`, `urgency` and `town-life` all pass; `life` 11/11.
- Story 101–104: four true endings (days 8, 13, 15, 29), 0 page errors.

**Deployed (19 Dec 2026).**
- **Bundle:** asset 319178817's file was replaced in place with candidate 5 (431,566 B, sha256 `3714c6b9…`). The served bytes were checked against the hash.
- **Loader:** script asset 319090645 was replaced and parses as `wardsGame`. The original text is kept as the rollback: it is `e6ca586:playcanvas/wardsgame.js`, 925 B, sha256 `80eb6606…`, which matches what was live.
- **Finding:** the first 0.9.9 publish (build 804813) would not start. playcanv.as serves `game.js.gz` labelled `Content-Encoding: gzip`, and after the browser undoes that label the body is still our gzip (the 0.9.8 build behaves the same way). The P20 loader trusted the header and ran the compressed bytes as text. The fix is that the loader now decides by the gzip magic bytes, and only a labelled body without them is treated as already decoded. A new `loader.cjs` case covers this; 6/6 pass. The fixed loader is 2,760 B, sha256 `d8ba312a…`. Build 804813 also returned 404 for the bundle in its first minutes. The rebuilt 804814 served it at once.
- **Launch:** boots to the title, with the owner's save under Continue.
- **Public build:** published as build 804814 (0.9.9) and made primary. https://playcanv.as/p/C17x3tGW/ serves it, boots to the title and fetches the 431,566 B bundle. The broken 804813 was never primary for more than a minute; it is left in place, not deleted.
- **Rollback:** make 802542 (0.9.8) primary, put the candidate 4 bundle (`evidence/rc4/`) back, and restore the loader from `e6ca586`. Note that 0.9.8 works only because its loader is the original one, which always decompresses.
