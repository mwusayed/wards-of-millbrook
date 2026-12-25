# Build guide

*Verified for 0.11.0 from a fresh clone on Linux with Node 22.23.5; browser suites with Playwright 1.63.0 (Chromium). Steps marked **(owner)** need the
PlayCanvas account and were not run here.*

## From a fresh checkout to a playable build
```bash
git clone https://github.com/mwusayed/wards-of-millbrook.git && cd wards-of-millbrook
git checkout playcanvas-port      # the PlayCanvas port; main is the original Three.js/Vite build
npm install                       # Node 20+; installs esbuild, tsx, typescript, three, recast-navigation (dev, pilot only)
node playcanvas/build.mjs         # → playcanvas/dist/game.js, game.js.gz, manifest.json (sizes, sha256, commit, dirty flag)
bash playcanvas/serve.sh          # → http://localhost:5301/playcanvas/local/index.html
```
The local page loads the bundle through the same loader as the published build (`playcanvas/wardsgame.js`).
`OUT_DIR=/some/dir node playcanvas/build.mjs` builds elsewhere without touching `playcanvas/dist/`, which the playtest
pass uses to test a candidate while another run is using the main bundle.

The original Three.js build still works on `main` (`npm run dev`, `npm run build`); this branch's game is the PlayCanvas one.

## Directory map
| Path | What |
|---|---|
| `src/sim/` | all game rules (pure TypeScript, no DOM): state, needs, debt, quests, the Charter, navigation, residents |
| `src/render/` | the world, people, enemies, animation, audio and lights, written against a Three.js-shaped API |
| `src/ui/` | HUD, dialogs, map |
| `playcanvas/bridge/` | `entry.ts` (start-up), `pcrenderer.ts` + `three-shim.ts` (the Three.js-shaped API on PlayCanvas), `autoplay/` (Auto Play) |
| `playcanvas/wardsgame.js` | the loader script asset inside the PlayCanvas project: fetches and starts the bundle |
| `playcanvas/build.mjs` | esbuild bundle and manifest |
| `playcanvas/tests/` | browser harness and suites; `playtest/` holds this pass's runs |
| `tests/` | headless suites (tsx), fixtures (`tests/fixtures/`), the navmesh pilot |
| `narrative/` | the Charter's packs N00–N11 and the narrative design package |
| `docs/` | this documentation (index: [docs/README.md](../README.md)) |

## The PlayCanvas side **(owner)**
| | |
|---|---|
| Project | 1671175 |
| Scene | 2680350 |
| Bundle asset | `game.js.gz`, id 319178817 (folder 319064754, preload off) |
| Loader script asset | `wardsgame.js`, id 319090645 |

The Editor holds only the scene, the loader and the bundle; everything else is in the bundle.

**Updating a candidate:**
1. In the Editor, upload `playcanvas/dist/game.js.gz` over asset 319178817 (`assets:uploadFile`), then reparse the loader if it changed.
2. Check the served bytes against `manifest.json`'s hash.

**Publishing:**
1. POST `/api/apps` (Publish in the Editor), which makes a build id.
2. Make it primary (`PUT /api/projects/1671175 {primary_app}`); https://playcanv.as/p/C17x3tGW/ serves the primary build.

The history and each candidate's checks are in `playcanvas/audit/P24_RELEASE.md`.

**One playable file:** `node playcanvas/build.mjs && node playcanvas/standalone.mjs` writes `Millbrook.html` with the engine, the game and the fonts
inside. It opens from disk; its saves are separate from the hosted game's.

## Recovery
- **Roll back the public build** **(owner)**: make an earlier build primary (see [Versions](VERSIONS.md)). If the
  loader changed, restore it too: 0.9.8 runs only with the original loader from `e6ca586`; 0.9.9 needs the
  byte-checking loader (`a4fc6aa`).
- **Rebuild an earlier bundle:** `git checkout <commit> && node playcanvas/build.mjs`. The manifest records the
  commit, so compare its sha256 with the one recorded for that build.
- **Restore a save:** saves are JSON in the browser's storage under `wards-of-millbrook-save-v1` (autosave) and the slot
  keys. The format has not changed since the Charter (state lives in `story.flags`), so any 0.9.x save loads. Test
  saves for harnesses are in `tests/fixtures/` (the post-ending one is `charter-post-v5.json`). Never commit a
  private save.

## Common errors
| Symptom | Cause | Fix |
|---|---|---|
| The published page stays on the loading screen | playcanv.as serves `game.js.gz` labelled gzip; the old loader then ran compressed bytes | the 0.9.9 loader checks the bytes' gzip magic (`playcanvas/tests/loader.cjs`) |
| `Target crashed` in a browser harness | the sandbox's memory limit kills Chromium when two browsers run at once (seen this pass) | run one browser harness at a time |
| A harness can't find the game | the page didn't finish booting within its timeout (SwiftShader is slow) | rerun; harnesses wait up to 120 s |
| `tsc` errors only in `playcanvas/` | the bridge has its own config | `npx tsc -p playcanvas/tsconfig.check.json --noEmit` |

## The installable game
`BUNDLE=<game.js> node playcanvas/pwa.mjs <outdir>` makes a folder for any static https host: the page, the game, the engine, icons, a manifest and a service worker
(`playcanvas/pwa/`). Every path in it is relative. `READ-ME-FIRST.txt` in the folder is for whoever puts it online.
- **Kept as one version.** The cache is named after the version and the files' hash, and is used only when every file matches. A dropped or half-finished download leaves the old one in use.
- **Updates wait** until the player asks, or until the next start with no other copy open. Saves are never touched.
- **Try it:** `python3 -m http.server` in the folder; localhost counts as secure. `APP=<outdir> BUNDLE=<game.js> node playcanvas/tests/mobile/app.cjs` tests it.

## The Windows program
`BUNDLE=<released game.js> TOOLS=<folder with @electron/packager and @electron/fuses> node desktop/build.mjs <outdir>` makes a folder with
`Wards of Millbrook.exe` in it, ready to zip. It is the one-file page in a window of its own (Electron 45.8.2): no internet, its own saves in
`%APPDATA%\Wards of Millbrook`, a Quit button, a question before unsaved progress is lost, and save files that go to the Downloads folder. `desktop/make-icon.py` draws the icon.
- **Tested** by `desktop/test.cjs` on a Linux build of the same files (`node desktop/build.mjs <outdir> linux`), with a window manager and real key presses.
- **Not tested** on a real Windows computer. Wine 9 starts it, but shows no page for any program made with this Electron, an empty one included.
- **Not signed,** so Windows SmartScreen warns the first time.
