# P14 Hearing and Last-Known-Position Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> This session executes natively (superpowers:executing-plans): agents are started only when the owner asks.

**Goal:** Enemies perceive the player by sight and by bounded sound events only. A hidden player is never followed along their live path: an enemy goes to where it last saw or heard them, searches briefly, and goes back to its idle. A visible and audible tell comes before aggression.

**Architecture:**
- **Pure rules in `src/sim/senses.ts`:**
  - `SoundBus`: sound events with a stable id, emitter, kind, position, sim time, radius and expiry. A uniform spatial hash of listeners is rebuilt once per sense pass. Each listener processes each event id at most once.
  - Hearing: within the kind's radius; the radius is halved when the line crosses a wall taller than 1.5 m (an explicit, simple first rule, not occlusion modelling).
  - Search points come from a stream derived from the enemy's id and the search's start tick, never from `gameplayRng` or `Math.random`.
- **`src/render/enemies.ts`:**
  - **New states:** `alert` (the tell), `investigate` (walking to a heard point) and `search` (looking round the last-known point).
  - **The sense pass** runs at `ENEMY_SENSE_HZ` (5) for the whole list. Line of sight keeps its own 0.20–0.25 s cadence.
  - **The chase** keeps `lastSeen`, updated only while the enemy has sight. Out of sight it walks (by the P13 agent) to `lastSeen`, not to the player.
- **Who it applies to.** Kinds in `balance.ts` `ENEMY_SENSE_KINDS` (empty until the matched encounters in Task 4) and per-kind capabilities: who hears, who leaves its post to investigate. Gate attackers and boss summons keep the source chase (rulings below). Every other enemy behaves exactly as P13.
- **`src/main.ts`** emits the player's sounds: a gunshot on each shot, running and walking footsteps at `SOUND_STEP_S` intervals.

**Tech Stack:** TypeScript, three 0.170 via the PlayCanvas bridge, tsx unit tests, the node `EnemyManager` harness (P13), and the deterministic Playwright pages (`det.cjs`).

**Spec:**
- `/home/claude/pkg/Wards_of_Millbrook_Implementation_Prompts_v1.md` P14, with the Common Implementation Contract;
- the guide, section 8 (enemy awareness, the sound event fields, U2 radii) and section 10 (bounded ticks, matched-encounter measures);
- `playcanvas/audit/P13_ENEMIES.md` (states, leash, return quirk).

## Global Constraints

- "Add bounded sound events and perception at a few Hz. Starting proposed radii from U2: gunshot 30 m, running 8 m, walking 3 m. Put tunables in balance.ts and retain existing five-Hz line-of-sight cadence unless a measured change is separately justified."
- "Sound records position/time/type/emitter/event ID and expires; use spatial queries and deduplicate processing. Hearing creates an investigation point, not an omniscient live player target. Sight alone updates last-seen coordinates while line of sight is valid. On losing contact, permitted species investigate/search briefly and return if no fresh evidence arrives."
- "Provide an audible/visible alert tell before aggression. Specify walls' initial hearing treatment explicitly rather than implying sophisticated occlusion exists. Do not combine this change with damage tuning, new spawns or a GOAP rewrite."
- "Acceptance: at-radius and beyond-radius fixtures, multiple-listener events, expiry, duplicate sounds and movement behind cover all pass; enemies cannot follow the hidden player's exact live path; no per-frame all-pairs search; matched encounters and bot ending runs expose any effective-difficulty change."
- **From the guide (section 8):** sound events carry a "stable event ID, emitter, position, kind, simulation time, radius and optional faction … Sensory updates remain a few times per second; movement and attack telegraphs continue smoothly between updates."
- **From the Contract:**
  - tunables in `balance.ts`;
  - pure simulation rules;
  - deterministic derived streams (no `gameplayRng` draws added);
  - no new save fields, no stat changes, no dependency upgrades;
  - labelled test hooks only.
- **Commits** end with:
  - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  - `Claude-Session: https://claude.ai/code/session_012786kpwSVidsBXQ9FyQrmQ`
- **Never commit** `node_modules/.package-lock.json` or the temporary P08 dump (playcanvas/audit/p08/grids.json).
- **Push** `playcanvas-port` only.

## Review Focus

1. **The gate defence.** Gate attackers that lose the player must not wander off and stall the wave forever. Ruling: the `gate` tag keeps the source chase. Test: Task 2 `gate attackers keep chasing a hidden player (wave cannot stall)`.
2. **A search that ends** must not heal the enemy. The source `return` heals 20 in one tick, so losing it would become a heal exploit. Test: Task 2 `a search that finds nothing goes idle without healing`.
3. **Sounds are emitted every tick while walking:** the bus must not grow without bound. Test: Task 1 `expired events are dropped and the bus never holds more than SOUND_MAX_EVENTS`.
4. **A save and load mid-search:** nothing is saved; enemies come back as the game spawns them. Test: Task 3 `reloadMidSearch` (the save's keys are unchanged).
5. **Bot regressions.** The bot treats `windup` and `strike` as threats and `chase` as combat. The new states must not leave it sleeping beside a searching enemy: `alert`, `investigate` and `search` count as not idle in the "enemies on you" rest check, which already tests `state !== 'idle' && !== 'return'`. Test: Task 3 `restBlockedWhileSearched`.

---

### Task 1: Sound bus, hearing and search points (pure)

**Files:**
- Create: `src/sim/senses.ts`, `tests/senses.test.ts`.
- Modify: `src/sim/balance.ts`; `src/sim/enemynav.ts` (caps gain `hears`, `investigates`); `package.json` (`test:enemies` also runs `tests/senses.test.ts`).

**Interfaces:**
- Produces:
  - `export type SoundKind = 'gunshot' | 'run' | 'walk'`;
  - `export interface SoundEvent { id: number; kind: SoundKind; emitter: string; x: number; z: number; t: number; radius: number }`;
  - `class SoundBus`:
    - `emit(kind, emitter, x, z, t): SoundEvent` (ids increase from 1);
    - `expire(now): void` (drops events older than `SOUND_TTL_S`; never keeps more than `SOUND_MAX_EVENTS`, oldest dropped first);
    - `hear(listeners: { id: number; x: number; z: number }[], now, blocked: (ax, az, bx, bz) => boolean): Map<number, SoundEvent>`. It gives each listener the loudest new event it heard: the latest by time, ties by the higher id. Each (listener, event) pair counts once ever. Listeners are found through a spatial hash of cell `SOUND_CELL_M`, so the work is listeners + events × the cells in range, never listeners × events. It counts `checks` for tests.
  - `heardRadius(e: SoundEvent, wallBetween: boolean) = wallBetween ? e.radius * SOUND_WALL_FACTOR : e.radius`;
  - `searchPoint(enemyId: number, startTick: number, k: number, centre: [number, number]): [number, number]`. It is deterministic, drawing from `mulberry32(hashString(`search:${enemyId}:${startTick}:${k}`))`, at a distance of `SEARCH_RADIUS_M` × (0.4..1).
- **Tunables** (`balance.ts`):
  - `SOUND_RADIUS = { gunshot: 30, run: 8, walk: 3 }`, `SOUND_TTL_S = 1.0`, `SOUND_MAX_EVENTS = 64`, `SOUND_CELL_M = 16`, `SOUND_WALL_FACTOR = 0.5`, `SOUND_WALL_H = 1.5`, `SOUND_STEP_S = 0.5`;
  - `ENEMY_SENSE_HZ = 5`;
  - `ENEMY_ALERT_S = 0.4`;
  - `SEARCH_S = 8`, `SEARCH_RADIUS_M = 4`, `SEARCH_POINTS = 3`, `LASTSEEN_REACHED_M = 1.5`;
  - `ENEMY_SENSE_KINDS: readonly EnemyKind[] = []`.
- **Caps:**
  - `hears: true` for every kind;
  - `investigates: false` for the drowned, hollows and wights, which "stand where they are until something living comes near" (`enemies.ts`). They turn toward a sound, with the tell, but do not leave their post. Every other kind is `true`.

- [ ] **Step 1: Write the failing tests** (`tests/senses.test.ts`):
  - `a gunshot is heard at 29.9 m and not at 30.1 m; running at 7.9/8.1; walking at 2.9/3.1`;
  - `a wall taller than SOUND_WALL_H on the line halves the radius (gunshot heard at 14.9 m behind a wall, not at 15.1 m)`;
  - `one event reaches every listener in range and none outside (5 in, 2 out)`;
  - `an event is processed once per listener: a second hear() pass returns nothing new`;
  - `two events in one pass: each listener gets the latest`;
  - `an event older than SOUND_TTL_S is never heard, even by a listener that arrives later`;
  - `expired events are dropped and the bus never holds more than SOUND_MAX_EVENTS`;
  - `no all-pairs search: 200 listeners spread over 1 km and 10 events check far fewer than 2000 pairs`;
  - `search points are deterministic, within SEARCH_RADIUS_M, and draw neither Math.random nor gameplayRng`;
  - `caps: every kind hears; only the drowned, hollows and wights do not investigate`.
- [ ] **Step 2: Run** `npx tsx tests/senses.test.ts`. **Expected:** FAIL, module not found.
- [ ] **Step 3: Implement** `src/sim/senses.ts`, the tunables, and the caps fields.
- [ ] **Step 4: Run** `npm run -s test:enemies`. **Expected:** PASS.
- [ ] **Step 5: Commit** `P14a: sound events, hearing and search points`.

### Task 2: Enemies sense, keep a last-known position and search (switch off by default)

**Files:**
- Modify: `src/render/enemies.ts`, `tests/enemies.test.ts`.

**Interfaces:**
- Consumes: `SoundBus`, `searchPoint`, `ENEMY_CAPS.hears/investigates` (Task 1); `NavAgent` (P13).
- Produces:
  - `EnemyManager.sounds: SoundBus | null`;
  - `EnemyManager.sense: { kinds: Set<EnemyKind> } | null`;
  - `EnemyManager.wallBetween: (ax, az, bx, bz) => boolean`, by default `rayBoxes` over colliders taller than `SOUND_WALL_H` at y 1.0;
  - `Enemy.lastSeen: THREE.Vector3 | null`, `Enemy.heard: THREE.Vector3 | null`, `Enemy.searchT0`, `Enemy.searchK`;
  - `AIState` gains `'alert' | 'investigate' | 'search'`;
  - `Enemy.tell: 'alert' | 'heard' | null` (read by the renderer for the mark over the head).
- **Rules for a sense kind** (`ENEMY_SENSE_KINDS`; tag not `gate` and not ending `_call`):
  - **Sight from idle, investigate or search:** `alert` for `ENEMY_ALERT_S`, facing the player, with the kind's existing growl, shout or hiss (moved from the chase start to the alert start). Then `chase`. Sight from `return` chases as before.
  - **In chase:**
    - With sight, `lastSeen` is the player's position.
    - Without sight, the goal is `lastSeen`, or the newest heard point when that is newer; it is walked by the agent at full speed.
    - Within `LASTSEEN_REACHED_M` of the goal without sight: `search`.
    - Melee wind-up still needs the player within reach, as in the source.
  - **A heard sound** in `idle`, `search` or `investigate`:
    - a kind that investigates: `investigate` toward the event's point at 0.6 × speed (with the tell `heard` and a quieter hiss);
    - a kind that does not: it turns to face the point and stays.
    - In `chase` without sight, a newer heard point replaces the goal.
  - **`search`:** visits `SEARCH_POINTS` points from `searchPoint` around the centre at 0.5 × speed, for at most `SEARCH_S`. Then `idle`, where it stands, with **no heal**; the existing idle wander takes it home.
  - **The leash** (48 m) applies in `investigate` and `search` exactly as in `chase`.
  - **The sense pass** runs once every 1/`ENEMY_SENSE_HZ` s for the whole list (`sounds.expire`, `sounds.hear`), never per enemy per frame.
- Kinds not in the list, gate attackers and summons behave exactly as P13 (the node identity test pins it).

- [ ] **Step 1: Write the failing node fixtures** (append to `tests/enemies.test.ts`):
  - `a hidden player is not followed: the hound goes to the corner where it last saw them, searches, and goes idle without reaching the player who walked on`. The player walks behind an L-wall along a path the hound never reaches. Assert every hound position stays at least 3 m from the player's live path after contact is lost. Also assert the source (sense off) does reach the player, as RED evidence of omniscience.
  - `a gunshot 25 m away sends an idle raider to the shot's point, not to the player`. The player fires and then moves 10 m quietly; the raider's investigate goal equals the shot's position.
  - `beyond radius: a gunshot at 31 m leaves an idle raider idle`.
  - `a search that finds nothing goes idle without healing` (hp before = hp after).
  - `a tell comes before aggression: alert lasts ENEMY_ALERT_S between sight and chase, and no wind-up happens in it`.
  - `posts: a hollow hears a shot, turns to it, and does not move`.
  - `gate attackers keep chasing a hidden player (wave cannot stall)`.
  - `sense off: every kind identical to P13 in the open field and the L-wall fixture`.
  - `the sense pass runs at ENEMY_SENSE_HZ, not per frame` (hear() is called 5 times in 1 s of ticks).
- [ ] **Step 2: Run** `npx tsx tests/enemies.test.ts`. **Expected:** the new tests FAIL; the RED-evidence assertions pass.
- [ ] **Step 3: Implement** in `src/render/enemies.ts`, plus the mark over the head: a small sprite, `!` for alert and `?` for heard or search, made only when `document` exists.
- [ ] **Step 4: Run** `npm run -s test:enemies`, `npx tsc --noEmit`, `npm run -s test:sim`. **Expected:** PASS; rules 111.
- [ ] **Step 5: Commit** `P14b: last-known position, investigation, search and the alert tell (switch off by default)`.

### Task 3: The player's sounds, and in-game fixtures

**Files:**
- Modify: `src/main.ts` (a `SoundBus` on the enemy manager; a gunshot in `fire()`; run and walk footsteps every `SOUND_STEP_S` while moving; the labelled hooks `__game.enemySense(kinds | null)` and `__game.sounds`).
- Create: `playcanvas/tests/enemy-sense.cjs`.

- [ ] **Step 1: Write the fixtures:**
  - `shotHeard` (town: a hound 25 m off investigates the shot's point);
  - `walkQuiet` (walking behind the smithy at 5 m: not heard);
  - `runHeard` (running at 6 m: heard);
  - `behindCover` (the player seen, then hiding behind the smithy and walking away: the hound searches the corner and goes idle; it never reaches the player);
  - `manyListeners` (one shot, 6 hounds in range, 2 out);
  - `restBlockedWhileSearched`;
  - `reloadMidSearch`;
  - `costPerPass` (real ms of a sense pass with 40 enemies).
- [ ] **Step 2: Run** `node playcanvas/tests/enemy-sense.cjs`. **Expected:** FAIL before the main wiring.
- [ ] **Step 3: Wire main.ts; run again.** **Expected:** PASS. P13's `enemy-nav.cjs` still passes.
- [ ] **Step 4: Commit** `P14c: the player's gunshots and footsteps are heard`.

### Task 4: Matched encounters and the switch

- [ ] **Step 1: Add `matchedSense` to `enemy-sense.cjs`.** For each kind, use P13's matched pairs, with senses off and on (navigation on as shipped), in two scripts:
  - (a) the player in the open, firing;
  - (b) the player hides behind cover after first contact and waits 60 s.

  Record damage dealt, time to kill, shots, windups, and how long the enemy was in contact.
- [ ] **Step 2: Rule `ENEMY_SENSE_KINDS` from the numbers.** The threshold is set from the measured spread and ledgered, and a test pins the list.
- [ ] **Step 3: Run** P02 `fixtures.cjs`, `run-suites.cjs` and the Story campaigns `trace.cjs` 101–104 (RESEED) on the candidate bundle. If a kind breaks a suite or an ending, it stays off, as P13 did with the drowned.
- [ ] **Step 4: Commit** `P14d: matched encounters; senses on for <the kinds>`.

### Task 5: Matrix, report, push

- [ ] **Step 1: Build the final bundle** and copy it to `/home/claude/port/baseline/p14-game.js`.
- [ ] **Step 2: Run the full matrix** (P13's, plus `enemy-sense.cjs`) and the Story campaigns, P13 against P14.
- [ ] **Step 3: Write `playcanvas/audit/P14_SENSES.md`** from the logs only.
- [ ] **Step 4: Self-review**, with fixes test-first.
- [ ] **Step 5: Commit and push.**
