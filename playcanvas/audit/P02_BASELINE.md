# P02 — Baseline evidence

Date: 3 December 2026. Build under test: `playcanvas/dist/game.js` from branch `playcanvas-port` (`e6ca586`), 1,186,107 B, sha256 `774905c650776edb…` — byte-identical to the deployed v0.9.5 bundle. PlayCanvas 2.24.3 (npm), three 0.170.0. Headless Chrome with SwiftShader (software GL), viewport 960×540. Nothing was deployed or published.

## Results

| Check | Command | Result |
| --- | --- | --- |
| Game type-check | `npx tsc --noEmit` | clean |
| Bridge type-check | `npx tsc -p playcanvas/tsconfig.check.json` | clean |
| Rules tests | `npx tsx tests/sim.test.ts` | **111 passed, 0 failed** (110 existing + 1 new Petch test) |
| Browser suites | `node playcanvas/tests/run-suites.cjs` | **185 passed, 0 failed**: smoke 14, smoke2 19, smoke3 8, smoke4 34, smoke5 40, smoke6 22, smoke7 48 |
| Scenario fixtures | `node playcanvas/tests/fixtures.cjs` | **5 passed, 0 failed** (below) |
| Story runs | `node playcanvas/tests/story-runs.cjs 101 102 103 104` | **4 of 4 true endings**, 0 missed instalments, 0 page errors (below) |
| Visual comparison | `tests/sweep.cjs` on both builds + `tests/swscore.py` | 26 of 26 scenes captured on each, 0 page errors (below) |

## Story runs (seeded)

Run seed = seeded `Math.random` installed before the page loads; it fixes the game's new-game seed and the bot's random picks. Real-time key-up timers still interleave with the fast loop, so replays are close but not guaranteed identical.

| Run seed | Game seed | Result | Game day | Collapses | Missed instalments | Wall time |
| --- | --- | --- | --- | --- | --- | --- |
| 101 | 905825 | true ending | 58 | 24 | 0 | 18.5 min |
| 102 | 761889 | true ending | 17 | 7 | 0 | 12.8 min |
| 103 | 544032 | true ending | 28 | 8 | 0 | 14.7 min |
| 104 | 225197 | true ending | 16 | 4 | 0 | 12.3 min |

Against the documented claim (days 7, 10, 15, 31; seeds not recorded): all four still reach the true ending, but seed 101 took 58 game days and 24 collapses. The earlier figures were from unseeded runs, so this is the first reproducible baseline; P03 compares against these four seeds.

## Scenario fixtures (test hooks used; not fair-play runs)

| Fixture | Pass | Evidence |
| --- | --- | --- |
| oldSave | yes | a save written by the original three.js build (crowns 123, debt 240) loads in the PlayCanvas build under the same key |
| corruptMemory | yes | `{not json` in `wards-autoplay-memory` → bot starts with a fresh v1 memory; game save still readable and separate |
| debtDue | yes | instalment due tomorrow, 90 crowns → bot pays 60 within 12 game minutes |
| dungeonPrep | yes | mill stage, no ammo or bandages, 160 crowns → bot buys 43 rounds and 2 bandages, then enters the mill |
| gate | yes | mq4 stage 1 → bot waits for night, tells Renn, gate held |

## Visual comparison (26 scenes, seed 2041)

Mean absolute grey-level difference (0–255) per scene, port vs original: 22 scenes ≤ 3.3; hollow 6.5, raiders 5.1, d_mine 4.1; storm 10.2, fog 13.2. Inspection of the contact sheets: the larger values come from scene content (animated rain and lightning, a raider walking into frame in one build, the held weapon in a different pose), not from lighting, colour, fog or geometry differences. Images: `/home/claude/evidence/p02/sw/` (not committed; regenerate with the commands above).

## Diagnostics

Existing read-only diagnostics: `__autoplay.log` (task transitions and menu clicks), `__autoplay.task`, `__autoplay.memory`, `__game` state. Not yet available: bot input ownership (held keys), pending menu owner, navigation-failure counters, build identity in the page. Adding them changes the bundle bytes, so they are deferred to the start of P03 to keep this baseline byte-identical to the deployed build.

## Performance

Not measured on real hardware: no GPU is available in this environment. Protocol for the owner's machine (P19 detail):

1. Chrome, fixed window 1920×1080, device pixel ratio recorded, plugged in, game settings at defaults.
2. Load the launch page, start a new game, wait 30 s for shaders to warm.
3. Scenes: Millbrook square at 08:00 and at 19:00 (`__game.teleport(0, 8, Math.PI)`), and the gate fight.
4. In each, record 3 × 60 s: median and 95th-percentile frame time (game's own perf overlay, Settings → show performance), plus draw calls split into main, shadow and total (`pc.app.stats.drawCalls` after a frame).
5. Report machine, GPU, browser version and the numbers above.

Software-GL timings from this environment are not evidence of laptop or phone performance.

## Open items for the owner

- Push `playcanvas-port` to GitHub? (not done)
- D01–D20 and the 12 spec-doc decisions remain open; none blocks P03, which is a behaviour-preserving refactor.
- Public build identity not re-checked today (certificate error on playcanv.as in the owner's Chrome).
