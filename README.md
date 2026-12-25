# Wards of Millbrook

A first- and third-person survival life-sim RPG that runs in a browser, on a computer or a phone. You live in Millbrook, owe Aldric Voss
300 crowns, and keep your body going while you earn: honest shifts at the town ledger, or notices from the board with a revolver, a staff
and spells. The story of the failing wards leads through four regions, then on into the Charter of the Living and The Weight of Rain.

This branch is the PlayCanvas version, 0.11.0. The original Three.js build is on `main`.

## Play it
```bash
npm install                    # Node 20 or newer
node playcanvas/build.mjs      # the game, into playcanvas/dist/
bash playcanvas/serve.sh       # then open http://localhost:5301/playcanvas/local/index.html
```
- **One file, no server:** `node playcanvas/standalone.mjs` writes `Millbrook.html`.
- **For phones, installable:** `node playcanvas/pwa.mjs <folder>`, then put that folder on any https host.
- **A Windows program:** `desktop/build.mjs`.

Details, the PlayCanvas project and recovery: [build guide](docs/dev/BUILD.md). Published builds: [versions](docs/dev/VERSIONS.md).

## Controls
Mouse to look · W A S D to move · E to use and talk · left click to fire or cast · 1 to 6 weapons and spells · Tab pack · J journal · M map ·
Esc menu and saves · ] Auto Play. Every key can be changed. The full list is in the [player guide](docs/player/GUIDE.md); touch and game
controllers are in [Playing on a phone or tablet](docs/player/MOBILE.md).

## Where things live
| Path | What |
|---|---|
| `src/sim/` | every rule, in plain TypeScript with no page around it |
| `src/render/`, `src/ui/`, `src/touch/`, `src/input/` | the world and its people; the HUD and panels; thumbs; controllers |
| `playcanvas/` | the PlayCanvas side, Auto Play (`playcanvas/bridge/autoplay/`), the installable game, and the browser tests |
| `tests/` | the tests that need no browser |
| `docs/` | [start here](docs/README.md): guides, catalogues, test records, versions, and [what is left](docs/dev/KNOWN-ISSUES.md) |

## Tests
```bash
npm run typecheck
npm run test:sim && npm run test:mobile && npm run test:charter && npm run test:lowglass
npx tsx scripts/docs/check.ts
```
The browser suites and what each covers are in the [test records](docs/dev/TESTS.md). They say plainly what kind of evidence they are: no
real phone, graphics card or person has been part of any of them yet.
