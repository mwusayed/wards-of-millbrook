# Test records

## Suites and how to run them
| Suite | Command | What it covers |
|---|---|---|
| Typecheck | `npx tsc --noEmit` · `npx tsc -p playcanvas/tsconfig.check.json --noEmit` | the game, and the PlayCanvas bridge with Auto Play |
| Rules | `npm run test:sim` | needs, debt, contracts, ledger, the base story, climbing, saves |
| Enemies | `npm run test:enemies` | navigation, senses, calls, cover, habits |
| Daily life | `npm run test:routine` | routines, homes, reservations, the nav service, rig, acts, cues, walkers |
| Quality of life | `npm run test:qol`, `npx tsx tests/urgency.test.ts` | reach, recap, urgency |
| Regions | `npm run test:regions` | regional homes and residents |
| The Charter | `npm run test:charter` | all 60 Charter quests, the bot guard and the decision-stage rule |
| Loader | `node playcanvas/tests/loader.cjs` | the published loader's gzip handling |
| Browser suites | `node playcanvas/tests/<suite>.cjs` after `node playcanvas/build.mjs` | e.g. `control.cjs`, `modes.cjs`, `planners.cjs`, `legal-audit.cjs`, `week.cjs`, `life.cjs` |
| Charter routes | `ROUTES=Q SHOTS=1 node playcanvas/tests/charter.cjs <outDir>` | routes A…Q, teleport-assisted, labelled |
| Docs | `npx tsx scripts/docs/check.ts` | coverage and staleness of these docs |

**Run one browser harness at a time.** The sandbox's memory limit kills Chromium when two run together.

## Playtest pass (December 2026)
**Revision under test:** `playcanvas-port` from `c5b2108` onward; the final candidate is listed in
[Versions](VERSIONS.md). Each harness opens a disposable copy of the legitimate post-ending save in its own page or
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
Filled in from each run's evidence file; see below.
