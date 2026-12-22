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
| Loader | `node playcanvas/tests/loader.cjs` | the published loader's gzip handling |
| Browser suites | `node playcanvas/tests/<suite>.cjs` after `node playcanvas/build.mjs` | e.g. `control.cjs`, `modes.cjs`, `planners.cjs`, `legal-audit.cjs`, `week.cjs`, `life.cjs` |
| Charter routes | `ROUTES=Q SHOTS=1 node playcanvas/tests/charter.cjs <outDir>` | routes A…Q, teleport-assisted, labelled |
| Docs | `npx tsx scripts/docs/check.ts` | coverage and staleness of these docs |

**Run one browser harness at a time.** The sandbox's memory limit kills Chromium when two run together.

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
