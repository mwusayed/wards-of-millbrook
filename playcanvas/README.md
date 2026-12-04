# Wards of Millbrook — PlayCanvas build

The game in `src/` runs unchanged. At bundle time every `import 'three'` resolves to `bridge/three-shim.ts`, which
re-exports three.js with `WebGLRenderer` replaced by `PCRenderer` (`bridge/pcrenderer.ts`); PCRenderer mirrors the
three.js scene into PlayCanvas each frame. `bridge/autoplay/` is the auto-play bot: `]` turns it on and off, `[` and
`Shift+[` change its mode (Story, Side Stories, Fortune, Self-care, Explore); with the bot off, `[` shows the mode.

## Layout

| Path | What |
| --- | --- |
| `bridge/three-shim.ts`, `bridge/pcrenderer.ts` | The renderer bridge (keep it generic: no game rules here) |
| `bridge/autoplay/` | Auto-play bot: `index.ts` (loop, keys, hooks), `arbiter.ts` (safety, then the mode's plan), `safety.ts`, `story.ts`, `sidestories.ts`, `fortune.ts`, `selfcare.ts`, `explore.ts`, `common.ts`, shared `actions.ts`, `combat.ts`, `menus.ts`, `nav.ts`, `input.ts`, `memory.ts` (v2), `overlay.ts` (banner, toast), `lifecycle.ts`, `modeinfo.ts`, `modes.ts`, `planner.ts`, `state.ts`, `world.ts` |
| `bridge/entry.ts` | Bundle entry: `src/main.ts` + the bot |
| `bridge/tsconfig.json` | Deliberately empty (keeps the bundle byte-identical to the deployed v0.9.5 build) |
| `tsconfig.check.json` | Type-check config for the bridge |
| `build.mjs` | Builds `dist/game.js`, `dist/game.js.gz`, `dist/manifest.json` (sizes, SHA-256, versions, commit); `OUT_DIR=` builds elsewhere; the bundle carries its commit and clean/dirty flag (`__autoplay.build`) |
| `wardsgame.js` | The PlayCanvas loader script (Editor asset on entity *Game*); finds `game.js.gz` by name |
| `local/index.html` | Local page: pinned npm PlayCanvas 2.24.3 + `dist/game.js` |
| `serve.sh` | Serves the repo root on :5301 (and the original `dist/` on :5302) for manual play; the tests do not need it |
| `tests/` | Browser harness (pages served from the repo by Playwright request routing, `serve-route.cjs`): `run-suites.cjs` (the game's 7 smoke suites), `fixtures.cjs` (P02 scenarios), `trace.cjs` (deterministic matched-seed traces to the ending, and `--compare`), `det.cjs` (seeded page on a virtual clock), `control.cjs` (stop/release and emergency fixtures), `modes.cjs` (keys, banner, 50 switches, memory v2), `planners.cjs` (Self-care, Explore, Fortune, Side Stories acceptance runs), `legal-audit.cjs` (no game-state writes by the bot), `story-runs.cjs` (sped-up runs, not deterministic), `sweep.cjs` (26 comparison scenes) |
| `audit/` | Phase evidence (P00 inventory, P01 consolidation, P02 baseline, Stage A P03–P07, Stage B P08 resident and home audit in `audit/P08_AUDIT.md` with data in `audit/p08/`, P09 pilot home in `audit/P09_PILOT.md`) |

## Commands (from the repo root)

```bash
npm ci                                        # pinned: three 0.170.0, playcanvas 2.24.3, esbuild 0.23.1
npx tsc --noEmit                              # type-check the game
npx tsc -p playcanvas/tsconfig.check.json     # type-check the bridge
npm run test:sim                              # rules tests
npm run test:routine                          # Stage B: day planner, every home's layout, reservations, navigation
node playcanvas/build.mjs                     # build + manifest
bash playcanvas/serve.sh                      # http://localhost:5301/playcanvas/local/index.html
node playcanvas/tests/run-suites.cjs          # 7 browser suites against the PlayCanvas build
node playcanvas/tests/trace.cjs 101 102 103 104        # deterministic Story runs to the true ending (OUT=dir keeps traces)
node playcanvas/tests/trace.cjs --compare a.json b.json # first difference between two builds' traces
node playcanvas/tests/control.cjs && node playcanvas/tests/modes.cjs && node playcanvas/tests/planners.cjs
node playcanvas/tests/legal-audit.cjs         # the bot plays only through controls, look and menu buttons
node playcanvas/tests/life.cjs                # Stage B pilot: Bram's day in the running game (11 fixtures)
node playcanvas/tests/life-shots.cjs [dir]    # Stage B pilot: rendered shots at the moments his plan names
node playcanvas/tests/town-life.cjs           # Stage B (P10): all ten residents at home, doorways, privies, pins (11 fixtures)
node playcanvas/tests/town-shots.cjs [dir]    # Stage B (P10): every new or opened home by day and at night
```

Harness env: `BUNDLE` (test another game.js, e.g. a candidate), `URL` (only to use a real server), `PLAYWRIGHT_PATH`,
`CHROME_PATH`, `MINUTES`, `OUT`, `DAYS`, `RESEED=1` (trace.cjs: restart the seeded stream just before the game starts,
so builds whose world building draws a different number of cosmetic randoms still get matched campaigns).

## PlayCanvas project

Project 1671175, scene 2680350. Assets: folder `world` (319064754), binary `game.js.gz` (preload off), script
`wardsgame.js` (319090645). Launch: https://launch.playcanvas.com/2680350. Public: https://playcanv.as/p/C17x3tGW/.

Deploying: upload `dist/game.js.gz` as a binary named `game.js.gz` in `world`, keeping a copy and the SHA-256 of
the previous asset; confirm the asset size in the Editor; open the launch page and check boot and console.
Publishing the public build needs the owner's explicit instruction each time.
