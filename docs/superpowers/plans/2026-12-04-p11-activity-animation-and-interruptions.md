# P11 Activity Animation and Interruptions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> This session executes natively (superpowers:executing-plans): agents are started only when the owner asks.

**Goal:** Give the ten approved residents believable sequences for each daily activity, and let conversation interrupt them safely:
- bed in and out with turnovers, seated spoon meals, the privy behind a closed door, washing with sleeves rolled;
- bench naps and neighbour chats;
- conversation that interrupts only at safe boundaries and then resumes;
- quiet, bounded sound cues.

**Architecture:**
- Poses stay pure functions of time in `rig.ts`; new clips only, existing clips untouched.
- A new pure module `src/render/acts.ts` describes each activity as a chain of timed steps: a pose, a root path and the events at each step's ends. The driver plays the chain on entry and exit.
- Talking is an overlay state in the driver, started at the next safe boundary.
- Bench naps and neighbour chats are optional moments chosen with the daily seed. A town-level pass pairs neighbours whose moments overlap.
- Sound cues go through a small throttled dispatcher.

**Tech Stack:** TypeScript, three 0.170 via the PlayCanvas bridge, tsx unit tests, the Playwright deterministic harness.

**Spec:**
- `/home/claude/pkg/Wards_of_Millbrook_Implementation_Prompts_v1.md` P11;
- the guide, section 6: activity states, optional moments, and the animation and sound contract table;
- the P10 report, `playcanvas/audit/P10_TOWN_HOMES.md`.

## Global Constraints

- "Reuse existing poses and hand-set joint angles. Blend over the documented 0.3 seconds; bed entry is about two seconds and sleeve roll about one second."
- "Attach props through verified hand/seat anchors; clear them on cancellation. Keep characters clothed, baths screened and privy loops behind closed doors."
- "Add quiet, bounded local synthesized cues and avoid triggering the same cue each render frame." Snoring is heard within 4 m (U2). No new audio or animation downloads.
- "Preserve existing work poses and player animation." Every existing clip returns exactly what it returned at `fedbe1f`; the player's `sleep` station pose is unchanged.
- "Conversation may interrupt only at defined safe boundaries, then resume or select a valid next activity."
- "Pair chat reservations atomically, with bounded duration and release on either participant's interruption." "Do not let one popular NPC block the rest of the village in a chat queue."
- "Gate sleepy trading behind the owner's accepted policy": the D17 default is talkable in bed, which the owner has not confirmed. It becomes `B.LIFE_SLEEPY_TRADE = true`, readable at runtime.
- "Separate pose blending from event completion so a dropped frame does not duplicate a meal or lock a reservation."
- No new save fields (save key `wards-of-millbrook-save-v1`); transient interruption history resets on reload (D12).
- No new dialogue, quests, deaths or economy. Simulation code stays pure, and tunables go in `balance.ts`.
- Local commits only, with the session attribution lines. Nothing is published or pushed.

## Review Focus

1. **The player talks to a resident in the middle of getting into or out of bed.** The transition finishes first, then the resident responds; nothing snaps. Test: Task 4, `talkDuringBedIn`.
2. **A reload or clock jump in the middle of a sequence** (half into bed; in the privy with its door shut). After the rebuild the door, cover, robe, props and hidden state all agree with the activity, and nobody is visible behind a shut privy door. Test: Task 3, `reloadMidSequence`.
3. **A block ends while its entry is still playing** (a late arrival). The exit starts from the current pose without a snap, and the activity is not logged as done twice. Test: Task 3, `lateArrival`.
4. **A chat partner never comes** (pinned by a quest, talking to the player, or late). The other resident waits a bounded time, then has their own moment; nothing is held after that. Test: Task 5, `chatPartnerAbsent`.
5. **Talking to the same resident twice in quick succession.** The talk timers do not stack and no completion event is duplicated. Test: Task 4, `talkTwice`.

---

### Task 1: New clips in the rig, existing clips unchanged

**Files:**
- Modify: `src/render/rig.ts`
  - Add `ClipName`s: `'lie' | 'lieSide' | 'spoon' | 'sleeves' | 'dryHands' | 'nap' | 'chat' | 'listen'`.
  - Export `blendPose(a: Pose, b: Pose, k: number): Pose` (per-joint linear blend over the union of joints; a missing joint counts as `[0, 0, 0]`; `hy`, `hx` and `hz` blend too).
  - Export `layerSeated(arms: Pose, t: number): Pose`: sit legs and hips with the arms and head from `arms`.
  - `Humanoid.robe: THREE.Mesh | null`: the robe skirt, kept unbaked so it can hide while lying.
- Create: `tests/rig.test.ts` and `tests/fixtures/clips-p10.json`, the existing clips' outputs recorded at `fedbe1f`. Add the test to `npm run test:routine`.

- [ ] **Step 1:** Record the fixture: every existing `ClipName` at t = 0, 0.13, 0.5, 1.1, 2.7 and 6.0 s, with v = 0 and v = 2.
- [ ] **Step 2: Write the failing tests:**
  - `every existing clip is unchanged`: deep-equal to the fixture.
  - `new clips are smooth`: each new clip sampled at 60 Hz over 0–8 s; no joint moves more than 0.12 rad between samples.
  - `lie and lieSide keep the body on the bed`: `hips[0]` is π/2, `hy` lies in −0.5..−0.45, and the arms sit within 0.35 rad of the body (no raised forearm).
  - `blendPose ends exactly at its inputs`: k = 0 gives a, k = 1 gives b.
  - `the robe mesh is found on a robed character and absent otherwise`.
- [ ] **Step 3:** Run `npx tsx tests/rig.test.ts`; it should FAIL.
- [ ] **Step 4:** Implement. `lie` is on the back, hands resting on the belly, breathing. `lieSide` is the turned variant (hips z-rotation, knees bent). `spoon` is a seated bowl-to-mouth loop. `sleeves` is a 1 s roll, left sleeve then right. `dryHands` is a 0.8 s rub. `nap` is seated, with the head dropping slowly and a start every 12 s. `chat` and `listen` alternate the talk gestures with a nodding listen.
- [ ] **Step 5:** Run `npm run test:routine`: all pass. Mutation: change one existing clip's constant, and `unchanged` must fail; restore.
- [ ] **Step 6: Commit** `P11a: resident clips (lie, turnover, spoon, sleeves, nap, chat) with existing clips pinned`.

### Task 2: Activity sequences as data

**Files:**
- Create: `src/render/acts.ts` (pure; imports the rig's pose functions only).
- Create: `tests/acts.test.ts`, added to `test:routine`.

**Interfaces (produced):**
- `type ActKind = 'bed' | 'seat' | 'privy' | 'wash' | 'nap' | 'stand'`
- `interface Place { x: number; z: number; y: number; yaw: number }`
- `interface Step { name: string; dur: number; pose: (t: number) => Pose; from: Place; to: Place; walk?: boolean; start?: ActEvent[]; end?: ActEvent[] }`
- `type ActEvent = 'cover' | 'uncover' | 'robeOff' | 'robeOn' | 'doorShut' | 'doorOpen' | 'hide' | 'show' | 'creak' | 'latch' | 'splash' | 'prop' | 'unprop'`
- `interface ActGeom { spot: Place; approach: [number, number]; edge?: Place; door?: [number, number] }`
- `actOf(clip: string, onBed: boolean, hidden: boolean): ActKind`
- `enterSteps(kind: ActKind, g: ActGeom, loopClip: ClipName): Step[]` and `exitSteps(kind: ActKind, g: ActGeom, loopClip: ClipName): Step[]`
- `loopPose(kind: ActKind, clip: ClipName, t: number, seed: number): Pose`. The bed loop turns over every 60–120 s and lies on its side for 20–40 s, from a hash of the seed and t.
- `bedEdge(spot: Place, approach: [number, number], bed: { minX: number; maxX: number; minZ: number; maxZ: number }): Place`: sitting on the mattress edge nearest the approach, facing it, with y 0.15.

**Sequences (durations in seconds):**

| Activity | Enter | Exit |
| --- | --- | --- |
| Bed | turn 0.3, sit down on the edge 0.5 (creak), swing up 0.9 (robeOff at start, cover at end), settle 0.3. Total 2.0 | sit up 0.9 (uncover at start), stretch seated 0.6, stand 0.5 (robeOn). Total 2.0 |
| Stool or bench seat | sit down 0.5 (creak) | stand 0.5 |
| Privy | walk in at 1.2 m/s, close 0.5 (doorShut, then hide at end) | open 0.4 (show and doorOpen at start), walk out |
| Basin | step in 0.3, sleeves 1.0 (splash at end) | dry hands 0.8, step out 0.3 |
| Nap | as a seat | wake 0.6, then as a seat |

Every other blend is the documented 0.3 s.

- [ ] **Step 1: Write the failing tests:**
  - `chains are continuous`: for every kind, where one step meets the next, positions agree within 1e-6 and every joint within 0.06 rad (pose at the end of step i against the start of step i+1, and against the loop pose at t = 0).
  - `bed entry takes 2.0 s and sleeve rolling 1.0 s`.
  - `the privy is hidden only between doorShut and doorOpen`: walking the events in order, `hide` comes after `doorShut` and `show` before `doorOpen`.
  - `every enter/exit pair returns to the approach standing`: exit ends at the approach with y 0.
  - `turnovers are sparse`: over 10 minutes of loop time, between 5 and 10 turnovers.
- [ ] **Step 2:** Run and verify they FAIL. **Step 3:** Implement. **Step 4:** Run: all pass. Mutation: drop the creak/turn step, and continuity must fail.
- [ ] **Step 5: Commit** `P11a: activity sequences as data (bed, seat, privy, basin, nap)`.

### Task 3: The driver plays sequences; props, covers, completion once

**Files:**
- Modify: `src/render/life.ts`. Phases become `travel | wait | enter | loop | exit`.
  - Enter and exit play the step chains.
  - Events drive the privy door, `t.hidden`, bed covers, `h.robe.visible`, props (a spoon for a seated meal, a mug for a seated drink) and cues through `env.cue`.
  - The completion event is logged once per block, when entry finishes (`this.done`).
  - The exit starts from the pose being shown (the first exit step blends from the current pose).
  - Props and covers are cleared on every begin, rebuild and talk.
  - `rebuild` puts the end state of the entry straight on: cover, robe, door and hidden state.
- Modify: `src/render/homes.ts`. `HomeRefs.covers: Record<string, THREE.Object3D>` gives each bed a raised blanket that hides the body from chest to feet; the flat blanket hides while the cover is shown. The bakery gets one too.
- Modify: `src/render/rig.ts`: the robe reference (Task 1).
- Modify: `src/main.ts`: `env.cue` (dispatcher from Task 6; a no-op until then) and `env.covers`.
- Create: `playcanvas/tests/life-anim.cjs`, with frame-level sampling at 60 Hz through `g.step(1/60)`.

- [ ] **Step 1: Write the failing fixtures:**
  - `bedSequence`: Bram goes to bed. Over the 2.0 s entry the root moves less than 0.12 m between frames and the cover appears only at the end; at waking, the exit returns him to the approach standing.
  - `privyConcealed`: on every frame of a privy visit, either the door is open and he is visible, or it is shut and he is hidden.
  - `washSequence`: sleeves for about 1 s, then the wash loop, then drying.
  - `spoonMeal`: the spoon is in the hand only during a seated meal's loop, and is gone after the meal and after an interruption.
  - `noDuplicateEvents`: a full day for all ten, at most one ok event per block.
  - `reloadMidSequence` (Review Focus 2).
  - `lateArrival` (Review Focus 3): a labelled clock jump starts a meal block one minute before it ends.
  - `reservationsAudit`: after a reload, a failure and an interruption, every held reservation belongs to a resident's current spot, a doorway being crossed or a current chat.
- [ ] **Step 2:** Build, run, FAIL. **Step 3:** Implement. **Step 4:** Run `life-anim.cjs`, `town-life.cjs` and `life.cjs`: all pass.
- [ ] **Step 5: Commit** `P11b: residents play their activity sequences; covers, props and one completion per block`.

### Task 4: Conversation interrupts at safe boundaries

**Files:**
- Modify: `src/render/life.ts`. A talk state starts when `t.talkT` rises.
  - **Walking:** hold in place, release a doorway claim, face the player, then resume the route.
  - **In a seat or on a bench:** keep sitting, with the arms talking (`layerSeated`); a napper wakes first.
  - **In bed:** sit up (the bed exit's first step), talk sitting on the edge, then lie back if the sleep block continues, otherwise go on with the exit.
  - **At the basin:** stand at the basin talking, then go on washing.
  - **During any enter or exit step:** finish the step first.
  - **Afterwards:** resume the activity if its block is still current (no new completion event), otherwise begin the new block.
- Modify: `src/sim/balance.ts`: `LIFE_SLEEPY_TRADE = true` (D17 default, not yet confirmed by the owner).
- Modify: `src/main.ts`: `lifePolicy = { sleepyTrade: B.LIFE_SLEEPY_TRADE }` exposed as `__game.lifePolicy`. `nearestFolk` skips a resident asleep in bed when the policy is off.
- Test: `playcanvas/tests/life-anim.cjs`

- [ ] **Step 1: Write the failing fixtures:**
  - `talkWalking`: stops within 0.3 s, faces the player, resumes and arrives, with one completion.
  - `talkAsleep`: sits up, talks on the edge, lies back, still one sleep completion.
  - `talkSeated`: stays seated.
  - `talkDuringBedIn` (Review Focus 1).
  - `talkTwice` (Review Focus 5).
  - `sleepyTradeOff`: with the policy off (labelled), a sleeping resident is not offered for talk and an awake one is.
- [ ] **Step 2:** Build, run, FAIL. **Step 3:** Implement. **Step 4:** Run all three in-game fixture sets: all pass.
- [ ] **Step 5: Commit** `P11c: conversation interrupts at safe boundaries and resumes; sleepy trading behind a policy`.

### Task 5: Bench naps and neighbour chats

**Files:**
- Modify: `src/sim/residents.ts`:
  - `moments.extra?: string[]`: role-compatible dry moments, chosen with `lifeRand(seed, day, id, 'moment')`. Bram has none, so his plans stay unchanged.
  - `NEIGHBOURS: [string, string][]`: households whose doors are within 25 m of each other, measured in a test.
- Modify: `src/sim/routine.ts`: `townPlans(rs: ResidentRoutine[], seed: number, day: number, cond: LifeCond): Record<string, LifeBlock[]>`.
  - Pairs neighbours whose dry moments overlap by `LIFE_CHAT_MIN = 10` minutes or more, with chance `LIFE_CHAT_CHANCE = 0.5`, in seeded order, each resident in one pair at most.
  - The chat is capped at `LIFE_CHAT_MAX = 20` minutes, with anchor `chat:<a>+<b>` (ids sorted).
  - The rest of each moment becomes home rest; it merges when shorter than 5 minutes.
- Modify: `src/render/town-homes.ts`: `PUBLIC_SPOTS`, two seats on the bench at (3, −8).
- Modify: `src/render/life.ts`:
  - Drivers take their plans from a shared town planner.
  - A chat anchor resolves to two standing places 1.2 m apart on the line between the two doors, facing each other.
  - Both residents are claimed atomically (`Reservations.claimAll(keys, who, now, until)`) only when both have arrived; the one who arrives first waits there.
  - A partner absent after `LIFE_CHAT_WAIT = 5` minutes, or the claim breaking (talk or pin), sends the other to their own doorstep moment.
  - The chat ends with a wave.
- Modify: `src/sim/reserve.ts`: `claimAll` (all or none).
- Tests: `tests/routine.test.ts`, `tests/reserve.test.ts`, `playcanvas/tests/life-anim.cjs`.

- [ ] **Step 1: Write the failing tests:**
  - **Pure:**
    - `chats are symmetric and bounded`: both residents have the same anchor and times; at most 20 minutes; one pair per resident.
    - `every resident still keeps the daily invariants under townPlans`.
    - `Bram's townPlans day equals his planDay day when he is not paired`.
    - `claimAll is all or none`.
  - **In game:**
    - `benchNap`: a napper sits, nods, wakes and stands, with no clipping into the bench (root over the seat, y fixed).
    - `neighbourChat`: on a seeded day with a pair, both face each other within 15°, alternate chat and listen, wave, and go home; reservations are released.
    - `chatPartnerAbsent` (Review Focus 4).
    - `chatInterrupted`: talking to one releases both.
- [ ] **Step 2:** Run, FAIL. **Step 3:** Implement. **Step 4:** Run all: pass. **Step 5: Commit** `P11d: bench naps and neighbour chats, paired atomically and bounded`.

### Task 6: Quiet, bounded sound cues

**Files:**
- Create: `src/render/cues.ts` (pure): `class CueGate { constructor(maxPerSecond: number); allow(id: string, now: number): boolean }`. Each id plays once; at most `maxPerSecond` plays in any second; ids are remembered for 120 s.
- Modify: `src/render/audio.ts`: `snore(vol)`, `splash(vol)`, `creak(vol)`, `latch(vol)`, `clink(vol)`, each with peak ≤ 0.08 × vol.
- Modify: `src/main.ts`: `env.cue(kind, x, z, id)` plays only within `LIFE_CUE_RADIUS` (snore 4 m, others 6 m), at volume falling with distance, through a `CueGate(4)`. Snore ids are `snore:<id>:<floor(loopTime / period)>` with a seeded 3.5–5 s period.
- Tests: `tests/cues.test.ts`; in game, `cueRate`: beside a sleeper for 60 s, 12–18 snores, none from 5 m away, and no cue id twice.

- [ ] Steps as above (failing tests, implement, run, commit `P11e: quiet local cues for sleep, basin, stool, privy latch and spoon`).

### Task 7: Evidence, regressions and report

- [ ] **Step 1: Shots** (`playcanvas/tests/act-shots.cjs`): seven sequences as frame strips (bed in, bed out, spoon meal, privy, wash, bench nap, neighbour chat), plus day and night interiors. Look at every one before writing about it.
- [ ] **Step 2: The regression matrix** (`/home/claude/evidence/p11/run-rest.sh`, adding `life-anim.cjs`):
  - rules, unit, audit, life, town-life and life-anim;
  - fixtures, control, modes, planners and suites (the player and combat animation are covered by suites and control);
  - real-time;
  - Story matched campaigns to the end on the P10 and P11 bundles.
- [ ] **Step 3: Report** `playcanvas/audit/P11_ACTIVITIES.md`:
  - an acceptance table;
  - the sequence table with timings;
  - interruption rules;
  - policy gates;
  - changes to existing behaviour;
  - regressions;
  - known issues.
- [ ] **Step 4: Commit** `P11: activity animation and interruptions, evidence and report`.
