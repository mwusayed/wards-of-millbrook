# P00 — Source and access inventory

Date: 3 December 2026. Read-only. Nothing was changed, deleted, deployed or published during P00.

Labels: DOCUMENTED (stated in U1–U3 or the guide), OBSERVED (checked directly in this session), RECOMMENDED (proposal), OPEN (unresolved or unverified).

## 1. Components

| Component | Location | Status | Evidence |
| --- | --- | --- | --- |
| Game repo | `/home/claude/mwusayed/wards-of-millbrook` (clone of `github.com/mwusayed/wards-of-millbrook`) | OBSERVED | branch `main`, HEAD `6804692` = `origin/main` after fetch; version 0.9.4 in package.json; three 0.170.0, vite 6.0.7 |
| Local modifications | `src/sim/story.ts` (1 line) | OBSERVED | the Old Petch fix (`chooseTalk` always sets `q:<id>:<stage>`); the only tracked change; not on GitHub |
| Bridge | `/home/claude/port/bridge/` — `three-shim.ts`, `pcrenderer.ts`, `autoplay.ts`, `entry.ts`, `build.mjs`, `bake-shim.ts` (unused) | OBSERVED | exists only outside the repo, untracked anywhere |
| Loader | `/home/claude/port/wardsgame.js` (925 B) | OBSERVED | SHA-256 prefix `80eb6606` identical to Editor script asset 319090645 |
| Build | `node bridge/build.mjs` (esbuild 0.28.2 from the game's node_modules, Node 22.23.5) | OBSERVED | absolute paths hard-coded to `/home/claude/port` and the repo |
| Current bundle | `/home/claude/port/game.js` 1,186,107 B, SHA-256 `774905c650776edb…` | OBSERVED | rebuilding from current source reproduces the identical hash |
| Deployed candidate | `/home/claude/port/up/game.js.gz` 381,347 B, SHA-256 `1162d1a208b497e7…` | OBSERVED | identical to Editor binary asset 319178817; decompresses to the current `game.js` |
| Local test page | `/home/claude/port/local/index.html` + `playcanvas.js` (engine 2.24.3) | OBSERVED | served by `/home/claude/port/serve.sh` (ports 5301 port, 5302 original dist) |
| Visual comparison | `local/sweep.cjs` (26 scenes: 8 town/weather, 13 region sites, 5 dungeons), `swscore.py` | OBSERVED | scene list recovered; seed 2041 |
| Bot run harness | `local/auto6.cjs` (+ `dbg*.cjs` scenario scripts) | OBSERVED | logs of recent runs kept (`autoW*.log`) |
| Browser suites | repo `scripts/smoke*.cjs` (7); patched copies in `/home/claude/port/suites/` | OBSERVED | patch: Playwright path + system Chrome + swiftshader |
| Rules tests | repo `tests/sim.test.ts` via `npx tsx` | DOCUMENTED 110 | to be re-run in P02 |
| Legacy (Milestone 1 GLB approach) | `/home/claude/port/out/` (35 MB), `/home/claude/port/gz/` (6.3 MB) | OBSERVED | superseded by the bridge; keep, do not delete |

## 2. PlayCanvas

| Item | Status | Evidence |
| --- | --- | --- |
| Project 1671175, scene 2680350 | OBSERVED | Editor `config.project.id`, `config.scene.id` |
| Assets | OBSERVED | folder `world` 319064754; binary `game.js.gz` 319178817 (preload off); script `wardsgame.js` 319090645 on entity Game |
| Loader resolves the bundle | OBSERVED | `app.assets.find('game.js.gz','binary')` — by **name**, not id; a same-name replacement is picked up (relevant to D01) |
| Launch page | DOCUMENTED, last OBSERVED 2 Dec | booted the 381,347 B build, no console errors |
| Public build `playcanv.as/p/C17x3tGW/` | OPEN this session | on 2 Dec it booted and played; today the user's Chrome showed a certificate "Privacy error" for playcanv.as, so the public bytes were not re-hashed |

## 3. Baseline claims (to reproduce in P02)

| Claim | Status |
| --- | --- |
| 110 rules tests pass | DOCUMENTED (observed 2 Dec), re-run in P02 |
| 7 suites / 185 checks pass on the port | DOCUMENTED (observed 2 Dec), re-run in P02 |
| 4 true-ending bot runs (days 7, 10, 15, 31) | DOCUMENTED; **seeds were not recorded** (runs used `start('standard')` with random seeds) → OPEN: P02 must record seeds |
| 26 comparison scenes | OBSERVED definitions; old screenshots are scratch files, to regenerate in P02 |

## 4. Unavailable inputs

- `wards-P18-cp1r2-source.zip` (P2, 24 creatures, Third Rung): not in the repo, not on Drive (searched 1 Dec), not uploaded. OPEN — not to be recreated.
- Real-GPU performance baseline: none. OPEN.

## 5. Decisions D01–D20

None of the 12 decision checkboxes in the two spec docs has been ticked (checked 3 Dec). All D01–D20 remain RECOMMENDED/OPEN except where noted:

- D01 (asset replacement): RECOMMENDED same-name or versioned upload, keep previous bytes locally with hash. Supported by the observed name-based loader lookup. Previous deploys deleted and re-uploaded; prior bytes are still on disk (`/home/claude/port/game.js.gz` 380,926 B, `up/game.js.gz` 381,347 B).
- D18 (`[` key): OBSERVED `[`/`]` are not in `DEFAULT_BINDINGS`, but the rebinding UI accepts them, so a player can bind an action to either key. RECOMMENDED: the bot ignores `[`/`]` when they are bound to an action and says so.
- Everything else: OPEN; dependent behaviour waits; plumbing may proceed.

## 6. Next

P01: put the bridge, loader, harness and the Petch fix under version control without touching unrelated files; make the build path-relative; produce a candidate manifest with SHA-256. No deploy.
