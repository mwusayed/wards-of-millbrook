# P01 — Source consolidation

Date: 3 December 2026. Branch `playcanvas-port`, commit `e6ca586` (local; not pushed). No deploy, no publish, nothing deleted.

## What moved where

| Before (outside the repo) | Now (tracked) | Change |
| --- | --- | --- |
| `/home/claude/port/bridge/three-shim.ts`, `pcrenderer.ts` | `playcanvas/bridge/` | none |
| `/home/claude/port/bridge/autoplay.ts` | `playcanvas/bridge/autoplay.ts` | two absolute imports made relative (`../../src/...`) |
| `/home/claude/port/bridge/entry.ts` | `playcanvas/bridge/entry.ts` | relative import of `src/main` |
| `/home/claude/port/bridge/build.mjs` | `playcanvas/build.mjs` | path-relative; adds gzip round-trip check and `dist/manifest.json` |
| `/home/claude/port/wardsgame.js` | `playcanvas/wardsgame.js` | none (identical to Editor asset 319090645) |
| `/home/claude/port/local/index.html` + vendored `playcanvas.js` | `playcanvas/local/index.html` + npm `playcanvas@2.24.3` | engine file byte-identical (sha256 `d27165abcb415533…`) |
| ad-hoc harness scripts | `playcanvas/tests/` (`browser.cjs`, `run-suites.cjs`, `story-runs.cjs`, `sweep.cjs`) | env-configurable; story runs now seeded and recorded |
| Petch fix (uncommitted) | `src/sim/story.ts` + new test in `tests/sim.test.ts` | test fails without the fix, passes with it |

Not moved (kept on disk, untracked): `bridge/bake-shim.ts` (unused), `out/` and `gz/` (superseded GLB approach), old scratch scripts and logs.

## Dependencies

`package.json` devDependencies gain exact pins for versions already in use: `playcanvas 2.24.3`, `esbuild 0.23.1` (the version the old build resolved through `tsx`). No other version changed (`npm ls`: three 0.170.0, vite 6.0.7, tsx 4.19.2, typescript 5.6.3). The repo historically tracks part of `node_modules/`; the npm-written `node_modules/.package-lock.json` change was left unstaged.

## Parity

- `playcanvas/build.mjs` output `game.js`: 1,186,107 B, sha256 `774905c650776edb…` — **identical** to the deployed v0.9.5 bundle (Editor asset 319178817 decompresses to the same bytes).
- `game.js.gz` differs byte-wise from the deployed file (Node's gzip vs the gzip CLI); the uncompressed payload is identical.
- A `"use strict";` prefix appeared once the bridge sat under the repo's strict `tsconfig.json`; an intentionally empty `playcanvas/bridge/tsconfig.json` restores identical output. Type-checking uses `playcanvas/tsconfig.check.json`.
- Clean clone of the branch + `npm ci`: same bundle hash, bridge type-check clean, 111 rules tests pass.

## Recovery copies (outside git)

`/home/claude/port/releases/`: deployed v0.9.5 asset (`1162d1a2…`, 381,347 B), the 1 Dec build (`089ae01a…`), loader (`80eb6606…`), with `SHA256SUMS`.

## Open

- Pushing the branch to GitHub needs the owner's go-ahead.
- Local server in this sandbox cannot reach Google Fonts (same for the old page); text falls back to system fonts in headless tests only.
