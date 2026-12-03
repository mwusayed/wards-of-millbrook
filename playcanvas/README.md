# Wards of Millbrook — PlayCanvas build

The game in `src/` runs unchanged. At bundle time every `import 'three'` resolves to `bridge/three-shim.ts`, which
re-exports three.js with `WebGLRenderer` replaced by `PCRenderer` (`bridge/pcrenderer.ts`); PCRenderer mirrors the
three.js scene into PlayCanvas each frame. `bridge/autoplay.ts` is the auto-play bot (`]` in game).

## Layout

| Path | What |
| --- | --- |
| `bridge/three-shim.ts`, `bridge/pcrenderer.ts` | The renderer bridge (keep it generic: no game rules here) |
| `bridge/autoplay.ts` | Auto-play bot |
| `bridge/entry.ts` | Bundle entry: `src/main.ts` + the bot |
| `bridge/tsconfig.json` | Deliberately empty (keeps the bundle byte-identical to the deployed v0.9.5 build) |
| `tsconfig.check.json` | Type-check config for the bridge |
| `build.mjs` | Builds `dist/game.js`, `dist/game.js.gz`, `dist/manifest.json` (sizes, SHA-256, versions, commit) |
| `wardsgame.js` | The PlayCanvas loader script (Editor asset on entity *Game*); finds `game.js.gz` by name |
| `local/index.html` | Local page: pinned npm PlayCanvas 2.24.3 + `dist/game.js` |
| `serve.sh` | Serves the repo root on :5301 (and the original `dist/` on :5302) |
| `tests/` | Browser harness: `run-suites.cjs` (the game's 7 smoke suites), `story-runs.cjs` (seeded bot runs to the ending), `sweep.cjs` (26 comparison scenes) |
| `audit/` | Phase evidence (P00 inventory, P01 consolidation, P02 baseline) |

## Commands (from the repo root)

```bash
npm ci                                        # pinned: three 0.170.0, playcanvas 2.24.3, esbuild 0.23.1
npx tsc --noEmit                              # type-check the game
npx tsc -p playcanvas/tsconfig.check.json     # type-check the bridge
npm run test:sim                              # rules tests
node playcanvas/build.mjs                     # build + manifest
bash playcanvas/serve.sh                      # http://localhost:5301/playcanvas/local/index.html
node playcanvas/tests/run-suites.cjs          # 7 browser suites against the PlayCanvas build
node playcanvas/tests/story-runs.cjs 101 102 103 104   # seeded auto-play runs to the true ending
```

Harness env: `URL` (default the local page above), `PLAYWRIGHT_PATH`, `CHROME_PATH`, `MINUTES`, `OUT`.

## PlayCanvas project

Project 1671175, scene 2680350. Assets: folder `world` (319064754), binary `game.js.gz` (preload off), script
`wardsgame.js` (319090645). Launch: https://launch.playcanvas.com/2680350. Public: https://playcanv.as/p/C17x3tGW/.

Deploying: upload `dist/game.js.gz` as a binary named `game.js.gz` in `world`, keeping a copy and the SHA-256 of
the previous asset; confirm the asset size in the Editor; open the launch page and check boot and console.
Publishing the public build needs the owner's explicit instruction each time.
