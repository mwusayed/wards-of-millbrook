# Continue Wards of Millbrook for Mir Waiz Usayed

You are continuing my TypeScript and Three.js browser RPG. Work directly on this source. Preserve every project and
every previous save. I own the creative sign-off. Deliver playable increments and say exactly what you verified.

**Documentation (Dec 2026):** the docs index is `docs/README.md`; any change to gameplay, quests, dialogue, AI,
navigation, maps, saves, build tools or releases follows `.claude/skills/millbrook-docs/SKILL.md` (if your environment
cannot load repository skills, follow that file by hand) and ends with `npx tsx scripts/docs/check.ts` printing
"no problems". The PlayCanvas port is on the `playcanvas-port` branch.

Read this file, then HANDOVER.md (architecture, conventions, budgets), docs/STATUS.md, docs/gdd/saltway.md (§9 is
"as built"), docs/WORKFLOW.md and docs/qa/evidence/v0.9.3/INDEX.md. Reusable prompts: docs/WORKFLOW-PROMPTS.md.
Regions: Millbrook and the Vale, the Eastern Reach, the Westmarch, and the Saltway Coast (live since v0.9.3).

## State at v0.9.3 (24 Nov 2026, Claude)
- The coast is switched on (`FEATURES.coast = true`) and fully wired in src/main.ts (the "Saltway Coast" block:
  `southInteract`, `updateCoast`, `seaCaveTick`, `goSeaCave`, `discoverCoast`, `syncCoastProps`, the `mother`
  WreckMother with its hooks). All five coast quests are open.
- Every saltway.md §8 criterion has browser evidence: `scripts/smoke7.cjs` 48/48. Rules 102. Earlier suites all
  pass (two known flaky checks, see INDEX). Budgets hold: outdoors ≤ 375 draw calls, dungeons ≤ 97, no shader
  compiles in play. CPU timings on the build host are too noisy to judge.
- Engine changes worth knowing: enemies past the fog are hidden each frame; region cells now cull at fog + 10 m
  (was + 25); sea boots wade the ford and marsh; finished west/coast notices are paid at their own post.

## Resume with
1. `npm ci && npm run build`, `npx vite preview --port 5198 --strictPort`, then `bash dev/evidence.sh v0.9.4`
   (needs Playwright; set `NODE_PATH` if it is installed globally). One browser at a time.
2. Waiz's decisions (ask, do not guess): the Anchor and Gull bed is 5 crowns in code and 12 in the spec; whether
   Sera's sq1 offer should be reworded when the gap was blown before she asked; whether to call this v1.0 once he
   has played the coast.
3. Open work: real-GPU frame pacing and CPU on Waiz's machine; balance from his play notes (Wreck-Mother, the
   pistoleers); the grotto is dim in software rendering (check on a real screen; `seacave.ts` has a fill light);
   the player's arms do not take the carry pose while standing still with the bell or a strongbox (walking is
   fine); main.ts is ~215 KB and should be split (input, combat, interactions per region).

## Report back with
What changed, the player route, pass counts and failures, budget numbers, and decisions Waiz needs to make.
Update STATUS, ROADMAP, CHANGELOG, PROVENANCE and the evidence folder after each accepted milestone, and package
source, lockfile, build, prompts and evidence together.

## Playtest pass: where it stands (20 Dec 2026, paused until Thursday)

Done and committed: bot regional grids and decision waits, walker detours, navmesh pilot (not adopted), docs set and `millbrook-docs` skill, labelled fixtures, gap-check script.

Fixed today (this commit):
- `session.cjs#saveSlot1`: slot buttons are clicked in the page. Playwright's actionability check timed out under swiftshader even though the button was visible and topmost. Verified on a profile copy: "Saved to slot 1." and `wards-of-millbrook-slot-1` written (30 KB).
- `continuous.cjs`: a `//` comment on the West Gate line swallowed every later Fernhollow step, so the route skipped the West Road dossier. Split onto its own line. `RESUME_CONTINUE=1` added for a one-off resume from the autosave. Don't use it for the real run: the autosave lagged the recorded step by a minute.

Continuous run status: **not complete.** Attempt 1 reached step 47 (Ashford, day 57) with no working slot save (`playcanvas/audit/playtest/continuous-attempt1.json`). Attempt 2 restarted from the seeded save and reached step 28 (M04, day 53, all ok) before the session stopped background processes (`continuous-attempt2.json`). Neither counts as a full playthrough.

## Local continuation on 20 December

Use `playcanvas-port` at `456bf2f`. The game code is still candidate 6, `1da55cb`. Apply the cumulative
patch once against that branch. It includes the earlier doorway work and supersedes the first patch.
Leave the primary build at 0.9.9 and keep every project and save.

- F43 and F44 cover shared entrances, refused routes and exact endpoints. Only two people live in each of the
  seven shared homes. The extra queue places cover simultaneous claims in stress tests.
- F60 now checks blocked corners while smoothing a path and avoids empty routes when the start and destination
  share a grid cell. No decision policy, story text, save format, debt rule or ending changed.
- See [test records](docs/dev/TESTS.md#results) and `playcanvas/audit/playtest/local-dec20/` for results.
  All 39 headless test files passed on Node 22.23.5. The standard tsx CLI could not bind its local socket here.
  Use `node --import tsx` with each test file if necessary.
- The saved browser profile is disposable and excluded from the handoff. A trace alone cannot restore slot 1.
  For an independent continuous run start with a fresh directory and repeat
  `SEG_MIN=8 timeout 590 node playcanvas/tests/playtest/continuous.cjs /tmp/millbrook-run` with that directory.
  Check the slot save after each segment. Load that slot on the next run. Use one browser at a time.

### Latest local verification, 20 December 2026

The second candidate 6 segment saved at step 12, day 51 at 13:15 with M02 active. Repeat the uninterrupted
route through M09 before sign-off. The first three prepared-save tests hit a pause-menu driver issue.
With the driver corrected, the local build passed K02 payment persistence, M03 via the clerk and M11 containment.
The nine-walker sample reached all 27 stops with no collision fallback. A full browser pass across the four
towns and an uninterrupted Story run are still outstanding. See [test notes](docs/dev/TESTS.md).

### 21 December 2026 follow-up

The one-save route through M09 completed 188 steps across 14 saved segments on four local builds. The four
24-hour town observations and both baseline runs finished. Full Story Auto Play stalled on M02 stage 2.
The delivered version approaches the notice from the east. A prepared test reached the decision before and
after the adjustment. Repeat the long Story test to investigate the stall. Check real hardware performance
and the high collapse count during automated travel. Lira's absence is still untested. See docs/dev/TESTS.md.

## Where it stands: 22 December 2026 (read this first)

- **Candidate 0.9.11 is built and tested, not uploaded.** Code commit `85230c5`; bundle in `playcanvas/audit/evidence/rc7/`.
- The M02 stall was a permanent softlock in the game (two quests, one evidence id), not a bot problem. It is in 0.9.10 (804921).
- A one-file playable build: `node playcanvas/build.mjs && node playcanvas/standalone.mjs`.
- What ran: `docs/dev/TESTS.md`. What is done and left, per id: `docs/dev/REQUIREMENTS.md`.
- **Upload:** replace the bundle (asset 319178817) and the loader script (asset 319090645) together, then check both hashes. The PlayCanvas
  branch `startup-recovery` holds the ChatGPT pass's copy of the new loader.
- **Owner decisions:** K02 route choice, K03 yard, E03 household, W03 bridge, how hard the M11 fight is, who lives where (O, D21-D23).
- **Needs people or hardware:** P19 (GPU) and the P25 study.

## 23 December 2026: publish 0.9.14 (the owner approved making the build public when it was 0.9.11/0.9.12; 0.9.13 added the polish pass, 0.9.14 the Sync mouse button)

Not done yet: the owner's Chrome was not reachable. Steps, in the Editor's **main** branch (the ChatGPT pass left the Editor on `startup-recovery`; check first):
1. Replace asset 319178817 with `playcanvas/audit/evidence/rc10/game.js.gz` (543,797 B, sha256 `6aa9b3b4…`), keeping its id and preload off.
2. Replace the text of script 319090645 with `playcanvas/wardsgame.js` (sha256 `b761d147…`) and parse it.
3. Publish as 0.9.14. Description: "A survival life-sim RPG of debts, wards and gunpowder." Not the pre-filled "v0.9.4" text.
4. Open the new build's own link. It must reach the title and show v0.9.14. Only then make it primary, and check https://playcanv.as/p/C17x3tGW/.
5. Rollback: make 804814 (0.9.9) primary again. Delete nothing.
