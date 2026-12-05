# P12: Seven days of town life, quest access and reload

Branch `playcanvas-port`, commits `44dcb4a` (plan) to `P12` (this report). Plan: `docs/superpowers/plans/2026-12-05-p12-seven-day-town-life.md`. Evidence: `/home/claude/evidence/p12/` (final runs in `final/` and `matrix/`; earlier runs kept beside them). Final bundle (after the review fixes, `P12i`): `game.js` sha256 `62337020848a3a50…`, copied to `/home/claude/port/baseline/p12-game.js`. Earlier bundles are kept with their partial matrices: pre-review `7f8fd2a90a26f09c…` (`p12-prereview-game.js`, `matrix-prereview/`) and `P12h` `8c49fba0d0770bc2…` (`p12h-game.js`, `matrix-p12h-a/`).

P12 is a proof phase. It found seven real gaps, and each was fixed test-first. Two were source behaviour: walls, and reloads. Five were Stage B: wet mornings after midnight, crowd queues, and, from the final review, queue places that could not be walked to (with a follow-up the matrix found) and chats from indoor moments. It also adds the seven-day harness, the coverage analyser and eleven in-game fixtures. No save field, quest, dialogue, death, economy or enemy change; no dependency change.

## 1. Acceptance

| Requirement (P12 prompt) | Result | Evidence |
| --- | --- | --- |
| Deterministic seven-game-day harness for all Millbrook residents | **Met.** `playcanvas/tests/week.cjs` records 10,920 minutes (03:00 day 2 to 17:00 day 9) for all 18 walkers on a deterministic page. Its self-check covers every minute sampled, no event log at its cap, no page error, and source stops recorded. | `final/week-61.log`, `final/week-62.log` |
| Ordinary-day and explicit rain, gate and night-role fixtures | **Met.** `rainDay`, `gateNight`, `pinnedDay` and `nightRole` (`playcanvas/tests/town-week.cjs`) each record a whole plan day and run the analyser on the slice. | `matrix/town-week.log`, `matrix/slices/` |
| Actual completions and assigned spot ids, not planner intent | **Met.** `tests/week/coverage.ts` counts only `ok` events from the drivers and checks each against the resident's own anchors. Home and public spots are also checked by position (within 0.6 m of the spot or its approach). | `coverage-61.md`, `coverage-62.md` |
| Ordinary and interrupted-day denominators kept apart | **Met.** Each seed: ordinary 50, rain 20, no-home 48 calendar days. Fixtures: rain 10; gate 9 and pinned 1; pinned 1 and ordinary 9. | section 2 |
| 02:00 bed coverage for non-night roles | **Met.** 63 of 63 non-night resident-days on each seed (Vole's 7 nights are his shift). | section 2 |
| At least 2 meals, 2 privy visits, 1 wash and 1 optional moment per ordinary full day | **Met.** Every resident-day on both seeds: 3 meals, 2–4 privy visits, 1 wash, 1 moment, 1–2 sleeps; 0 misses. | section 2 |
| Every private act in a private spot | **Met.** "Private" is yes on every resident-day: privy in the own privy and hidden, wash indoors at home, never visible in the privy. | `coverage-*.md` |
| Quest givers against the old windows: boundaries, inside, across midnight | **Met.** 4,498 window samples per seed (start, start + 1, end − 1, every 15 minutes, and 23:59, 00:00 and 00:01 of each midnight crossed): 0 lost minutes. Every minute of every walker checked (174,720 per seed): 0 lost. `questPins`: 35 pin cases plus the mq4:1 night, all pass. | section 3 |
| Occupied furniture, unreachable routes, dialogue during bed entry, crowd queues, cold-night washing | **Met.** `occupiedStool`, `occupiedBed`, `refusedRoute` and `crowdQueue` pass; P11's `talkDuringBedIn` (life-anim) passes; washed after waking on 70 of 70 resident-days per seed. | section 4 |
| Continuous against reload at 23:59, midnight and mid-activity | **Met.** `reloadCompare` finds 0 differences for all 18 walkers at T + 1, 5, 30 and 120 in four cases, after one fix (section 4.3). | `matrix/town-week.log`, `reload/` |
| Near/far does not change combat randomness or daily variation | **Met.** `nearFarRng`: identical over 116 minutes of the gate night. | section 5 |
| No unexplained coverage gaps | **Met.** Both seeds and all four slices: COVERAGE OK. | `final/report-61.log`, `final/report-62.log` |
| No walker stuck over 10 real seconds at normal speed | **Met.** 0 walker-hours with a stall over 2 s on either seed (124 before the fix, section 6.1); fixture stall monitors at most 0.13 s. | `final/week-*.log` |
| No lost quest access | **Met.** 0 lost minutes on both seeds; questPins all pass. | section 3 |
| No new game-save fields | **Met.** No save code changed. The save's top-level keys (`extra`, `s`) equal a P11 bundle's save. | `reloadCompare` |
| Required rules, browser and Story regressions | **Met.** 4/4 true endings; one longer campaign (section 7). | section 7 |
| Coverage table by NPC and day, with reasons for permitted exceptions | **Attached.** `playcanvas/audit/p12/coverage-61.md` and `coverage-62.md`. | section 2 |

## 2. Coverage, by resident and day

Seeds 61 (game seed 289741: rain on day 4, storm on day 5) and 62 (game seed 806849: rain on day 6, storm on day 8, overcast on days 2 and 7). The full tables, one row per resident per plan day, are `p12/coverage-61.md` and `p12/coverage-62.md`. Each resident's seven plan days (2–8) on each seed:

| Resident | Days | Ordinary / rain | Meals | Privy | Wash | Moment | Sleep | Missed | 02:00 bed | Spots and private | Washed after waking | Longest stall (s) | Lost access (min) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bram | 7 | 5 / 2 | 3 | 2–3 (61), 2–4 (62) | 1 | 1 | 1 (61), 1–2 (62) | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Sera | 7 | 5 / 2 | 3 | 2–3 (61), 2–4 (62) | 1 | 1 | 1 (61), 1–2 (62) | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Cael | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Maren | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Dorran | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Petch | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Fenn | 7 | 5 / 2 | 3 | 2–4 (61), 3–4 (62) | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Yara | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Renn | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | 7/7 | yes | 7/7 | 0 | 0 |
| Vole (night role) | 7 | 5 / 2 | 3 | 2–4 | 1 | 1 | 1–2 | 0 | on duty (n/a) | yes | 7/7 | 0 | 0 |

Two sleeps in a day are one night split by a night privy visit. Denominators per seed: **ordinary 50, rain 20, gate 0, pinned 0, no-home 48** (8 walkers × 6 whole calendar days). Fixture slices (`matrix/slices/*.md`): rainDay rain 10; gateNight gate 9, pinned 1; pinnedDay pinned 1, ordinary 9; nightRole Vole ordinary 1, rain 1.

### Permitted exceptions

| Walker | Not applicable | Reason |
| --- | --- | --- |
| Brannic | beds, meals, privy, wash, moments | No home yet: rooms above the Counting House need an upper floor or the north-wall annex (O2). |
| Tolan | same | No home yet: Tankard upstairs or a rented room (O2). |
| Tomlin | same | No home yet: Tankard upstairs (O2). |
| The man with no name | same | No home yet: the stable loft or a ground-level hay loft (O2). |
| Lira | same | No home yet: the Spire needs floors or a partition (O2). |
| Aldric | same; absent all week | No home yet (O2). Absent by the source's own rule until `gateHeld` (`presentNow`, same on `main`). |
| Pip | same | No household decided; no invented biography (O1). |
| Garth | same; absent all week | Not in U2's Millbrook homes; default proposal a third barracks bunk (O3). Absent by the source's own rule until `westGateOpen`. |

These eight walkers are still checked for stalls, presence and quest access (section 3).

## 3. Quest access

**The week traces.** Every life resident's protected windows are sampled at the start, the minute after, the last minute, every 15 minutes inside, and at 23:59, 00:00 and 00:01 of any midnight a window crosses (Vole's 17:30–10:00 shift). That is 4,498 samples per seed. Each must be within 1.2 m of the source stop for that hour, or on the planned walk into a second or later window. Every minute, every walker must be present (or absent by the story's own rule), hidden no more than 12 minutes in a row, and within 2.4 m of the walk grid reachable from the square. Source-schedule walkers must be within 0.75 m of their stop once the route there, at 1.6 m per minute plus 5 minutes, is walked. Result on both seeds: **0 lost minutes** (174,720 walker-minutes checked per seed; Aldric and Garth absent by the story, 10,920 minutes each).

Run on the first, pre-fix trace, the same check reports Brannic from 06:11 and the man with no name from about 06:31 every day, about 570–650 minutes each. That is the stall of section 6.1, seen as lost access.

**questPins** (labelled quest stages, live pins). Each pin is set at 06:00, mid-window, 23:59, 00:00 and 02:00 on day 3. The resident must reach the source stop within route ÷ 1.6 m/min + 5 minutes and hold it for 60 minutes, and the game's talk must open a dialogue with their name. Reached / allowed, in minutes:

| Pin | 06:00 | Mid-window | 23:59 | 00:00 | 02:00 |
| --- | --- | --- | --- | --- | --- |
| Dorran `sq1:0` | 2/6 | 1/5 (12:00) | 19/24 (from bed) | 19/24 | 19/24 |
| Petch `mq1:0` | 9/14 | 1/6 (12:00) | 1/6 | 1/6 | 1/6 |
| Fenn `lure:1` | 30/35 (from bed) | 1/5 (16:00) | 28/34 (moment) | 28/34 | 30/35 |
| Renn `mq4:0` | 1/6 | 1/5 (08:00) | 9/14 (from the privy) | 9/14 | 10/14 (from bed) |
| Renn `mq4:1` | 1/6 | 1/5 | 9/14 | 9/14 | 10/14 |
| Renn `mq4:2` | 1/6 | 1/5 | 9/14 | 9/14 | 10/14 |
| Renn `wq1:0` | 1/6 | 1/5 | 9/14 | 9/14 | 10/14 |

All 35 held for 60 minutes and answered `talkTo`. With mq4 at stage 1 from 19:30, Renn is at the gate (his stop 2, 0 m off, pinned) at 20:00, 23:59, 00:00 and 03:59.

## 4. Edge cases and reload

### 4.1 Interrupted days (Task 4)

- **rainDay** (day 4, rain): 10 rain resident-days, every moment indoors.
- **gateNight** (mq4 stage 1 and `gateStarted` at 20:00, labelled): 9 gate days and Renn pinned. Renn is within 1.2 m of the gate every minute from 20:00 to 01:00. Vole is at his post at 02:00 (0.27 m). Everyone else is in bed at 02:00. No resident spends a minute at an outdoor moment after 20:00; five had been outdoors in the two hours before.
- **pinnedDay** (Petch held by `mq1:0` all day): counted under pinned, 0 lost minutes on the source schedule.
- **nightRole** (Vole across two shifts): working at 02:00 both nights (0.27 m from his post). Both his days have a sleep, 3 meals, 3 privy visits and 1 wash after waking.

### 4.2 Furniture, routes and queues (Task 5)

- **occupiedStool:** Bram's stool held for 6 minutes from breakfast. He waits (4 minutes in `wait`), then eats, with one completion. Held all block: one `occupied` miss, and nothing of his held afterwards.
- **occupiedBed:** his bed held for 10 minutes at bedtime. He waits, then is in bed and asleep at 02:00.
- **refusedRoute:** the barracks door locked for navigation 09:50–10:40, across Vole's walk home. The navigation logs `goal-blocked`, then `no-route`. He waits at his post, makes no claims, is never inside a wall, and never stalls (monitor 0 s, driver 0.13 s). He is home by 10:50. Privy, drink and moment are missed with "not reached", and he washes after waking.
- **crowdQueue:** Petch, Yara, Maren and Cael sent to the west bench for the same 25 minutes (labelled). One sits at a time. Three wait 0.67–0.69 m apart, all clear of the way in. Nobody stalls. Each logs one moment (Petch ok, three `occupied`), and nothing is held afterwards.
- **Dialogue during bed entry:** P11's `talkDuringBedIn` (life-anim.cjs), re-run: pass.
- **Cold-night washing:** the analyser checks every trace: 70 of 70 resident-days per seed washed after waking and before the first work window.

### 4.3 Continuous against reload (Task 6)

Page A lives T − 30 to T + 120 without a break. Page B lives to T, saves, reloads the page and continues from the title screen with the save it wrote. Quest pins are live on both pages, as in play.

| Case | T | Differences (18 walkers × 4 checkpoints) | Completed twice | Rebuilt block counted |
| --- | --- | --- | --- | --- |
| Before midnight | 23:59 | 0 | 0 | 0 |
| Midnight | 00:00 | 0 | 0 | 0 |
| Bram's supper (20:42–21:02) | 20:52 | 0 | 0 | 0 |
| Vole's privy after his shift (10:07–10:15) | 10:11 | 0 | 0 | 0 |

The rules: the same block kind and anchor; from T + 5 the same phase (or `loop` against `enter` in the same spot); posed within 0.3 m, walking within 2 m; source walkers within 0.5 m. Before the fix of section 6.4, three source walkers were up to 33 m off at T + 1 and T + 5 (`reload/run3.log`).

## 5. Near and far

`nearFarRng`: the P02 gate night (labelled setup, the bot playing) on two pages with seed 61. On page B every resident is far and undrawn for the whole fight (`folkEye([500, 500])`; 10 of 10 residents undrawn against 1 on page A). Minute by minute for 116 minutes, the gameplay random stream, the player's health and every enemy's health are identical. That covers 116 distinct stream states, up to 21 enemies, and the player down to 72 health. `gateHeld` comes at the same minute (104.7), every resident's plans for days 2–9 are equal, and the 18 completions are the same. No resident code draws the gameplay stream (`grep -n gameplayRng src/render/npcs.ts src/render/life.ts` prints nothing).

## 6. What P12 changed in the game

### 6.1 Source walkers go round walls (P12b)

The first seven-day trace found Brannic stuck 646 s and the man with no name 585 s in a row, every few days. The p02 and p09 bundles and `main` behave the same. A source walker heads straight for its stop. When that line meets a wall away from the door, it slides back and forth along the wall. Each tick still moves, so its 3-second ghost never fires, and it stays there until the next stop.

Now `sim/nav` `detourVia` gives such a walk the town route, and `Townsfolk.router` asks it once when a source stop without its own `via` begins. A clear line is walked exactly as before, tick for tick (test). Result: 0 stall hours over 2 s, against 124.

### 6.2 Moments on wet mornings and around midnight (P12d)

The optional moment followed the plan day's own weather. So Vole's moment the morning after his shift (10:20) stood at his doorstep in the rain, and Fenn's late moment ran five minutes into a wet day. `planDay` now takes the next day's conditions as well (default: the same day's, so every other plan is unchanged). The moment is indoors when any part of it falls on a wet or sheltering day.

### 6.3 Queues at held spots (P12e)

Everyone waiting for a held seat, bed or privy stood on its approach point. A waiter now takes the first free `queue:<spot>:<k>` place, `LIFE_QUEUE_STEP` (0.7 m) × (k + 1) back from the approach, away from the spot, snapped to the walk grid and facing it. The place is given back on claiming the spot, when the waiter steps up to the approach first, or when the block ends. Tunables are in `balance.ts`. Keys are transient and never saved.

### 6.4 Source walkers after a load or a clock jump (P12f)

On every page load the source-schedule walkers came back at their first stop and walked from there; `main` behaves the same. After a daytime reload the man with no name, a trader, was about 25 minutes from his stall. They are now rebuilt from the clock after a load or a clock jump over 2 minutes, the contract the residents' drivers keep (P09 section 5): at the stop for the hour, or on the walk there at 1.6 m per minute (`sim/source`, `Townsfolk.rebuildAt`). A new game keeps the source opening.

### 6.5 Final review fixes (P12h)

- **Queue places a waiter can reach.** The real walker was walked from every posed spot's approach to its four queue places in the town as built. 15 of 164 were never reached: places behind beds and walls in small homes, mostly the third and fourth. `sim/reserve` `queueStand` now gives a place only with its route from the approach, and only when that route is no more than `LIFE_QUEUE_DETOUR` (1.0 m) longer than the straight line. Waiters walk the route and skip unusable places; with none free they wait at the approach.
- **A straight step where it is walkable (P12i).** The matrix on P12h found P09's `privyOccupied` failing, 10/11. Bram's first place at the bakery privy was reached along the grid route, a 1.34 m dogleg, because the approach's own grid cell counts as blocked. Walked there and back, it left him no time to go in before his visit ended. `queueStand` now takes the straight step whenever that line keeps 0.2 m (`LIFE_QUEUE_STRAIGHT_R`) from every collider, measured exactly against the boxes (`nav` `segmentClear`), and the route only otherwise. The real-walker check on every place still passes.
- **No chat from an indoor moment.** After 6.2, a moment that touches a wet or sheltering next day is indoors. But the town planner could still pair it into an outdoor chat running past midnight. Pairing now skips indoor moments. Real routines never meet this case; two test neighbours living Fenn's day do.

The P12h build's seven days on seed 61 were identical, minute by minute, to the pre-review build's; the final build's coverage is unchanged (section 2).

## 7. Regression matrix (final build)

Logs: `/home/claude/evidence/p12/matrix/` (`run-rest.sh`, `run-full.sh`), all on the final bundle. On P12h the matrix found `privyOccupied` failing (10/11, `matrix-p12h-a/life.log`); P12i fixed it (section 6.5).

| Check | P11 final | P12 final |
| --- | --- | --- |
| Rules tests | 111/111 | 111/111 |
| Day planner / home layouts / reservations / navigation | 25 / 23 / 7 / 19 | 29 / 23 / 8 / 19 |
| Rig clips / activity sequences / sound cues | 8 / 8 / 6 | 8 / 8 / 6 |
| Coverage analyser / walkers (new) | — | 27 / 13 |
| Legal-action audit of the bot | pass | pass (0 writes into game objects, 0 forbidden calls) |
| Bram's life fixtures (in game) | 11/11 | 11/11 |
| Town life fixtures (in game) | 11/11 | 11/11 |
| Activity fixtures (in game) | 19/19 | 19/19 |
| Seven-day fixtures (in game, new) | — | 11/11 |
| P02 scenario fixtures | 5/5 | 5/5 |
| Control fixtures | 11/11 | 11/11 |
| Mode fixtures | 7/7 | 7/7 |
| Mode planner runs | 9/9 | 9/9 |
| Game's browser suites | 185/185 | 185/185 |
| Real-time check | pass | pass, 0 page errors, 0 console errors |
| Story to the true ending, matched campaigns (`RESEED=1`, seeds 101–104, P11 and P12 bundles side by side) | 4/4 (days 8, 8, 7, 15) | **4/4** (days 8, 8, 7, 46), 0 missed instalments, 0 page errors |

Notes on the Story campaigns (`full-p11.log`, `full-p12.log`):
- **The P11 bundle reproduced its own record exactly:** days 8, 8, 7 and 15, ticks 101,994, 64,648, 68,236 and 130,733. (Its first attempt timed out loading the page while the P12 run started beside it; it was re-run alone, `full-p11-attempt1-timeout.log`.)
- **Seeds 102 and 103:** P12 is identical to P11, down to every log line and every state hash.
- **Seed 101:** the same day 8, 324 ticks later. It first differs at log line 458 (tick 76,763), the bot's idle stroll choice.
- **Seed 104:** day 46 instead of 15, with 13 collapses against 7. It first differs at log line 634 (tick 81,718), at the same choice. After that the bot spent its extra days on the Cinder Wraith: 84 "Fighting the Cinder Wraith" lines against 5 in the P11 campaign.
- **Bisect** (seed 104, side bundles from `git archive`, `/home/claude/port/bisect/`): P12e (`c25dfe9`) gives day 15 (tick 133,310, 6 collapses); P12f (`456b9db`) gives day 46 (tick 438,060), identical to the final bundle.
- **Why:** the bot's idle stroll (`playcanvas/bridge/autoplay/story.ts:165`) draws `Math.random`, which the townsfolk's idle fidgets also draw (`src/render/npcs.ts:191–192`). Source walkers that are rebuilt after the bot's nightly sleep stand idle at their stops, so the cosmetic draws shift and the bot strolls elsewhere. It is the same sensitivity the P11 report recorded. The gameplay stream is separate and unaffected (section 5). All four campaigns reach the true ending with no missed instalment.

## 8. Known issues and limits

- **Story seed 104 takes 46 days** (section 7). The bot's choices share `Math.random` with the townsfolk's cosmetic fidgets, so any change in how long townsfolk stand idle moves its campaigns. Giving the cosmetics their own stream would decouple them, but it would change every campaign's record, so it is left for the owner (not done here).
- **The first waiter in a queue stands about 0.47 m behind the approach, not 0.7 m.** The walker stops within 0.3 m of any target. Waiters stay 0.67–0.69 m apart and off the way in.
- **The reach map is the P08 colliders plus the homes**, not the runtime colliders (which are not in the trace). P11's furniture extras are not in it; `questPins` checks real talk in the game.
- **The `available` class is held to 1.2 m of the source stop**, as the brief says. On these seeds nobody leaves a window. If the planner later sends an `available` resident to the privy inside a window, this check will report lost access that P08 permits.
- **Weather is per calendar day.** A moment that touches a wet day is indoors for all of its minutes.
- **The life drivers rebuild only on jumps over 2 minutes,** the accepted contract. A load within 2 minutes of the current clock (not a page reload) leaves residents as they are.

## 9. Rulings

Every decision taken on the owner's behalf, from the ledger (`.superpowers/sdd/2026-12-05-p12-seven-day-town-life/progress.md`), with what it costs if wrong:

1. **The recording window** runs 03:00 day 2 to 17:00 day 9 (10,920 minutes), so every resident's plan days 2–8 are whole inside it. — none.
2. **The stall monitor** works in 1-second windows. A walker wants to move when it is not posed, hidden or holding, and its target is over 0.5 m away; runs over 2 s are reported per walker-hour. — a stall under 1 s could round either way.
3. **TDD deviation:** `coverage.ts` was drafted before its tests. It was moved aside, the tests were watched failing, and every rule was then driven test by test. — a rule no test pins; 27 tests now.
4. **The partial-day test window** is 03:00 day 2 to 05:30 day 3, and the stall boundary is 10 s passes, 11 s fails, because stalls come in whole seconds. — none.
5. **One wash rule for everyone:** after waking, before the first work window. The plan's night-role branch contradicted Vole's own plan. — if the owner wants Vole to wash after the shift, that is a planner change.
6. **Source walkers route round walls** (section 6.1); a clear line is unchanged. — source walkers in town take the door instead of sliding.
7. **The trace carries the game's own stops** (after `alignStops`), and old traces without them fail loudly. — none.
8. **The window rule applies to all three classes** (brief); nobody leaves a window on these seeds. — see the `available` note in section 8.
9. **Aldric and Garth absent by the story** are counted apart, not as lost access; a life resident not present is lost access. — none for Stage B.
10. **The source-walker access allowance** is the town route at 1.6 m/min plus 5 minutes from each stop change. — a slow but moving walker within it is not flagged; the stall check covers stuck ones.
11. **The reach map** is the P08 colliders plus the homes. — see section 8.
12. **A fifth access test** was added for source walkers. Building it exposed a test-helper bug (shared ids and life arrays), which is fixed. — none.
13. **questPins passed with no game change.** Three fixture defects were fixed in the fixture: the route measured from a bed (start-blocked), a goal snapped as the driver does (Petch's bench seat), and a start inside the privy measured from the house door. A failed route is now NaN, so the case fails visibly. — none.
14. **T4's real REDs** were analyser rules (shelter, live pins, the pinned schedule, sleep, `pin:N` anchors), and the refusal of unknown slice kinds was added. — none.
15. **"His wash after his shift"** is read as rule 5. — see rule 5.
16. **The moment follows the weather of the day it falls on** (section 6.2). — a moment indoors a few minutes early or late around midnight.
17. **The shelter rule is checked minute by minute** from the samples. — none.
18. **`week.cjs` is a module** (`record()`); a one-day recording reproduces the seven-day trace's first 2,280 minutes exactly. — none.
19. **The fixture expectations for the four slices** are as in section 4.1. — none.
20. **Queues at held spots** (section 6.3). — waiters stand in a line behind the approach.
21. **"Off the walking line"** means a walker's radius (0.3 m) clear of the way in, from the approach to the seat. My first, stricter check (0.6 m from the approach point) was my own reading. — the first waiter stands about half a metre behind the approach.
22. **crowdQueue fixture defects** were fixed in the fixture: live pins switched off for the four, and a settled-waiter radius that had made the first pass vacuous. — none.
23. **crowdQueue's labelled plan change** overrides Maren's late work block, because the four share no free stretch. It tests queues, not access. — none.
24. **There is no privy inside Vole's shift** (D09), so the privy case is the visit straight after it (T = 10:11). — none.
25. **Pins stay live on both reload pages.** — none.
26. **Page B reloads as a player does** (Continue, the exact save, no settling steps). The first version's two artifacts are kept as evidence (`reload/run1–3.log`). — none.
27. **Source walkers are rebuilt after a load or a clock jump** (section 6.4). — after a sleep, the coach or a wait they stand where the hour puts them; Story seed 104 is longer (section 7).
28. **Story seed 104's longer campaign stands** (section 7): four true endings, the gameplay stream untouched, and a separate cosmetic stream would change every recorded campaign. — one long campaign in the bot's regression set.

## 10. Self-review

No subagent was used (the owner's instruction), so the final review was done by me, the author, against the plan, the P12 prompt and the branch diff `0b2f6e7..be2bfd2`. An author's review is weaker than a fresh reviewer's.

- **Fixed (P12h, section 6.5):** queue places a waiter could not walk to (15 of 164); a chat that could be paired from an indoor moment.
- **Fixed (P12i, section 6.5):** the P12h routes made a waiter's first step a dogleg, which the matrix caught (`privyOccupied`).
- **Stands, as ruling 28:** Story seed 104's longer campaign.
- **Checked, no change:**
  - `detourVia` is asked once per source stop change, and off the town floor it returns null quickly.
  - `sourcePlace` scans at most one day of minutes, per walker per load or jump.
  - Every rebuild and queue key is transient, with no save field.
  - The `folkEye` hook is labelled and only test fixtures use it.
  - The bench path keeps the same folk clock as the tick.
  - Nothing in town life draws the gameplay stream.
