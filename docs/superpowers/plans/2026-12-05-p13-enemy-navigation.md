# P13 Enemy Capabilities and Numeric Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> This session executes natively (superpowers:executing-plans): agents are started only when the owner asks.

**Goal:** Audit every real enemy kind (stats, attacks, sight, reach, resistances, spawn and reset rules, states) and give walking enemies the game's numeric navigation, so that none grinds on a wall, with capability filters, bounded route work, staged recovery with reason codes, and unchanged combat numbers.

**Architecture:**
- **Pure rules in `src/sim/enemynav.ts`:**
  - a capability table per `EnemyKind` (radius, movement, doors, stairs, terrain, navigated or not);
  - `AreaMaps`: one walk grid per encounter area and radius, built lazily from the world's colliders, with home doorways blocked for enemies, an LRU cap and a topology version;
  - `RouteQueue`: route searches per tick within a fixed budget, in a fixed order;
  - `NavAgent`: per-enemy steering, which goes direct when the line is clear, follows a route otherwise, waits on purpose when the target is unreachable, and on no progress replans, backs off, then gives up with a reason code.
- **`src/sim/nav.ts` gains three things:** an expansion cap on A*, connected-component labels (an unreachable target is answered without a search), and scratch buffers shared by grid size.
- **`src/render/enemies.ts`** asks the agent for its movement direction only where it walks toward a target: the melee and boar approach, ranged and wisp approach without line of sight, and the walk home. Everything else is untouched: windup, strike, recover, hit, circling, strafing, charging and idle wander.
- **The switch:** navigation is on only for the kinds listed in `balance.ts` `ENEMY_NAV_KINDS`. It ships empty until matched encounters (Task 6) justify turning it on.

**Tech Stack:** TypeScript, three 0.170 via the PlayCanvas bridge, tsx unit tests, a node harness that drives the real `EnemyManager` over synthetic colliders, and the Playwright deterministic harness (`det.cjs`).

**Spec:**
- `/home/claude/pkg/Wards_of_Millbrook_Implementation_Prompts_v1.md` P13, and its Common Implementation Contract;
- the guide (`Wards_of_Millbrook_Research_Development_Guide_v1.md`): section 7 (navigation, doors, recovery, acceptance fixtures), section 8 (enemy awareness; D13) and section 10 (bounded ticks, shared area data);
- `docs/gdd/enemies.md`, `docs/gdd/bosses.md`;
- `P10_TOWN_HOMES.md` (the navigation service).

## Global Constraints

- "Inventory the real 18 enemy kind IDs, stats, attacks, sight/reach, resistances, spawn/reset rules and existing state transitions." Ruling, pending Task 1's evidence: the source has 14 `EnemyKind` ids plus 5 external bosses (Patriarch, Cinder Wraith, Warden Engine, King Orm, Wreck Mother), that is 19. The report records the discrepancy with the documented 18.
- "Preserve the existing damage executor, telegraphs and 48 m return behavior unless the source specifies otherwise. Do not create new enemy kinds."
- "Use the verified numeric navigation service for walking actors. Add capability filters for radius, floor, doors and terrain; do not let every enemy open homes or climb all stairs. Queue bounded route work and reuse area maps. Preserve direct movement where a validated clear path exists."
- "Create fixtures for L-shaped walls, concave corners, narrow gaps, locked doors, unreachable targets and region boundaries. Distinguish intentional waiting from a navigation stall. Provide staged backoff/replan/return recovery with reason codes."
- **Acceptance:**
  - "no enemy grinds on a wall for over 30 real seconds in ordinary normal-speed fixtures; no collision bypass or active teleport";
  - "attack cadence/stats remain unchanged; resource and Story regression evidence is captured";
  - "Compare matched encounters before enabling navigation for all kinds."
- **From the Contract:**
  - tunables go in `src/sim/balance.ts`, with old numbers kept;
  - new simulation rules are pure TypeScript;
  - "no named-villager or quest rules in the renderer";
  - deterministic derived randomness: navigation never draws `gameplayRng` or `Math.random`;
  - no new save fields, no dependency upgrades, no publishing;
  - test hooks only in labelled fixtures;
  - "Tick routine and sensory decisions at bounded frequencies; share area navigation data".
- **Guide section 7:** "A route may fail gracefully. It must not pass by disabling collision, warping an active on-screen actor, or ignoring a locked door." Also: "enemies must not grind on a wall for over 30 real seconds … exclude intentional waits from stuck detection."
- **Guide section 8:** "Do not infer that all species can open doors, climb stairs or retreat." D13: measure encounter exposure, attack opportunities, time to victory, damage taken, deaths and resource use with each behaviour flag.
- **Commits** end with:
  - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  - `Claude-Session: https://claude.ai/code/session_012786kpwSVidsBXQ9FyQrmQ`
- **Never commit** `node_modules/.package-lock.json` or the temporary P08 dump (playcanvas/audit/p08/grids.json).
- **Push:** `git -c push.negotiate=true push origin playcanvas-port`. `main` is not touched.

## Review Focus

1. **A full gate wave** (about 20 raiders) asks for routes in the same tick: no frame spike. Route work stays inside the per-tick budget, and nobody grinds while queued. Tests: Task 3 `the queue never runs more than ENEMY_NAV_SEARCHES_PER_TICK searches a tick, with 30 agents waiting`; Task 5 `gateWave` (per-tick route milliseconds recorded).
2. **The player shelters in a home during a raid:** enemies do not enter homes, and they wait outside on purpose instead of grinding the wall. Tests: Task 2 `home doorways are blocked for enemy grids`; Task 5 `homeRefuge`.
3. **The player runs beyond the encounter area or the 48 m leash:** the leash behaviour is unchanged (return), with no grinding at the area edge. Test: Task 4 fixture `regionBoundary`.
4. **A save and load mid-chase:** navigation state is transient and rebuilt, with no save field. Test: Task 5 `reloadMidChase` (the save's top-level keys equal P12's).
5. **The topology changes** (the mill gate shuts): cached grids are rebuilt. Tests: Task 2 `a topology change rebuilds the area grid`; Task 5 `millGateShut`.

---

### Task 1: Enemy audit and capability table

**Files:**
- Create: `src/sim/enemynav.ts` (capability part only), `tests/enemynav.test.ts`, `playcanvas/audit/P13_ENEMIES.md` (sections 1–3: inventory).
- Modify: `package.json`: a new script `test:enemies` = `tsx tests/enemynav.test.ts && tsx tests/enemies.test.ts`. Task 4 creates the second file; until then the script runs the first only.

**Interfaces:**
- Produces:
  - `export type EnemyMove = 'walk' | 'float'`;
  - `export type Terrain = 'water' | 'deepWater'`;
  - `export interface EnemyCaps { radius: number; move: EnemyMove; opensDoors: false; climbs: false; avoids: Terrain[] }`;
  - `export const ENEMY_CAPS: Record<EnemyKind, EnemyCaps>`;
  - `export const BOSSES: readonly { id: string; file: string; hp: number }[]`.

- [ ] **Step 1: Write the failing tests** (`tests/enemynav.test.ts`):
  - `every EnemyKind has caps, and each radius equals DEFS[kind].radius`;
  - `no kind opens doors or climbs`;
  - `the wisp floats; every other kind walks`;
  - `the shipped table avoids no terrain (all kinds wade, as the source)`. A proposed default, labelled in the audit.
  - `the roster is 14 kinds and 5 bosses`:
    - `ENEMY_KINDS.length === 14`;
    - `BOSSES.map(b => b.id)` deep-equals `['patriarch','wraith','engine','orm','mother']`;
    - each boss's `hp` equals its def in its own file.
  - `DEFS and RESIST are unchanged`: a JSON snapshot fixture `tests/fixtures/enemy-defs-p13.json`, written from the current source in this task and used as the guard for "stats remain unchanged".
- [ ] **Step 2: Run** `npx tsx tests/enemynav.test.ts`. **Expected:** FAIL, module not found.
- [ ] **Step 3: Implement** the caps table and `BOSSES` in `src/sim/enemynav.ts`, importing `EnemyKind` from `src/sim/contracts.ts`. The radius values are a copy, guarded by the test; `sim` must not import `render`. Write the audit's sections 1–3 from the source:
  - **The kinds:** stats, resistances, attacks (melee, ranged projectile, charge, burst), sight and reach, special movement, and states with their transitions.
  - **Spawn and reset rules:**
    - tags: `mill`, `gate`, `night`, `chapel`, `mine`, `barrow`, contract sweeps, `toll`, `fold`, the boss calls;
    - the 48 m leash and the heal of 20 on return;
    - the gate never leashes;
    - night sink at dawn;
    - boss resets.
  - **Bosses:** each controller and its arena.
  - **Discrepancies with the docs:** for example "beyond 120 m Manhattan they skip their AI", which the code does not do; and 18 against 19.
- [ ] **Step 4: Run** it again. **Expected:** PASS.
- [ ] **Step 5: Commit** `P13a: enemy audit and capability table`.

### Task 2: Navigation service: capped search, components, area maps

**Files:**
- Modify: `src/sim/nav.ts`, `src/sim/balance.ts`, `src/sim/enemynav.ts`, `tests/nav.test.ts`, `tests/enemynav.test.ts`.

**Interfaces:**
- Consumes: `buildGrid`, `findPath`, `NavBox`, `NavGrid` (nav.ts).
- Produces:
  - `findPath(g, from, to, maxExpand = Infinity)`. A new fail reason, `'search-cap'`, joins `NavFail`. An unreachable goal returns `'no-route'` without a search, by component labels.
  - `nearestFree(g, x, z, maxR): [number, number] | null`: the nearest free cell centre within `maxR` (cells only, no exact box checks), for goals an enemy cannot stand on (the player against a wall or on a ledge).
  - `components(g): Int32Array`, cached per grid (`-1` for blocked cells).
  - The A* scratch is shared by grid cell count (one `Map<number, Scratch>`), not kept per grid.
  - Tunables in `balance.ts`:
    - `ENEMY_NAV_AREA = 128` (m, the side of an area window);
    - `ENEMY_NAV_AREA_SNAP = 32` (m, area centres snap to it);
    - `ENEMY_NAV_MAX_GRIDS = 8`;
    - `ENEMY_NAV_MAX_EXPAND = 40000`;
    - `ENEMY_NAV_SEARCHES_PER_TICK = 2`;
    - `ENEMY_NAV_GOAL_SNAP = 3` (m);
    - `ENEMY_NAV_KINDS: readonly EnemyKind[] = []`.
  - `class AreaMaps`:
    - `constructor(boxes: () => NavBox[], blocked: () => NavBox[], terrain: (x: number, z: number) => Terrain | null)`;
    - `grid(home: [number, number], kind: EnemyKind): NavGrid` (the window is centred on `home` snapped to `ENEMY_NAV_AREA_SNAP`; the radius is `ENEMY_CAPS[kind].radius`; every box above `NAV_MIN_HEIGHT` blocks, the same rule as `collide` at y = 0; the `blocked` boxes are added at full height whatever their current `h`, so a door that is open now still blocks; cells whose terrain the kind `avoids` are blocked);
    - `invalidate(): void` (bumps the topology version);
    - `readonly builds: number`;
    - `readonly size: number`.

- [ ] **Step 1: Write the failing tests.**
  - `tests/nav.test.ts`:
    - `a goal in another component is no-route without expanding a node`: a stats hook `lastExpanded()` is exported for tests and is 0.
    - `the expansion cap returns search-cap`: a long maze with `maxExpand = 100`.
    - `two grids of one size share scratch, and routes stay correct`: alternating searches give the same routes as before.
  - `tests/enemynav.test.ts`:
    - `an area grid is built once per window and radius, and reused`;
    - `the LRU keeps at most ENEMY_NAV_MAX_GRIDS`;
    - `home doorways are blocked for enemy grids`: a room with a doorway box in `blocked` gives no route inside;
    - `narrow gaps follow the kind's radius`: a 1.2 m gap is routable for an imp (radius 0.3) and not for a boar (0.55);
    - `a terrain a kind avoids is blocked for it, not for others`: a synthetic caps override plus a water mask;
    - `a topology change rebuilds the area grid`: `invalidate()` makes the next `grid()` a new build.
- [ ] **Step 2: Run** `npx tsx tests/nav.test.ts` and `npx tsx tests/enemynav.test.ts`. **Expected:** FAIL on the missing exports.
- [ ] **Step 3: Implement.** Components are labelled by an iterative flood fill over free cells (4-connected, matching the search's no-corner-cutting rule), computed lazily on the first `findPath` call per grid.
- [ ] **Step 4: Run** both files and `npm run -s test:routine`. **Expected:** PASS, with the routine suite unchanged in count (141) and still green, because the town navigation is unchanged.
- [ ] **Step 5: Commit** `P13b: capped searches, components and enemy area maps`.

### Task 3: Route queue and the navigation agent

**Files:**
- Modify: `src/sim/enemynav.ts`, `src/sim/balance.ts`, `tests/enemynav.test.ts`.

**Interfaces:**
- Consumes: `AreaMaps`, `findPath`, `clearLine` (Task 2).
- Produces:
  - `export type NavReason = 'clear' | 'routed' | 'queued' | 'no-route' | 'out-of-area' | 'search-cap' | 'replan' | 'backoff' | 'stalled' | 'unreachable'`.
  - `export type NavMode = 'direct' | 'route' | 'hold' | 'backoff' | 'giveup'`.
  - `class RouteQueue`:
    - `request(id: number, run: () => NavResult): void` (one pending request per id; a newer request replaces the older);
    - `tick(): number` (runs at most `ENEMY_NAV_SEARCHES_PER_TICK` requests, oldest request first and lower id first on a tie, so nobody starves; a replacing request keeps its place; returns how many ran);
    - `result(id): NavResult | undefined` (taken once).
  - `class NavAgent`:
    - `constructor(id: number)`;
    - `steer(pos: [number, number], goal: [number, number], now: number, area: { grid: NavGrid; queue: RouteQueue } | null): { dir: [number, number] | null; mode: NavMode; reason: NavReason }`;
    - `reset(): void`;
    - `readonly log: { t: number; reason: NavReason }[]` (the last 20).
  - Tunables in `balance.ts`:
    - `ENEMY_NAV_REPLAN_M = 2`;
    - `ENEMY_NAV_REPLAN_S = 1`;
    - `ENEMY_NAV_PROGRESS_M = 0.3`;
    - `ENEMY_NAV_STALL_S = 2`;
    - `ENEMY_NAV_BACKOFF_S = 1`;
    - `ENEMY_NAV_GIVEUP_S = 20`;
    - `ENEMY_NAV_WAYPOINT_M = 0.5`.
- **The rules** (decisions the tests pin):
  - **Direct.** The goal is inside the area and the line is clear on the agent's grid: `direct`, `clear`, `dir = goal − pos` (today's movement).
  - **Out of area.** The goal is outside the area: `direct`, `out-of-area`.
  - **Needs a route.** The line is blocked and there is no route, or the route's end is more than `ENEMY_NAV_REPLAN_M` from the goal, or the route is older than `ENEMY_NAV_REPLAN_S`: request one, to the goal or, when the goal's cell is blocked, to `nearestFree(goal, ENEMY_NAV_GOAL_SNAP)` (none: `no-route`). While it is queued: `direct`, `queued`.
  - **Following.** Follow the waypoints (`route`, `routed`), advancing within `ENEMY_NAV_WAYPOINT_M`, or early when the line to the waypoint after is clear (a route that arrives a few ticks late never walks back to its stale start). At the route's end: `direct`.
  - **Refused.** On `no-route` or `search-cap`: `hold`, `unreachable`. `dir` is null (an intentional wait), and it replans every `ENEMY_NAV_REPLAN_S`. After `ENEMY_NAV_GIVEUP_S` of holding: `giveup`, `unreachable`.
  - **Stall.** In `direct` or `route`, less than `ENEMY_NAV_PROGRESS_M` of progress over `ENEMY_NAV_STALL_S`:
    1. the first time, replan (`replan`);
    2. the second time, `backoff`: move away from the goal for `ENEMY_NAV_BACKOFF_S`, then replan;
    3. the third time, `giveup`, `stalled`.
    Progress resets the stage.
  - **Never** draws randomness and never moves the actor itself; `collide` and separation stay authoritative. Every route waypoint lies in a free cell.

- [ ] **Step 1: Write the failing tests** (pure, synthetic grids):
  - `a clear line goes direct, identical to the straight direction`;
  - `a blocked line queues, then follows the route round an L-shaped wall`;
  - `a goal in another component holds (intentional), then gives up after ENEMY_NAV_GIVEUP_S`;
  - `no progress replans, backs off, then gives up as stalled, and progress resets the stage`;
  - `the queue never runs more than ENEMY_NAV_SEARCHES_PER_TICK searches a tick, with 30 agents waiting, and serves the oldest request first`;
  - `a goal on a blocked cell routes to the nearest free cell, and none within ENEMY_NAV_GOAL_SNAP holds as unreachable`;
  - `a route that arrives late skips waypoints already behind the agent`;
  - `a newer request from the same agent replaces the older`;
  - `the agent never reads Math.random or gameplayRng`: run with both replaced by throwing stubs.
- [ ] **Step 2: Run** `npx tsx tests/enemynav.test.ts`. **Expected:** FAIL on the missing `RouteQueue` and `NavAgent`.
- [ ] **Step 3: Implement** in `src/sim/enemynav.ts`.
- [ ] **Step 4: Run** it again. **Expected:** PASS.
- [ ] **Step 5: Commit** `P13c: bounded route queue and the enemy navigation agent`.

### Task 4: Enemies move by the agent (switch off by default), with node fixtures

**Files:**
- Modify: `src/render/enemies.ts`, `src/main.ts`.
- Create: `tests/enemies.test.ts` (the node harness: the real `EnemyManager`, a plain `THREE.Scene`, stub hooks, synthetic colliders).

**Interfaces:**
- Consumes: `AreaMaps`, `RouteQueue`, `NavAgent`, `ENEMY_NAV_KINDS`.
- Produces:
  - `EnemyManager.nav: { maps: AreaMaps; queue: RouteQueue; kinds: Set<EnemyKind> } | null` (null means today's movement exactly);
  - `Enemy.agent: NavAgent | null`;
  - `Enemy.navReason: NavReason | null`, read-only diagnostics;
  - main builds `AreaMaps` from `world.colliders`, with every home's doorway as a blocked box (the threshold ± `door.width / 2` across and 0.6 m deep, the same box `nav.ts` uses for the town doors), and calls `maps.invalidate()` wherever the world adds or removes colliders at runtime (Step 3 lists them);
  - the labelled test hook `__game.enemyNav(kinds: EnemyKind[] | null)` sets the active kinds (null means the `balance.ts` list), and `__game.enemyNavStats()` returns `{ grids, builds, searchesLastTick, buildMsMax, reasons: Record<NavReason, number> }`.
- **Where the agent is consulted, and nowhere else.** Each place uses the goal shown in brackets:
  - the melee default branch `dist > reach × 0.85` (the player);
  - the boar approach `dist > 8.5 || !los` (the player);
  - ranged approach when `!los` and the range band does not ask it to back off (`want >= 0`) (the player);
  - the wisp approach when `!los` (the player);
  - the wolf and crab default branch (the player);
  - `return` (home).
  `move(dir, speed)` stays as it is: separation and `collide` stay authoritative. `hold` means no move that tick; the enemy faces the goal as today. In a chase, `giveup` sets `state = 'return'` unless `tag === 'gate'`; a gate enemy keeps holding. In a return, `giveup` sets `state = 'idle'` where it stands, without the heal of 20 (it never reached home).

- [ ] **Step 1: Write the failing node fixtures** (`tests/enemies.test.ts`). Each runs at normal speed (1/30 s ticks) for 120 s with a fixed player position. Each measures:
  - the longest run of whole seconds with the enemy wanting to move and moving under 5 cm (a grind);
  - the per-tick displacement against a bound, `speed × dt × 1.5`, plus the hound/wolf lunge of 1.4 m and the boar charge of `11.5 × dt`;
  - any tick inside a collider.

  The fixtures:
  - `open field: navigation on and off give identical state sequences and positions for every kind`;
  - `L-shaped wall: a hound reaches the player round the corner`;
  - `concave corner: a raider in a U-shaped pocket reaches the player`;
  - `narrow gap: an imp passes a 1.2 m gap; a boar goes round or holds, never grinds`;
  - `locked door: a hound outside a closed room holds, then returns with reason unreachable`;
  - `unreachable target: no route, intentional hold, give up within ENEMY_NAV_GIVEUP_S + 1 s, no grind`;
  - `region boundary: the player beyond the area window and the leash, so the enemy returns at 48 m as today`;
  - `attack cadence: in reach, windup, strike and recover last DEFS times with navigation on`.

  With navigation on, every fixture asserts: the grind at most 30 s (the expected value is ≤ 7 s), no tick over the displacement bound, never inside a collider. The L-shape, concave and unreachable fixtures also run with navigation off, to record today's grind as RED evidence. They must show a grind over 30 s there, or the fixture is not a real case.
- [ ] **Step 2: Run** `npx tsx tests/enemies.test.ts`. **Expected:** FAIL. With navigation on it is the missing `nav` wiring; the navigation-off runs pass their "over 30 s grind" assertion.
- [ ] **Step 3: Implement the integration.** Find every runtime collider change with `grep -n "colliders.splice\|colliders.push\|colliders.includes" src/main.ts src/render/*.ts` (`openMillGate`, `closeMillGate` and any others it finds) and call `maps.invalidate()` there through a world callback.
- [ ] **Step 4: Run** `npm run -s test:enemies`, `npx tsc --noEmit` and `npm run -s test:sim`. **Expected:** PASS. Rules stay 111.
- [ ] **Step 5: Commit** `P13d: enemies walk by the navigation agent where a wall is in the way (switch off by default)`.

### Task 5: In-game fixtures and route cost

**Files:**
- Create: `playcanvas/tests/enemy-nav.cjs` (deterministic pages; fixture setup by labelled hooks only: teleport, clock, spawn through `enemies.spawn` with tag `p13`, `enemyNav(kinds)`, keeping the player alive).

**Interfaces:**
- Consumes: `__game.enemyNav`, `__game.enemyNavStats`, `__game.enemies`.

- [ ] **Step 1: Write the fixtures.** With navigation on for the fixture's kinds, each records the grind, the reasons, the displacement bound, inside-collider ticks, and the route milliseconds per tick:
  - `behindSmithy`: a hound chases a player standing behind the smithy in town.
  - `homeRefuge`: the gate attack (mq4 stage 1, labelled) with the player inside the barracks. No enemy inside any home shell; outside they hold or attack the doorway, with no grind.
  - `gateWave`: the first full gate wave. The searches per tick never exceed the budget; the largest route-tick time and grid build time are recorded.
  - `mineCorridor`: a hollow in the mine reaching the player round pillars.
  - `chapelAisle`: drowned in the chapel.
  - `barrowAnte`: wights in the barrow antechamber.
  - `coastCove`: smugglers and a pistoleer at the cove.
  - `eastFold`: wolves at the fold, a boar.
  - `millGateShut`: the mill gate closed after entry. The grids are rebuilt, and enemies inside never path through the gate.
  - `reloadMidChase`: save mid-chase, reload. No new save field (top-level keys equal the P12 save's); the agents rebuild; no grind.
- [ ] **Step 2: Run** `node playcanvas/tests/enemy-nav.cjs`. **Expected:** FAIL on the parts not yet right. Each failure is a finding: fix it test-first in Task 3 or Task 4 code, and ledger it.
- [ ] **Step 3: Run** again. **Expected:** PASS.
- [ ] **Step 4: Commit** `P13e: navigation in the real places: town, gate, dungeons, coast, east`.

### Task 6: Matched encounters, then the switch

**Files:**
- Modify: `playcanvas/tests/enemy-nav.cjs` (`matched`), `src/sim/balance.ts` (`ENEMY_NAV_KINDS`), `tests/enemynav.test.ts`.

- [ ] **Step 1: Write `matched`.** For each of the 14 kinds, set up the same encounter on two pages (same seed, labelled setup), with navigation off and on. The player is scripted through the existing controls, using the hooks the P02 fixtures use: stand behind a wall corner, then step out and fire when the enemy is in sight. Record:
  - damage taken;
  - the time until the enemy dies, or 120 s;
  - windups (attack opportunities) and overlapping attacks;
  - shots fired and healing used;
  - whether the enemy reached the player;
  - its longest grind.
- [ ] **Step 2: Run it.** Decide `ENEMY_NAV_KINDS` from the numbers, and ledger the ruling per kind. Navigation stays off for a kind whose effective difficulty jumps (the threshold is set from the measured spread and recorded) or that fails a fixture. The test `ENEMY_NAV_KINDS matches the P13 ruling` pins the list.
- [ ] **Step 3: Run** `npm run -s test:enemies`, `node playcanvas/tests/enemy-nav.cjs` and P02 `fixtures.cjs`. **Expected:** PASS.
- [ ] **Step 4: Commit** `P13f: matched encounters; navigation on for <the kinds>`.

### Task 7: Matrix, report, push

**Files:**
- Modify: `playcanvas/audit/P13_ENEMIES.md` (sections 4 onwards: the fixtures, matched encounters, route cost, the matrix, known issues and rulings).
- Evidence: `/home/claude/evidence/p13/`.

- [ ] **Step 1: Build the final bundle,** copy it to `/home/claude/port/baseline/p13-game.js`, and record its sha256.
- [ ] **Step 2: Run the matrix** (`run-rest.sh` and `run-full.sh`, adapted from P12's):
  - rules;
  - `test:routine`;
  - `test:enemies`;
  - legal audit;
  - `life`, `town-life`, `life-anim`, `town-week`, `enemy-nav`;
  - P02 fixtures, control, modes, planners;
  - suites (185);
  - real time;
  - Story matched campaigns (`RESEED=1`, seeds 101–104) on the P12 and P13 bundles, with the resource figures from the traces (collapses, crowns, ammo and healing where the trace records them).

  **Expected:** every count unchanged or higher, and 4/4 true endings. Any campaign difference is bisected and explained, as in P12.
- [ ] **Step 3: Write the report** from the logs only.
- [ ] **Step 4: Self-review** the branch against this plan and P13 (no subagent). Fix findings test-first, and ledger them.
- [ ] **Step 5: Commit** `P13: enemy capabilities and numeric navigation`, then push.
