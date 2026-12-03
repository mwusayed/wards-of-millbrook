# P10 Town Homes and Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> This session executes natively (superpowers:executing-plans): spawning agents was not requested by the owner.

**Goal:** Give every approved Millbrook resident a furnished home and a protected daily routine, and give the game its own numeric navigation service that all town walkers share.

**Architecture:** Part A adds a pure navigation service (`src/sim/nav.ts`). It builds one inflated walk grid per region and actor class from the colliders, searches with A* and no corner cutting, returns structured "no route" results, and models floors joined by stair links and doors that are open, closed (openable) or locked. Part B generalises the P09 planner to several work windows (including a night shift), turns the bakery code into a data-driven home kit, builds the approved homes in the P08 sites, and drives each resident through the shared navigation service with door-threshold reservations and quest pins.

**Tech Stack:** TypeScript (three 0.170 bridge to PlayCanvas 2.24.3), tsx node tests, Playwright deterministic harness (`playcanvas/tests/det.cjs`).

**Spec:**
- `/home/claude/pkg/Wards_of_Millbrook_Implementation_Prompts_v1.md` P10;
- Guide sections 6–7 (`/home/claude/pkg/Wards_of_Millbrook_Research_Development_Guide_v1.md`);
- P08 data plan `playcanvas/audit/p08/data-plan.json` and audit `playcanvas/audit/P08_AUDIT.md`;
- P09 pilot `playcanvas/audit/P09_PILOT.md`.

## Global Constraints

- Approved residents are the U2 homes the P08 audit left unblocked: Sera, Widow Cael, Maren, Dorran, Old Petch, Fenn, Yara, Captain Renn, Sergeant Vole, and Bram (done in P09).
- Not built, kept on their source schedules and reported:
  - Tomlin, Tolan, Brannic, the no-name man, Aldric and Lira (owner choice O2, upper floors);
  - Pip (O1, "Keep Pip's unresolved household gated");
  - Garth (O3).
- "Preserve player home, map coordinates, quest triggers and existing entrances." New interior doors may be added; nothing existing is closed.
- "No new persistent NPC fields": routines rebuild from clock and seed. Keep save key `wards-of-millbrook-save-v1`.
- "Game simulation must not import the bot bridge." New sim code is pure TS (no three, PlayCanvas or DOM). Tunables go in `src/sim/balance.ts`.
- "Do not warp visible actors to make a route test pass." Routes must not disable collision or ignore a locked door.
- "Ordinary walkers do not stall over ten seconds" (real seconds at normal speed).
- Protected windows are the P08 ones (spot / place / available). Quest pins: while a stage that names a place is active, the resident keeps the exact source schedule.
- Watch shifts use the D10 default:
  - Renn: gate 06–10, square 10–14, gate 14–23, barracks after; on the gate 20:00–04:00 while mq4 stage 1 or 2 is active.
  - Vole: gate 17:30–10:00, bunk by day.
- Shops keep trading at any hour (D17).
- Characters stay clothed. Privy and washing are hidden or screened. No new dialogue, quests, deaths, economy, enemy or healing changes. No dependency upgrades.
- Local commits only on `playcanvas-port`, with the session's attribution lines. Nothing is published.

## Review Focus

1. **The player stands in a privy cubicle or a doorway when a resident's privy door would shut.** The resident must wait outside; the door must not close on the player. Test in Task 7.
2. **Two housemates (Renn and Vole) want the same privy, or cross the barracks doorway at the same moment.** One yields, both finish, no deadlock. Test in Task 7.
3. **A load or clock jump happens while a resident is in a doorway.** The rebuild places them on their route, never inside a wall. Test in Task 6.
4. **A quest stage that pins a resident becomes active while they sleep at home.** They return to the source schedule on foot (Fenn back to the Tankard). Test in Task 7.
5. **The player walks up while a far-mode resident is passing through a doorway** (near/far switch). The resident is never left inside a wall or furniture. Test in Task 7.

---

## Part A — Navigation service

### Task 1: Walk grid, search and structured failure

**Files:**
- Create: `src/sim/nav.ts`
- Modify: `src/sim/balance.ts` (append `NAV_CELL = 0.25`, `NAV_NPC_RADIUS = 0.3`, `NAV_MIN_HEIGHT = 0.05`, `NAV_SNAP = 0.5`)
- Test: `tests/nav.test.ts`, added to `npm run test:routine` in `package.json`

**Interfaces:**
- Produces:
  - `interface NavBox { minX: number; maxX: number; minZ: number; maxZ: number; h: number }`
  - `interface NavArea { x0: number; x1: number; z0: number; z1: number }`
  - `interface NavGrid { area: NavArea; cell: number; radius: number; w: number; h: number; blocked: Uint8Array; version: number }`
  - `function buildGrid(boxes: NavBox[], area: NavArea, radius = B.NAV_NPC_RADIUS, minHeight = B.NAV_MIN_HEIGHT, version = 0): NavGrid`
  - `type NavFail = 'start-blocked' | 'goal-blocked' | 'no-route' | 'out-of-region'`
  - `type NavResult = { ok: true; points: [number, number][]; length: number } | { ok: false; reason: NavFail }`
  - `function findPath(g: NavGrid, from: [number, number], to: [number, number]): NavResult`. Points are string-pulled; every straight leg stays on free cells.
  - `function clearLine(g: NavGrid, a: [number, number], b: [number, number]): boolean`

- [ ] **Step 1: Write the failing tests** in `tests/nav.test.ts`, each on a hand-built 10 × 10 m area, hand-checked:
  - `a box blocks its footprint plus the radius`: box 4..6 × 4..6, h 1, radius 0.3. Cell centre (3.875, 5) blocked, (3.625, 5) free.
  - `low boxes below minHeight do not block`: h 0.04 box leaves every cell free.
  - `L-shaped wall: route goes round the outside`: walls x 2..8 at z 5 and z 2..5 at x 8. Path from (5, 3) to (5, 8) exists, every leg passes `clearLine`, length > 5.
  - `no corner cutting through a diagonal gap`: radius 0 grid; two boxes touching only at a corner, (4,4)..(5,5) and (5,5)..(6,6). A path from (4.5, 5.5) to (5.5, 4.5) is longer than 2 m (it goes round instead of slipping through the corner).
  - `narrow corridor: 0.875 m passes radius 0.3, 0.55 m does not`: corridor between two walls; ok vs `{ ok: false, reason: 'no-route' }`. (Free strip = width − 2 × radius; a strip wider than one 0.25 m cell always holds a cell centre, a negative one never does.)
  - `goal inside a box is refused, not moved`: `{ ok: false, reason: 'goal-blocked' }`.
  - `start within 0.5 m of free space snaps; deeper is refused`: start 0.2 m inside an inflated edge → ok; start at a box centre → `'start-blocked'`.
  - `disconnected destination`: an enclosed room → `'no-route'`.
  - `concave building: the route never enters the pocket`: a U-shaped building open to the north; from inside the pocket's mouth to a point behind its south wall, the path goes round the outside and no point lies deeper in the pocket than the start.
  - `region boundary: a goal outside the area is refused`: `{ ok: false, reason: 'out-of-region' }`.
  - `the octile cost is exact on open ground`: (1, 1) → (6, 4) length within 0.3 m of 3·√2 + 2 = 6.24.
- [ ] **Step 2: Run** `npx tsx tests/nav.test.ts`. Expected: FAIL ("Cannot find module" first; then assertion failures against a stub `nav.ts` that returns `{ ok: false, reason: 'no-route' }`).
- [ ] **Step 3: Implement `buildGrid`, `findPath` and `clearLine`.**
  - 8 neighbours, costs 1 and √2.
  - Octile heuristic **without** a weight (consistent).
  - Binary heap; Float64 costs (P09 found that Float32 costs drop nodes).
  - A diagonal step is allowed only if both orthogonal neighbours are free.
  - Snap the start to the nearest free cell within `NAV_SNAP` only.
  - String-pull with `clearLine` (sample every cell/2 along the segment).
- [ ] **Step 4: Run** `npm run test:routine`. Expected: all pass (routine 15, homes 9, reserve 6, nav 11).
- [ ] **Step 5: Mutation check.** Allow corner cutting → `no corner cutting` fails. Weight the heuristic ×1.2 → `octile cost` fails. Snap the goal → `goal inside a box` fails. Restore.
- [ ] **Step 6: Commit** `git commit -m "P10a: game-owned walk grid and path search (pure)"`.

### Task 2: Doors, floors and stair links

**Files:**
- Modify: `src/sim/nav.ts`
- Test: `tests/nav.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `type DoorState = 'open' | 'closed' | 'locked'`
  - `interface NavDoor { id: string; box: NavBox; state: DoorState }`. `box` fills the opening when the door blocks.
  - `interface NavFloor { id: string; area: NavArea; boxes: NavBox[] }` (a floor is one region)
  - `interface NavPoint { floor: string; x: number; z: number }`
  - `interface StairLink { a: NavPoint; b: NavPoint; length: number }`
  - `type NavRoute = { ok: true; legs: { floor: string; points: [number, number][] }[]; length: number } | { ok: false; reason: NavFail }`
  - `class NavWorld`, with:
    - `constructor(floors: NavFloor[], stairs: StairLink[], doors: NavDoor[])`
    - `setDoor(id: string, s: DoorState): void` (bumps `version` only when locking or unlocking)
    - `grid(floor: string, radius = B.NAV_NPC_RADIUS): NavGrid`
    - `route(from: NavPoint, to: NavPoint, radius = B.NAV_NPC_RADIUS): NavRoute`
  - Grids are built lazily and cached per `floor:radius:version` (region, actor class, topology and door state). Opening or closing an unlocked door never rebuilds a grid; people never rebuild a grid.

- [ ] **Step 1: Write the failing tests:**
  - `closed openable door is passable, locked door is not`: room with a door; closed → ok; locked → `'no-route'`; unlocked again → ok.
  - `changed topology: locking rebuilds once; opening and closing never rebuild`: count grid builds through an exported counter `navBuilds()`.
  - `actor class: a wider radius gets its own grid`: radius 0.3 and 0.45 on the same floor give two builds; the 0.45 actor cannot pass a 0.875 m gap that the 0.3 actor can.
  - `upstairs bed: route climbs the stair link`: floor `g` 10 × 10, floor `u` 10 × 10; stair from g (9, 9) to u (9, 9), length 4. Route g (1, 1) → u (2, 2) has 2 legs, floors `['g', 'u']`, length ≥ 4.
  - `no stair to the floor: no-route`.
  - `two stairs: the shorter total is chosen`.
- [ ] **Step 2: Run, verify the new tests FAIL.**
- [ ] **Step 3: Implement `NavWorld`.**
  - Locked doors add their box to that floor's grid (`version + 1`).
  - Same-floor route = `findPath`.
  - Otherwise BFS over floors through stair links, keeping the cheapest sum of legs plus stair `length`.
- [ ] **Step 4: Run** `npm run test:routine`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "P10a: doors, floors and stair links in the navigation service"`.

### Task 3: Town grid in the game, and the bot audit

**Files:**
- Modify: `src/main.ts`
  - after the world is built: `const nav = new NavWorld([{ id: 'town', area: TOWN_AREA, boxes: world.colliders }], [], doors)`, with `TOWN_AREA` in `balance.ts` sized from the town's colliders in `playcanvas/audit/p08/world.json` plus 2 m, and `doors` from the homes (empty until Task 6)
  - expose it as `__game.nav`
- Modify: `src/render/life.ts`: replace the hand-made `route()` chain with `nav.route` legs; keep `clearLine` checks for indoor shortcuts.
- Create: `playcanvas/audit/P10_TOWN_HOMES.md`, section "Bot pathfinder audit":
  - 0.25 m cells, radius 0.30;
  - skips colliders ≤ 0.62 m (player step-up; NPCs cannot step);
  - 8 neighbours, no corner cutting;
  - heuristic weighted ×1.2 (not shortest);
  - snaps start and goal up to 28 cells (7 m);
  - vale area 688 × 704 cells with about 8 MB of typed arrays.
  - Decision: the bot keeps its own pathfinder in Stage B (guide section 7).
- Test: `playcanvas/tests/life.cjs` (all 10 P09 fixtures must stay green)

- [ ] **Step 1: Add fixture `navRoutesBram`** to `life.cjs`: in the page, for each of Bram's home spots and his stall, `__game.nav.route` from his door returns ok, and every leg passes `clearLine`. Run it: FAIL (no `__game.nav`).
- [ ] **Step 2: Wire the grid and swap the driver's routes.** Build: `node playcanvas/build.mjs`.
- [ ] **Step 3: Run** `node playcanvas/tests/life.cjs`. Expected: 11 passed, 0 failed.
- [ ] **Step 4: Commit** `git commit -m "P10a: town walk grid in the game; Bram routes through it; bot pathfinder audit"`.

## Part B — Homes and routines for the approved residents

### Task 4: Planner with several work windows and a night shift

**Files:**
- Modify: `src/sim/residents.ts`
  - `ResidentRoutine` gets:
    - `work: WorkWindow[]` (`interface WorkWindow { from: number; to: number; anchor: string; clip?: string; cls: 'spot' | 'place' | 'available' }`; minutes from the wake day's midnight, `to` may pass 1440);
    - `drinks: LifeSlot[]` (replaces `workDrink`);
    - `commute: Record<string, number>` (home door ↔ each work anchor);
    - optional `homework`;
    - `pins: [quest: string, stage: number][]`.
  - BRAM is re-expressed (one window, `cls: 'spot'`); his plans must not change.
- Modify: `src/sim/routine.ts`
  - Walks between consecutive windows start at the boundary, as the source walker does.
  - A meal or drink whose target falls inside a window is taken in place at that window's anchor.
  - The other meals and drinks are at home.
  - The morning and evening sequences are as in P09.
- Test: `tests/routine.test.ts`

- [ ] **Step 1: Write the failing tests** (existing 15 unchanged):
  - `Bram's plans are unchanged by the generalisation`: deep-equal to fixtures recorded before the change (seeds 1, 2041; days 3, 4, 8) in `tests/fixtures/bram-plans.json`. Record them with the current code **before** Step 3.
  - `Renn: gate, square, gate; walks at 10:00 and 14:00; in bed at 02:00` (template table below).
  - `Vole: night shift 17:30-10:00 at the gate; asleep at 14:00; at the gate at 02:00`.
  - `Fenn: seated at the Tankard 09:00-23:00, two meals there, breakfast at home`.
  - `every approved template keeps its invariants over 5 seeds x 8 days`:
    - back to back;
    - windows kept;
    - privy 2–4 outside windows;
    - 3 meals within ±30 of their targets;
    - one wash, one moment ≥ 10 min;
    - fillers ≥ 5 min;
    - asleep at 02:00 unless the template is a night role (Vole).
- [ ] **Step 2: Run, verify FAIL** (missing templates, then type errors).
- [ ] **Step 3: Generalise the planner and add templates.** Values (`HH:MM`, after midnight of the wake day; P08 proposals adjusted for feasibility):

| id | wake | bed | work windows (anchor = source stop index) | meals (where) | home |
| --- | --- | --- | --- | --- | --- |
| sera | 05:00 | 22:30 | 06–11 stop:0, 11–13 stop:1, 13–19 stop:2 (available) | 05:15 home, 12:00 stop:1, 19:30 home | hh_store |
| cael | 06:00 | 21:00 | 08–19 stop:0 (available) | 06:30 home, 12:30 stop:0, 19:15 home | hh_cael |
| maren | 05:30 | 22:45 | 06–22 stop:0 (place) | 05:45 home, 12:30 stop:0, 19:00 stop:0 | hh_chapel_cell |
| dorran | 05:15 | 22:00 | 06–18 stop:0 (spot) | 05:30 home, 12:30 stop:0, 18:30 home | hh_smith_cottage |
| petch | 05:00 | 21:00 | 06–18 stop:0 (spot) | 05:30 home, 12:30 stop:0, 18:30 home | hh_petch_cottage |
| fenn | 08:00 | 23:30 | 09–23 stop:0 (place) | 08:15 home, 13:00 stop:0, 20:00 stop:0 | hh_fenn_cottage |
| yara | 05:30 | 21:30 | 06–12 stop:0, 12–18 stop:1 (available) | 05:45 home, 12:15 stop:1, 18:30 home | hh_herb_cottage |
| renn | 05:00 | 23:45 | 06–10 stop:0, 10–14 stop:1, 14–23 stop:2 (spot) | 05:15 home, 12:00 stop:1, 19:00 stop:2 | hh_watch_barracks |
| vole | 16:30 | 35:00 (11:00) | 17:30–34:00 stop:0 (spot) | 16:45 home, 24:30 stop:0, 31:30 stop:0 | hh_watch_barracks |

  Pins: renn mq4:0, mq4:1, mq4:2, wq1:0; dorran sq1:0; fenn lure:1; petch mq1:0.
- [ ] **Step 4: Run** `npm run test:routine`. Expected: all pass. Run the P09 mutation set again: still caught.
- [ ] **Step 5: Commit** `git commit -m "P10b: planner with several work windows, night shift and the approved templates"`.

### Task 5: Home kit and the approved homes as data

**Files:**
- Create: `src/render/homekit.ts` (pure)
  - moves the `HomeLayout`, `HomeBox` and `HomeSpot` types from `bakery.ts`;
  - adds `cottage(id, rect, door: { side: 'n' | 's' | 'e' | 'w'; at: number; width: number }, residents: string[]): HomeLayout`:
    - a bed (frame, straw mattress, blanket) per resident;
    - a table with a stool per resident;
    - a privy cubicle with a door ≥ 0.7 m;
    - a basin;
    - hearth, chest and shelf as decoration;
    - a doorstep moment spot.
  - every door (street or interior) gets `approach` (outside), `threshold` (centre of the opening), `exit` (inside) and `wait` (0.9 m to the side of `approach`, so someone coming through never walks through the waiter). Doors anyone walks through are ≥ 1.0 m wide (0.25 m cells, radius 0.3).
  - street doors keep the P09 folded-open look; they are `closed`-openable in navigation, never locked.
- Create: `src/render/town-homes.ts` (pure): `HOMES: Record<string, HomeLayout>`.
  - `hh_bakery` re-exported unchanged.
  - Existing shells, opened and furnished:
    - `hh_cael` (24..31 × −6..2, door w at z −2);
    - `hh_store` (−30..−22 × 12..19, door e at z 17.2).
  - `hh_chapel_cell`: annex on the chapel's west wall. Re-run `playcanvas/audit/p08/tools/analyse.cjs` with a 4 × 4.5 m `maren_cell`; if no free site, use the P08 3 × 3.5 m site. The door goes through the chapel's west wall.
  - New buildings at the P08 sites:
    - `hh_smith_cottage` 33..39 × 13.5..18.5;
    - `hh_petch_cottage` −7..−1 × −14.75..−9.75;
    - `hh_fenn_cottage` −40.5..−35.5 × −23..−17;
    - `hh_herb_cottage` −9..−3 × −22.5..−17.5;
    - `hh_watch_barracks` 1.75..6.75 × 15.5..23.5 (bunks for renn and vole; trough as its basin).
  - Each door faces the nearest route in `playcanvas/audit/p08/geometry.json`.
- Modify: `tests/homes.test.ts` to run every check over every layout, and add:
  - `beds are unique across the town and one per resident`;
  - `every resident's bed, seat, privy and wash spots are in their own home`;
  - `new buildings overlap no P08 collider and stay 1.5 m off the P08 routes`. Reads `playcanvas/audit/p08/world.json` and `geometry.json`, plus a `routes` field written by an updated `analyse.cjs` that saves the route polylines.

- [ ] **Step 1: Write the failing tests. Step 2: run, FAIL.**
- [ ] **Step 3: Implement the kit and the layouts.** Bakery spots must stay byte-identical (its tests and fixtures still pass).
- [ ] **Step 4: Run** `npm run test:routine`. Expected: all pass. Mutate one cottage bed into its table → overlap test fails; restore.
- [ ] **Step 5: Commit** `git commit -m "P10b: home kit and the approved homes as data"`.

### Task 6: Build the homes and drive every approved resident

**Files:**
- Modify: `src/render/homes.ts`: `buildHome(w: World, L: HomeLayout, kind: 'shell' | 'new' | 'annex', parent?: string): HomeRefs`, generalising `buildBakery`. `HomeRefs = { privyDoor: PrivyDoor; door: NavDoor; dynamic: THREE.Object3D[] }`.
- Modify: `src/render/world.ts`
  - `decorBuildings` builds `hh_cael` and `hh_store` instead of their closed `house()`;
  - the chapel shell gets the west interior door;
  - new buildings are built after `townInteriors`;
  - `world.homes: Record<string, HomeRefs>`;
  - every `dynamic` is kept out of `mergeStatic`.
- Modify: `src/render/life.ts`
  - work anchors `stop:N` resolve to the resident's source stop N after `alignStops`;
  - pins: a `pinned(): boolean` callback switches the resident to the source stop for the current hour;
  - activity order per guide section 6: validate the route, then reserve, approach, enter, loop, exit, release. A failed route claims nothing, logs `{ ok: false, why: <NavFail> }` and waits at the current position for the next block;
  - door thresholds: claim `door:<home>` (bounded: at most 1 game minute) from the `approach` to the `exit` anchor; a holder of another claim waits at the door's `wait` anchor. Ties go to the first driver in the fixed update order;
  - stuck recovery (guide section 7), timed in real seconds and never counting intentional waits:
    - no 0.2 m of progress towards the current waypoint in 3 s → release door claims, back off 0.5 m, request a new route;
    - still stuck at 10 s → log `{ ok: false, why: 'stuck' }`, release everything and fall back to the block's anchor by the source walker's route;
  - far mode: while the resident is unseen, position is reconstructed from the plan and the block's elapsed time (no per-NPC grid); the reconstruction is applied only while unseen.
- Modify: `src/main.ts`
  - one `LifeDriver` per approved resident;
  - `pinned` from `S.questActive` and stage;
  - the player-in-cubicle guard: the privy door does not shut while the player is inside the cubicle rect, and the resident waits.
- Test: `playcanvas/tests/town-life.cjs` (new); `life.cjs` keeps passing.

- [ ] **Step 1: Write the failing fixtures** in `town-life.cjs`. Fixture setup: clock, player position, quest stage; residents are never placed.
  - `bedsAt0200`: every approved resident except Vole is in their own bed (within 0.15 m), sleeping; Vole within 1 m of the gate stop.
  - `windowsKept`: for each window, sample the boundaries and four interior minutes. A resident is at the window's spot, or still walking there from the previous window within the source's own walking time.
  - `fullDayAll`: 1,440 continuous minutes with the player in the square:
    - each resident has ≥ 2 meals, ≥ 2 privy visits, 1 wash and 1 moment `ok`;
    - no `missed`;
    - max stuck time < 10 s;
    - zero clock jumps.
  - `reloadInDoorway` (Review Focus 3): save while Dorran crosses his door threshold, reload; he is on his route, and no collider contains him.
  - `doorAnchorsFree`: every door's `approach`, `threshold`, `exit` and `wait` anchors are on free cells of `__game.nav.grid('town')`, and every resident's bed, seat, privy and wash approach is reachable from their street door.
- [ ] **Step 2: Build and run.** Expected: FAIL (no homes, no drivers).
- [ ] **Step 3: Implement** the three file changes above. Build: `node playcanvas/build.mjs`.
- [ ] **Step 4: Run** `node playcanvas/tests/town-life.cjs && node playcanvas/tests/life.cjs`. Expected: all pass.
- [ ] **Step 5: Commit** `git commit -m "P10b: approved homes built; every approved resident lives in theirs"`.

### Task 7: Shared spaces, pins and near/far

**Files:**
- Test: `playcanvas/tests/town-life.cjs`
- Modify only where a fixture fails: `src/render/life.ts`, `src/main.ts`

- [ ] **Step 1: Add the fixtures:**
  - `twoWayDoorway`: Renn leaves while Vole arrives (around 23:45 and 10:00). Both cross the barracks door within 20 game minutes; no deadlock; at most one holds `door:hh_watch_barracks` at any tick.
  - `sharedPrivy`: force both onto the barracks privy (labelled reservation fixture). One waits visibly at the approach and both finish; the privy is never held by two.
  - `playerInCubicle` (Review Focus 1): the player stands inside Bram's privy cubicle at his evening visit. Bram waits outside, the door stays open, and he goes in after the player leaves.
  - `pinAtNight` (Review Focus 4): Fenn asleep at 02:00; the fixture activates `lure:1`. Within 20 game minutes Fenn walks (never placed) to his Tankard stop.
  - `nearFarDoorway` (Review Focus 5): the player 120 m away while Petch walks home; the player teleports beside his door mid-walk. Petch is not inside any collider and reaches his bed.
  - `gateNightShelter`: fixture sets `gateStarted` (labelled quest-flag fixture); until midnight no approved resident takes an outdoor moment, and Renn's pinned gate stop holds.
- [ ] **Step 2: Run, verify failures are the expected ones; fix in `life.ts` / `main.ts`.**
- [ ] **Step 3: Run** `node playcanvas/tests/town-life.cjs`. Expected: all pass.
- [ ] **Step 4: Commit** `git commit -m "P10b: shared doorways and privies, quest pins at night, near/far doorways"`.

### Task 8: Evidence, regressions and report

**Files:**
- Modify: `playcanvas/tests/life-shots.cjs`: shots per new home (exterior door, bed, table), plus the barracks with two bunks.
- Modify: `playcanvas/audit/P10_TOWN_HOMES.md`:
  - acceptance table;
  - homes and assignments;
  - missing assignments (O1 Pip, O2 six residents, O3 Garth), stated as such, kept apart from geometry fixes;
  - the upstairs case: proven by the pure `NavWorld` fixture only, because no approved home has an upper floor until O2 is decided;
  - navigation design and bot audit;
  - changes to existing behaviour;
  - regressions;
  - known issues.
- Modify: `playcanvas/README.md` (new tests).

- [ ] **Step 1: Run the matrix** with `/home/claude/evidence/p09/run-rest.sh` copied to `/home/claude/evidence/p10/` (add `town-life.cjs`), and the Story script (true endings plus `RESEED=1` matched traces against RC1 and P09). Expected:
  - rules 111;
  - routine/nav all pass;
  - audit pass;
  - life 11; town-life all;
  - fixtures 5, control 11, modes 7, planners 9;
  - suites 185 (re-run an intermittent smoke failure three times before calling it intermittent);
  - real-time pass;
  - Story 4/4 true endings.
- [ ] **Step 2: Capture shots** and look at every one before writing about it.
- [ ] **Step 3: Write the report.** Every claim cites a log line. Skipped checks are listed as unverified.
- [ ] **Step 4: Commit** `git commit -m "P10: town homes and navigation, evidence and report"`.
