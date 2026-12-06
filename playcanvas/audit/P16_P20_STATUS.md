# P16–P20: status

Scope: pure rules and tests where a headless check is possible. Items marked **not done** need work this session cannot do.

| Prompt | Done here | Not done (and why) |
|---|---|---|
| P16 cover and fear | `src/sim/cover.ts` (cover choice, fear with hysteresis, single-payout ledger), `tests/cover.test.ts`. Flags `COVER_ENABLED`, `FEAR_ENABLED` off. | Wiring into the enemy AI; the kill-after-retreat and region-reentry fixtures exist at ledger level only; manual readability and matched metrics. |
| P17 habits | `src/sim/habits.ts` (day/night habits, derived ambient roll, perception interruption), `tests/habits.test.ts`. | Presentation (poses, props), spawning changes, bot tactics, and the mode re-runs. |
| P18 household lights | `src/sim/envlife.ts` (light budget, awake-only glow, bounded smoke pool), `tests/envlife.test.ts`. | Renderer wiring, shared emissive materials, screenshots at 08:00/19:00, PCRenderer draw-call pass counts. |
| P19 budgets | none | Needs a named real GPU, three 60-second samples per scene, and draw-call counts from the real build. Not runnable in this environment; nothing measured. |
| P20 lifecycle, loader, saves | `playcanvas/wardsgame.js`: loader checks HTTP status, skips a second decompression of transport-decoded bodies, checks gzip magic, shows a visible recoverable message, and boots once. `playcanvas/tests/loader.cjs` (5/5), `tests/saves.test.ts` (4/4). | The PlayCanvas script asset is **not redeployed**: the Editor's `wardsGame` script must be updated by hand. Pause/focus policy, pointer lock, audio activation, and storage quota tests are not done. Desktop engine evidence not gathered. |

Test commands: `npm run test:enemies`, `npm run typecheck`, `node playcanvas/tests/loader.cjs`.
