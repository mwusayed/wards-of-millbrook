# Test records

## Suites and how to run them

- `node --import tsx tests/bridge_transforms.test.ts` checks the actual bridge cache with a stub entity.
  `node playcanvas/tests/playtest/bridge-perf.cjs /tmp/bridge.json` repeats the check with a real scene.
  It holds the scene still, draws once, then measures 60 CPU passes after 10 warm-ups with GPU submission disabled.
- `node --import tsx tests/counter_hours.test.ts` checks all 1,440 minutes for each M03 clerk. No clerk
  works outside Lira's hours. The public diagram is available during the overlap.
| Suite | Command | What it covers |
|---|---|---|
| Typecheck | `npx tsc --noEmit` · `npx tsc -p playcanvas/tsconfig.check.json --noEmit` | the game, and the PlayCanvas bridge with Auto Play |
| Rules | `npm run test:sim` | needs, debt, contracts, ledger, the base story, climbing, saves |
| Enemies | `npm run test:enemies` | navigation, senses, calls, cover, habits |
| Daily life | `npm run test:routine` | routines, homes, furniture and doorway reservations, the nav service, rig, acts, cues, walkers |
| Quality of life | `npm run test:qol`, `npx tsx tests/urgency.test.ts` | reach, recap, urgency |
| Regions | `npm run test:regions` | regional homes and residents |
| The Charter | `npm run test:charter` | all 60 Charter quests, the bot guard and the decision-stage rule |
| Saves between builds | `OLD=<older game.js> BUNDLE=<game.js> node playcanvas/tests/mobile/saves.cjs` | each opens the other's saves |
| The Weight of Rain | `npm run test:lowglass` | the chapter's rules; its page tests are listed in [LOWGLASS](LOWGLASS.md) |
| Phones, by rule | `npm run test:mobile` | the stick, aiming help and lock-on, Auto Play's hand-overs, controllers, save files, qualities |
| Phones, by page | `node playcanvas/tests/mobile/<name>.cjs` with `BUNDLE=…` | an emulated phone with real touch events: `first` (the first day by thumbs), `fingers`, `panels` and `hud` (14 sizes), `auto`, `chapter`, `pad` (simulated controller), `quality`, `merged`, `same`, `app` (needs `APP=<pwa folder>`) |
| Panels closing | `node playcanvas/tests/closing.cjs` | every way out of a panel tells the panel |
| Loader | `node playcanvas/tests/loader.cjs` | the published loader's gzip handling |
| Browser suites | `node playcanvas/tests/<suite>.cjs` after `node playcanvas/build.mjs` | e.g. `control.cjs`, `modes.cjs`, `planners.cjs`, `legal-audit.cjs`, `week.cjs`, `life.cjs` |
| Charter routes | `ROUTES=Q SHOTS=1 node playcanvas/tests/charter.cjs <outDir>` | routes A…Q, teleport-assisted, labelled |
| Docs | `npx tsx scripts/docs/check.ts` | coverage and staleness of these docs |

**Run one browser harness at a time.** The sandbox's memory limit kills Chromium when two run together.

## 0.11.0 candidate (25 December 2026)

Commit `fe1d7ef`, built clean, `game.js.gz` 712,131 B, sha256 `74c33d55…` (`playcanvas/audit/evidence/rc13/`). Logs: `playcanvas/audit/playtest/rc13/`.
Everything below ran on exactly these bytes. **No real phone, no real controller, no graphics card and no person** was part of any of it.

| Kind | What | Checks passed; none failed |
|---|---|---|
| Rule | Every headless program, both type checks, docs and catalogue | 73 programs, 807 |
| Emulated phone | A new game to the first instalment by thumbs alone, sideways and upright | `first` 48 |
| Emulated phone | Fingers, moving the buttons, every option, the phone's Back | `fingers` 61, `arrange` 63, `options` 36, `back` 41 |
| Emulated phone | Every panel at 14 sizes; the HUD at 14 sizes with either hand | `panels` 742, `hud` 84 |
| Emulated phone | Auto Play by hand; the chapter by touch | `auto` 62, `chapter` 36 |
| Emulated phone | Installing, offline, updates, graphics taken away; the one-file page in a locked-down frame; qualities; merging | `app` 30, `framed` 25, `quality` 17, `merged` 3 |
| Simulated controller | Phone and desk | `pad` 72 |
| Browser | Leaving panels and endings; 0.10.1 and 0.11.0 open each other's saves with nothing lost | `closing` 44, `saves` 4 |
| Browser | Windows, mouse, keys, map | `polish` 29, `ui` 12, `mousesync` 27, `control` 11, `modes` 7, `waystone` 6 |
| Browser | Enemies and people | `enemy-ai` 6, `enemy-sense` 8, `enemy-nav` 12, `life` 11, `habits` 1, `lights` 1, `planners` 9, `fixtures` 5, `qol` 5, `urgency` 1 |
| Chapter | Its rooms, machines and fights | `lifecycle` 8, `travel` 8, `fork` 8, `landing` 7, `plate` 5, `hound` 6, `sockets` 7, `slice` 4, `autoplay` 3, `oxen` 8, `works` 17, `screen` 4, `budget` 3; left out with `LOWGLASS=0` |
| Chapter, by key | The quiet, night and fight routes, jobs 3 to 10 | 3 of 3 |
| Charter | Fourteen routes, teleport-assisted | A 66, B 47, C 7, L 34, M 40, Y 35, R 36, F 44, V 40, W 29, E 37, X 34, K 44, Q 128 |
| Bot | New game to the true ending, seeds 101, 201, 302 | 3 of 3: days 37, 23, 45; collapses 13, 8, 16; no missed payment, no page error |
| Bot, assisted at the one-way choices | Charter M01 to M12, seed 601, three saves and reloads | finished: M12 done |
| Engine 2.24.4, the one PlayCanvas publishes with | `polish`, `first`, the night route | all passed |
| Desktop program | Its Linux twin, with a window manager and real key presses | 14 |

**What the runs and a second reading caught, and what was done**
- *Every panel you opened shut at once while Auto Play played,* the pause menu too. Old, and on every device. `back` has the checks.
- *The phone's Back threw you out of the game.* `back`.
- *An ending shut with Esc left the game standing still,* and one panel shut as another opened could keep the mouse. Both old. `closing`.
- *Moving the touch buttons did not stop the world.* `arrange`.
- *Auto Play waited for ever at a pause menu nobody had opened.* A page too busy to hear at once of its own letting go of the mouse took it for the player's Esc. New in this
  cycle, on candidate `d9e5165`, and found by the campaign of seed 101. `closing`.
- *Route Q stopped at the pause menu.* A panel shut before the browser had let the mouse go looked like the player's Esc. 0.10.1 passes the route. `closing`.
- *Auto Play stopped, badly hurt, in the Brake Hall.* 0.10.1 does it too, from other starting moments. `oxen`.
- *A look that began on the prompt's words pressed Use* upright, and the browser ate the next tap. `first`, `fingers`.
- *Sixteen overlaps in the phone HUD.* `hud`.
- *Two checks of mine raced the browser,* one on a cancelled touch, one on how long a page takes to go. Both wait for the event now.

The older bots have nobody to answer them, so they run with Auto Play's own option to let Story choose the ward-stones (`playcanvas/tests/serve-route.cjs`).

**Against 0.10.1:** six campaigns on each build, all to the true ending. Mean day 23.7 here and 28.3 there, mean collapses 8.5 and 7.5: no difference that six runs could show
(`playcanvas/audit/playtest/rc13/campaigns-0.11.0-against-0.10.1.txt`).

**Not covered:** everything in [Known issues](KNOWN-ISSUES.md), first of all a real phone.

## 0.10.1 candidate (24 December 2026)

Commit `b8065d4`, `game.js.gz` 670,118 B, sha256 `4d3c7126…` (`playcanvas/audit/evidence/rc12/`). Compared piece by piece with 0.10.0, it differs in four places: the
build label, the title's footer, and the heading and text of the title's news card. So 0.10.0's results below stand for it. Run again on it:
the 68 headless programs, the polish suite, and the quiet route of the chapter, the last two on engine 2.24.4.

On the owner's Chrome, with an Intel Iris Xe, 0.10.0 and then 0.10.1 booted to the title on PlayCanvas's launch page: right commit, chapter in,
existing save offered, no console errors. The published links open from outside; the owner's network still refuses playcanv.as's certificate. No game was started there, so its frame rate is still unmeasured.

## 0.10.0 candidate (24 December 2026)

Commit `9ac723b`, built clean, `game.js.gz` 670,141 B, sha256 `b8e15549…` (`playcanvas/audit/evidence/rc11/`). The suites ran on a build of the same
source: the two files are identical apart from the build label. Headless Chromium with a software renderer, so nothing here says how fast it is
on a real machine. Records: `playcanvas/audit/playtest/rc11/`.

- **Headless:** 68 programs, 731 checks, 0 failures; both type checks clean.
- **The whole way, played by Auto Play:** the Charter M01–M12 (seed 601), then on from that save through one night and all ten new jobs to the
  Cut (`playcanvas/tests/lowglass/whole.cjs`). No collapse in the chapter, nothing struck, no Charter decision changed.
- **The chapter by key, three times:** no blow and no mana; at night with nobody on shift; every machine broken. One outlet each. Starts are labelled fixtures.
- **The chapter's parts:** lifecycle 8, travel 8, fork 8, landing 7, plate 5, hound 6, sockets 7, slice 4, works 17, autoplay 3, screen 4, budget 3, absent.
- **Random play:** about 300,000 steps in all seven rooms. It found one fault, now fixed: the cage could throw you out of the room.
- **Older suites, with the chapter in:** mousesync, waystone, polish, ui, enemy-ai 6, enemy-sense 8, enemy-nav, qol 5, urgency, control 11, modes 7,
  planners 9, life 11, habits, lights, fixtures 5. Charter routes 535 of 536: a 25-minute limit closed the browser inside route Q. Q alone: 128 of 128.
- **Against 0.9.14, same six seeds, nothing else running:** new game to the true ending 6 of 6 on both. Mean 23.3 days and 42 collapses before, 22.7 and 43 now.
- **Rolling back:** 0.9.14, rebuilt to the same hash as the public file, opens a save from the middle and from the end of the chapter and keeps its progress.
- **On engine 2.24.4** (what PlayCanvas publishes with): the night route and the small-window check. On three.js's own renderer: the quiet route.
- **Five checks were out of date, not broken:** they expected rooms that did not exist yet, a count without the new machines, or a picture before the
  entry fade had gone. Each was read, corrected and run again.
- **Not covered:** a person playing any of the chapter, a physical mouse, a real graphics card, and how anything sounds.

## 0.9.14 candidate (23 December 2026)

Commit `3ec525e`, `game.js.gz` 543,797 B, sha256 `6aa9b3b4…` (`playcanvas/audit/evidence/rc10/`). 0.9.13 plus the Sync mouse button; the
simulation is unchanged, so the long runs were sampled rather than repeated in full.

- **New, `mousesync.cjs`:** two sandboxed frames, a page that never answers the capture request, the Settings choice, and a normal tab: all pass.
  Its first version failed 6 checks on 0.9.13. The delivered HTML file was also run inside a sandboxed frame.
- Passed on this build: polish, ui, waystone, control, modes, planners, life, fixtures, qol, loader, enemy-ai, enemy-sense, enemy-nav, habits, lights;
  Auto Play M01–M12 on seeds 601 and 603; base campaigns 101, 201 and 302 to the true ending. Headless: 589 checks, 0 failures.
- **On engine 2.24.4** (what PlayCanvas publishes with; the suites above use 2.24.3): polish, waystone, mousesync, and campaign 302 to the true ending.
- **Not repeated since 0.9.13:** the 14 Charter routes, the regional run, and the other seeds. **Not tried:** the real preview in the Claude app.

## 0.9.13 candidate (23 December 2026)

One clean build: commit `717ae6e`, `game.js.gz` 542,763 B, sha256 `e21e39d9…` (`playcanvas/audit/evidence/rc9/`). Headless Chromium with a
software renderer, so nothing here says how fast it is on a real machine. Run data: `playcanvas/audit/playtest/rc9/`.

- **Played, no teleports, refills or clock changes:** Auto Play M01–M12, seeds 601–605: 5/5, all 15 reloads identical. Three regions and the
  hearing on one save: 188/188 scripted steps. Base game from a new game to the true ending: 18/18 seeds, days 7–33, no missed payments, no page errors.
- **Browser suites** (some with labelled fixtures): 14 Charter routes 621/621, control 11/11, modes 7/7, planners 9/9, life 11/11, fixtures 5/5,
  qol 5/5, enemy-ai 6/6, enemy-sense 8/8, enemy-nav, habits, lights, ui, waystone, gaps passed, loader 11/11.
- **New, `polish.cjs`:** 23/23. It covers the HUD at five window sizes, the map sheets, chimney smoke, the title picture and the cleared debt.
  Its first draft failed 11 checks on 0.9.12, so it does catch the old problems.
- **Headless:** 588 checks, 0 failures; both type checks clean. New: `tests/polish.test.ts`.
- **Looked at by eye:** all five map sheets, the HUD at 960, 1272 and 1920 wide, smoke in four places, the title, menu and desk.

**Not covered:** a real GPU, a person playing for a long session, the sound, and the five-person newcomer study.

## 0.9.11 candidate (22 December 2026)

Everything here ran on one clean build: commit `85230c5`, `game.js.gz` 539,111 B, sha256 `ce18d2cb…` (`playcanvas/audit/evidence/rc7/`).
Headless Chromium with a software renderer; nothing here says how fast or smooth the game is on a real machine.
Run data: `playcanvas/audit/playtest/rc7/`. Per-requirement view: [requirement matrix](REQUIREMENTS.md).

**Played: real saves, real inputs, no teleports, refills or clock changes.**

| Run | Result |
|---|---|
| Auto Play, post-ending save to M12, seeds 601–605. The harness presses only the one-way choices. Three saves, page reloads and loads in each | 5/5 finished; all 15 reloads identical; no new collapses; lowest sampled health 63; no page errors |
| Three regions and the hearing on one save, 188 scripted steps | 188/188 in two segments, no blocks, no page errors. 18 collapses: the script gives Self-care short slices, so it runs out of money |
| Base game by Auto Play, new game to the true ending, 18 seeds (101–106, 201–206, 301–306) | 18/18, days 7–47, no missed payments, no page errors |

**Fixture starts, then played with real inputs** (`gaps.cjs`, `broke.cjs`, `ui.cjs`).

| Check | Result |
|---|---|
| K02 delivery through payout, a second claim, a third after a reload | paid 12 once, then 0 and 0 |
| M03 through the clerk instead of Lira | passed. The three clerks never work without Lira on duty, so nobody can need this in a normal game |
| M11 fight with the body as the rules left it | won. Three samples: 6–21 seconds, 0–2 hits taken, lowest health 76 |
| Self-care, ten days from no money and no food (an earlier 0.9.11 build) | 0 collapses, 76 crowns |
| Title menu in short windows; speaking to the person faced | passed |
| Falling at a lit waystone in the chapel, the mill and the mine, pressing nothing for two minutes | the second fall wakes you at home; 2 collapses each. The build before: 17 each |

**Browser suites:** 14 Charter routes 621/621 (labelled fixtures and top-ups), control 11/11, modes 7/7, planners 9/9, life 11/11,
fixtures 5/5, qol 5/5, enemy-ai 6/6, enemy-sense 8/8, enemy-nav, habits, lights, ui and waystone passed, loader 11/11.
**Headless:** 581 checks, 0 failures; both type checks clean.

**Not covered:** a real GPU, a person playing for a long session, the sound, and the five-person newcomer study.

## Playtest pass (December 2026)
**Revision under test:** game code `1da55cb` (candidate 6 / 0.9.10); the latest GitHub branch head `456bf2f` follows
release-record/evidence-only commits `9e41e19` and `456bf2f`, recorded in [Versions](VERSIONS.md). The final candidate is not the public primary. Each harness opens a disposable copy of the legitimate post-ending save in its own page or
browser profile.

### Harnesses (`playcanvas/tests/playtest/`)
| Harness | What it does | Assistance |
|---|---|---|
| `baseline.cjs` | Auto Play (Story) from the post-ending save for N game hours, traced every 10 min; then the bot placed in Ashford | part B: one teleport (labelled) |
| `npc-routes.cjs` | one game day per place; seconds walkers spend passing through walls in view (`__game.ghosts()`) | observer placement and needs (measurement, not play) |
| `continuous.cjs` | **one** save through M01–M05, Ashford, Fernhollow, the Salt Gap, Gullhaven, M06–M09, in segments saved and reloaded through the game's UI | none: walking and using by the test driver (real inputs), waiting and upkeep by the bot's Self-care mode (bot-controlled, logged) |
| `bot-run.cjs` | Auto Play (Story) on the Charter's main line to the finale; the harness, as the player, answers each "Waiting for you" through the talk window | none for the bot; each intervention logged |
| `dump-geometry.cjs` | the live build's colliders, doors and anchors, for the navmesh pilot | read-only |

### Results

**Local verification on 20 December.** The archive contains game code `1da55cb`. I restored the release records
and the original candidate 6 bundle from `456bf2f` on `playcanvas-port`. The source changes below are local.
The published default remains 0.9.9. No candidate was promoted.

- [Headless results](../../playcanvas/audit/playtest/local-dec20/headless.json) cover 560 passing checks across 39
  files, both TypeScript projects and the local PlayCanvas build. The local manifest identifies the scratch
  snapshot used for the build. It has no corresponding public commit.
- With Node 22.23.5, run each file in the six test scripts with `node --import tsx <path>`, plus
  `node --import tsx tests/urgency.test.ts`. The local socket required by the tsx CLI was unavailable.
  The exact animation comparison failed on Node 24.24.0. It passed unchanged on the candidate's Node version.
- The navigation tests check a closed openable door, disconnected endpoints, and links between floors.
  The bot tests use the P08 West Gate collider in a bounded section of road. The doorway tests run Renn and
  Vole through the barracks and simulate an unlock and a permanent lock. Claims beyond two residents are stress tests.
- [Continuous route](../../playcanvas/audit/playtest/local-dec20/continuous-rc6.json) uses the original candidate 6
  bundle and a disposable copy of the post-ending save. The test driver completed the first twelve steps, confirmed
  M01 through the conversation, started M02 and saved twice in slot 1, last at 13:15 on day 51. No page errors. No teleport, clock edit,
  needs refill or injected progress. M09 has not been reached.
- The [first fixture run](../../playcanvas/audit/playtest/local-dec20/gaps-rc6.json) was blocked by the driver
  mistaking Pause for dialogue. The [local rerun](../../playcanvas/audit/playtest/local-dec20/gaps-local.json)
  with the corrected driver passed K02, M03 and M11. Run `node playcanvas/tests/playtest/handoff.test.cjs`
  for three menu checks. These fixtures use prepared saves and skip rendering after startup.
- K02 paid 12 crowns once, including across reload. M03 advanced through the clerk in 81.4 game minutes.
  Duty hours overlap, so Lira's absence remains unproven. M11 reached done:4 with the prepared character.
  The fight ended before the first timed sample. Do not infer duration or difficulty from that trace.

### 21 December 2026 local results

The [route record](../../playcanvas/audit/playtest/local-dec21/continuous.json) supersedes the short M02 run above.
The driver opened a disposable post-ending game and finished all 188 steps through M09 across 14 saved segments.
It used keyboard, menus, two-press confirmations and Self-care. Simulation ticks ran without real-time drawing.
The run used four local bundles, identified by segment. Segments 6–14 used the build before the notice approach adjustment.
There was no teleport, clock edit, health refill or progress injection. Earlier blocked attempts are retained.
On day 153 at 16:56, slot 1 reloaded with debt cleared and each of the three finished agreements listed once.
No page errors were recorded. The last retry followed a screenshot timeout. The collapse counter rose from
13 to 85. The driver struggled with upkeep and travel, so this run establishes reachability only.

[Checks](../../playcanvas/audit/playtest/local-dec21/checks.json) cover 561 passes in 39 files and both type checks.
The loader passed all six cases, including the intentionally bad HTTP response. Additional harness checks cover
handoff, charge funds, visits, dusk and recovery. The three counter schedules yielded zero duty minutes outside
Lira's hours. This leaves the absent-witness case unverified through normal play.

[Performance measurements](../../playcanvas/audit/playtest/local-dec21/performance.json) compare a stationary
795-mesh scene with GPU submission disabled after setup. In 60 passes, redundant position writes fell from
37,680 to zero. The median of five batches of 20,000 movement queries fell from 2,691 ms to 349 ms with identical
checksums. These isolated measurements do not predict display frame rate. The earlier standalone HTML reached the
title screen, started a Standard game, saved and reloaded without a page error or failed request. The final
browser process exceeded its shutdown limit after those checks.

The [four-town test](../../playcanvas/audit/playtest/local-dec21/npc.json),
[baseline](../../playcanvas/audit/playtest/local-dec21/baseline.json) and
[Story test](../../playcanvas/audit/playtest/local-dec21/bot.json) used the segment 14 build before the
notice approach change. The adjusted approach passed its separate position check and the M02 fixture.
Both versions advanced in that fixture. The long Story stall remains open. See [Auto Play](../reference/AUTOPLAY.md).

The final HTML run increased the page load timeout after a 30-second startup timeout on this host.
It completed new game, save, reload and browser shutdown with no page errors or failed requests.
