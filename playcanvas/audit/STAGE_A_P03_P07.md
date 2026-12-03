# Stage A (P03–P07): auto-play modes

Date: 3 December 2026. Branch `playcanvas-port`, local commits only (nothing pushed, nothing published).

Baseline: P02, `774905c650776edb…`, which is byte-identical to the deployed v0.9.5 bundle.
Environment: headless Chrome with SwiftShader. Local servers were refused in this session, so the tests serve the repo through Playwright request routing instead (`tests/serve-route.cjs`).

Every number in this report comes from a command that was actually run. The evidence files are listed at the end.

## Release candidate

| | |
| --- | --- |
| Source | `c791951` (P07); the bundle reports `commit c791951beda6, dirty false` via `__autoplay.build` |
| `game.js` | 1,219,809 B, sha256 `e30121de7cef16aadd1d75a23fb7ca221e21a1090fe6fe1ddbc6440c64805c34` |
| `game.js.gz` | 394,087 B, sha256 `ae45cb13dbf044a7f4d03a6b41abdf9feaaf2bf3bb8708f5a06664d99e5546b3` |
| Recovery copies | `/home/claude/port/releases/`: the deployed v0.9.5 gz (`1162d1a2…`) and the one before it. `/home/claude/port/baseline/`: P02, P03 and RC1 bundles |
| Game code | `src/` untouched since P01 (the Petch fix). Stage A changes only the bot, its tests and the build script. |

## RC1 regression matrix

All checks ran against the RC1 bundle (`BUNDLE=/home/claude/port/baseline/rc1-game.js`, the same bytes as `dist/` at `c791951`).

| Check | Command | Result |
| --- | --- | --- |
| Rules tests | `npx tsx tests/sim.test.ts` | **111/111** |
| Legal-action audit | `node playcanvas/tests/legal-audit.cjs` | **pass**: no writes into game objects apart from the camera, no forbidden calls (a self-test with injected cheats catches all six) |
| Story, four seeds to the ending | `node playcanvas/tests/trace.cjs 101 102 103 104` | **4/4 true endings** (days 16, 63, 69, 34; 0 missed). Every log line, key event and state hash is **identical to the P02 baseline**. |
| Mode planners | `node playcanvas/tests/planners.cjs` | **9/9**: selfcare7, explore5, selfcareLearns, fortune7, fortuneTarget, fortuneNoCapital, fortuneForget, side10, saveReload |
| Modes and keys | `node playcanvas/tests/modes.cjs` | **7/7**, including 50 random switches and a switch mid-shift (first run 5/7, see the note below) |
| Control and emergencies | `node playcanvas/tests/control.cjs` | **11/11** |
| P02 fixtures | `node playcanvas/tests/fixtures.cjs` | **5/5** |
| Browser suites | `node playcanvas/tests/run-suites.cjs` | **185/185** (smoke 14, smoke2 19, smoke3 8, smoke4 34, smoke5 40, smoke6 22, smoke7 48) |
| Real time, local page | `node playcanvas/tests/realtime.cjs` | **pass**: `]` starts; `[` steps through all five modes with the banner and toast (each switch active in 0.1 s); `Shift+[` goes back; `]` takes over with nothing held in the game; 0 page errors |

Note on `modes.cjs`: the first RC1 run gave 5/7. Two fixtures still expected an unbuilt mode's "not built yet" text, and since P07 every mode is built. Both fixtures now read each mode's build status and check its name in the banner instead. No product code changed. Rerun: 7/7.

## P03: split the bot, keep its behaviour

**What changed**

`bridge/autoplay.ts` became `bridge/autoplay/`:

- `state.ts`: one shared `bot` object, renamed with the TypeScript language service.
- `memory`, `nav`, `input`, `overlay`, `world` (reads only), `actions` (the shared legal actions), `combat` and `menus`.
- `safety.ts`: the original survival, dungeon-exit and debt checks, in their original order and with their original thresholds.
- `story.ts`: the original Story plan, its choices and dungeon tactics.
- `arbiter.ts`: safety first, then the plan.

Added:

- **Task lifecycle**: id, layer and start time per task. Each ends as done, replaced, preempted, dropped, failed, timeout, cancelled or menu-timeout, and is kept in a history.
- **Input ownership**:
  - Taps release on the bot's own clock (60 ms, as before).
  - `stop`, `start` and window blur release every held key and pending tap.
  - `stop` also drops the menu owner, the pack item, the escape step and the strafe.
- **Read-only diagnostics**: `__autoplay.diag` shows the build identity, task, pending menu, held keys, taps, navigation failures, stuck events and recent outcomes.

**Evidence of the same behaviour**

`tests/trace.cjs` runs the bot on a fixed setup:

- Math.random is seeded, and the game runs on its external clock.
- Timers and performance.now run on a virtual clock.
- Pointer lock is never taken, because its loss opens the pause menu on the browser's own schedule.

On that setup, the same seed gives the same run: two P02 runs of seeds 101 and 102 over 3 days matched line for line.

Full runs to the true ending, P02 build against P03 build:

| Seed (game seed) | Log lines | Key events | State hashes (every 60 s of sim) | Result |
| --- | --- | --- | --- | --- |
| 101 (905825) | 1,040 identical | 9,310 identical | 94 identical | true ending, day 16, 6 collapses, 0 missed |
| 102 (761889) | 3,598 identical | 46,082 identical | 369 identical | true ending, day 63, 14 collapses, 0 missed |
| 103 (544032) | 3,887 identical | 55,612 identical | 366 identical | true ending, day 69, 17 collapses, 0 missed |
| 104 (225197) | 1,978 identical | 30,908 identical | 192 identical | true ending, day 34, 7 collapses, 0 missed |

The only difference ever seen is one: a tap's key-up that falls on the final tick of a 3-day window.

- The old build releases it in the clock advance.
- The new build releases it at the next bot tick, which never comes.

`--compare` reports this as a boundary.

**Other P03 checks**

On the P03 build (`efa4dad`):

| Check | Result |
| --- | --- |
| Rules tests | 111/111 |
| Browser suites | 185/185 |
| P02 fixtures | 5/5 |
| `control.cjs` | 7/7: stop while walking, in a menu, during a reload, under attack, mid dungeon retreat; an emergency mid-payment pays exactly once; an emergency pre-empts an errand cleanly |
| `legal-audit.cjs` | pass: 0 writes into game objects apart from the camera's yaw and pitch, 0 forbidden calls |

The sped-up `story-runs.cjs` (not deterministic) gave 4/4 true endings:

| Seed | Day | Collapses | Missed instalments |
| --- | --- | --- | --- |
| 101 | 88 | 50 | 0 |
| 102 | 41 | 11 | 1 |
| 103 | 63 | 15 | 0 |
| 104 | 44 | 7 | 1 |

These are not comparable with P02's 58/17/28/16. Taps now release on the bot clock, while in that harness a tap used to stay held for up to 1.5 s of real time. The deterministic traces above are the comparison that counts.

**The days 7–31 expectation is not met, and was not met before P03 either.**

- With the seeds now recorded, the Story bot ends on days 16, 63, 69 and 34. The documented 7, 10, 15 and 31 came from unseeded runs.
- Because the traces are identical, this is how the original bot behaves, not something the refactor introduced.

Diagnosis from the traces (no retuning was done):

- The long runs are dominated by the Sunken Chapel. Seeds 102 and 103 collapsed 10 and 12 times there.
- They climbed out for water and food 19 and 24 times, and worked 70+ ledger shifts to pay for restocking.
- A likely cause is that the bot enters the chapel without enough water for the wading drain.
- A fix changes Story behaviour, so it needs your decision (see the end).

## P04: modes, keys, banner, memory v2 (`8ebc3a3`)

**Keys**

| Key | What it does |
| --- | --- |
| `]` | Bot on or off |
| `[` / `Shift+[` | Next or previous mode while the bot is on |
| `[` with the bot off | Shows the mode for 2 s (D03: display only) |

Both keys are ignored:

- on the title screen;
- while you are typing in a field;
- when the game has already taken the key (the Settings "press a key" prompt);
- for a bracket you have bound to a game action, with a one-time notice (D18).

Holding a key does not repeat it.

**Switching (D07)**

- The requested mode and the active mode are kept separately. Repeated presses coalesce into the last request.
- A switch waits only for a ledger shift (walking out costs pay and attention), an item being taken from the pack, or a reload.
- A shift that a switch is waiting on is answered every tick, so the worst case measured, a switch pressed as a shift starts, is 2.4 s. The 3-second target holds without cancelling any transaction.
- The last mode is restored on the next session and never auto-starts (D02).

**Banner and memory**

- Banner: the mode name in its colour (so the name is always there and colour is never the only signal), the goal, any pending switch, the last two actions, the newest lesson, the keys and the lesson count. A 2 s toast appears under it. The DOM is written only when the text changes.
- Memory v2, under the same key (`wards-autoplay-memory`):
  - Version 1 lessons are carried over.
  - Each mode has its own namespace.
  - Damaged data is repaired field by field.
  - Data this build cannot read is kept once in `wards-autoplay-memory-unreadable` before it is replaced.
  - `forget()`, `forget('shared')` and `forget('<mode>')` clear the matching scope.
  - The game save is never touched.

**Evidence**

`modes.cjs` passes 7/7:

- keys and banner;
- typing, a held key and bindings, including a bracket bound to the journal and the Settings prompt;
- 50 seeded random switches: no stuck key, no foreign key held, longest menu 3.1 s, maximum wait 1.1 s;
- a switch mid-shift: 2.4 s;
- placeholders;
- leaving the Old Mill;
- memory: v1 carried over, damaged and unreadable data handled, scoped forgetting, mode restored after a reload, game save byte-identical.

Story traces are unchanged (seeds 101 and 102, 3 days).

## P05: Self-care and Explore (`cfd2f6d`)

**Self-care**

- Thresholds are gentler than safety's, which still runs first.
- Includes an evening top-up and an early night, the privy before shifts and naps, and naps only before 17:00.
- Keeps a stock of 3 bread and 2 bandages, bought only from coin that is not the instalment.
- Works a ledger shift when the instalment or bread money would otherwise be short.
- Stays in town and fights only what is about to hit.
- If a need still reaches the red, the first one to fail moves its own threshold one step, within a cap, as a mode lesson.

**Explore**

- Defined list: 14 town places and 11 Vale places, all reachable on the bot's walk grid.
- A visit counts only on real arrival.
- It chats once with each townsperson, using only the Chat button.
- The Vale only by day and in health; places that hurt it only early in the day and at full health.
- No doors, notices, story buttons or bosses.
- With everything seen, it walks a daytime circuit of the town (D05, proposed).

**Evidence** (`planners.cjs`)

| Run | Result |
| --- | --- |
| `selfcare7` (seed 51) | 7 game days, 0 ticks with a need in the red, 0 collapses, instalment paid (debt 300→240), never past z = 3. Worst values: bladder 293 of 400, fatigue 76 of 85. |
| `explore5` (seed 52) | All 25 places seen by day 2, 16 villagers chatted to, no dungeon, story button or notice, instalment paid. |
| `selfcareLearns` | Threshold 1800 → 2000, then capped at 2600; lesson recorded in Self-care's namespace only. |
| `saveReload` | Mode and memory survive a page reload and a game load. |

## P06: Fortune (`f0ca607`)

**How it chooses work**

- It scores the ledger, Vale notices and crates already in reach by net reward per game hour.
  - Net reward is the change in coin plus the value of rounds, bandages, bread and draughts.
  - Hours include travel and recovery.
- Each activity starts from a cautious prior, weighted as two samples.
- An activity that is losing money after three samples is set aside for three days.

**Limits**

- Fight notices are taken only when equipped: 18+ rounds, a bandage and 70+ health.
- Supplies are bought only from spendable coin, meaning crowns minus this week's instalment still owed.
- It never pays the whole debt (D08) and never fights a boss.
- At the savings target it hands over to Self-care: proposed default 300, set via `__autoplay.fortuneTarget` (D06).

**Evidence**

| Run | Result |
| --- | --- |
| `fortune7` (seed 55, target out of reach) | 40 → 1,277 crowns, **+1,237**, with the 60-crown instalment paid and 0 collapses. Sweeps: 15 runs, +935 net in 30.1 h. |
| `fortuneTarget` | Target 40 reached, Self-care takes over with a notice. |
| `fortuneNoCapital` | Couriers first; fight notices only once equipped; the reserve is never spent. |
| `fortuneForget` | Only Fortune's samples and target are cleared. |

## P07: Side Stories (`c791951`)

**What it does**

- Works the eight base side quests through the real QUESTS data and conversation buttons. Regional chains stay off (D19).
- Stage bindings use the real interactables: offering, pond, cart, moon_* and the well. Pelts come from the hounds' loot sacks.
- Choices it will not make:
  - never a ward-stone, the audit or a main-quest button;
  - it returns Fenn's lure under a **proposed** policy table (`POLICY` in `sidestories.ts`);
  - it never presses "About Bram's loaves…", because the game counts that as the delivery.
- Stalls are recorded with a reason. After two stalls a quest waits for the next main-story step (U3).
- A ready night step keeps it up past bedtime.
- With nothing that can move, it says why and explores; with nothing safe, Self-care (D04, proposed).

**Evidence**

| Run | Result |
| --- | --- |
| `side10` (seed 59) | **5 side quests done in 10 days**: bakers, ring, lure (returned), coat, herbs. No dungeon, ward-stone, audit, kept lure or main-quest button; 2 instalments paid; 0 collapses. `well` waits at stage 1 for a night when it is well armed. |
| `control.cjs` emergencies | Near death under attack (reacts at once); dehydrated underground (retreats, climbs out, drinks); instalment due underground (climbs out, pays on time); no rounds and no mana (strikes or runs). |

## Limits and things not verified

- **Real-time launch-page check: not done.** Deploying RC1 to the PlayCanvas launch page and checking it there needs Claude in Chrome (the Editor upload, D01). The extension could not be reached (3 Dec 20:00 and 4 Dec 00:05). RC1 has been checked in real time only on the local page (`realtime.cjs`, above). Nothing was uploaded to PlayCanvas, and the public build is unchanged (v0.9.5).**
- Real-GPU performance: not measured; the P02 protocol stands.
- The Story bot's ledger shifts read the correct accounts from game state, which is the original behaviour. It writes nothing, but it is an answer key, not bookkeeping.
- `g.slot`, `g.attack`, `g.melee`, `g.openPack`, `g.closeModal` and `g.toggleHolster` call the same handlers as their keys and mouse button, but not through key events. The audit lists them as control equivalents.
- In every mode the bot takes the first option at "someone at the door". Two of those events pay 10 or 20 crowns toward the debt. This is the original policy, low stakes, and still a standing choice.
- Possible game bug, left as is because Stage A does not touch game code: the bakers' "About Bram's loaves…" button completes the delivery stage without loaves.
- Explore still lets hygiene and comfort reach the red for short spells (seed 52). Side Stories runs past the fatigue line when it stays up for a night step (seed 59).
- `well` was not completed within the 10-day Side Stories run. `cart` needs a finished notice first, and `redink` needs the desk case files, which the bot cannot play.
- Each mode acceptance run used one seed. Other seeds are unverified.
- `story-runs.cjs` is not deterministic (real frames interleave, and the pause menu can open). `trace.cjs` replaces it for comparisons.

## Decisions still yours (implemented as labelled proposals)

| Decision | What is built now |
| --- | --- |
| D02 | Restore the last mode, never auto-start |
| D03 | `[` while off only shows the mode |
| D04 | Side Stories falls back to Explore, then Self-care |
| D05 | Completed Explore walks a daytime town circuit |
| D06 | Fortune's target is 300 spendable crowns, then Self-care |
| D07 | Atomic waits, 2.4 s worst case |
| D08 | No pay-all outside Story |
| D18 | A bracket bound to a game action belongs to that action |
| D19 | Regional travel off |
| Side policy | Return Fenn's lure; the audit always waits for you |

Also open:

- The six checkboxes in the Auto Play Modes spec doc are still unticked.
- Whether to give the Story bot better chapel preparation (water). This changes Story outcomes, so it needs your decision.

## Evidence files

`/home/claude/evidence/`:

| Folder | Contents |
| --- | --- |
| `p03/` | `base/`, `new/`: full traces; `det-a`, `det-b`: determinism check; `story-runs.json`; `suites.log`; `fixtures.log` |
| `p04/` | `modes.log`, `control.log`, banner screenshots |
| `p05/` | `planners.log`, run logs |
| `p06/` | Fortune runs |
| `p07/` | Side Stories runs |
| `rc1/` | Release candidate matrix |
