# P12 Seven-Day Town Life and Quest Availability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> This session executes natively (superpowers:executing-plans): agents are started only when the owner asks.

**Goal:** Prove, with a deterministic seven-game-day observation of all 17 Millbrook residents, that town life completes what it promises (beds at 02:00, meals, privy, wash, moments, in the right spots), that quest givers stay where quests expect them, that the edge cases hold (occupied furniture, refused routes, dialogue during bed entry, crowd queues, cold-night washing), that a reload reconstructs what continuous play does, and that near/far presentation never touches combat randomness or daily variation. Deliver a coverage table by resident and day with every exception explained.

**Architecture:**
- **A recorder in the running game** (`playcanvas/tests/week.cjs`, deterministic pages). It runs seven continuous days and writes a JSON trace with:
  - a once-a-minute sample of every Millbrook walker;
  - each walker's longest no-progress stretch per hour;
  - every life event and refused route, drained hourly so the 300-entry log cap never drops one;
  - each day's weather and gate state, and the game seed.
- **A pure analyser** (`tests/week/coverage.ts`, run by tsx). It reads a trace and the game's own data (`residents.ts`, `routine.ts`, `town-homes.ts`, `nav.ts`, `npcs.ts`). It produces the coverage table, the private-spot and spot-ID checks, the quest-window checks (with reachability from a flood fill of the town grid), the stall check and the cold-night washing check, each with a verdict. It is unit-tested on synthetic traces.
- **New in-game fixtures** (`playcanvas/tests/town-week.cjs`): interrupted days (rain, gate night, a pinned day, the night role), edge cases, quest pins at boundary times, reload comparison, and the near/far randomness check.
- **One labelled test hook** in the game's test API, `__game.folkEye(pt | null)`. It sets the point townsfolk measure near/far from; the default is the player.

**Tech Stack:** TypeScript, three 0.170 via the PlayCanvas bridge, tsx unit tests, the Playwright deterministic harness (`det.cjs`).

**Spec:**
- `/home/claude/pkg/Wards_of_Millbrook_Implementation_Prompts_v1.md` P12;
- the guide: section 6 (quest-service validation, weather), section 9 (reconstruction) and the Stage B gates;
- `playcanvas/audit/P08_AUDIT.md` sections 2–5 (roster, windows, pins, protection classes, weather);
- `P09_PILOT.md` section 5 (the reload contract, D12);
- `P10_TOWN_HOMES.md` sections 3–5;
- `P11_ACTIVITIES.md`.

## Global Constraints

- "Build a deterministic seven-game-day observation harness for all Millbrook residents, with ordinary-day and explicit rain/gate/night-role fixtures."
- "Verify actual activity completion and assigned spot IDs, not just planner intent. Keep ordinary and interrupted-day denominators separate."
- "Require 02:00 bed coverage for non-night roles; at least two completed meals, two privy visits, one wash and one optional moment per ordinary full day. Verify every private act uses a private spot."
- "Check quest givers against old working windows at boundary times and within intervals, including midnight crossings." The old windows are the source schedules (`stopAt`, effective hours, P08 section 2 item 5).
- "Test occupied furniture, unreachable routes, dialogue during bed entry, crowd queues and cold-night washing."
- "Compare continuous simulation with reload at 23:59, midnight and mid-activity under the accepted reconstruction contract" (P09 section 5). Transient things may reset: the event log, reservations, a blend in progress, a conversation pause.
- "Check that near/far transitions do not change combat RNG or daily variation."
- **Acceptance:**
  - "no unexplained coverage gaps, no walker stuck over ten real seconds at normal speed, no lost quest access, no new game-save fields";
  - the required rules, browser and Story regressions;
  - a coverage table by NPC and day, with reasons for permitted exceptions.
- **No temperature or season data exists** (P08 section 5). "Cold nights postpone washing until morning" is checked as: every wash happens after the resident wakes and before their first work window. No weather engine is invented.
- **Residents without homes.** Seven Millbrook residents keep their source schedules pending O1–O2: Brannic, Tolan, Tomlin, the man with no name, Lira, Aldric and Pip. Garth is in the same position (O3). They are covered for presence, stalls and quest access; beds, meals, privy and wash are permitted exceptions, by name.
- **Fixtures use labelled hooks only:** clock, player place and feed, quest state, reservations, door locks, planner overrides and `folkEye`. "Do not warp visible actors to make a route test pass."
- **Unchanged:** the save key `wards-of-millbrook-save-v1`, with no new save fields; no new quests, dialogue, deaths, economy or enemy changes. Simulation stays pure, tunables go in `balance.ts`, and the game simulation does not import the bot.
- **Git:** commits carry the session attribution lines; the branch is pushed to `playcanvas-port` at the end (the owner asked for the work to be in git); `main` is untouched; nothing is published.

## Review Focus

1. **A plan day cut by the edge of the observation window** (the first wake or the last night) counted as a full day, inflating or deflating coverage. The analyser counts only plan days wholly inside the window. Test: Task 2, `partial days are not full days`.
2. **Events dropped by the driver's 300-entry log over seven days.** The recorder drains events every game hour and fails if an hour ever brings 300 or more. Test: Task 1, `recorder self-check`.
3. **Access counted as lost when it is not.** Two ways this can happen:
   - a resident hidden in the privy for a few minutes;
   - a resident on a bed, whose own cell is inside the bed box.

   Access is measured as a reachable cell within 2.4 m, with a bounded hidden allowance. Test: Task 3, `access: bed and privy are not lost access`.
4. **Midnight wrap in window and day arithmetic** (Vole's 17:30–10:00 window; plan days that start before midnight). Samples could be misattributed or boundaries skipped. Test: Task 2, `days and windows across midnight`.
5. **A legitimately waiting resident flagged as stuck:** someone at a doorway hold, waiting for a claimed spot, or waiting for a chat partner. The stall monitor counts only a walker that wants to move: target over 0.5 m away, no hold, not posed. Test: Task 5, `crowdQueue` asserts waiters are not stalls.

---

### Task 1: The seven-day recorder

**Files:**
- Create: `playcanvas/tests/week.cjs`. Usage: `node playcanvas/tests/week.cjs <seed> <days> <outFile>`.
- Modify: `src/main.ts`. Add a labelled test hook, `folkEye(pt: [number, number] | null)`, on `window.__game`: townsfolk measure near/far from `pt` instead of the player (null restores the player). Task 7 is its only user; adding it here keeps the recorder and the hook in one build.

**Interfaces:**
- Produces a trace JSON:

  ```
  { seed: number, gameSeed: number, start: number, end: number,
    days: { day: number, weather: string, wet: boolean, gate: boolean }[],
    ids: string[],                         // every Millbrook walker sampled, life ones first
    life: string[],                        // ids with a life driver
    samples: number[][][],                 // [minuteIndex][walker] = [x, z, posed, hidden, present, kindCode, anchorCode, phaseCode]
    codes: { kind: string[], anchor: string[], phase: string[] },
    stalls: { id: string, hour: number, seconds: number }[],   // longest no-progress stretch per walker-hour, only when > 2 s
    events: Record<string, LifeEvent[]>, navFails: Record<string, {minute, reason, from, to}[]>,
    pinned: string[], errors: string[] }
  ```

- **Stall monitor** (in page, per tick): a walker "wants to move" when all of these hold:
  - it is not posed and not hidden;
  - it has no `holdAt`;
  - its current target (the next via point or the stop) is more than 0.5 m away.

  A stretch grows while the walker wants to move and moves less than 0.05 m per 1 s window; it ends at any 1 s window with 0.05 m or more of progress. Report the longest stretch per walker-hour, in seconds of simulation time (real seconds at normal speed).

- [ ] **Step 1: Write the recorder with a self-check** that exits non-zero and prints `FAIL recorder self-check: …` unless all of these hold:
  - `samples.length === days * 1440`;
  - all 17 Millbrook `NPCS` ids plus `garth` appear in `ids`;
  - no drained hour held 300 or more events;
  - there are no page errors.
- [ ] **Step 2: Run** `node playcanvas/tests/week.cjs 61 1 /tmp/w1.json`.
  - **Expected:** `FAIL recorder self-check` naming `folkEye` (the hook does not exist yet).
- [ ] **Step 3: Add the hook.** In `src/main.ts`, add `let folkEye: THREE.Vector3 | null = null`. Use it in both townsfolk update calls (the tick and `bench`), as `folkEye ?? player.pos`. Expose `folkEye: (pt) => { folkEye = pt ? new THREE.Vector3(pt[0], 0, pt[1]) : null; }` with a `/** TEST HOOK (labelled) … */` comment.
- [ ] **Step 4: Rerun a one-day trace.**
  - **Expected:** `recorder self-check ok`, 1440 samples, 18 walkers.
- [ ] **Step 5: Record the seven-day trace.** Run `node playcanvas/tests/week.cjs 61 7 /home/claude/evidence/p12/week-61.json`.
  - **Expected:** self-check ok, 10080 samples.
- [ ] **Step 6: Commit** `P12a: seven-day recorder and the folkEye test hook`.

### Task 2: The coverage analyser

**Files:**
- Create: `tests/week/coverage.ts`. It exports:
  - `analyse(trace): Report`;
  - `planDays(rid, gameSeed, start, end): { day, from, to }[]`, which lists only plan days wholly inside the window;
  - `markdown(report): string`.
- Create: `tests/week/report.ts`, the CLI: `tsx tests/week/report.ts <trace.json> [out.md]`. It prints the table and exits 1 on any unexplained gap.
- Create: `tests/week.test.ts`, with synthetic traces. Add it to `npm run test:routine`.

**Interfaces:**
- `Report = { rows: Row[], denominators: { ordinary, rain, gate, pinned }, failures: string[], exceptions: { id, what, why }[] }`. Each `Row` holds:
  - `{ id, day, kind }`, where `kind` is `'ordinary' | 'rain' | 'gate' | 'pinned' | 'no-home'`;
  - the counts `meals`, `privy`, `wash`, `moment`;
  - the checks `bed0200`, `spotsOk`, `privateOk` and `maxStall`;
  - `notes[]`.
- Ordinary full day: a plan day (wake to wake) of a life resident inside the window, dry, with no gate and the resident not pinned. Rain and gate days are separate denominators with the same minimums (the moment indoors counts).
- Spot IDs: an `ok` event's anchor must be the resident's assigned one for its kind. The assigned anchors by kind:
  - **bed:** `anchors.bed`;
  - **privy:** `anchors.privy`;
  - **wash:** `anchors.wash`;
  - **meal:** the template's `where`, the home seat, or the work-window anchor when the meal falls inside a window;
  - **moment:** `moments.dry`, `moments.wet`, `moments.extra` or a `chat:` anchor containing the resident.

  The event's `x`, `z` must be within 0.6 m of that spot, or of its approach.
- Private acts:
  - every `privy` event's spot is the resident's own `hidden` privy inside their home shell, and every privy-loop sample has `hidden`;
  - every `wash` spot is inside the resident's own home shell and not `outdoors`.
- Cold-night washing: every wash block starts after the resident's wake and before their first work window. The night role is the exception: Vole washes after his shift.

- [ ] **Step 1: Write the failing tests:**
  - `partial days are not full days`: a trace window 04:00 day 2 to 04:00 day 3 gives Bram exactly one full plan day, and none for Fenn, whose wake is later than 04:00.
  - `days and windows across midnight`: a Vole sample at 23:59, 00:00 and 00:01 of a night shift is attributed to the plan day that began at 16:10 the evening before, and to the window `17:30–34:00`.
  - `a missing meal is a gap`: dropping one ordinary-day meal event leaves the day at 2 meals (still passes); dropping two fails, with `bram day 3: 1 meal`.
  - `a privy event outside the resident's own privy fails` (anchor `hh_cael.privy` on Bram).
  - `a wash in the evening fails the cold-night rule`.
  - `a stall of 10.5 s fails; 9.9 s passes`.
  - `rain days are a separate denominator`.
- [ ] **Step 2: Run** `npx tsx tests/week.test.ts`.
  - **Expected:** FAIL, with "Cannot find module '../tests/week/coverage'" or equivalent.
- [ ] **Step 3: Implement `coverage.ts`, `report.ts` and the `test:routine` entry.**
- [ ] **Step 4: Run the tests.**
  - **Expected:** all pass.
- [ ] **Step 5: Run the analyser on the trace.** Run `npx tsx tests/week/report.ts /home/claude/evidence/p12/week-61.json /home/claude/evidence/p12/coverage-61.md`.
  - **Expected:** exit 0. Any failure is a finding: investigate with superpowers:systematic-debugging, fix the code with a failing test first, and record the ruling in the ledger. Never loosen a minimum to pass.
- [ ] **Step 6: Commit** `P12b: coverage analyser for the seven-day trace`.

### Task 3: Quest access against the old windows

**Files:**
- Modify: `tests/week/coverage.ts`. Add `access(trace)`, which samples:
  - every life resident's protected windows (P10 `work`, class `spot`/`place`/`available`) at `start`, `start + 1`, `end − 1` and every 15 minutes inside them, on all seven days, with Vole's window crossing midnight (23:59, 00:00 and 00:01 always sampled);
  - against the source stop for that hour (`NPCS`, `stopAt`);
  - with a resident within 1.2 m of it, or on the walk between two consecutive windows, within that walk's planned minutes.
- Outside windows, and for every resident at every sample, the resident must be talkable:
  - present;
  - not hidden for more than 12 minutes in a row (a privy visit is at most about 10);
  - within 2.4 m of a cell reachable from the square, on the town grid (P08 colliders, `townColliders`, radius 0.3).
- Source-schedule residents: within 0.75 m of their source stop, or walking between stops.
- Create in `playcanvas/tests/town-week.cjs`: `questPins`. It sets each life pin by a labelled fixture: Dorran `sq1:0`, Petch `mq1:0`, Fenn `lure:1`, Renn `mq4:0/1/2` and `wq1:0`. It does so at 06:00, mid-window, 23:59, 00:00 and 02:00. For each, the resident must:
  - reach the source stop within (route length ÷ 1.6 m per minute) + 5 minutes;
  - stay there for 60 minutes;
  - be found by the game's talk (`talkTo(id)` opens a dialogue carrying their name).

  For `mq4:1`, Renn must be at the gate at 20:00, 23:59, 00:00 and 03:59.

- [ ] **Step 1: Write the failing tests** in `tests/week.test.ts`:
  - `access: a resident 3 m off their stop inside a spot window is lost access`;
  - `access: bed and privy are not lost access` (asleep on the bed; hidden 8 minutes);
  - `access: 13 minutes hidden is lost access`;
  - `access: Vole's window is sampled at 23:59, 00:00 and 00:01`.

  Also write the in-game `questPins` fixture.
- [ ] **Step 2: Run them.**
  - **Expected:** the unit tests FAIL (`access` is not a function); `questPins` FAIL with the same message.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them, and the analyser on `week-61.json`.**
  - **Expected:** all pass; the table gains an access column with 0 lost minutes.
- [ ] **Step 5: Commit** `P12c: quest givers checked against the old windows, at the boundaries and across midnight`.

### Task 4: Interrupted days, each in its own denominator

**Files:**
- Modify: `playcanvas/tests/town-week.cjs`. Add four fixtures, each running a full plan day and saving its trace slice for the analyser:
  - `rainDay`: the first wet day for seed 61, found from `GS.today`. Expected: every moment indoors (`moments.wet`), the same meal, privy and wash minimums, and 02:00 beds.
  - `gateNight`: labelled, mq4 stage 1 then `gateStarted` at 20:00. Expected:
    - no outdoor moment;
    - shelter covers yesterday's plan after midnight;
    - Renn is at the gate 20:00–01:00 and Vole on duty;
    - everyone else is in bed at 02:00.
  - `pinnedDay`: Petch with `mq1:0` active (not unpinned). Expected: the source schedule all day, and the day counted under `pinned`, not `ordinary`.
  - `nightRole`: Vole across two shifts. Expected:
    - on duty at 02:00 (never in bed then);
    - his sleep, meals, privy and wash completed in his day;
    - his wash after his shift.
- Modify: `tests/week/coverage.ts` so it can take these slices and file them under `rain`, `gate` and `pinned`.

- [ ] **Step 1: Write the four fixtures. Run them.**
  - **Expected:** FAIL, with "unknown fixture slice kind" from the analyser until it accepts slices.
- [ ] **Step 2: Implement the slice input. Run again.**
  - **Expected:** PASS. A real failure here is a finding: fix it test-first.
- [ ] **Step 3: Commit** `P12d: rain, gate-night, pinned and night-role days, counted apart`.

### Task 5: Edge cases

**Files:**
- Modify: `playcanvas/tests/town-week.cjs`. Add five fixtures:
  - `occupiedStool`: a labelled reservation holds Bram's stool from breakfast start for 6 minutes. Expected:
    - he waits at the approach (phase `wait`), never counted as a stall;
    - he sits when it is freed;
    - exactly one meal completion.

    A second case holds it all block: one `occupied` miss and nothing held afterwards.
  - `occupiedBed`: the same for his bed at bedtime, 10 minutes. Expected: in bed and asleep by 02:00.
  - `refusedRoute`: a labelled door lock on the barracks door from 09:50 to 10:40 (Vole's walk home after his shift, to his privy and wash). Expected:
    - a `navFails` entry `no-route`;
    - no claim made while the door is locked;
    - Vole never inside a wall, and no stall over 10 s;
    - after unlocking he goes home and washes, and the missed blocks are logged with a reason.
  - `crowdQueue`: labelled, through the shared planner as in P10's `twoWayDoorway`. Four residents (Petch, Yara, Maren, Cael) get the same moment, `public.bench.w`, at the same minutes. Expected:
    - one sits at a time;
    - waiters stand at least 0.6 m apart and off the walking line, with no two waiters on the same point;
    - nobody counted as a stall;
    - at the block end, everyone leaves and nothing is held;
    - each logs either one `ok` or one `occupied`.
  - `bedEntryTalk`: P11's `talkDuringBedIn` already exists in `life-anim.cjs`; it is rerun in the matrix and cited, not duplicated. Cold-night washing is checked by the analyser on every trace (Task 2).
- If `crowdQueue` shows waiters on one point: add waiting slots in `src/render/life.ts`. A waiter claims the first free `queue:<spot>:<k>` key (k = 0..3) and stands `0.7 × (k + 1)` m back from the approach, along the approach's outward direction, snapped by `nearestFit`. It releases the key when it claims the spot or leaves.

- [ ] **Step 1: Write the fixtures. Run them.**
  - **Expected:** FAIL on the parts not yet supported (for example, `crowdQueue` waiters on one point).
- [ ] **Step 2: Fix what the failures show,** test-first where the code changes.
- [ ] **Step 3: Run the fixtures again.**
  - **Expected:** PASS.
- [ ] **Step 4: Commit** `P12e: occupied furniture, refused routes and crowd queues`.

### Task 6: Continuous against reload

**Files:**
- Modify: `playcanvas/tests/town-week.cjs`. Add `reloadCompare`, with three cases: T = 23:59, T = 00:00, and a mid-activity T taken from Bram's supper and from Vole's mid-shift privy.
  - **Page A** runs from T − 30 to T + 120 without a break.
  - **Page B** runs to T, saves, reloads, loads, and runs on to the same checkpoints: T + 1, T + 5, T + 30 and T + 120.
  - **For all 10 life residents, at each checkpoint:**
    - the same block kind and anchor;
    - from T + 5 on, the same phase, or `loop` against `enter` with the same spot;
    - posed positions within 0.3 m, and walking ones within 2 m (a walker is rebuilt on its route at the planned distance).
  - **For the 7 source residents:** within 0.5 m.
  - **Events:** no completion logged twice. A rebuilt block is not counted (the contract).
  - **Save:** the save text holds no key that was not in a save written before P12 (`Object.keys` of the parsed save equal to the P11 bundle's).

- [ ] **Step 1: Write the fixture. Run it.**
  - **Expected:** it passes or fails on real differences. Each difference is checked against P09 section 5, and either fixed or ruled as permitted, with the reason.
- [ ] **Step 2: Commit** `P12f: continuous and reloaded days compared at 23:59, midnight and mid-activity`.

### Task 7: Near and far leave randomness alone

**Files:**
- Modify: `playcanvas/tests/town-week.cjs`. Add `nearFarRng`, run on two deterministic pages with the same seed:
  - Both start from the P02 `gate` setup (labelled: mq0–mq3 done, mq4 stage 1, kit, 20:00 the same evening) with the bot on.
  - Page B calls `folkEye([500, 500])` first, so every resident is far for the whole fight.
  - Every game minute, both pages sample `gameplayRng.state`, player health, enemy count and each enemy's health. Each page also records `gateHeld` and the minute it happened.
  - **Expected:**
    - identical sequences and outcome;
    - every life resident's plans for days 2–9 deep-equal on the two pages;
    - the same set of `(id, kind, anchor, start)` completions.
- Note: P08 recorded that NPC positions reach state through the feed's `nearNpc` and the bot's `npc:` targets. If the sequences differ, find which consumer read a resident position, and record it. Never loosen the comparison.

- [ ] **Step 1: Write the fixture. Run it.**
  - **Expected:** PASS (no resident code draws `gameplayRng`; `grep -n gameplayRng src/render/npcs.ts src/render/life.ts` prints nothing).
- [ ] **Step 2: Commit** `P12g: near and far residents leave combat randomness and daily plans unchanged`.

### Task 8: Evidence and report

**Files:**
- Create: `playcanvas/audit/P12_SEVEN_DAYS.md`, with:
  - the acceptance table;
  - the coverage table by resident and day (both seeds), with the ordinary, rain, gate and pinned denominators;
  - the permitted exceptions with their reasons;
  - quest access;
  - edge cases and reload;
  - near/far;
  - the regression matrix;
  - known issues;
  - every ruling.
- Create: `playcanvas/audit/p12/coverage-61.md` and `coverage-<second seed>.md` (copies of the analyser output).
- Evidence: `/home/claude/evidence/p12/`.

- [ ] **Step 1: Record and analyse a second seed.** Pick one whose week includes a rain day, found from `GS.today`.
  - **Expected:** exit 0.
- [ ] **Step 2: Run the regression matrix on the final build:**
  - rules;
  - `test:routine`;
  - legal audit;
  - `life`, `town-life`, `life-anim` and `town-week`;
  - P02 fixtures, control, modes and planners;
  - suites (185);
  - real time;
  - Story matched campaigns (`RESEED=1`, seeds 101–104) on the P11 and P12 bundles.

  **Expected:** every count unchanged or higher, and 4/4 true endings.
- [ ] **Step 3: Write the report** from the analyser outputs and the logs. Write no number that is not in a log.
- [ ] **Step 4: Commit and push.** Commit `P12: seven-day town life, quest access and reload proof`, then run `git push origin playcanvas-port`.
